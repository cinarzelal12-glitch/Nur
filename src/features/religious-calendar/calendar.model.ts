/**
 * Dini takvim modeli (saf, test edilebilir).
 *
 * İlke: hiçbir dini gün ya da hicri tarih hesapla ÜRETİLMEZ. Tüm veriler Diyanet'in yıllık
 * "Dini Günler" listelerinden gelir. Hicri tarih, yalnızca listede verilen resmî ay
 * başlarından gün sayılarak bulunur (ay içindeki aritmetik). Ay başı bilinmeyen günler
 * için hicri tarih gösterilmez.
 */
import { z } from 'zod';

// ─── Şema ───────────────────────────────────────────────────────────────────

const dateKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const EVENT_TYPES = [
  'uc-aylar',
  'regaib',
  'mirac',
  'berat',
  'ramazan',
  'kadir',
  'arefe-ramazan',
  'ramazan-bayrami',
  'arefe-kurban',
  'kurban-bayrami',
  'hicri-yilbasi',
  'asure',
  'mevlid',
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const yearFileSchema = z.object({
  schemaVersion: z.literal(1),
  year: z.number().int().min(2000).max(2100),
  revision: z.number().int().min(1),
  verified: z.literal(true),
  source: z.object({ name: z.string().min(1), url: z.string().url(), checkedAt: dateKey }),
  monthStarts: z
    .array(
      z.object({
        hy: z.number().int(),
        hm: z.number().int().min(1).max(12),
        date: dateKey,
        check: z.enum(['official', 'derived']),
        note: z.string().optional(),
      }),
    )
    .min(1),
  events: z.array(
    z.object({
      id: z.string().min(1),
      type: z.enum(EVENT_TYPES),
      date: dateKey,
      endDate: dateKey.optional(),
      hijri: z.tuple([z.number().int(), z.number().int().min(1).max(12), z.number().int().min(1).max(30)]),
      weekday: z.string(),
      check: z.enum(['official', 'derived']),
      note: z.string().optional(),
    }),
  ),
});
export type YearFile = z.infer<typeof yearFileSchema>;
export type CalEvent = YearFile['events'][number] & { year: number; sourceUrl: string };

// ─── Sabitler ───────────────────────────────────────────────────────────────

export const HIJRI_MONTHS = [
  'Muharrem',
  'Safer',
  'Rebiülevvel',
  'Rebiülahir',
  'Cemaziyelevvel',
  'Cemaziyelahir',
  'Receb',
  'Şaban',
  'Ramazan',
  'Şevval',
  'Zilkade',
  'Zilhicce',
] as const;

export type EventKind = 'kandil' | 'bayram' | 'arefe' | 'ozel';

export const EVENT_META: Record<EventType, { name: string; kind: EventKind; night: boolean; about: string }> = {
  'uc-aylar': { name: 'Üç Ayların Başlangıcı', kind: 'ozel', night: false, about: 'Receb, Şaban ve Ramazan aylarından oluşan üç ayların ilk günü.' },
  regaib: { name: 'Regaib Kandili', kind: 'kandil', night: true, about: "Receb ayının ilk Cuma gecesi. Üç ayların ilk kandilidir." },
  mirac: { name: 'Miraç Kandili', kind: 'kandil', night: true, about: "Receb ayının 27. gecesi. Peygamber Efendimizin Mi'rac'ını anma gecesidir." },
  berat: { name: 'Berat Kandili', kind: 'kandil', night: true, about: 'Şaban ayının 15. gecesi.' },
  ramazan: { name: 'Ramazan Başlangıcı', kind: 'ozel', night: false, about: 'Ramazan ayının ve ilk orucun günü. İlk sahur bir önceki gece yapılır.' },
  kadir: { name: 'Kadir Gecesi', kind: 'kandil', night: true, about: "Ramazan'ın 27. gecesi olarak idrak edilir. Kur'an-ı Kerim'in indirilmeye başlandığı gece olarak bilinir." },
  'arefe-ramazan': { name: 'Ramazan Bayramı Arefesi', kind: 'arefe', night: false, about: 'Ramazan Bayramından önceki gün; Ramazan ayının son günü.' },
  'ramazan-bayrami': { name: 'Ramazan Bayramı', kind: 'bayram', night: false, about: 'Şevval ayının ilk üç günü.' },
  'arefe-kurban': { name: 'Kurban Bayramı Arefesi', kind: 'arefe', night: false, about: 'Kurban Bayramından önceki gün; Zilhicce ayının 9. günü.' },
  'kurban-bayrami': { name: 'Kurban Bayramı', kind: 'bayram', night: false, about: 'Zilhicce ayının 10–13. günleri.' },
  'hicri-yilbasi': { name: 'Hicri Yılbaşı', kind: 'ozel', night: false, about: 'Muharrem ayının ilk günü; yeni hicri yılın başlangıcı.' },
  asure: { name: 'Aşure Günü', kind: 'ozel', night: false, about: 'Muharrem ayının 10. günü.' },
  mevlid: { name: 'Mevlid Kandili', kind: 'kandil', night: true, about: "Rebiülevvel ayının 12. gecesi. Peygamber Efendimizin dünyaya gelişini anma gecesidir." },
};

const WEEKDAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

// ─── Gün aritmetiği (UTC, saat dilimi hatası olmaz) ─────────────────────────

const toDays = (k: string) => Date.parse(`${k}T00:00:00Z`) / 86400_000;
const fromDays = (n: number) => new Date(n * 86400_000).toISOString().slice(0, 10);
export const addDays = (k: string, n: number) => fromDays(toDays(k) + n);
export const diffDays = (a: string, b: string) => toDays(b) - toDays(a);
export const weekdayOf = (k: string) => WEEKDAYS[new Date(`${k}T00:00:00Z`).getUTCDay()];

// ─── Doğrulama ──────────────────────────────────────────────────────────────

/**
 * Yıl dosyasının kendi içinde tutarlı olduğunu denetler. Bir yazım hatası
 * (yanlış gün, yanlış hicri tarih) yayına girmeden yakalanır.
 */
export function validateYearFile(file: YearFile, otherMonthStarts: YearFile['monthStarts'] = []): string[] {
  const errors: string[] = [];
  const starts = [...otherMonthStarts, ...file.monthStarts].sort((a, b) => a.date.localeCompare(b.date));
  for (let i = 1; i < starts.length; i++) {
    const len = diffDays(starts[i - 1].date, starts[i].date);
    const prev = starts[i - 1];
    const expectedNext = prev.hm === 12 ? { hy: prev.hy + 1, hm: 1 } : { hy: prev.hy, hm: prev.hm + 1 };
    if (starts[i].hy !== expectedNext.hy || starts[i].hm !== expectedNext.hm) {
      errors.push(`${starts[i].date}: ay sırası bozuk (${prev.hy}/${prev.hm} → ${starts[i].hy}/${starts[i].hm})`);
    } else if (len !== 29 && len !== 30) {
      errors.push(`${prev.hy}/${prev.hm}: ay ${len} gün (29 ya da 30 olmalı)`);
    }
  }
  const ids = new Set<string>();
  for (const e of file.events) {
    if (ids.has(e.id)) errors.push(`${e.id}: kimlik tekrar ediyor`);
    ids.add(e.id);
    if (weekdayOf(e.date) !== e.weekday) errors.push(`${e.id}: ${e.date} ${weekdayOf(e.date)}, kayıtta ${e.weekday}`);
    if (e.endDate && e.endDate <= e.date) errors.push(`${e.id}: bitiş başlangıçtan önce`);
    const [hy, hm, hd] = e.hijri;
    const start = starts.find((s) => s.hy === hy && s.hm === hm);
    if (!start) errors.push(`${e.id}: ${hy}/${hm} ay başı listede yok`);
    else if (addDays(start.date, hd - 1) !== e.date) {
      errors.push(`${e.id}: ${hd} ${HIJRI_MONTHS[hm - 1]} ${hy} ay başına göre ${addDays(start.date, hd - 1)} olmalı, kayıtta ${e.date}`);
    }
  }
  return errors;
}

// ─── Takvim ─────────────────────────────────────────────────────────────────

export type Calendar = {
  monthStarts: (YearFile['monthStarts'][number] & { length: number | null })[];
  events: CalEvent[];
  years: { year: number; revision: number; source: YearFile['source'] }[];
  /** Hicri tarihin kesin bilindiği aralık. */
  coverage: { from: string; to: string } | null;
};

/** Yıl dosyalarını birleştirir; aynı yılın en yüksek revizyonu kazanır. */
export function buildCalendar(files: YearFile[]): Calendar {
  const byYear = new Map<number, YearFile>();
  for (const f of files) {
    const cur = byYear.get(f.year);
    if (!cur || f.revision > cur.revision) byYear.set(f.year, f);
  }
  const chosen = [...byYear.values()].sort((a, b) => a.year - b.year);
  const startMap = new Map<string, YearFile['monthStarts'][number]>();
  for (const f of chosen) for (const s of f.monthStarts) startMap.set(`${s.hy}-${s.hm}`, s);
  const sorted = [...startMap.values()].sort((a, b) => a.date.localeCompare(b.date));
  const monthStarts = sorted.map((s, i) => {
    const next = sorted[i + 1];
    const contiguous = next && (s.hm === 12 ? next.hy === s.hy + 1 && next.hm === 1 : next.hy === s.hy && next.hm === s.hm + 1);
    return { ...s, length: contiguous ? diffDays(s.date, next.date) : null };
  });
  const events = chosen
    .flatMap((f) => f.events.map((e) => ({ ...e, year: f.year, sourceUrl: f.source.url })))
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const last = monthStarts[monthStarts.length - 1];
  return {
    monthStarts,
    events,
    years: chosen.map((f) => ({ year: f.year, revision: f.revision, source: f.source })),
    // Son ayın uzunluğu bilinmez: yalnızca ilk 29 günü kesin.
    coverage: monthStarts.length ? { from: monthStarts[0].date, to: addDays(last.date, (last.length ?? 29) - 1) } : null,
  };
}

export type Hijri = { y: number; m: number; d: number; monthName: string };

/** Resmî ay başlarından hicri tarih. Kapsam dışında null (tahmin yok). */
export function toHijri(cal: Calendar, key: string): Hijri | null {
  for (let i = cal.monthStarts.length - 1; i >= 0; i--) {
    const s = cal.monthStarts[i];
    if (s.date <= key) {
      const d = diffDays(s.date, key) + 1;
      const max = s.length ?? 29;
      if (d > max) return null;
      return { y: s.hy, m: s.hm, d, monthName: HIJRI_MONTHS[s.hm - 1] };
    }
  }
  return null;
}

export function formatHijri(h: Hijri): string {
  return `${h.d} ${h.monthName} ${h.y}`;
}

/** O güne denk gelen olaylar (çok günlü bayramlar dahil). */
export function eventsOn(cal: Calendar, key: string): CalEvent[] {
  return cal.events.filter((e) => e.date <= key && (e.endDate ?? e.date) >= key);
}

/** Bugün süren ya da sonraki olaylar. Aynı gündeki "Üç Aylar" ve "Regaib" ayrı listelenir. */
export function upcomingEvents(cal: Calendar, today: string, limit = 6): CalEvent[] {
  return cal.events.filter((e) => (e.endDate ?? e.date) >= today).slice(0, limit);
}

export type Countdown =
  | { state: 'future'; days: number; hours: number; minutes: number; calendarDays: number }
  | { state: 'today' }
  | { state: 'ongoing'; dayIndex: number; totalDays: number }
  | { state: 'past' };

/** Olayın gününe (yerel gece yarısı) kalan süre. */
export function countdownTo(e: CalEvent, now: Date): Countdown {
  const today = localKey(now);
  const end = e.endDate ?? e.date;
  if (end < today) return { state: 'past' };
  if (e.date === today && !e.endDate) return { state: 'today' };
  if (e.date <= today) return { state: 'ongoing', dayIndex: diffDays(e.date, today) + 1, totalDays: diffDays(e.date, end) + 1 };
  const [y, m, d] = e.date.split('-').map(Number);
  const target = new Date(y, m - 1, d).getTime();
  const mins = Math.max(0, Math.floor((target - now.getTime()) / 60_000));
  return { state: 'future', days: Math.floor(mins / 1440), hours: Math.floor((mins % 1440) / 60), minutes: mins % 60, calendarDays: diffDays(today, e.date) };
}

export function localKey(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Pazartesi başlayan ay ızgarası: her hafta 7 hücre, ay dışı hücreler null. */
export function monthGrid(year: number, month: number): (string | null)[][] {
  const first = `${year}-${String(month).padStart(2, '0')}-01`;
  const daysIn = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const lead = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: daysIn }, (_, i) => addDays(first, i))];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
}

/** Bir miladi ayın kapsadığı hicri aylar: "Cemaziyelahir – Receb 1448". */
export function hijriSpan(cal: Calendar, year: number, month: number): string | null {
  const first = toHijri(cal, `${year}-${String(month).padStart(2, '0')}-01`);
  const lastKey = addDays(`${year}-${String(month).padStart(2, '0')}-01`, new Date(Date.UTC(year, month, 0)).getUTCDate() - 1);
  const last = toHijri(cal, lastKey);
  if (!first && !last) return null;
  if (first && last) {
    if (first.m === last.m && first.y === last.y) return `${first.monthName} ${first.y}`;
    return first.y === last.y ? `${first.monthName} – ${last.monthName} ${last.y}` : `${first.monthName} ${first.y} – ${last.monthName} ${last.y}`;
  }
  const h = (first ?? last)!;
  return `${h.monthName} ${h.y} (kısmen)`;
}
