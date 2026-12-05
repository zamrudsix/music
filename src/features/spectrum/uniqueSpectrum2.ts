import {
  UniqueSpectrumRenderer,
  at,
  clamp01,
  fract,
  hash,
  mix,
  rgba,
  TAU,
  WHITE,
  type Ctx,
  type G,
  type RGB,
} from './uniqueSpectrum';

/**
 * ExtraSpectrumRenderer — 20 more "one scene per style" spectrums (wind chimes, city skyline,
 * piano, vinyl, music box, peacock, bridge, candles, gears, an eye, a hourglass …).
 * Same rules as UniqueSpectrumRenderer: song clock + analyzer bins only, nothing random per frame.
 */
export const EXTRA_SPECTRUM_STYLES = [
  'Wind Chimes',
  'City Skyline',
  'Piano Keys',
  'Vinyl Groove',
  'Music Box Cylinder',
  'Peacock Fan',
  'Liquid Drip',
  'Slinky Spring',
  'Ocean Swell',
  'Suspension Bridge',
  'Accordion Fold',
  'Staff Notes',
  'Rain Cloud',
  'Stage Spotlights',
  'Candle Flames',
  'Gear Train',
  'Iris Eye',
  'Bird Formation',
  'Hourglass Sand',
  'Zen Garden',
] as const;

const EXTRA_SET = new Set<string>(EXTRA_SPECTRUM_STYLES);
export function isExtraSpectrumStyle(style: string): boolean {
  return EXTRA_SET.has(style);
}

function rr(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const k = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + k, y);
  ctx.lineTo(x + w - k, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + k);
  ctx.lineTo(x + w, y + h - k);
  ctx.quadraticCurveTo(x + w, y + h, x + w - k, y + h);
  ctx.lineTo(x + k, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - k);
  ctx.lineTo(x, y + k);
  ctx.quadraticCurveTo(x, y, x + k, y);
  ctx.closePath();
}

export class ExtraSpectrumRenderer extends UniqueSpectrumRenderer {
  protected override extra(ctx: Ctx, g: G, style: string): void {
    switch (style) {
      case 'Wind Chimes': this.chimes(ctx, g); break;
      case 'City Skyline': this.skyline(ctx, g); break;
      case 'Piano Keys': this.piano(ctx, g); break;
      case 'Vinyl Groove': this.vinyl(ctx, g); break;
      case 'Music Box Cylinder': this.musicBox(ctx, g); break;
      case 'Peacock Fan': this.peacock(ctx, g); break;
      case 'Liquid Drip': this.drip(ctx, g); break;
      case 'Slinky Spring': this.slinky(ctx, g); break;
      case 'Ocean Swell': this.ocean(ctx, g); break;
      case 'Suspension Bridge': this.bridge(ctx, g); break;
      case 'Accordion Fold': this.accordion(ctx, g); break;
      case 'Staff Notes': this.staff(ctx, g); break;
      case 'Rain Cloud': this.rainCloud(ctx, g); break;
      case 'Stage Spotlights': this.spotlights(ctx, g); break;
      case 'Candle Flames': this.candles(ctx, g); break;
      case 'Gear Train': this.gears(ctx, g); break;
      case 'Iris Eye': this.iris(ctx, g); break;
      case 'Bird Formation': this.birds(ctx, g); break;
      case 'Hourglass Sand': this.hourglass(ctx, g); break;
      case 'Zen Garden': this.zen(ctx, g); break;
    }
  }

  /* 1 ── Wind Chimes: tubes of falling length hang from a bar and swing; a struck tube glows. */
  private chimes(ctx: Ctx, g: G) {
    const { x, y, span, maxH, sf, t } = g;
    const n = 11;
    const barY = y - maxH * 0.85;
    const barW = span * 0.7;
    ctx.strokeStyle = rgba(mix(g.c1, WHITE, 0.4), 0.75);
    ctx.lineWidth = Math.max(3, 6 * sf);
    ctx.beginPath();
    ctx.moveTo(x - barW / 2, barY);
    ctx.lineTo(x + barW / 2, barY);
    ctx.stroke();
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const v = at(g, 0.04 + u * 0.8);
      const px = x - barW / 2 + 0.05 * barW + u * barW * 0.9;
      const len = maxH * (1.25 - u * 0.65);
      const ang = Math.sin(t * (0.9 + hash(i) * 0.5) + i * 1.3) * 0.05 + Math.sin(t * 5.2 + i * 2.1) * 0.16 * v;
      const sx = px + Math.sin(ang) * maxH * 0.18;
      const sy = barY + Math.cos(ang) * maxH * 0.18;
      const w = Math.max(5, 11 * sf);
      const col = mix(g.c1, g.c2, u);
      ctx.strokeStyle = rgba(WHITE, 0.35);
      ctx.lineWidth = Math.max(1, sf);
      ctx.beginPath();
      ctx.moveTo(px, barY);
      ctx.lineTo(sx, sy);
      ctx.stroke();
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(ang);
      ctx.globalCompositeOperation = 'lighter';
      const halo = ctx.createRadialGradient(0, len * 0.5, 0, 0, len * 0.5, len * 0.7);
      halo.addColorStop(0, rgba(col, 0.28 * v));
      halo.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = halo;
      ctx.fillRect(-len * 0.7, -len * 0.2, len * 1.4, len * 1.4);
      ctx.globalCompositeOperation = 'source-over';
      const gr = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
      gr.addColorStop(0, rgba(mix(col, WHITE, 0.15), 0.55 + v * 0.4));
      gr.addColorStop(0.4, rgba(mix(col, WHITE, 0.7), 0.9));
      gr.addColorStop(1, rgba(mix(col, [0, 0, 0], 0.4), 0.7 + v * 0.3));
      ctx.fillStyle = gr;
      rr(ctx, -w / 2, 0, w, len, w * 0.35);
      ctx.fill();
      ctx.restore();
    }
  }

  /* 2 ── City Skyline: building height = band, lit windows = how loud that band is. */
  private skyline(ctx: Ctx, g: G) {
    const { x, y, span, maxH, sf, t } = g;
    const n = 34;
    const base = y + maxH * 0.55;
    const x0 = x - span / 2;
    let px = x0;
    const slot = Math.floor(t * 1.5);
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const v = at(g, u * 0.9);
      const w = (span / n) * (0.8 + hash(i + 3) * 0.7);
      const h = maxH * (0.22 + v * 1.15) * (0.75 + hash(i + 11) * 0.4);
      const bx = Math.min(px, x0 + span - w);
      const body = mix([14, 16, 30], g.c1, 0.16 + v * 0.1);
      const gr = ctx.createLinearGradient(0, base - h, 0, base);
      gr.addColorStop(0, rgba(mix(body, g.c2, 0.25), 0.95));
      gr.addColorStop(1, rgba(body, 0.95));
      ctx.fillStyle = gr;
      ctx.fillRect(bx, base - h, w, h);
      const cw = Math.max(3, 6 * sf);
      const gap = cw * 0.8;
      const cols = Math.max(1, Math.floor((w - gap) / (cw + gap)));
      const rows = Math.floor((h - gap) / (cw * 1.4 + gap));
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const k = hash(i * 131 + r * 17 + c * 7 + slot * (hash(r + c + i) < 0.12 ? 1 : 0));
          if (k > v * 0.9 + 0.08) continue;
          const col = hash(i + r * 3 + c) < 0.5 ? mix(g.c1, WHITE, 0.55) : mix(g.c2, WHITE, 0.5);
          ctx.fillStyle = rgba(col, 0.5 + v * 0.45);
          ctx.fillRect(bx + gap + c * (cw + gap) + (w - cols * (cw + gap)) / 2, base - h + gap + r * (cw * 1.4 + gap), cw, cw * 1.4);
        }
      }
      if (h > maxH * 0.9 && Math.sin(t * 3 + i) > 0) {
        ctx.fillStyle = 'rgba(255,60,60,0.95)';
        ctx.beginPath();
        ctx.arc(bx + w / 2, base - h - 4 * sf, Math.max(1.5, 2.4 * sf), 0, TAU);
        ctx.fill();
      }
      px += w * 0.96;
    }
    ctx.fillStyle = rgba(g.c1, 0.5);
    ctx.fillRect(x0, base, span, Math.max(2, 3 * sf));
  }

  /* 3 ── Piano Keys: every key sinks when its note is loud and lights up. */
  private piano(ctx: Ctx, g: G) {
    const { x, y, span, maxH, sf } = g;
    const whites = 28;
    const kw = span / whites;
    const kh = maxH * 0.95;
    const x0 = x - span / 2;
    const top = y - kh * 0.35;
    const blackAfter = [0, 1, 3, 4, 5];
    for (let i = 0; i < whites; i++) {
      const v = at(g, (i / whites) * 0.85 + 0.01);
      const press = v * kh * 0.06;
      const col = mix(g.c1, g.c2, i / whites);
      ctx.fillStyle = rgba(mix([245, 245, 250], col, clamp01(v * 1.2)), 0.97);
      rr(ctx, x0 + i * kw + 1, top + press, kw - 2, kh - press, kw * 0.12);
      ctx.fill();
      if (v > 0.15) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const gl = ctx.createLinearGradient(0, top - kh * 0.5, 0, top);
        gl.addColorStop(0, rgba(col, 0));
        gl.addColorStop(1, rgba(col, v * 0.6));
        ctx.fillStyle = gl;
        ctx.fillRect(x0 + i * kw + 2, top - kh * 0.5, kw - 4, kh * 0.5);
        ctx.restore();
      }
    }
    for (let i = 0; i < whites - 1; i++) {
      if (!blackAfter.includes(i % 7)) continue;
      const v = at(g, ((i + 0.5) / whites) * 0.85 + 0.01);
      const col = mix(g.c1, g.c2, i / whites);
      ctx.fillStyle = rgba(mix([18, 18, 24], col, clamp01(v * 0.8)), 0.98);
      rr(ctx, x0 + (i + 1) * kw - kw * 0.3, top, kw * 0.6, kh * 0.6 - v * kh * 0.04, kw * 0.1);
      ctx.fill();
    }
    ctx.strokeStyle = rgba(g.c1, 0.35);
    ctx.lineWidth = Math.max(1, 2 * sf);
    ctx.beginPath();
    ctx.moveTo(x0, top - 2);
    ctx.lineTo(x0 + span, top - 2);
    ctx.stroke();
  }

  /* 4 ── Vinyl Groove: the record spins; each groove wobbles with its own frequency band. */
  private vinyl(ctx: Ctx, g: G) {
    const { x, y, R, sf, t } = g;
    const rot = t * 2.2;
    const cy = y;
    const outer = R * 1.45;
    ctx.fillStyle = 'rgba(8,8,12,0.96)';
    ctx.beginPath();
    ctx.arc(x, cy, outer, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba(g.c1, 0.5);
    ctx.lineWidth = Math.max(1.5, 2.5 * sf);
    ctx.stroke();
    const rings = 22;
    for (let k = 0; k < rings; k++) {
      const u = k / (rings - 1);
      const r0 = R * 0.42 + u * (outer - R * 0.42 - 6 * sf);
      const col = mix(g.c1, g.c2, u);
      ctx.strokeStyle = rgba(col, 0.2 + at(g, u) * 0.55);
      ctx.lineWidth = Math.max(0.8, (0.8 + at(g, u) * 1.6) * sf);
      ctx.beginPath();
      const steps = 120;
      for (let s = 0; s <= steps; s++) {
        const a = (s / steps) * TAU + rot;
        const wob = Math.sin(a * (3 + (k % 5)) + t * 3) * at(g, u) * 3.2 * sf;
        const rx = r0 + wob;
        const px = x + Math.cos(a) * rx;
        const py = cy + Math.sin(a) * rx;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const off of [0.9, 0.9 + Math.PI]) {
      const a0 = -0.9;
      const grd = ctx.createRadialGradient(x, cy, R * 0.4, x, cy, outer);
      grd.addColorStop(0, 'rgba(255,255,255,0)');
      grd.addColorStop(1, 'rgba(255,255,255,0.16)');
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.moveTo(x, cy);
      ctx.arc(x, cy, outer, a0 + off - 0.22, a0 + off + 0.22);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    const lr = R * 0.36 * (1 + g.kick * 0.1);
    const lab = ctx.createRadialGradient(x, cy, 0, x, cy, lr);
    lab.addColorStop(0, rgba(g.c2, 0.95));
    lab.addColorStop(1, rgba(g.c1, 0.95));
    ctx.fillStyle = lab;
    ctx.beginPath();
    ctx.arc(x, cy, lr, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath();
    ctx.arc(x + Math.cos(rot) * lr * 0.6, cy + Math.sin(rot) * lr * 0.6, lr * 0.09, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(8,8,12,1)';
    ctx.beginPath();
    ctx.arc(x, cy, lr * 0.1, 0, TAU);
    ctx.fill();
    // tonearm
    const px = x + outer * 0.95;
    const py = cy - outer * 0.9;
    const a = 2.25 + g.level * 0.08;
    const ex = px + Math.cos(a) * outer * 1.25;
    const ey = py + Math.sin(a) * outer * 1.25;
    ctx.strokeStyle = 'rgba(210,210,220,0.9)';
    ctx.lineWidth = Math.max(2.5, 4 * sf);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.fillStyle = rgba(g.c1, 0.9);
    ctx.beginPath();
    ctx.arc(px, py, Math.max(4, 7 * sf), 0, TAU);
    ctx.fill();
    ctx.fillRect(ex - 5 * sf, ey - 3 * sf, 10 * sf, 7 * sf);
  }

  /* 5 ── Music Box Cylinder: pins on a turning drum pluck comb teeth, loud bands pluck harder. */
  private musicBox(ctx: Ctx, g: G) {
    const { x, y, span, maxH, sf, t } = g;
    const rows = 26;
    const cw = span * 0.8;
    const x0 = x - cw / 2;
    const rad = maxH * 0.5;
    const cy = y - maxH * 0.1;
    // body: lit like a real cylinder (dark rim, bright band slightly above the middle)
    const gr = ctx.createLinearGradient(0, cy - rad, 0, cy + rad);
    gr.addColorStop(0, rgba(mix(g.c1, [8, 8, 14], 0.75), 0.97));
    gr.addColorStop(0.32, rgba(mix(g.c1, WHITE, 0.55), 0.97));
    gr.addColorStop(0.55, rgba(mix(g.c1, [10, 10, 16], 0.35), 0.97));
    gr.addColorStop(1, rgba(mix(g.c2, [6, 6, 10], 0.8), 0.97));
    ctx.fillStyle = gr;
    rr(ctx, x0 - 8 * sf, cy - rad, cw + 16 * sf, rad * 2, 10 * sf);
    ctx.fill();
    // end caps
    for (const ex of [x0 - 8 * sf, x0 + cw + 8 * sf]) {
      ctx.fillStyle = rgba(mix(g.c2, [10, 10, 16], 0.5), 0.95);
      ctx.beginPath();
      ctx.ellipse(ex, cy, 7 * sf, rad, 0, 0, TAU);
      ctx.fill();
    }
    const rot = t * 1.6;
    const per = 18;
    for (let r = 0; r < rows; r++) {
      const v = at(g, (r / (rows - 1)) * 0.9);
      const px = x0 + (r / (rows - 1)) * cw;
      for (let k = 0; k < per; k++) {
        if (hash(r * 17 + k * 5) > 0.3 + v * 0.55) continue;
        const a = (k / per) * TAU + rot;
        const c = Math.cos(a);
        if (c < -0.05) continue;
        const py = cy + Math.sin(a) * rad * 0.92;
        const sz = Math.max(2.4, (3.4 + c * 2.4) * sf);
        const hot = c > 0.9 ? 1 : 0;
        ctx.save();
        if (hot) { ctx.shadowColor = rgba(g.c2, 1); ctx.shadowBlur = 10 * sf; }
        ctx.fillStyle = rgba(mix(g.c2, WHITE, 0.6 + hot * 0.3), 0.6 + c * 0.4);
        ctx.beginPath();
        ctx.ellipse(px, py, sz * 0.55, sz * (0.5 + c * 0.5), 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      // comb tooth under the drum
      const tl = maxH * (0.35 + (1 - r / rows) * 0.55);
      const vib = Math.sin(t * 45 + r * 1.7) * v * 4 * sf;
      ctx.strokeStyle = rgba(mix(g.c1, WHITE, 0.6), 0.5 + v * 0.5);
      ctx.lineWidth = Math.max(1.5, 3 * sf);
      ctx.beginPath();
      ctx.moveTo(px, cy + rad + 4 * sf);
      ctx.lineTo(px + vib, cy + rad + 4 * sf + tl * 0.75);
      ctx.stroke();
    }
    ctx.fillStyle = rgba(g.c1, 0.8);
    rr(ctx, x0 - 8 * sf, cy + rad, cw + 16 * sf, 6 * sf, 3 * sf);
    ctx.fill();
  }

  /* 6 ── Peacock Fan: a fan of feathers; length = band, an "eye" sits on each tip. */
  private peacock(ctx: Ctx, g: G) {
    const { x, y, maxH, sf, t } = g;
    const n = 33;
    const px = x;
    const py = y + maxH * 0.62;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const v = at(g, Math.abs(u - 0.5) * 2 * 0.9);
      const ang = -Math.PI / 2 + (u - 0.5) * Math.PI * 1.25 + Math.sin(t * 0.8 + i * 0.4) * 0.018;
      const len = maxH * (0.75 + v * 1.25);
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const ex = px + ca * len;
      const ey = py + sa * len;
      const col = mix(g.c1, g.c2, u);
      ctx.strokeStyle = rgba(col, 0.55);
      ctx.lineWidth = Math.max(1, 1.8 * sf);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      // barbs
      const bar = 9;
      ctx.lineWidth = Math.max(0.8, sf);
      ctx.strokeStyle = rgba(col, 0.3);
      ctx.beginPath();
      for (let b = 2; b < bar; b++) {
        const f = b / bar;
        const bx = px + ca * len * f;
        const by = py + sa * len * f;
        const bl = len * 0.09 * (1 - Math.abs(f - 0.65));
        ctx.moveTo(bx - sa * bl, by + ca * bl);
        ctx.lineTo(bx + ca * bl * 0.6, by + sa * bl * 0.6);
        ctx.moveTo(bx + sa * bl, by - ca * bl);
        ctx.lineTo(bx + ca * bl * 0.6, by + sa * bl * 0.6);
      }
      ctx.stroke();
      // eye
      const er = Math.max(5, (8 + v * 9) * sf);
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(ang + Math.PI / 2);
      ctx.fillStyle = rgba(col, 0.9);
      ctx.beginPath();
      ctx.ellipse(0, 0, er * 0.8, er * 1.2, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgba(mix(g.c1, WHITE, 0.6), 0.95);
      ctx.beginPath();
      ctx.ellipse(0, 0, er * 0.55, er * 0.85, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgba(mix(g.c2, [0, 0, 20], 0.5), 1);
      ctx.beginPath();
      ctx.ellipse(0, 0, er * 0.28, er * 0.45, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = rgba(mix(g.c1, WHITE, 0.3), 0.9);
    ctx.beginPath();
    ctx.arc(px, py, Math.max(5, 9 * sf), 0, TAU);
    ctx.fill();
  }

  /* 7 ── Liquid Drip: drops swell on a rail, stretch with the band, then let go and fall. */
  private drip(ctx: Ctx, g: G) {
    const { x, y, span, maxH, sf, t } = g;
    const n = 22;
    const top = y - maxH * 0.85;
    const floor = y + maxH * 0.7;
    const x0 = x - span / 2;
    ctx.fillStyle = rgba(mix(g.c1, [10, 10, 16], 0.5), 0.9);
    rr(ctx, x0 - 6 * sf, top - 8 * sf, span + 12 * sf, 10 * sf, 5 * sf);
    ctx.fill();
    // pool
    const pool = ctx.createLinearGradient(0, floor, 0, floor + maxH * 0.18);
    pool.addColorStop(0, rgba(g.c2, 0.55));
    pool.addColorStop(1, rgba(g.c2, 0.05));
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.moveTo(x0, floor + maxH * 0.18);
    for (let i = 0; i <= 60; i++) {
      const u = i / 60;
      ctx.lineTo(x0 + u * span, floor + Math.sin(u * 22 + t * 2) * 2.2 * sf * (0.4 + g.level * 2));
    }
    ctx.lineTo(x0 + span, floor + maxH * 0.18);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const v = at(g, u * 0.9);
      const px = x0 + u * span;
      const col = mix(g.c1, g.c2, u);
      const hang = maxH * (0.1 + v * 0.55);
      const w = Math.max(3, (4 + v * 5) * sf);
      ctx.fillStyle = rgba(col, 0.85);
      ctx.beginPath();
      ctx.moveTo(px - w * 0.45, top);
      ctx.quadraticCurveTo(px - w * 0.2, top + hang * 0.6, px - w, top + hang);
      ctx.arc(px, top + hang, w, Math.PI, 0, true);
      ctx.quadraticCurveTo(px + w * 0.2, top + hang * 0.6, px + w * 0.45, top);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.arc(px - w * 0.35, top + hang - w * 0.3, w * 0.25, 0, TAU);
      ctx.fill();
      // falling drop
      const p = fract(t * (0.3 + hash(i + 9) * 0.35) + hash(i * 3.3));
      const dy = top + hang + w + p * p * (floor - top - hang - w);
      const dr = Math.max(2, (2.5 + v * 3.5) * sf) * (1 - p * 0.3);
      ctx.fillStyle = rgba(col, (1 - p) * 0.9 + 0.1);
      ctx.beginPath();
      ctx.moveTo(px, dy - dr * 2);
      ctx.quadraticCurveTo(px + dr * 1.1, dy - dr * 0.3, px, dy + dr);
      ctx.quadraticCurveTo(px - dr * 1.1, dy - dr * 0.3, px, dy - dr * 2);
      ctx.fill();
      if (p > 0.9) {
        ctx.strokeStyle = rgba(col, (1 - p) * 8);
        ctx.lineWidth = Math.max(1, sf);
        ctx.beginPath();
        ctx.ellipse(px, floor, (p - 0.9) * 300 * sf * 0.2 + 3, 2 * sf, 0, 0, TAU);
        ctx.stroke();
      }
    }
  }

  /* 8 ── Slinky Spring: a coil whose rings squeeze and stretch with the spectrum. */
  private slinky(ctx: Ctx, g: G) {
    const { x, y, span, maxH, sf, t } = g;
    const n = 46;
    const w: number[] = [];
    let tot = 0;
    for (let i = 0; i < n; i++) {
      const v = at(g, (i / n) * 0.9);
      const s = 0.35 + v * 1.4;
      w.push(s);
      tot += s;
    }
    let cx = x - span * 0.42;
    const k = (span * 0.84) / tot;
    for (let i = 0; i < n; i++) {
      const u = i / n;
      const v = at(g, u * 0.9);
      const rad = maxH * (0.34 + v * 0.3) * (1 + Math.sin(t * 2 + u * 9) * 0.04);
      const rx = Math.max(3, w[i] * k * 0.9 + 4 * sf);
      const col = mix(g.c1, g.c2, u);
      ctx.lineWidth = Math.max(1.5, (2 + v * 2.2) * sf);
      // back half (dim), front half (bright)
      ctx.strokeStyle = rgba(col, 0.3);
      ctx.beginPath();
      ctx.ellipse(cx, y, rx, rad, 0, Math.PI / 2, -Math.PI / 2, true);
      ctx.stroke();
      ctx.strokeStyle = rgba(mix(col, WHITE, 0.25), 0.9);
      ctx.beginPath();
      ctx.ellipse(cx, y, rx, rad, 0, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
      cx += w[i] * k;
    }
  }

  /* 9 ── Ocean Swell: five rolling layers; bass heaves the front ones, treble ripples the far ones. */
  private ocean(ctx: Ctx, g: G) {
    const { x, y, span, maxH, sf, t } = g;
    const x0 = x - span / 2;
    const horizon = y - maxH * 0.25;
    const bottom = y + maxH * 0.8;
    ctx.save();
    rr(ctx, x0, y - maxH * 1.1, span, bottom - (y - maxH * 1.1), 18 * sf);
    ctx.clip();
    // sun / moon
    const sun = ctx.createRadialGradient(x, horizon - maxH * 0.3, 0, x, horizon - maxH * 0.3, maxH * 0.45);
    sun.addColorStop(0, rgba(mix(g.c2, WHITE, 0.6), 0.9));
    sun.addColorStop(1, rgba(g.c2, 0));
    ctx.fillStyle = sun;
    ctx.fillRect(x - maxH * 0.5, horizon - maxH * 0.8, maxH, maxH * 0.8);
    const layers = 5;
    for (let L = 0; L < layers; L++) {
      const d = L / (layers - 1);
      const base = horizon + d * (bottom - horizon) * 0.7;
      const energy = L < 2 ? g.treble : L < 4 ? g.mid : g.bass;
      const amp = maxH * (0.04 + d * 0.11) * (0.5 + energy * 2.2);
      const col = mix(g.c1, [8, 14, 30], 0.7 - d * 0.55);
      const gr = ctx.createLinearGradient(0, base - amp, 0, bottom);
      gr.addColorStop(0, rgba(mix(col, g.c2, 0.15 + d * 0.1), 0.95));
      gr.addColorStop(1, rgba(mix(col, [0, 0, 0], 0.5), 0.95));
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.moveTo(x0, bottom);
      const steps = 80;
      const ys: number[] = [];
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const yy =
          base -
          Math.sin(u * (7 - L) + t * (0.8 + d * 0.9) + L * 2) * amp -
          Math.sin(u * (17 + L * 3) - t * 1.6) * amp * 0.28 -
          at(g, u * 0.9) * maxH * 0.1 * d;
        ys.push(yy);
        ctx.lineTo(x0 + u * span, yy);
      }
      ctx.lineTo(x0 + span, bottom);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = `rgba(255,255,255,${0.35 + d * 0.3})`;
      for (let i = 0; i <= steps; i += 2) {
        if (hash(i * 7 + L * 31) > 0.35 + energy * 0.5) continue;
        ctx.fillRect(x0 + (i / steps) * span, ys[i] - 1, Math.max(1.5, 2.2 * sf), Math.max(1.5, 2 * sf));
      }
    }
    ctx.restore();
  }

  /* 10 ── Suspension Bridge: hangers stretch to a deck that lifts with each band. */
  private bridge(ctx: Ctx, g: G) {
    const { x, y, span, maxH, sf, t } = g;
    const half = span * 0.5;
    const tx = span * 0.3;
    const towerTop = y - maxH * 0.95;
    const deckBase = y + maxH * 0.35;
    const n = 30;
    // towers
    for (const s of [-1, 1]) {
      const g2 = ctx.createLinearGradient(0, towerTop, 0, deckBase + maxH * 0.3);
      g2.addColorStop(0, rgba(mix(g.c1, WHITE, 0.3), 0.95));
      g2.addColorStop(1, rgba(mix(g.c1, [10, 10, 20], 0.6), 0.95));
      ctx.fillStyle = g2;
      rr(ctx, x + s * tx - 6 * sf, towerTop, 12 * sf, deckBase + maxH * 0.3 - towerTop, 3 * sf);
      ctx.fill();
    }
    const deckY = (u: number) => {
      const px = -half + u * span;
      const lift = at(g, u * 0.9) * maxH * 0.26;
      const side = Math.abs(px) > tx ? (Math.abs(px) - tx) / (half - tx) : 0;
      return deckBase - lift * (1 - side * 0.6) + side * maxH * 0.1;
    };
    const cableY = (px: number) => {
      const a = Math.abs(px);
      if (a <= tx) {
        const q = px / tx;
        return towerTop + (1 - q * q) * maxH * 0.62;
      }
      const f = (a - tx) / (half - tx);
      return towerTop + f * (deckBase - towerTop) * 0.92;
    };
    // main cable
    ctx.strokeStyle = rgba(mix(g.c2, WHITE, 0.35), 0.9);
    ctx.lineWidth = Math.max(2, 3 * sf);
    ctx.beginPath();
    for (let i = 0; i <= 80; i++) {
      const px = -half + (i / 80) * span;
      const yy = cableY(px);
      if (i === 0) ctx.moveTo(x + px, yy);
      else ctx.lineTo(x + px, yy);
    }
    ctx.stroke();
    // hangers
    ctx.lineWidth = Math.max(1, 1.6 * sf);
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const px = -half + u * span;
      if (Math.abs(Math.abs(px) - tx) < span * 0.012) continue;
      const v = at(g, u * 0.9);
      ctx.strokeStyle = rgba(mix(g.c1, g.c2, u), 0.35 + v * 0.6);
      ctx.beginPath();
      ctx.moveTo(x + px, cableY(px));
      ctx.lineTo(x + px, deckY(u));
      ctx.stroke();
    }
    // deck
    ctx.strokeStyle = rgba(mix(g.c1, WHITE, 0.5), 0.95);
    ctx.lineWidth = Math.max(3, 5 * sf);
    ctx.beginPath();
    for (let i = 0; i <= 80; i++) {
      const u = i / 80;
      const px = x - half + u * span;
      if (i === 0) ctx.moveTo(px, deckY(u));
      else ctx.lineTo(px, deckY(u));
    }
    ctx.stroke();
    // car lights
    for (let c = 0; c < 6; c++) {
      const u = fract(t * (c % 2 ? -0.07 : 0.09) + c * 0.17);
      ctx.fillStyle = c % 2 ? 'rgba(255,90,90,0.95)' : 'rgba(255,240,180,0.95)';
      ctx.beginPath();
      ctx.arc(x - half + u * span, deckY(u) - 4 * sf, Math.max(2, 3 * sf), 0, TAU);
      ctx.fill();
    }
  }

  /* 11 ── Accordion Fold: a zig-zag of folded paper, shaded facet by facet. */
  private accordion(ctx: Ctx, g: G) {
    const { x, y, span, maxH, sf, t } = g;
    const n = 48;
    const x0 = x - span / 2;
    const dx = span / n;
    const tops: number[] = [];
    const bots: number[] = [];
    for (let i = 0; i <= n; i++) {
      const v = at(g, (i / n) * 0.92);
      const h = maxH * (0.12 + v * 0.62);
      const sway = Math.sin(t * 1.3 + i * 0.35) * maxH * 0.04;
      const flip = i % 2 ? 1 : 0.55;
      tops.push(y - h * flip + sway);
      bots.push(y + h * (i % 2 ? 0.55 : 1) + sway);
    }
    for (let i = 0; i < n; i++) {
      const u = i / n;
      const col = mix(g.c1, g.c2, u);
      const light = i % 2 ? 0.2 : -0.05;
      ctx.fillStyle = rgba(mix(col, light > 0 ? WHITE : [0, 0, 0], Math.abs(light) * 1.8 + 0.1), 0.88);
      ctx.beginPath();
      ctx.moveTo(x0 + i * dx, tops[i]);
      ctx.lineTo(x0 + (i + 1) * dx, tops[i + 1]);
      ctx.lineTo(x0 + (i + 1) * dx, bots[i + 1]);
      ctx.lineTo(x0 + i * dx, bots[i]);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = Math.max(0.8, sf);
      ctx.stroke();
    }
  }

  /* 12 ── Staff Notes: one note per band sits on a music staff; a playhead sweeps across. */
  private staff(ctx: Ctx, g: G) {
    const { x, y, span, maxH, sf, t } = g;
    const x0 = x - span / 2;
    const gap = maxH * 0.16;
    const bottom = y + gap * 2;
    ctx.strokeStyle = rgba(WHITE, 0.55);
    ctx.lineWidth = Math.max(1, 1.5 * sf);
    for (let l = 0; l < 5; l++) {
      ctx.beginPath();
      ctx.moveTo(x0, bottom - l * gap);
      ctx.lineTo(x0 + span, bottom - l * gap);
      ctx.stroke();
    }
    ctx.lineWidth = Math.max(2, 3.5 * sf);
    ctx.beginPath();
    ctx.moveTo(x0, bottom - gap * 4);
    ctx.lineTo(x0, bottom);
    ctx.stroke();
    const cols = 16;
    const head = Math.max(5, gap * 0.52);
    const play = fract(t * 0.18);
    const xs: number[] = [];
    const ys: number[] = [];
    for (let i = 0; i < cols; i++) {
      const u = i / (cols - 1);
      const v = at(g, u * 0.85);
      const step = Math.round(v * 14); // half-gap steps
      const ny = bottom - step * (gap / 2) + 1;
      const nx = x0 + span * (0.07 + u * 0.9);
      xs.push(nx);
      ys.push(ny);
      const lit = Math.max(0, 1 - Math.abs(play - u * 0.9 - 0.04) * 8);
      const col = mix(g.c1, g.c2, u);
      // ledger lines
      ctx.strokeStyle = rgba(WHITE, 0.55);
      ctx.lineWidth = Math.max(1, 1.5 * sf);
      if (step < 0 || step > 8) {
        const from = step < 0 ? 0 : 10;
        const to = step < 0 ? step : step;
        const a = Math.min(from, to);
        const b = Math.max(from, to);
        for (let s = a; s <= b; s++) {
          if (s % 2 !== 0 || (s >= 0 && s <= 8)) continue;
          const ly = bottom - s * (gap / 2);
          ctx.beginPath();
          ctx.moveTo(nx - head * 1.6, ly);
          ctx.lineTo(nx + head * 1.6, ly);
          ctx.stroke();
        }
      }
      ctx.save();
      ctx.shadowColor = rgba(col, 0.9);
      ctx.shadowBlur = (6 + lit * 18) * sf;
      ctx.fillStyle = rgba(mix(col, WHITE, lit * 0.6), 0.95);
      ctx.beginPath();
      ctx.ellipse(nx, ny, head * 1.15, head * 0.8, -0.35, 0, TAU);
      ctx.fill();
      ctx.restore();
      const up = step < 5;
      ctx.strokeStyle = rgba(mix(col, WHITE, 0.3), 0.95);
      ctx.lineWidth = Math.max(1.5, 2 * sf);
      ctx.beginPath();
      if (up) {
        ctx.moveTo(nx + head * 1.05, ny);
        ctx.lineTo(nx + head * 1.05, ny - gap * 2.8);
      } else {
        ctx.moveTo(nx - head * 1.05, ny);
        ctx.lineTo(nx - head * 1.05, ny + gap * 2.8);
      }
      ctx.stroke();
    }
    // beams on pairs
    ctx.lineWidth = Math.max(3, 5 * sf);
    for (let i = 0; i + 1 < cols; i += 2) {
      const up0 = Math.round(at(g, (i / (cols - 1)) * 0.85) * 14) < 5;
      const up1 = Math.round(at(g, ((i + 1) / (cols - 1)) * 0.85) * 14) < 5;
      if (up0 !== up1) continue;
      const off = up0 ? head * 1.05 : -head * 1.05;
      const dy = up0 ? -gap * 2.8 : gap * 2.8;
      ctx.strokeStyle = rgba(mix(g.c1, g.c2, i / cols), 0.9);
      ctx.beginPath();
      ctx.moveTo(xs[i] + off, ys[i] + dy);
      ctx.lineTo(xs[i + 1] + off, ys[i + 1] + dy);
      ctx.stroke();
    }
    ctx.strokeStyle = rgba(WHITE, 0.25 + g.kick * 0.5);
    ctx.lineWidth = Math.max(1.5, 2 * sf);
    ctx.beginPath();
    ctx.moveTo(x0 + span * (0.07 + play * 0.9 * 0.9), bottom - gap * 5.2);
    ctx.lineTo(x0 + span * (0.07 + play * 0.9 * 0.9), bottom + gap * 1.3);
    ctx.stroke();
  }

  /* 13 ── Rain Cloud: the cloud puffs on the bass, each streak of rain is one frequency band. */
  private rainCloud(ctx: Ctx, g: G) {
    const { x, y, span, maxH, sf, t } = g;
    const cloudY = y - maxH * 0.7;
    const cw = span * 0.62;
    const puffs = 11;
    const wind = Math.sin(t * 0.3) * 0.22;
    const floor = y + maxH * 0.75;
    const n = 60;
    ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const v = at(g, u * 0.9);
      const px = x - cw * 0.46 + u * cw * 0.92;
      const sp = 0.7 + hash(i) * 0.6;
      const p = fract(t * sp * 0.9 + hash(i * 1.7));
      const len = maxH * (0.05 + v * 0.22);
      const y0 = cloudY + maxH * 0.18 + p * (floor - cloudY - maxH * 0.18);
      const col = mix(g.c1, g.c2, u);
      ctx.strokeStyle = rgba(mix(col, WHITE, 0.3), (0.2 + v * 0.7) * (p > 0.92 ? (1 - p) * 12 : 1));
      ctx.lineWidth = Math.max(1, (1 + v * 2) * sf);
      ctx.beginPath();
      ctx.moveTo(px + wind * (y0 - cloudY), y0);
      ctx.lineTo(px + wind * (y0 + len - cloudY), y0 + len);
      ctx.stroke();
      if (p > 0.9) {
        ctx.strokeStyle = rgba(col, (1 - p) * 8 * 0.6);
        ctx.lineWidth = Math.max(1, sf);
        ctx.beginPath();
        ctx.ellipse(px + wind * (floor - cloudY), floor, (p - 0.9) * 120 * sf + 2, sf * 1.4, 0, 0, TAU);
        ctx.stroke();
      }
    }
    // cloud
    const grow = 1 + g.bass * 0.18 + g.kick * 0.12;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < puffs; i++) {
        const u = i / (puffs - 1);
        const bump = Math.sin(u * Math.PI);
        const r = maxH * (0.1 + bump * 0.16) * grow * (0.85 + hash(i + 5) * 0.3);
        const cx = x - cw / 2 + u * cw;
        const cy = cloudY - bump * maxH * 0.08 + (pass ? -r * 0.12 : 0) + Math.sin(t * 0.9 + i) * 2 * sf;
        const gr = ctx.createRadialGradient(cx, cy - r * 0.3, r * 0.1, cx, cy, r);
        gr.addColorStop(0, rgba(mix(g.c1, WHITE, pass ? 0.85 : 0.6), 0.95));
        gr.addColorStop(1, rgba(mix(g.c1, [30, 36, 60], pass ? 0.35 : 0.65), 0.95));
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, TAU);
        ctx.fill();
      }
    }
  }

  /* 14 ── Stage Spotlights: lamps on a truss sweep the floor; each beam burns with its own band. */
  private spotlights(ctx: Ctx, g: G) {
    const { x, y, span, maxH, sf, t } = g;
    const lamps = 8;
    const top = y - maxH * 0.9;
    const floor = y + maxH * 0.75;
    const x0 = x - span * 0.42;
    const truss = span * 0.84;
    ctx.strokeStyle = rgba(WHITE, 0.45);
    ctx.lineWidth = Math.max(2, 3 * sf);
    ctx.beginPath();
    ctx.moveTo(x0, top);
    ctx.lineTo(x0 + truss, top);
    ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < lamps; i++) {
      const u = i / (lamps - 1);
      const v = at(g, u * 0.8);
      const px = x0 + u * truss;
      const sway = Math.sin(t * (0.45 + i * 0.11) + i * 1.9) * 0.55;
      const tx = px + Math.tan(sway) * (floor - top);
      const half = (0.05 + v * 0.09) * (floor - top) * 0.5 + 8 * sf;
      const col = mix(g.c1, g.c2, (Math.sin(t * 0.3 + i) + 1) / 2);
      const gr = ctx.createLinearGradient(px, top, tx, floor);
      gr.addColorStop(0, rgba(mix(col, WHITE, 0.5), 0.55 * (0.35 + v)));
      gr.addColorStop(1, rgba(col, 0.05 + v * 0.18));
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.moveTo(px - 3 * sf, top);
      ctx.lineTo(px + 3 * sf, top);
      ctx.lineTo(tx + half, floor);
      ctx.lineTo(tx - half, floor);
      ctx.closePath();
      ctx.fill();
      const pool = ctx.createRadialGradient(tx, floor, 0, tx, floor, half * 1.2);
      pool.addColorStop(0, rgba(mix(col, WHITE, 0.4), 0.55 * (0.3 + v)));
      pool.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = pool;
      ctx.beginPath();
      ctx.ellipse(tx, floor, half * 1.2, half * 0.3, 0, 0, TAU);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < lamps; i++) {
      const px = x0 + (i / (lamps - 1)) * truss;
      ctx.fillStyle = 'rgba(30,30,40,0.95)';
      rr(ctx, px - 8 * sf, top, 16 * sf, 14 * sf, 3 * sf);
      ctx.fill();
      ctx.fillStyle = rgba(mix(g.c1, WHITE, 0.7), 0.95);
      ctx.fillRect(px - 5 * sf, top + 10 * sf, 10 * sf, 3 * sf);
    }
  }

  /* 15 ── Candle Flames: a row of candles; flame height and flicker follow each band. */
  private candles(ctx: Ctx, g: G) {
    const { x, y, span, maxH, sf, t } = g;
    const n = 17;
    const base = y + maxH * 0.6;
    const x0 = x - span * 0.45;
    const step = (span * 0.9) / (n - 1);
    ctx.fillStyle = rgba(mix(g.c1, [8, 8, 12], 0.7), 0.9);
    rr(ctx, x0 - step * 0.6, base, span * 0.9 + step * 1.2, 8 * sf, 4 * sf);
    ctx.fill();
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const v = at(g, u * 0.9);
      const px = x0 + i * step;
      const bh = maxH * (0.3 + hash(i + 2) * 0.35);
      const bw = Math.max(8, step * 0.38);
      const wax = ctx.createLinearGradient(px - bw / 2, 0, px + bw / 2, 0);
      wax.addColorStop(0, 'rgba(210,205,190,0.95)');
      wax.addColorStop(0.45, 'rgba(250,246,232,0.98)');
      wax.addColorStop(1, 'rgba(170,164,150,0.95)');
      ctx.fillStyle = wax;
      rr(ctx, px - bw / 2, base - bh, bw, bh, 3 * sf);
      ctx.fill();
      const fh = maxH * (0.14 + v * 0.62);
      const fw = Math.max(5, bw * (0.55 + v * 0.25));
      const sway = Math.sin(t * 9 + i * 3.1) * v * 5 * sf + Math.sin(t * 3.7 + i) * 2 * sf;
      const topY = base - bh - 6 * sf;
      const col = mix(g.c1, g.c2, u);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const halo = ctx.createRadialGradient(px, topY - fh * 0.4, 0, px, topY - fh * 0.4, fh * 1.4);
      halo.addColorStop(0, rgba(col, 0.32 * (0.3 + v)));
      halo.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = halo;
      ctx.fillRect(px - fh * 1.4, topY - fh * 1.9, fh * 2.8, fh * 2.8);
      ctx.restore();
      const flame = (scale: number, c: RGB, a: number) => {
        ctx.fillStyle = rgba(c, a);
        ctx.beginPath();
        ctx.moveTo(px, topY);
        ctx.bezierCurveTo(px - fw * scale, topY - fh * 0.2 * scale, px - fw * 0.45 * scale + sway * 0.4, topY - fh * 0.6 * scale, px + sway, topY - fh * scale);
        ctx.bezierCurveTo(px + fw * 0.45 * scale + sway * 0.4, topY - fh * 0.6 * scale, px + fw * scale, topY - fh * 0.2 * scale, px, topY);
        ctx.fill();
      };
      flame(1, col, 0.9);
      flame(0.62, mix(col, WHITE, 0.6), 0.95);
      flame(0.3, [255, 255, 255], 0.95);
      ctx.strokeStyle = 'rgba(30,30,30,0.9)';
      ctx.lineWidth = Math.max(1, 1.5 * sf);
      ctx.beginPath();
      ctx.moveTo(px, base - bh);
      ctx.lineTo(px, topY + 1);
      ctx.stroke();
    }
  }

  /* 16 ── Gear Train: five meshing gears; each swells with its band and they all keep turning together. */
  private gears(ctx: Ctx, g: G) {
    const { x, y, span, maxH, sf, t } = g;
    const n = 5;
    const teeth = [12, 16, 10, 18, 14];
    const rad: number[] = [];
    for (let i = 0; i < n; i++) rad.push(maxH * (0.34 + at(g, (i / n) * 0.8) * 0.3));
    const tooth = maxH * 0.075;
    const centers: number[] = [0];
    for (let i = 1; i < n; i++) centers.push(centers[i - 1] + rad[i - 1] + rad[i] - tooth * 0.55);
    const total = centers[n - 1];
    const k = Math.min(1, (span * 0.9) / (total + rad[0] + rad[n - 1]));
    const sx = x - (total * k) / 2;
    for (let i = 0; i < n; i++) {
      const cx = sx + centers[i] * k;
      const cy = y;
      const r = rad[i] * k;
      const tt = tooth * k;
      const dir = i % 2 ? -1 : 1;
      const rot = dir * t * 1.1 * (12 / teeth[i]) + (i % 2 ? Math.PI / teeth[i] : 0);
      const u = i / (n - 1);
      const col = mix(g.c1, g.c2, u);
      const T = teeth[i];
      ctx.beginPath();
      for (let j = 0; j < T; j++) {
        const a = rot + (j / T) * TAU;
        const w = TAU / T;
        const p = [
          [a - w * 0.5, r],
          [a - w * 0.22, r + tt],
          [a + w * 0.22, r + tt],
          [a + w * 0.5, r],
        ];
        for (let q = 0; q < 4; q++) {
          const px = cx + Math.cos(p[q][0]) * p[q][1];
          const py = cy + Math.sin(p[q][0]) * p[q][1];
          if (j === 0 && q === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
      }
      ctx.closePath();
      const gr = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r + tt);
      gr.addColorStop(0, rgba(mix(col, WHITE, 0.25), 0.45));
      gr.addColorStop(1, rgba(col, 0.9));
      ctx.fillStyle = gr;
      ctx.fill();
      ctx.strokeStyle = rgba(mix(col, WHITE, 0.5), 0.9);
      ctx.lineWidth = Math.max(1.2, 2 * sf);
      ctx.stroke();
      ctx.strokeStyle = rgba(mix(col, WHITE, 0.4), 0.6);
      ctx.lineWidth = Math.max(2, 4 * sf);
      for (let s = 0; s < 3; s++) {
        const a = rot + (s / 3) * TAU;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r * 0.2, cy + Math.sin(a) * r * 0.2);
        ctx.lineTo(cx + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.78);
        ctx.stroke();
      }
      ctx.strokeStyle = rgba(mix(col, WHITE, 0.4), 0.5);
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.78, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = 'rgba(10,10,16,0.95)';
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.14, 0, TAU);
      ctx.fill();
    }
  }

  /* 17 ── Iris Eye: bass dilates the pupil, the fibres of the iris are the spectrum, it blinks now and then. */
  private iris(ctx: Ctx, g: G) {
    const { x, y, R, sf, t } = g;
    const ew = R * 1.9;
    const eh = R * 1.0;
    const blink = (() => {
      const p = fract(t / 5.3);
      return p < 0.045 ? Math.sin((p / 0.045) * Math.PI) : 0;
    })();
    const lid = eh * (1 - blink * 0.94);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x - ew, y);
    ctx.quadraticCurveTo(x, y - lid * 2, x + ew, y);
    ctx.quadraticCurveTo(x, y + lid * 2, x - ew, y);
    ctx.closePath();
    ctx.fillStyle = 'rgba(245,245,248,0.96)';
    ctx.fill();
    ctx.clip();
    const ir = R * 0.82;
    const gx = x + Math.sin(t * 0.6) * R * 0.18;
    const gy = y + Math.cos(t * 0.45) * R * 0.05;
    const base = ctx.createRadialGradient(gx, gy, ir * 0.2, gx, gy, ir);
    base.addColorStop(0, rgba(mix(g.c1, WHITE, 0.2), 1));
    base.addColorStop(0.8, rgba(g.c1, 1));
    base.addColorStop(1, rgba(mix(g.c2, [0, 0, 0], 0.6), 1));
    ctx.fillStyle = base;
    ctx.beginPath();
    ctx.arc(gx, gy, ir, 0, TAU);
    ctx.fill();
    const pr = R * (0.2 + g.bass * 0.2 + g.kick * 0.08);
    const fibres = 120;
    for (let i = 0; i < fibres; i++) {
      const a = (i / fibres) * TAU;
      const f = Math.abs(((i / fibres) * 2) % 2 - 1);
      const v = at(g, f * 0.9);
      const r1 = pr * 1.05;
      const r2 = r1 + (ir - r1) * (0.5 + v * 0.5);
      ctx.strokeStyle = rgba(mix(g.c2, WHITE, 0.3 + hash(i) * 0.3), 0.18 + v * 0.55);
      ctx.lineWidth = Math.max(0.8, (0.8 + hash(i + 4)) * sf);
      ctx.beginPath();
      ctx.moveTo(gx + Math.cos(a) * r1, gy + Math.sin(a) * r1);
      ctx.lineTo(gx + Math.cos(a + Math.sin(i) * 0.04) * r2, gy + Math.sin(a + Math.sin(i) * 0.04) * r2);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = Math.max(2, 4 * sf);
    ctx.beginPath();
    ctx.arc(gx, gy, ir, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = 'rgba(4,4,8,1)';
    ctx.beginPath();
    ctx.arc(gx, gy, pr, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.ellipse(gx - ir * 0.3, gy - ir * 0.3, ir * 0.14, ir * 0.1, -0.5, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = rgba(mix(g.c2, WHITE, 0.25), 0.9);
    ctx.lineWidth = Math.max(2, 4 * sf);
    ctx.beginPath();
    ctx.moveTo(x - ew, y);
    ctx.quadraticCurveTo(x, y - lid * 2, x + ew, y);
    ctx.quadraticCurveTo(x, y + lid * 2, x - ew, y);
    ctx.stroke();
    // lashes
    ctx.lineWidth = Math.max(1.5, 2.5 * sf);
    for (let i = 0; i < 13; i++) {
      const u = (i + 1) / 14;
      const px = x - ew + u * ew * 2;
      const py = y - lid * 2 * 2 * u * (1 - u);
      const a = -Math.PI / 2 + (u - 0.5) * 1.2;
      const l = R * (0.16 + at(g, u * 0.9) * 0.18);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l);
      ctx.stroke();
    }
  }

  /* 18 ── Bird Formation: a V of birds; the wings of each beat harder when its band is loud. */
  private birds(ctx: Ctx, g: G) {
    const { x, y, span, maxH, sf, t } = g;
    const pairs = 8;
    const dxs = span * 0.075;
    const dys = maxH * 0.13;
    const drawBird = (bx: number, by: number, size: number, flap: number, col: RGB, a: number) => {
      const wing = size;
      const lift = Math.sin(flap) * wing * 0.55; // + = tips up, - = tips down
      ctx.strokeStyle = rgba(col, a);
      ctx.lineWidth = Math.max(1.6, size * 0.16);
      ctx.beginPath();
      ctx.moveTo(bx - wing, by - lift);
      ctx.quadraticCurveTo(bx - wing * 0.5, by - lift * 0.9 - wing * 0.3, bx, by + wing * 0.12);
      ctx.quadraticCurveTo(bx + wing * 0.5, by - lift * 0.9 - wing * 0.3, bx + wing, by - lift);
      ctx.stroke();
    };
    const drift = Math.sin(t * 0.4) * maxH * 0.05;
    const cy = y - maxH * 0.15 + drift;
    for (let k = 0; k < pairs; k++) {
      for (const side of k === 0 ? [0] : [-1, 1]) {
        const v = at(g, (k / pairs) * 0.85 + (side > 0 ? 0.05 : 0));
        const bob = Math.sin(t * 1.4 + k * 0.6 + side) * 5 * sf;
        const size = maxH * (0.15 + v * 0.24);
        const col = mix(g.c1, g.c2, k / pairs);
        drawBird(x + side * k * dxs, cy + k * dys + bob, size, t * 6 + k * 0.5 + (side > 0 ? 0.7 : 0), col, 0.5 + v * 0.5);
      }
    }
    // far flock
    for (let i = 0; i < 12; i++) {
      const px = x - span * 0.45 + fract(t * 0.02 + hash(i * 2)) * span * 0.9;
      const py = y - maxH * 0.8 + hash(i * 5 + 1) * maxH * 0.4;
      drawBird(px, py, maxH * 0.06, t * 7 + i, mix(g.c1, WHITE, 0.4), 0.35);
    }
  }

  /* 19 ── Hourglass Sand: the sand runs down and the pile below draws the spectrum. */
  private hourglass(ctx: Ctx, g: G) {
    const { x, y, maxH, sf, t } = g;
    const H = maxH * 1.5;
    const W = maxH * 0.62;
    const top = y - H / 2;
    const bot = y + H / 2;
    const neck = Math.max(3, 5 * sf);
    const glass = () => {
      ctx.beginPath();
      ctx.moveTo(x - W, top);
      ctx.bezierCurveTo(x - W, top + H * 0.3, x - neck, y - H * 0.08, x - neck, y);
      ctx.bezierCurveTo(x - neck, y + H * 0.08, x - W, bot - H * 0.3, x - W, bot);
      ctx.lineTo(x + W, bot);
      ctx.bezierCurveTo(x + W, bot - H * 0.3, x + neck, y + H * 0.08, x + neck, y);
      ctx.bezierCurveTo(x + neck, y - H * 0.08, x + W, top + H * 0.3, x + W, top);
      ctx.closePath();
    };
    const cycle = 22;
    const p = fract(t / cycle);
    const upper = 1 - p;
    ctx.save();
    glass();
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fill();
    ctx.clip();
    const sand = (y0: number, y1: number) => {
      const gr = ctx.createLinearGradient(0, y0, 0, y1);
      gr.addColorStop(0, rgba(mix(g.c1, WHITE, 0.4), 0.95));
      gr.addColorStop(1, rgba(g.c2, 0.95));
      return gr;
    };
    // upper sand with a little funnel dip
    const surf = top + (H / 2 - 4) * (1 - upper) + H * 0.04;
    ctx.fillStyle = sand(surf, y);
    ctx.beginPath();
    ctx.moveTo(x - W, y);
    ctx.lineTo(x - W, surf);
    for (let i = 0; i <= 20; i++) {
      const u = i / 20;
      ctx.lineTo(x - W + u * W * 2, surf + Math.sin(u * Math.PI) * H * 0.035 * (upper > 0.02 ? 1 : 0));
    }
    ctx.lineTo(x + W, y);
    ctx.closePath();
    ctx.fill();
    // lower pile follows the bins
    const pile = H * 0.46 * (0.15 + p * 0.85);
    ctx.fillStyle = sand(bot - pile, bot);
    ctx.beginPath();
    ctx.moveTo(x - W, bot);
    for (let i = 0; i <= 60; i++) {
      const u = i / 60;
      const cone = Math.max(0, 1 - Math.abs(u - 0.5) * 1.6);
      const bin = at(g, 0.05 + Math.abs(u - 0.5) * 2 * 0.85);
      ctx.lineTo(x - W + u * W * 2, bot - pile * (0.25 + cone * 0.75) * (0.55 + bin * 0.75));
    }
    ctx.lineTo(x + W, bot);
    ctx.closePath();
    ctx.fill();
    // falling stream
    ctx.fillStyle = rgba(mix(g.c1, WHITE, 0.5), 0.95);
    if (upper > 0.02) ctx.fillRect(x - neck * 0.35, y - H * 0.02, neck * 0.7, bot - pile - y + H * 0.02);
    for (let i = 0; i < 14; i++) {
      const q = fract(t * 1.3 + i / 14);
      ctx.fillStyle = rgba(WHITE, 0.8);
      ctx.fillRect(x + (hash(i) - 0.5) * neck * 2, y + q * (bot - pile - y), Math.max(1, 1.6 * sf), Math.max(1, 1.6 * sf));
    }
    ctx.restore();
    glass();
    ctx.strokeStyle = rgba(mix(g.c1, WHITE, 0.55), 0.85);
    ctx.lineWidth = Math.max(2, 3 * sf);
    ctx.stroke();
    for (const yy of [top - 6 * sf, bot]) {
      ctx.fillStyle = rgba(mix(g.c2, [20, 20, 28], 0.4), 0.95);
      rr(ctx, x - W - 10 * sf, yy, W * 2 + 20 * sf, 8 * sf, 3 * sf);
      ctx.fill();
    }
  }

  /* 20 ── Zen Garden: a rake draws rings round stones and waves in the sand, driven by the bins. */
  private zen(ctx: Ctx, g: G) {
    const { x, y, span, maxH, sf, t } = g;
    const w = span * 0.8;
    const h = maxH * 1.5;
    const x0 = x - w / 2;
    const y0 = y - h / 2;
    const sandCol = mix(g.c1, WHITE, 0.72);
    const dark = mix(g.c1, [20, 16, 12], 0.55);
    ctx.fillStyle = rgba(mix(g.c2, [14, 10, 8], 0.75), 0.95);
    rr(ctx, x0 - 10 * sf, y0 - 10 * sf, w + 20 * sf, h + 20 * sf, 10 * sf);
    ctx.fill();
    ctx.fillStyle = rgba(sandCol, 0.95);
    rr(ctx, x0, y0, w, h, 6 * sf);
    ctx.fill();
    ctx.save();
    rr(ctx, x0, y0, w, h, 6 * sf);
    ctx.clip();
    const stones = [
      { u: 0.24, v: 0.5, r: h * 0.13, k: 0 },
      { u: 0.62, v: 0.34, r: h * 0.1, k: 1 },
      { u: 0.78, v: 0.7, r: h * 0.075, k: 2 },
    ];
    // straight rake lines
    const lines = 22;
    for (let i = 0; i < lines; i++) {
      const u = i / (lines - 1);
      const ly = y0 + u * h;
      const v = at(g, u * 0.9);
      ctx.strokeStyle = rgba(dark, 0.18 + v * 0.3);
      ctx.lineWidth = Math.max(1, 1.5 * sf);
      ctx.beginPath();
      for (let s = 0; s <= 90; s++) {
        const q = s / 90;
        const px = x0 + q * w;
        const dy = Math.sin(q * 9 + t * 0.35 + i * 0.3) * (2 + v * 10) * sf;
        if (s === 0) ctx.moveTo(px, ly + dy);
        else ctx.lineTo(px, ly + dy);
      }
      ctx.stroke();
    }
    // rings around stones
    for (const st of stones) {
      const cx = x0 + st.u * w;
      const cy = y0 + st.v * h;
      const rings = 6;
      ctx.fillStyle = rgba(sandCol, 1);
      ctx.beginPath();
      ctx.arc(cx, cy, st.r * (1.25 + rings * 0.42), 0, TAU);
      ctx.fill();
      for (let k = 0; k < rings; k++) {
        const v = at(g, (k / rings) * 0.7 + st.k * 0.1);
        const r0 = st.r * (1.4 + k * 0.42);
        ctx.strokeStyle = rgba(dark, 0.3 + v * 0.45);
        ctx.lineWidth = Math.max(1, (1.4 + v * 1.8) * sf);
        ctx.beginPath();
        for (let s = 0; s <= 80; s++) {
          const a = (s / 80) * TAU;
          const rr0 = r0 + Math.sin(a * (4 + k) + t * (0.5 + k * 0.1)) * v * st.r * 0.12;
          const px = cx + Math.cos(a) * rr0;
          const py = cy + Math.sin(a) * rr0;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
    for (const st of stones) {
      const cx = x0 + st.u * w;
      const cy = y0 + st.v * h;
      const sr = st.r * (1 + g.bass * 0.05 + g.kick * 0.04);
      const gr = ctx.createRadialGradient(cx - sr * 0.3, cy - sr * 0.4, sr * 0.1, cx, cy, sr);
      gr.addColorStop(0, rgba(mix(g.c2, WHITE, 0.25), 1));
      gr.addColorStop(1, rgba(mix(g.c2, [8, 8, 12], 0.8), 1));
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(cx + sr * 0.25, cy + sr * 0.85, sr * 1.0, sr * 0.28, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.ellipse(cx, cy, sr * 1.05, sr * 0.85, 0.2, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
}
