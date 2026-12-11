import type { OverlayFitMode } from '../types/project';

export interface FullScreenRect {
  cx: number; // center X on canvas
  cy: number; // center Y on canvas
  drawW: number;
  drawH: number;
}

/**
 * Hitung kotak gambar untuk overlay "Layar Penuh".
 *
 * Mode cover/fill: X/Y (0..1) bebas menggeser video ke seluruh area (tanpa batas ruang zoom).
 *  - `zoom` (1x-4x) hanya memperbesar/mengecilkan ukuran, tidak membatasi geseran.
 *
 * Mode fit: video lebih kecil dari layar, X/Y menaruh posisi bebas seperti biasa.
 */
export function computeFullScreenRect(
  fitMode: OverlayFitMode | undefined,
  srcW: number,
  srcH: number,
  canvasW: number,
  canvasH: number,
  multiplier: number,
  zoom: number | undefined,
  x: number | undefined,
  y: number | undefined
): FullScreenRect {
  const mode = fitMode || 'cover';
  const z = Math.max(1, Math.min(4, Number.isFinite(zoom as number) ? (zoom as number) : 1));
  const px = Math.max(0, Math.min(1, x ?? 0.5));
  const py = Math.max(0, Math.min(2, y ?? 0.5)); // Y boleh sampai 200%

  let baseW: number;
  let baseH: number;
  if (mode === 'fill') {
    baseW = canvasW;
    baseH = canvasH;
  } else if (mode === 'fit') {
    const s = Math.min(canvasW / srcW, canvasH / srcH);
    baseW = srcW * s;
    baseH = srcH * s;
  } else {
    const s = Math.max(canvasW / srcW, canvasH / srcH);
    baseW = srcW * s;
    baseH = srcH * s;
  }

  const drawW = baseW * z * multiplier;
  const drawH = baseH * z * multiplier;

  if (mode === 'fit') {
    return { cx: px * canvasW, cy: py * canvasH, drawW, drawH };
  }

  // Geser BEBAS: X/Y 0..100% menyapu seluruh lebar/tinggi video melewati layar
  // (X=0% video sepenuhnya di kanan layar, X=100% sepenuhnya di kiri layar, 50% = tengah).
  // Tidak dibatasi ruang zoom, jadi bisa dinaik-turunkan berapa pun skalanya.
  return {
    cx: canvasW / 2 + (0.5 - px) * (drawW + canvasW),
    cy: canvasH / 2 + (0.5 - py) * (drawH + canvasH),
    drawW,
    drawH,
  };
}
