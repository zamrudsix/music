/**
 * Transformasi "tampilan" backdrop: mirror / balik / geser / zoom.
 * Dipakai bersama oleh preview (background.svelte.ts) dan export (render.worker.ts)
 * supaya hasil render identik dengan yang terlihat di preview.
 * Offset disimpan sebagai pecahan ukuran kanvas (-1..1) agar tidak bergantung resolusi.
 */
export interface BackdropView {
  flipX?: boolean;
  flipY?: boolean;
  offsetX?: number;
  offsetY?: number;
  zoom?: number;
}

export function hasBackdropView(v?: BackdropView | null): boolean {
  if (!v) return false;
  return !!(v.flipX || v.flipY || v.offsetX || v.offsetY || (v.zoom && Math.abs(v.zoom - 1) > 0.001));
}

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** Panggil di dalam ctx.save()…ctx.restore(). Flip berputar di pusat kanvas, lalu digeser. */
export function applyBackdropView(ctx: Ctx, width: number, height: number, v?: BackdropView | null): void {
  if (!hasBackdropView(v)) return;
  const z = Math.max(0.5, Math.min(4, v!.zoom ?? 1));
  ctx.translate(width / 2 + (v!.offsetX ?? 0) * width, height / 2 + (v!.offsetY ?? 0) * height);
  ctx.scale((v!.flipX ? -1 : 1) * z, (v!.flipY ? -1 : 1) * z);
  ctx.translate(-width / 2, -height / 2);
}
