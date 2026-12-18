import { useCallback, useEffect, useRef, useState } from 'react';

import { reportError, type AppError, type Result } from './errors';

export type Resource<T> =
  | { status: 'loading' }
  | { status: 'empty'; reload: () => void }
  | { status: 'error'; error: AppError; reload: () => void }
  | { status: 'success'; data: T; reload: () => void };

/**
 * Bir Result yükleyicisini ekran durumuna çevirir: yükleniyor / boş / hata / başarılı.
 * `null` değer boş veri sayılır. Bağımlılık değişince ya da `reload` ile yeniden yükler;
 * eski bir isteğin geç gelen yanıtı yenisinin üstüne yazılmaz.
 */
export function useResource<T>(load: () => Promise<Result<T | null>>, deps: readonly unknown[]): Resource<T> {
  const [state, setState] = useState<Resource<T>>({ status: 'loading' });
  const [nonce, setNonce] = useState(0);
  const reqId = useRef(0);
  const reload = useCallback(() => setNonce((n) => n + 1), []);

  useEffect(() => {
    const id = ++reqId.current;
    setState({ status: 'loading' });
    load().then(
      (res) => {
        if (id !== reqId.current) return;
        if (!res.ok) {
          reportError(res.error);
          setState({ status: 'error', error: res.error, reload });
        } else if (res.value === null || (Array.isArray(res.value) && res.value.length === 0)) {
          setState({ status: 'empty', reload });
        } else {
          setState({ status: 'success', data: res.value, reload });
        }
      },
      (e: unknown) => {
        if (id !== reqId.current) return;
        const error: AppError = { kind: 'unknown', message: 'Beklenmeyen bir hata oluştu.', cause: e };
        reportError(error);
        setState({ status: 'error', error, reload });
      },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce]);

  return state;
}
