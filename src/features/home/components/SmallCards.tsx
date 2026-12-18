import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { AppText, Badge, Card, useLayout } from '@/design/components/Primitives';
import { Icon, type IconName } from '@/design/icons/Icon';
import { useTheme } from '@/design/theme';
import { countdownTo, type CalEvent } from '@/features/religious-calendar/calendar.model';
import { KindMotif } from '@/features/religious-calendar/components/Markers';
import { countdownLabel, eventHijri, formatEventDate, kindOf, nameOf } from '@/features/religious-calendar/format';
import { activeZikir, allZikirs, countOf, targetOf, todayTotal, type ZikirState } from '@/features/zikir/zikir.logic';

/** Yaklaşan dini gün: Diyanet takviminden, geri sayım etiketiyle. */
export function UpcomingDayCard({ event, now, onPress }: { event: CalEvent; now: Date; onPress: () => void }) {
  const { colors, space } = useTheme();
  const c = countdownTo(event, now);
  const label = countdownLabel(c, event);
  const kind = kindOf(event);
  return (
    <Card variant="sacred" onPress={onPress} accessibilityLabel={`${nameOf(event)}, ${label}. Ayrıntılar`}>
      <View style={[styles.row, { gap: space.md }]} testID="home-upcoming">
        <KindMotif kind={kind} size={44} />
        <View style={[styles.flex, { gap: 2 }]}>
          <Badge label={label} tone={kind === 'bayram' ? 'sacred' : 'gold'} />
          <AppText variant="cardTitle">{nameOf(event)}</AppText>
          <AppText variant="caption" tone="secondary">
            {formatEventDate(event)} · {eventHijri(event)}
          </AppText>
        </View>
        <Icon name="chevronRight" size={20} color={colors.textSecondary} />
      </View>
    </Card>
  );
}

/** Günlük zikir özeti: bugünkü toplam, etkin zikrin ilerlemesi, hedefi tamamlananlar. */
export function ZikirSummaryCard({ state, onPress }: { state: ZikirState; onPress: () => void }) {
  const { colors, space } = useTheme();
  const active = activeZikir(state);
  const count = countOf(state, active.id);
  const target = targetOf(state, active.id);
  const total = todayTotal(state);
  const zikirs = allZikirs(state);
  const completed = zikirs.filter((z) => countOf(state, z.id) >= targetOf(state, z.id)).length;
  const size = 64;
  const r = 27;
  const circ = 2 * Math.PI * r;
  const progress = Math.min(count / target, 1);

  return (
    <Card onPress={onPress} accessibilityLabel={`Bugün toplam ${total} zikir. Zikirmatiği aç`}>
      <View style={[styles.row, { gap: space.md }]}>
        <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
          <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
            <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.surfaceSunk} strokeWidth={4} fill="none" />
            {progress > 0 && (
              <Circle
                cx={size / 2}
                cy={size / 2}
                r={r}
                stroke={colors.gold}
                strokeWidth={4}
                fill="none"
                strokeLinecap="round"
                strokeDasharray={`${circ * progress} ${circ}`}
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
              />
            )}
          </Svg>
          <AppText variant="bodyStrong" style={styles.tabular}>
            {count}
          </AppText>
        </View>
        <View style={styles.flex}>
          <AppText variant="overline" tone="secondary">
            Bugünkü zikir
          </AppText>
          <AppText variant="bodyStrong">
            {active.name} · {count}/{target}
          </AppText>
          <AppText variant="caption" tone="secondary">
            {total === 0
              ? 'Bugün henüz zikir yok. Başlamak için dokunun.'
              : `Toplam ${total} · ${completed}/${zikirs.length} zikirde hedef tamam`}
          </AppText>
        </View>
        <Icon name="chevronRight" size={20} color={colors.textSecondary} />
      </View>
    </Card>
  );
}

type QuickItem = { icon: IconName; title: string; subtitle: string; onPress: () => void };

/** Hızlı erişim: telefonda 2, tablette 4 sütun. */
export function QuickAccessGrid({ items }: { items: QuickItem[] }) {
  const { colors, radius, space } = useTheme();
  const { isTablet } = useLayout();
  return (
    <View style={[styles.grid, { gap: space.sm }]}>
      {items.map((it) => (
        <Pressable
          key={it.title}
          onPress={it.onPress}
          accessibilityRole="button"
          accessibilityLabel={it.title}
          style={({ pressed }) => [
            styles.quick,
            {
              flexBasis: isTablet ? '23%' : '47%',
              borderRadius: radius.md,
              borderColor: colors.border,
              backgroundColor: colors.surface,
              padding: space.md,
              opacity: pressed ? 0.8 : 1,
            },
          ]}
        >
          <View style={[styles.quickIcon, { borderColor: colors.gold }]}>
            <Icon name={it.icon} size={22} color={colors.accent} />
          </View>
          <AppText variant="bodyStrong" style={{ marginTop: space.sm }}>
            {it.title}
          </AppText>
          <AppText variant="caption" tone="secondary" numberOfLines={2}>
            {it.subtitle}
          </AppText>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  tabular: { fontVariant: ['tabular-nums'] },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  quick: { flexGrow: 1, borderWidth: StyleSheet.hairlineWidth, minHeight: 112 },
  quickIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
