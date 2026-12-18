import { memo, useEffect, useMemo, useRef } from 'react';
import { Animated, Platform, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, Path, Polygon, RadialGradient, Stop } from 'react-native-svg';

import { AppText } from '@/design/components/Primitives';
import { eightPointStarPoints } from '@/design/ornaments/geometry';
import { EightPointStar } from '@/design/ornaments/Ornaments';
import { useTheme } from '@/design/theme';

import { beadCountFor, beadLayout, beadRadius, circlesPath, filledBeads, separatorIndices } from '../tesbihGeometry';
import { laps } from '../zikir.logic';

type Props = {
  size: number;
  count: number;
  target: number;
  /** Hedefe ulaşıldığı an artan sayaç; her artışta kutlama oynar. */
  celebrateKey: number;
  onPress: () => void;
};

const nativeDriver = Platform.OS !== 'web';

/**
 * Tesbih sayacı: halkadaki taneler turdaki ilerlemeyi gösterir, altta imame ve püskül.
 * Ortada büyük sayı. Bütün tesbih tek bir dokunma alanıdır.
 */
export function TesbihCounter({ size, count, target, celebrateKey, onPress }: Props) {
  const { colors } = useTheme();
  const { completed, inLap } = laps(count, target);
  const pop = useRef(new Animated.Value(0)).current;
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    pop.setValue(0);
    Animated.sequence([
      Animated.timing(pop, { toValue: 1, duration: 260, useNativeDriver: nativeDriver }),
      Animated.delay(1600),
      Animated.timing(pop, { toValue: 0, duration: 400, useNativeDriver: nativeDriver }),
    ]).start();
  }, [celebrateKey, pop]);

  const cy = size * 0.45;
  // Hedef tamamlandığı anda (tur başı, sayı > 0) halka dolu görünür.
  const justCompleted = count > 0 && inLap === 0;

  return (
    <Pressable
      onPress={onPress}
      testID="zikir-tap"
      accessibilityRole="button"
      accessibilityLabel={`Say. ${count} / ${target}`}
      accessibilityHint="Her dokunuşta bir artar"
      style={({ pressed }) => [{ width: size, height: size * 0.98, alignSelf: 'center' }, pressed && styles.pressed]}
    >
      <BeadRing size={size} cy={cy} target={target} filled={justCompleted ? beadCountFor(target) : filledBeads(inLap, target)} />

      <View pointerEvents="none" style={[styles.center, { top: cy - size * 0.2, height: size * 0.4 }]}>
        <AppText
          variant="counter"
          tone="onHero"
          style={{ fontSize: size * 0.24, lineHeight: size * 0.27 }}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {count}
        </AppText>
        <AppText variant="captionStrong" tone="onHeroMuted">
          hedef {target}
          {completed > 0 ? ` · ${completed} tur` : ''}
        </AppText>
      </View>

      <Animated.View
        pointerEvents="none"
        accessibilityLiveRegion="polite"
        style={[
          styles.celebrate,
          {
            top: cy - size * 0.36,
            opacity: pop,
            transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }],
          },
        ]}
      >
        <View style={[styles.banner, { backgroundColor: colors.gold }]}>
          <EightPointStar size={14} variant="solid" color={colors.hero} />
          <AppText variant="captionStrong" style={{ color: colors.hero }}>
            Hedef tamamlandı
          </AppText>
          <EightPointStar size={14} variant="solid" color={colors.hero} />
        </View>
      </Animated.View>
    </Pressable>
  );
}

/** Halka ayrı ve hafızalı: yalnızca dolu tane sayısı değişince yeniden çizilir. */
const BeadRing = memo(function BeadRing({ size, cy, target, filled }: { size: number; cy: number; target: number; filled: number }) {
  const { colors } = useTheme();
  const cx = size / 2;
  const R = size * 0.38;
  const n = beadCountFor(target);
  const beads = useMemo(() => beadLayout(n, cx, cy, R), [n, cx, cy, R]);
  const r = beadRadius(n, R);
  const seps = separatorIndices(target);

  const filledPath = useMemo(() => circlesPath(beads.slice(0, filled), r), [beads, filled, r]);
  const emptyPath = useMemo(() => circlesPath(beads.slice(filled), r), [beads, filled, r]);
  const next = filled < n ? beads[filled] : null;

  // İmame (uzun baş tane), pul ve püskül.
  const iy = cy + R;
  const imameH = Math.max(r * 2.6, size * 0.06);
  const imameW = Math.max(r * 1.3, size * 0.03);
  const tasselTop = iy + imameH + 4;
  const tasselLen = size * 0.075;

  return (
    <Svg width={size} height={size * 0.98} style={StyleSheet.absoluteFill}>
      <Defs>
        <RadialGradient id="kehribar" cx="35%" cy="30%" r="70%">
          <Stop offset="0" stopColor={colors.goldLight} />
          <Stop offset="0.55" stopColor={colors.gold} />
          <Stop offset="1" stopColor={colors.goldDeep} />
        </RadialGradient>
      </Defs>

      {/* Ortadaki sekiz köşeli yıldız: sayının arkasında çok hafif */}
      <Polygon points={eightPointStarPoints(cx, cy, R * 0.68)} fill="none" stroke={colors.gold} strokeOpacity={0.28} strokeWidth={1} />
      <Polygon points={eightPointStarPoints(cx, cy, R * 0.5)} fill="none" stroke={colors.gold} strokeOpacity={0.16} strokeWidth={0.8} />

      {/* İp */}
      <Circle cx={cx} cy={cy} r={R} fill="none" stroke={colors.onHeroLine} strokeWidth={1} />

      <Path d={emptyPath} fill={colors.onHeroLine} />
      <Path d={filledPath} fill="url(#kehribar)" />

      {seps.map((i) => (
        <Circle key={i} cx={beads[i].x} cy={beads[i].y} r={r * 1.55} fill="none" stroke={colors.gold} strokeWidth={1.2} />
      ))}
      {next && <Circle cx={next.x} cy={next.y} r={r + 3} fill="none" stroke={colors.goldLight} strokeWidth={1.5} />}

      {/* İmame */}
      <G>
        <Path
          d={`M${cx} ${iy - 2} C${cx + imameW} ${iy + imameH * 0.25} ${cx + imameW} ${iy + imameH * 0.8} ${cx} ${iy + imameH} C${cx - imameW} ${iy + imameH * 0.8} ${cx - imameW} ${iy + imameH * 0.25} ${cx} ${iy - 2} Z`}
          fill="url(#kehribar)"
        />
        <Circle cx={cx} cy={iy + imameH + 2} r={2.6} fill={colors.goldLight} />
        {[-3, -1.5, 0, 1.5, 3].map((d) => (
          <Line
            key={d}
            x1={cx}
            y1={tasselTop}
            x2={cx + d * size * 0.006}
            y2={tasselTop + tasselLen}
            stroke={colors.gold}
            strokeWidth={1}
            strokeLinecap="round"
          />
        ))}
      </G>
    </Svg>
  );
});

const styles = StyleSheet.create({
  pressed: { opacity: 0.96, transform: [{ scale: 0.99 }] },
  center: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
  celebrate: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
});
