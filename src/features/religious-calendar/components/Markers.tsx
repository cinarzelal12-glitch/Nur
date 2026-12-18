import { View } from 'react-native';
import Svg, { Circle, Path, Polygon } from 'react-native-svg';

import { AppText } from '@/design/components/Primitives';
import { Crescent, EightPointStar } from '@/design/ornaments/Ornaments';
import { useTheme } from '@/design/theme';

import type { EventKind } from '../calendar.model';

/**
 * İznik çinisinden küçük takvim işaretleri:
 *  kandil → varak altın sekiz köşeli yıldız
 *  bayram → bordo hilal ve yıldız (altın kenar halkası)
 *  arefe  → altın tel halka içinde nokta
 *  özel   → çini mavisi baklava, içinde lale tomurcuğu
 */
export function DayMarker({ kind, size = 12 }: { kind: EventKind; size?: number }) {
  const { colors } = useTheme();
  if (kind === 'kandil') return <EightPointStar size={size} variant="gold" />;
  if (kind === 'bayram') {
    return (
      <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 1, borderColor: colors.gold, alignItems: 'center', justifyContent: 'center' }}>
        <Crescent size={size - 2} withStar color={colors.sacred} />
      </View>
    );
  }
  const c = size / 2;
  if (kind === 'arefe') {
    return (
      <Svg width={size} height={size}>
        <Circle cx={c} cy={c} r={c - 1} fill="none" stroke={colors.gold} strokeWidth={1} />
        <Circle cx={c} cy={c} r={size * 0.17} fill={colors.gold} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size}>
      <Polygon points={`${c},0.5 ${size - 0.5},${c} ${c},${size - 0.5} 0.5,${c}`} fill={colors.info} />
      {/* lale tomurcuğu */}
      <Path
        d={`M${c} ${size * 0.28} C${size * 0.62} ${size * 0.42} ${size * 0.62} ${size * 0.6} ${c} ${size * 0.7} C${size * 0.38} ${size * 0.6} ${size * 0.38} ${size * 0.42} ${c} ${size * 0.28}Z`}
        fill={colors.surface}
      />
    </Svg>
  );
}

/** Büyük motif (yaklaşan gün kartı ve detay ekranı). */
export function KindMotif({ kind, size = 44 }: { kind: EventKind; size?: number }) {
  const { colors } = useTheme();
  if (kind === 'kandil') return <EightPointStar size={size} variant="gold" />;
  if (kind === 'bayram') return <Crescent size={size} withStar color={colors.sacred} />;
  if (kind === 'arefe') return <Crescent size={size} color={colors.gold} />;
  return <DayMarker kind="ozel" size={size * 0.8} />;
}

export const KIND_LABEL: Record<EventKind, string> = { kandil: 'Kandil', bayram: 'Bayram', arefe: 'Arefe', ozel: 'Özel gün' };

export function Legend() {
  const { space } = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }} accessibilityLabel="İşaretler: kandil yıldız, bayram hilal, arefe halka, özel gün baklava">
      {(Object.keys(KIND_LABEL) as EventKind[]).map((k) => (
        <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <DayMarker kind={k} size={14} />
          <AppText variant="caption" tone="secondary">
            {KIND_LABEL[k]}
          </AppText>
        </View>
      ))}
    </View>
  );
}
