import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, screen, within } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';

import { seedSettings } from '../../test-utils/namazUi';
import { freezeTime } from '../../test-utils/takvimUi';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
beforeEach(() => AsyncStorage.clear());
afterEach(() => jest.useRealTimers());

it('ana sayfadaki yaklaşan gün kartı resmî takvimden gelir ve ayrıntıyı açar', async () => {
  freezeTime();
  await seedSettings();
  await renderRouter('./src/app', { initialUrl: '/' });
  const card = await screen.findByTestId('home-upcoming');
  expect(within(card).getByText('Miraç Kandili')).toBeTruthy();
  expect(within(card).getByText('23 GÜN SONRA')).toBeTruthy();
  await fireEvent.press(within(card).getByText('Miraç Kandili'));
  expect(await screen.findByTestId('event-detail')).toBeTruthy();
});
