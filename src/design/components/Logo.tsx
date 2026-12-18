import { StyleSheet, View } from 'react-native';

import { Crescent } from '../ornaments/Ornaments';
import { useTheme } from '../theme';
import { fontFamily } from '../typography';
import { AppText } from './Primitives';

/** NÛR logosu: yıldızlı altın hilal + aralıklı Cormorant harfler + Arapça "نور". */
export function Logo({ size = 'md' }: { size?: 'md' | 'lg' }) {
  const { colors } = useTheme();
  const big = size === 'lg';
  return (
    <View style={styles.row} accessibilityRole="image" accessibilityLabel="NÛR">
      <Crescent size={big ? 40 : 28} withStar color={colors.gold} />
      <AppText
        style={{
          fontFamily: fontFamily.displayStrong,
          fontSize: big ? 40 : 26,
          lineHeight: big ? 46 : 30,
          letterSpacing: big ? 8 : 5,
          color: colors.accent,
        }}
      >
        NÛR
      </AppText>
      <AppText
        style={{ fontFamily: fontFamily.quran, fontSize: big ? 24 : 17, lineHeight: big ? 40 : 30, color: colors.goldDeep }}
      >
        نور
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
