/**
 * Bildirim planlayıcı (saf fonksiyon). Cihaz API'si yoktur; tamamı birim testlidir.
 *
 * Kısıtlar:
 *  - iOS bir uygulama için en çok 64 bekleyen yerel bildirim tutar. Pay bırakmak için
 *    60'ı geçmeyiz; en yakın bildirimler önceliklidir (kayan pencere).
 *  - Vakit verisi olmayan güne bildirim kurulmaz; saat tahmin edilmez.
 *  - Veri pencere dolmadan biterse, son günün akşamına "vakitleri güncelleyin" hatırlatması konur.
 */
import { PRAYER_KEYS, PRAYER_LABELS, dayInstants, toInstant, type PrayerDay, type PrayerKey } from '@/features/prayer-times/model';

export const MAX_PENDING = 60;
export const ID_PREFIX = 'nur-';
export const PRE_MINUTES = [0, 5, 10, 15, 30, 45] as const;
export type PreMinutes = (typeof PRE_MINUTES)[number];

export type NotificationPrefs = {
  /** Her vakit için ayrı aç/kapa. */
  enabled: Record<PrayerKey, boolean>;
  /** Vakitten önce hatırlatma (0 = kapalı). Açık her vakit için ayrı bildirim üretir. */
  preMinutes: PreMinutes;
};

export const defaultPrefs: NotificationPrefs = {
  enabled: { imsak: false, gunes: false, ogle: false, ikindi: false, aksam: false, yatsi: false },
  preMinutes: 0,
};

export type Planned = {
  id: string;
  at: number; // kesin an (ms)
  title: string;
  body: string;
  channelId: 'prayer-v1' | 'prayer-pre-v1' | 'maintenance-v1' | 'religious-v1';
  kind: 'prayer' | 'pre' | 'refresh' | 'religious';
};

export function planNotifications(input: {
  days: PrayerDay[];
  prefs: NotificationPrefs;
  nowMs: number;
  placeName: string;
  budget?: number;
}): Planned[] {
  const { days, prefs, nowMs, placeName } = input;
  const budget = Math.min(input.budget ?? MAX_PENDING, MAX_PENDING);
  const anyOn = PRAYER_KEYS.some((k) => prefs.enabled[k]);
  if (!anyOn || budget <= 0) return [];

  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const all: Planned[] = [];
  for (const day of sorted) {
    const ins = dayInstants(day);
    for (const k of PRAYER_KEYS) {
      if (!prefs.enabled[k]) continue;
      const label = PRAYER_LABELS[k];
      if (ins[k] > nowMs) {
        all.push({
          id: `${ID_PREFIX}${day.date}-${k}`,
          at: ins[k],
          title: k === 'gunes' ? 'Güneş doğdu' : `${label} vakti`,
          body: k === 'gunes' ? `${placeName} · ${day.times[k]} · Kerahat vakti başladı.` : `${placeName} · ${day.times[k]}`,
          channelId: 'prayer-v1',
          kind: 'prayer',
        });
      }
      if (prefs.preMinutes > 0) {
        const pre = ins[k] - prefs.preMinutes * 60_000;
        if (pre > nowMs) {
          all.push({
            id: `${ID_PREFIX}${day.date}-${k}-pre`,
            at: pre,
            title: `${label} vaktine ${prefs.preMinutes} dakika`,
            body: `${placeName} · ${label} ${day.times[k]}`,
            channelId: 'prayer-pre-v1',
            kind: 'pre',
          });
        }
      }
    }
  }
  all.sort((a, b) => a.at - b.at);

  const last = sorted[sorted.length - 1];
  if (!last) return [];
  const remind = (date: string, offset: number, body: string): Planned | null => {
    const at = toInstant(date, '20:30', offset);
    return at > nowMs
      ? { id: `${ID_PREFIX}refresh-${date}`, at, title: 'Namaz bildirimlerini yenileyin', body, channelId: 'maintenance-v1', kind: 'refresh' }
      : null;
  };

  // 1) Veri, bildirim penceresi dolmadan bitiyor: son günün akşamı hatırlat.
  if (all.length <= budget - 1) {
    const r = remind(last.date, last.gmtOffset, "Kayıtlı vakitler bitiyor. Bildirimlerin sürmesi için NÛR'u açın.");
    return r ? [...all, r].sort((a, b) => a.at - b.at) : all;
  }

  // 2) Pencere (iOS sınırı) veri bitmeden doluyor: uygulama açılmazsa bildirimler sessizce
  //    kesilmesin. Son planlanan bildirimden bir önceki günün akşamı hatırlatma konur.
  const kept = all.slice(0, budget - 1);
  const lastKept = kept[kept.length - 1];
  const lastDay = sorted.find((d) => lastKept.id.startsWith(`${ID_PREFIX}${d.date}-`)) ?? last;
  const prevDay = sorted[sorted.indexOf(lastDay) - 1];
  const r =
    (prevDay && remind(prevDay.date, prevDay.gmtOffset, "Planlanan namaz bildirimleri yarın bitiyor. Devam etmesi için NÛR'u açın.")) ||
    remind(lastDay.date, lastDay.gmtOffset, "Planlanan namaz bildirimleri bu akşam bitiyor. Devam etmesi için NÛR'u açın.");
  return r ? [...kept, r].sort((a, b) => a.at - b.at) : all.slice(0, budget);
}

/**
 * Çift bildirim koruması (saf):
 *  - Aynı kimlik iki kez varsa ilki kalır.
 *  - Aynı dakikaya, aynı kanala, aynı başlıkla düşen iki bildirim tekleşir.
 * Kimlikler tarih + vakit / gün kimliğinden üretildiği için aynı plan her kurulduğunda aynıdır;
 * cihazda aynı kimlikle yeniden kurmak eskisinin yerine geçer, çoğaltmaz.
 */
export function dedupePlan(plan: Planned[]): Planned[] {
  const ids = new Set<string>();
  const slots = new Set<string>();
  const out: Planned[] = [];
  for (const p of [...plan].sort((a, b) => a.at - b.at)) {
    const slot = `${Math.floor(p.at / 60_000)}|${p.channelId}|${p.title}`;
    if (ids.has(p.id) || slots.has(slot)) continue;
    ids.add(p.id);
    slots.add(slot);
    out.push(p);
  }
  return out;
}

/** Bildirimin içeriğini özetler; cihazdaki plan aynıysa yeniden kurulmaz. */
export function planSignature(p: Planned): string {
  return `${p.at}|${p.channelId}|${p.title}|${p.body}`;
}
