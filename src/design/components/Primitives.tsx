import type { ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  useWindowDimensions,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '../icons/Icon';
import { Crescent, GoldFrame, IznikPattern } from '../ornaments/Ornaments';
import { useTheme } from '../theme';
import { breakpoints } from '../tokens';
import { maxFontScale, type TypeVariant } from '../typography';

// ─── Metin ──────────────────────────────────────────────────────────────────

type ToneName = 'primary' | 'secondary' | 'onHero' | 'onHeroMuted' | 'accent' | 'sacred' | 'info';

type AppTextProps = TextProps & {
  variant?: TypeVariant;
  tone?: ToneName;
  style?: StyleProp<TextStyle>;
};

/**
 * Türkçe büyük harf: i → İ, ı → I. `textTransform: 'uppercase'` ve yerel ayarsız
 * `toUpperCase` bunu yanlış yapar ("SIRADAKI"); Hermes'te yerel ayar desteğine güvenilmez.
 */
export function trUpper(text: string): string {
  return text.replace(/i/g, 'İ').replace(/ı/g, 'I').toUpperCase();
}

/** Tüm metinler buradan geçer: font, renk ve azami büyütme tek yerde. */
export function AppText({ variant = 'body', tone = 'primary', style, children, ...rest }: AppTextProps) {
  const { colors, type } = useTheme();
  const toneColor: Record<ToneName, string> = {
    primary: colors.textPrimary,
    secondary: colors.textSecondary,
    onHero: colors.onHero,
    onHeroMuted: colors.onHeroMuted,
    accent: colors.accent,
    sacred: colors.sacred,
    info: colors.info,
  };
  return (
    <Text
      maxFontSizeMultiplier={maxFontScale}
      {...rest}
      style={[type[variant], { color: toneColor[tone] }, style]}
    >
      {variant === 'overline' && typeof children === 'string' ? trUpper(children) : children}
    </Text>
  );
}

// ─── Ekran iskeleti ─────────────────────────────────────────────────────────

/** Telefon / tablet ayrımı: tek kaynak. */
export function useLayout() {
  const { width } = useWindowDimensions();
  return { width, isTablet: width >= breakpoints.tablet, contentMaxWidth: 1040 };
}

/**
 * Her ekranın ortak gövdesi: güvenli alan, kaydırma, üstte çok hafif çini deseni.
 * İçerik geniş ekranlarda 1040 px'te ortalanır.
 */
export function Screen({ children, edges = 'top' }: { children: ReactNode; edges?: 'top' | 'none' }) {
  const { colors, space } = useTheme();
  const insets = useSafeAreaInsets();
  const { isTablet, contentMaxWidth } = useLayout();
  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <View style={styles.headerPattern} pointerEvents="none">
        <IznikPattern opacity={0.07} tile={52} />
      </View>
      <ScrollView
        contentContainerStyle={{
          paddingTop: (edges === 'top' ? insets.top : 0) + space.md,
          paddingBottom: space.xxl,
          paddingHorizontal: isTablet ? space.xl : space.md,
          gap: space.lg,
          width: '100%',
          maxWidth: contentMaxWidth,
          alignSelf: 'center',
        }}
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
    </View>
  );
}

/** Yığın ekranları (Ayarlar vb.) için geri düğmeli başlık. Android geri tuşu da aynı işi yapar. */
export function StackHeader({ title, overline, onBack }: { title: string; overline?: string; onBack: () => void }) {
  const { space } = useTheme();
  return (
    <View style={[styles.row, { gap: space.sm }]}>
      <IconButton icon="chevronLeft" label="Geri" onPress={onBack} />
      <View style={styles.flex}>
        {overline && (
          <AppText variant="overline" tone="secondary">
            {overline}
          </AppText>
        )}
        <AppText variant="screenTitle" accessibilityRole="header">
          {title}
        </AppText>
      </View>
    </View>
  );
}

// ─── Başlıklar ──────────────────────────────────────────────────────────────

type ScreenHeaderProps = {
  overline: string;
  title: string;
  right?: ReactNode;
};

/** Tüm ekranlarda aynı başlık: hilal işareti + üst etiket + Cormorant başlık. */
export function ScreenHeader({ overline, title, right }: ScreenHeaderProps) {
  const { space } = useTheme();
  return (
    <View style={[styles.row, { gap: space.sm }]} accessibilityRole="header">
      <View style={styles.flex}>
        <View style={[styles.row, { gap: space.xs }]}>
          <Crescent size={14} withStar />
          <AppText variant="overline" tone="secondary">
            {overline}
          </AppText>
        </View>
        <AppText variant="screenTitle">{title}</AppText>
      </View>
      {right}
    </View>
  );
}

/** Kart grubunun üstündeki bölüm etiketi + isteğe bağlı eylem. */
export function SectionHeader({ label, action, onAction }: { label: string; action?: string; onAction?: () => void }) {
  const { colors, space } = useTheme();
  return (
    <View style={[styles.row, { gap: space.sm }]}>
      <AppText variant="overline" tone="secondary">
        {label}
      </AppText>
      <View style={[styles.flex, { height: StyleSheet.hairlineWidth, backgroundColor: colors.gold, opacity: 0.6 }]} />
      {action && (
        <Pressable onPress={onAction} hitSlop={12} accessibilityRole="button">
          <AppText variant="captionStrong" tone="accent">
            {action}
          </AppText>
        </Pressable>
      )}
    </View>
  );
}

// ─── Kart sistemi ───────────────────────────────────────────────────────────

type CardProps = {
  children: ReactNode;
  /**
   * plain  — fildişi yüzey, ince bordür (varsayılan)
   * ornate — altın çift tel + tezhip köşeleri (öne çıkan içerik)
   * hero   — zümrüt zemin + çini deseni (sıradaki vakit gibi tek ana bilgi)
   * sacred — bordo kenar şeridi (kandil, bayram)
   */
  variant?: 'plain' | 'ornate' | 'hero' | 'sacred';
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  accessibilityLabel?: string;
};

export function Card({ children, variant = 'plain', style, onPress, accessibilityLabel }: CardProps) {
  const { colors, radius, space } = useTheme();
  const base: ViewStyle = {
    borderRadius: variant === 'plain' || variant === 'sacred' ? radius.md : radius.lg,
    backgroundColor: variant === 'hero' ? colors.hero : colors.surface,
    borderWidth: variant === 'hero' ? 0 : StyleSheet.hairlineWidth,
    borderColor: colors.border,
    overflow: 'hidden',
  };
  const padding = variant === 'ornate' ? space.xl : space.md + 4;

  const content = (
    <>
      {variant === 'hero' && <IznikPattern opacity={0.14} tile={60} />}
      {variant === 'sacred' && <View style={[styles.sacredStripe, { backgroundColor: colors.sacred }]} />}
      {variant === 'ornate' ? (
        <GoldFrame style={{ padding }} inset={10}>
          {children}
        </GoldFrame>
      ) : (
        <View style={{ padding, paddingLeft: variant === 'sacred' ? padding + 4 : padding }}>{children}</View>
      )}
    </>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [base, style, pressed && { opacity: 0.85 }]}
      >
        {content}
      </Pressable>
    );
  }
  return <View style={[base, style]}>{content}</View>;
}

// ─── Düğmeler ve etiketler ──────────────────────────────────────────────────

export function IconButton({
  icon,
  label,
  onPress,
  tone = 'default',
  active = false,
}: {
  icon: IconName;
  label: string;
  onPress?: () => void;
  tone?: 'default' | 'onHero';
  /** Açık/kapalı düğmeler (ör. favori) için seçili durum. */
  active?: boolean;
}) {
  const { colors } = useTheme();
  const c = active ? colors.onAccent : tone === 'onHero' ? colors.onHero : colors.accent;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      hitSlop={4}
      style={({ pressed }) => [
        styles.iconButton,
        {
          borderColor: active ? colors.accent : tone === 'onHero' ? colors.onHeroLine : colors.border,
          backgroundColor: active ? colors.accent : 'transparent',
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      <Icon name={icon} size={20} color={c} />
    </Pressable>
  );
}

export function Chip({ icon, label, onPress }: { icon?: IconName; label: string; onPress?: () => void }) {
  const { colors, space } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.row,
        styles.chip,
        { gap: space.xxs, borderColor: colors.border, backgroundColor: colors.surface, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      {icon && <Icon name={icon} size={16} color={colors.accent} />}
      <AppText variant="captionStrong">{label}</AppText>
    </Pressable>
  );
}

export function Badge({ label, tone = 'sacred' }: { label: string; tone?: 'sacred' | 'info' | 'gold' }) {
  const { colors } = useTheme();
  const c = tone === 'sacred' ? colors.sacred : tone === 'info' ? colors.info : colors.goldDeep;
  return (
    <View style={[styles.badge, { borderColor: c }]}>
      <AppText variant="overline" style={{ color: c, fontSize: 10, letterSpacing: 1.2 }}>
        {label}
      </AppText>
    </View>
  );
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  disabled = false,
  testID,
}: {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'onHero' | 'danger';
  icon?: IconName;
  disabled?: boolean;
  testID?: string;
}) {
  const { colors, space } = useTheme();
  const primary = variant === 'primary';
  const fg = primary
    ? colors.onAccent
    : variant === 'onHero'
      ? colors.onHero
      : variant === 'danger'
        ? colors.sacred
        : colors.accent;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.row,
        styles.button,
        {
          gap: space.xs,
          backgroundColor: primary ? colors.accent : 'transparent',
          borderColor: primary ? colors.accent : variant === 'danger' ? colors.sacred : colors.gold,
          opacity: disabled ? 0.4 : pressed ? 0.85 : 1,
        },
      ]}
    >
      {icon && <Icon name={icon} size={20} color={fg} />}
      <AppText variant="bodyStrong" style={{ color: fg }}>
        {label}
      </AppText>
    </Pressable>
  );
}

/** Etiketli metin alanı: hata mesajı alanın altında, ekran okuyucuya bağlı. */
export function TextField({
  label,
  value,
  onChangeText,
  error,
  placeholder,
  keyboardType,
  maxLength,
  testID,
  rtl,
}: {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  error?: string | null;
  placeholder?: string;
  keyboardType?: 'default' | 'number-pad';
  maxLength?: number;
  testID?: string;
  rtl?: boolean;
}) {
  const { colors, radius, type } = useTheme();
  return (
    <View style={{ gap: 4 }}>
      <AppText variant="captionStrong" tone="secondary">
        {label}
      </AppText>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textSecondary}
        keyboardType={keyboardType}
        maxLength={maxLength}
        testID={testID}
        accessibilityLabel={label}
        maxFontSizeMultiplier={maxFontScale}
        style={[
          rtl ? { ...type.arabicLabel, textAlign: 'right' } : type.body,
          {
            color: colors.textPrimary,
            minHeight: 48,
            paddingHorizontal: 14,
            paddingVertical: 10,
            borderRadius: radius.sm,
            borderWidth: 1,
            borderColor: error ? colors.sacred : colors.border,
            backgroundColor: colors.background,
          },
        ]}
      />
      {error ? (
        <AppText variant="caption" tone="sacred" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

/** Örnek verinin gerçek veriyle karışmaması için görünür etiket. */
export function SampleDataNotice({ text }: { text: string }) {
  const { colors, space } = useTheme();
  return (
    <View style={[styles.notice, { borderColor: colors.info, gap: space.xs }]}>
      <Icon name="bell" size={16} color={colors.info} />
      <AppText variant="caption" tone="secondary" style={styles.flex}>
        {text}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  headerPattern: { position: 'absolute', top: 0, left: 0, right: 0, height: 220 },
  sacredStripe: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 4 },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chip: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
  },
  badge: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  button: {
    minHeight: 48,
    paddingHorizontal: 24,
    borderRadius: 24,
    borderWidth: 1,
    justifyContent: 'center',
    alignSelf: 'center',
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderStyle: 'dashed',
    borderRadius: 10,
    padding: 10,
  },
});
