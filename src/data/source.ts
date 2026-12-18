/**
 * Geliştirme önizlemesi: Ayarlar'daki "Veri durumu" seçimi namaz vakitlerini
 * yükleniyor / boş / hata durumuna zorlayabilir. Üretimde her zaman `normal`.
 * (Örnek ayet verisi kaldırıldı: günün ayeti artık doğrulanmış kaynaktan gelir.)
 */
export type DataStateOverride = 'normal' | 'loading' | 'empty' | 'error';
let override: DataStateOverride = 'normal';
export function setDataStateOverride(v: DataStateOverride) {
  override = __DEV__ ? v : 'normal';
}
export const getDataStateOverride = () => override;
