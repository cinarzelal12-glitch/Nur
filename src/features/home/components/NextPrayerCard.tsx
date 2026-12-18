import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Badge, Button, Card } from '@/design/components/Primitives';
import { Icon } from '@/design/icons/Icon';
import { Crescent, EightPointStar } from '@/design/ornaments/Ornaments';
import { useTheme } from '@/design/theme';
import { PRAYER_KEYS, PRAYER_LABELS, formatCountdown, prayerStatus, type PrayerDay } from '@/features/prayer-times/model';

/** Saniyede bir yenilenen kesin an. */
function useNow(): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

type Props = {
  today: PrayerDay;
  tomorrow: PrayerDay | null;
  cityName: string;
  isSample: boolean;
  onOpenDaily?: () => void;
};

/** Sıradaki vakit + saniye saniye geri sayım + günün altı vakti altın tel üzerinde. */
export function NextPrayerCard({ today, tomorrow, cityName, isSample, onOpenDaily }: Props) {
  const { colors, space } = useTheme();
  const now = useNow();
  const st = prayerStatus(today, tomorrow, now);

  return (
    <Card variant="hero" accessibilityLabel={st.next ? `Sıradaki vakit ${PRAYER_LABELS[st.next.key]}` : 'Sıradaki vakit bilinmiyor'}>
      <View style={[styles.row, { justifyContent: 'space-between', gap: space.sm }]}>
        <View style={[styles.row, { gap: space.xs, flexShrink: 1 }]}>
          <Crescent size={16} withStar />
          <AppText variant="overline" tone="onHeroMuted" numberOfLines={1}>
            {`Sıradaki vakit · ${cityName}`}
          </AppText>
        </View>
        {isSample && <Badge label="Örnek" tone="gold" />}
      </View>

      {st.next ? (
        <>
          <View style={[styles.row, { marginTop: space.sm, gap: space.sm }]}>
            <Icon name={st.next.key} size={32} color={colors.goldLight} />
            <AppText variant="screenTitle" tone="onHero">
              {PRAYER_LABELS[st.next.key]}
            </AppText>
            <AppText variant="time" tone="onHeroMuted" style={{ marginLeft: 'auto' }}>
              {st.next.isTomorrow ? `Yarın ${tomorrow?.times.imsak}` : today.times[st.next.key]}
            </AppText>
          </View>
          <AppText
            variant="countdown"
            tone="onHero"
            style={{ marginTop: space.xxs }}
            accessibilityLabel={`Kalan süre ${formatCountdown(st.secondsToNext ?? 0)}`}
            testID="countdown"
          >
            {formatCountdown(st.secondsToNext ?? 0)}
          </AppText>
          <AppText variant="caption" tone="onHeroMuted">
            kaldı
          </AppText>
        </>
      ) : (
        <AppText variant="body" tone="onHero" style={{ marginTop: space.sm }}>
          Yarının vakitleri henüz alınmadı. Geri sayım için vakitleri güncelleyin.
        </AppText>
      )}

      <PrayerTrack today={today} current={st.current} />

      {onOpenDaily && (
        <View style={{ marginTop: space.lg, alignItems: 'flex-start' }}>
          <Button label="Günlük vakitler" variant="onHero" icon="vakit" onPress={onOpenDaily} />
        </View>
      )}
    </Card>
  );
}

/** Altın tel üzerinde altı vakit: geçenler dolu yıldız, içinde bulunulan varak yıldız. */
function PrayerTrack({ today, current }: { today: PrayerDay; current: (typeof PRAYER_KEYS)[number] | null }) {
  const { colors, space } = useTheme();
  const ci = current ? PRAYER_KEYS.indexOf(current) : -1;
  return (
    <View style={{ marginTop: space.lg }}>
      <View style={[styles.trackLine, { backgroundColor: colors.gold }]} />
      <View style={styles.trackRow}>
        {PRAYER_KEYS.map((k, i) => {
          const isCurrent = i === ci;
          const isPast = i < ci;
          return (
            <View key={k} style={styles.trackItem}>
              <View style={styles.trackNode}>
                {isCurrent ? (
                  <EightPointStar size={22} variant="gold" />
                ) : (
                  <View style={{ backgroundColor: colors.hero, padding: 2 }}>
                    <EightPointStar size={12} variant={isPast ? 'solid' : 'outline'} color={colors.gold} />
                  </View>
                )}
              </View>
              <AppText variant="captionStrong" tone={isCurrent ? 'onHero' : 'onHeroMuted'} style={styles.center} numberOfLines={1}>
                {PRAYER_LABELS[k]}
              </AppText>
              <AppText variant="caption" tone="onHeroMuted" style={[styles.center, styles.tabular]}>
                {today.times[k]}
              </AppText>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  trackLine: { position: 'absolute', left: '8%', right: '8%', top: 11, height: 1, opacity: 0.7 },
  trackRow: { flexDirection: 'row', justifyContent: 'space-between' },
  trackItem: { flex: 1, alignItems: 'center', gap: 4 },
  trackNode: { height: 22, justifyContent: 'center', alignItems: 'center' },
  center: { textAlign: 'center' },
  tabular: { fontVariant: ['tabular-nums'] },
});
