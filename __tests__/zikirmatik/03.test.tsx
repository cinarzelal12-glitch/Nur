import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';

import { dayKey } from '@/core/date';
import { storageKeys } from '@/core/storage';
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
describe('sıfırlama ve geri alma', () => {
  it('sıfırlama onay ister; vazgeçince sayı kalır, onaylayınca sıfırlanır, geri al getirir', async () => {
    await openZikir();
    await tap(5);
    await fireEvent.press(screen.getByTestId('zikir-reset'));
    expect(screen.getByText('Sayaç sıfırlansın mı?')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('confirm-cancel'));
    expect(counterLabel(5)).toBeTruthy();

    await fireEvent.press(screen.getByTestId('zikir-reset'));
    await fireEvent.press(screen.getByTestId('confirm-ok'));
    expect(counterLabel(0)).toBeTruthy();

    await fireEvent.press(screen.getByTestId('zikir-undo'));
    expect(counterLabel(5)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('zikir-undo'));
    expect(counterLabel(4)).toBeTruthy();
  });
});
