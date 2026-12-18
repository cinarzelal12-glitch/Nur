import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';

import { seedSettings } from '../../test-utils/namazUi';
import { freezeTime } from '../../test-utils/takvimUi';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
beforeEach(() => AsyncStorage.clear());
afterEach(() => jest.useRealTimers());

import { fakeCenter } from '../../test-utils/fakeNotificationCenter';

const mockSchedule = jest.fn(async (_r: unknown) => 'id');
jest.mock('expo-notifications', () => ({
  ...require('../../test-utils/fakeNotificationCenter').fakeCenter.api,
  getPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
  scheduleNotificationAsync: async (r: { identifier: string }) => {
    mockSchedule(r);
    return require('../../test-utils/fakeNotificationCenter').fakeCenter.api.scheduleNotificationAsync(r);
  },
}));

const ids = () => mockSchedule.mock.calls.map((c) => (c[0] as { identifier: string }).identifier);

it('listeden tek gün ve ayarlardan bütün günler hatırlatılır; yerel bildirim planlanır', async () => {
  freezeTime();
  await seedSettings();
  await renderRouter('./src/app', { initialUrl: '/takvim' });

  await fireEvent.press(await screen.findByTestId('remind-2027-berat'));
  await waitFor(() => expect(ids()).toContain('nur-cal-2027-berat-before'));

  await fireEvent.press(screen.getByLabelText('Hatırlatma ayarları'));
  await screen.findByTestId('reminder-sheet');
  await fireEvent.press(screen.getByTestId('timing-both'));
  mockSchedule.mockClear();
  await fireEvent(screen.getByTestId('remind-group-kandil'), 'valueChange', true);
  await fireEvent(screen.getByTestId('remind-group-bayram'), 'valueChange', true);
  await fireEvent(screen.getByTestId('remind-group-ozel'), 'valueChange', true);
  await waitFor(() => expect(ids()).toContain('nur-cal-2027-mirac-day'));
  // Cihazdaki son durum: en çok 8 dini gün bildirimi, yinelenen yok
  await waitFor(() => expect([...fakeCenter.state.scheduled.keys()].filter((i) => i.startsWith('nur-cal-'))).toHaveLength(8));
  await fireEvent.press(screen.getByTestId('reminder-done'));

  const saved = JSON.parse((await AsyncStorage.getItem('nur:v1:calendar-reminders'))!);
  expect(saved).toEqual({ kandil: true, bayram: true, ozel: true, include: [], exclude: [], timing: 'both' });
});
