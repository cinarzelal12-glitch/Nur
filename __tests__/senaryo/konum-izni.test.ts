/**
 * Senaryo: konum izni reddedildi / konum servisi kapalı / GPS sonuç vermiyor.
 */
const mockLoc = {
  perm: { granted: false, status: 'denied', canAskAgain: false },
  services: true,
  current: 'hang' as 'hang' | 'ok' | 'throw',
  lastKnown: null as null | { coords: { latitude: number; longitude: number } },
};
jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  requestForegroundPermissionsAsync: async () => ({ ...mockLoc.perm }),
  getForegroundPermissionsAsync: async () => ({ ...mockLoc.perm }),
  hasServicesEnabledAsync: async () => mockLoc.services,
  getCurrentPositionAsync: () =>
    mockLoc.current === 'hang'
      ? new Promise(() => {})
      : mockLoc.current === 'throw'
        ? Promise.reject(new Error('gps'))
        : Promise.resolve({ coords: { latitude: 41, longitude: 29 } }),
  getLastKnownPositionAsync: async () => mockLoc.lastKnown,
  reverseGeocodeAsync: async () => [{ region: 'İstanbul', subregion: 'Kadıköy', isoCountryCode: 'TR' }],
}));

import { detectPlace, locationPermissionState } from '@/features/prayer-times/location';

afterEach(() => jest.useRealTimers());

it('izin kalıcı reddedildi: listeden seçme ve ayarlar önerilir, konum okunmaz', async () => {
  mockLoc.perm = { granted: false, status: 'denied', canAskAgain: false };
  const r = await detectPlace();
  expect(r).toMatchObject({ ok: false, error: { kind: 'permission' } });
  expect(!r.ok && r.error.message).toMatch(/Ayarlardan açabilir ya da listeden seçebilirsiniz/);
});

it('izin bir kez reddedildi (Android): "reddedildi" ama yeniden sorulabilir — "sorulmadı" gösterilmez', async () => {
  mockLoc.perm = { granted: false, status: 'denied', canAskAgain: true };
  expect(await locationPermissionState()).toEqual({ status: 'denied', canAskAgain: true });
  mockLoc.perm = { granted: false, status: 'undetermined', canAskAgain: true };
  expect(await locationPermissionState()).toEqual({ status: 'undetermined', canAskAgain: true });
});

it('konum servisi kapalı: açık mesaj', async () => {
  mockLoc.perm = { granted: true, status: 'granted', canAskAgain: true };
  mockLoc.services = false;
  const r = await detectPlace();
  expect(!r.ok && r.error.message).toMatch(/konum servisi kapalı/);
  mockLoc.services = true;
});

it('GPS sonuç vermezse 15 sn sonra son bilinen konuma düşer; o da yoksa açık hata', async () => {
  jest.useFakeTimers();
  mockLoc.perm = { granted: true, status: 'granted', canAskAgain: true };
  mockLoc.current = 'hang';
  mockLoc.lastKnown = null;
  const p = detectPlace();
  for (let i = 0; i < 5; i++) await Promise.resolve();
  jest.advanceTimersByTime(15_001);
  const r = await p;
  expect(!r.ok && r.error.message).toMatch(/Konum alınamadı/);
});
