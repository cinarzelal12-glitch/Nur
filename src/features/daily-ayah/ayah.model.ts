/**
 * Günün ayeti modeli (saf, test edilebilir).
 *
 * - Ayet metni uygulamada ÜRETİLMEZ. Arapça metin: QuranEnc.com Uthmani metni (uygulamayla gelen
 *   doğrulanmış kopya ya da sunucu). Meal: yalnızca sunucu üzerinden QuranEnc'ten, sürüm bilgisiyle.
 * - Günlük seçim yerel tarihe bağlıdır ve o gün için sabitlenir.
 */
import { z } from 'zod';

import arabicPool from '@/data/quran/arabic-pool.json';
import pool from '@/data/quran/daily-pool.json';
import { SURAHS, formatRef, parseRef, refLabel, verseNumbers, type AyahRef } from '@/data/quran/ref';

export const POOL: string[] = pool.refs;
export const ARABIC_SOURCE = {
  label: "QuranEnc.com — Medine Mushafı (Hafs) Uthmani metni",
  url: 'https://quranenc.com',
};

// ─── Şemalar (sunucu yanıtı ve kalıcı kayıt) ────────────────────────────────

export const translationMetaSchema = z.object({
  key: z.string().min(1),
  title: z.string().min(1),
  version: z.string().min(1),
  lastUpdate: z.string().nullable(),
});
export type TranslationMeta = z.infer<typeof translationMetaSchema>;

const verseSchema = z.object({
  n: z.number().int().min(1),
  arabic: z.string().min(1),
  translation: z.string().min(1).nullable(),
  footnotes: z.string().nullable(),
});
export type Verse = z.infer<typeof verseSchema>;

export const ayahRecordSchema = z.object({
  ref: z.string(),
  surah: z.number().int().min(1).max(114),
  from: z.number().int().min(1),
  to: z.number().int().min(1),
  verses: z.array(verseSchema).min(1),
  /** null: meal bu cihazda yok (yalnızca Arapça). */
  translation: translationMetaSchema.nullable(),
  arabicSource: z.enum(['bundled', 'server']),
  fetchedAt: z.string().nullable(),
});
export type AyahRecord = z.infer<typeof ayahRecordSchema>;

export const ayahsResponseSchema = z.object({
  translation: translationMetaSchema,
  fetchedAt: z.string(),
  items: z.array(
    z.object({
      ref: z.string(),
      surah: z.number(),
      from: z.number(),
      to: z.number(),
      verses: z.array(z.object({ n: z.number(), arabic: z.string().min(1), translation: z.string().min(1), footnotes: z.string().nullable() })),
    }),
  ),
});

// ─── Günlük seçim ───────────────────────────────────────────────────────────

const EPOCH = Date.UTC(2026, 0, 1) / 86400_000;

/** O günün referansı: 1 Ocak 2026'dan bu yana geçen gün sayısı, listenin uzunluğuna göre. */
export function dailyRef(dateKey: string, refs: string[] = POOL): string {
  if (!refs.length) throw new RangeError('Ayet listesi boş');
  const days = Date.parse(`${dateKey}T00:00:00Z`) / 86400_000 - EPOCH;
  return refs[((days % refs.length) + refs.length) % refs.length];
}

// ─── Kayıtlar ───────────────────────────────────────────────────────────────

const bundled = arabicPool.verses as Record<string, string>;

/** Uygulamayla gelen Arapça metinden kayıt (meal yok). Metin yoksa null. */
export function bundledRecord(ref: string): AyahRecord | null {
  const r = parseRef(ref);
  if (!r) return null;
  const verses: Verse[] = [];
  for (const n of verseNumbers(r)) {
    const arabic = bundled[`${r.surah}:${n}`];
    if (!arabic) return null;
    verses.push({ n, arabic, translation: null, footnotes: null });
  }
  return { ref: formatRef(r), ...r, verses, translation: null, arabicSource: 'bundled', fetchedAt: null };
}

/**
 * Sunucu yanıtını kayıtlara çevirir. İstenen referans, ayet numaraları ve sırası birebir
 * eşleşmeyen öge kabul edilmez (yanlış ayetin gösterilmesindense hiç gösterilmemesi).
 */
export function recordsFromResponse(raw: unknown, requested: string[]): { records: AyahRecord[]; rejected: string[] } {
  const parsed = ayahsResponseSchema.safeParse(raw);
  if (!parsed.success) return { records: [], rejected: requested };
  const out: AyahRecord[] = [];
  const rejected: string[] = [];
  for (const ref of requested) {
    const r = parseRef(ref);
    const item = parsed.data.items.find((i) => i.ref === ref);
    const nums = r ? verseNumbers(r) : [];
    if (!r || !item || item.surah !== r.surah || item.verses.length !== nums.length || item.verses.some((v, i) => v.n !== nums[i])) {
      rejected.push(ref);
      continue;
    }
    out.push({
      ref,
      ...r,
      verses: item.verses,
      translation: parsed.data.translation,
      arabicSource: 'server',
      fetchedAt: parsed.data.fetchedAt,
    });
  }
  return { records: out, rejected };
}

export const hasMeal = (r: AyahRecord) => r.translation !== null && r.verses.every((v) => v.translation);

export const refOf = (r: AyahRecord): AyahRef => ({ surah: r.surah, from: r.from, to: r.to });
export const surahOf = (r: AyahRecord) => SURAHS[r.surah - 1];

export function mealSourceLabel(t: TranslationMeta): string {
  return `${t.title}, sürüm ${t.version} · QuranEnc.com`;
}

/** Paylaşılan metin: Arapça, meal, referans ve kaynaklar. Meal yoksa bunu açıkça yazar. */
export function shareMessage(r: AyahRecord): string {
  const s = surahOf(r);
  const arabic = r.verses.map((v) => `${v.arabic} ﴿${v.n}﴾`).join(' ');
  const meal = hasMeal(r) ? r.verses.map((v) => (r.verses.length > 1 ? `(${v.n}) ${v.translation}` : v.translation)).join(' ') : null;
  return [
    arabic,
    '',
    meal ?? '(Türkçe meal bu cihazda kayıtlı değil.)',
    '',
    `— ${refLabel(refOf(r))} (${s.n}:${r.from === r.to ? r.from : `${r.from}-${r.to}`})`,
    `Arapça metin: ${ARABIC_SOURCE.label}`,
    r.translation ? `Meal: ${mealSourceLabel(r.translation)}` : null,
    '',
    'NÛR uygulamasından paylaşıldı',
  ]
    .filter((l) => l !== null)
    .join('\n');
}
