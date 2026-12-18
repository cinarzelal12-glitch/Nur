import { Linking, Platform, Pressable, StyleSheet, Switch, View } from 'react-native';

import { dayjs } from '@/core/date';
import { AppText, Badge, Button, Card, Screen, SectionHeader, StackHeader } from '@/design/components/Primitives';
import { ErrorState } from '@/design/components/States';
import { Icon } from '@/design/icons/Icon';
import { useTheme } from '@/design/theme';
import { PRAYER_KEYS, PRAYER_LABELS } from '@/features/prayer-times/model';
import { usePrayer } from '@/features/prayer-times/prayer.store';
import { goBack } from '@/features/settings/SettingsScreen';

import { MAX_PENDING, PRE_MINUTES } from './planner';
import { useNotifications } from './notifications.store';
import { PermissionBanner } from './PermissionBanner';

export function NotificationSettingsScreen() {
  const { colors, radius, space } = useTheme();
  const n = useNotifications();
  const { today, place } = usePrayer();
  const granted = n.permission?.notifications === 'granted';
  const todayTimes = today?.kind === 'ok' ? today.today.times : null;

  return (
    <Screen>
      <StackHeader overline="Namaz vakitleri" title="Bildirimler" onBack={goBack} />

      <PermissionBanner always />

      {Platform.OS === 'android' && granted && n.permission?.exactAlarm === false && (
        <Card variant="sacred">
          <View style={{ gap: space.xs }}>
            <AppText variant="bodyStrong">Tam zamanlı alarm izni kapalı</AppText>
            <AppText variant="caption" tone="secondary">
              Android 12 ve sonrasında bu izin olmadan bildirimler birkaç dakika gecikebilir. Android 14'te yeni kurulumlarda
              varsayılan olarak kapalıdır.
            </AppText>
            <View style={{ alignSelf: 'flex-start' }}>
              <Button label="İzni aç" variant="secondary" onPress={n.askExactAlarm} />
            </View>
          </View>
        </Card>
      )}

      {n.error && <ErrorState title="Bildirim sorunu" error={n.error} onRetry={n.askPermission} />}

      <SectionHeader label="Vakit girince bildir" />
      <Card>
        {PRAYER_KEYS.map((k, i) => (
          <View
            key={k}
            style={[styles.row, styles.option, { gap: space.sm, borderTopWidth: i ? StyleSheet.hairlineWidth : 0, borderTopColor: colors.divider }]}
          >
            <Icon name={k} size={22} color={n.prefs.enabled[k] ? colors.accent : colors.textSecondary} />
            <View style={styles.flex}>
              <AppText variant="bodyStrong">{PRAYER_LABELS[k]}</AppText>
              <AppText variant="caption" tone="secondary">
                {todayTimes ? `Bugün ${todayTimes[k]}` : 'Vakit bilgisi yok'}
                {k === 'gunes' ? ' · kerahat başlangıcı' : ''}
              </AppText>
            </View>
            <Switch
              testID={`notif-${k}`}
              accessibilityLabel={`${PRAYER_LABELS[k]} bildirimi`}
              value={n.prefs.enabled[k]}
              onValueChange={(v) => n.setEnabled(k, v)}
              trackColor={{ true: colors.accent, false: colors.border }}
              thumbColor={Platform.OS === 'android' ? colors.surface : undefined}
            />
          </View>
        ))}
      </Card>

      <SectionHeader label="Vakitten önce hatırlat" />
      <View style={[styles.segment, { borderColor: colors.border, borderRadius: radius.md }]} accessibilityRole="radiogroup">
        {PRE_MINUTES.map((m) => {
          const sel = n.prefs.preMinutes === m;
          return (
            <Pressable
              key={m}
              testID={`pre-${m}`}
              onPress={() => n.setPreMinutes(m)}
              accessibilityRole="radio"
              accessibilityState={{ checked: sel }}
              style={[styles.segItem, { borderRadius: radius.sm, backgroundColor: sel ? colors.accent : 'transparent' }]}
            >
              <AppText variant="captionStrong" style={{ color: sel ? colors.onAccent : colors.textPrimary }}>
                {m === 0 ? 'Kapalı' : `${m} dk`}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      <SectionHeader label="Planlama durumu" />
      <Card>
        <View style={{ gap: space.xs }}>
          {n.report ? (
            <>
              <AppText variant="body" testID="schedule-report">
                {n.report.scheduled} bildirim planlandı
                {place ? ` · ${place.cityName}` : ''}
              </AppText>
              {n.report.firstAt && n.report.lastAt && (
                <AppText variant="caption" tone="secondary">
                  İlk: {dayjs(n.report.firstAt).format('D MMM HH:mm')} · Son: {dayjs(n.report.lastAt).format('D MMM HH:mm')}
                </AppText>
              )}
              <AppText variant="caption" tone="secondary">
                Son planlama: {dayjs(n.report.at).format('D MMM HH:mm')}
              </AppText>
            </>
          ) : (
            <AppText variant="body" tone="secondary">
              Henüz planlama yapılmadı.
            </AppText>
          )}
          {n.supported && granted && (
            <View style={[styles.row, { gap: space.sm, marginTop: space.xs, flexWrap: 'wrap' }]}>
              <Button label="Test bildirimi (5 sn)" variant="secondary" icon="bell" onPress={n.sendTest} testID="send-test" />
              {n.testSentAt && <Badge label="Gönderildi" tone="info" />}
            </View>
          )}
        </View>
      </Card>

      <SectionHeader label="Bilmeniz gerekenler" />
      <Card>
        <View style={{ gap: space.xs }}>
          <Note text={`iOS aynı anda en çok 64 bekleyen bildirime izin verir. NÛR en yakın ${MAX_PENDING} bildirimi kurar ve uygulama her açıldığında pencereyi ileri taşır.`} />
          <Note text="Kayıtlı vakitler biterken son günün akşamı güncelleme hatırlatması gelir. Uzun süre açmazsanız bildirimler durabilir." />
          <Note text="Bazı Android üreticilerinin pil tasarrufu bildirimleri geciktirebilir. Sorun yaşarsanız NÛR'u pil optimizasyonundan çıkarın." />
          <Note text="Sessiz mod ve odak modunda ses çalmaz. Bildirimler gerçek cihazda henüz test edilmedi; test bildirimiyle kontrol edin." />
        </View>
      </Card>
    </Screen>
  );
}

function Note({ text }: { text: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.row, { gap: 8, alignItems: 'flex-start' }]}>
      <View style={[styles.dot, { backgroundColor: colors.gold }]} />
      <AppText variant="caption" tone="secondary" style={styles.flex}>
        {text}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  option: { minHeight: 60 },
  segment: { flexDirection: 'row', borderWidth: StyleSheet.hairlineWidth, padding: 4, gap: 4 },
  segItem: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 5, height: 5, borderRadius: 3, marginTop: 7 },
});
