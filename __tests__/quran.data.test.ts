/**
 * @jest-environment node
 */
import arabicPool from '@/data/quran/arabic-pool.json';
import pool from '@/data/quran/daily-pool.json';
import { SURAHS, formatRef, parseRef, refLabel, refShort, verseNumbers } from '@/data/quran/ref';

describe('Kur\'an veri dosyaları', () => {
  it('114 sure, toplam 6236 ayet (Hafs), sıralı', () => {
    expect(SURAHS).toHaveLength(114);
    expect(SURAHS.reduce((s, x) => s + x.ayahs, 0)).toBe(6236);
    SURAHS.forEach((s, i) => expect(s.n).toBe(i + 1));
    expect(SURAHS[0]).toMatchObject({ name: 'Fatiha', ayahs: 7 });
    expect(SURAHS[1].ayahs).toBe(286);
    expect(SURAHS[113]).toMatchObject({ name: 'Nas', ayahs: 6 });
  });

  it('günlük listedeki her referans geçerli, tekrar yok ve Arapça metni var', () => {
    expect(new Set(pool.refs).size).toBe(pool.refs.length);
    for (const ref of pool.refs) {
      const r = parseRef(ref);
      expect(r).not.toBeNull();
      expect(formatRef(r!)).toBe(ref);
      for (const n of verseNumbers(r!)) expect((arabicPool.verses as Record<string, string>)[`${r!.surah}:${n}`]).toBeTruthy();
    }
  });

  it('Arapça metin üretildiği hâliyle duruyor (sağlama toplamı)', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { createHash } = require('crypto') as { createHash: (a: string) => { update: (d: string, e: string) => { digest: (f: string) => string } } };
    const blob = JSON.stringify(arabicPool.verses);
    expect(createHash('sha256').update(blob, 'utf8').digest('hex')).toBe(arabicPool.sha256);
  });

  it('referans denetimi', () => {
    expect(parseRef('13:43')).not.toBeNull();
    expect(parseRef('13:44')).toBeNull();
    expect(parseRef('0:1')).toBeNull();
    expect(parseRef('115:1')).toBeNull();
    expect(parseRef('2:5-1')).toBeNull();
    expect(parseRef('2:1-5')).toBeNull(); // en çok 4 ayet
    expect(parseRef('2:1-4')).not.toBeNull();
    expect(parseRef('abc')).toBeNull();
    expect(refLabel(parseRef('94:5-6')!)).toBe('İnşirah Suresi, 5–6. ayetler');
    expect(refLabel(parseRef('13:28')!)).toBe('Rad Suresi, 28. ayet');
    expect(refShort(parseRef('13:28')!)).toBe('Rad 13/28');
  });
});
