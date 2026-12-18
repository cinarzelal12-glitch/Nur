import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { z } from 'zod';

import { dayKey } from '@/core/date';
import { reportError, type AppError } from '@/core/errors';
import { readJson, writeJson } from '@/core/storage';
import { PRAYER_KEYS, deviceGmtOffset, type PrayerKey } from '@/features/prayer-times/model';
import { usePrayer } from '@/features/prayer-times/prayer.store';
import { useCalendar } from '@/features/religious-calendar/calendar.store';
import { anyReminders, planReminders } from '@/features/religious-calendar/reminders';

import { MAX_PENDING, PRE_MINUTES, defaultPrefs, planNotifications, type NotificationPrefs, type PreMinutes } from './planner';
import {
  applyPlan,
  configureForegroundHandler,
  notificationsSupported,
  readPermissions,
  requestExactAlarm,
  requestNotificationPermission,
  sendTestNotification,
  type PermissionState,
  type ScheduleReport,
} from './scheduler';

const KEY = 'nur:v1:notifications';
const prefsSchema = z.object({
  enabled: z.object(Object.fromEntries(PRAYER_KEYS.map((k) => [k, z.boolean()])) as Record<PrayerKey, z.ZodBoolean>),
  preMinutes: z.number().refine((n): n is PreMinutes => (PRE_MINUTES as readonly number[]).includes(n)),
});

type Ctx = {
  prefs: NotificationPrefs;
  permission: PermissionState | null;
  report: ScheduleReport | null;
  error: AppError | null;
  supported: boolean;
  setEnabled: (k: PrayerKey, on: boolean) => void;
  setPreMinutes: (m: PreMinutes) => void;
  askPermission: () => Promise<void>;
  /** İzin henüz sorulmadıysa sorar (bir bildirim türü açılınca çağrılır). */
  requestIfNeeded: () => Promise<void>;
  /** Herhangi bir bildirim (vakit ya da dini gün) açık mı. */
  anyEnabled: boolean;
  /** Bildirim açık ama izin yok: kullanıcıya açıkça söylenmeli. */
  blocked: boolean;
  askExactAlarm: () => Promise<void>;
  sendTest: () => Promise<void>;
  testSentAt: number | null;
};

const NotificationsContext = createContext<Ctx | null>(null);

/**
 * Bildirim tercihleri ve planlama. Plan şu durumlarda baştan kurulur:
 *  - tercih ya da izin değişince, şehir ya da vakit verisi değişince,
 *  - uygulama öne gelince, takvim günü değişince,
 *  - cihazın saat dilimi değişince (kesin anlar değişmez ama gün sınırları ve metinler kontrol edilir).
 */
export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { cache, place, settled } = usePrayer();
  const { calendar, reminders } = useCalendar();
  const [prefs, setPrefs] = useState<NotificationPrefs>(defaultPrefs);
  const [hydrated, setHydrated] = useState(false);
  const [permission, setPermission] = useState<PermissionState | null>(null);
  const [report, setReport] = useState<ScheduleReport | null>(null);
  const [error, setError] = useState<AppError | null>(null);
  const [testSentAt, setTestSentAt] = useState<number | null>(null);
  const [clock, setClock] = useState({ day: dayKey(), offset: deviceGmtOffset() });
  const running = useRef(Promise.resolve());

  useEffect(() => {
    configureForegroundHandler();
    readPermissions().then(setPermission, (e: unknown) => reportError({ kind: 'permission', message: 'İzin durumu okunamadı', cause: e }));
    readJson(KEY, prefsSchema).then((r) => {
      if (!r.ok) {
        reportError(r.error);
        setError(r.error);
      } else if (r.value) setPrefs(r.value as NotificationPrefs);
      setHydrated(true);
    });
  }, []);

  // Gün ve saat dilimi takibi.
  useEffect(() => {
    const check = () => {
      const next = { day: dayKey(), offset: deviceGmtOffset() };
      setClock((c) => (c.day === next.day && c.offset === next.offset ? c : next));
    };
    const t = setInterval(check, 60_000);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        check();
        // İzin ayarlardan değişmiş olabilir.
        readPermissions().then(setPermission, () => {});
      }
    });
    return () => {
      clearInterval(t);
      sub.remove();
    };
  }, []);

  const persist = useCallback((next: NotificationPrefs) => {
    setPrefs(next);
    writeJson(KEY, next).then((r) => {
      if (!r.ok) {
        reportError(r.error);
        setError(r.error);
      }
    });
  }, []);

  // Planı uygula (sıralı: önceki planlama bitmeden yenisi başlamaz).
  useEffect(() => {
    // Vakit verisi okunmadan plan kurulmaz (yoksa vakit bildirimleri bir an iptal edilirdi).
    if (!hydrated || !notificationsSupported || !permission || !settled) return;
    const granted = permission.notifications === 'granted';
    const now = Date.now();
    // Dini gün hatırlatmaları önce yerini alır (en çok 8), kalan bütçe namaz vakitlerine.
    const religious = granted ? planReminders(calendar.events, reminders, now) : [];
    const prayers =
      granted && cache && place
        ? planNotifications({ days: cache.days, prefs, nowMs: now, placeName: place.cityName, budget: MAX_PENDING - religious.length })
        : [];
    const plan = [...prayers, ...religious].sort((a, b) => a.at - b.at);
    running.current = running.current.then(async () => {
      const res = await applyPlan(plan);
      if (!res.ok) {
        reportError(res.error);
        setError(res.error);
      } else {
        setError(null);
        setReport(res.value);
      }
    });
  }, [hydrated, permission, cache, place, prefs, clock, calendar, reminders, settled]);

  const anyEnabled = PRAYER_KEYS.some((k) => prefs.enabled[k]) || anyReminders(reminders);
  const blocked = anyEnabled && notificationsSupported && !!permission && permission.notifications !== 'granted';

  const askPermission = useCallback(async () => {
    const next = await requestNotificationPermission();
    setPermission(next);
  }, []);
  const requestIfNeeded = useCallback(async () => {
    if (notificationsSupported && permission?.notifications === 'undetermined') await askPermission();
  }, [permission, askPermission]);

  const value = useMemo<Ctx>(
    () => ({
      anyEnabled,
      blocked,
      requestIfNeeded,
      prefs,
      permission,
      report,
      error,
      supported: notificationsSupported,
      testSentAt,
      setEnabled: (k, on) => {
        persist({ ...prefs, enabled: { ...prefs.enabled, [k]: on } });
        if (on) void requestIfNeeded();
      },
      setPreMinutes: (m) => persist({ ...prefs, preMinutes: m }),
      askPermission,
      askExactAlarm: async () => setPermission(await requestExactAlarm()),
      sendTest: async () => {
        const r = await sendTestNotification();
        if (!r.ok) setError(r.error);
        else setTestSentAt(Date.now());
      },
    }),
    [prefs, permission, report, error, testSentAt, persist, anyEnabled, blocked, requestIfNeeded, askPermission],
  );
  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}

export function useNotifications(): Ctx {
  const ctx = useContext(NotificationsContext);
  if (!ctx) throw new Error('useNotifications, NotificationsProvider içinde kullanılmalıdır.');
  return ctx;
}
