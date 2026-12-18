import { fail, ok, type Result } from '@/core/errors';
import y2026 from '@/data/religious-calendar/diyanet-2026.json';
import y2027 from '@/data/religious-calendar/diyanet-2027.json';

import { validateYearFile, yearFileSchema, type YearFile } from './calendar.model';

/**
 * Yıllık güncellenebilir takvim:
 *  1. Uygulamayla gelen, doğrulanmış yıl dosyaları (internetsiz çalışır).
 *  2. Ara sunucudan gelen yeni yıllar ya da düzeltmeler (daha yüksek `revision`).
 * Uzaktan gelen her dosya şemadan VE tutarlılık denetiminden geçmeden kullanılmaz.
 */
export const BUNDLED: YearFile[] = [yearFileSchema.parse(y2026), yearFileSchema.parse(y2027)];
/** Uzaktan gelen dosyayı kabul etmeden önce: şema + mevcut ay başlarıyla tutarlılık. */
export function acceptRemote(raw: unknown, known: YearFile[]): Result<YearFile> {
  const parsed = yearFileSchema.safeParse(raw);
  if (!parsed.success) return fail('validation', 'Takvim dosyası beklenen biçimde değil.', parsed.error);
  const others = known.filter((f) => f.year !== parsed.data.year).flatMap((f) => f.monthStarts);
  const errors = validateYearFile(parsed.data, others);
  if (errors.length) return fail('validation', `Takvim dosyası tutarsız: ${errors[0]}`, errors);
  return ok(parsed.data);
}

