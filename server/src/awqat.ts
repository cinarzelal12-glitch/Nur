/**
 * Diyanet Awqat Salah istemcisi (yalnızca sunucuda çalışır; kimlik bilgileri burada kalır).
 *
 * Belgelenen davranış (awqatsalah.diyanet.gov.tr):
 *  - POST /Auth/Login → erişim (45 dk) ve yenileme (7 gün, her kullanımda yenilenir) belirteci
 *  - GET  /Auth/RefreshToken/{refreshToken}
 *  - Her servis parametre başına 10 erişimle sınırlı (ilk 15 gün 100); GET /api/Quota/My
 *  - Yanıt zarfı: { success, message, data }
 */

export type TokenPair = { accessToken: string; refreshToken: string; accessExpiresAt: number };

/** Belirteçler kalıcı saklanmalı: her soğuk başlangıçta yeniden giriş kotayı tüketir. */
export interface TokenStore {
  get(): Promise<TokenPair | null>;
  put(t: TokenPair): Promise<void>;
}

export class MemoryTokenStore implements TokenStore {
  private t: TokenPair | null = null;
  async get() {
    return this.t;
  }
  async put(t: TokenPair) {
    this.t = t;
  }
}

export type AwqatErrorKind = 'auth' | 'quota' | 'upstream' | 'network';

export class AwqatError extends Error {
  constructor(
    public kind: AwqatErrorKind,
    message: string,
    public status?: number,
  ) {
    super(message);
    this.name = 'AwqatError';
  }
}

type Envelope<T> = { success?: boolean; message?: string | null; data?: T };

export type AwqatClientOptions = {
  email: string;
  password: string;
  baseUrl?: string;
  fetch?: typeof fetch;
  tokens?: TokenStore;
  now?: () => number;
};

const ACCESS_TTL_MS = 45 * 60 * 1000;
const SAFETY_MS = 60 * 1000;

export class AwqatClient {
  private readonly base: string;
  private readonly f: typeof fetch;
  private readonly tokens: TokenStore;
  private readonly now: () => number;

  constructor(private readonly opts: AwqatClientOptions) {
    if (!opts.email || !opts.password) throw new AwqatError('auth', 'AWQAT_EMAIL / AWQAT_PASSWORD tanımlı değil');
    this.base = (opts.baseUrl ?? 'https://awqatsalah.diyanet.gov.tr').replace(/\/$/, '');
    this.f = opts.fetch ?? fetch;
    this.tokens = opts.tokens ?? new MemoryTokenStore();
    this.now = opts.now ?? Date.now;
  }

  async get<T>(path: string): Promise<T> {
    const token = await this.accessToken();
    let res = await this.raw(path, token);
    if (res.status === 401) {
      // Belirteç beklenenden önce geçersizleşmiş olabilir: bir kez yenile ve tekrar dene.
      const fresh = await this.renew(true);
      res = await this.raw(path, fresh);
    }
    return this.unwrap<T>(res, path);
  }

  private async raw(path: string, token: string): Promise<Response> {
    try {
      return await this.f(this.base + path, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } });
    } catch (e) {
      throw new AwqatError('network', `Diyanet sunucusuna ulaşılamadı: ${(e as Error).message}`);
    }
  }

  private async unwrap<T>(res: Response, path: string): Promise<T> {
    if (res.status === 429) throw new AwqatError('quota', 'Diyanet API kotası doldu', 429);
    if (res.status === 401 || res.status === 403) throw new AwqatError('auth', 'Diyanet API yetkilendirmesi reddedildi', res.status);
    if (!res.ok) throw new AwqatError('upstream', `Diyanet API hatası (${res.status}) ${path}`, res.status);
    let body: Envelope<T>;
    try {
      body = (await res.json()) as Envelope<T>;
    } catch {
      throw new AwqatError('upstream', `Diyanet API geçersiz JSON döndü ${path}`);
    }
    if (!body.success || body.data === undefined || body.data === null) {
      const msg = body.message ?? 'bilinmeyen hata';
      const kind: AwqatErrorKind = /kota|quota|limit/i.test(msg) ? 'quota' : 'upstream';
      throw new AwqatError(kind, `Diyanet API: ${msg}`);
    }
    return body.data;
  }

  private async accessToken(): Promise<string> {
    const t = await this.tokens.get();
    if (t && t.accessExpiresAt - SAFETY_MS > this.now()) return t.accessToken;
    return this.renew(false);
  }

  /** Önce yenileme belirteciyle dener; olmazsa yeniden giriş yapar. */
  private async renew(force: boolean): Promise<string> {
    const t = await this.tokens.get();
    if (t?.refreshToken) {
      try {
        const res = await this.f(`${this.base}/Auth/RefreshToken/${encodeURIComponent(t.refreshToken)}`, {
          headers: { Authorization: `Bearer ${t.accessToken}`, Accept: 'application/json' },
        });
        const data = await this.unwrap<{ accessToken: string; refreshToken: string }>(res, '/Auth/RefreshToken');
        return this.save(data);
      } catch (e) {
        if (e instanceof AwqatError && e.kind === 'quota') throw e;
        // Yenileme belirteci süresi dolmuş olabilir: girişe düş.
      }
    }
    if (!force && t && t.accessExpiresAt - SAFETY_MS > this.now()) return t.accessToken;
    return this.login();
  }

  private async login(): Promise<string> {
    let res: Response;
    try {
      res = await this.f(`${this.base}/Auth/Login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ email: this.opts.email, password: this.opts.password }),
      });
    } catch (e) {
      throw new AwqatError('network', `Diyanet sunucusuna ulaşılamadı: ${(e as Error).message}`);
    }
    const data = await this.unwrap<{ accessToken: string; refreshToken: string }>(res, '/Auth/Login');
    return this.save(data);
  }

  private async save(data: { accessToken?: string; refreshToken?: string }): Promise<string> {
    if (!data.accessToken || !data.refreshToken) throw new AwqatError('auth', 'Diyanet belirteç döndürmedi');
    await this.tokens.put({
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
      accessExpiresAt: this.now() + ACCESS_TTL_MS,
    });
    return data.accessToken;
  }
}
