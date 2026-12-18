import { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { dayKey } from '@/core/date';
import { reportError, type AppError } from '@/core/errors';
import { createSerialWriter, readJson, removeKey, storageKeys } from '@/core/storage';

import {
  activeZikir,
  canUndo,
  countOf,
  initialZikirState,
  migrateV1,
  targetOf,
  todayTotal,
  zikirReducer,
  zikirStateSchema,
  zikirStateV1Schema,
  type ZikirAction,
  type ZikirDef,
  type ZikirState,
} from './zikir.logic';

type Ctx = {
  state: ZikirState;
  hydrated: boolean;
  storageError: AppError | null;
  dispatch: (a: ZikirAction) => void;
  active: ZikirDef;
  activeCount: number;
  activeTarget: number;
  todayTotal: number;
  canUndo: boolean;
};

const ZikirContext = createContext<Ctx | null>(null);

/** v2 kaydını okur; yoksa v1'i bulup göç ettirir. Bozuk kayıt sessizce silinmez. */
export async function loadZikirState(today: string): Promise<{ state: ZikirState; error: AppError | null; migrated: boolean }> {
  const v2 = await readJson(storageKeys.zikir, zikirStateSchema);
  if (!v2.ok) return { state: initialZikirState(today), error: v2.error, migrated: false };
  if (v2.value) return { state: v2.value, error: null, migrated: false };

  const v1 = await readJson(storageKeys.zikirV1, zikirStateV1Schema);
  if (!v1.ok) return { state: initialZikirState(today), error: v1.error, migrated: false };
  if (v1.value) return { state: migrateV1(v1.value), error: null, migrated: true };
  return { state: initialZikirState(today), error: null, migrated: false };
}

/**
 * Zikir deposu.
 * - Her dokunuş reducer ile işlenir: art arda gelen dokunuşlar birbirini ezmez.
 * - Her değişiklik sıralı yazıcıyla hemen diske gider (gecikme yok, sıra dışı yazma yok).
 * - Bozuk kayıt okunursa üzerine yazılmaz; hata gösterilir, veri korunur.
 */
export function ZikirProvider({ children }: { children: ReactNode }) {
  const [state, rawDispatch] = useReducer(zikirReducer, undefined, () => initialZikirState(dayKey()));
  const hydratedRef = useRef(false);
  /**
   * Kayıt okunmadan gelen dokunuşlar kaybolmasın: okuma bitene kadar sıraya alınır,
   * okunan kaydın ÜZERİNE uygulanır (yoksa 'hydrate' onları silerdi).
   */
  const queue = useRef<ZikirAction[]>([]);
  const dispatch = useMemo(
    () => (a: ZikirAction) => {
      if (!hydratedRef.current && a.type !== 'hydrate' && a.type !== 'rollover') queue.current.push(a);
      else rawDispatch(a);
    },
    [],
  );
  const [hydrated, setHydrated] = useState(false);
  const [storageError, setStorageError] = useState<AppError | null>(null);
  const blockWrites = useRef(false);
  const writer = useRef(
    createSerialWriter<ZikirState>(storageKeys.zikir, (res) => {
      if (!res.ok) {
        reportError(res.error);
        setStorageError(res.error);
      } else setStorageError(null);
    }),
  ).current;

  useEffect(() => {
    let alive = true;
    loadZikirState(dayKey()).then(async ({ state: loaded, error, migrated }) => {
      if (!alive) return;
      if (error) {
        reportError(error);
        setStorageError(error);
        // Okunamayan kaydın üzerine yazmak kullanıcının verisini yok eder: yazma kapalı.
        blockWrites.current = error.kind === 'validation';
      }
      rawDispatch({ type: 'hydrate', state: loaded });
      rawDispatch({ type: 'rollover', today: dayKey() });
      hydratedRef.current = true;
      for (const a of queue.current.splice(0)) rawDispatch(a);
      setHydrated(true);
      if (migrated) {
        writer.write(loaded);
        await writer.flush();
        const rm = await removeKey(storageKeys.zikirV1);
        if (!rm.ok) reportError(rm.error);
      }
    });
    return () => {
      alive = false;
    };
  }, [writer]);

  useEffect(() => {
    if (hydrated && !blockWrites.current) writer.write(state);
  }, [state, hydrated, writer]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') rawDispatch({ type: 'rollover', today: dayKey() });
    });
    // Gece yarısı uygulama açıkken de gün dönsün.
    const timer = setInterval(() => rawDispatch({ type: 'rollover', today: dayKey() }), 60_000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, []);

  const value = useMemo<Ctx>(() => {
    const active = activeZikir(state);
    return {
      state,
      hydrated,
      storageError,
      dispatch,
      active,
      activeCount: countOf(state, active.id),
      activeTarget: targetOf(state, active.id),
      todayTotal: todayTotal(state),
      canUndo: canUndo(state),
    };
  }, [state, hydrated, storageError, dispatch]);

  return <ZikirContext.Provider value={value}>{children}</ZikirContext.Provider>;
}

export function useZikir(): Ctx {
  const ctx = useContext(ZikirContext);
  if (!ctx) throw new Error('useZikir, ZikirProvider içinde kullanılmalıdır.');
  return ctx;
}

/** Testler için: uygulama kapatılıp açılmış gibi yeni sağlayıcı aynı depodan okur. */
export const __testing = { loadZikirState };
