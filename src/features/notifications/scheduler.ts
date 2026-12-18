/**
 * Planı cihaza uygular (expo-notifications). Yalnızca NÛR'un kendi kimlik önekiyle
 * kurduğu bildirimleri iptal eder; başka bildirimlere dokunmaz.
 *
 * Gerçek cihazda doğrulanması gerekenler (bkz. rapor): Doze ve üretici pil yönetimi,
 * yeniden başlatma sonrası, iOS sessiz mod/odak modu, Android 14 tam alarm izni.
 */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { fail, ok, type Result } from '@/core/errors';

import { ID_PREFIX, dedupePlan, planSignature, type Planned } from './planner';

export const notificationsSupported = Platform.OS === 'ios' || Platform.OS === 'android';

let handlerSet = false;

/** Uygulama öndeyken de bildirimi göster. Bir kez kurulur (yeniden bağlanmada tekrar kurulmaz). */
export function configureForegroundHandler() {
  if (!notificationsSupported || handlerSet) return;
  handlerSet = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

/**
 * Android kanalları. Kanal sesi oluşturulduktan sonra değiştirilemez; ses değişirse
 * yeni sürümlü kanal kimliği açılır (-v2 gibi).
 */
export async function ensureChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('prayer-v1', {
    name: 'Namaz vakitleri',
    description: 'Vakit girdiğinde bildirim',
    importance: Notifications.AndroidImportance.HIGH,
    sound: 'default',
    vibrationPattern: [0, 250, 150, 250],
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
  });
  await Notifications.setNotificationChannelAsync('prayer-pre-v1', {
    name: 'Vakit öncesi hatırlatma',
    description: 'Vakitten birkaç dakika önce',
    importance: Notifications.AndroidImportance.DEFAULT,
    sound: 'default',
  });
  await Notifications.setNotificationChannelAsync('religious-v1', {
    name: 'Kandil ve bayram hatırlatmaları',
    description: 'Dini günlerden önce hatırlatma',
    importance: Notifications.AndroidImportance.DEFAULT,
    sound: 'default',
  });
  await Notifications.setNotificationChannelAsync('maintenance-v1', {
    name: 'Uygulama hatırlatmaları',
    description: 'Vakit verisinin güncellenmesi gibi',
    importance: Notifications.AndroidImportance.LOW,
  });
}

export type PermissionState = {
  notifications: 'granted' | 'denied' | 'undetermined' | 'unsupported';
  canAskAgain: boolean;
  /** Android 12+: vaktin tam dakikasında teslim için. iOS'ta her zaman true. */
  exactAlarm: boolean | null;
};

export async function readPermissions(): Promise<PermissionState> {
  if (!notificationsSupported) return { notifications: 'unsupported', canAskAgain: false, exactAlarm: null };
  const p = await Notifications.getPermissionsAsync();
  let exactAlarm: boolean | null = null;
  if (Platform.OS === 'android') {
    const e = await Notifications.getExactAlarmPermissionsAsync();
    exactAlarm = e.granted;
  }
  return { notifications: p.granted ? 'granted' : p.canAskAgain ? 'undetermined' : 'denied', canAskAgain: p.canAskAgain, exactAlarm };
}

export async function requestNotificationPermission(): Promise<PermissionState> {
  if (!notificationsSupported) return readPermissions();
  await ensureChannels(); // Android 13+: kanal yoksa izin penceresi çıkmaz
  await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
  return readPermissions();
}

/** Sistem ayarlarını açar; kullanıcı izni geri alırsa Android uygulamayı yeniden başlatır. */
export async function requestExactAlarm(): Promise<PermissionState> {
  if (Platform.OS === 'android') await Notifications.requestExactAlarmPermissionsAsync();
  return readPermissions();
}

export type ScheduleReport = {
  scheduled: number;
  firstAt: number | null;
  lastAt: number | null;
  at: number;
  /** Cihazdaki plan zaten aynıydı; hiçbir şey iptal edilip yeniden kurulmadı. */
  unchanged: boolean;
  /** Plandan atılan yinelenen bildirim sayısı. */
  duplicatesDropped: number;
};

export async function applyPlan(input: Planned[]): Promise<Result<ScheduleReport>> {
  if (!notificationsSupported) return fail('permission', 'Bu platformda yerel bildirim desteklenmiyor.');
  const plan = dedupePlan(input);
  const report = (unchanged: boolean): ScheduleReport => ({
    scheduled: plan.length,
    firstAt: plan[0]?.at ?? null,
    lastAt: plan[plan.length - 1]?.at ?? null,
    at: Date.now(),
    unchanged,
    duplicatesDropped: input.length - plan.length,
  });
  try {
    const existing = (await Notifications.getAllScheduledNotificationsAsync()).filter((n) => n.identifier.startsWith(ID_PREFIX));
    // Cihazdaki NÛR bildirimleri plandakilerle birebir aynıysa dokunma: gereksiz iptal/kurulum yok.
    const want = new Map(plan.map((p) => [p.id, planSignature(p)]));
    const same =
      existing.length === plan.length &&
      existing.every((n) => {
        const sig = (n.content?.data as { sig?: string } | null | undefined)?.sig;
        return sig !== undefined && want.get(n.identifier) === sig;
      });
    if (same) return ok(report(true));

    await Promise.all(existing.map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
    if (plan.length > 0) await ensureChannels();
    for (const p of plan) {
      await Notifications.scheduleNotificationAsync({
        identifier: p.id,
        content: {
          title: p.title,
          body: p.body,
          sound: p.kind === 'refresh' ? undefined : 'default',
          data: { kind: p.kind, sig: planSignature(p) },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: new Date(p.at),
          channelId: p.channelId,
        },
      });
    }
    return ok(report(false));
  } catch (e) {
    return fail('unknown', 'Bildirimler planlanamadı.', e);
  }
}

/** Cihazda gerçek bildirimin geldiğini görmek için: 5 saniye sonra test bildirimi. */
export async function sendTestNotification(): Promise<Result<true>> {
  if (!notificationsSupported) return fail('permission', 'Bu platformda yerel bildirim desteklenmiyor.');
  try {
    await ensureChannels();
    await Notifications.scheduleNotificationAsync({
      identifier: 'nurtest-5s', // planlama sırasında iptal edilmesin diye farklı önek
      content: { title: 'NÛR test bildirimi', body: 'Bildirimler bu cihazda çalışıyor.', sound: 'default' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5, channelId: 'prayer-v1' },
    });
    return ok(true);
  } catch (e) {
    return fail('unknown', 'Test bildirimi kurulamadı.', e);
  }
}
