/**
 * Zikirmatik iş mantığı — saf fonksiyonlar, cihazdan bağımsız, tamamı birim testli.
 *
 * Veri modeli (v2):
 *  - 5 hazır zikir kodda tanımlı; kullanıcının eklediği özel zikirler durumda saklanır.
 *  - Sayaçlar yalnızca bugüne aittir. Gün değişince sayaçlar, zikir adlarıyla birlikte
 *    tarih bazlı geçmişe taşınır (zikir sonradan silinse de geçmişte adı okunur).
 *  - Geri alma yığını her değişikliğin önceki değerini tutar; sıfırlama da geri alınabilir.
 */
import { z } from 'zod';

export type ZikirDef = {
  id: string;
  name: string;
  arabic?: string;
  meaning?: string;
  builtIn: boolean;
};

/** Hazır zikirler. Okunuş ve anlam metinleri NÛR ekibine aittir. */
export const BUILT_IN_ZIKIRS: readonly ZikirDef[] = [
  { id: 'subhanallah', name: 'Sübhânallah', arabic: 'سُبْحَانَ ٱللَّٰهِ', meaning: "Allah'ı her türlü eksiklikten tenzih ederim", builtIn: true },
  { id: 'elhamdulillah', name: 'Elhamdülillâh', arabic: 'ٱلْحَمْدُ لِلَّٰهِ', meaning: "Hamd Allah'a mahsustur", builtIn: true },
  { id: 'allahuekber', name: 'Allâhu Ekber', arabic: 'ٱللَّٰهُ أَكْبَرُ', meaning: 'Allah en büyüktür', builtIn: true },
  { id: 'estagfirullah', name: 'Estağfirullah', arabic: 'أَسْتَغْفِرُ ٱللَّٰهَ', meaning: "Allah'tan bağışlanma dilerim", builtIn: true },
  {
    id: 'salavat',
    name: 'Salavat',
    arabic: 'ٱللَّٰهُمَّ صَلِّ عَلَىٰ سَيِّدِنَا مُحَمَّدٍ',
    meaning: "Allah'ım, efendimiz Muhammed'e salât eyle",
    builtIn: true,
  },
];

export const TARGET_PRESETS = [33, 99, 100] as const;
export const TARGET_MIN = 1;
export const TARGET_MAX = 9999;
const DEFAULT_TARGET = 33;
const MAX_UNDO = 100;
const HISTORY_DAYS = 365;
export const NAME_MAX = 40;

// ─── Şema ───────────────────────────────────────────────────────────────────

const dayKeySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const countSchema = z.number().int().min(0);

const zikirDefSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(NAME_MAX),
  arabic: z.string().max(200).optional(),
  meaning: z.string().max(200).optional(),
  builtIn: z.literal(false),
});

const historyDaySchema = z.object({
  total: countSchema,
  items: z.array(z.object({ id: z.string(), name: z.string(), count: countSchema })),
});

export const zikirStateSchema = z.object({
  version: z.literal(2),
  day: dayKeySchema,
  activeId: z.string().min(1),
  customZikirs: z.array(zikirDefSchema),
  targets: z.record(z.string(), z.number().int().min(TARGET_MIN).max(TARGET_MAX)),
  counts: z.record(z.string(), countSchema),
  history: z.record(dayKeySchema, historyDaySchema),
  undo: z.array(z.object({ zikirId: z.string(), prev: countSchema, kind: z.enum(['increment', 'reset']) })),
  haptics: z.boolean(),
});

export type ZikirState = z.infer<typeof zikirStateSchema>;
export type HistoryDay = z.infer<typeof historyDaySchema>;

/** v1 kaydı (ilk prototip). */
export const zikirStateV1Schema = z.object({
  day: dayKeySchema,
  activeId: z.string(),
  counts: z.record(z.string(), countSchema),
  history: z.record(z.string(), countSchema),
});

// ─── Başlangıç ve göç ───────────────────────────────────────────────────────

export function initialZikirState(today: string): ZikirState {
  return {
    version: 2,
    day: today,
    activeId: 'subhanallah',
    customZikirs: [],
    targets: { estagfirullah: 100, salavat: 100 },
    counts: {},
    history: {},
    undo: [],
    haptics: true,
  };
}

/**
 * v1 → v2. Hiçbir sayı kaybolmaz: v1'de olup v2 hazır listesinde olmayan
 * "Lâ ilâhe illallah" özel zikre dönüşür; eski günlük toplamlar geçmişe tek satır olarak geçer.
 */
export function migrateV1(v1: z.infer<typeof zikirStateV1Schema>): ZikirState {
  const s = initialZikirState(v1.day);
  const builtInIds = new Set(BUILT_IN_ZIKIRS.map((z) => z.id));
  for (const [id, count] of Object.entries(v1.counts)) {
    if (builtInIds.has(id)) {
      s.counts[id] = count;
    } else if (id === 'lailaheillallah') {
      s.customZikirs.push({ id, name: 'Lâ ilâhe illallah', arabic: 'لَا إِلَٰهَ إِلَّا ٱللَّٰهُ', builtIn: false });
      s.targets[id] = 100;
      s.counts[id] = count;
    }
  }
  for (const [day, total] of Object.entries(v1.history)) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(day) && total > 0) {
      s.history[day] = { total, items: [{ id: 'eski-kayit', name: 'Toplam (önceki sürüm)', count: total }] };
    }
  }
  s.activeId = allZikirs(s).some((z) => z.id === v1.activeId) ? v1.activeId : 'subhanallah';
  return s;
}

// ─── Okuyucular ─────────────────────────────────────────────────────────────

export function allZikirs(state: ZikirState): ZikirDef[] {
  return [...BUILT_IN_ZIKIRS, ...state.customZikirs];
}

export function findZikir(state: ZikirState, id: string): ZikirDef | undefined {
  return allZikirs(state).find((z) => z.id === id);
}

export function activeZikir(state: ZikirState): ZikirDef {
  return findZikir(state, state.activeId) ?? BUILT_IN_ZIKIRS[0];
}

export const targetOf = (state: ZikirState, id: string) => state.targets[id] ?? DEFAULT_TARGET;
export const countOf = (state: ZikirState, id: string) => state.counts[id] ?? 0;

export function todayTotal(state: ZikirState): number {
  return Object.values(state.counts).reduce((a, b) => a + b, 0);
}

/** Hedef turları: 70 / 33 → 2 tur tamam, turda 4. */
export function laps(count: number, target: number) {
  return { completed: Math.floor(count / target), inLap: count % target };
}

export function canUndo(state: ZikirState): boolean {
  return state.undo.some((u) => u.zikirId === state.activeId);
}

/** Bugünün dökümü (geçmiş ekranında "Bugün" satırı için). */
export function todayAsHistory(state: ZikirState): HistoryDay {
  const items = allZikirs(state)
    .map((z) => ({ id: z.id, name: z.name, count: countOf(state, z.id) }))
    .filter((i) => i.count > 0)
    .sort((a, b) => b.count - a.count);
  return { total: items.reduce((a, b) => a + b.count, 0), items };
}

// ─── Doğrulama ──────────────────────────────────────────────────────────────

export type NewZikirInput = { name: string; arabic?: string; meaning?: string; target: number };

/** Kullanıcıya gösterilecek hata mesajı ya da null. */
export function validateNewZikir(state: ZikirState, input: NewZikirInput): string | null {
  const name = input.name.trim();
  if (name.length === 0) return 'Zikir adı boş olamaz.';
  if (name.length > NAME_MAX) return `Zikir adı en fazla ${NAME_MAX} karakter olabilir.`;
  const lower = name.toLocaleLowerCase('tr');
  if (allZikirs(state).some((z) => z.name.toLocaleLowerCase('tr') === lower)) return 'Bu adla bir zikir zaten var.';
  return validateTarget(input.target);
}

export function validateTarget(n: number): string | null {
  if (!Number.isInteger(n) || n < TARGET_MIN || n > TARGET_MAX) {
    return `Hedef ${TARGET_MIN} ile ${TARGET_MAX} arasında bir tam sayı olmalı.`;
  }
  return null;
}

// ─── Eylemler ───────────────────────────────────────────────────────────────

export type ZikirAction =
  | { type: 'hydrate'; state: ZikirState }
  | { type: 'increment' }
  | { type: 'undo' }
  | { type: 'reset' }
  | { type: 'select'; id: string }
  | { type: 'setTarget'; id: string; target: number }
  | { type: 'addZikir'; id: string; input: NewZikirInput }
  | { type: 'deleteZikir'; id: string }
  | { type: 'setHaptics'; enabled: boolean }
  | { type: 'deleteHistoryDay'; day: string }
  | { type: 'clearHistory' }
  | { type: 'rollover'; today: string };

function pushUndo(undo: ZikirState['undo'], entry: ZikirState['undo'][number]) {
  const next = [...undo, entry];
  return next.length > MAX_UNDO ? next.slice(next.length - MAX_UNDO) : next;
}

export function zikirReducer(state: ZikirState, action: ZikirAction): ZikirState {
  switch (action.type) {
    case 'hydrate':
      return action.state;

    case 'increment': {
      const id = state.activeId;
      const prev = countOf(state, id);
      return {
        ...state,
        counts: { ...state.counts, [id]: prev + 1 },
        undo: pushUndo(state.undo, { zikirId: id, prev, kind: 'increment' }),
      };
    }

    case 'undo': {
      // Yalnızca etkin zikrin son değişikliği geri alınır: başka zikir sessizce değişmez.
      const idx = state.undo.map((u) => u.zikirId).lastIndexOf(state.activeId);
      if (idx === -1) return state;
      const entry = state.undo[idx];
      return {
        ...state,
        counts: { ...state.counts, [entry.zikirId]: entry.prev },
        undo: [...state.undo.slice(0, idx), ...state.undo.slice(idx + 1)],
      };
    }

    case 'reset': {
      const id = state.activeId;
      const prev = countOf(state, id);
      if (prev === 0) return state;
      return {
        ...state,
        counts: { ...state.counts, [id]: 0 },
        undo: pushUndo(state.undo, { zikirId: id, prev, kind: 'reset' }),
      };
    }

    case 'select':
      return findZikir(state, action.id) ? { ...state, activeId: action.id } : state;

    case 'setTarget':
      if (validateTarget(action.target) || !findZikir(state, action.id)) return state;
      return { ...state, targets: { ...state.targets, [action.id]: action.target } };

    case 'addZikir': {
      if (validateNewZikir(state, action.input) || findZikir(state, action.id)) return state;
      const def = {
        id: action.id,
        name: action.input.name.trim(),
        arabic: action.input.arabic?.trim() || undefined,
        meaning: action.input.meaning?.trim() || undefined,
        builtIn: false as const,
      };
      return {
        ...state,
        customZikirs: [...state.customZikirs, def],
        targets: { ...state.targets, [def.id]: action.input.target },
        activeId: def.id,
      };
    }

    case 'deleteZikir': {
      const def = findZikir(state, action.id);
      if (!def || def.builtIn) return state;
      // Bugünkü sayı geçmişe yazılmadan kaybolmasın: gün sonunda adıyla kaydedilmesi için
      // bugünün sayısı varsa önce bugünkü geçmiş satırına eklenir.
      const todayCount = countOf(state, def.id);
      const history = { ...state.history };
      if (todayCount > 0) {
        const day = history[state.day] ?? { total: 0, items: [] };
        history[state.day] = {
          total: day.total + todayCount,
          items: [...day.items, { id: def.id, name: def.name, count: todayCount }],
        };
      }
      const { [def.id]: _c, ...counts } = state.counts;
      const { [def.id]: _t, ...targets } = state.targets;
      return {
        ...state,
        customZikirs: state.customZikirs.filter((z) => z.id !== def.id),
        counts,
        targets,
        history,
        undo: state.undo.filter((u) => u.zikirId !== def.id),
        activeId: state.activeId === def.id ? 'subhanallah' : state.activeId,
      };
    }

    case 'setHaptics':
      return { ...state, haptics: action.enabled };

    case 'deleteHistoryDay': {
      if (!state.history[action.day]) return state;
      const { [action.day]: _d, ...history } = state.history;
      return { ...state, history };
    }

    case 'clearHistory': {
      // Bugünün satırı (bugün silinen özel zikirlerin sayıları) korunur.
      const todayRow = state.history[state.day];
      return { ...state, history: todayRow ? { [state.day]: todayRow } : {} };
    }

    case 'rollover': {
      if (action.today === state.day) return state;
      // Saat/tarih GERİ alındı (ör. yanlışlıkla ileri alınıp düzeltildi): bugünün sayıları
      // silinmez ve geçmişe taşınmaz; yalnızca "bugün" etiketi doğru güne çekilir.
      if (action.today < state.day) return { ...state, day: action.today };
      const today = todayAsHistory(state);
      const history = { ...state.history };
      if (today.total > 0) {
        const existing = history[state.day]; // silinen özel zikirlerden gelen satırlar
        history[state.day] = existing
          ? { total: existing.total + today.total, items: [...existing.items, ...today.items] }
          : today;
      }
      const kept = Object.keys(history).sort().slice(-HISTORY_DAYS);
      return {
        ...state,
        day: action.today,
        counts: {},
        undo: [],
        history: Object.fromEntries(kept.map((k) => [k, history[k]])),
      };
    }
  }
}

/**
 * Geçmiş listesi (en yeni önce). Bugün canlı sayaçlardan hesaplanır; bugün silinen
 * özel zikirlerin sayıları da bugünün satırına eklenir.
 */
export function historyList(state: ZikirState): (HistoryDay & { day: string; isToday: boolean })[] {
  const live = todayAsHistory(state);
  const stored = state.history[state.day];
  const today = stored
    ? { total: live.total + stored.total, items: [...live.items, ...stored.items].sort((a, b) => b.count - a.count) }
    : live;
  const past = Object.keys(state.history)
    .filter((d) => d !== state.day)
    .sort((a, b) => b.localeCompare(a))
    .map((d) => ({ day: d, isToday: false, ...state.history[d] }));
  return [{ day: state.day, isToday: true, ...today }, ...past];
}
