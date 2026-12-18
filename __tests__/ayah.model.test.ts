import arabicPool from '@/data/quran/arabic-pool.json';
import { POOL, bundledRecord, dailyRef, hasMeal, recordsFromResponse, shareMessage } from '@/features/daily-ayah/ayah.model';

const response = (over: Record<string, unknown> = {}) => ({
  source: { name: 'QuranEnc.com' },
  translation: { key: 'turkish_rwwad', title: 'Türkçe Tercüme - Rowwad', version: '1.0.4', lastUpdate: '2025-09-28T14:50:52.000Z' },
  fetchedAt: '2026-12-12T07:00:00.000Z',
  items: [
    { ref: '94:5-6', surah: 94, from: 5, to: 6, verses: [
      { n: 5, arabic: 'A5', translation: 'T5', footnotes: null },
      { n: 6, arabic: 'A6', translation: 'T6', footnotes: 'dipnot' },
    ] },
  ],
  ...over,
});

describe('günlük seçim', () => {
  it('aynı gün aynı ayet; ertesi gün listedeki sıradaki', () => {
    const a = dailyRef('2026-12-12');
    expect(dailyRef('2026-12-12')).toBe(a);
    expect(POOL.indexOf(dailyRef('2026-12-13'))).toBe((POOL.indexOf(a) + 1) % POOL.length);
    expect(dailyRef('2026-01-01')).toBe(POOL[0]);
    expect(POOL).toContain(dailyRef('2020-02-29'));
  });
});

describe('kayıtlar', () => {
  it('uygulamayla gelen Arapça metin: meal yok', () => {
    const r = bundledRecord('94:5-6')!;
    expect(r.verses.map((v) => v.n)).toEqual([5, 6]);
    // Metin elle yazılmaz: kaynaktan üretilen dosyayla birebir aynı olmalı.
    expect(r.verses[0].arabic).toBe((arabicPool.verses as Record<string, string>)['94:5']);
    expect(hasMeal(r)).toBe(false);
    expect(bundledRecord('2:255')).toBeNull(); // listede olmayan ayet üretilmez
  });

  it('sunucu yanıtı: eşleşen kabul, eşleşmeyen ret', () => {
    const ok = recordsFromResponse(response(), ['94:5-6']);
    expect(ok.rejected).toEqual([]);
    expect(hasMeal(ok.records[0])).toBe(true);
    const wrongVerse = response({ items: [{ ref: '94:5-6', surah: 94, from: 5, to: 6, verses: [{ n: 5, arabic: 'A', translation: 'T', footnotes: null }] }] });
    expect(recordsFromResponse(wrongVerse, ['94:5-6']).rejected).toEqual(['94:5-6']);
    const wrongSurah = response({ items: [{ ref: '94:5-6', surah: 93, from: 5, to: 6, verses: [] }] });
    expect(recordsFromResponse(wrongSurah, ['94:5-6']).records).toEqual([]);
    expect(recordsFromResponse({ nope: 1 }, ['94:5-6']).rejected).toEqual(['94:5-6']);
    expect(recordsFromResponse(response({ translation: { key: 'x' } }), ['94:5-6']).records).toEqual([]);
  });

  it('paylaşım metni ayet, meal, referans ve kaynakları içerir', () => {
    const r = recordsFromResponse(response(), ['94:5-6']).records[0];
    const msg = shareMessage(r);
    expect(msg).toContain('A5 ﴿5﴾ A6 ﴿6﴾');
    expect(msg).toContain('(5) T5 (6) T6');
    expect(msg).toContain('— İnşirah Suresi, 5–6. ayetler (94:5-6)');
    expect(msg).toContain('Arapça metin: QuranEnc.com — Medine Mushafı (Hafs) Uthmani metni');
    expect(msg).toContain('Meal: Türkçe Tercüme - Rowwad, sürüm 1.0.4 · QuranEnc.com');
    const bare = shareMessage(bundledRecord('13:28')!);
    expect(bare).toContain('(Türkçe meal bu cihazda kayıtlı değil.)');
    expect(bare).toContain('Rad Suresi, 28. ayet (13:28)');
    expect(bare).not.toContain('Meal:');
  });
});
