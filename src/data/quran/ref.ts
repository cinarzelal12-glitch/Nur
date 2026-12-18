/**
 * Ayet referansları ("94:5-6"). Uygulama ve sunucu aynı denetimi kullanır:
 * sure 1–114, ayet o surenin Hafs ayet sayısı içinde, aralık en çok 4 ayet.
 */
import surahData from './surahs.json';

export type SurahInfo = { n: number; name: string; meaning: string; nameAr: string; ayahs: number };
export const SURAHS: SurahInfo[] = surahData.surahs;

export type AyahRef = { surah: number; from: number; to: number };

export function parseRef(ref: string): AyahRef | null {
  const m = /^(\d{1,3}):(\d{1,3})(?:-(\d{1,3}))?$/.exec(ref);
  if (!m) return null;
  const surah = Number(m[1]);
  const from = Number(m[2]);
  const to = Number(m[3] ?? m[2]);
  const info = SURAHS[surah - 1];
  if (!info || from < 1 || to < from || to > info.ayahs || to - from > 3) return null;
  return { surah, from, to };
}

export const formatRef = (r: AyahRef) => (r.from === r.to ? `${r.surah}:${r.from}` : `${r.surah}:${r.from}-${r.to}`);

export function verseNumbers(r: AyahRef): number[] {
  return Array.from({ length: r.to - r.from + 1 }, (_, i) => r.from + i);
}

/** "Rad Suresi, 28. ayet" / "İnşirah Suresi, 5–6. ayetler" */
export function refLabel(r: AyahRef): string {
  const name = SURAHS[r.surah - 1].name;
  return r.from === r.to ? `${name} Suresi, ${r.from}. ayet` : `${name} Suresi, ${r.from}–${r.to}. ayetler`;
}

/** Kısa referans: "Rad 13/28" — Türkiye'de yaygın gösterim. */
export function refShort(r: AyahRef): string {
  const name = SURAHS[r.surah - 1].name;
  return `${name} ${r.surah}/${r.from === r.to ? r.from : `${r.from}-${r.to}`}`;
}
