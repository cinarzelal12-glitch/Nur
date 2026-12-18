/**
 * QuranEnc.com istemcisi (Kur'an-ı Kerim Meali Ansiklopedisi).
 *
 * Neden QuranEnc: Arapça metin Medine Mushafı (Hafs) Uthmani metnidir; Türkçe mealler
 * yayıncının açıkça yazdığı koşullarla yeniden yayımlanabilir:
 *   1. İçerik değiştirilmez, eklenmez, silinmez.   2. Yayıncı ve kaynak (QuranEnc.com) açıkça belirtilir.
 *   3. Sürüm numarası belirtilir.                   6. Mealin en son sürümü kullanılır.
 *   7. Uygunsuz reklam yanında gösterilmez.
 * Bu yüzden: metin olduğu gibi aktarılır, dipnotlar korunur, sürüm her yanıtta döner ve
 * önbellek anahtarında yer alır (yeni sürüm çıkınca eski metin kullanılmaz).
 */

export class QuranEncError extends Error {
  constructor(
    public kind: 'network' | 'upstream' | 'invalid',
    message: string,
  ) {
    super(message);
  }
}

export type TranslationMeta = { key: string; title: string; version: string; lastUpdate: string | null };
export type EncVerse = { n: number; arabic: string; translation: string; footnotes: string | null };

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;
const BASE = 'https://quranenc.com/api/v1';

const str = (v: unknown) => (typeof v === 'string' ? v : null);

export class QuranEncClient {
  private fetch: Fetch;
  constructor(opts: { fetch?: Fetch } = {}) {
    this.fetch = opts.fetch ?? ((u, i) => fetch(u, i));
  }

  private async getJson(path: string): Promise<unknown> {
    let res: Response;
    try {
      res = await this.fetch(`${BASE}${path}`, { headers: { Accept: 'application/json' } });
    } catch (e) {
      throw new QuranEncError('network', `QuranEnc'e ulaşılamadı: ${String(e)}`);
    }
    if (!res.ok) throw new QuranEncError('upstream', `QuranEnc ${res.status}: ${path}`);
    try {
      return await res.json();
    } catch {
      throw new QuranEncError('invalid', `QuranEnc JSON değil: ${path}`);
    }
  }

  /** Mealin başlığı ve güncel sürümü (Türkçe listeden). */
  async translationMeta(key: string): Promise<TranslationMeta> {
    const raw = (await this.getJson('/translations/list/tr')) as { translations?: unknown[] } | unknown[];
    const list = Array.isArray(raw) ? raw : Array.isArray(raw?.translations) ? raw.translations : null;
    if (!list) throw new QuranEncError('invalid', 'Meal listesi okunamadı');
    const t = list.find((x) => (x as { key?: unknown })?.key === key) as Record<string, unknown> | undefined;
    if (!t) throw new QuranEncError('invalid', `Meal bulunamadı: ${key}`);
    const title = str(t.title);
    const version = str(t.version);
    if (!title || !version) throw new QuranEncError('invalid', `Meal bilgisi eksik: ${key}`);
    const lu = Number(t.last_update);
    return { key, title, version, lastUpdate: Number.isFinite(lu) && lu > 0 ? new Date(lu * 1000).toISOString() : null };
  }

  /** Tek ayet: Arapça metin + meal + dipnot. İstenen sure/ayet ile yanıt birebir eşleşmeli. */
  async verse(key: string, sura: number, aya: number): Promise<EncVerse> {
    const raw = (await this.getJson(`/translation/aya/${key}/${sura}/${aya}`)) as { result?: unknown };
    const r = (raw && typeof raw === 'object' && 'result' in raw ? raw.result : raw) as Record<string, unknown> | null;
    if (!r || typeof r !== 'object') throw new QuranEncError('invalid', `${sura}:${aya} yanıtı boş`);
    if (Number(r.sura) !== sura || Number(r.aya) !== aya) {
      throw new QuranEncError('invalid', `${sura}:${aya} istendi, ${String(r.sura)}:${String(r.aya)} geldi`);
    }
    const arabic = str(r.arabic_text)?.trim();
    const translation = str(r.translation)?.trim();
    if (!arabic || !translation) throw new QuranEncError('invalid', `${sura}:${aya} metni eksik`);
    const fn = str(r.footnotes)?.trim();
    return { n: aya, arabic, translation, footnotes: fn ? fn : null };
  }
}
