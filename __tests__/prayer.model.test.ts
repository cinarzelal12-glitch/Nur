import { matchPlace } from '@/features/prayer-times/location';
import {
  cityDayKey,
  findByName,
  findToday,
  formatCountdown,
  needsRefresh,
  normalizeName,
  prayerStatus,
  toInstant,
  type PrayerCache,
  type PrayerDay,
} from '@/features/prayer-times/model';
import { planNotifications, defaultPrefs, MAX_PENDING, type NotificationPrefs } from '@/features/notifications/planner';
import { ok } from '@/core/errors';

const T = { imsak: '06:28', gunes: '08:00', ogle: '12:59', ikindi: '15:20', aksam: '17:41', yatsi: '19:07' };
const day = (date: string, gmtOffset = 3, times = T): PrayerDay => ({ date, gmtOffset, hijri: null, times });
const month = (start: string, n: number, off = 3) =>
  Array.from({ length: n }, (_, i) => day(new Date(Date.parse(`${start}T00:00:00Z`) + i * 86400_000).toISOString().slice(0, 10), off));
const at = (iso: string) => Date.parse(iso);

describe('zaman ve saat dilimi', () => {
  it('şehrin yerel saati GMT farkıyla kesin ana çevrilir', () => {
    expect(new Date(toInstant('2026-12-12', '06:28', 3)).toISOString()).toBe('2026-12-12T03:28:00.000Z');
    expect(new Date(toInstant('2026-12-12', '06:28', -5)).toISOString()).toBe('2026-12-12T11:28:00.000Z');
  });

  it('şehrin günü cihazın saat diliminden bağımsızdır', () => {
    // UTC 22:30 = İstanbul'da ertesi gün 01:30
    expect(cityDayKey(at('2026-12-12T22:30:00Z'), 3)).toBe('2026-12-13');
    expect(cityDayKey(at('2026-12-12T22:30:00Z'), -5)).toBe('2026-12-12');
  });
});

describe('bugün ve bayat veri', () => {
  const days = month('2026-12-10', 3); // 10, 11, 12 Aralık

  it('bugünü ve yarını bulur', () => {
    const r = findToday(days, at('2026-12-11T09:00:00Z'));
    expect(r).toMatchObject({ kind: 'ok', dayKey: '2026-12-11' });
    if (r.kind === 'ok') expect(r.tomorrow?.date).toBe('2026-12-12');
  });

  it('bugün önbellekte yoksa önceki günü bugünmüş gibi DÖNDÜRMEZ', () => {
    const r = findToday(days, at('2026-12-14T09:00:00Z'));
    expect(r).toEqual({ kind: 'missing', dayKey: '2026-12-14', lastDate: '2026-12-12' });
  });

  it('İstanbul gece yarısından sonra yeni güne geçer (UTC hâlâ önceki gün)', () => {
    expect(findToday(days, at('2026-12-11T21:30:00Z'))).toMatchObject({ kind: 'ok', dayKey: '2026-12-12' });
  });

  it('yenileme: bugün yoksa, 7 günden az kaldıysa ya da 24 saat geçtiyse', () => {
    const cache = (d: PrayerDay[], savedAt: string): PrayerCache => ({
      version: 1,
      place: { cityId: 1, cityName: 'X', stateName: 'Y', countryName: 'Türkiye' },
      source: 'diyanet-awqat-salah',
      fetchedAt: savedAt,
      savedAt,
      days: d,
    });
    const now = at('2026-12-12T09:00:00Z');
    expect(needsRefresh(null, now)).toBe(true);
    expect(needsRefresh(cache(month('2026-12-12', 30), '2026-12-12T08:00:00Z'), now)).toBe(false);
    expect(needsRefresh(cache(month('2026-12-12', 5), '2026-12-12T08:00:00Z'), now)).toBe(true);
    expect(needsRefresh(cache(month('2026-12-12', 30), '2026-12-11T08:00:00Z'), now)).toBe(true);
    expect(needsRefresh(cache(month('2026-11-01', 30), '2026-12-12T08:00:00Z'), now)).toBe(true);
  });
});

describe('sıradaki vakit', () => {
  const d = day('2026-12-12');
  it('ikindi öncesi sıradaki ikindi, geri sayım doğru', () => {
    const s = prayerStatus(d, null, at('2026-12-12T11:00:00Z')); // 14:00 TR
    expect(s).toMatchObject({ current: 'ogle', next: { key: 'ikindi', isTomorrow: false }, secondsToNext: 80 * 60 });
  });
  it('imsaktan önce içinde bulunulan vakit yok', () => {
    expect(prayerStatus(d, null, at('2026-12-12T01:00:00Z')).current).toBeNull();
  });
  it('yatsıdan sonra yarının imsakı; yarın yoksa tahmin etmez', () => {
    const late = at('2026-12-12T20:00:00Z'); // 23:00 TR
    expect(prayerStatus(d, day('2026-12-13', 3, { ...T, imsak: '06:29' }), late)).toMatchObject({
      next: { key: 'imsak', isTomorrow: true },
      secondsToNext: (60 + 6 * 60 + 29) * 60,
    });
    expect(prayerStatus(d, null, late)).toEqual({ current: 'yatsi', next: null, secondsToNext: null });
  });
  it('geri sayım biçimi', () => expect(formatCountdown(3725)).toBe('01:02:05'));
});

describe('bildirim planı', () => {
  const prefs = (on: (keyof NotificationPrefs['enabled'])[], preMinutes: NotificationPrefs['preMinutes'] = 0): NotificationPrefs => ({
    enabled: { ...defaultPrefs.enabled, ...Object.fromEntries(on.map((k) => [k, true])) },
    preMinutes,
  });
  const now = at('2026-12-12T09:00:00Z'); // 12:00 TR

  it('hiçbir vakit açık değilse bildirim yok', () => {
    expect(planNotifications({ days: month('2026-12-12', 30), prefs: defaultPrefs, nowMs: now, placeName: 'İstanbul' })).toEqual([]);
  });

  it('yalnızca açık vakitler, geçmiş olanlar atlanır, kesin anlar doğru', () => {
    const plan = planNotifications({ days: month('2026-12-12', 2), prefs: prefs(['ogle', 'aksam']), nowMs: now, placeName: 'İstanbul' });
    expect(plan.filter((p) => p.kind === 'prayer').map((p) => p.id)).toEqual([
      'nur-2026-12-12-ogle',
      'nur-2026-12-12-aksam',
      'nur-2026-12-13-ogle',
      'nur-2026-12-13-aksam',
    ]);
    expect(new Date(plan[0].at).toISOString()).toBe('2026-12-12T09:59:00.000Z');
    expect(plan[0]).toMatchObject({ title: 'Öğle vakti', body: 'İstanbul · 12:59', channelId: 'prayer-v1' });
  });

  it('vakit öncesi hatırlatma ayrı bildirim olur', () => {
    const plan = planNotifications({ days: [day('2026-12-12')], prefs: prefs(['ikindi'], 15), nowMs: now, placeName: 'İstanbul' });
    const pre = plan.find((p) => p.kind === 'pre');
    expect(pre).toMatchObject({ id: 'nur-2026-12-12-ikindi-pre', title: 'İkindi vaktine 15 dakika', channelId: 'prayer-pre-v1' });
    expect(new Date(pre!.at).toISOString()).toBe('2026-12-12T12:05:00.000Z');
  });

  it(`iOS sınırı: en çok ${MAX_PENDING} bildirim, en yakınlar önce`, () => {
    const plan = planNotifications({
      days: month('2026-12-12', 30),
      prefs: prefs(['imsak', 'gunes', 'ogle', 'ikindi', 'aksam', 'yatsi'], 10),
      nowMs: now,
      placeName: 'İstanbul',
    });
    expect(plan).toHaveLength(MAX_PENDING);
    expect(plan.every((p, i) => i === 0 || p.at >= plan[i - 1].at)).toBe(true);
    // HATA DÜZELTMESİ: pencere veri bitmeden doluyorsa bildirimler sessizce kesilmez;
    // son vakit bildiriminden bir önceki günün akşamı "uygulamayı açın" hatırlatması kurulur.
    const refresh = plan.filter((p) => p.kind === 'refresh');
    expect(refresh).toHaveLength(1);
    const lastPrayer = plan.filter((p) => p.kind !== 'refresh').at(-1)!;
    expect(refresh[0].at).toBeLessThan(lastPrayer.at);
    expect(refresh[0].body).toMatch(/yarın bitiyor/);
  });

  it('veri pencereden önce biterse son günün akşamı güncelleme hatırlatması', () => {
    const plan = planNotifications({ days: month('2026-12-12', 3), prefs: prefs(['ogle']), nowMs: now, placeName: 'İstanbul' });
    const r = plan.find((p) => p.kind === 'refresh');
    expect(r?.id).toBe('nur-refresh-2026-12-14');
    expect(new Date(r!.at).toISOString()).toBe('2026-12-14T17:30:00.000Z');
  });

  it('cihaz saat dilimi değişse de anlar değişmez (yalnızca şehrin GMT farkı kullanılır)', () => {
    const a = planNotifications({ days: [day('2026-12-12')], prefs: prefs(['aksam']), nowMs: now, placeName: 'X' });
    expect(new Date(a[0].at).toISOString()).toBe('2026-12-12T14:41:00.000Z');
  });
});

describe('konumdan şehir', () => {
  const deps = {
    countries: async () => ok([{ id: 2, name: 'TÜRKİYE' }, { id: 13, name: 'ALMANYA' }]),
    states: async () => ok([{ id: 539, name: 'İSTANBUL' }, { id: 506, name: 'ANKARA' }]),
    cities: async (id: number | string) =>
      ok(id === 539 ? [{ id: 9541, name: 'İSTANBUL' }, { id: 9547, name: 'KADIKÖY' }] : [{ id: 9206, name: 'ANKARA' }]),
  };

  it('Türkçe duyarlı ad eşleme', () => {
    expect(normalizeName('İSTANBUL')).toBe(normalizeName('Istanbul'));
    expect(normalizeName('KADIKÖY')).toBe(normalizeName('Kadıköy'));
    expect(findByName([{ name: 'ŞANLIURFA' }], 'Sanliurfa')).toEqual({ name: 'ŞANLIURFA' });
  });

  it('il ve ilçe eşleşir', async () => {
    const r = await matchPlace({ region: 'İstanbul', subregion: 'Kadıköy', isoCountryCode: 'TR' }, deps);
    expect(r).toEqual({ ok: true, value: { cityId: 9547, cityName: 'Kadıköy', stateName: 'İstanbul', countryName: 'Türkiye', exact: true } });
  });

  it('ilçe eşleşmezse il merkezi önerilir ve bu belirtilir', async () => {
    const r = await matchPlace({ region: 'Ankara', subregion: 'Bilinmeyen', isoCountryCode: 'TR' }, deps);
    expect(r.ok && r.value).toMatchObject({ cityId: 9206, exact: false });
  });

  it('Türkiye dışı ya da eşleşmeyen il için açık hata', async () => {
    expect((await matchPlace({ region: 'Bavaria', isoCountryCode: 'DE' }, deps)).ok).toBe(false);
    const r = await matchPlace({ region: 'Atlantis', isoCountryCode: 'TR' }, deps);
    expect(!r.ok && r.error.message).toMatch(/eşleşmedi/);
  });
});
