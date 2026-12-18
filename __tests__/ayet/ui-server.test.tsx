import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';

import { dailyRef } from '@/features/daily-ayah/ayah.model';

import { seedSettings } from '../../test-utils/namazUi';
import { textOf } from '../../test-utils/text';
import { dayKey } from '@/core/date';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@/features/prayer-times/api', () => ({ ...jest.requireActual('@/features/prayer-times/api'), API_URL: 'https://api.test' }));

const mockShare = jest.fn(async (_m: string) => ({ ok: true, value: 'shared' }));
jest.mock('@/core/share', () => ({ shareText: (m: string) => mockShare(m) }));

beforeEach(() => AsyncStorage.clear());

const requested: string[] = [];
beforeAll(() => {
  globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (!url.includes('/v1/ayahs')) return new Response('{}', { status: 503 });
    const refs = decodeURIComponent(new URL(url).searchParams.get('refs')!).split(',');
    requested.push(...refs);
    return Response.json({
      source: { name: 'QuranEnc.com' },
      translation: { key: 'turkish_rwwad', title: 'Türkçe Tercüme - Rowwad', version: '1.0.4', lastUpdate: null },
      fetchedAt: new Date().toISOString(),
      items: refs.map((ref) => {
        const [s, a, b] = ref.split(/[:-]/).map(Number);
        const to = b ?? a;
        return {
          ref, surah: s, from: a, to,
          verses: Array.from({ length: to - a + 1 }, (_, i) => ({ n: a + i, arabic: `ARAPÇA ${s}:${a + i}`, translation: `MEAL ${s}:${a + i}`, footnotes: i === 0 ? 'DİPNOT' : null })),
        };
      }),
    });
  }) as never;
});

it('sunucudan meal gelir, 14 gün önceden kaydedilir, paylaşımda kaynak ve referans bulunur', async () => {
  // Gerçek saat: React zamanlayıcısı sahte saatte ilerlemiyor.
  await seedSettings();
  const ref = dailyRef(dayKey());
  await renderRouter('./src/app', { initialUrl: '/ayet' });

  const meal = await screen.findByTestId('ayah-meal', {}, { timeout: 5000 });
  expect(textOf(meal)).toContain(`MEAL ${ref.split('-')[0]}`);
  expect(textOf(screen.getByTestId('ayah-source'))).toContain('Meal: Türkçe Tercüme - Rowwad, sürüm 1.0.4 · QuranEnc.com');
  expect(new Set(requested).size).toBe(14);
  await waitFor(() => {
    const writes = (AsyncStorage.setItem as jest.Mock).mock.calls.filter(([k]) => k === 'nur:v1:ayah-cache');
    expect(Object.keys(JSON.parse(writes.at(-1)![1]))).toContain(ref);
  });

  // Paylaşım: ayet, meal, referans ve kaynak
  await fireEvent.press(screen.getByLabelText('Ayeti paylaş'));
  const msg = mockShare.mock.calls[0][0];
  expect(msg).toContain(`MEAL ${ref.split('-')[0]}`);
  expect(msg).toMatch(/Suresi, \d+(–\d+)?\. ayet/);
  expect(msg).toContain('Meal: Türkçe Tercüme - Rowwad, sürüm 1.0.4 · QuranEnc.com');

  // Önceki gün önbellekte yok: o günün ayeti ayrıca istenir ve meal gelir
  const yesterday = dailyRef(dayKey(new Date(Date.now() - 86400_000)));
  await fireEvent.press(screen.getByLabelText('Önceki gün'));
  await waitFor(() => expect(textOf(screen.getByTestId('ayah-day'))).toBe('1 gün önce'));
  await waitFor(() => expect(textOf(screen.getByTestId('ayah-meal'))).toContain(`MEAL ${yesterday.split('-')[0]}`));

  // Bugüne dön; meal dipnotları açılır
  await fireEvent.press(screen.getByLabelText('Sonraki gün'));
  await waitFor(() => expect(textOf(screen.getByTestId('ayah-day'))).toBe('Bugünün ayeti'));
  // Dipnotlar
  expect(screen.getByText('Meal dipnotları (1)')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('toggle-notes'));
  expect(await screen.findByText('DİPNOT')).toBeTruthy();

});
