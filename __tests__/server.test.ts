/**
 * @jest-environment node
 */
import { AwqatClient, MemoryTokenStore } from '../server/src/awqat';
import { handle, MemoryCache } from '../server/src/handler';
import { NormalizeError, normalizeDay, normalizeDays } from '../server/src/normalize';
import { QuranEncClient } from '../server/src/quranenc';

const item = (date: string, over: Record<string, unknown> = {}) => ({
  fajr: '06:28',
  sunrise: '08:00',
  dhuhr: '12:59',
  asr: '15:20',
  maghrib: '17:41',
  isha: '19:07',
  gregorianDateShort: `${date.slice(8)}.${date.slice(5, 7)}.${date.slice(0, 4)}`,
  gregorianDateShortIso8601: `${date}T00:00:00`,
  hijriDateLong: '3 Recep 1448',
  greenwichMeanTimeZone: 3,
  ...over,
});

/** Diyanet sunucusunun davranışını taklit eden sahte fetch: çağrıları kaydeder. */
function fakeAwqat(opts: { failRefresh?: boolean; quotaOn?: string; expireFirstToken?: boolean } = {}) {
  const calls: string[] = [];
  let n = 0;
  const ok = (data: unknown) => new Response(JSON.stringify({ success: true, message: null, data }), { status: 200 });
  const f = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const path = url.replace('https://awqatsalah.diyanet.gov.tr', '');
    calls.push(`${init?.method ?? 'GET'} ${path}`);
    if (path === '/Auth/Login') {
      const body = JSON.parse(String(init?.body));
      if (body.email !== 'e@x' || body.password !== 'p') return new Response('{}', { status: 401 });
      n++;
      return ok({ accessToken: `A${n}`, refreshToken: `R${n}` });
    }
    if (path.startsWith('/Auth/RefreshToken/')) {
      if (opts.failRefresh) return new Response(JSON.stringify({ success: false, message: 'expired' }), { status: 400 });
      n++;
      return ok({ accessToken: `A${n}`, refreshToken: `R${n}` });
    }
    const auth = new Headers(init?.headers).get('Authorization');
    if (opts.expireFirstToken && auth === 'Bearer A1') return new Response('{}', { status: 401 });
    if (opts.quotaOn && path.includes(opts.quotaOn)) return new Response('{}', { status: 429 });
    if (path === '/api/Place/Countries') return ok([{ id: 2, code: 'TURKIYE', name: 'TÜRKİYE' }]);
    if (path === '/api/Place/States/2') return ok([{ id: 539, code: 'ISTANBUL', name: 'İSTANBUL' }]);
    if (path === '/api/Place/Cities/539') return ok([{ id: 9541, code: 'ISTANBUL', name: 'İSTANBUL' }]);
    if (path === '/api/PrayerTime/Monthly/9541') return ok([item('2026-12-12'), item('2026-12-13')]);
    if (path === '/api/PrayerTime/Monthly/1') return ok([item('2026-12-12', { asr: '11:00' })]);
    return new Response('{}', { status: 404 });
  }) as typeof fetch;
  return { f, calls };
}

const NOW = Date.parse('2026-12-12T06:00:00Z');

function setup(opts?: Parameters<typeof fakeAwqat>[0]) {
  const { f, calls } = fakeAwqat(opts);
  let now = NOW;
  const client = new AwqatClient({ email: 'e@x', password: 'p', fetch: f, tokens: new MemoryTokenStore(), now: () => now });
  const cache = new MemoryCache(() => now);
  const get = (path: string) => handle(new Request(`https://api.nur.app${path}`), { client, cache, now: () => now });
  return { get, calls, advance: (ms: number) => (now += ms) };
}

describe('normalize', () => {
  it('Diyanet alanlarını NÛR biçimine çevirir', () => {
    expect(normalizeDay(item('2026-12-12'))).toEqual({
      date: '2026-12-12',
      gmtOffset: 3,
      hijri: '3 Recep 1448',
      times: { imsak: '06:28', gunes: '08:00', ogle: '12:59', ikindi: '15:20', aksam: '17:41', yatsi: '19:07' },
    });
  });

  it('ISO tarih yoksa gg.aa.yyyy okunur', () => {
    expect(normalizeDay(item('2026-12-12', { gregorianDateShortIso8601: undefined })).date).toBe('2026-12-12');
  });

  it('eksik, bozuk ya da sırasız vakitte yanıtın tamamını reddeder', () => {
    expect(() => normalizeDay(item('2026-12-12', { isha: undefined }))).toThrow(NormalizeError);
    expect(() => normalizeDay(item('2026-12-12', { fajr: '6:28' }))).toThrow(NormalizeError);
    expect(() => normalizeDay(item('2026-12-12', { asr: '11:00' }))).toThrow(/sıralı değil/);
    expect(() => normalizeDay(item('2026-12-12', { greenwichMeanTimeZone: undefined }))).toThrow(/saat dilimi/);
    expect(() => normalizeDays([item('2026-12-12'), item('2026-12-12')])).toThrow(/iki kez/);
    expect(() => normalizeDays([])).toThrow(/boş/);
  });
});

describe('ara sunucu', () => {
  it('giriş yapar, vakitleri normalize eder, kaynak ve alınma zamanını ekler', async () => {
    const { get, calls } = setup();
    const res = await get('/v1/prayer-times?cityId=9541');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ cityId: 9541, source: 'diyanet-awqat-salah', fetchedAt: '2026-12-12T06:00:00.000Z' });
    expect(body.days.map((d: { date: string }) => d.date)).toEqual(['2026-12-12', '2026-12-13']);
    expect(calls).toEqual(['POST /Auth/Login', 'GET /api/PrayerTime/Monthly/9541']);
  });

  it('aynı gün aynı şehir için Diyanet\'e ikinci istek gitmez (kota korunur)', async () => {
    const { get, calls } = setup();
    await get('/v1/prayer-times?cityId=9541');
    await get('/v1/prayer-times?cityId=9541');
    expect(calls.filter((c) => c.includes('Monthly'))).toHaveLength(1);
  });

  it('45 dakika sonra yenileme belirteci kullanılır, yeniden giriş yapılmaz', async () => {
    const { get, calls, advance } = setup();
    await get('/v1/places/countries');
    advance(46 * 60 * 1000);
    await get('/v1/places/states?countryId=2');
    expect(calls).toEqual(['POST /Auth/Login', 'GET /api/Place/Countries', 'GET /Auth/RefreshToken/R1', 'GET /api/Place/States/2']);
  });

  it('yenileme başarısızsa yeniden giriş yapar', async () => {
    const { get, calls, advance } = setup({ failRefresh: true });
    await get('/v1/places/countries');
    advance(46 * 60 * 1000);
    const res = await get('/v1/places/states?countryId=2');
    expect(res.status).toBe(200);
    expect(calls.filter((c) => c === 'POST /Auth/Login')).toHaveLength(2);
  });

  it('401 alınırsa belirteci yenileyip bir kez tekrar dener', async () => {
    const { get, calls } = setup({ expireFirstToken: true });
    const res = await get('/v1/places/countries');
    expect(res.status).toBe(200);
    expect(calls).toEqual(['POST /Auth/Login', 'GET /api/Place/Countries', 'GET /Auth/RefreshToken/R1', 'GET /api/Place/Countries']);
  });

  it('kota dolunca 503 ve "quota" döner, ayrıntı sızdırmaz', async () => {
    const { get } = setup({ quotaOn: 'Monthly' });
    const res = await get('/v1/prayer-times?cityId=9541');
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: 'quota' });
  });

  it('Diyanet verisi doğrulamadan geçmezse önbelleğe yazılmaz ve 502 döner', async () => {
    const { get, calls } = setup();
    expect((await get('/v1/prayer-times?cityId=1')).status).toBe(502);
    expect((await get('/v1/prayer-times?cityId=1')).status).toBe(502);
    expect(calls.filter((c) => c.includes('Monthly/1'))).toHaveLength(2);
  });

  it('geçersiz parametre ve bilinmeyen yol', async () => {
    const { get } = setup();
    expect((await get('/v1/prayer-times?cityId=abc')).status).toBe(400);
    expect((await get('/v1/places/cities')).status).toBe(400);
    expect((await get('/v1/yok')).status).toBe(404);
  });

  it('il ve ilçe listeleri', async () => {
    const { get } = setup();
    expect(await (await get('/v1/places/cities?stateId=539')).json()).toEqual({
      items: [{ id: 9541, code: 'ISTANBUL', name: 'İSTANBUL' }],
    });
  });

  it('kimlik bilgisi yoksa istemci kurulmaz', () => {
    expect(() => new AwqatClient({ email: '', password: '' })).toThrow(/AWQAT_EMAIL/);
  });
});

describe('takvim uç noktaları', () => {
  it('yıl listesi ve yıl dosyası', async () => {
    const { get } = setup();
    expect(await (await get('/v1/religious-calendar')).json()).toEqual({ years: [{ year: 2026, revision: 1 }, { year: 2027, revision: 1 }] });
    const f = await (await get('/v1/religious-calendar/2027')).json();
    expect(f.year).toBe(2027);
    expect((await get('/v1/religious-calendar/1999')).status).toBe(404);
  });
});

describe('günün ayeti uç noktası (QuranEnc)', () => {
  // Biçim QuranEnc API belgelerindeki alanlarla; metinler test için yer tutucu.
  function fakeEnc(over: { wrongAya?: boolean; failMeta?: boolean } = {}) {
    const calls: string[] = [];
    const f = async (u: string) => {
      calls.push(u);
      if (u.endsWith('/translations/list/tr')) {
        if (over.failMeta) return new Response('x', { status: 500 });
        return Response.json({
          translations: [{ key: 'turkish_rwwad', title: 'Türkçe Tercüme - Rowwad', version: '1.0.4', last_update: 1759071052 }],
        });
      }
      const m = /\/translation\/aya\/(\w+)\/(\d+)\/(\d+)$/.exec(u)!;
      return Response.json({
        result: { id: '1', sura: m[2], aya: over.wrongAya ? '99' : m[3], arabic_text: `AR ${m[2]}:${m[3]}`, translation: `TR ${m[2]}:${m[3]}`, footnotes: '' },
      });
    };
    return { f, calls };
  }
  const run = (path: string, over?: Parameters<typeof fakeEnc>[0]) => {
    const { f, calls } = fakeEnc(over);
    const { client } = (() => {
      const a = fakeAwqat();
      return { client: new AwqatClient({ email: 'e', password: 'p', fetch: a.f, tokens: new MemoryTokenStore() }) };
    })();
    const cache = new MemoryCache();
    const quranEnc = new QuranEncClient({ fetch: f as never });
    const get = (p: string) => handle(new Request(`https://api.nur.app${p}`), { client, cache, quranEnc, translationKey: 'turkish_rwwad' });
    return { res: get(path), get, calls };
  };

  it('ayetleri sürüm bilgisiyle döndürür ve önbelleğe alır', async () => {
    const { res, get, calls } = run('/v1/ayahs?refs=94:5-6,13:28');
    const body = await (await res).json();
    expect(body.translation).toMatchObject({ key: 'turkish_rwwad', version: '1.0.4' });
    expect(body.items.map((i: { ref: string }) => i.ref)).toEqual(['94:5-6', '13:28']);
    expect(body.items[0].verses).toEqual([
      { n: 5, arabic: 'AR 94:5', translation: 'TR 94:5', footnotes: null },
      { n: 6, arabic: 'AR 94:6', translation: 'TR 94:6', footnotes: null },
    ]);
    const before = calls.length;
    await (await get('/v1/ayahs?refs=13:28')).json();
    expect(calls.length).toBe(before);
  });

  it('geçersiz referansları ve eşleşmeyen yanıtları reddeder', async () => {
    expect((await run('/v1/ayahs?refs=13:44').res).status).toBe(400); // Rad 43 ayet
    expect((await run('/v1/ayahs?refs=115:1').res).status).toBe(400);
    expect((await run('/v1/ayahs?refs=2:1-9').res).status).toBe(400);
    expect((await run('/v1/ayahs').res).status).toBe(400);
    const bad = await run('/v1/ayahs?refs=13:28', { wrongAya: true }).res;
    expect(bad.status).toBe(502);
    expect(await bad.json()).toEqual({ error: 'invalid_upstream_data' });
    expect((await run('/v1/ayahs?refs=13:28', { failMeta: true }).res).status).toBe(502);
  });
});
