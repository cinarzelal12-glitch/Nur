import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { act } from '@testing-library/react-native';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

/** Gerçek rota ağacı (src/app) ile gezinme testleri. */
describe('navigasyon', () => {
  it('beş sekme görünür ve sekmeler arasında geçiş yapılır', async () => {
    const r = await renderRouter('./src/app', { initialUrl: '/' });
    await waitFor(() => expect(screen.getByTestId('tab-index')).toBeTruthy());
    for (const t of ['index', 'zikirmatik', 'namaz', 'takvim', 'ayet']) {
      expect(screen.getByTestId(`tab-${t}`)).toBeTruthy();
    }
    await fireEvent.press(screen.getByTestId('tab-namaz'));
    await waitFor(() => expect(r).toHavePathname('/namaz'));
    expect(screen.getByTestId('tab-namaz').props.accessibilityState).toMatchObject({ selected: true });

    // Android geri tuşu (router.back ile aynı eylem): başka sekmeden Ana sayfa'ya döner.
    await fireEvent.press(screen.getByTestId('tab-takvim'));
    await act(async () => router.back());
    await waitFor(() => expect(r).toHavePathname('/'));
  });

  it('ayarlar üst bölümden açılır ve geri düğmesi ana sayfaya döner', async () => {
    const r = await renderRouter('./src/app', { initialUrl: '/' });
    await waitFor(() => expect(screen.getByLabelText('Ayarlar')).toBeTruthy());
    await fireEvent.press(screen.getByLabelText('Ayarlar'));
    await waitFor(() => expect(r).toHavePathname('/ayarlar'));
    await waitFor(() => expect(screen.getByLabelText('Geri')).toBeTruthy());
    await fireEvent.press(screen.getByLabelText('Geri'));
    await waitFor(() => expect(r).toHavePathname('/'));
  });

  it('zikirmatik dokunuşu sayar', async () => {
    await renderRouter('./src/app', { initialUrl: '/zikirmatik' });
    await waitFor(() => expect(screen.getByTestId('zikir-tap')).toBeTruthy());
    await fireEvent.press(screen.getByTestId('zikir-tap'));
    await fireEvent.press(screen.getByTestId('zikir-tap'));
    await waitFor(() => expect(screen.getByLabelText('Say. 2 / 33')).toBeTruthy());
  });
});
