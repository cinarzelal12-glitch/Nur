import { fail, ok, type Result } from './errors';

export const DEFAULT_TIMEOUT_MS = 15_000;

export type JsonResponse = { status: number; ok: boolean; body: unknown };

/**
 * Zaman aşımlı JSON isteği. Süre, yanıt gövdesi okunana kadar işler: bağlantı kurulup
 * gövde gelmezse de istek kesilir (yalnızca başlıklara kadar değil).
 * Ağ yoksa / süre dolarsa `network` hatası döner; asla sonsuza dek beklemez.
 */
export async function fetchJson(url: string, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<Result<JsonResponse>> {
  const ctrl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    ctrl.abort();
  }, timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    let body: unknown = null;
    if (res.ok) {
      try {
        body = await res.json();
      } catch (e) {
        if (timedOut) return fail('network', 'Sunucu zamanında yanıt vermedi.', e);
        return fail('validation', 'Sunucudan okunamayan bir yanıt geldi.', e);
      }
    }
    return ok({ status: res.status, ok: res.ok, body });
  } catch (e) {
    return fail(
      'network',
      timedOut ? 'Sunucu zamanında yanıt vermedi. Biraz sonra yeniden deneyin.' : 'Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edin.',
      e,
    );
  } finally {
    clearTimeout(timer);
  }
}

/** Herhangi bir sözü süre sınırıyla bekler (ör. konum servisi). */
export function withTimeout<T>(p: Promise<T>, ms: number, onTimeout: () => Error): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(onTimeout()), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e: unknown) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}
