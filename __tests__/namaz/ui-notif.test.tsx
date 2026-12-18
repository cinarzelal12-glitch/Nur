import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';

import { samplePlace, seedSettings } from '../../test-utils/namazUi';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
beforeEach(() => AsyncStorage.clear());

const mockSchedule = jest.fn(async (_r: unknown) => 'id');
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
  getExactAlarmPermissionsAsync: jest.fn(async () => ({ granted: true })),
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
  cancelScheduledNotificationAsync: jest.fn(async () => {}),
  scheduleNotificationAsync: (r: unknown) => mockSchedule(r),
  setNotificationChannelAsync: jest.fn(async () => null),
  AndroidImportance: { HIGH: 6, DEFAULT: 5, LOW: 4 },
  AndroidNotificationVisibility: { PUBLIC: 1 },
  SchedulableTriggerInputTypes: { DATE: 'date', TIME_INTERVAL: 'timeInterval' },
}));

it('her vakit ayrı açılır; açılan vakit için yerel bildirimler planlanır ve tercih saklanır', async () => {
  await seedSettings();
  await renderRouter('./src/app', { initialUrl: '/bildirimler' });
  await waitFor(() => expect(screen.getByTestId('notif-aksam')).toBeTruthy());
  await waitFor(() => expect(screen.getByTestId('schedule-report').props.children[0]).toBe(0));
  await fireEvent(screen.getByTestId('notif-aksam'), 'valueChange', true);
  await waitFor(() => expect(mockSchedule).toHaveBeenCalled());
  const ids = mockSchedule.mock.calls.map((c) => (c[0] as { identifier: string }).identifier);
  expect(ids.length).toBeGreaterThan(0);
  expect(ids.every((id) => /-aksam$|refresh/.test(id))).toBe(true);
  await waitFor(async () => expect(JSON.parse((await AsyncStorage.getItem('nur:v1:notifications'))!).enabled.aksam).toBe(true));
  expect(screen.getByTestId('notif-ogle').props.value).toBe(false);
});
