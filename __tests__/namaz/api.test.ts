/** Ara sunucu istemcisi: yanıt doğrulama ve hata eşleme. */
const day = { date: '2026-12-12', gmtOffset: 3, hijri: '3 Recep 1448', times: { imsak: '06:28', gunes: '08:00', ogle: '12:59', ikindi: '15:20', aksam: '17:41', yatsi: '19:07' } };
const respond = (status: number, body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status }));

function loadApi() {
  process.env.EXPO_PUBLIC_NUR_API_URL = 'https://api.test/';
  let mod!: typeof import('@/features/prayer-times/api');
  jest.isolateModules(() => {
    mod = require('@/features/prayer-times/api');
  });
  return mod;
}

afterEach(() => {
  delete process.env.EXPO_PUBLIC_NUR_API_URL;
});

describe('vakit kaynağı', () => {
  it('adres tanımlıysa Diyanet kaynağı kullanılır ve doğru URL çağrılır', async () => {
    const api = loadApi();
    expect(api.activeSource()).toBe('diyanet-awqat-salah');
    const f = jest.fn((_url: string) => respond(200, { cityId: 9541, source: 'diyanet-awqat-salah', fetchedAt: '2026-12-12T06:00:00Z', days: [day] }));
    globalThis.fetch = f as unknown as typeof fetch;
    const r = await api.fetchPrayerTimes(9541);
    expect(f.mock.calls[0][0]).toBe('https://api.test/v1/prayer-times?cityId=9541');
    expect(r).toMatchObject({ ok: true, value: { source: 'diyanet-awqat-salah', fetchedAt: '2026-12-12T06:00:00Z' } });
  });

  it('başka şehrin verisi, bozuk saat ya da yanlış kaynak reddedilir', async () => {
    const api = loadApi();
    globalThis.fetch = jest.fn(() => respond(200, { cityId: 1, source: 'diyanet-awqat-salah', fetchedAt: 'x', days: [day] })) as unknown as typeof fetch;
    expect(await api.fetchPrayerTimes(9541)).toMatchObject({ ok: false, error: { kind: 'validation' } });
    globalThis.fetch = jest.fn(() =>
      respond(200, { cityId: 9541, source: 'diyanet-awqat-salah', fetchedAt: 'x', days: [{ ...day, times: { ...day.times, ogle: '25:00' } }] }),
    ) as unknown as typeof fetch;
    expect(await api.fetchPrayerTimes(9541)).toMatchObject({ ok: false, error: { kind: 'validation' } });
    globalThis.fetch = jest.fn(() => respond(200, { cityId: 9541, source: 'baska-api', fetchedAt: 'x', days: [day] })) as unknown as typeof fetch;
    expect(await api.fetchPrayerTimes(9541)).toMatchObject({ ok: false, error: { kind: 'validation' } });
  });

  it('kota ve ağ hataları anlaşılır mesajla döner', async () => {
    const api = loadApi();
    globalThis.fetch = jest.fn(() => respond(503, { error: 'quota' })) as unknown as typeof fetch;
    expect(await api.fetchPrayerTimes(9541)).toMatchObject({ ok: false, error: { kind: 'quota' } });
    globalThis.fetch = jest.fn(() => Promise.reject(new TypeError('offline'))) as unknown as typeof fetch;
    expect(await api.fetchPrayerTimes(9541)).toMatchObject({ ok: false, error: { kind: 'network' } });
  });

  it('adres yoksa geliştirmede açıkça "sample", vakitler örnek', () => {
    let mod!: typeof import('@/features/prayer-times/api');
    jest.isolateModules(() => {
      mod = require('@/features/prayer-times/api');
    });
    expect(mod.activeSource()).toBe('sample');
  });
});
