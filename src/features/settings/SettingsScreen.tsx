import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, Platform, StyleSheet, View } from 'react-native';

import { reportError } from '@/core/errors';
import { Logo } from '@/design/components/Logo';
import { AppText, Screen, StackHeader } from '@/design/components/Primitives';
import { ErrorState } from '@/design/components/States';
import { useTheme } from '@/design/theme';
import { useNotifications } from '@/features/notifications/notifications.store';
import { PermissionBanner } from '@/features/notifications/PermissionBanner';
import { PRAYER_KEYS, PRAYER_LABELS } from '@/features/prayer-times/model';
import { locationPermissionState, requestLocationPermission, type LocationPermissionState } from '@/features/prayer-times/location';
import { useCalendar } from '@/features/religious-calendar/calendar.store';
import { TIMING_LABEL, type ReminderPrefs } from '@/features/religious-calendar/reminders';
import { useZikir } from '@/features/zikir/zikir.store';

import { MotifSectionHeader, NavRow, Segmented, SettingsGroup, SwitchRow } from './components/SettingsUI';
import { useSettings, type Settings } from './settings.store';

/** Geri: yığında önceki ekran yoksa (ör. derin bağlantı) Ana sayfa'ya döner. */
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

export const appVersion = () => Constants.expoConfig?.version ?? '—';

type LocStatus = LocationPermissionState['status'];

/** Konum izni durumu; uygulama öne gelince yeniden okunur (kullanıcı sistem ayarlarından değiştirmiş olabilir). */
function useLocationPermission() {
  const [state, setState] = useState<LocationPermissionState | null>(null);
  const refresh = useCallback(() => {
    locationPermissionState().then(setState, (e: unknown) => {
      reportError({ kind: 'permission', message: 'Konum izni okunamadı', cause: e });
      setState({ status: 'unsupported', canAskAgain: false });
    });
  }, []);
  useEffect(() => {
    refresh();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => sub.remove();
  }, [refresh]);
  const request = useCallback(async () => {
    try {
      setState(await requestLocationPermission());
    } catch (e) {
      reportError({ kind: 'permission', message: 'Konum izni istenemedi', cause: e });
    }
  }, []);
  return { status: state?.status ?? null, canAskAgain: state?.canAskAgain ?? false, request };
}

const LOC_TEXT: Record<LocStatus, string> = {
  granted: 'Verildi (yalnızca uygulama açıkken)',
  denied: 'Reddedildi',
  undetermined: 'Sorulmadı · şehri otomatik bulmak için',
  unsupported: 'Bu platformda yok',
};

export function SettingsScreen() {
  const { space } = useTheme();
  const { settings, update, storageError } = useSettings();
  const n = useNotifications();
  const { reminders, setReminders, setReminderGroup } = useCalendar();
  const zikir = useZikir();
  const loc = useLocationPermission();

  const onPrayers = PRAYER_KEYS.filter((k) => n.prefs.enabled[k]);
  const prayerHint =
    onPrayers.length === 0
      ? 'Kapalı'
      : onPrayers.length === PRAYER_KEYS.length
        ? 'Bütün vakitler'
        : onPrayers.map((k) => PRAYER_LABELS[k]).join(', ');

  const setGroup = (g: 'kandil' | 'bayram' | 'ozel', v: boolean) => {
    setReminderGroup(g, v);
    if (v) void n.requestIfNeeded();
  };

  return (
    <Screen>
      <StackHeader overline="NÛR" title="Ayarlar" onBack={goBack} />

      {storageError && <ErrorState title="Ayarlar kaydedilemedi" error={storageError} onRetry={() => update({})} />}

      <MotifSectionHeader label="Konum" />
      <SettingsGroup>
        <NavRow
          icon="location"
          label="Şehir"
          hint="Namaz vakitleri bu şehre göre"
          value={settings.place ? settings.place.cityName : 'Seçilmedi'}
          onPress={() => router.push('/sehir-sec')}
          testID="row-city"
        />
        <NavRow
          icon="shield"
          label="Konum izni"
          hint={
            loc.status === 'denied'
              ? loc.canAskAgain
                ? 'Reddedildi · dokunarak yeniden isteyin'
                : 'Reddedildi · sistem ayarlarından açılabilir'
              : loc.status
                ? LOC_TEXT[loc.status]
                : 'Okunuyor…'
          }
          divider
          testID="row-location"
          onPress={() => {
            if (loc.status === 'undetermined' || (loc.status === 'denied' && loc.canAskAgain)) void loc.request();
            else if (loc.status === 'granted' || loc.status === 'denied') Linking.openSettings();
          }}
        />
      </SettingsGroup>
      <AppText variant="caption" tone="secondary" style={styles.note}>
        Konum yalnızca şehri bulmak için bir kez okunur; saklanmaz ve sunucuya gönderilmez. İzin vermeden şehri listeden seçebilirsiniz.
      </AppText>

      <MotifSectionHeader label="Bildirimler" />
      <PermissionBanner />
      <SettingsGroup>
        <NavRow icon="vakit" label="Namaz bildirimleri" hint={`${prayerHint}${n.prefs.preMinutes ? ` · ${n.prefs.preMinutes} dk önce` : ''}`} onPress={() => router.push('/bildirimler')} testID="row-prayer-notifs" />
        <SwitchRow icon="kandil" label="Kandil bildirimleri" hint="Regaib, Miraç, Berat, Mevlid, Kadir" value={reminders.kandil} onChange={(v) => setGroup('kandil', v)} divider testID="switch-kandil" />
        <SwitchRow icon="bayram" label="Bayram bildirimleri" hint="Ramazan ve Kurban bayramları, arefeler" value={reminders.bayram} onChange={(v) => setGroup('bayram', v)} divider testID="switch-bayram" />
        <SwitchRow icon="takvim" label="Diğer dini günler" hint="Ramazan başı, hicri yılbaşı, Aşure, üç aylar" value={reminders.ozel} onChange={(v) => setGroup('ozel', v)} divider testID="switch-ozel" />
        <Segmented<ReminderPrefs['timing']>
          label="Dini gün hatırlatma zamanı"
          testIDPrefix="timing"
          value={reminders.timing}
          onChange={(t) => setReminders({ ...reminders, timing: t })}
          options={(Object.keys(TIMING_LABEL) as ReminderPrefs['timing'][]).map((t) => ({ value: t, label: t === 'dayBefore' ? 'Önceki akşam' : t === 'sameDay' ? 'O sabah' : 'İkisi' }))}
        />
      </SettingsGroup>
      <AppText variant="caption" tone="secondary" style={styles.note}>
        Dini gün hatırlatmaları: önceki akşam 20:00 ya da o gün 09:00 (telefon saatiyle). Tek tek günleri Takvim ekranındaki zil ile
        ayrıca açıp kapatabilirsiniz. Aynı güne düşen günler tek bildirimde birleşir.
      </AppText>

      <MotifSectionHeader label="Zikirmatik" />
      <SettingsGroup>
        <SwitchRow
          icon="vibrate"
          label="Zikir titreşimi"
          hint={Platform.OS === 'web' ? 'Bu platformda titreşim yok' : 'Her dokunuşta hafif titreşim; hedefte belirgin titreşim'}
          value={zikir.state.haptics}
          onChange={(v) => zikir.dispatch({ type: 'setHaptics', enabled: v })}
          disabled={Platform.OS === 'web'}
          testID="switch-haptics"
        />
      </SettingsGroup>

      <MotifSectionHeader label="Görünüm" />
      <SettingsGroup>
        <Segmented<Settings['theme']>
          label="Tema"
          testIDPrefix="theme"
          value={settings.theme}
          onChange={(v) => update({ theme: v })}
          options={[
            { value: 'system', label: 'Sistem', icon: 'theme' },
            { value: 'light', label: 'Açık', icon: 'gunes' },
            { value: 'dark', label: 'Koyu', icon: 'yatsi' },
          ]}
        />
      </SettingsGroup>
      <AppText variant="caption" tone="secondary" style={styles.note}>
        Sistem: telefonun açık/koyu ayarını izler ve o ayar değişince kendiliğinden geçer.
      </AppText>

      <MotifSectionHeader label="Hakkında" />
      <SettingsGroup>
        <NavRow icon="shield" label="Gizlilik politikası" onPress={() => router.push('/gizlilik')} testID="row-privacy" />
        <NavRow icon="source" label="Veri kaynakları" hint="Diyanet, QuranEnc ve lisanslar" divider onPress={() => router.push('/kaynaklar')} testID="row-sources" />
        <NavRow icon="info" label="Uygulama hakkında" value={`Sürüm ${appVersion()}`} divider onPress={() => router.push('/hakkinda')} testID="row-about" />
      </SettingsGroup>

      {__DEV__ && (
        <>
          <MotifSectionHeader label="Geliştirici" />
          <SettingsGroup>
            <NavRow icon="ayarlar" label="Tasarım sistemi" onPress={() => router.push('/tasarim')} />
            <Segmented<Settings['dataState']>
              label="Namaz verisi durumu (önizleme)"
              testIDPrefix="datastate"
              value={settings.dataState}
              onChange={(v) => update({ dataState: v })}
              options={[
                { value: 'normal', label: 'Normal' },
                { value: 'loading', label: 'Yükl.' },
                { value: 'empty', label: 'Boş' },
                { value: 'error', label: 'Hata' },
              ]}
            />
          </SettingsGroup>
        </>
      )}

      <View style={{ alignItems: 'center', gap: space.xs, marginTop: space.md }}>
        <Logo />
        <AppText variant="caption" tone="secondary" style={styles.center}>
          Sürüm {appVersion()} · Tercihleriniz yalnızca bu cihazda saklanır.
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
  note: { paddingHorizontal: 4, marginTop: -4 },
});
