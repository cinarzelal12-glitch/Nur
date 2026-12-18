/**
 * Dini gün hatırlatmaları (saf planlayıcı).
 *
 * - Gruplar: kandiller, bayramlar (arefeler dahil), diğer dini günler. Her grup ayrı açılır.
 * - Tek tek günler grup ayarından bağımsız açılıp kapatılabilir (include / exclude).
 * - Saat cihazın yerel saatidir (ör. "bir gün önce 20:00").
 * - Aynı güne düşen günler (ör. Regaib Kandili ve Üç Ayların Başlangıcı) TEK bildirimde birleşir.
 * - Hatırlatmalar namaz bildirimleriyle aynı 60'lık bütçeyi paylaşır; en çok RESERVED yer ayrılır.
 */
import { z } from 'zod';

import type { Planned } from '@/features/notifications/planner';

import { EVENT_META, addDays, type CalEvent, type EventKind } from './calendar.model';

export const RESERVED = 8;
const HORIZON_DAYS = 120;

export type ReminderGroup = 'kandil' | 'bayram' | 'ozel';
export const groupOf = (kind: EventKind): ReminderGroup => (kind === 'kandil' ? 'kandil' : kind === 'ozel' ? 'ozel' : 'bayram');
export const GROUP_LABEL: Record<ReminderGroup, string> = {
  kandil: 'Kandiller',
  bayram: 'Bayramlar ve arefeler',
  ozel: 'Diğer dini günler',
};

const timing = z.enum(['dayBefore', 'sameDay', 'both']);

const currentSchema = z.object({
  kandil: z.boolean(),
  bayram: z.boolean(),
  ozel: z.boolean(),
  /** Grup kapalı olsa da hatırlatılacak günler. */
  include: z.array(z.string()),
  /** Grup açık olsa da hatırlatılmayacak günler. */
  exclude: z.array(z.string()),
  timing,
});
export type ReminderPrefs = z.infer<typeof currentSchema>;

/** v0.5 kaydı: { all, eventIds, timing } → yeni biçim (tercihler kaybolmaz). */
const legacySchema = z.object({ all: z.boolean(), eventIds: z.array(z.string()), timing }).transform(
  (o): ReminderPrefs => ({ kandil: o.all, bayram: o.all, ozel: o.all, include: o.eventIds, exclude: [], timing: o.timing }),
);

export const reminderPrefsSchema = z.union([currentSchema, legacySchema]);

export const defaultReminderPrefs: ReminderPrefs = {
  kandil: false,
  bayram: false,
  ozel: false,
  include: [],
  exclude: [],
  timing: 'dayBefore',
};

export const TIMING_LABEL: Record<ReminderPrefs['timing'], string> = {
  dayBefore: 'Bir gün önce 20:00',
  sameDay: 'O gün 09:00',
  both: 'İkisi de',
};

export function isReminded(prefs: ReminderPrefs, e: Pick<CalEvent, 'id' | 'type'>): boolean {
  if (prefs.exclude.includes(e.id)) return false;
  if (prefs.include.includes(e.id)) return true;
  return prefs[groupOf(EVENT_META[e.type].kind)];
}

/** Tek günün hatırlatmasını tersine çevirir; grup ayarına dokunmaz. */
export function toggleEvent(prefs: ReminderPrefs, e: Pick<CalEvent, 'id' | 'type'>): ReminderPrefs {
  const on = isReminded(prefs, e);
  const include = prefs.include.filter((x) => x !== e.id);
  const exclude = prefs.exclude.filter((x) => x !== e.id);
  const groupOn = prefs[groupOf(EVENT_META[e.type].kind)];
  if (on) return { ...prefs, include, exclude: groupOn ? [...exclude, e.id] : exclude };
  return { ...prefs, exclude, include: groupOn ? include : [...include, e.id] };
}

/** Grup açılıp kapanınca o gruptaki tek tek istisnalar temizlenir (beklenen davranış: hepsi açık/kapalı). */
export function setGroup(prefs: ReminderPrefs, group: ReminderGroup, on: boolean, events: CalEvent[]): ReminderPrefs {
  const ids = new Set(events.filter((e) => groupOf(EVENT_META[e.type].kind) === group).map((e) => e.id));
  return {
    ...prefs,
    [group]: on,
    include: prefs.include.filter((x) => !ids.has(x)),
    exclude: prefs.exclude.filter((x) => !ids.has(x)),
  };
}

export const anyReminders = (p: ReminderPrefs) => p.kandil || p.bayram || p.ozel || p.include.length > 0;

/** Yerel saatle tarih + saat → an (cihazın saat dilimiyle). */
function localAt(key: string, hour: number): number {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, hour, 0, 0, 0).getTime();
}

const joinNames = (names: string[]) =>
  names.length <= 1 ? names[0] ?? '' : `${names.slice(0, -1).join(', ')} ve ${names[names.length - 1]}`;

export function planReminders(events: CalEvent[], prefs: ReminderPrefs, nowMs: number): Planned[] {
  // Aynı başlangıç gününe düşenleri birleştir: tek gün → tek bildirim.
  const byDate = new Map<string, CalEvent[]>();
  for (const e of events) {
    if (!isReminded(prefs, e)) continue;
    byDate.set(e.date, [...(byDate.get(e.date) ?? []), e]);
  }
  const out: Planned[] = [];
  const horizon = nowMs + HORIZON_DAYS * 86400_000;
  for (const [date, group] of byDate) {
    // Kandil önce gelsin: "Regaib Kandili ve Üç Ayların Başlangıcı"
    group.sort((a, b) => Number(EVENT_META[b.type].night) - Number(EVENT_META[a.type].night) || a.id.localeCompare(b.id));
    const names = group.map((e) => EVENT_META[e.type].name);
    const anyNight = group.some((e) => EVENT_META[e.type].night);
    const idPart = group.map((e) => e.id).join('+');
    const title = joinNames(names);
    if (prefs.timing !== 'sameDay') {
      const at = localAt(addDays(date, -1), 20);
      if (at > nowMs && at < horizon) {
        out.push({
          id: `nur-cal-${idPart}-before`,
          at,
          title: `Yarın ${title}`,
          body: anyNight ? `${names[0]} yarın akşam idrak edilecek.` : `${title} yarın.`,
          channelId: 'religious-v1',
          kind: 'religious',
        });
      }
    }
    if (prefs.timing !== 'dayBefore') {
      const at = localAt(date, 9);
      if (at > nowMs && at < horizon) {
        out.push({
          id: `nur-cal-${idPart}-day`,
          at,
          title: anyNight ? `Bu akşam ${title}` : `Bugün ${title}`,
          body: EVENT_META[group[0].type].about,
          channelId: 'religious-v1',
          kind: 'religious',
        });
      }
    }
  }
  return out.sort((a, b) => a.at - b.at).slice(0, RESERVED);
}
