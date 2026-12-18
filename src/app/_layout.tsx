import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppText, Button } from '@/design/components/Primitives';
import { ThemeProvider, useTheme } from '@/design/theme';
import { fontFiles } from '@/design/typography';
import { SettingsProvider, useSettings } from '@/features/settings/settings.store';
import { NotificationsProvider } from '@/features/notifications/notifications.store';
import { PrayerProvider } from '@/features/prayer-times/prayer.store';
import { CalendarProvider } from '@/features/religious-calendar/calendar.store';
import { AyahProvider } from '@/features/daily-ayah/ayah.store';
import { ZikirProvider, useZikir } from '@/features/zikir/zikir.store';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontFiles);

  if (fontError) {
    // Fontsuz devam etmek Arapça metni bozar: hata ekranına düşer.
    throw fontError;
  }
  if (!fontsLoaded) return null;

  return (
    <SafeAreaProvider>
      <SettingsProvider>
        <ThemedApp />
      </SettingsProvider>
    </SafeAreaProvider>
  );
}

function ThemedApp() {
  const { settings, update } = useSettings();
  return (
    <ThemeProvider preference={settings.theme} onPreferenceChange={(theme) => update({ theme })}>
      <ZikirProvider>
        <PrayerProvider>
          <CalendarProvider>
            <NotificationsProvider>
              <AyahProvider>
                <Shell />
              </AyahProvider>
            </NotificationsProvider>
          </CalendarProvider>
        </PrayerProvider>
      </ZikirProvider>
    </ThemeProvider>
  );
}

function Shell() {
  const { colors, scheme } = useTheme();
  const settings = useSettings();
  const zikir = useZikir();
  const ready = settings.hydrated && zikir.hydrated;

  // Kayıtlı ayarlar okunmadan ekran açılmaz: tema ve şehir bir an yanlış görünmesin.
  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);
  if (!ready) return null;

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="ayarlar" />
        <Stack.Screen name="tasarim" />
        <Stack.Screen name="zikir-gecmisi" />
        <Stack.Screen name="sehir-sec" />
        <Stack.Screen name="bildirimler" />
        <Stack.Screen name="dini-gun/[id]" />
        <Stack.Screen name="favori-ayet/[ref]" />
        <Stack.Screen name="gizlilik" />
        <Stack.Screen name="kaynaklar" />
        <Stack.Screen name="hakkinda" />
      </Stack>
    </View>
  );
}

/** Beklenmeyen hatalar için kök hata ekranı (Expo Router hata sınırı). */
export function ErrorBoundary({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <ThemeProvider initialPreference="light">
      <ErrorScreen message={error.message} retry={retry} />
    </ThemeProvider>
  );
}

function ErrorScreen({ message, retry }: { message: string; retry: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.error, { backgroundColor: colors.background }]}>
      <AppText variant="cardTitle">Bir şeyler ters gitti</AppText>
      <AppText variant="body" tone="secondary" style={styles.center}>
        {message}
      </AppText>
      <Button label="Yeniden dene" onPress={retry} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  error: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 12 },
  center: { textAlign: 'center' },
});
