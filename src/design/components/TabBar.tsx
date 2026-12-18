import { Pressable, StyleSheet, View } from 'react-native';
import type { BottomTabBarProps } from 'expo-router/js-tabs';

import { Icon, type IconName } from '../icons/Icon';
import { EightPointStar } from '../ornaments/Ornaments';
import { useTheme } from '../theme';
import { AppText } from './Primitives';

export const TABS: Record<string, { icon: IconName; label: string }> = {
  index: { icon: 'home', label: 'Ana sayfa' },
  zikirmatik: { icon: 'tesbih', label: 'Zikirmatik' },
  namaz: { icon: 'vakit', label: 'Namaz' },
  takvim: { icon: 'takvim', label: 'Takvim' },
  ayet: { icon: 'ayet', label: 'Ayet' },
};

/**
 * Alt sekme çubuğu. Etkin sekme üç işaretle belirgin olur (yalnızca renge
 * dayanmaz): altın yıldız, zemin hapı ve kalın etiket.
 */
export function TabBar({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.bar,
        { backgroundColor: colors.tabBar, borderTopColor: colors.gold, paddingBottom: Math.max(insets.bottom, 8) },
      ]}
      accessibilityRole="tablist"
    >
      <View style={styles.inner}>
        {state.routes.map((route, index) => {
          const meta = TABS[route.name];
          if (!meta) return null;
          const focused = state.index === index;
          const color = focused ? colors.accent : colors.textSecondary;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={meta.label}
              testID={`tab-${route.name}`}
              onPress={() => {
                const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!focused && !event.defaultPrevented) navigateToTab(route.key);
              }}
              style={styles.item}
            >
              <View style={styles.marker}>{focused && <EightPointStar size={8} variant="solid" />}</View>
              <View style={[styles.pill, focused && { backgroundColor: colors.surfaceSunk }]}>
                <Icon name={meta.icon} size={24} color={color} strokeWidth={focused ? 1.9 : 1.6} />
              </View>
              <AppText
                variant={focused ? 'captionStrong' : 'caption'}
                style={{ color, fontSize: 11, lineHeight: 14 }}
                numberOfLines={1}
              >
                {meta.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 2 },
  inner: { flexDirection: 'row', width: '100%', maxWidth: 640, alignSelf: 'center' },
  item: { flex: 1, alignItems: 'center', minHeight: 58, justifyContent: 'center', gap: 2 },
  marker: { height: 8, justifyContent: 'center' },
  pill: { width: 56, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
});
