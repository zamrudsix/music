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
 * Mode cover/fill bekerja seperti CSS `object-position`:
 *  - X/Y (0..1) menggeser area yang TERLIHAT di dalam kelebihan ukuran video,
 *    sehingga tepi video tidak pernah menjauh dari tepi layar (tidak ada celah/garis hitam).
 *  - X=0% -> tepi kiri video menempel tepi kiri layar, X=100% -> tepi kanan menempel tepi kanan.
 *  - Y=0% -> tepi atas menempel di atas, Y=100% -> tepi bawah menempel di bawah.
 *  - `zoom` (1x-4x) memperbesar video sehingga ada ruang geser yang bebas di kedua arah.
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
  const py = Math.max(0, Math.min(1, y ?? 0.5));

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

  const slackX = Math.max(0, drawW - canvasW);
  const slackY = Math.max(0, drawH - canvasH);
  return {
    cx: canvasW / 2 + (0.5 - px) * slackX,
    cy: canvasH / 2 + (0.5 - py) * slackY,
    drawW,
    drawH,
  };
}
