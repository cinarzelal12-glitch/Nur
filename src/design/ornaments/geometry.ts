/**
 * Süsleme geometrisi: saf fonksiyonlar, test edilebilir.
 */

/**
 * Sekiz köşeli yıldız (iki kare, biri 45° döndürülmüş) dış hatları.
 * Dış köşeler R yarıçapında, iç köşeler R·cos45°/cos22.5° ≈ 0.765R'de.
 */
export function eightPointStarPoints(cx: number, cy: number, outer: number): string {
  const inner = (outer * Math.cos(Math.PI / 4)) / Math.cos(Math.PI / 8);
  const pts: string[] = [];
  for (let i = 0; i < 16; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i * Math.PI) / 8 - Math.PI / 2; // tepeden başla
    pts.push(`${round(cx + r * Math.cos(a))},${round(cy + r * Math.sin(a))}`);
  }
  return pts.join(' ');
}

/**
 * Hilal: R yarıçaplı daireden, sağa kaydırılmış daha küçük bir daire çıkarılır.
 * Kesişim noktaları analitik hesaplanır; açıklık sağa bakar.
 */
export function crescentPath(cx: number, cy: number, R: number, thickness = 0.42): string {
  const r = R * 0.82;
  const d = R * thickness;
  const ix = (R * R - r * r + d * d) / (2 * d);
  const iy = Math.sqrt(Math.max(R * R - ix * ix, 0));
  const top = `${round(cx + ix)} ${round(cy - iy)}`;
  const bottom = `${round(cx + ix)} ${round(cy + iy)}`;
  return `M${top} A${R} ${R} 0 1 0 ${bottom} A${round(r)} ${round(r)} 0 1 1 ${top} Z`;
}

/**
 * Osmanlı sivri kemeri (mihrap) — genişlik w, yükseklik h, kemer başlangıcı springY.
 * Dört çeyrek eğri ile tepe noktasında hafif sivrilen bir kemer çizer.
 */
export function pointedArchPath(x: number, y: number, w: number, h: number, springY: number): string {
  const cx = x + w / 2;
  const left = x;
  const right = x + w;
  const bottom = y + h;
  const apexY = y;
  const k = (springY - apexY) * 0.62;
  return [
    `M${round(left)} ${round(bottom)}`,
    `L${round(left)} ${round(springY)}`,
    `C${round(left)} ${round(springY - k)} ${round(cx - w * 0.18)} ${round(apexY + (springY - apexY) * 0.22)} ${round(cx)} ${round(apexY)}`,
    `C${round(cx + w * 0.18)} ${round(apexY + (springY - apexY) * 0.22)} ${round(right)} ${round(springY - k)} ${round(right)} ${round(springY)}`,
    `L${round(right)} ${round(bottom)}`,
  ].join(' ');
}

/** Batı rakamlarını Arapça-Hint rakamlarına çevirir (ayet sonu işareti için). */
export function toArabicIndicDigits(n: number): string {
  const digits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  if (!Number.isInteger(n) || n < 0) {
    throw new RangeError(`Ayet numarası pozitif tam sayı olmalı: ${n}`);
  }
  return String(n)
    .split('')
    .map((c) => digits[Number(c)])
    .join('');
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}
