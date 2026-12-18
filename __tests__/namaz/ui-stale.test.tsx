import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';

import { samplePlace, seedSettings } from '../../test-utils/namazUi';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
beforeEach(() => AsyncStorage.clear());

it('önbellekte bugün yoksa ve güncelleme başarısızsa eski gün bugünmüş gibi gösterilmez', async () => {
  await seedSettings({ dataState: 'error' });
  const old = { imsak: '06:00', gunes: '07:30', ogle: '12:40', ikindi: '15:10', aksam: '17:35', yatsi: '19:00' };
  await AsyncStorage.setItem(
    'nur:v1:prayer',
    JSON.stringify({
      version: 1,
      place: samplePlace,
      source: 'sample',
      fetchedAt: '2026-11-01T06:00:00.000Z',
      savedAt: '2026-11-01T06:00:00.000Z',
      days: [{ date: '2026-11-01', gmtOffset: 3, hijri: null, times: old }],
    }),
  );
  await renderRouter('./src/app', { initialUrl: '/namaz' });
  await waitFor(() => expect(screen.getByText('Bugünün vakitleri henüz alınamadı')).toBeTruthy());
  expect(screen.queryByTestId('tile-ogle')).toBeNull();
  expect(screen.queryByText('12:40')).toBeNull();
  expect(screen.getByText(/Eski günün vakitleri bugünmüş/)).toBeTruthy();
});
