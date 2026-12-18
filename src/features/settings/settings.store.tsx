import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { z } from 'zod';

import { reportError, type AppError } from '@/core/errors';
import { readJson, storageKeys, writeJson } from '@/core/storage';
import { setDataStateOverride, type DataStateOverride } from '@/data/source';
import { placeSchema } from '@/features/prayer-times/model';

/**
 * Her alan kendi varsayılanına düşebilir (`catch`): eski sürüm kaydı (ör. v0.2'deki
 * `cityId`) okununca diğer tercihler kaybolmaz; yalnızca tanınmayan alan atılır.
 * Konum v0.3'te Diyanet şehir kimliğine geçti; eski örnek şehir taşınmaz, kullanıcı yeniden seçer.
 */
const settingsSchema = z.object({
  theme: z.enum(['system', 'light', 'dark']).catch('system'),
  place: placeSchema.nullable().catch(null),
  /** Eski (v0.5 öncesi) favori referansları: yalnızca göç için okunur; favoriler artık nur:v1:ayah-favorites. */
  favorites: z.array(z.string()).catch([]),
  dataState: z.enum(['normal', 'loading', 'empty', 'error']).catch('normal'),
});

export type Settings = z.infer<typeof settingsSchema>;

export const defaultSettings: Settings = {
  theme: 'system',
  place: null,
  favorites: [],
  dataState: 'normal',
};

type Ctx = {
  settings: Settings;
  hydrated: boolean;
  /** Okuma ya da yazma hatası; ayarlar ekranında gösterilir. */
  storageError: AppError | null;
  update: (patch: Partial<Settings>) => void;
};

const SettingsContext = createContext<Ctx | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [hydrated, setHydrated] = useState(false);
  const [storageError, setStorageError] = useState<AppError | null>(null);
  const latest = useRef(settings);

  useEffect(() => {
    readJson(storageKeys.settings, settingsSchema).then((res) => {
      if (!res.ok) {
        reportError(res.error);
        setStorageError(res.error);
      } else if (res.value) {
        latest.current = res.value;
        // Ekranlar ilk isteklerini atmadan önce uygulanmalı (çocuk efektleri önce çalışır).
        setDataStateOverride(res.value.dataState);
        setSettings(res.value);
      }
      setHydrated(true);
    });
  }, []);

  const persist = useCallback((next: Settings) => {
    latest.current = next;
    setDataStateOverride(next.dataState);
    setSettings(next);
    writeJson(storageKeys.settings, next).then((res) => {
      if (!res.ok) {
        reportError(res.error);
        setStorageError(res.error);
      } else {
        setStorageError(null);
      }
    });
  }, []);

  const update = useCallback((patch: Partial<Settings>) => persist({ ...latest.current, ...patch }), [persist]);

  const value = useMemo(
    () => ({ settings, hydrated, storageError, update }),
    [settings, hydrated, storageError, update],
  );
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): Ctx {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings, SettingsProvider içinde kullanılmalıdır.');
  return ctx;
}

export type { DataStateOverride };
