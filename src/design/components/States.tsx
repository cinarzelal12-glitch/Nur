import { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';

const nativeDriver = Platform.OS !== 'web';

import type { AppError } from '@/core/errors';

import { Icon, type IconName } from '../icons/Icon';
import { EightPointStar } from '../ornaments/Ornaments';
import { useTheme } from '../theme';
import { AppText, Button, Card } from './Primitives';

/**
 * Bölüm düzeyi durum bileşenleri. Her bölüm kendi durumunu taşır: ayet
 * yüklenemese de vakit kartı çalışmaya devam eder.
 */

/** Yükleniyor: kartın gerçek yüksekliğinde nabız atan iskelet + dönen yıldız. */
export function LoadingCard({ height = 160, label, variant = 'plain' }: { height?: number; label: string; variant?: 'plain' | 'hero' }) {
  const { colors, radius } = useTheme();
  const pulse = useRef(new Animated.Value(0.5)).current;
  const spin = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const a = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: nativeDriver }),
        Animated.timing(pulse, { toValue: 0.5, duration: 700, useNativeDriver: nativeDriver }),
      ]),
    );
    const s = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 2400, useNativeDriver: nativeDriver }));
    a.start();
    s.start();
    return () => {
      a.stop();
      s.stop();
    };
  }, [pulse, spin]);

  const hero = variant === 'hero';
  const bar = hero ? colors.onHeroLine : colors.surfaceSunk;
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={`${label} yükleniyor`}
      style={[
        styles.loading,
        {
          height,
          borderRadius: radius.lg,
          backgroundColor: hero ? colors.hero : colors.surface,
          borderColor: colors.border,
        },
      ]}
    >
      <Animated.View style={{ transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }}>
        <EightPointStar size={28} variant="gold" />
      </Animated.View>
      <Animated.View style={[styles.lines, { opacity: pulse }]}>
        <View style={[styles.line, { width: '55%', backgroundColor: bar }]} />
        <View style={[styles.line, { width: '80%', backgroundColor: bar }]} />
        <View style={[styles.line, { width: '40%', backgroundColor: bar }]} />
      </Animated.View>
      <AppText variant="caption" tone={hero ? 'onHeroMuted' : 'secondary'}>
        {label} yükleniyor…
      </AppText>
    </View>
  );
}

/** Boş veri: neden boş olduğunu ve ne yapılabileceğini söyler. */
export function EmptyState({
  icon,
  title,
  message,
  action,
}: {
  icon: IconName;
  title: string;
  message: string;
  action?: { label: string; onPress: () => void };
}) {
  const { colors, space } = useTheme();
  return (
    <Card>
      <View style={[styles.center, { gap: space.xs }]} accessibilityRole="summary">
        <Icon name={icon} size={32} color={colors.info} />
        <AppText variant="bodyStrong" style={styles.text}>
          {title}
        </AppText>
        <AppText variant="caption" tone="secondary" style={styles.text}>
          {message}
        </AppText>
        {action && (
          <View style={{ marginTop: space.xs }}>
            <Button label={action.label} variant="secondary" onPress={action.onPress} />
          </View>
        )}
      </View>
    </Card>
  );
}

/** Hata: kullanıcıya anlaşılır mesaj + yeniden dene. Teknik ayrıntı gösterilmez, kayda geçer. */
export function ErrorState({ title, error, onRetry }: { title: string; error: AppError; onRetry: () => void }) {
  const { colors, space } = useTheme();
  return (
    <Card variant="sacred">
      <View style={{ gap: space.xs }} accessibilityRole="alert">
        <View style={[styles.row, { gap: space.xs }]}>
          <Icon name="bell" size={20} color={colors.sacred} />
          <AppText variant="bodyStrong" tone="sacred">
            {title}
          </AppText>
        </View>
        <AppText variant="caption" tone="secondary">
          {error.message}
        </AppText>
        <View style={{ alignSelf: 'flex-start', marginTop: space.xs }}>
          <Button label="Yeniden dene" variant="secondary" onPress={onRetry} />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  loading: {
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 24,
    overflow: 'hidden',
  },
  lines: { width: '100%', alignItems: 'center', gap: 8 },
  line: { height: 10, borderRadius: 5 },
  center: { alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
  text: { textAlign: 'center' },
});
