import type { TextStyle } from 'react-native';

/**
 * Font aileleri. Dosyalar `assets/fonts` altında (SIL OFL lisanslı) ve
 * kök yerleşimde `useFonts(fontFiles)` ile yüklenir.
 */
export const fontFamily = {
  quran: 'AmiriQuran', // Kur'an metni ve Arapça başlıklar
  display: 'CormorantGaramond-Medium', // Türkçe başlıklar
  displayStrong: 'CormorantGaramond-SemiBold',
  body: 'Inter-Regular',
  bodyMedium: 'Inter-Medium',
  bodyStrong: 'Inter-SemiBold',
} as const;

export const fontFiles = {
  [fontFamily.quran]: require('../../assets/fonts/AmiriQuran_400Regular.ttf'),
  [fontFamily.display]: require('../../assets/fonts/CormorantGaramond_500Medium.ttf'),
  [fontFamily.displayStrong]: require('../../assets/fonts/CormorantGaramond_600SemiBold.ttf'),
  [fontFamily.body]: require('../../assets/fonts/Inter_400Regular.ttf'),
  [fontFamily.bodyMedium]: require('../../assets/fonts/Inter_500Medium.ttf'),
  [fontFamily.bodyStrong]: require('../../assets/fonts/Inter_600SemiBold.ttf'),
};

/**
 * Yazı ölçeği. Her stil adı bir rolü anlatır; ekranlarda boyut yazılmaz.
 * Arapça stiller için satır yüksekliği yüksek tutulur (hareke ve işaretler kesilmesin).
 */
export const type = {
  /** Başlıklarda eşit yükseklikte rakam: Cormorant'ın eski stil rakamları tarih ve sayılarda okunaksız. */
  /** Ekran başlığı: "Namaz Vakitleri" */
  screenTitle: { fontFamily: fontFamily.displayStrong, fontSize: 30, lineHeight: 36, fontVariant: ['lining-nums'] },
  /** Kart başlığı: "Günün Ayeti" */
  cardTitle: { fontFamily: fontFamily.displayStrong, fontSize: 22, lineHeight: 28, fontVariant: ['lining-nums'] },
  /** Bölüm etiketi: büyük harf, aralıklı */
  overline: {
    fontFamily: fontFamily.bodyStrong,
    fontSize: 11,
    lineHeight: 16,
    letterSpacing: 1.6,
    // textTransform kullanılmaz: Türkçe i/İ dönüşümünü bilmez. AppText trUpper uygular.
  },
  body: { fontFamily: fontFamily.body, fontSize: 16, lineHeight: 24 },
  bodyStrong: { fontFamily: fontFamily.bodyStrong, fontSize: 16, lineHeight: 24 },
  /** Meal metni: okunaklı, bir tık büyük */
  translation: { fontFamily: fontFamily.display, fontSize: 19, lineHeight: 28 },
  caption: { fontFamily: fontFamily.body, fontSize: 13, lineHeight: 18 },
  captionStrong: { fontFamily: fontFamily.bodyMedium, fontSize: 13, lineHeight: 18 },
  /** Vakit saatleri, geri sayım: sabit genişlikli rakamlar */
  time: {
    fontFamily: fontFamily.bodyMedium,
    fontSize: 17,
    lineHeight: 22,
    fontVariant: ['tabular-nums'],
  },
  countdown: {
    fontFamily: fontFamily.bodyStrong,
    fontSize: 40,
    lineHeight: 46,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.5,
  },
  /** Zikirmatik sayacı */
  counter: {
    fontFamily: fontFamily.displayStrong,
    fontSize: 88,
    lineHeight: 96,
    fontVariant: ['lining-nums', 'tabular-nums'],
  },
  /** Kur'an metni — ayet ekranında ön planda */
  quranHero: {
    fontFamily: fontFamily.quran,
    fontSize: 32,
    lineHeight: 68,
    writingDirection: 'rtl',
    textAlign: 'center',
  },
  quranBody: {
    fontFamily: fontFamily.quran,
    fontSize: 26,
    lineHeight: 54,
    writingDirection: 'rtl',
    textAlign: 'right',
  },
  /** Arapça kısa ibare (zikir adı, besmele) */
  arabicLabel: {
    fontFamily: fontFamily.quran,
    fontSize: 22,
    lineHeight: 40,
    writingDirection: 'rtl',
  },
} satisfies Record<string, TextStyle>;

export type TypeVariant = keyof typeof type;

/** Sistem yazı boyutu büyütmesi bu katı aşmaz; yerleşim kırılmaz. */
export const maxFontScale = 1.4;
