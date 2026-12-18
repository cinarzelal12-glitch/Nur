import { render, screen } from '@testing-library/react-native';

import { AppText, trUpper } from '@/design/components/Primitives';
import { crescentPath, eightPointStarPoints, toArabicIndicDigits } from '@/design/ornaments/geometry';
import { ThemeProvider } from '@/design/theme';
import { colors } from '@/design/tokens';

describe('geometri', () => {
  it('sekiz köşeli yıldız 16 köşeden oluşur ve tepeden başlar', () => {
    const pts = eightPointStarPoints(50, 50, 40).split(' ');
    expect(pts).toHaveLength(16);
    expect(pts[0]).toBe('50,10');
  });

  it('hilal yolu kapalıdır ve sayı içerir', () => {
    expect(crescentPath(12, 12, 8)).toMatch(/^M[\d.]+ [\d.]+ A.*Z$/);
  });

  it('ayet numarası Arapça-Hint rakamına çevrilir', () => {
    expect(toArabicIndicDigits(286)).toBe('٢٨٦');
    expect(() => toArabicIndicDigits(-1)).toThrow(RangeError);
  });
});

describe('Türkçe büyük harf', () => {
  it('i ve ı harflerini doğru çevirir', () => {
    expect(trUpper('Sıradaki vakit')).toBe('SIRADAKİ VAKİT');
    expect(trUpper('Zikirmatik')).toBe('ZİKİRMATİK');
  });

  it('overline metni otomatik büyütülür', async () => {
    await render(
      <ThemeProvider initialPreference="light">
        <AppText variant="overline">Günün ayeti</AppText>
      </ThemeProvider>,
    );
    expect(screen.getByText('GÜNÜN AYETİ')).toBeTruthy();
  });
});

describe('kontrast kuralları', () => {
  const lum = (hex: string) => {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const l = c.map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
    return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2];
  };
  const ratio = (a: string, b: string) => {
    const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
    return (x + 0.05) / (y + 0.05);
  };

  it.each(['light', 'dark'] as const)('%s temada metin renkleri yüzeylerde ≥ 4.5:1', (scheme) => {
    const c = colors[scheme];
    for (const text of [c.textPrimary, c.textSecondary, c.accent, c.sacred]) {
      for (const bg of [c.background, c.surface]) {
        expect(ratio(text, bg)).toBeGreaterThanOrEqual(4.5);
      }
    }
    expect(ratio(c.onHero, c.hero)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(c.onHeroMuted, c.hero)).toBeGreaterThanOrEqual(4.5);
  });
});
