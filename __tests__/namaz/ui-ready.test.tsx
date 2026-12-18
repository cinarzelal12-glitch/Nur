import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';

import { samplePlace, seedSettings } from '../../test-utils/namazUi';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
beforeEach(() => AsyncStorage.clear());

it('şehir seçiliyken altı vakit, sıradaki vakit, kaynak ve son güncelleme görünür', async () => {
  await seedSettings();
  await renderRouter('./src/app', { initialUrl: '/namaz' });
  await waitFor(() => expect(screen.getByTestId('tile-ogle')).toBeTruthy());
  for (const k of ['imsak', 'gunes', 'ogle', 'ikindi', 'aksam', 'yatsi']) expect(screen.getByTestId(`tile-${k}`)).toBeTruthy();
  expect(screen.getByTestId('countdown')).toBeTruthy();
  expect(screen.getByTestId('source-line').props.children).toMatch(/Diyanet verisi değildir/);
  expect(screen.getByText('ÖRNEK VERİ')).toBeTruthy(); // rozet Türkçe büyük harfle
  expect(screen.getByTestId('last-updated')).toBeTruthy();
  // önbelleğe yazıldı
  await waitFor(async () => expect(JSON.parse((await AsyncStorage.getItem('nur:v1:prayer'))!).place.cityId).toBe(samplePlace.cityId));
});
