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
describe('hedef', () => {
  it('99 ve özel hedef seçilir; geçersiz özel hedef hata verir', async () => {
    await openZikir();
    await fireEvent.press(screen.getByTestId('target-99'));
    expect(counterLabel(0, 99)).toBeTruthy();

    await fireEvent.press(screen.getByTestId('target-custom'));
    await fireEvent.changeText(screen.getByTestId('custom-target-input'), '0');
    await fireEvent.press(screen.getByTestId('custom-target-save'));
    expect(screen.getByText(/arasında bir tam sayı/)).toBeTruthy();

    await fireEvent.changeText(screen.getByTestId('custom-target-input'), '250');
    await fireEvent.press(screen.getByTestId('custom-target-save'));
    expect(counterLabel(0, 250)).toBeTruthy();
    await waitFor(async () => expect((await stored()).targets.subhanallah).toBe(250));
  });
});
