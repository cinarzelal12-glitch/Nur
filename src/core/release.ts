import Constants from 'expo-constants';

/** Yayın bilgileri (app.json › extra.release). Mağaza derlemesinde boş olamaz (app.config.ts denetler). */
export type ReleaseInfo = { developerName: string; supportEmail: string; privacyPolicyUrl: string; supportUrl: string };

export function releaseInfo(): ReleaseInfo {
  const r = (Constants.expoConfig?.extra?.release ?? {}) as Partial<ReleaseInfo>;
  return {
    developerName: r.developerName ?? '',
    supportEmail: r.supportEmail ?? '',
    privacyPolicyUrl: r.privacyPolicyUrl ?? '',
    supportUrl: r.supportUrl ?? '',
  };
}
