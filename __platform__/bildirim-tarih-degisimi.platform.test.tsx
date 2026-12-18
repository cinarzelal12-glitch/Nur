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

it(`${OS}: saat/tarih ileri alınınca geçmiş bildirimler plandan düşer, yinelenen olmaz`, async () => {
  await launch();
  const before = nurIds();
  // Cihaz saati 2 gün ileri: yalnızca Date.now kaydırılır (zamanlayıcılar ve React gerçek kalır).
  const real = Date.now.bind(Date);
  const shift = 2 * 86400_000;
  const spy = jest.spyOn(Date, 'now').mockImplementation(() => real() + shift);
  const later = real() + shift;
  // Öne geliş: izin yeniden okunur → plan yeni "şimdi" ile yeniden kurulur
  await act(async () => foreground());
  await waitFor(() => expect(nurIds()).not.toEqual(before));
  const all = [...fakeCenter.state.scheduled.values()].filter((n) => n.identifier.startsWith('nur-'));
  expect(all.length).toBeGreaterThan(0);
  expect(all.every((n) => (n.trigger.date as Date).getTime() > later - 1000)).toBe(true);
  expect(new Set(all.map((n) => n.identifier)).size).toBe(all.length);
  spy.mockRestore();
});
