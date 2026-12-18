import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';

import { samplePlace, seedSettings } from '../../test-utils/namazUi';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
beforeEach(() => AsyncStorage.clear());

it('şehir yoksa seçime yönlendirir; il → ilçe seçilince vakitler gelir ve seçim saklanır', async () => {
  await seedSettings({ place: null });
  const r = await renderRouter('./src/app', { initialUrl: '/namaz' });
  await waitFor(() => expect(screen.getByText('Şehir seçilmedi')).toBeTruthy());
  await fireEvent.press(screen.getAllByText('Şehir seç').at(-1)!);
  await waitFor(() => expect(r).toHavePathname('/sehir-sec'));
  await waitFor(() => expect(screen.getByTestId('place-ornek-istanbul')).toBeTruthy());
  await fireEvent.changeText(screen.getByTestId('place-search'), 'ista');
  expect(screen.queryByTestId('place-ornek-ankara')).toBeNull();
  await fireEvent.press(screen.getByTestId('place-ornek-istanbul'));
  await waitFor(() => expect(screen.getByTestId('place-ornek-kadikoy')).toBeTruthy());
  await fireEvent.press(screen.getByTestId('place-ornek-kadikoy'));
  await waitFor(() => expect(r).toHavePathname('/namaz'));
  await waitFor(() => expect(screen.getByTestId('tile-aksam')).toBeTruthy());
  const saved = JSON.parse((await AsyncStorage.getItem('nur:v1:settings'))!);
  expect(saved.place).toEqual({ cityId: 'ornek-kadikoy', cityName: 'Kadıköy', stateName: 'İstanbul', countryName: 'Türkiye (örnek)' });
});
