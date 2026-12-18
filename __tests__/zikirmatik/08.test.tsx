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
describe('özel zikir', () => {
  it('eklenir, seçilir, sayılır; silme onay ister ve kaldırır', async () => {
    await openZikir();
    await fireEvent.press(screen.getByTestId('zikir-add'));
    await fireEvent.press(screen.getByTestId('zikir-add-save'));
    expect(screen.getByText('Zikir adı boş olamaz.')).toBeTruthy();

    await fireEvent.changeText(screen.getByTestId('zikir-name-input'), 'Hasbünallah');
    await fireEvent.press(screen.getByTestId('zikir-add-save'));
    await waitFor(() => expect(screen.getByText('Hasbünallah · 0')).toBeTruthy());
    await tap(3);
    expect(screen.getByText('Hasbünallah · 3')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('zikir-delete'));
    expect(screen.getByText('Zikir silinsin mi?')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('confirm-ok'));
    await waitFor(() => expect(screen.queryByText('Hasbünallah · 3')).toBeNull());
    expect(screen.getByTestId('today-total').props.children).toBe(3); // geçmişte korunur
  });
});
