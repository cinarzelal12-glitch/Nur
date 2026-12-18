/**
 * Senaryo: uygulama açılırken (kayıt henüz okunmadan) gelen dokunuşlar ve uygulamanın kapatılması.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, render, screen, waitFor } from '@testing-library/react-native';
import { useEffect } from 'react';
import { Text } from 'react-native';

import { dayKey } from '@/core/date';
import { storageKeys } from '@/core/storage';
import { initialZikirState } from '@/features/zikir/zikir.logic';
import { ZikirProvider, useZikir } from '@/features/zikir/zikir.store';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const stored = async () => JSON.parse((await AsyncStorage.getItem(storageKeys.zikir)) ?? 'null');

function EarlyTapper({ taps }: { taps: number }) {
  const { dispatch, activeCount, hydrated } = useZikir();
  useEffect(() => {
    // Kayıt okunmadan, ilk çizimde gelen dokunuşlar
    for (let i = 0; i < taps; i++) dispatch({ type: 'increment' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <Text testID="count">{hydrated ? activeCount : 'loading'}</Text>;
}

beforeEach(() => AsyncStorage.clear());

it('kayıt okunmadan gelen dokunuşlar kaybolmaz, kayıtlı sayının üzerine eklenir', async () => {
  const s = initialZikirState(dayKey());
  s.counts.subhanallah = 10;
  await AsyncStorage.setItem(storageKeys.zikir, JSON.stringify(s));
  await render(
    <ZikirProvider>
      <EarlyTapper taps={3} />
    </ZikirProvider>,
  );
  await waitFor(() => expect(screen.getByTestId('count').props.children).toBe(13));
  await waitFor(async () => expect((await stored()).counts.subhanallah).toBe(13));
});

it('uygulama kapatılıp açılınca (yeni sağlayıcı) sayı diskten gelir', async () => {
  const first = await render(
    <ZikirProvider>
      <EarlyTapper taps={5} />
    </ZikirProvider>,
  );
  await waitFor(async () => expect((await stored()).counts.subhanallah).toBe(5));
  await act(async () => first.unmount());
  await render(
    <ZikirProvider>
      <EarlyTapper taps={0} />
    </ZikirProvider>,
  );
  await waitFor(() => expect(screen.getByTestId('count').props.children).toBe(5));
});
