import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';

import { dayjs } from '@/core/date';
import { AppText, Badge, Button, Card, Chip, Screen, ScreenHeader, SectionHeader, useLayout } from '@/design/components/Primitives';
import { Icon } from '@/design/icons/Icon';
import { eightPointStarPoints } from '@/design/ornaments/geometry';
import { EightPointStar, IznikPattern } from '@/design/ornaments/Ornaments';
import { useTheme } from '@/design/theme';
import { NextPrayerCard } from '@/features/home/components/NextPrayerCard';
import { useNotifications } from '@/features/notifications/notifications.store';

import {
  PRAYER_KEYS,
  PRAYER_LABELS,
  daysAhead,
  deviceGmtOffset,
  formatCountdown,
  prayerStatus,
  type PrayerCache,
  type PrayerDay,
  type PrayerKey,
} from './model';
import { PrayerGate } from './PrayerSection';
import { usePrayer } from './prayer.store';

export function PrayerTimesScreen() {
  const { space } = useTheme();
  const { place } = usePrayer();
  const { isTablet } = useLayout();

  return (
    <Screen>
      <ScreenHeader
        overline={dayjs().format('D MMMM YYYY, dddd')}
        title="Namaz Vakitleri"
        right={<Chip icon="location" label={place ? place.cityName : 'Şehir seç'} onPress={() => router.push('/sehir-sec')} />}
      />
      <PrayerGate>
        {(p) => {
          if (!p.today || p.today.kind !== 'ok' || !p.cache || !p.place) return null;
          const { today, tomorrow } = p.today;
          return (
            <View style={{ gap: space.lg }}>
              <View style={isTablet ? [styles.columns, { gap: space.lg }] : { gap: space.lg }}>
                <View style={isTablet ? styles.flex : undefined}>
                  <NextPrayerCard today={today} tomorrow={tomorrow} cityName={p.place.cityName} isSample={p.cache.source === 'sample'} />
                </View>
                <View style={[isTablet && styles.flex, { gap: space.sm }]}>
                  <SectionHeader label={`Bugün · ${today.hijri ?? dayjs(today.date).format('D MMMM')}`} />
                  <PrayerGrid today={today} tomorrow={tomorrow} />
                </View>
              </View>
              <SourceLine cache={p.cache} today={today} refreshing={p.refreshing} error={p.error?.message ?? null} onRefresh={p.refresh} />
              <NotificationSummary />
              <SectionHeader label="Önümüzdeki günler" />
              <WeekTable cache={p.cache} todayKey={today.date} />
            </View>
          );
        }}
      </PrayerGate>
    </Screen>
  );
}

function useNow(intervalMs: number) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

/**
 * Osmanlı motifli vakit kartları. İçinde bulunulan vakit zümrüt zemin + altın çift tel,
 * sıradaki vakit altın kesik çizgi + geri sayım, geçen vakitler soluk.
 */
function PrayerGrid({ today, tomorrow }: { today: PrayerDay; tomorrow: PrayerDay | null }) {
  const { space } = useTheme();
  const { isTablet } = useLayout();
  const now = useNow(1000);
  const st = prayerStatus(today, tomorrow, now);
  return (
    <View style={[styles.grid, { gap: space.sm }]}>
      {PRAYER_KEYS.map((k) => (
        <PrayerTile
          key={k}
          k={k}
          time={today.times[k]}
          state={k === st.current ? 'current' : st.next && !st.next.isTomorrow && st.next.key === k ? 'next' : st.current && PRAYER_KEYS.indexOf(k) < PRAYER_KEYS.indexOf(st.current) ? 'past' : 'upcoming'}
          countdown={st.next && !st.next.isTomorrow && st.next.key === k ? formatCountdown(st.secondsToNext ?? 0) : null}
          basis={isTablet ? '31%' : '47%'}
        />
      ))}
    </View>
  );
}

function PrayerTile({
  k,
  time,
  state,
  countdown,
  basis,
}: {
  k: PrayerKey;
  time: string;
  state: 'current' | 'next' | 'past' | 'upcoming';
  countdown: string | null;
  basis: `${number}%`;
}) {
  const { colors, radius, space } = useTheme();
  const current = state === 'current';
  const next = state === 'next';
  const fg = current ? colors.onHero : colors.textPrimary;
  return (
    <View
      testID={`tile-${k}`}
      accessibilityLabel={`${PRAYER_LABELS[k]} ${time}${current ? ', şu anki vakit' : next ? `, sıradaki vakit, ${countdown} kaldı` : ''}`}
      style={[
        styles.tile,
        {
          flexBasis: basis,
          borderRadius: radius.md,
          backgroundColor: current ? colors.hero : colors.surface,
          borderColor: current || next ? colors.gold : colors.border,
          borderWidth: current ? 1.5 : next ? 1.25 : StyleSheet.hairlineWidth,
          borderStyle: next ? 'dashed' : 'solid',
          opacity: state === 'past' ? 0.6 : 1,
          padding: space.md,
        },
      ]}
    >
      {current && <IznikPattern opacity={0.12} tile={40} />}
      {/* köşe yıldızı */}
      <View style={styles.cornerStar} pointerEvents="none">
        <Svg width={28} height={28}>
          <Polygon points={eightPointStarPoints(28, 0, 12)} fill="none" stroke={colors.gold} strokeOpacity={current ? 0.8 : 0.45} strokeWidth={1} />
        </Svg>
      </View>
      <View style={[styles.row, { gap: 6 }]}>
        <Icon name={k} size={20} color={current ? colors.goldLight : colors.accent} />
        <AppText variant="captionStrong" style={{ color: current ? colors.onHeroMuted : colors.textSecondary }}>
          {PRAYER_LABELS[k]}
        </AppText>
      </View>
      <AppText
        variant="countdown"
        style={{ color: fg, fontSize: 32, lineHeight: 38, marginTop: 6 }}
        maxFontSizeMultiplier={1.2}
      >
        {time}
      </AppText>
      <View style={{ minHeight: 20, marginTop: 2 }}>
        {current && (
          <View style={[styles.row, { gap: 4 }]}>
            <EightPointStar size={10} variant="gold" />
            <AppText variant="captionStrong" tone="onHeroMuted">
              Şu an
            </AppText>
          </View>
        )}
        {next && countdown && (
          <AppText variant="captionStrong" tone="accent" style={styles.tabular}>
            Sıradaki · {countdown}
          </AppText>
        )}
      </View>
    </View>
  );
}

/** Kaynak, son güncelleme ve saat dilimi uyarısı: kullanıcı verinin nereden ve ne zaman geldiğini görür. */
function SourceLine({
  cache,
  today,
  refreshing,
  error,
  onRefresh,
}: {
  cache: PrayerCache;
  today: PrayerDay;
  refreshing: boolean;
  error: string | null;
  onRefresh: () => void;
}) {
  const { space } = useTheme();
  const sample = cache.source === 'sample';
  const dev = deviceGmtOffset();
  const tzDiffers = dev !== today.gmtOffset;
  const ahead = daysAhead(cache.days, today.date);
  return (
    <Card variant={sample ? 'sacred' : 'plain'}>
      <View style={{ gap: space.xs }}>
        <View style={[styles.row, { gap: space.xs, flexWrap: 'wrap' }]}>
          {sample ? <Badge label="Örnek veri" tone="sacred" /> : <Badge label="Diyanet" tone="gold" />}
          <AppText variant="captionStrong" testID="source-line">
            {sample ? 'Diyanet verisi değildir · yalnızca geliştirme' : 'Kaynak: Diyanet İşleri Başkanlığı'}
          </AppText>
        </View>
        <AppText variant="caption" tone="secondary" testID="last-updated">
          Son güncelleme: {dayjs(cache.fetchedAt).format('D MMMM YYYY, HH:mm')} · {ahead} günlük vakit kayıtlı
        </AppText>
        {tzDiffers && (
          <AppText variant="caption" tone="info">
            Saatler {cache.place.cityName} yerel saatidir (GMT{today.gmtOffset >= 0 ? '+' : ''}
            {today.gmtOffset}). Cihazınız GMT{dev >= 0 ? '+' : ''}
            {dev} diliminde; geri sayım ve bildirimler doğru ana göre çalışır.
          </AppText>
        )}
        {error && (
          <AppText variant="caption" tone="sacred">
            Güncelleme başarısız: {error} Kayıtlı vakitler gösteriliyor.
          </AppText>
        )}
        <View style={{ alignSelf: 'flex-start', marginTop: 4 }}>
          <Button
            label={refreshing ? 'Güncelleniyor…' : 'Şimdi güncelle'}
            variant="secondary"
            icon="reset"
            onPress={onRefresh}
            disabled={refreshing}
            testID="refresh"
          />
        </View>
      </View>
    </Card>
  );
}

function NotificationSummary() {
  const { colors, space } = useTheme();
  const n = useNotifications();
  const on = PRAYER_KEYS.filter((k) => n.prefs.enabled[k]);
  const text = !n.supported
    ? 'Bu platformda bildirim yok; telefonda çalışır.'
    : n.permission?.notifications !== 'granted'
      ? 'Bildirim izni verilmedi.'
      : on.length === 0
        ? 'Hiçbir vakit için bildirim açık değil.'
        : `${on.map((k) => PRAYER_LABELS[k]).join(', ')} açık${n.prefs.preMinutes ? ` · ${n.prefs.preMinutes} dk önce hatırlatma` : ''}`;
  return (
    <Card onPress={() => router.push('/bildirimler')} accessibilityLabel={`Bildirim ayarları. ${text}`}>
      <View style={[styles.row, { gap: space.md }]}>
        <View style={[styles.bell, { borderColor: colors.gold }]}>
          <Icon name="bell" size={22} color={colors.accent} />
        </View>
        <View style={styles.flex}>
          <AppText variant="bodyStrong">Bildirim ayarları</AppText>
          <AppText variant="caption" tone="secondary">
            {text}
          </AppText>
        </View>
        <Icon name="chevronRight" size={20} color={colors.textSecondary} />
      </View>
    </Card>
  );
}

/** Önümüzdeki 7 gün: okunaklı tablo, bugün vurgulu. */
function WeekTable({ cache, todayKey }: { cache: PrayerCache; todayKey: string }) {
  const { colors, space } = useTheme();
  const rows = cache.days.filter((d) => d.date >= todayKey).slice(0, 7);
  return (
    <Card>
      <View style={[styles.row, { paddingBottom: space.xs }]}>
        <AppText variant="captionStrong" tone="secondary" style={styles.dateCol}>
          Tarih
        </AppText>
        {PRAYER_KEYS.map((k) => (
          <AppText key={k} variant="captionStrong" tone="secondary" style={styles.timeCol} numberOfLines={1}>
            {PRAYER_LABELS[k].slice(0, 3)}
          </AppText>
        ))}
      </View>
      {rows.map((d) => {
        const isToday = d.date === todayKey;
        return (
          <View
            key={d.date}
            style={[styles.row, styles.tableRow, { borderTopColor: colors.divider, backgroundColor: isToday ? colors.surfaceSunk : 'transparent' }]}
          >
            <AppText variant={isToday ? 'captionStrong' : 'caption'} style={styles.dateCol}>
              {isToday ? 'Bugün' : dayjs(d.date).format('D MMM dd')}
            </AppText>
            {PRAYER_KEYS.map((k) => (
              <AppText key={k} variant={isToday ? 'captionStrong' : 'caption'} style={[styles.timeCol, styles.tabular]}>
                {d.times[k]}
              </AppText>
            ))}
          </View>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  columns: { flexDirection: 'row', alignItems: 'flex-start' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  tile: { flexGrow: 1, overflow: 'hidden' },
  cornerStar: { position: 'absolute', top: 0, right: 0 },
  tabular: { fontVariant: ['tabular-nums'] },
  bell: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  dateCol: { width: 74 },
  timeCol: { flex: 1, textAlign: 'center' },
  tableRow: { minHeight: 36, borderTopWidth: StyleSheet.hairlineWidth, borderRadius: 4 },
});
