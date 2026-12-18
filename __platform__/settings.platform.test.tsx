/**
 * Ayarlar ekranı, iOS ve Android ön ayarlarıyla AYRI AYRI (jest.platforms.config.js).
 * Gerçek cihaz testi yerine geçmez: iki platformun kod yollarını ve metinlerini sınar.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { Linking, Platform } from 'react-native';

import { fakeCenter } from '../test-utils/fakeNotificationCenter';
import { seedSettings } from '../test-utils/namazUi';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-notifications', () => require('../test-utils/fakeNotificationCenter').fakeCenter.api);
const mockLoc = { status: { granted: false, canAskAgain: true }, requested: 0 };
jest.mock('expo-location', () => ({
  getForegroundPermissionsAsync: async () => ({ ...mockLoc.status, status: mockLoc.status.granted ? 'granted' : 'undetermined' }),
  requestForegroundPermissionsAsync: async () => {
    mockLoc.requested++;
    mockLoc.status = { granted: true, canAskAgain: true };
    return { ...mockLoc.status, status: 'granted' };
  },
}));

const OS = Platform.OS;
const lastSaved = (key: string) => {
  const w = (AsyncStorage.setItem as jest.Mock).mock.calls.filter(([k]) => k === key);
  return w.length ? JSON.parse(w.at(-1)![1]) : null;
};

beforeEach(() => {
  fakeCenter.state.scheduled.clear();
  // Kullanıcı bildirim iznini daha önce reddetmiş
  fakeCenter.state.permission = { granted: false, canAskAgain: false };
});

it(`${OS}: tercihler kalıcı saklanır; izin reddi açıkça bildirilir; konum izni istenir`, async () => {
  await seedSettings();
  await renderRouter('./src/app', { initialUrl: '/ayarlar' });
  await screen.findByTestId('row-city');

  // Tema
  await fireEvent.press(screen.getByTestId('theme-dark'));
  await waitFor(() => expect(lastSaved('nur:v1:settings')?.theme).toBe('dark'));
  expect(screen.getByTestId('theme-dark').props.accessibilityState.checked).toBe(true);

  // Kandil ve bayram bildirimleri ayrı
  await fireEvent(screen.getByTestId('switch-kandil'), 'valueChange', true);
  await waitFor(() => expect(lastSaved('nur:v1:calendar-reminders')).toMatchObject({ kandil: true, bayram: false }));
  await fireEvent(screen.getByTestId('switch-bayram'), 'valueChange', true);
  await waitFor(() => expect(lastSaved('nur:v1:calendar-reminders')).toMatchObject({ kandil: true, bayram: true }));
  await fireEvent.press(screen.getByTestId('timing-both'));
  await waitFor(() => expect(lastSaved('nur:v1:calendar-reminders')?.timing).toBe('both'));

  // İzin reddedildiği için uyarı ve platforma özgü yol
  const banner = await screen.findByTestId('permission-banner');
  expect(within(banner).getByText('Bildirim izni reddedildi')).toBeTruthy();
  expect(within(banner).getByText(OS === 'ios' ? /Ayarlar › NÛR › Bildirimler/ : /Ayarlar › Uygulamalar › NÛR › Bildirimler/)).toBeTruthy();
  const open = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined as never);
  await fireEvent.press(within(banner).getByTestId('open-settings'));
  expect(open).toHaveBeenCalled();
  // İzin yokken hiçbir bildirim kurulmaz
  expect(fakeCenter.state.scheduled.size).toBe(0);

  // Zikir titreşimi
  // Android'in yerel anahtarı değeri `on` adıyla taşır, iOS `value`
  const sw = screen.getByTestId('switch-haptics').props;
  expect(sw.value ?? sw.on).toBe(true);
  await fireEvent(screen.getByTestId('switch-haptics'), 'valueChange', false);
  await waitFor(() => expect(lastSaved('nur:v2:zikir')?.haptics).toBe(false));

  // Konum izni: sorulmamış → dokununca istenir
  await waitFor(() => expect(within(screen.getByTestId('row-location')).getByText(/Sorulmadı/)).toBeTruthy());
  await fireEvent.press(screen.getByTestId('row-location'));
  await waitFor(() => expect(mockLoc.requested).toBe(1));
  await waitFor(() => expect(within(screen.getByTestId('row-location')).getByText(/Verildi/)).toBeTruthy());

  // Bilgi sayfaları
  await fireEvent.press(screen.getByTestId('row-privacy'));
  expect(await screen.findByText(/Konumunuz saklanmaz/)).toBeTruthy();
});
