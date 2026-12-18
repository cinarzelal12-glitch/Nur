/**
 * ÖRNEK VERİ — yalnızca geliştirme sürümünde, ara sunucu adresi tanımlı değilken kullanılır.
 * Diyanet verisi DEĞİLDİR; ekranda her yerde "ÖRNEK" etiketiyle gösterilir.
 * Kimlikler bilerek "ornek-" önekiyle başlar: gerçek Diyanet kimlikleriyle karışmasın.
 */
import { cityDayKey, type PrayerDay } from './model';

export const samplePlaces = {
  countries: [{ id: 'ornek-tr', name: 'TÜRKİYE (örnek)' }],
  states: [
    { id: 'ornek-istanbul', name: 'İSTANBUL' },
    { id: 'ornek-ankara', name: 'ANKARA' },
  ],
  cities: {
    'ornek-istanbul': [
      { id: 'ornek-istanbul-merkez', name: 'İSTANBUL' },
      { id: 'ornek-kadikoy', name: 'KADIKÖY' },
    ],
    'ornek-ankara': [{ id: 'ornek-ankara-merkez', name: 'ANKARA' }],
  } as Record<string, { id: string; name: string }[]>,
};

const SAMPLE_TIMES = { imsak: '06:28', gunes: '08:00', ogle: '12:59', ikindi: '15:20', aksam: '17:41', yatsi: '19:07' };

/** İstanbul örnekleri için 30 günlük sabit saatler; diğer şehirler için veri yok (boş durum). */
export function sampleMonth(cityId: number | string, nowMs: number): PrayerDay[] | null {
  if (!String(cityId).startsWith('ornek-istanbul') && cityId !== 'ornek-kadikoy') return null;
  const start = Date.parse(`${cityDayKey(nowMs, 3)}T00:00:00Z`);
  return Array.from({ length: 30 }, (_, i) => ({
    date: new Date(start + i * 86400_000).toISOString().slice(0, 10),
    gmtOffset: 3,
    hijri: null,
    times: SAMPLE_TIMES,
  }));
}
