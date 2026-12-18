/**
 * app.json üzerine yayın denetimi.
 *
 * Mağaza derlemesi (EAS "production" profili) şu eksiklerle BAŞLAMAZ, açık hatayla durur:
 *  - EXPO_PUBLIC_NUR_API_URL yok → uygulama namaz vakti ve meal gösteremez.
 *  - Geliştirici adı, destek e-postası, gizlilik politikası adresi boş.
 * Böylece işlevsiz ya da gizlilik bilgisi eksik bir sürüm yanlışlıkla mağazaya gitmez.
 */
import type { ConfigContext, ExpoConfig } from 'expo/config';

type Release = { developerName: string; supportEmail: string; privacyPolicyUrl: string; supportUrl: string };

export default ({ config }: ConfigContext): ExpoConfig => {
  const profile = process.env.EAS_BUILD_PROFILE;
  const release = (config.extra?.release ?? {}) as Release;
  // Ad parçalardan kurulur: derleyici EXPO_PUBLIC_ değişkenini derleme anında sabitlemesin (testte de okunabilsin).
  const apiKey = ['EXPO', 'PUBLIC', 'NUR', 'API', 'URL'].join('_');
  const apiUrl = process.env[apiKey] ?? '';

  if (profile === 'production') {
    const missing: string[] = [];
    if (!/^https:\/\//.test(apiUrl)) missing.push('EXPO_PUBLIC_NUR_API_URL (https:// ile başlayan NÛR sunucu adresi; eas env:create ile)');
    if (!release.developerName) missing.push('app.json › extra.release.developerName');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(release.supportEmail ?? '')) missing.push('app.json › extra.release.supportEmail');
    if (!/^https:\/\//.test(release.privacyPolicyUrl ?? '')) missing.push('app.json › extra.release.privacyPolicyUrl (herkese açık https adresi)');
    if (missing.length) {
      throw new Error(`NÛR mağaza derlemesi durduruldu. Eksikler:\n- ${missing.join('\n- ')}\nAyrıntı: YAYIN-KONTROL-LISTESI.md`);
    }
  }

  return { ...config, name: config.name ?? 'NÛR', slug: config.slug ?? 'nur' } as ExpoConfig;
};
