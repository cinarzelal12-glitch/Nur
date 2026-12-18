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
  it('hedefe ulaşınca görsel bildirim ve hedef titreşimi', async () => {
    const s = initialZikirState(dayKey());
    s.counts.subhanallah = 32;
    await AsyncStorage.setItem(storageKeys.zikir, JSON.stringify(s));
    await openZikir();
    await waitFor(() => expect(counterLabel(32)).toBeTruthy());
    await tap(1);
    expect(screen.getByText('Hedef tamamlandı')).toBeTruthy();
    expect(screen.getByText(/1 tur/)).toBeTruthy();
    expect(Haptics.notificationAsync).toHaveBeenCalledTimes(1);
  });
});
