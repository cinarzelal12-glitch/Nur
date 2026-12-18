/**
 * Durumlu expo-notifications sahtesi: işletim sisteminin bildirim merkezi gibi davranır.
 * - Aynı kimlikle kurulan bildirim öncekinin yerine geçer (iOS ve Android böyle çalışır).
 * - Kanallar yalnızca Android'de anlamlıdır; kaydedilir.
 * - İzin durumu testten ayarlanır.
 */
export type FakeRequest = { identifier: string; content: { title: string; body: string; data?: Record<string, unknown> }; trigger: Record<string, unknown> };

export function createFakeCenter() {
  const state = {
    scheduled: new Map<string, FakeRequest>(),
    channels: new Map<string, Record<string, unknown>>(),
    permission: { granted: false, canAskAgain: true },
    askResult: { granted: true, canAskAgain: true },
    exactAlarm: true,
    scheduleCalls: 0,
    cancelCalls: 0,
    requestCalls: 0,
  };
  const api = {
    setNotificationHandler: jest.fn(),
    getPermissionsAsync: jest.fn(async () => ({ ...state.permission })),
    requestPermissionsAsync: jest.fn(async () => {
      state.requestCalls++;
      if (state.permission.canAskAgain) state.permission = { ...state.askResult };
      return { ...state.permission };
    }),
    getExactAlarmPermissionsAsync: jest.fn(async () => ({ granted: state.exactAlarm })),
    requestExactAlarmPermissionsAsync: jest.fn(async () => ({ granted: state.exactAlarm })),
    getAllScheduledNotificationsAsync: jest.fn(async () => [...state.scheduled.values()]),
    cancelScheduledNotificationAsync: jest.fn(async (id: string) => {
      state.cancelCalls++;
      state.scheduled.delete(id);
    }),
    scheduleNotificationAsync: jest.fn(async (req: FakeRequest) => {
      state.scheduleCalls++;
      state.scheduled.set(req.identifier, req);
      return req.identifier;
    }),
    setNotificationChannelAsync: jest.fn(async (id: string, ch: Record<string, unknown>) => {
      state.channels.set(id, ch);
      return ch;
    }),
    AndroidImportance: { HIGH: 6, DEFAULT: 5, LOW: 4 },
    AndroidNotificationVisibility: { PUBLIC: 1 },
    SchedulableTriggerInputTypes: { DATE: 'date', TIME_INTERVAL: 'timeInterval' },
  };
  return { state, api };
}

/** Test dosyası ve jest.mock fabrikası aynı örneği paylaşır (fabrika kaldırıldığı için tembel). */
export const fakeCenter = createFakeCenter();
