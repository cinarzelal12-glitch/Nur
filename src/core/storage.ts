import AsyncStorage from '@react-native-async-storage/async-storage';
import type { z } from 'zod';

import { fail, ok, type Result } from './errors';

/** Tüm anahtarlar sürümlüdür; şema değişince sürüm artar ve göç yazılır. */
export const storageKeys = {
  settings: 'nur:v1:settings',
  zikirV1: 'nur:v1:zikir', // yalnızca göç için okunur
  zikir: 'nur:v2:zikir',
} as const;

/**
 * Kaydı okur ve şemayla doğrular.
 * - Kayıt yoksa `ok(null)`
 * - Kayıt bozuksa `validation` hatası (sessizce silinmez; çağıran karar verir)
 */
export async function readJson<S extends z.ZodType>(key: string, schema: S): Promise<Result<z.infer<S> | null>> {
  let raw: string | null;
  try {
    raw = await AsyncStorage.getItem(key);
  } catch (e) {
    return fail('storage', 'Kayıtlı veriler okunamadı.', e);
  }
  if (raw === null) return ok(null);

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch (e) {
    return fail('validation', 'Kayıtlı veri bozuk.', e);
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) return fail('validation', 'Kayıtlı veri beklenen biçimde değil.', parsed.error);
  return ok(parsed.data);
}

export async function writeJson(key: string, value: unknown): Promise<Result<true>> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
    return ok(true);
  } catch (e) {
    return fail('storage', 'Değişiklik kaydedilemedi.', e);
  }
}

export async function removeKey(key: string): Promise<Result<true>> {
  try {
    await AsyncStorage.removeItem(key);
    return ok(true);
  } catch (e) {
    return fail('storage', 'Eski kayıt silinemedi.', e);
  }
}

/**
 * Sıralı yazıcı: aynı anahtara aynı anda tek yazma yapılır; yazma sürerken gelen
 * değişiklikler birikir ve biter bitmez EN SON değer yazılır. Böylece hızlı
 * dokunuşlarda yazmalar sıra dışı bitip eski bir değeri kalıcı hâle getiremez,
 * ve gecikme (debounce) beklenmediği için uygulama kapanırken veri kaybı en aza iner.
 */
export function createSerialWriter<T>(key: string, onResult: (res: Result<true>) => void) {
  let pending: T | undefined;
  let hasPending = false;
  let writing: Promise<void> | null = null;

  const loop = async () => {
    while (hasPending) {
      const value = pending as T;
      hasPending = false;
      onResult(await writeJson(key, value));
    }
    writing = null;
  };

  return {
    write(value: T) {
      pending = value;
      hasPending = true;
      if (!writing) writing = loop();
    },
    /** Bekleyen tüm yazmalar bitene kadar bekler (testler ve arka plana geçiş için). */
    async flush() {
      while (writing) await writing;
    },
  };
}
