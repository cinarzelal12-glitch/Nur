/**
 * Awqat Salah yanıtlarını NÛR'un sade biçimine çevirir ve doğrular.
 *
 * Alan adları (fajr, sunrise, dhuhr, asr, maghrib, isha, gregorianDateShort…,
 * greenwichMeanTimeZone) açık kaynak @xsor/awqat-salah-client paketinin tip
 * tanımlarından alınmıştır; ilk gerçek yanıtla doğrulanmalıdır (bkz. README).
 *
 * İlke: tek bir gün bile geçersizse yanıtın tamamı reddedilir. Yarım ya da
 * şüpheli vakit gösterilmez.
 */

export const PRAYER_KEYS = ['imsak', 'gunes', 'ogle', 'ikindi', 'aksam', 'yatsi'] as const;
export type PrayerKey = (typeof PRAYER_KEYS)[number];

export type AwqatPrayerTime = {
  fajr?: unknown;
  sunrise?: unknown;
  dhuhr?: unknown;
  asr?: unknown;
  maghrib?: unknown;
  isha?: unknown;
  gregorianDateShort?: unknown;
  gregorianDateShortIso8601?: unknown;
  hijriDateLong?: unknown;
  greenwichMeanTimeZone?: unknown;
};

export type NurPrayerDay = {
  date: string; // YYYY-MM-DD, şehrin yerel takvim günü
  gmtOffset: number; // saat cinsinden, ör. 3
  hijri: string | null;
  times: Record<PrayerKey, string>; // HH:mm, şehrin yerel saati
};

export type NurPlace = { id: number; name: string; code: string };

const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/;

export class NormalizeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NormalizeError';
  }
}

function time(v: unknown, field: string, date: string): string {
  if (typeof v !== 'string') throw new NormalizeError(`${date}: ${field} eksik`);
  const t = v.trim().slice(0, 5);
  if (!HHMM.test(t)) throw new NormalizeError(`${date}: ${field} geçersiz (${String(v)})`);
  return t;
}

/** "2026-12-12T00:00:00" ya da "12.12.2026" → "2026-12-12" */
export function parseDate(item: AwqatPrayerTime): string {
  const iso = item.gregorianDateShortIso8601;
  if (typeof iso === 'string') {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
    if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  }
  const short = item.gregorianDateShort;
  if (typeof short === 'string') {
    const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(short.trim());
    if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  }
  throw new NormalizeError(`Tarih okunamadı (${String(iso ?? short)})`);
}

export function normalizeDay(item: AwqatPrayerTime): NurPrayerDay {
  const date = parseDate(item);
  const times: Record<PrayerKey, string> = {
    imsak: time(item.fajr, 'imsak', date),
    gunes: time(item.sunrise, 'güneş', date),
    ogle: time(item.dhuhr, 'öğle', date),
    ikindi: time(item.asr, 'ikindi', date),
    aksam: time(item.maghrib, 'akşam', date),
    yatsi: time(item.isha, 'yatsı', date),
  };
  const mins = PRAYER_KEYS.map((k) => Number(times[k].slice(0, 2)) * 60 + Number(times[k].slice(3)));
  for (let i = 1; i < mins.length; i++) {
    if (mins[i] <= mins[i - 1]) throw new NormalizeError(`${date}: vakitler sıralı değil`);
  }
  const off = item.greenwichMeanTimeZone;
  if (typeof off !== 'number' || !Number.isFinite(off) || off < -12 || off > 14) {
    throw new NormalizeError(`${date}: saat dilimi farkı geçersiz (${String(off)})`);
  }
  return {
    date,
    gmtOffset: off,
    hijri: typeof item.hijriDateLong === 'string' && item.hijriDateLong.trim() ? item.hijriDateLong.trim() : null,
    times,
  };
}

export function normalizeDays(items: unknown): NurPrayerDay[] {
  if (!Array.isArray(items) || items.length === 0) throw new NormalizeError('Vakit listesi boş');
  const days = items.map((i) => normalizeDay(i as AwqatPrayerTime)).sort((a, b) => a.date.localeCompare(b.date));
  for (let i = 1; i < days.length; i++) {
    if (days[i].date === days[i - 1].date) throw new NormalizeError(`${days[i].date}: aynı gün iki kez geldi`);
  }
  return days;
}

export function normalizePlaces(items: unknown): NurPlace[] {
  if (!Array.isArray(items)) throw new NormalizeError('Yer listesi okunamadı');
  return items.map((p) => {
    const o = p as { id?: unknown; name?: unknown; code?: unknown };
    if (typeof o.id !== 'number' || typeof o.name !== 'string') throw new NormalizeError('Yer kaydı eksik');
    return { id: o.id, name: o.name.trim(), code: typeof o.code === 'string' ? o.code : '' };
  });
}
