import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { fail, reportError, type AppError, type Result } from '@/core/errors';
import { readJson, writeJson } from '@/core/storage';
import { getDataStateOverride } from '@/data/source';
import { useSettings } from '@/features/settings/settings.store';

import { activeSource, fetchPrayerTimes, type SourceKind } from './api';
import { findToday, needsRefresh, prayerCacheSchema, type Place, type PrayerCache, type TodayResult } from './model';

const KEY = 'nur:v1:prayer';

type Status = 'idle' | 'loading' | 'ready' | 'error';

type Ctx = {
  place: Place | null;
  cache: PrayerCache | null;
  today: TodayResult | null;
  status: Status;
  /** Ağ yenilemesi sürüyor (önbellek gösterilirken). */
  refreshing: boolean;
  error: AppError | null;
  source: SourceKind;
  refresh: () => void;
  /** Saniyede bir değil, dakikada bir ve öne gelişte artar: gün değişimini yakalar. */
  nowMs: number;
  /**
   * Seçili şehrin kayıtlı verisi okundu (ya da şehir yok). Bildirim planı bundan önce
   * kurulmaz; aksi hâlde her açılışta vakit bildirimleri bir an iptal edilip yeniden kurulurdu.
   */
  settled: boolean;
};

/** Hata sonrası kendiliğinden yeniden deneme aralığı (internet geri gelince toparlanmak için). */
const RETRY_AFTER_ERROR_MS = 5 * 60_000;

const PrayerContext = createContext<Ctx | null>(null);

async function load(place: Place): Promise<Result<PrayerCache>> {
  const o = getDataStateOverride();
  if (o === 'loading') return new Promise(() => {});
  if (o === 'error') return fail('network', 'Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edin.');
  if (o === 'empty') return fail('validation', 'Bu şehir için vakit verisi bulunamadı.');
  const res = await fetchPrayerTimes(place.cityId);
  if (!res.ok) return res;
  return {
    ok: true,
    value: {
      version: 1,
      place,
      source: res.value.source,
      fetchedAt: res.value.fetchedAt,
      savedAt: new Date().toISOString(),
      days: res.value.days,
    },
  };
}

/**
 * Namaz vakitleri deposu.
 * 1. Kayıtlı önbellek hemen gösterilir (internetsiz açılış).
 * 2. Bugün yoksa, 7 günden az kaldıysa ya da 24 saat geçtiyse ağdan yenilenir.
 * 3. Yenileme başarısız olursa önbellek korunur; ama önbellekte bugün yoksa eski gün
 *    bugünmüş gibi gösterilmez (`today.kind === 'missing'`).
 */
export function PrayerProvider({ children }: { children: ReactNode }) {
  const { settings, hydrated: settingsHydrated } = useSettings();
  const place = settings.place;
  const [settledFor, setSettledFor] = useState<string | null>(null);
  const lastAttempt = useRef(0);
  const [cache, setCache] = useState<PrayerCache | null>(null);
  const [status, setStatus] = useState<Status>('idle');
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<AppError | null>(null);
  const [nowMs, setNowMs] = useState(Date.now());
  const [nonce, setNonce] = useState(0);
  const req = useRef(0);

  const refresh = useCallback(() => setNonce((n) => n + 1), []);
  const errorRef = useRef<AppError | null>(null);
  errorRef.current = error;

  // Önbelleği oku, gerekirse yenile.
  useEffect(() => {
    const id = ++req.current;
    // Önceki şehrin yarıda kalan isteği "yenileniyor" durumunu asılı bırakmasın.
    setRefreshing(false);
    if (!place) {
      setCache(null);
      setStatus('idle');
      setError(null);
      setSettledFor(settingsHydrated ? 'none' : null);
      return;
    }
    let current: PrayerCache | null = null;
    (async () => {
      setError(null);
      const stored = await readJson(KEY, prayerCacheSchema);
      if (id !== req.current) return;
      if (!stored.ok) reportError(stored.error);
      else if (stored.value && String(stored.value.place.cityId) === String(place.cityId)) current = stored.value;
      setCache(current);
      setStatus(current ? 'ready' : 'loading');
      setSettledFor(String(place.cityId));

      const force = nonce > 0;
      if (!force && !needsRefresh(current, Date.now()) && getDataStateOverride() === 'normal') return;

      setRefreshing(true);
      lastAttempt.current = Date.now();
      const res = await load(place);
      if (id !== req.current) return;
      setRefreshing(false);
      if (!res.ok) {
        reportError(res.error);
        setError(res.error);
        setStatus(current ? 'ready' : 'error');
        return;
      }
      setCache(res.value);
      setStatus('ready');
      const w = await writeJson(KEY, res.value);
      if (!w.ok) reportError(w.error);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place?.cityId, nonce, settings.dataState, settingsHydrated]);

  // Dakikada bir ve öne gelişte "şimdi"yi güncelle; gün değiştiyse ve veri eksikse yenile.
  useEffect(() => {
    const tick = () => setNowMs(Date.now());
    const t = setInterval(tick, 60_000);
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') return;
      tick();
      // Öne gelişte hata varsa hemen yeniden dene (kullanıcı interneti açıp dönmüş olabilir).
      if (errorRef.current) refresh();
    });
    return () => {
      clearInterval(t);
      sub.remove();
    };
  }, [refresh]);

  useEffect(() => {
    if (!place || refreshing) return;
    // Hata sonrası (ör. internet kesildi): 5 dakikada bir, ya da uygulama öne gelince yeniden dene.
    if (error) {
      if (Date.now() - lastAttempt.current > RETRY_AFTER_ERROR_MS) refresh();
      return;
    }
    if (!cache || status !== 'ready') return;
    // Aynı veriyle dakikada bir istek atmamak için: bugün eksikse ya da son kayıt 6 saatten eskiyse.
    const age = nowMs - Date.parse(cache.savedAt);
    const stale = age > 6 * 3600_000 || age < -10 * 60_000; // saat geri alındıysa kayıt "gelecekte" görünür
    if (needsRefresh(cache, nowMs) && (stale || findToday(cache.days, nowMs).kind === 'missing')) refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nowMs]);

  // Şehir değişiminin ilk anında eski şehrin verisi yeni şehrin adıyla gösterilmesin.
  const matching = cache && place && String(cache.place.cityId) === String(place.cityId) ? cache : null;
  const today = useMemo(() => (matching ? findToday(matching.days, nowMs) : null), [matching, nowMs]);
  const settled = settingsHydrated && settledFor !== null && (place ? settledFor === String(place.cityId) : true);

  const value = useMemo<Ctx>(
    () => ({ place, cache: matching, today, status, refreshing, error, source: activeSource(), refresh, nowMs, settled }),
    [place, matching, today, status, refreshing, error, refresh, nowMs, settled],
  );
  return <PrayerContext.Provider value={value}>{children}</PrayerContext.Provider>;
}

export function usePrayer(): Ctx {
  const ctx = useContext(PrayerContext);
  if (!ctx) throw new Error('usePrayer, PrayerProvider içinde kullanılmalıdır.');
  return ctx;
}
