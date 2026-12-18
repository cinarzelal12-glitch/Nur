/**
 * Konumdan Diyanet şehrine. Koordinattan vakit HESAPLANMAZ: konum yalnızca
 * Diyanet'in il/ilçe listesinde doğru kaydı bulmak için kullanılır.
 *
 * 1. Ön plan konum izni istenir (yalnızca bu an için; arka planda konum alınmaz).
 * 2. Cihazın ters coğrafi kodlamasıyla il ve ilçe adı bulunur (ek API yok).
 * 3. Ad, Diyanet listesiyle Türkçe duyarlı eşleştirilir; ilçe bulunamazsa il merkezi önerilir.
 * Kullanıcı her zaman öneriyi onaylar; otomatik değiştirilmez.
 */
import * as Location from 'expo-location';
import { Platform } from 'react-native';

import { fail, ok, type Result } from '@/core/errors';
import { withTimeout } from '@/core/http';

const LOCATE_TIMEOUT_MS = 15_000;

import { fetchCities, fetchCountries, fetchStates, type PlaceItem } from './api';
import { findByName, type Place } from './model';

export type GeoName = { region?: string | null; subregion?: string | null; city?: string | null; district?: string | null; isoCountryCode?: string | null };

/** Saf eşleme adımı (test edilebilir). */
export async function matchPlace(
  geo: GeoName,
  deps: {
    countries: () => Promise<Result<PlaceItem[]>>;
    states: (countryId: PlaceItem['id']) => Promise<Result<PlaceItem[]>>;
    cities: (stateId: PlaceItem['id']) => Promise<Result<PlaceItem[]>>;
  },
): Promise<Result<Place & { exact: boolean }>> {
  if (geo.isoCountryCode && geo.isoCountryCode.toUpperCase() !== 'TR') {
    return fail('validation', 'Konum Türkiye dışında. Şehrinizi listeden seçin.');
  }
  const cs = await deps.countries();
  if (!cs.ok) return cs;
  const tr = findByName(cs.value, 'Türkiye', 'Turkiye', 'TÜRKİYE (örnek)');
  if (!tr) return fail('validation', 'Ülke listesinde Türkiye bulunamadı.');

  const ss = await deps.states(tr.id);
  if (!ss.ok) return ss;
  // iOS "region" = il; Android'de il bazen "subregion"da gelir.
  const state = findByName(ss.value, geo.region, geo.subregion, geo.city);
  if (!state) return fail('validation', 'Bulunduğunuz il Diyanet listesinde eşleşmedi. Listeden seçin.');

  const cc = await deps.cities(state.id);
  if (!cc.ok) return cc;
  const district = findByName(cc.value, geo.subregion, geo.district, geo.city);
  const city = district ?? findByName(cc.value, state.name);
  if (!city) return fail('validation', `${state.name} için ilçe eşleşmedi. Listeden seçin.`);
  return ok({ cityId: city.id, cityName: title(city.name), stateName: title(state.name), countryName: 'Türkiye', exact: Boolean(district) });
}

export async function detectPlace(): Promise<Result<Place & { exact: boolean }>> {
  if (Platform.OS === 'web') return fail('permission', 'Konumdan şehir bulma bu platformda desteklenmiyor. Listeden seçin.');
  const perm = await Location.requestForegroundPermissionsAsync();
  if (!perm.granted) {
    return fail(
      'permission',
      perm.canAskAgain ? 'Konum izni verilmedi. Şehrinizi listeden seçebilirsiniz.' : 'Konum izni kapalı. Ayarlardan açabilir ya da listeden seçebilirsiniz.',
    );
  }
  try {
    if (!(await Location.hasServicesEnabledAsync())) {
      return fail('permission', 'Telefonun konum servisi kapalı. Açabilir ya da şehrinizi listeden seçebilirsiniz.');
    }
  } catch {
    // Bazı cihazlarda bu sorgu desteklenmez; konumu yine de denemeye devam et.
  }
  let pos: Location.LocationObject | null;
  try {
    // Kapalı alanda GPS hiç sonuç vermeyebilir: sonsuza dek "Konum alınıyor…" demesin.
    pos = await withTimeout(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), LOCATE_TIMEOUT_MS, () => new Error('timeout'));
  } catch (e) {
    // Son bilinen konum (birkaç saat içindeyse) şehir bulmak için yeterlidir.
    pos = await Location.getLastKnownPositionAsync({ maxAge: 6 * 3600_000 }).catch(() => null);
    if (!pos) return fail('unknown', 'Konum alınamadı. Açık alanda yeniden deneyin ya da şehrinizi listeden seçin.', e);
  }
  let geo: Location.LocationGeocodedAddress[];
  try {
    geo = await withTimeout(
      Location.reverseGeocodeAsync({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      LOCATE_TIMEOUT_MS,
      () => new Error('timeout'),
    );
  } catch (e) {
    return fail('network', 'Konumun adresi bulunamadı. İnternet bağlantınızı kontrol edin.', e);
  }
  if (!geo[0]) return fail('validation', 'Konumun adresi bulunamadı.');
  return matchPlace(geo[0], { countries: fetchCountries, states: fetchStates, cities: fetchCities });
}

/** "KADIKÖY" → "Kadıköy" */
export function title(s: string): string {
  return s
    .toLocaleLowerCase('tr')
    .split(/(\s|-)/)
    .map((w) => (w.trim() ? w.charAt(0).toLocaleUpperCase('tr') + w.slice(1) : w))
    .join('');
}

export type LocationPermission = 'granted' | 'denied' | 'undetermined' | 'unsupported';
export type LocationPermissionState = { status: LocationPermission; canAskAgain: boolean };

/**
 * İzin durumu. Android'de ilk retten sonra izin "reddedildi" olur ama yeniden sorulabilir;
 * "sorulmadı" diye gösterilmez. Yeniden sorulamıyorsa yalnızca sistem ayarları açar.
 */
export async function locationPermissionState(): Promise<LocationPermissionState> {
  if (Platform.OS === 'web') return { status: 'unsupported', canAskAgain: false };
  const p = await Location.getForegroundPermissionsAsync();
  return { status: p.granted ? 'granted' : p.status === 'undetermined' ? 'undetermined' : 'denied', canAskAgain: p.canAskAgain };
}

export async function locationPermissionStatus(): Promise<LocationPermission> {
  return (await locationPermissionState()).status;
}

/** Konum iznini ister (yalnızca "uygulama kullanılırken"; arka plan konumu hiç istenmez). */
export async function requestLocationPermission(): Promise<LocationPermissionState> {
  if (Platform.OS === 'web') return { status: 'unsupported', canAskAgain: false };
  const p = await Location.requestForegroundPermissionsAsync();
  return { status: p.granted ? 'granted' : p.status === 'undetermined' ? 'undetermined' : 'denied', canAskAgain: p.canAskAgain };
}
