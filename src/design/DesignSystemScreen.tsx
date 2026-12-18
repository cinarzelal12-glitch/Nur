import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  AppText,
  Badge,
  Button,
  Card,
  Chip,
  IconButton,
  Screen,
  SectionHeader,
  StackHeader,
} from './components/Primitives';
import { goBack } from '@/features/settings/SettingsScreen';
import { Icon, iconNames } from './icons/Icon';
import {
  AyahRosette,
  Crescent,
  EightPointStar,
  IznikPattern,
  MihrabArch,
  OrnamentDivider,
  TezhipCorner,
} from './ornaments/Ornaments';
import { useTheme } from './theme';
import { palette } from './tokens';
import type { TypeVariant } from './typography';

/**
 * Yaşayan tasarım sistemi: tokenlar ve bileşenler gerçek kodlarından çizilir.
 * Bir token değişirse bu sayfa da değişir; ayrı bir görsel kopyası yoktur.
 */
export function DesignSystemScreen() {
  const { colors, space, preference, setPreference } = useTheme();

  return (
    <Screen>
      <StackHeader overline="NÛR · Sürüm 0.2" title="Tasarım Sistemi" onBack={goBack} />

      <View style={[styles.row, { gap: space.xs }]}>
        <Chip label={preference === 'light' ? '● Açık' : 'Açık'} onPress={() => setPreference('light')} />
        <Chip label={preference === 'dark' ? '● Koyu' : 'Koyu'} onPress={() => setPreference('dark')} />
        <Chip label={preference === 'system' ? '● Sistem' : 'Sistem'} onPress={() => setPreference('system')} />
      </View>

      {/* İlkeler */}
      <Card variant="ornate">
        <AppText variant="cardTitle">Üç ilke</AppText>
        <View style={{ gap: space.xs, marginTop: space.sm }}>
          <AppText variant="body">1. Süsleme çerçevede, içerik sade yüzeyde.</AppText>
          <AppText variant="body">2. Altın tel ve süslemedir; açık zeminde yazı rengi değildir.</AppText>
          <AppText variant="body">3. Her ekranda tek bir ana süslü kart; diğerleri sade kalır.</AppText>
        </View>
      </Card>

      {/* Renkler */}
      <SectionHeader label="Renkler" />
      <View style={styles.grid}>
        {(
          [
            ['Osmanlı zümrüdü', palette.zumrut, 'Birincil, hero zemin', true],
            ['Şampanya altını', palette.altin, 'Tel, bordür, süsleme', false],
            ['Fildişi', palette.fildisi, 'Zemin', false],
            ['Çini mavisi', palette.cini, 'Bilgi, ikincil vurgu', true],
            ['Koyu bordo', palette.bordo, 'Kandil, bayram', true],
            ['Koyu kahve', palette.kahve, 'Gövde metni', true],
          ] as const
        ).map(([name, hex, role, darkText]) => (
          <View key={hex} style={[styles.swatch, { borderColor: colors.border, backgroundColor: colors.surface }]}>
            <View style={[styles.swatchColor, { backgroundColor: hex }]}>
              <AppText variant="captionStrong" style={{ color: darkText ? palette.fildisi : palette.kahve }}>
                {hex}
              </AppText>
            </View>
            <View style={{ padding: space.xs }}>
              <AppText variant="captionStrong">{name}</AppText>
              <AppText variant="caption" tone="secondary">
                {role}
              </AppText>
            </View>
          </View>
        ))}
      </View>

      {/* Tipografi */}
      <SectionHeader label="Tipografi" />
      <Card>
        <View style={{ gap: space.md }}>
          {(
            [
              ['screenTitle', 'Namaz Vakitleri', 'Cormorant Garamond 600 · 30'],
              ['cardTitle', 'Günün Ayeti', 'Cormorant Garamond 600 · 22'],
              ['overline', 'Sıradaki vakit', 'Inter 600 · 11 · büyük harf'],
              ['body', 'Okunaklı gövde metni; ğüşıöç İĞÜŞÖÇ.', 'Inter 400 · 16 / 24'],
              ['translation', 'Şüphesiz zorlukla beraber bir kolaylık vardır.', 'Cormorant Garamond 500 · 19'],
              ['countdown', '01:42:10', 'Inter 600 · 40 · sabit rakam'],
              ['quranBody', 'بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ', 'Amiri Quran · 26 / 54'],
            ] as [TypeVariant, string, string][]
          ).map(([variant, sample, spec]) => (
            <View key={variant}>
              <AppText variant={variant} style={variant === 'quranBody' ? { paddingBottom: 8 } : undefined}>
                {sample}
              </AppText>
              <AppText variant="caption" tone="secondary">
                {variant} — {spec}
              </AppText>
            </View>
          ))}
        </View>
      </Card>

      {/* Süslemeler */}
      <SectionHeader label="Süslemeler" />
      <Card>
        <View style={[styles.rowWrap, { gap: space.lg }]}>
          <Labeled label="Yıldız · tel">
            <EightPointStar size={44} />
          </Labeled>
          <Labeled label="Yıldız · varak">
            <EightPointStar size={44} variant="gold" />
          </Labeled>
          <Labeled label="Hilal">
            <Crescent size={44} withStar />
          </Labeled>
          <Labeled label="Tezhip köşesi">
            <TezhipCorner position="topLeft" size={44} />
          </Labeled>
          <Labeled label="Ayet gülü">
            <View style={styles.rosette}>
              <AyahRosette size={40} />
              <AppText variant="captionStrong" style={[styles.rosetteNum, { color: colors.goldDeep }]}>
                ٥
              </AppText>
            </View>
          </Labeled>
        </View>
        <View style={{ alignItems: 'center', marginTop: space.lg }}>
          <OrnamentDivider width={220} />
          <AppText variant="caption" tone="secondary">
            Ayırıcı
          </AppText>
        </View>
        <View style={[styles.patternBox, { borderColor: colors.border, marginTop: space.lg }]}>
          <IznikPattern opacity={0.5} tile={56} />
        </View>
        <AppText variant="caption" tone="secondary" style={{ marginTop: 4 }}>
          İznik deseni (burada %50; ekranlarda %5–14)
        </AppText>
        <View style={{ alignItems: 'center', marginTop: space.lg }}>
          <MihrabArch width={200} height={150} springDepth={80} />
          <AppText variant="caption" tone="secondary">
            Mihrap kemeri
          </AppText>
        </View>
      </Card>

      {/* İkonlar */}
      <SectionHeader label="İkonlar · 24 ızgara · 1.6 çizgi" />
      <Card>
        <View style={styles.iconGrid}>
          {iconNames.map((n) => (
            <View key={n} style={styles.iconCell}>
              <Icon name={n} size={28} color={colors.accent} />
              <AppText variant="caption" tone="secondary" style={{ fontSize: 11 }}>
                {n}
              </AppText>
            </View>
          ))}
        </View>
      </Card>

      {/* Kartlar */}
      <SectionHeader label="Kart sistemi" />
      <Card>
        <AppText variant="overline" tone="secondary">
          plain
        </AppText>
        <AppText variant="cardTitle">Sade kart</AppText>
        <AppText variant="body" tone="secondary">
          Listeler ve ikincil bilgiler. İnce bordür, gölge yok.
        </AppText>
      </Card>
      <Card variant="ornate">
        <AppText variant="overline" tone="secondary">
          ornate
        </AppText>
        <AppText variant="cardTitle">Süslü kart</AppText>
        <AppText variant="body" tone="secondary">
          Ekranın tek öne çıkan içeriği: varak çift tel ve tezhip köşeleri.
        </AppText>
      </Card>
      <Card variant="hero">
        <AppText variant="overline" tone="onHeroMuted">
          hero
        </AppText>
        <AppText variant="cardTitle" tone="onHero">
          Zümrüt kart
        </AppText>
        <AppText variant="body" tone="onHeroMuted">
          Tek ana bilgi: sıradaki vakit, zikir sayacı.
        </AppText>
      </Card>
      <Card variant="sacred">
        <Badge label="Kandil" />
        <AppText variant="cardTitle">Kutsal gün kartı</AppText>
        <AppText variant="body" tone="secondary">
          Kandil ve bayramlar: bordo şerit, varak yıldız.
        </AppText>
      </Card>

      {/* Düğmeler */}
      <SectionHeader label="Düğmeler ve etiketler" />
      <Card>
        <View style={{ gap: space.md, alignItems: 'center' }}>
          <Button label="Birincil düğme" icon="bell" />
          <Button label="İkincil düğme" variant="secondary" />
          <View style={[styles.row, { gap: space.sm }]}>
            <IconButton icon="share" label="Paylaş" />
            <IconButton icon="bookmark" label="Kaydet" />
            <Chip icon="location" label="İstanbul" />
          </View>
          <View style={[styles.row, { gap: space.sm }]}>
            <Badge label="Kandil" tone="sacred" />
            <Badge label="Bilgi" tone="info" />
            <Badge label="Bayram" tone="gold" />
          </View>
        </View>
      </Card>
    </Screen>
  );
}

function Labeled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ alignItems: 'center', gap: 6, width: 72 }}>
      {children}
      <AppText variant="caption" tone="secondary" style={{ textAlign: 'center', fontSize: 11 }}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  rowWrap: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  swatch: { width: '48%', flexGrow: 1, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  swatchColor: { height: 64, justifyContent: 'flex-end', padding: 8 },
  rosette: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  rosetteNum: { position: 'absolute', width: 40, textAlign: 'center', fontSize: 14, lineHeight: 40 },
  patternBox: { height: 112, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  iconGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 16 },
  iconCell: { width: '23%', alignItems: 'center', gap: 4 },
});
