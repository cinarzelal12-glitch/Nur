/**
 * Tesbih geometrisi (saf, test edilebilir).
 * Taneler bir halka üzerinde dizilir; altta imamenin asıldığı yerde boşluk kalır.
 * İlk tane imamenin hemen solundan başlar, saat yönünde ilerler.
 */
export type Bead = { x: number; y: number };

/** Ekranda gösterilecek tane sayısı: hedef 100'e kadar birebir, üstünde 100 tane oranlı dolar. */
export function beadCountFor(target: number): number {
  return Math.max(1, Math.min(target, 100));
}

/** Turdaki ilerlemeye göre dolu tane sayısı. */
export function filledBeads(inLap: number, target: number): number {
  const n = beadCountFor(target);
  return target <= 100 ? inLap : Math.floor((inLap / target) * n);
}

export function beadLayout(n: number, cx: number, cy: number, R: number, gapDeg = 30): Bead[] {
  if (n <= 0) return [];
  const start = 90 + gapDeg / 2;
  const sweep = 360 - gapDeg;
  const step = n === 1 ? 0 : sweep / (n - 1);
  return Array.from({ length: n }, (_, i) => {
    const a = ((start + i * step) * Math.PI) / 180;
    return { x: cx + R * Math.cos(a), y: cy + R * Math.sin(a) };
  });
}

/** Tane yarıçapı: komşu taneler arasında küçük bir boşluk kalacak şekilde. */
export function beadRadius(n: number, R: number, gapDeg = 30, max = 11): number {
  const arc = (2 * Math.PI * R * (360 - gapDeg)) / 360;
  return Math.min(max, (arc / Math.max(n, 1)) * 0.42);
}

/** 33'lük bölümleri ayıran "nişane" taneleri (99 ve 100'lük tesbihlerde). */
export function separatorIndices(target: number): number[] {
  if (target !== 99 && target !== 100) return [];
  return [32, 65];
}

/** Birçok daireyi tek bir SVG yoluna çevirir (100 ayrı öğe yerine 1 öğe: hızlı çizim). */
export function circlesPath(beads: Bead[], r: number): string {
  return beads
    .map((b) => `M${(b.x - r).toFixed(2)} ${b.y.toFixed(2)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`)
    .join('');
}
