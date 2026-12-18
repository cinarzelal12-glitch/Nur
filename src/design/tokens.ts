/**
 * NÛR tasarım tokenları.
 *
 * Kural: Ekranlar ve bileşenler renkleri asla doğrudan yazmaz; yalnızca
 * `useTheme().colors` üzerinden anlamsal (semantic) renk kullanır.
 * Ham palet yalnızca bu dosyada ve süsleme bileşenlerinde görünür.
 */

/** Ham palet — kullanıcı tarafından belirlenen altı renk. */
export const palette = {
  zumrut: '#173B32', // Osmanlı zümrüdü
  altin: '#C5A66A', // Şampanya altını
  fildisi: '#F3EBDD', // Fildişi
  cini: '#527B91', // Çini mavisi
  bordo: '#813F42', // Koyu bordo
  kahve: '#392F29', // Koyu kahve
} as const;

/**
 * Paletten türetilmiş tonlar. Yeni renk icat edilmez; yalnızca aynı
 * renklerin açık/koyu karışımları kullanılır (altın varak geçişi, yüzey katmanları).
 */
export const tones = {
  zumrutDeep: '#0F2A23', // koyu tema zemini
  zumrutRaised: '#1E4A3F', // koyu tema kart yüzeyi
  zumrutLine: '#2C5C4F',
  altinLight: '#E2CC97', // varak parıltısı
  altinDeep: '#9C7F45', // varak gölgesi
  fildisiRaised: '#FBF6EC', // açık tema kart yüzeyi
  fildisiSunk: '#EAE0CE', // açık tema gömük yüzey
  kahveSoft: '#6B5D52', // ikincil metin (açık tema)
  fildisiSoft: '#C9BFAE', // ikincil metin (koyu tema)
} as const;

export type ColorScheme = 'light' | 'dark';

/** Anlamsal renkler. Kontrast oranları yorumlarda (WCAG, normal metin ≥ 4.5). */
export type SemanticColors = {
  background: string;
  surface: string; // kart yüzeyi
  surfaceSunk: string; // gömük alanlar, sayaç halkası zemini
  hero: string; // zümrüt ana kart zemini
  onHero: string; // hero üzerindeki metin
  onHeroMuted: string;
  onHeroLine: string; // hero üzerindeki ince çizgiler
  textPrimary: string;
  textSecondary: string;
  accent: string; // birincil etkileşim (düğme, aktif sekme)
  onAccent: string;
  gold: string; // yalnızca çizgi, bordür, süsleme — açık temada metin değil
  goldLight: string;
  goldDeep: string;
  info: string; // çini mavisi
  sacred: string; // bordo: kandil ve bayram vurgusu
  border: string;
  divider: string;
  tabBar: string;
  scrim: string; // pencere arkası karartma
};

export const colors: Record<ColorScheme, SemanticColors> = {
  light: {
    background: palette.fildisi,
    surface: tones.fildisiRaised,
    surfaceSunk: tones.fildisiSunk,
    hero: palette.zumrut,
    onHero: palette.fildisi, // 10.38:1
    onHeroMuted: tones.fildisiSoft,
    onHeroLine: 'rgba(243,235,221,0.3)',
    textPrimary: palette.kahve, // fildişi üzerinde 11.0:1
    textSecondary: tones.kahveSoft, // fildişi üzerinde 5.35:1
    accent: palette.zumrut, // fildişi üzerinde 10.38:1
    onAccent: palette.fildisi,
    gold: palette.altin, // fildişi üzerinde 1.96:1 → metinde KULLANILMAZ
    goldLight: tones.altinLight,
    goldDeep: tones.altinDeep,
    info: palette.cini, // fildişi üzerinde 3.86:1 → yalnızca ≥ 18 pt metin ve ikon
    sacred: palette.bordo, // fildişi üzerinde 6.51:1
    border: '#DCCFB8',
    divider: '#E4D9C6',
    tabBar: tones.fildisiRaised,
    scrim: 'rgba(15,42,35,0.55)',
  },
  dark: {
    background: tones.zumrutDeep,
    surface: tones.zumrutRaised,
    surfaceSunk: '#143329',
    hero: palette.zumrut,
    onHero: palette.fildisi,
    onHeroMuted: tones.fildisiSoft,
    onHeroLine: 'rgba(243,235,221,0.3)',
    textPrimary: palette.fildisi,
    textSecondary: tones.fildisiSoft, // koyu kart yüzeyinde 5.48:1
    accent: '#D4BB82', // altının açık tonu: koyu kart yüzeyinde 5.33:1
    onAccent: tones.zumrutDeep,
    gold: palette.altin,
    goldLight: tones.altinLight,
    goldDeep: tones.altinDeep,
    info: '#9FC2D3', // koyu kart yüzeyinde 5.28:1
    sacred: '#E0B0B2', // koyu kart yüzeyinde 5.23:1
    border: tones.zumrutLine,
    divider: '#24503F',
    tabBar: '#12302A',
    scrim: 'rgba(0,0,0,0.6)',
  },
};

/** 4'lük taban, 8'lik ritim. */
export const space = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const radius = {
  sm: 8,
  md: 12, // kart
  lg: 20, // ana kartlar
  pill: 999,
} as const;

/** Çizgi kalınlıkları: altın tel ince kalır, gölge yerine bordür kullanılır. */
export const stroke = {
  hairline: 1,
  frame: 1.5,
  ornament: 1.25,
} as const;

/** Dokunma hedefleri (iOS 44 pt, Android 48 dp → ortak 48). */
export const touch = { min: 48 } as const;

/** Duyarlı yerleşim kırılma noktası. */
export const breakpoints = { tablet: 600 } as const;
