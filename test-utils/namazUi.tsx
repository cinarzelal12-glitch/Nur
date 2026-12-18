import AsyncStorage from '@react-native-async-storage/async-storage';

export const samplePlace = { cityId: 'ornek-istanbul-merkez', cityName: 'İstanbul', stateName: 'İstanbul', countryName: 'Türkiye' };

export async function seedSettings(over: Record<string, unknown> = {}) {
  await AsyncStorage.setItem(
    'nur:v1:settings',
    JSON.stringify({ theme: 'light', place: samplePlace, favorites: [], dataState: 'normal', ...over }),
  );
}
