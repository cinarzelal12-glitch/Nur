/**
 * jest-expo'nun expo-notifications sahtesi abonelik nesnesi döndürmüyor
 * (setNotificationHandler "remove is not a function" hatası verir). Testlerde
 * yerel modülün yerine izin verilmemiş, boş bir bildirim modülü kullanılır.
 * Bildirim davranışını sınayan testler kendi sahtesini tanımlar.
 */
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(async () => ({ granted: false, canAskAgain: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: false, canAskAgain: true })),
  getExactAlarmPermissionsAsync: jest.fn(async () => ({ granted: true })),
  requestExactAlarmPermissionsAsync: jest.fn(async () => ({ granted: true })),
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
  cancelScheduledNotificationAsync: jest.fn(async () => {}),
  scheduleNotificationAsync: jest.fn(async () => 'id'),
  setNotificationChannelAsync: jest.fn(async () => null),
  AndroidImportance: { HIGH: 6, DEFAULT: 5, LOW: 4 },
  AndroidNotificationVisibility: { PUBLIC: 1 },
  SchedulableTriggerInputTypes: { DATE: 'date', TIME_INTERVAL: 'timeInterval' },
}));
