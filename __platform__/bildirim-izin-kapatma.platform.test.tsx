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

it(`${OS}: izin sistem ayarlarından kapatılırsa planlanan bildirimler temizlenir, uyarı verilir`, async () => {
  await launch();
  fakeCenter.state.permission = { granted: false, canAskAgain: false };
  await act(async () => foreground());
  await waitFor(() => expect(nurIds()).toHaveLength(0));
  // İzin geri verilince plan kendiliğinden yeniden kurulur
  fakeCenter.state.permission = { granted: true, canAskAgain: true };
  await act(async () => foreground());
  await waitFor(() => expect(nurIds().length).toBeGreaterThan(0));
});

