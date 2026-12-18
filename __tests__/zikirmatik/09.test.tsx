import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';

import { dayKey } from '@/core/date';
import { storageKeys } from '@/core/storage';
import { renderRouter } from 'expo-router/testing-library';
import { initialZikirState } from '@/features/zikir/zikir.logic';
import { counterLabel, openZikir, stored, tap } from '../../test-utils/zikirUi';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
  NotificationFeedbackType: { Success: 'success' },
}));

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
});


// Her arayüz senaryosu ayrı dosyada: gezinme durumu testler arasında taşınmaz.
describe('geçmiş', () => {
  it('tarih bazlı günler listelenir; gün silme onay ister', async () => {
    const s = initialZikirState(dayKey());
    s.history = {
      '2026-12-01': { total: 99, items: [{ id: 'subhanallah', name: 'Sübhânallah', count: 99 }] },
      '2026-12-02': { total: 33, items: [{ id: 'salavat', name: 'Salavat', count: 33 }] },
    };
    await AsyncStorage.setItem(storageKeys.zikir, JSON.stringify(s));
    await renderRouter('./src/app', { initialUrl: '/zikir-gecmisi' });
    await waitFor(() => expect(screen.getByText('1 Aralık 2026')).toBeTruthy());
    expect(screen.getByText('2 Aralık 2026')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('1 Aralık kaydını sil'));
    await fireEvent.press(screen.getByTestId('confirm-ok'));
    await waitFor(() => expect(screen.queryByText('1 Aralık 2026')).toBeNull());
    await waitFor(async () => expect(Object.keys((await stored()).history)).toEqual(['2026-12-02']));

  });

  it('tüm geçmiş onayla temizlenir, bugünkü sayaçlar kalır', async () => {
    const s = initialZikirState(dayKey());
    s.counts.subhanallah = 4;
    s.history = { '2026-12-02': { total: 33, items: [{ id: 'salavat', name: 'Salavat', count: 33 }] } };
    await AsyncStorage.setItem(storageKeys.zikir, JSON.stringify(s));
    await renderRouter('./src/app', { initialUrl: '/zikir-gecmisi' });
    await waitFor(() => expect(screen.getByText('2 Aralık 2026')).toBeTruthy());

    await fireEvent.press(screen.getByTestId('history-clear'));
    expect(screen.getByText('Tüm geçmiş silinsin mi?')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('confirm-ok'));
    await waitFor(() => expect(screen.getByText('Önceki günlere ait kayıt yok')).toBeTruthy());
    const saved = await stored();
    expect(saved.history).toEqual({});
    expect(saved.counts.subhanallah).toBe(4);
  });
});
