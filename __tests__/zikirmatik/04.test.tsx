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
  it('sayı sıfırken sıfırla, geri alınacak bir şey yokken geri al devre dışı', async () => {
    await openZikir();
    expect(screen.getByTestId('zikir-reset').props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.getByTestId('zikir-undo').props.accessibilityState).toMatchObject({ disabled: true });
  });
});
