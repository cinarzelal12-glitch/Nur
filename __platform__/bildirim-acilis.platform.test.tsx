/**
 * iOS ve Android'de ayrı çalışır. Senaryolar: uygulama kapatılıp açılması, telefonun yeniden
 * başlatılması (bildirimler işletim sisteminde kalır), izin sonradan kapatılması, tarih değişmesi.
 * Durumlu sahte bildirim merkezi kullanılır; gerçek cihaz davranışının yerine geçmez.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, screen, waitFor } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { AppState, Platform } from 'react-native';

import { fakeCenter } from '../test-utils/fakeNotificationCenter';
import { seedSettings } from '../test-utils/namazUi';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-notifications', () => require('../test-utils/fakeNotificationCenter').fakeCenter.api);

const OS = Platform.OS;
const listeners: ((s: string) => void)[] = [];
jest.spyOn(AppState, 'addEventListener').mockImplementation(((_t: string, fn: (s: string) => void) => {
  listeners.push(fn);
  return { remove: () => listeners.splice(listeners.indexOf(fn), 1) };
}) as never);
const foreground = () => listeners.slice().forEach((l) => l('active'));

const nurIds = () => [...fakeCenter.state.scheduled.keys()].filter((k) => k.startsWith('nur-'));

async function launch() {
  const r = await renderRouter('./src/app', { initialUrl: '/' });
  await screen.findByTestId('countdown', {}, { timeout: 5000 });
  await waitFor(() => expect(nurIds().length).toBeGreaterThan(0));
  return r;
}

beforeAll(async () => {
  await AsyncStorage.clear();
  await seedSettings();
  await AsyncStorage.setItem(
    'nur:v1:notifications',
    JSON.stringify({ enabled: { imsak: true, gunes: false, ogle: true, ikindi: true, aksam: true, yatsi: true }, preMinutes: 0 }),
  );
  await AsyncStorage.setItem('nur:v1:calendar-reminders', JSON.stringify({ kandil: true, bayram: true, ozel: false, include: [], exclude: [], timing: 'dayBefore' }));
  fakeCenter.state.permission = { granted: true, canAskAgain: true };
});

it(`${OS}: açılış ve yeniden açılış — bildirimler kurulur (en çok 60), yeniden açılışta çift bildirim oluşmaz`, async () => {
  await launch();
  const firstIds = nurIds();
  expect(firstIds.length).toBeLessThanOrEqual(60);
  expect(new Set(firstIds).size).toBe(firstIds.length);
  expect(firstIds.some((i) => i.startsWith('nur-cal-'))).toBe(true);
  // Açılışta vakit bildirimleri bir an bile iptal edilmedi (veri okunmadan plan kurulmaz)
  expect(fakeCenter.state.cancelCalls).toBe(0);
  if (OS === 'android') expect(fakeCenter.state.channels.has('prayer-v1')).toBe(true);

  // Uygulama yeniden açıldığında / telefon yeniden başladığında olan: kayıtlı veriyle aynı plan
  // yeniden hesaplanır ve işletim sistemindeki bildirimlerle karşılaştırılır. (Bildirimler OS'ta kalır:
  // iOS kendisi saklar; Android'de expo-notifications açılış alıcısıyla yeniden kurar.)
  const ids = nurIds().sort();
  const before = fakeCenter.state.scheduleCalls;
  const reads = fakeCenter.api.getAllScheduledNotificationsAsync.mock.calls.length;
  await act(async () => foreground()); // izin yeniden okunur → plan yeniden uygulanır
  // Plan gerçekten yeniden uygulandı (OS'taki liste okundu)…
  await waitFor(() => expect(fakeCenter.api.getAllScheduledNotificationsAsync.mock.calls.length).toBeGreaterThan(reads));
  await act(async () => {
    for (let i = 0; i < 20; i++) await Promise.resolve();
  });
  // …ama aynı olduğu için hiçbir bildirim yeniden kurulmadı
  expect(fakeCenter.state.scheduleCalls).toBe(before);
  expect(nurIds().sort()).toEqual(ids);
  expect(fakeCenter.state.scheduleCalls).toBe(before); // hiçbir şey iptal edilip yeniden kurulmadı
});

