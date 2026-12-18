/**
 * Vakit verisi kaynağı.
 *
 *  - `EXPO_PUBLIC_NUR_API_URL` tanımlıysa: NÛR ara sunucusu → Diyanet Awqat Salah (resmî).
 *  - Tanımlı değilse ve geliştirme sürümündeyse: açıkça "ÖRNEK" etiketli örnek veri.
 *  - Tanımlı değilse ve üretim sürümündeyse: hata. Hiçbir koşulda tahmini vakit üretilmez.
 */
import { z } from 'zod';

import { fail, ok, type Result } from '@/core/errors';
import { fetchJson } from '@/core/http';

import { prayerResponseSchema, type PrayerDay } from './model';
import { sampleMonth, samplePlaces } from './sample';

export const API_URL = (process.env.EXPO_PUBLIC_NUR_API_URL ?? '').replace(/\/$/, '');

export type SourceKind = 'diyanet-awqat-salah' | 'sample' | 'none';

export function activeSource(): SourceKind {
  if (API_URL) return 'diyanet-awqat-salah';
  return __DEV__ ? 'sample' : 'none';
}

export type PlaceItem = { id: number | string; name: string };
const placesSchema = z.object({ items: z.array(z.object({ id: z.union([z.number(), z.string()]), name: z.string() })) });

async function getJson<S extends z.ZodType>(path: string, schema: S): Promise<Result<z.infer<S>>> {
  const r = await fetchJson(`${API_URL}${path}`);
  if (!r.ok) return r;
  const res = r.value;
  if (res.status === 503) return fail('quota', 'Vakit sunucusu şu an yoğun. Biraz sonra yeniden deneyin.');
  if (!res.ok) return fail('network', `Vakit sunucusu hata döndürdü (${res.status}).`);
  const parsed = schema.safeParse(res.body);
  if (!parsed.success) return fail('validation', 'Sunucudan gelen vakit verisi beklenen biçimde değil.', parsed.error);
  return ok(parsed.data);
}

const notConfigured = () =>
  fail('unknown', 'Vakit kaynağı yapılandırılmamış. Bu sürüm Diyanet verisine bağlı değil.');

export type MonthlyResult = { days: PrayerDay[]; fetchedAt: string; source: 'diyanet-awqat-salah' | 'sample' };

export async function fetchPrayerTimes(cityId: number | string, nowMs = Date.now()): Promise<Result<MonthlyResult>> {
  const src = activeSource();
  if (src === 'sample') {
    const days = sampleMonth(cityId, nowMs);
    return days ? ok({ days, fetchedAt: new Date(nowMs).toISOString(), source: 'sample' }) : fail('validation', 'Bu şehir için örnek veri yok.');
  }
  if (src === 'none') return notConfigured();
  const res = await getJson(`/v1/prayer-times?cityId=${encodeURIComponent(String(cityId))}`, prayerResponseSchema);
  if (!res.ok) return res;
  if (String(res.value.cityId) !== String(cityId)) return fail('validation', 'Sunucu başka bir şehrin vakitlerini döndürdü.');
  return ok({ days: res.value.days, fetchedAt: res.value.fetchedAt, source: 'diyanet-awqat-salah' });
}

export async function fetchCountries(): Promise<Result<PlaceItem[]>> {
  const src = activeSource();
  if (src === 'sample') return ok(samplePlaces.countries);
  if (src === 'none') return notConfigured();
  const r = await getJson('/v1/places/countries', placesSchema);
  return r.ok ? ok(r.value.items) : r;
}

export async function fetchStates(countryId: number | string): Promise<Result<PlaceItem[]>> {
  const src = activeSource();
  if (src === 'sample') return ok(samplePlaces.states);
  if (src === 'none') return notConfigured();
  const r = await getJson(`/v1/places/states?countryId=${encodeURIComponent(String(countryId))}`, placesSchema);
  return r.ok ? ok(r.value.items) : r;
}

export async function fetchCities(stateId: number | string): Promise<Result<PlaceItem[]>> {
  const src = activeSource();
  if (src === 'sample') return ok(samplePlaces.cities[String(stateId)] ?? []);
  if (src === 'none') return notConfigured();
  const r = await getJson(`/v1/places/cities?stateId=${encodeURIComponent(String(stateId))}`, placesSchema);
  return r.ok ? ok(r.value.items) : r;
}
