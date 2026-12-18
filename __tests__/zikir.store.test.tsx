import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';

import { dayKey } from '@/core/date';
import { storageKeys } from '@/core/storage';
import { ZikirProvider, useZikir } from '@/features/zikir/zikir.store';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const stored = async () => JSON.parse((await AsyncStorage.getItem(storageKeys.zikir)) ?? 'null');
const settle = () => act(async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); });
beforeEach(async () => {
  await settle();
  await AsyncStorage.clear();
});
afterEach(settle);

/** Depo düzeyi testler: ekran olmadan sayım ve kalıcılık garantileri. */
describe('zikir deposu', () => {
  /** Ekran yeniden çizilmeden aynı olay içinde gelen 200 dokunuş — kayıp olmamalı. */
  it('tek çizimde 200 dokunuş 200 sayılır ve diske 200 yazılır', async () => {
    function Burst() {
      const { dispatch, activeCount } = useZikir();
      return (
        <Pressable testID="burst" onPress={() => { for (let i = 0; i < 200; i++) dispatch({ type: 'increment' }); }}>
          <Text testID="count">{activeCount}</Text>
        </Pressable>
      );
    }
    await render(<ZikirProvider><Burst /></ZikirProvider>);
    await waitFor(() => expect(screen.getByTestId('count')).toBeTruthy());
    await fireEvent.press(screen.getByTestId('burst'));
    expect(screen.getByTestId('count').props.children).toBe(200);
    await waitFor(async () => expect((await stored()).counts.subhanallah).toBe(200));
  });

  it('uygulama kapatılıp açılınca sayı ve seçili zikir korunur', async () => {
    function Probe() {
      const { dispatch, active, activeCount } = useZikir();
      return (
        <>
          <Pressable testID="sel" onPress={() => dispatch({ type: 'select', id: 'salavat' })} />
          <Pressable testID="inc" onPress={() => dispatch({ type: 'increment' })} />
          <Text testID="out">{`${active.id}:${activeCount}`}</Text>
        </>
      );
    }
    const first = await render(<ZikirProvider><Probe /></ZikirProvider>);
    await waitFor(() => expect(screen.getByTestId('out')).toBeTruthy());
    await fireEvent.press(screen.getByTestId('sel'));
    for (let i = 0; i < 7; i++) await fireEvent.press(screen.getByTestId('inc'));
    await waitFor(async () => expect((await stored()).counts.salavat).toBe(7));
    await first.unmount();

    // Yeni bir sağlayıcı = uygulamanın yeniden açılması: değerler yalnızca diskten gelir.
    await render(<ZikirProvider><Probe /></ZikirProvider>);
    await waitFor(() => expect(screen.getByTestId('out').props.children).toBe('salavat:7'));
  });


  it('eski (v1) kayıt yeni biçime taşınır, eski anahtar silinir', async () => {
    await AsyncStorage.setItem(
      storageKeys.zikirV1,
      JSON.stringify({ day: dayKey(), activeId: 'subhanallah', counts: { subhanallah: 12 }, history: {} }),
    );
    function Out() {
      const { activeCount, hydrated } = useZikir();
      return <Text testID="out">{hydrated ? String(activeCount) : '-'}</Text>;
    }
    await render(<ZikirProvider><Out /></ZikirProvider>);
    await waitFor(() => expect(screen.getByTestId('out').props.children).toBe('12'));
    await waitFor(async () => expect(await AsyncStorage.getItem(storageKeys.zikirV1)).toBeNull());
    expect((await stored()).version).toBe(2);
    expect((await stored()).counts.subhanallah).toBe(12);
  });
});
