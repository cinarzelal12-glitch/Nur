/**
 * Cloudflare Workers girişi. Gizli bilgiler `wrangler secret put` ile verilir,
 * önbellek ve Diyanet belirteçleri KV'de tutulur.
 */
import { AwqatClient, MemoryTokenStore, type TokenPair, type TokenStore } from './awqat';
import { handle, MemoryCache, type CacheStore } from './handler';

type KV = {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, opts?: { expirationTtl?: number }): Promise<void>;
};

type Env = {
  AWQAT_EMAIL: string;
  AWQAT_PASSWORD: string;
  ALLOWED_ORIGIN?: string;
  /** QuranEnc Türkçe meal anahtarı (turkish_rwwad | turkish_shahin | turkish_shaban). */
  QURANENC_TRANSLATION?: string;
  NUR_CACHE?: KV;
};

class KvCache implements CacheStore {
  constructor(private kv: KV) {}
  get(key: string) {
    return this.kv.get(key);
  }
  put(key: string, value: string, ttl: number) {
    return this.kv.put(key, value, { expirationTtl: Math.max(60, ttl) });
  }
}

class KvTokens implements TokenStore {
  constructor(private kv: KV) {}
  async get() {
    const raw = await this.kv.get('awqat:tokens');
    return raw ? (JSON.parse(raw) as TokenPair) : null;
  }
  async put(t: TokenPair) {
    // Yenileme belirteci 7 gün geçerli.
    await this.kv.put('awqat:tokens', JSON.stringify(t), { expirationTtl: 7 * 24 * 3600 });
  }
}

// KV yoksa (yerel geliştirme) aynı izolasyon içinde paylaşılır; her istekte yeniden giriş yapılmaz.
const memoryCache = new MemoryCache();
const memoryTokens = new MemoryTokenStore();

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const client = new AwqatClient({
      email: env.AWQAT_EMAIL,
      password: env.AWQAT_PASSWORD,
      tokens: env.NUR_CACHE ? new KvTokens(env.NUR_CACHE) : memoryTokens,
    });
    return handle(req, {
      client,
      cache: env.NUR_CACHE ? new KvCache(env.NUR_CACHE) : memoryCache,
      allowedOrigin: env.ALLOWED_ORIGIN ?? '*',
      translationKey: env.QURANENC_TRANSLATION ?? 'turkish_rwwad',
    });
  },
};
