import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState } from 'react-native';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { z } from 'zod';

import { dayKey } from '@/core/date';
import { fail, ok, reportError, type AppError, type Result } from '@/core/errors';
import { fetchJson } from '@/core/http';
import { readJson, writeJson } from '@/core/storage';
import { parseRef } from '@/data/quran/ref';
import { API_URL } from '@/features/prayer-times/api';

import { ayahRecordSchema, bundledRecord, dailyRef, hasMeal, recordsFromResponse, type AyahRecord } from './ayah.model';

const KEYS = {
  cache: 'nur:v1:ayah-cache',
  pins: 'nur:v1:ayah-pins',
  favorites: 'nur:v1:ayah-favorites',
} as const;

const cacheSchema = z.record(z.string(), ayahRecordSchema);
const pinsSchema = z.record(z.string(), z.string());
const favoriteSchema = z.object({ ref: z.string(), savedAt: z.string(), record: ayahRecordSchema });
const favoritesSchema = z.array(favoriteSchema);
export type Favorite = z.infer<typeof favoriteSchema>;

const PREFETCH_DAYS = 14;
const REFRESH_AFTER_MS = 7 * 86400_000;
const KEEP_PINS = 90;

export type Mode = 'server' | 'offline-build';

export type DayAyah = {
  date: string;
  ref: string;
  record: AyahRecord | null;
  /** complete: Arapça + meal · arabic-only: meal bu cihazda yok · missing: hiçbir metin yok */
  status: 'complete' | 'arabic-only' | 'missing';
};

type Ctx = {
  /** Cihazın bugünü; gece yarısı ve öne gelişte güncellenir. */
  today: string;
  hydrated: boolean;
  mode: Mode;
  loading: boolean;
  error: AppError | null;
  forDate: (date: string) => DayAyah;
  favorites: Favorite[];
  isFavorite: (ref: string) => boolean;
  toggleFavorite: (record: AyahRecord) => void;
  refresh: () => void;
  /** Tek referansı (ör. geçmiş bir gün) sunucudan ister; kayıtlıysa bir şey yapmaz. */
  ensure: (ref: string) => void;
};

const AyahContext = createContext<Ctx | null>(null);

async function fetchAyahs(refs: string[]): Promise<Result<AyahRecord[]>> {
  const r = await fetchJson(`${API_URL}/v1/ayahs?refs=${encodeURIComponent(refs.join(','))}`);
  if (!r.ok) return fail('network', `${r.error.message} Kayıtlı ayetler gösteriliyor.`, r.error);
  if (!r.value.ok) return fail('network', `Ayet sunucusu hata döndürdü (${r.value.status}). Kayıtlı ayetler gösteriliyor.`);
  const { records, rejected } = recordsFromResponse(r.value.body, refs);
  if (rejected.length) reportError({ kind: 'validation', message: `Doğrulanamayan ayet yanıtı: ${rejected.join(', ')}` });
  if (!records.length) return fail('validation', 'Sunucudan gelen ayet verisi doğrulanamadı.');
  return ok(records);
}

const systemNow = () => new Date();

export function AyahProvider({ children, now = systemNow }: { children: ReactNode; now?: () => Date }) {
  const [hydrated, setHydrated] = useState(false);
  const [cache, setCache] = useState<Record<string, AyahRecord>>({});
  const [pins, setPins] = useState<Record<string, string>>({});
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<AppError | null>(null);
  const latest = useRef({ cache, pins, favorites });
  latest.current = { cache, pins, favorites };
  const mode: Mode = API_URL ? 'server' : 'offline-build';

  const save = useCallback((key: string, value: unknown) => {
    writeJson(key, value).then((r) => {
      if (!r.ok) reportError(r.error);
    });
  }, []);

  // Açılış: kayıtları oku. Bozuk kayıt sessizce silinmez; hata bildirilir, o bölüm boş başlar.
  useEffect(() => {
    (async () => {
      const [c, p, f] = await Promise.all([readJson(KEYS.cache, cacheSchema), readJson(KEYS.pins, pinsSchema), readJson(KEYS.favorites, favoritesSchema)]);
      for (const r of [c, p, f]) if (!r.ok) reportError(r.error);
      if (c.ok && c.value) setCache(c.value);
      if (p.ok && p.value) setPins(p.value);
      if (f.ok && f.value) setFavorites(f.value);
      else if (f.ok && !f.value) {
        // v0.5 öncesi: favoriler ayarlarda yalnızca referans olarak tutuluyordu.
        try {
          const raw = await AsyncStorage.getItem('nur:v1:settings');
          const old: unknown = raw ? JSON.parse(raw)?.favorites : null;
          if (Array.isArray(old)) {
            const migrated = old
              .filter((x): x is string => typeof x === 'string')
              .map((ref) => bundledRecord(ref))
              .filter((r): r is AyahRecord => r !== null)
              .map((record) => ({ ref: record.ref, savedAt: new Date().toISOString(), record }));
            if (migrated.length) {
              setFavorites(migrated);
              save(KEYS.favorites, migrated);
            }
          }
        } catch (e) {
          reportError({ kind: 'storage', message: 'Eski favoriler okunamadı', cause: e });
        }
      }
      setHydrated(true);
    })();
  }, [save]);

  const refFor = useCallback((date: string) => latest.current.pins[date] ?? dailyRef(date), []);

  const forDate = useCallback(
    (date: string): DayAyah => {
      const ref = pins[date] ?? dailyRef(date);
      const fav = favorites.find((f) => f.ref === ref)?.record;
      const candidates = [cache[ref], fav, bundledRecord(ref)].filter((r): r is AyahRecord => !!r);
      const record = candidates.find(hasMeal) ?? candidates[0] ?? null;
      return { date, ref, record, status: !record ? 'missing' : hasMeal(record) ? 'complete' : 'arabic-only' };
    },
    [cache, pins, favorites],
  );

  // Bugünü sabitle: liste sonradan değişse de bugünün ayeti gün boyunca aynı kalır.
  const [today, setToday] = useState(() => dayKey(now()));
  // Gece yarısı uygulama açıkken de "bugün" değişsin; öne gelişte tarih/saat değişmiş olabilir.
  useEffect(() => {
    const check = () => setToday(dayKey(now()));
    const t = setInterval(check, 60_000);
    const sub = AppState.addEventListener('change', (st) => st === 'active' && check());
    return () => {
      clearInterval(t);
      sub.remove();
    };
  }, [now]);
  useEffect(() => {
    if (!hydrated || pins[today]) return;
    const next = Object.fromEntries(
      Object.entries({ ...pins, [today]: dailyRef(today) })
        .sort(([a], [b]) => b.localeCompare(a))
        .slice(0, KEEP_PINS),
    );
    setPins(next);
    save(KEYS.pins, next);
  }, [hydrated, pins, today, save]);

  const inFlight = useRef(new Set<string>());

  const load = useCallback(async (wanted: Set<string>) => {
    if (!API_URL) return;
    const { cache: c } = latest.current;
    const due = [...wanted].filter((ref) => {
      const hit = c[ref];
      return !inFlight.current.has(ref) && (!hit || !hit.fetchedAt || Date.now() - Date.parse(hit.fetchedAt) > REFRESH_AFTER_MS);
    });
    if (!due.length) return;
    due.forEach((r) => inFlight.current.add(r));
    setLoading(true);
    const res = await fetchAyahs(due);
    due.forEach((r) => inFlight.current.delete(r));
    setLoading(false);
    if (!res.ok) {
      reportError(res.error);
      setError(res.error);
      return;
    }
    setError(null);
    // Eşzamanlı yanıtlar birbirini ezmesin: güncel önbellek ref üzerinden birleştirilir.
    const merged = { ...latest.current.cache };
    for (const r of res.value) merged[r.ref] = r;
    const trimmed = Object.fromEntries(
      Object.entries(merged)
        .sort(([, a], [, b]) => (b.fetchedAt ?? '').localeCompare(a.fetchedAt ?? ''))
        .slice(0, 30),
    );
    latest.current = { ...latest.current, cache: trimmed };
    setCache(trimmed);
    save(KEYS.cache, trimmed);
    // Mealsiz kaydedilmiş favorileri tamamla.
    const favs = latest.current.favorites;
    if (favs.some((f) => !hasMeal(f.record) && trimmed[f.ref])) {
      const upgraded = favs.map((f) => (!hasMeal(f.record) && trimmed[f.ref] ? { ...f, record: trimmed[f.ref] } : f));
      latest.current = { ...latest.current, favorites: upgraded };
      setFavorites(upgraded);
      save(KEYS.favorites, upgraded);
    }
  }, [save]);

  const refresh = useCallback(() => {
    const base = now();
    const wanted = new Set<string>();
    for (let i = 0; i < PREFETCH_DAYS; i++) {
      wanted.add(refFor(dayKey(new Date(base.getFullYear(), base.getMonth(), base.getDate() + i))));
    }
    return load(wanted);
  }, [now, refFor, load]);

  const ensure = useCallback((ref: string) => void load(new Set([ref])), [load]);

  useEffect(() => {
    if (hydrated) refresh();
  }, [hydrated, today, refresh]);

  // İnternet geri gelmiş olabilir: öne gelişte eksik/eskimiş ayetleri yeniden iste.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active' && latest.current) void refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  const toggleFavorite = useCallback(
    (record: AyahRecord) => {
      const favs = latest.current.favorites;
      const next = favs.some((f) => f.ref === record.ref)
        ? favs.filter((f) => f.ref !== record.ref)
        : [{ ref: record.ref, savedAt: new Date().toISOString(), record }, ...favs];
      latest.current = { ...latest.current, favorites: next };
      setFavorites(next);
      save(KEYS.favorites, next);
    },
    [save],
  );

  const isFavorite = useCallback((ref: string) => favorites.some((f) => f.ref === ref), [favorites]);

  const value = useMemo(
    () => ({ today, hydrated, mode, loading, error, forDate, favorites, isFavorite, toggleFavorite, refresh, ensure }),
    [today, hydrated, mode, loading, error, forDate, favorites, isFavorite, toggleFavorite, refresh, ensure],
  );
  return <AyahContext.Provider value={value}>{children}</AyahContext.Provider>;
}

export function useAyah(): Ctx {
  const ctx = useContext(AyahContext);
  if (!ctx) throw new Error('useAyah, AyahProvider içinde kullanılmalıdır.');
  return ctx;
}

export const isValidRef = (ref: string) => parseRef(ref) !== null;
