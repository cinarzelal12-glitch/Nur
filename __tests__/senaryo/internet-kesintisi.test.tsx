/**
 * Senaryo: internet kesik açılış, sonra internet geri geliyor; şehir değişirken istek yarıda kalıyor;
 * tarih ilerliyor ve önbellekte bugün yok.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, screen, waitFor } from '@testing-library/react-native';

import { sampleMonth } from '@/features/prayer-times/sample';

import { samplePlace, seedSettings } from '../../test-utils/namazUi';
import { captureAppState, probe, renderPrayer } from '../../test-utils/prayerHarness';
import { textOf } from '../../test-utils/text';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

type R = { ok: true; value: unknown } | { ok: false; error: { kind: string; message: string } };
const mockApi = { next: [] as (() => Promise<R>)[], calls: 0 };
jest.mock('@/features/prayer-times/api', () => {
  const actual = jest.requireActual('@/features/prayer-times/api');
  return {
    ...actual,
    fetchPrayerTimes: () => {
      mockApi.calls++;
      const f = mockApi.next.shift();
      return f ? f() : Promise.resolve({ ok: false, error: { kind: 'network', message: 'Sunucuya ulaşılamadı.' } });
    },
  };
});

const offline = () => Promise.resolve<R>({ ok: false, error: { kind: 'network', message: 'Sunucuya ulaşılamadı.' } });
const online = (cityId: string, now = Date.now()) => () =>
  Promise.resolve<R>({ ok: true, value: { days: sampleMonth(cityId, now)!, fetchedAt: new Date(now).toISOString(), source: 'diyanet-awqat-salah' } });
const state = () => textOf(screen.getByTestId('probe')).split('|');

beforeEach(async () => {
  await AsyncStorage.clear();
  mockApi.next = [];
  mockApi.calls = 0;
});

it('çevrimdışı açılış: kayıtlı vakitler gösterilir, hata açıkça bildirilir; öne gelince kendiliğinden toparlanır', async () => {
  const app = captureAppState();
  await seedSettings();
  const old = Date.now() - 2 * 86400_000; // 2 gün önce kaydedilmiş (24 saati geçmiş: yenileme gerekir)
  await AsyncStorage.setItem(
    'nur:v1:prayer',
    JSON.stringify({ version: 1, place: samplePlace, source: 'diyanet-awqat-salah', fetchedAt: new Date(old).toISOString(), savedAt: new Date(old).toISOString(), days: sampleMonth(samplePlace.cityId, old) }),
  );
  mockApi.next = [offline];
  await renderPrayer();
  await waitFor(() => expect(state()[2]).toBe('error:network'));
  expect(state()[0]).toBe('ready'); // önbellek gösterilmeye devam
  expect(state()[3]).toBe('ok'); // bugün önbellekte var
  expect(state()[1]).toBe('idle');

  // İnternet geri geldi; kullanıcı uygulamaya döndü
  mockApi.next = [online(String(samplePlace.cityId))];
  await act(async () => app.foreground());
  await waitFor(() => expect(state()[2]).toBe('noerror'));
  expect(mockApi.calls).toBe(2);
});

it('önbellek yokken internet yok: "error" durumu, eski/uydurma vakit yok', async () => {
  captureAppState();
  await seedSettings();
  mockApi.next = [offline];
  await renderPrayer();
  await waitFor(() => expect(state()[0]).toBe('error'));
  expect(state()[3]).toBe('none');
});

it('şehir değiştirilirken önceki istek yarıda kalırsa "yenileniyor" durumu asılı kalmaz', async () => {
  captureAppState();
  await seedSettings();
  let release!: (r: R) => void;
  mockApi.next = [() => new Promise<R>((res) => (release = res)), online('ornek-kadikoy')];
  await renderPrayer();
  await waitFor(() => expect(state()[1]).toBe('refreshing'));
  // Yeni şehir seçildi
  await act(async () => probe.settings!.update({ place: { cityId: 'ornek-kadikoy', cityName: 'Kadıköy', stateName: 'İstanbul', countryName: 'Türkiye' } }));
  await waitFor(() => expect(state()[4]).toBe('Kadıköy'));
  // Eski şehrin yanıtı geç geldi: yok sayılmalı
  await act(async () => release({ ok: true, value: { days: sampleMonth(samplePlace.cityId, Date.now())!, fetchedAt: new Date().toISOString(), source: 'diyanet-awqat-salah' } }));
  expect(state()[4]).toBe('Kadıköy');
  expect(state()[1]).toBe('idle');
});

it('kayıtlı veri bitti (tarih ilerledi): eski gün bugünmüş gibi gösterilmez, yenileme istenir', async () => {
  captureAppState();
  await seedSettings();
  const longAgo = Date.now() - 40 * 86400_000; // 30 günlük veri 10 gün önce bitti
  await AsyncStorage.setItem(
    'nur:v1:prayer',
    JSON.stringify({ version: 1, place: samplePlace, source: 'diyanet-awqat-salah', fetchedAt: new Date(longAgo).toISOString(), savedAt: new Date(longAgo).toISOString(), days: sampleMonth(samplePlace.cityId, longAgo) }),
  );
  mockApi.next = [offline];
  await renderPrayer();
  await waitFor(() => expect(mockApi.calls).toBe(1));
  await waitFor(() => expect(state()[3]).toBe('missing'));
});

it('cihaz saati geri alındı (kayıt "gelecekte"): veri yenilenir', async () => {
  captureAppState();
  await seedSettings();
  const future = Date.now() + 3 * 86400_000;
  await AsyncStorage.setItem(
    'nur:v1:prayer',
    JSON.stringify({ version: 1, place: samplePlace, source: 'diyanet-awqat-salah', fetchedAt: new Date(future).toISOString(), savedAt: new Date(future).toISOString(), days: sampleMonth(samplePlace.cityId, Date.now()) }),
  );
  mockApi.next = [online(String(samplePlace.cityId))];
  await renderPrayer();
  await waitFor(() => expect(mockApi.calls).toBe(1));
});
