/** Planın cihaza uygulanması: yalnızca NÛR'un bildirimleri iptal edilir, tarih tetikleyicisi kullanılır. */
const mockScheduled: { identifier: string }[] = [{ identifier: 'baska-uygulama' }, { identifier: 'nur-2026-12-11-ogle' }];
const mockCancel = jest.fn(async (_id: string) => {});
const mockSchedule = jest.fn(async (_req: unknown) => 'id');
jest.mock('expo-notifications', () => ({
  getAllScheduledNotificationsAsync: jest.fn(async () => mockScheduled),
  cancelScheduledNotificationAsync: (id: string) => mockCancel(id),
  scheduleNotificationAsync: (req: unknown) => mockSchedule(req),
  setNotificationChannelAsync: jest.fn(async () => null),
  AndroidImportance: { HIGH: 6, DEFAULT: 5, LOW: 4 },
  AndroidNotificationVisibility: { PUBLIC: 1 },
  SchedulableTriggerInputTypes: { DATE: 'date', TIME_INTERVAL: 'timeInterval' },
}));

import { applyPlan } from '@/features/notifications/scheduler';

it('eski NÛR bildirimlerini iptal eder, başkalarına dokunmaz, yenileri tarih tetikleyicisiyle kurar', async () => {
  const at = Date.parse('2026-12-12T09:59:00Z');
  const r = await applyPlan([{ id: 'nur-2026-12-12-ogle', at, title: 'Öğle vakti', body: 'İstanbul · 12:59', channelId: 'prayer-v1', kind: 'prayer' }]);
  expect(mockCancel.mock.calls.map((c) => c[0])).toEqual(['nur-2026-12-11-ogle']);
  expect(mockSchedule).toHaveBeenCalledWith({
    identifier: 'nur-2026-12-12-ogle',
    content: { title: "Öğle vakti", body: "İstanbul · 12:59", sound: "default", data: { kind: "prayer", sig: `${at}|prayer-v1|Öğle vakti|İstanbul · 12:59` } },
    trigger: { type: 'date', date: new Date(at), channelId: 'prayer-v1' },
  });
  expect(r).toMatchObject({ ok: true, value: { scheduled: 1, firstAt: at, lastAt: at } });
});
