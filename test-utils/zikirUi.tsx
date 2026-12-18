import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';

import { storageKeys } from '@/core/storage';

/** Zikirmatik arayüz testleri için ortak yardımcılar. */
export const stored = async () => JSON.parse((await AsyncStorage.getItem(storageKeys.zikir)) ?? 'null');

export const openZikir = async (url = '/zikirmatik') => {
  const r = await renderRouter('./src/app', { initialUrl: url });
  if (url === '/zikirmatik') await waitFor(() => expect(screen.getByTestId('zikir-tap')).toBeTruthy());
  return r;
};

export const tap = async (n: number) => {
  for (let i = 0; i < n; i++) await fireEvent.press(screen.getByTestId('zikir-tap'));
};

export const counterLabel = (count: number, target = 33) => screen.getByLabelText(`Say. ${count} / ${target}`);

export const settle = () =>
  act(async () => {
    for (let i = 0; i < 20; i++) await Promise.resolve();
  });
