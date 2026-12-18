import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { dayjs } from '@/core/date';
import { AppText, Button, Card, IconButton, Screen, ScreenHeader, SectionHeader } from '@/design/components/Primitives';
import { EmptyState } from '@/design/components/States';
import { useTheme } from '@/design/theme';
import { refLabel } from '@/data/quran/ref';

import { hasMeal, refOf } from './ayah.model';
import { useAyah, type Favorite } from './ayah.store';
import { DailyAyahSection } from './DailyAyahSection';

const MAX_BACK = 30;

/** Günün ayeti, önceki günler (en çok 30 gün) ve favoriler. */
export function AyahScreen() {
  const { space } = useTheme();
  const { favorites, today } = useAyah();
  const [offset, setOffset] = useState(0);
  const date = dayjs(today).add(offset, 'day').format('YYYY-MM-DD');

  return (
    <Screen>
      <ScreenHeader overline={offset === 0 ? 'Bugün' : dayjs(date).format('D MMMM YYYY')} title="Günün Ayeti" />

      <View style={[styles.row, { gap: space.sm }]}>
        <IconButton icon="chevronLeft" label="Önceki gün" onPress={() => setOffset((o) => Math.max(-MAX_BACK, o - 1))} />
        <AppText variant="captionStrong" style={styles.flex} testID="ayah-day">
          {offset === 0 ? 'Bugünün ayeti' : `${-offset} gün önce`}
        </AppText>
        {offset < 0 && <Button label="Bugüne dön" variant="secondary" onPress={() => setOffset(0)} testID="ayah-today" />}
        <IconButton icon="chevronRight" label="Sonraki gün" onPress={() => setOffset((o) => Math.min(0, o + 1))} />
      </View>

      <DailyAyahSection date={date} today={today} size="page" />

      <SectionHeader label={`Favoriler · ${favorites.length}`} />
      {favorites.length === 0 ? (
        <EmptyState icon="bookmark" title="Henüz favori yok" message="Ayet kartındaki kaydet düğmesine dokunun. Favoriler internetsiz de açılır." />
      ) : (
        favorites.map((f) => <FavoriteRow key={f.ref} fav={f} />)
      )}

      <SourcesCard />
    </Screen>
  );
}

function FavoriteRow({ fav }: { fav: Favorite }) {
  const { space, colors } = useTheme();
  const { toggleFavorite } = useAyah();
  const r = fav.record;
  return (
    <Card>
      <View style={[styles.row, { gap: space.sm }]} testID={`fav-${fav.ref}`}>
        <View style={[styles.flex, { gap: 2 }]}>
          <AppText variant="quranBody" accessibilityLanguage="ar" numberOfLines={2}>
            {r.verses.map((v) => v.arabic).join(' ')}
          </AppText>
          {hasMeal(r) ? (
            <AppText variant="caption" tone="secondary" numberOfLines={2}>
              {r.verses.map((v) => v.translation).join(' ')}
            </AppText>
          ) : (
            <AppText variant="caption" tone="info">
              Meal kayıtlı değil
            </AppText>
          )}
          <AppText variant="captionStrong" tone="accent">
            {refLabel(refOf(r))}
          </AppText>
        </View>
        {/* İç içe düğme olmaması için kart dokunulabilir değil; ayrı "aç" düğmesi var. */}
        <View style={{ borderLeftWidth: StyleSheet.hairlineWidth, borderColor: colors.divider, paddingLeft: space.xs, gap: space.xs }}>
          <IconButton
            icon="chevronRight"
            label={`${refLabel(refOf(r))}. Aç`}
            onPress={() => router.push({ pathname: '/favori-ayet/[ref]', params: { ref: fav.ref } })}
          />
          <IconButton icon="bookmark" label="Favorilerden çıkar" active onPress={() => toggleFavorite(r)} />
        </View>
      </View>
    </Card>
  );
}

function SourcesCard() {
  const { space } = useTheme();
  const { mode } = useAyah();
  return (
    <Card variant="sacred">
      <View style={{ gap: space.xs }} testID="ayah-sources">
        <AppText variant="overline" tone="secondary">
          Kaynaklar ve izinler
        </AppText>
        <AppText variant="caption">
          Arapça metin: QuranEnc.com (Kur'an-ı Kerim Meali Ansiklopedisi) Medine Mushafı, Hafs rivayeti Uthmani metni. Uygulamayla gelen kopya
          harfi harfine aktarılmıştır ve değiştirilmez.
        </AppText>
        <AppText variant="caption">
          Türkçe meal: QuranEnc.com'un yayımladığı meal, yayıncının koşullarıyla (metin değiştirilmeden, yayıncı ve sürüm belirtilerek, en son
          sürüm kullanılarak) gösterilir. Meal uygulamada üretilmez ya da kısaltılmaz.
        </AppText>
        <AppText variant="caption" tone="secondary">
          Diyanet İşleri Başkanlığı meali, kullanım izni alınmadığı için kullanılmıyor.
          {mode === 'offline-build' ? ' Bu sürüm sunucuya bağlı değil; yalnızca Arapça metin gösterilir.' : ''}
        </AppText>
        <Pressable onPress={() => Linking.openURL('https://quranenc.com/tr/browse/turkish_rwwad')} accessibilityRole="link" hitSlop={6}>
          <AppText variant="captionStrong" tone="accent">
            QuranEnc.com'u aç
          </AppText>
        </Pressable>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
});
