import type { ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Switch, View } from 'react-native';

import { AppText } from '@/design/components/Primitives';
import { Icon, type IconName } from '@/design/icons/Icon';
import { EightPointStar } from '@/design/ornaments/Ornaments';
import { useTheme } from '@/design/theme';

/**
 * Ayarlar ekranının yapı taşları. Süsleme ölçülü: bölüm başlığında küçük sekiz köşeli
 * yıldız ve ince altın tel, satır ikonlarında yıldız biçimli rozet. Satırların kendisi sade.
 */

export function MotifSectionHeader({ label }: { label: string }) {
  const { colors, space } = useTheme();
  return (
    <View style={[styles.row, { gap: space.sm, marginTop: space.sm }]} accessibilityRole="header">
      <EightPointStar size={14} variant="gold" />
      <AppText variant="overline" tone="accent">
        {label}
      </AppText>
      <View style={[styles.flex, { height: StyleSheet.hairlineWidth, backgroundColor: colors.gold, opacity: 0.55 }]} />
    </View>
  );
}

/** Satır ikonu: sekiz köşeli yıldız rozetin içinde küçük ikon. */
export function MotifIcon({ name, active = false, tone }: { name: IconName; active?: boolean; tone?: string }) {
  const { colors } = useTheme();
  const c = tone ?? (active ? colors.accent : colors.textSecondary);
  return (
    <View style={styles.motif}>
      <View style={StyleSheet.absoluteFill}>
        <EightPointStar size={38} color={active ? colors.gold : colors.border} />
      </View>
      <Icon name={name} size={18} color={c} />
    </View>
  );
}

export function SettingsGroup({ children, testID }: { children: ReactNode; testID?: string }) {
  const { colors, radius } = useTheme();
  return (
    <View testID={testID} style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.md }]}>
      {children}
    </View>
  );
}

type RowBase = { icon: IconName; label: string; hint?: string; divider?: boolean; testID?: string };

function RowShell({ icon, label, hint, divider, active, right }: RowBase & { active?: boolean; right?: ReactNode }) {
  const { colors, space } = useTheme();
  return (
    <View style={[styles.row, styles.rowPad, { gap: space.sm, borderTopColor: colors.divider, borderTopWidth: divider ? StyleSheet.hairlineWidth : 0 }]}>
      <MotifIcon name={icon} active={active} />
      <View style={styles.flex}>
        <AppText variant="body">{label}</AppText>
        {hint ? (
          <AppText variant="caption" tone="secondary">
            {hint}
          </AppText>
        ) : null}
      </View>
      {right}
    </View>
  );
}

export function NavRow(props: RowBase & { onPress: () => void; value?: string }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={props.onPress}
      testID={props.testID}
      accessibilityRole="button"
      accessibilityLabel={[props.label, props.value, props.hint].filter(Boolean).join('. ')}
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
    >
      <RowShell
        {...props}
        right={
          <View style={styles.row}>
            {props.value ? (
              <AppText variant="caption" tone="secondary" style={{ marginRight: 4 }}>
                {props.value}
              </AppText>
            ) : null}
            <Icon name="chevronRight" size={18} color={colors.textSecondary} />
          </View>
        }
      />
    </Pressable>
  );
}

export function SwitchRow(props: RowBase & { value: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const { colors } = useTheme();
  return (
    <RowShell
      {...props}
      active={props.value}
      right={
        <Switch
          testID={props.testID}
          value={props.value}
          disabled={props.disabled}
          onValueChange={props.onChange}
          accessibilityLabel={props.label}
          trackColor={{ true: colors.accent, false: colors.border }}
          thumbColor={Platform.OS === 'android' ? colors.surface : undefined}
        />
      }
    />
  );
}

/** Sade parçalı seçim (tema, hatırlatma zamanı). */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  testIDPrefix,
  label,
}: {
  options: { value: T; label: string; icon?: IconName }[];
  value: T;
  onChange: (v: T) => void;
  testIDPrefix: string;
  label: string;
}) {
  const { colors, radius, space } = useTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={[styles.segment, { borderColor: colors.border, borderRadius: radius.md, padding: 3, gap: 3, margin: space.sm }]}
    >
      {options.map((o) => {
        const sel = o.value === value;
        return (
          <Pressable
            key={o.value}
            testID={`${testIDPrefix}-${o.value}`}
            onPress={() => onChange(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: sel }}
            accessibilityLabel={o.label}
            style={[styles.segItem, { borderRadius: radius.sm, backgroundColor: sel ? colors.accent : 'transparent' }]}
          >
            {o.icon && <Icon name={o.icon} size={16} color={sel ? colors.onAccent : colors.textSecondary} />}
            <AppText variant="captionStrong" style={{ color: sel ? colors.onAccent : colors.textPrimary }}>
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  rowPad: { minHeight: 60, paddingVertical: 8, paddingHorizontal: 14 },
  group: { borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  motif: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  segment: { flexDirection: 'row', borderWidth: StyleSheet.hairlineWidth },
  segItem: { flex: 1, minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
});
