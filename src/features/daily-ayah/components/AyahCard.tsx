import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { reportError } from '@/core/errors';
import { shareText } from '@/core/share';
import { AppText, IconButton } from '@/design/components/Primitives';
import { toArabicIndicDigits } from '@/design/ornaments/geometry';
import { EightPointStar, GoldFrame, OrnamentDivider } from '@/design/ornaments/Ornaments';
import { useTheme } from '@/design/theme';
import { refLabel } from '@/data/quran/ref';

import { ARABIC_SOURCE, hasMeal, mealSourceLabel, refOf, shareMessage, surahOf, type AyahRecord } from '../ayah.model';
import type { Mode } from '../ayah.store';

type Props = {
  record: AyahRecord;
  overline: string;
  saved: boolean;
  onToggleSave: () => void;
  onOpen?: () => void;
  size?: 'card' | 'page';
  mode: Mode;
};

/**
 * Tezhipli ayet kartı. Süsleme kenarlarda kalır: çift altın tel ve köşe tezhibi çerçevede,
 * zümrüt serlevha (sure başlığı) üstte; metin alanı düz fildişi yüzeydir.
 */
export function AyahCard({ record, overline, saved, onToggleSave, onOpen, size = 'card', mode }: Props) {
  const { colors, radius, space, type } = useTheme();
  const [notice, setNotice] = useState<string | null>(null);
  const [showNotes, setShowNotes] = useState(false);
  const surah = surahOf(record);
  const page = size === 'page';
  const meal = hasMeal(record);
  const notes = record.verses.filter((v) => v.footnotes);
  const arabicStyle = page ? { ...type.quranHero, fontSize: 36, lineHeight: 78 } : { ...type.quranHero, fontSize: 30, lineHeight: 66 };

  const onShare = async () => {
    const res = await shareText(shareMessage(record));
    if (!res.ok) {
      reportError(res.error);
      setNotice(res.error.message);
    } else setNotice(null);
  };

  return (
    <View
      style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg }]}
      testID="ayah-card"
    >
      <GoldFrame inset={8} radius={radius.lg - 4} style={{ padding: page ? space.xl + 4 : space.xl, paddingTop: space.lg + 6 }}>
        <View style={{ alignItems: 'center', gap: space.sm }}>
          <AppText variant="overline" tone="accent">
            {overline}
          </AppText>

          {/* Serlevha: zümrüt zemin, altın kenar — sure adı */}
          <View style={[styles.cartouche, { backgroundColor: colors.hero, borderColor: colors.gold }]}>
            <EightPointStar size={12} variant="gold" />
            <View style={styles.center}>
              <AppText style={[type.arabicLabel, { color: colors.goldLight, fontSize: 20, lineHeight: 30 }]} accessibilityLanguage="ar">
                {surah.nameAr}
              </AppText>
              <AppText variant="captionStrong" style={{ color: colors.onHero }}>
                {surah.name} Suresi · {surah.n}. sure
              </AppText>
            </View>
            <EightPointStar size={12} variant="gold" />
          </View>
        </View>

        <Text
          style={[arabicStyle, { color: colors.textPrimary, marginTop: space.md }]}
          accessibilityLanguage="ar"
          testID="ayah-arabic"
          maxFontSizeMultiplier={1.4}
        >
          {record.verses.map((v, i) => (
            <Text key={v.n}>
              {i > 0 ? ' ' : ''}
              {v.arabic}
              <Text style={{ color: colors.goldDeep }} accessibilityLabel={`${v.n}. ayet`}>
                {' ﴿'}
                {toArabicIndicDigits(v.n)}
                {'﴾'}
              </Text>
            </Text>
          ))}
        </Text>

        <View style={[styles.center, { marginVertical: space.md }]}>
          <OrnamentDivider width={150} />
        </View>

        {meal ? (
          <AppText variant="translation" style={styles.textCenter} testID="ayah-meal">
            {record.verses.map((v, i) => (
              <Text key={v.n}>
                {i > 0 ? ' ' : ''}
                {record.verses.length > 1 && <Text style={{ color: colors.goldDeep, fontSize: 14 }}>({v.n}) </Text>}
                {v.translation}
              </Text>
            ))}
          </AppText>
        ) : (
          <View style={[styles.missing, { borderColor: colors.info, borderRadius: radius.sm }]} testID="meal-missing">
            <AppText variant="captionStrong" tone="info">
              Türkçe meal bu cihazda yok
            </AppText>
            <AppText variant="caption" tone="secondary">
              {mode === 'server'
                ? 'Meal sunucudan alınamadı. İnternete bağlanınca otomatik yüklenir; Arapça metin uygulamayla gelen doğrulanmış kopyadır.'
                : 'Bu sürüm sunucuya bağlı değil, bu yüzden izinli meal getirilemiyor. Arapça metin uygulamayla gelen doğrulanmış kopyadır. Meal uygulamada üretilmez.'}
            </AppText>
          </View>
        )}

        <View style={[styles.center, { marginTop: space.md, gap: 2 }]}>
          <AppText variant="bodyStrong" tone="accent" testID="ayah-ref">
            {refLabel(refOf(record))}
          </AppText>
          <AppText variant="caption" tone="secondary">
            {record.surah}:{record.from === record.to ? record.from : `${record.from}-${record.to}`}
          </AppText>
        </View>

        <Pressable onPress={() => Linking.openURL(ARABIC_SOURCE.url)} accessibilityRole="link" style={{ marginTop: space.sm }} hitSlop={4}>
          <AppText variant="caption" tone="secondary" style={styles.textCenter} testID="ayah-source">
            Arapça: {ARABIC_SOURCE.label}
            {record.translation ? `\nMeal: ${mealSourceLabel(record.translation)}` : ''}
          </AppText>
        </Pressable>

        {notes.length > 0 && (
          <View style={{ marginTop: space.sm }}>
            <Pressable testID="toggle-notes" onPress={() => setShowNotes((v) => !v)} accessibilityRole="button" hitSlop={6}>
              <AppText variant="captionStrong" tone="accent" style={styles.textCenter}>
                {showNotes ? 'Dipnotları gizle' : `Meal dipnotları (${notes.length})`}
              </AppText>
            </Pressable>
            {showNotes &&
              notes.map((v) => (
                <AppText key={v.n} variant="caption" tone="secondary" style={{ marginTop: space.xs }}>
                  {record.verses.length > 1 ? `(${v.n}) ` : ''}
                  {v.footnotes}
                </AppText>
              ))}
          </View>
        )}

        <View style={[styles.actions, { marginTop: space.md, gap: space.sm }]}>
          <IconButton icon="share" label="Ayeti paylaş" onPress={onShare} />
          <IconButton icon="bookmark" label={saved ? 'Favorilerden çıkar' : 'Favorilere ekle'} active={saved} onPress={onToggleSave} />
          {onOpen && <IconButton icon="chevronRight" label="Ayet ekranını aç" onPress={onOpen} />}
        </View>
        {notice && (
          <AppText variant="caption" tone="sacred" style={[styles.textCenter, { marginTop: space.xs }]} accessibilityLiveRegion="polite">
            {notice}
          </AppText>
        )}
      </GoldFrame>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth },
  center: { alignItems: 'center' },
  textCenter: { textAlign: 'center' },
  cartouche: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 4,
  },
  missing: { borderWidth: 1, borderStyle: 'dashed', padding: 12, gap: 4 },
  actions: { flexDirection: 'row', justifyContent: 'center' },
});
