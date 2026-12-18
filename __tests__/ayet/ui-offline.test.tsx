import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';

import arabicPool from '@/data/quran/arabic-pool.json';
import { dailyRef } from '@/features/daily-ayah/ayah.model';

import { seedSettings } from '../../test-utils/namazUi';
import { textOf } from '../../test-utils/text';
import { freezeTime } from '../../test-utils/takvimUi';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
beforeEach(() => AsyncStorage.clear());
afterEach(() => jest.useRealTimers());

it('sunucusuz sürüm: Arapça metin gösterilir, meal eksikliği açıkça yazılır; favori kalıcıdır ve çevrimdışı açılır', async () => {
  freezeTime();
  await seedSettings();
  const ref = dailyRef('2026-12-12');
  const [s, a] = ref.split(/[:-]/).map(Number);
  await renderRouter('./src/app', { initialUrl: '/ayet' });

  const arabic = await screen.findByTestId('ayah-arabic');
  expect(textOf(arabic)).toContain((arabicPool.verses as Record<string, string>)[`${s}:${a}`]);
  expect(screen.getByTestId('meal-missing')).toBeTruthy();
  expect(within(screen.getByTestId('meal-missing')).getByText(/sunucuya bağlı değil/)).toBeTruthy();
  expect(textOf(screen.getByTestId('ayah-source'))).toContain('QuranEnc.com');

  await fireEvent.press(screen.getByLabelText('Favorilere ekle'));
  await waitFor(async () => {
    const saved = JSON.parse((await AsyncStorage.getItem('nur:v1:ayah-favorites'))!);
    expect(saved[0].ref).toBe(ref);
    expect(saved[0].record.verses[0].arabic).toBe((arabicPool.verses as Record<string, string>)[`${s}:${a}`]);
  });
  expect(screen.getAllByLabelText('Favorilerden çıkar').length).toBe(2); // kart + favori listesi

  // Bugünün ayeti sabitlendi
  expect(JSON.parse((await AsyncStorage.getItem('nur:v1:ayah-pins'))!)['2026-12-12']).toBe(ref);

  // Favoriden aç
  await fireEvent.press(screen.getByLabelText(/Aç$/));
  expect(await screen.findByText(/^KAYDEDİLDİ/)).toBeTruthy();
  const card = screen.getByTestId('ayah-card');
  expect(textOf(within(card).getByTestId('ayah-arabic'))).toContain((arabicPool.verses as Record<string, string>)[`${s}:${a}`]);
});
