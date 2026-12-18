import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { dayKey, formatLongDate, formatWeekday } from '@/core/date';
import { Logo } from '@/design/components/Logo';
import { AppText, Chip, IconButton, Screen, SectionHeader, useLayout } from '@/design/components/Primitives';
import { EmptyState, ErrorState, LoadingCard } from '@/design/components/States';
import { useTheme } from '@/design/theme';
import { useAyah } from '@/features/daily-ayah/ayah.store';
import { DailyAyahSection } from '@/features/daily-ayah/DailyAyahSection';
import { localKey, upcomingEvents } from '@/features/religious-calendar/calendar.model';
import { useCalendar } from '@/features/religious-calendar/calendar.store';
import { openEvent, useNow } from '@/features/religious-calendar/CalendarScreen';
import { PrayerGate } from '@/features/prayer-times/PrayerSection';
import { usePrayer } from '@/features/prayer-times/prayer.store';
import { useZikir } from '@/features/zikir/zikir.store';

import { QuickAccessGrid, UpcomingDayCard, ZikirSummaryCard } from './components/SmallCards';

/**
 * Ana sayfa. Her bölüm kendi verisini ve durumunu (yükleniyor / boş / hata) taşır.
 * Tablette iki sütun: solda ayet, sağda namaz ve özetler.
 */
export function HomeScreen() {
  const { isTablet } = useLayout();
  const { space } = useTheme();

  const left = <AyahSection />;
  const right = (
    <View style={{ gap: space.lg }}>
      <PrayerSection />
      <SectionHeader label="Bugün" />
      <ZikirSection />
      <UpcomingSection />
    </View>
  );

  return (
    <Screen>
      <HomeHeader />
      {isTablet ? (
        <View style={[styles.columns, { gap: space.lg }]}>
          <View style={styles.colLeft}>{left}</View>
          <View style={styles.colRight}>{right}</View>
        </View>
      ) : (
        <>
          {left}
          <PrayerSection />
          <SectionHeader label="Bugün" />
          <ZikirSection />
          <UpcomingSection />
        </>
      )}
      <SectionHeader label="Hızlı erişim" />
      <QuickAccessGrid
        items={[
          { icon: 'tesbih', title: 'Zikirmatik', subtitle: 'Sayaca devam et', onPress: () => router.navigate('/zikirmatik') },
          { icon: 'vakit', title: 'Namaz vakitleri', subtitle: 'Günün altı vakti', onPress: () => router.navigate('/namaz') },
          { icon: 'takvim', title: 'Dini takvim', subtitle: 'Kandiller ve bayramlar', onPress: () => router.navigate('/takvim') },
          { icon: 'ayet', title: 'Günün ayeti', subtitle: 'Okuma ve favoriler', onPress: () => router.navigate('/ayet') },
        ]}
      />
    </Screen>
  );
}

function HomeHeader() {
  const { space } = useTheme();
  const { place } = usePrayer();
  const now = new Date();
  return (
    <View style={{ gap: space.sm }}>
      <View style={[styles.row, styles.between]}>
        <Logo />
        <IconButton icon="ayarlar" label="Ayarlar" onPress={() => router.push('/ayarlar')} />
      </View>
      <View style={[styles.row, styles.between, { gap: space.sm }]}>
        <View style={styles.flex}>
          <AppText variant="overline" tone="secondary">
            {formatWeekday(now)}
          </AppText>
          <AppText variant="screenTitle">{formatLongDate(now)}</AppText>
        </View>
        <Chip icon="location" label={place ? place.cityName : 'Şehir seç'} onPress={() => router.push('/sehir-sec')} />
      </View>
    </View>
  );
}

function PrayerSection() {
  return <PrayerGate onOpenDaily={() => router.navigate('/namaz')} />;
}

function AyahSection() {
  const { today } = useAyah();
  return <DailyAyahSection date={today} today={today} onOpen={() => router.navigate('/ayet')} />;
}

function ZikirSection() {
  const { state } = useZikir();
  return <ZikirSummaryCard state={state} onPress={() => router.navigate('/zikirmatik')} />;
}

function UpcomingSection() {
  const { calendar } = useCalendar();
  const now = useNow();
  const next = upcomingEvents(calendar, localKey(now), 1)[0];
  if (!next) {
    return (
      <EmptyState
        icon="takvim"
        title="Yaklaşan kandil ya da bayram yok"
        message="Takvimdeki günlerin hepsi geçti. Diyanet yeni yılın listesini yayımlayınca burada görünecek."
        action={{ label: 'Takvimi aç', onPress: () => router.navigate('/takvim') }}
      />
    );
  }
  return <UpcomingDayCard event={next} now={now} onPress={() => openEvent(next)} />;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  between: { justifyContent: 'space-between' },
  columns: { flexDirection: 'row', alignItems: 'flex-start' },
  colLeft: { flex: 1.1 },
  colRight: { flex: 1 },
});
