/**
 * Senaryo: API yanıt vermiyor / internet kesik.
 * Hiçbir istek sonsuza dek beklememeli; her durumda açık bir hata dönmeli.
 */
import { fetchJson, withTimeout } from '@/core/http';

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
  jest.useRealTimers();
});

/** İptal sinyaline uyan, hiç yanıt vermeyen sunucu. */
const hangingFetch = (_u: unknown, init?: { signal?: AbortSignal }) =>
  new Promise<Response>((_, reject) => init?.signal?.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))));

it('sunucu hiç yanıt vermezse 15 sn sonra "zamanında yanıt vermedi" hatası', async () => {
  jest.useFakeTimers();
  globalThis.fetch = jest.fn(hangingFetch) as never;
  const p = fetchJson('https://api.test/x');
  jest.advanceTimersByTime(15_001);
  const r = await p;
  expect(r).toMatchObject({ ok: false, error: { kind: 'network' } });
  expect(!r.ok && r.error.message).toMatch(/zamanında yanıt vermedi/);
});

it('başlıklar gelip gövde takılırsa da istek kesilir', async () => {
  jest.useFakeTimers();
  globalThis.fetch = jest.fn(async (_u: unknown, init?: { signal?: AbortSignal }) => ({
    ok: true,
    status: 200,
    json: () => hangingFetch(null, init),
  })) as never;
  const p = fetchJson('https://api.test/x');
  await Promise.resolve();
  jest.advanceTimersByTime(15_001);
  const r = await p;
  expect(r).toMatchObject({ ok: false, error: { kind: 'network' } });
});

it('internet yok: "Sunucuya ulaşılamadı"', async () => {
  globalThis.fetch = jest.fn(async () => {
    throw new TypeError('Network request failed');
  }) as never;
  const r = await fetchJson('https://api.test/x');
  expect(!r.ok && r.error.message).toMatch(/Sunucuya ulaşılamadı/);
});

it('sunucu 500 dönerse durum kodu iletilir, gövde okunmaz', async () => {
  globalThis.fetch = jest.fn(async () => ({ ok: false, status: 500, json: () => Promise.reject(new Error('x')) })) as never;
  expect(await fetchJson('https://api.test/x')).toEqual({ ok: true, value: { ok: false, status: 500, body: null } });
});

it('konum gibi takılabilen işlemler süre sınırıyla biter', async () => {
  jest.useFakeTimers();
  const p = withTimeout(new Promise(() => {}), 1000, () => new Error('süre doldu'));
  jest.advanceTimersByTime(1001);
  await expect(p).rejects.toThrow('süre doldu');
});
