/**
 * NÛR ara sunucusu yönlendiricisi (çalışma ortamından bağımsız; Worker ve testler aynı kodu kullanır).
 *
 *  GET /v1/places/countries
 *  GET /v1/places/states?countryId=2
 *  GET /v1/places/cities?stateId=539
 *  GET /v1/prayer-times?cityId=9541       → yaklaşık 30 günlük vakit (Diyanet "Monthly")
 *  GET /v1/religious-calendar           → yıllar ve revizyonları
 *  GET /v1/religious-calendar/2027      → Diyanet yıl dosyası (uygulamadaki şemayla)
 *  GET /v1/ayahs?refs=94:5-6,13:28      → Arapça metin + Türkçe meal (QuranEnc), en çok 14 referans
 *  GET /v1/health
 *
 * Önbellek: aynı şehir için Diyanet'e günde en çok bir istek gider; binlerce kullanıcı
 * aynı ili sorsa da kota tükenmez.
 */
import { AwqatClient, AwqatError } from './awqat';
import { NormalizeError, normalizeDays, normalizePlaces, type NurPlace, type NurPrayerDay } from './normalize';
import { CALENDAR_FILES } from './calendar';
import { QuranEncClient, QuranEncError, type EncVerse, type TranslationMeta } from './quranenc';
import { formatRef, parseRef, verseNumbers } from '../../src/data/quran/ref';

export interface CacheStore {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, ttlSeconds: number): Promise<void>;
}

export class MemoryCache implements CacheStore {
  private m = new Map<string, { v: string; exp: number }>();
  constructor(private now: () => number = Date.now) {}
  async get(key: string) {
    const e = this.m.get(key);
    if (!e) return null;
    if (e.exp < this.now()) {
      this.m.delete(key);
      return null;
    }
    return e.v;
  }
  async put(key: string, value: string, ttl: number) {
    this.m.set(key, { v: value, exp: this.now() + ttl * 1000 });
  }
}

export type PrayerTimesResponse = {
  cityId: number;
  source: 'diyanet-awqat-salah';
  fetchedAt: string; // ISO; Diyanet'ten en son ne zaman alındı
  days: NurPrayerDay[];
};

export type AyahsResponse = {
  source: { name: 'QuranEnc.com'; url: string; arabic: string };
  translation: TranslationMeta;
  fetchedAt: string;
  items: { ref: string; surah: number; from: number; to: number; verses: EncVerse[] }[];
};

export type Deps = {
  client: AwqatClient;
  quranEnc?: QuranEncClient;
  /** QuranEnc meal anahtarı; varsayılan turkish_rwwad. */
  translationKey?: string;
  cache: CacheStore;
  now?: () => number;
  allowedOrigin?: string;
};

const PLACE_TTL = 30 * 24 * 3600;
const PRAYER_TTL = 12 * 3600;
const MEAL_META_TTL = 24 * 3600;
const VERSE_TTL = 30 * 24 * 3600;
const MAX_REFS = 14;

function json(status: number, body: unknown, origin = '*', maxAge = 0): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': origin,
      'Cache-Control': maxAge > 0 ? `public, max-age=${maxAge}` : 'no-store',
    },
  });
}

function positiveInt(v: string | null): number | null {
  return v && /^\d{1,9}$/.test(v) ? Number(v) : null;
}

async function cached<T>(cache: CacheStore, key: string, ttl: number, load: () => Promise<T>): Promise<T> {
  const hit = await cache.get(key);
  if (hit) return JSON.parse(hit) as T;
  const value = await load();
  await cache.put(key, JSON.stringify(value), ttl);
  return value;
}

export async function handle(req: Request, deps: Deps): Promise<Response> {
  const origin = deps.allowedOrigin ?? '*';
  const now = deps.now ?? Date.now;
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, OPTIONS' },
    });
  }
  if (req.method !== 'GET') return json(405, { error: 'method_not_allowed' }, origin);

  const url = new URL(req.url);
  try {
    switch (url.pathname) {
      case '/v1/religious-calendar':
        return json(200, { years: CALENDAR_FILES.map((f) => ({ year: f.year, revision: f.revision })) }, origin, 3600);

      case '/v1/ayahs': {
        const raw = (url.searchParams.get('refs') ?? '').split(',').filter(Boolean);
        if (raw.length === 0 || raw.length > MAX_REFS) return json(400, { error: `refs: 1–${MAX_REFS} referans` }, origin);
        const refs = raw.map(parseRef);
        if (refs.some((r) => r === null)) return json(400, { error: 'geçersiz referans' }, origin);
        const qe = deps.quranEnc ?? new QuranEncClient();
        const key = deps.translationKey ?? 'turkish_rwwad';
        const meta = await cached<TranslationMeta>(deps.cache, `qe:meta:${key}`, MEAL_META_TTL, () => qe.translationMeta(key));
        const items = await Promise.all(
          refs.map(async (r) => ({
            ref: formatRef(r!),
            ...r!,
            verses: await Promise.all(
              verseNumbers(r!).map((n) =>
                // Sürüm anahtarda: QuranEnc yeni sürüm yayımlayınca eski meal kullanılmaz.
                cached<EncVerse>(deps.cache, `qe:v:${key}:${meta.version}:${r!.surah}:${n}`, VERSE_TTL, () => qe.verse(key, r!.surah, n)),
              ),
            ),
          })),
        );
        const body: AyahsResponse = {
          source: { name: 'QuranEnc.com', url: 'https://quranenc.com', arabic: "Medine Mushafı (Hafs) Uthmani metni" },
          translation: meta,
          fetchedAt: new Date(now()).toISOString(),
          items,
        };
        return json(200, body, origin, 3600);
      }

      case '/v1/health':
        return json(200, { ok: true }, origin);

      case '/v1/places/countries': {
        const items = await cached<NurPlace[]>(deps.cache, 'places:countries', PLACE_TTL, async () =>
          normalizePlaces(await deps.client.get('/api/Place/Countries')),
        );
        return json(200, { items }, origin, 86400);
      }

      case '/v1/places/states': {
        const id = positiveInt(url.searchParams.get('countryId'));
        if (id === null) return json(400, { error: 'countryId gerekli' }, origin);
        const items = await cached<NurPlace[]>(deps.cache, `places:states:${id}`, PLACE_TTL, async () =>
          normalizePlaces(await deps.client.get(`/api/Place/States/${id}`)),
        );
        return json(200, { items }, origin, 86400);
      }

      case '/v1/places/cities': {
        const id = positiveInt(url.searchParams.get('stateId'));
        if (id === null) return json(400, { error: 'stateId gerekli' }, origin);
        const items = await cached<NurPlace[]>(deps.cache, `places:cities:${id}`, PLACE_TTL, async () =>
          normalizePlaces(await deps.client.get(`/api/Place/Cities/${id}`)),
        );
        return json(200, { items }, origin, 86400);
      }

      case '/v1/prayer-times': {
        const id = positiveInt(url.searchParams.get('cityId'));
        if (id === null) return json(400, { error: 'cityId gerekli' }, origin);
        const day = new Date(now()).toISOString().slice(0, 10);
        const body = await cached<PrayerTimesResponse>(deps.cache, `pt:${id}:${day}`, PRAYER_TTL, async () => ({
          cityId: id,
          source: 'diyanet-awqat-salah',
          fetchedAt: new Date(now()).toISOString(),
          days: normalizeDays(await deps.client.get(`/api/PrayerTime/Monthly/${id}`)),
        }));
        return json(200, body, origin, 3600);
      }

      default: {
        const m = /^\/v1\/religious-calendar\/(\d{4})$/.exec(url.pathname);
        const file = m ? CALENDAR_FILES.find((f) => f.year === Number(m[1])) : undefined;
        if (file) return json(200, file, origin, 3600);
        return json(404, { error: 'not_found' }, origin);
      }
    }
  } catch (e) {
    if (e instanceof AwqatError) {
      const status = e.kind === 'quota' ? 503 : e.kind === 'auth' ? 502 : 502;
      // Ayrıntı sunucu günlüğüne; istemciye yalnızca tür.
      console.error('[nur-api]', e.kind, e.message);
      return json(status, { error: e.kind }, origin);
    }
    if (e instanceof QuranEncError) {
      console.error('[nur-api] quranenc', e.kind, e.message);
      return json(502, { error: e.kind === 'invalid' ? 'invalid_upstream_data' : 'quranenc_unavailable' }, origin);
    }
    if (e instanceof NormalizeError) {
      console.error('[nur-api] doğrulama', e.message);
      return json(502, { error: 'invalid_upstream_data' }, origin);
    }
    console.error('[nur-api] beklenmeyen', e);
    return json(500, { error: 'internal' }, origin);
  }
}
