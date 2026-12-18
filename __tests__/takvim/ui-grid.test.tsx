import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';

import { seedSettings } from '../../test-utils/namazUi';
import { freezeTime } from '../../test-utils/takvimUi';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
beforeEach(() => AsyncStorage.clear());
afterEach(() => jest.useRealTimers());

it('aylar arasında gezinir, gün seçer, dini günün ayrıntısını açar ve hatırlatmayı kaydeder', async () => {
  freezeTime();
  await seedSettings();
  await renderRouter('./src/app', { initialUrl: '/takvim' });

  const title = await screen.findByTestId('month-title');
  expect(within(title).getByText('Aralık 2026')).toBeTruthy();
  expect(within(title).getByText('Cemaziyelahir – Receb 1448')).toBeTruthy();

  // Sıradaki gün ve geri sayım
  expect(within(screen.getByTestId('next-event')).getByText('Miraç Kandili')).toBeTruthy();
  expect(within(screen.getByTestId('calendar-countdown')).getByText('22')).toBeTruthy();

  // Seçili gün: bugün, resmî hicri tarih
  expect(within(screen.getByTestId('selected-day')).getByText('3 Receb 1448 (hicri)')).toBeTruthy();

  // Regaib gününe dokun
  await fireEvent.press(screen.getByTestId('day-2026-12-10'));
  expect(within(screen.getByTestId('selected-day')).getByText('Regaib Kandili')).toBeTruthy();
  expect(within(screen.getByTestId('selected-day')).getByText('Üç Ayların Başlangıcı')).toBeTruthy();

  // Sonraki ay, Bugüne dön görünür
  await fireEvent.press(screen.getByLabelText('Sonraki ay'));
  expect(within(screen.getByTestId('month-title')).getByText('Ocak 2027')).toBeTruthy();
  expect(screen.getByTestId('go-today')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('day-2027-01-04'));
  await fireEvent.press(within(screen.getByTestId('selected-day')).getByText('Miraç Kandili'));

  // Ayrıntı
  const detail = await screen.findByTestId('event-detail');
  expect(within(detail).getByText('26 Receb 1448')).toBeTruthy();
  expect(screen.getByText(/4 Ocak Pazartesi akşamı başlar/)).toBeTruthy();
  expect(screen.getByTestId('detail-remind').props.value).toBe(false);
  await fireEvent(screen.getByTestId('detail-remind'), 'valueChange', true);
  await waitFor(async () =>
    expect(JSON.parse((await AsyncStorage.getItem('nur:v1:calendar-reminders'))!).include).toEqual(['2027-mirac']),
  );
  expect(screen.getByTestId('detail-remind').props.value).toBe(true);
});
