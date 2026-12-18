/**
 * iOS ve Android ön ayarlarıyla AYRI AYRI çalışır (jest.platforms.config.js).
 * Gerçek cihaz testinin yerini tutmaz; platforma göre dallanan kodun iki yolunu da sınar.
 */
import { Platform } from 'react-native';

import { fakeCenter as mockCenter } from '../test-utils/fakeNotificationCenter';

jest.mock('expo-notifications', () => require('../test-utils/fakeNotificationCenter').fakeCenter.api);

import type { Planned } from '@/features/notifications/planner';
import {
  applyPlan,
  notificationsSupported,
  readPermissions,
  requestNotificationPermission,
} from '@/features/notifications/scheduler';

const OS = Platform.OS as 'ios' | 'android';
const at = (min: number) => Date.parse('2026-12-14T10:00:00Z') + min * 60_000;
const p = (id: string, min: number, title = id): Planned => ({ id, at: at(min), title, body: 'b', channelId: 'prayer-v1', kind: 'prayer' });

beforeEach(() => {
  mockCenter.state.scheduled.clear();
  mockCenter.state.channels.clear();
  mockCenter.state.scheduleCalls = 0;
  mockCenter.state.cancelCalls = 0;
  mockCenter.state.permission = { granted: false, canAskAgain: true };
  mockCenter.state.askResult = { granted: true, canAskAgain: true };
});

it(`${OS}: yerel bildirim desteklenir`, () => {
  expect(['ios', 'android']).toContain(OS);
  expect(notificationsSupported).toBe(true);
});

it(`${OS}: izin isteme ve reddedilme durumu doğru okunur`, async () => {
  expect((await readPermissions()).notifications).toBe('undetermined');
  mockCenter.state.askResult = { granted: false, canAskAgain: false };
  const after = await requestNotificationPermission();
  expect(after).toMatchObject({ notifications: 'denied', canAskAgain: false });
  // Android 13+: kanal olmadan izin penceresi çıkmaz → izin istenmeden önce kanallar kurulur
  if (OS === 'android') {
    expect([...mockCenter.state.channels.keys()].sort()).toEqual(['maintenance-v1', 'prayer-pre-v1', 'prayer-v1', 'religious-v1']);
    expect(after.exactAlarm).toBe(true);
  } else {
    expect(mockCenter.state.channels.size).toBe(0);
    expect(after.exactAlarm).toBeNull();
  }
});

it(`${OS}: aynı plan iki kez uygulansa da çift bildirim oluşmaz, cihaz planı değişmez`, async () => {
  const plan = [p('nur-a', 1), p('nur-b', 2)];
  const r1 = await applyPlan(plan);
  expect(r1).toMatchObject({ ok: true, value: { scheduled: 2, unchanged: false } });
  const calls = mockCenter.state.scheduleCalls;
  const r2 = await applyPlan(plan);
  expect(r2).toMatchObject({ ok: true, value: { unchanged: true } });
  expect(mockCenter.state.scheduleCalls).toBe(calls);
  expect(mockCenter.state.scheduled.size).toBe(2);
});

it(`${OS}: eşzamanlı ve yinelenen planlar tekleşir`, async () => {
  const dup = [p('nur-a', 1), p('nur-a', 1), p('nur-c', 1, 'nur-a')];
  const r = await applyPlan(dup);
  expect(r).toMatchObject({ ok: true, value: { scheduled: 1, duplicatesDropped: 2 } });
  await Promise.all([applyPlan([p('nur-x', 5)]), applyPlan([p('nur-x', 5)])]);
  expect([...mockCenter.state.scheduled.keys()].filter((k) => k === 'nur-x')).toHaveLength(1);
});

it(`${OS}: plan değişince eskiler iptal edilir, başka uygulamaların bildirimlerine dokunulmaz`, async () => {
  mockCenter.state.scheduled.set('baska', { identifier: 'baska', content: { title: 'x', body: 'y' }, trigger: {} });
  await applyPlan([p('nur-a', 1)]);
  await applyPlan([p('nur-b', 3)]);
  expect([...mockCenter.state.scheduled.keys()].sort()).toEqual(['baska', 'nur-b']);
  const trig = mockCenter.state.scheduled.get('nur-b')!.trigger;
  expect(trig).toMatchObject({ type: 'date', channelId: 'prayer-v1' });
});
