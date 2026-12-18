/**
 * Vakit modeli (saf, test edilebilir). Astronomik hesap YOKTUR: saatler Diyanet'ten gelir.
 *
 * Saat dilimi: Diyanet her gün için şehrin GMT farkını (greenwichMeanTimeZone) verir.
 * "12.12.2026 06:28, GMT+3" → kesin an = 2026-12-12T03:28Z. Bildirimler ve geri sayım
 * bu kesin anlarla çalışır; cihazın saat dilimi değişse de doğru kalır.
 */
import { z } from 'zod';

export const PRAYER_KEYS = ['imsak', 'gunes', 'ogle', 'ikindi', 'aksam', 'yatsi'] as const;
export type PrayerKey = (typeof PRAYER_KEYS)[number];

export const PRAYER_LABELS: Record<PrayerKey, string> = {
  imsak: 'İmsak',
  gunes: 'Güneş',
  ogle: 'Öğle',
  ikindi: 'İkindi',
  aksam: 'Akşam',
  yatsi: 'Yatsı',
};

const hhmm = z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/);

export const prayerDaySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  gmtOffset: z.number().min(-12).max(14),
  hijri: z.string().nullable(),
  times: z.object({ imsak: hhmm, gunes: hhmm, ogle: hhmm, ikindi: hhmm, aksam: hhmm, yatsi: hhmm }),
});
export type PrayerDay = z.infer<typeof prayerDaySchema>;

export const placeSchema = z.object({
  cityId: z.union([z.number(), z.string()]),
  cityName: z.string(),
  stateName: z.string(),
  countryName: z.string(),
});
export type Place = z.infer<typeof placeSchema>;

/** Ara sunucunun döndürdüğü yanıt (sözleşme: server/src/handler.ts). */
export const prayerResponseSchema = z.object({
  cityId: z.union([z.number(), z.string()]),
  source: z.literal('diyanet-awqat-salah'),
  fetchedAt: z.string(),
  days: z.array(prayerDaySchema).min(1),
});

/** Cihazdaki önbellek kaydı. `source: 'sample'` yalnızca geliştirme sürümünde olur. */
export const prayerCacheSchema = z.object({
  version: z.literal(1),
  place: placeSchema,
  source: z.enum(['diyanet-awqat-salah', 'sample']),
  fetchedAt: z.string(), // Diyanet'ten alınma anı (ISO)
  savedAt: z.string(), // cihaza yazılma anı (ISO)
  days: z.array(prayerDaySchema),
});
export type PrayerCache = z.infer<typeof prayerCacheSchema>;

// ─── Zaman ──────────────────────────────────────────────────────────────────

/** Şehrin yerel tarih + saatini kesin ana çevirir (ms). */
export function toInstant(date: string, time: string, gmtOffset: number): number {
  const [y, m, d] = date.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  return Date.UTC(y, m - 1, d, h, mi) - gmtOffset * 3600_000;
}

/** Verilen andaki şehir-yerel takvim günü. */
export function cityDayKey(nowMs: number, gmtOffset: number): string {
  return new Date(nowMs + gmtOffset * 3600_000).toISOString().slice(0, 10);
}

/** Cihazın şu anki GMT farkı (saat). Şehirle farklıysa ekranda belirtilir. */
export function deviceGmtOffset(d = new Date()): number {
  return -d.getTimezoneOffset() / 60;
}

export type DayInstants = Record<PrayerKey, number>;

export function dayInstants(day: PrayerDay): DayInstants {
  return Object.fromEntries(PRAYER_KEYS.map((k) => [k, toInstant(day.date, day.times[k], day.gmtOffset)])) as DayInstants;
}

// ─── Bugün ve güncellik ─────────────────────────────────────────────────────

export type TodayResult =
  | { kind: 'ok'; today: PrayerDay; tomorrow: PrayerDay | null; dayKey: string }
  /** Önbellekte bugün yok: eski günü bugünmüş gibi GÖSTERMEYİZ. */
  | { kind: 'missing'; dayKey: string; lastDate: string | null };

/**
 * Şehrin bugününü bulur. Şehrin GMT farkı önbellekteki en yakın günden alınır
 * (yaz saati geçişlerinde her gün kendi farkını taşır).
 */
export function findToday(days: PrayerDay[], nowMs: number): TodayResult {
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  if (sorted.length === 0) return { kind: 'missing', dayKey: cityDayKey(nowMs, 0), lastDate: null };
  const offset = (sorted.find((d) => d.date === cityDayKey(nowMs, d.gmtOffset)) ?? sorted[sorted.length - 1]).gmtOffset;
  const key = cityDayKey(nowMs, offset);
  const i = sorted.findIndex((d) => d.date === key);
  if (i === -1) return { kind: 'missing', dayKey: key, lastDate: sorted[sorted.length - 1].date };
  return { kind: 'ok', today: sorted[i], tomorrow: sorted[i + 1] ?? null, dayKey: key };
}

/** Önbellekte bugünden itibaren kaç gün var (bugün dahil). */
export function daysAhead(days: PrayerDay[], todayKey: string): number {
  return days.filter((d) => d.date >= todayKey).length;
}

const REFRESH_AFTER_MS = 24 * 3600_000;
const MIN_DAYS_AHEAD = 7;

/** Ağdan yenileme gerekir mi? Bugün yoksa, 7 günden az kaldıysa ya da 24 saati geçtiyse. */
export function needsRefresh(cache: PrayerCache | null, nowMs: number): boolean {
  if (!cache) return true;
  const t = findToday(cache.days, nowMs);
  if (t.kind === 'missing') return true;
  if (daysAhead(cache.days, t.dayKey) < MIN_DAYS_AHEAD) return true;
  const age = nowMs - Date.parse(cache.savedAt);
  // Kayıt gelecekte görünüyorsa cihaz saati geri alınmıştır: güvenmeyip yenile.
  return age > REFRESH_AFTER_MS || age < -10 * 60_000;
}

// ─── Sıradaki vakit ─────────────────────────────────────────────────────────

export type PrayerStatus = {
  /** İçinde bulunulan vakit; imsaktan önce null (gece, önceki günün yatsısı). */
  current: PrayerKey | null;
  next: { key: PrayerKey; at: number; isTomorrow: boolean } | null;
  secondsToNext: number | null;
};

/**
 * Sıradaki vakit. Yatsıdan sonra yarının imsakı gerekir; yarın önbellekte yoksa
 * tahmin edilmez, `next: null` döner ve ekran bunu açıkça söyler.
 */
export function prayerStatus(today: PrayerDay, tomorrow: PrayerDay | null, nowMs: number): PrayerStatus {
  const ins = dayInstants(today);
  const upcoming = PRAYER_KEYS.find((k) => ins[k] > nowMs);
  const passed = [...PRAYER_KEYS].reverse().find((k) => ins[k] <= nowMs) ?? null;
  if (upcoming) {
    return { current: passed, next: { key: upcoming, at: ins[upcoming], isTomorrow: false }, secondsToNext: Math.ceil((ins[upcoming] - nowMs) / 1000) };
  }
  if (tomorrow) {
    const at = toInstant(tomorrow.date, tomorrow.times.imsak, tomorrow.gmtOffset);
    return { current: 'yatsi', next: { key: 'imsak', at, isTomorrow: true }, secondsToNext: Math.ceil((at - nowMs) / 1000) };
  }
  return { current: 'yatsi', next: null, secondsToNext: null };
}

export function formatCountdown(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, '0')).join(':');
}

// ─── Konum eşleme ───────────────────────────────────────────────────────────

/** Türkçe duyarlı sadeleştirme: "İSTANBUL" ≈ "istanbul" ≈ "Istanbul". */
export function normalizeName(s: string): string {
  return s
    .replace(/İ/g, 'i')
    .replace(/I/g, 'ı')
    .toLocaleLowerCase('tr')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ı/g, 'i')
    .replace(/\s+(ili|ilcesi|province|district|merkez)$/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function findByName<T extends { name: string }>(items: T[], ...candidates: (string | null | undefined)[]): T | null {
  for (const c of candidates) {
    if (!c) continue;
    const n = normalizeName(c);
    const hit = items.find((i) => normalizeName(i.name) === n);
    if (hit) return hit;
  }
  return null;
}
