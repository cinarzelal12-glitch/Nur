/**
 * @jest-environment node
 */
import appJson from '../app.json';
import makeConfig from '../app.config';

const base = () => ({ config: JSON.parse(JSON.stringify(appJson.expo)) }) as never;
const env = process.env;
afterEach(() => {
  process.env = { ...env };
});

describe('yayın yapılandırması', () => {
  it('sürüm ve kimlikler', () => {
    expect(appJson.expo.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(appJson.expo.ios.bundleIdentifier).toMatch(/^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*)+$/);
    expect(appJson.expo.android.package).toBe(appJson.expo.ios.bundleIdentifier);
    expect(appJson.expo.ios.config.usesNonExemptEncryption).toBe(false);
  });

  it('izinler: yalnızca yaklaşık konum; arka plan konumu ve USE_EXACT_ALARM engelli', () => {
    const { permissions, blockedPermissions } = appJson.expo.android;
    expect(permissions).toContain('android.permission.ACCESS_COARSE_LOCATION');
    expect(permissions).not.toContain('android.permission.ACCESS_FINE_LOCATION');
    for (const p of ['ACCESS_FINE_LOCATION', 'ACCESS_BACKGROUND_LOCATION', 'USE_EXACT_ALARM']) {
      expect(blockedPermissions).toContain(`android.permission.${p}`);
    }
  });

  it('mağaza derlemesi eksik bilgiyle başlamaz', () => {
    process.env.EAS_BUILD_PROFILE = 'production';
    delete process.env.EXPO_PUBLIC_NUR_API_URL;
    expect(() => makeConfig(base())).toThrow(/EXPO_PUBLIC_NUR_API_URL[\s\S]*supportEmail[\s\S]*privacyPolicyUrl/);
  });

  it('bilgiler tamamsa mağaza derlemesi başlar; önizleme derlemesi denetlenmez', () => {
    process.env.EAS_BUILD_PROFILE = 'production';
    process.env.EXPO_PUBLIC_NUR_API_URL = 'https://api.ornek.app';
    const c = base() as unknown as { config: { extra: { release: Record<string, string> } } };
    c.config.extra.release = { developerName: 'Ad Soyad', supportEmail: 'destek@ornek.app', privacyPolicyUrl: 'https://ornek.app/gizlilik', supportUrl: '' };
    expect(() => makeConfig(c as never)).not.toThrow();
    process.env.EAS_BUILD_PROFILE = 'preview';
    delete process.env.EXPO_PUBLIC_NUR_API_URL;
    expect(() => makeConfig(base())).not.toThrow();
  });
});
