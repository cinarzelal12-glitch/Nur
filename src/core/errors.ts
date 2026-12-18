/**
 * Uygulama genelinde hata tipi ve Result. Servisler istisna fırlatmak yerine
 * Result döner; böylece her çağıran hatayı açıkça ele almak zorunda kalır.
 */
export type AppErrorKind = 'network' | 'validation' | 'quota' | 'permission' | 'storage' | 'unknown';

export type AppError = {
  kind: AppErrorKind;
  /** Kullanıcıya gösterilecek Türkçe mesaj. */
  message: string;
  /** Geliştirici için ayrıntı (kayda geçer, ekranda gösterilmez). */
  cause?: unknown;
};

export type Result<T> = { ok: true; value: T } | { ok: false; error: AppError };

export const ok = <T>(value: T): Result<T> => ({ ok: true, value });
export const fail = (kind: AppErrorKind, message: string, cause?: unknown): Result<never> => ({
  ok: false,
  error: { kind, message, cause },
});

/** Hataları tek noktadan kayda geçirir. İleride bir hata izleme servisine bağlanabilir. */
export function reportError(error: AppError): void {
  // Sessiz yutma yok: geliştirme ve üretim günlüğüne düşer.
  console.warn(`[NÛR] ${error.kind}: ${error.message}`, error.cause ?? '');
}
