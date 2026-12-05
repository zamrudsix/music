import {
  TAU,
  clamp01,
  colOf,
  dot,
  fract,
  glow,
  hash,
  registerParticlePresets,
  rgba,
  type Ctx,
  type E,
  type Fn,
  type RGB,
} from './uniqueParticles';

/**
 * 20 more particle presets (confetti, butterflies, koi, fireworks, coins, bats, notes …).
 * Same contract as uniqueParticles.ts: each particle is a pure function of (song clock, index) with its own
 * motion law; audio only changes size / brightness / reach, never speed.
 */
export const EXTRA_PARTICLE_PRESETS = [
  'Confetti Pop',
  'Butterflies',
  'Bouncing Balls',
  'Paper Planes',
  'Koi Swarm',
  'Neon Snakes',
  'Window Drops',
  'Hanging Pendulums',
  'Bat Flock',
  'Musical Notes',
  'Feather Fall',
  'Paint Splatter',
  'Radar Blips',
  'Coin Rain',
  'Static Arcs',
  'Fireworks Show',
  'Cloud Puffs',
  'Whirlpool Drain',
  'Wind Streaks',
  'Diamond Glints',
] as const;

const PALETTES: Record<string, string[]> = {
  'Confetti Pop': ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93', '#ff9f1c'],
  Butterflies: ['#ff9ad5', '#ffd166', '#7bdff2', '#b8a1ff', '#ffa94d'],
  'Bouncing Balls': ['#ff5d8f', '#ffd93d', '#4cc9f0', '#80ed99', '#b388ff'],
  'Paper Planes': ['#ffffff', '#e8f0ff', '#ffe9c7', '#d6e4ff'],
  'Koi Swarm': ['#ff7b1c', '#fff4e6', '#e63946', '#ffb703', '#f8f9fa'],
  'Neon Snakes': ['#39ff14', '#00f5ff', '#ff2bd6', '#fff200'],
  'Window Drops': ['#a8d8ff', '#cfe8ff', '#8fc4ff', '#e3f2ff'],
  'Hanging Pendulums': ['#00f5d4', '#f72585', '#fee440', '#4cc9f0'],
  'Bat Flock': ['#8e5bd6', '#b68cf0', '#6d3fa0', '#a678e8'],
  'Musical Notes': ['#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#f78c6b'],
  'Feather Fall': ['#ffffff', '#fdf0e0', '#f3d9c4', '#e9ecff'],
  'Paint Splatter': ['#ff006e', '#fb5607', '#ffbe0b', '#8338ec', '#3a86ff'],
  'Radar Blips': ['#39ff6a', '#7dffa6', '#b8ffd0', '#00d84a'],
  'Coin Rain': ['#ffd700', '#ffc300', '#ffe066', '#f4a300'],
  'Static Arcs': ['#9ad0ff', '#c8e6ff', '#7aa8ff', '#ffffff'],
  'Fireworks Show': ['#ff4d6d', '#ffd60a', '#4cc9f0', '#80ffdb', '#c77dff'],
  'Cloud Puffs': ['#ffffff', '#e6ecf7', '#cfd9ee', '#f4f6fb'],
  'Whirlpool Drain': ['#00b4d8', '#48cae4', '#90e0ef', '#0077b6'],
  'Wind Streaks': ['#e0f2ff', '#bfe3ff', '#ffffff', '#c9d6ff'],
  'Diamond Glints': ['#b9f2ff', '#ffffff', '#d6c8ff', '#fff3b0'],
};

const mixc = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const WHITE: RGB = [255, 255, 255];

/** a few smooth paths shared by creatures: Lissajous curve with slow drift */
function liss(e: E, i: number, t: number, speed = 1) {
  const a = hash(i), b = hash(i + 1), c = hash(i + 2), d = hash(i + 3);
  const x = e.W * (0.5 + 0.47 * Math.sin(t * 0.11 * speed * (0.6 + c) + a * 40) * Math.cos(t * 0.05 * speed + d * 9));
  const y = e.H * (0.5 + 0.42 * Math.sin(t * 0.14 * speed * (0.6 + d) + b * 40));
  return { x, y };
}

const PRESETS: Record<string, Fn> = {
  /* streamers shot from the bottom corners, tumbling under gravity */
  'Confetti Pop': (ctx, e, i) => {
    const a = hash(i), b = hash(i + 1), c = hash(i + 2), d = hash(i + 3);
    const dur = 2.1;
    const p = fract(e.t / (dur * 1.5) + a * 0.9);
    const tt = p * dur * 1.5;
    const left = i % 2 === 0;
    const ang = (36 + b * 46) * (Math.PI / 180);
    const sp = e.H * (0.9 + c * 0.85);
    const ox = left ? -10 * e.sf : e.W + 10 * e.sf;
    const vx = Math.cos(ang) * sp * (left ? 1 : -1);
    const vy = Math.sin(ang) * sp;
    const x = ox + vx * tt + Math.sin(tt * 5 + d * 9) * 12 * e.sf;
    const y = e.H + 10 * e.sf - vy * tt + 0.5 * e.H * 1.7 * tt * tt;
    if (y > e.H + 30 * e.sf || tt > dur) return;
    const flip = Math.cos(tt * (6 + c * 5) + d * 6);
    const s = e.size * (0.9 + b * 0.9) * (1 + e.treble * 0.3);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tt * (b - 0.5) * 9 + d * 6);
    ctx.fillStyle = rgba(colOf(e, i), (1 - clamp01((tt / dur - 0.8) * 5)) * e.op);
    ctx.fillRect(-s, -s * 0.45 * Math.max(0.15, Math.abs(flip)), s * 2, s * 0.9 * Math.max(0.15, Math.abs(flip)));
    ctx.restore();
  },

  /* fluttering along lazy curves, wings opening and closing */
  Butterflies: (ctx, e, i) => {
    if (i % 2) return;
    const a = hash(i), b = hash(i + 1), c = hash(i + 2);
    const p0 = liss(e, i, e.t);
    const p1 = liss(e, i, e.t + 0.1);
    const hx = p1.x - p0.x;
    const hy = p1.y - p0.y;
    const bob = Math.sin(e.t * 3.1 + a * 9) * 7 * e.sf;
    const flap = Math.abs(Math.cos(e.t * (7 + c * 4) + a * 6));
    const s = e.size * (1.3 + b * 0.9) * (1 + e.mid * 0.3);
    const col = colOf(e, i);
    ctx.save();
    ctx.translate(p0.x, p0.y + bob);
    ctx.rotate(Math.atan2(hy, hx) + Math.PI / 2);
    for (const side of [-1, 1]) {
      ctx.fillStyle = rgba(col, 0.85 * e.op);
      ctx.beginPath();
      ctx.ellipse(side * s * 0.75 * flap, -s * 0.35, s * 0.95 * Math.max(0.12, flap), s * 0.8, side * 0.35, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgba(mixc(col, WHITE, 0.45), 0.8 * e.op);
      ctx.beginPath();
      ctx.ellipse(side * s * 0.5 * flap, s * 0.5, s * 0.6 * Math.max(0.12, flap), s * 0.5, -side * 0.3, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = rgba([30, 25, 40], 0.9 * e.op);
    ctx.lineWidth = Math.max(1, s * 0.16);
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.9);
    ctx.lineTo(0, s * 0.9);
    ctx.stroke();
    ctx.restore();
  },

  /* balls that fall, squash on the floor and bounce back up */
  'Bouncing Balls': (ctx, e, i) => {
    const a = hash(i), b = hash(i + 1), c = hash(i + 2);
    const floor = e.H * 0.94;
    const amp = e.H * (0.25 + b * 0.55) * (1 + e.bass * 0.35);
    const p = fract(e.t * (0.28 + c * 0.25) + a);
    const h = 4 * p * (1 - p);
    const x = a * e.W + Math.sin(e.t * 0.15 + b * 20) * 30 * e.sf;
    const r = e.size * (1.1 + c * 1.3);
    const sq = h < 0.07 ? 1 - h / 0.07 : 0;
    const y = floor - r - amp * h;
    ctx.fillStyle = rgba([0, 0, 0], 0.28 * (1 - h) * e.op);
    ctx.beginPath();
    ctx.ellipse(x, floor + r * 0.3, r * (1.1 - h * 0.5), r * 0.25, 0, 0, TAU);
    ctx.fill();
    const col = colOf(e, i);
    ctx.save();
    ctx.translate(x, y + sq * r * 0.3);
    ctx.scale(1 + sq * 0.35, 1 - sq * 0.3);
    const gr = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
    gr.addColorStop(0, rgba(mixc(col, WHITE, 0.65), e.op));
    gr.addColorStop(1, rgba(col, e.op));
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fill();
    ctx.restore();
  },

  /* folded darts gliding diagonally on a gentle wave */
  'Paper Planes': (ctx, e, i) => {
    const a = hash(i), b = hash(i + 1), c = hash(i + 2);
    const p = fract(e.t * (0.03 + c * 0.03) + a);
    const x = -60 * e.sf + p * (e.W + 120 * e.sf);
    const base = e.H * (0.85 - p * 0.6) + (b - 0.5) * e.H * 0.5;
    const y = base + Math.sin(p * 14 + a * 9) * 30 * e.sf;
    const dy = Math.cos(p * 14 + a * 9) * 30 * e.sf * 14 - e.H * 0.6;
    const ang = Math.atan2(dy / (e.W + 120 * e.sf), 1);
    const s = e.size * (1.6 + b * 1.4) * (1 + e.treble * 0.25);
    const col = colOf(e, i);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.fillStyle = rgba(col, 0.92 * e.op);
    ctx.beginPath();
    ctx.moveTo(s * 1.6, 0);
    ctx.lineTo(-s, -s * 0.8);
    ctx.lineTo(-s * 0.4, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = rgba(mixc(col, [90, 100, 130], 0.45), 0.92 * e.op);
    ctx.beginPath();
    ctx.moveTo(s * 1.6, 0);
    ctx.lineTo(-s, s * 0.8);
    ctx.lineTo(-s * 0.4, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  },

  /* fish whose bodies follow their own heads, tails wagging */
  'Koi Swarm': (ctx, e, i) => {
    if (i % 6) return;
    const id = i / 6;
    const s = e.size * (1.3 + hash(id + 4) * 0.8) * (1 + e.mid * 0.25);
    const col = colOf(e, id * 6);
    const col2 = colOf(e, id * 6 + 1);
    const segs = 9;
    const pts: Array<{ x: number; y: number }> = [];
    for (let k = 0; k < segs; k++) {
      const p = liss(e, id * 6, e.t - k * 0.22 + Math.sin(e.t * 2.5 - k * 0.7) * 0.06, 1.5);
      pts.push(p);
    }
    for (let k = segs - 1; k >= 0; k--) {
      const u = k / (segs - 1);
      const r = s * (1.05 - u * 0.75) * (k === 0 ? 0.9 : 1);
      dot(ctx, pts[k].x, pts[k].y, r, k % 3 === 1 ? col2 : col, 0.88 * e.op);
    }
    const t0 = pts[segs - 1];
    const t1 = pts[segs - 2];
    const ang = Math.atan2(t0.y - t1.y, t0.x - t1.x) + Math.sin(e.t * 6 + id) * 0.35;
    ctx.fillStyle = rgba(col, 0.6 * e.op);
    ctx.beginPath();
    ctx.moveTo(t0.x, t0.y);
    ctx.lineTo(t0.x + Math.cos(ang + 0.5) * s * 1.9, t0.y + Math.sin(ang + 0.5) * s * 1.9);
    ctx.lineTo(t0.x + Math.cos(ang - 0.5) * s * 1.9, t0.y + Math.sin(ang - 0.5) * s * 1.9);
    ctx.closePath();
    ctx.fill();
    dot(ctx, pts[0].x, pts[0].y, s * 0.18, [20, 20, 30], e.op);
  },

  /* glowing worms, each segment dimmer than the one in front */
  'Neon Snakes': (ctx, e, i) => {
    if (i % 8) return;
    const id = i / 8;
    const segs = 16;
    const col = colOf(e, id * 8);
    const w = e.size * (0.9 + hash(id + 2) * 0.7) * (1 + e.treble * 0.4);
    let prev = liss(e, id * 8, e.t, 3.2);
    for (let k = 1; k < segs; k++) {
      const p = liss(e, id * 8, e.t - k * 0.09, 3.2);
      const f = 1 - k / segs;
      ctx.strokeStyle = rgba(col, f * 0.9 * e.op);
      ctx.lineWidth = Math.max(1, w * (0.35 + f * 0.9));
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      prev = p;
    }
    glow(ctx, liss(e, id * 8, e.t, 3.2).x, liss(e, id * 8, e.t, 3.2).y, w * 0.8, mixc(col, WHITE, 0.5), 0.9 * e.op);
  },

  /* raindrops on a window: slide, stall, slide again, leaving a wet trail */
  'Window Drops': (ctx, e, i) => {
    const a = hash(i), b = hash(i + 1), c = hash(i + 2), d = hash(i + 3);
    const p = fract(e.t * (0.025 + 0.03 * c) + a);
    const g = p + 0.02 * Math.sin(p * 40 + d * 6.28);
    const x = b * e.W + Math.sin(p * 20 + d * 6) * 5 * e.sf;
    const y = -20 * e.sf + g * (e.H + 40 * e.sf);
    const r = e.size * (0.55 + c * 0.9) * (1 + e.bass * 0.3);
    const col = colOf(e, i);
    const trail = r * (6 + c * 14);
    const tr = ctx.createLinearGradient(0, y - trail, 0, y);
    tr.addColorStop(0, rgba(col, 0));
    tr.addColorStop(1, rgba(col, 0.28 * e.op));
    ctx.strokeStyle = tr;
    ctx.lineWidth = Math.max(1, r * 0.5);
    ctx.beginPath();
    ctx.moveTo(x, y - trail);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.fillStyle = rgba(col, 0.55 * e.op);
    ctx.beginPath();
    ctx.moveTo(x, y - r * 1.9);
    ctx.quadraticCurveTo(x + r * 1.1, y - r * 0.2, x, y + r);
    ctx.quadraticCurveTo(x - r * 1.1, y - r * 0.2, x, y - r * 1.9);
    ctx.fill();
    dot(ctx, x - r * 0.3, y - r * 0.2, r * 0.22, WHITE, 0.85 * e.op);
  },

  /* bobs on strings of different lengths: a pendulum wave that drifts in and out of sync */
  'Hanging Pendulums': (ctx, e, i) => {
    const n = Math.max(4, e.n);
    const u = (i + 0.5) / n;
    const len = e.H * (0.18 + hash(i + 7) * 0.66);
    const w = 1.4 / Math.sqrt(len / e.H + 0.05);
    const ang = Math.sin(e.t * w * 0.9 + hash(i) * 0.6) * (0.28 + e.drive * 0.45);
    const px = u * e.W;
    const bx = px + Math.sin(ang) * len;
    const by = Math.cos(ang) * len;
    const col = colOf(e, i);
    ctx.strokeStyle = rgba(col, 0.28 * e.op);
    ctx.lineWidth = Math.max(1, e.sf);
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(bx, by);
    ctx.stroke();
    glow(ctx, bx, by, e.size * (0.7 + hash(i + 2) * 0.7) * (1 + e.drive * 0.5), col, 0.95 * e.op);
  },

  /* silhouettes flapping across the sky in loose flocks */
  'Bat Flock': (ctx, e, i) => {
    const a = hash(i), b = hash(i + 1), c = hash(i + 2);
    const p = fract(e.t * (0.05 + c * 0.04) + a);
    const dir = i % 3 === 0 ? -1 : 1;
    const x = dir > 0 ? -40 * e.sf + p * (e.W + 80 * e.sf) : e.W + 40 * e.sf - p * (e.W + 80 * e.sf);
    const y = b * e.H * 0.9 + Math.sin(p * 20 + a * 9) * 36 * e.sf + Math.sin(e.t * 1.7 + i) * 6 * e.sf;
    const flap = Math.sin(e.t * (10 + c * 4) + a * 9);
    const s = e.size * (1.2 + c * 1.1) * (1 + e.mid * 0.3);
    const col = colOf(e, i);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir, 1);
    ctx.fillStyle = rgba(col, 0.9 * e.op);
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.2);
    ctx.quadraticCurveTo(s * 0.8, -s * (0.7 + flap * 0.8), s * 2.1, -s * flap * 0.5);
    ctx.quadraticCurveTo(s * 1.5, s * 0.15, s * 1.15, s * 0.05);
    ctx.quadraticCurveTo(s * 0.8, s * 0.35, s * 0.5, s * 0.1);
    ctx.quadraticCurveTo(s * 0.2, s * 0.35, 0, s * 0.3);
    ctx.quadraticCurveTo(-s * 0.2, s * 0.35, -s * 0.5, s * 0.1);
    ctx.quadraticCurveTo(-s * 0.8, s * 0.35, -s * 1.15, s * 0.05);
    ctx.quadraticCurveTo(-s * 1.5, s * 0.15, -s * 2.1, -s * flap * 0.5);
    ctx.quadraticCurveTo(-s * 0.8, -s * (0.7 + flap * 0.8), 0, -s * 0.2);
    ctx.fill();
    ctx.fillStyle = rgba([255, 230, 120], 0.9 * e.op);
    ctx.fillRect(-s * 0.2, -s * 0.15, s * 0.1, s * 0.1);
    ctx.fillRect(s * 0.1, -s * 0.15, s * 0.1, s * 0.1);
    ctx.restore();
  },

  /* little notes rising and swaying, each with its own glyph */
  'Musical Notes': (ctx, e, i) => {
    const a = hash(i), b = hash(i + 1), c = hash(i + 2), d = hash(i + 3);
    const p = fract(e.t * (0.04 + c * 0.04) + a);
    const x = b * e.W + Math.sin(p * 9 + d * 6.28) * 36 * e.sf;
    const y = e.H + 30 * e.sf - p * (e.H + 60 * e.sf);
    const s = e.size * (1.4 + c * 1.2) * (1 + e.bass * 0.35);
    const al = Math.sin(p * Math.PI) * e.op;
    const col = colOf(e, i);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(p * 9 + d * 6.28) * 0.25);
    ctx.fillStyle = rgba(col, al);
    ctx.strokeStyle = rgba(col, al);
    ctx.lineWidth = Math.max(1.5, s * 0.17);
    const kind = Math.floor(d * 3);
    const head = (hx: number) => {
      ctx.beginPath();
      ctx.ellipse(hx, 0, s * 0.62, s * 0.44, -0.4, 0, TAU);
      ctx.fill();
    };
    if (kind === 2) {
      head(-s * 0.7);
      head(s * 0.7);
      ctx.beginPath();
      ctx.moveTo(-s * 0.2, 0);
      ctx.lineTo(-s * 0.2, -s * 2);
      ctx.moveTo(s * 1.2, 0);
      ctx.lineTo(s * 1.2, -s * 2.1);
      ctx.moveTo(-s * 0.2, -s * 2);
      ctx.lineTo(s * 1.2, -s * 2.1);
      ctx.stroke();
    } else {
      head(0);
      ctx.beginPath();
      ctx.moveTo(s * 0.5, 0);
      ctx.lineTo(s * 0.5, -s * 2);
      if (kind === 1) ctx.quadraticCurveTo(s * 1.4, -s * 1.5, s * 1.1, -s * 0.8);
      ctx.stroke();
    }
    ctx.restore();
  },

  /* feathers that swing like a pendulum as they fall */
  'Feather Fall': (ctx, e, i) => {
    const a = hash(i), b = hash(i + 1), c = hash(i + 2), d = hash(i + 3);
    const p = fract(e.t * (0.02 + c * 0.025) + a);
    const sw = Math.sin(p * 16 + d * 6.28);
    const x = b * e.W + sw * 60 * e.sf;
    const y = -30 * e.sf + p * (e.H + 60 * e.sf);
    const s = e.size * (2 + c * 1.6) * (1 + e.treble * 0.25);
    const col = colOf(e, i);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.cos(p * 16 + d * 6.28) * 0.7 + 0.3);
    ctx.fillStyle = rgba(col, 0.78 * e.op);
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.6);
    ctx.bezierCurveTo(s * 0.9, -s * 0.9, s * 0.8, s * 0.7, 0, s * 1.4);
    ctx.bezierCurveTo(-s * 0.6, s * 0.7, -s * 0.9, -s * 0.9, 0, -s * 1.6);
    ctx.fill();
    ctx.strokeStyle = rgba(mixc(col, [120, 110, 130], 0.55), 0.9 * e.op);
    ctx.lineWidth = Math.max(1, s * 0.07);
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.6);
    ctx.lineTo(0, s * 2.1);
    for (let k = 1; k < 6; k++) {
      const yy = -s * 1.4 + k * s * 0.52;
      ctx.moveTo(0, yy);
      ctx.lineTo(s * 0.6, yy - s * 0.3);
      ctx.moveTo(0, yy);
      ctx.lineTo(-s * 0.5, yy - s * 0.3);
    }
    ctx.stroke();
    ctx.restore();
  },

  /* paint hits the screen: blob, flying droplets, slow fade — then it lands somewhere else */
  'Paint Splatter': (ctx, e, i) => {
    const per = 14;
    const g = Math.floor(i / per);
    const k = i % per;
    const cyc = 4.6;
    const off = hash(g * 3.7);
    const q = e.t / cyc + off;
    const ci = Math.floor(q);
    const p = q - ci;
    const cx = (0.1 + hash(g * 7.1 + ci * 13.3) * 0.8) * e.W;
    const cy = (0.1 + hash(g * 5.3 + ci * 9.1) * 0.8) * e.H;
    const col = colOf(e, g * per + ci);
    const ease = 1 - Math.pow(1 - clamp01(p / 0.12), 3);
    const fade = 1 - clamp01((p - 0.6) / 0.4);
    if (fade <= 0) return;
    const s = e.size * (1 + e.bass * 0.4);
    if (k === 0) {
      dot(ctx, cx, cy, s * (4.2 + hash(g) * 2.5) * ease, col, 0.92 * fade * e.op);
      dot(ctx, cx - s * 0.6, cy - s * 0.6, s * 1.1 * ease, WHITE, 0.25 * fade * e.op);
      return;
    }
    const a = hash(g * 17 + k * 3 + ci) * TAU;
    const dist = s * (5 + hash(g * 11 + k * 7) * 16) * ease;
    const r = s * (0.5 + hash(g * 13 + k) * 1.5) * (1 - ease * 0.3);
    dot(ctx, cx + Math.cos(a) * dist, cy + Math.sin(a) * dist, r, col, 0.9 * fade * e.op);
  },

  /* a sweep passes over fixed contacts and lights them up, then they slowly fade */
  'Radar Blips': (ctx, e, i) => {
    const cx = e.W / 2;
    const cy = e.H / 2;
    const R = Math.min(e.W, e.H) * 0.48;
    const sweep = (e.t * 0.9) % TAU;
    if (i === 0) {
      ctx.strokeStyle = rgba(colOf(e, 0), 0.18 * e.op);
      ctx.lineWidth = Math.max(1, e.sf);
      for (let k = 1; k <= 4; k++) {
        ctx.beginPath();
        ctx.arc(cx, cy, (R * k) / 4, 0, TAU);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(cx - R, cy);
      ctx.lineTo(cx + R, cy);
      ctx.moveTo(cx, cy - R);
      ctx.lineTo(cx, cy + R);
      ctx.stroke();
      const gr = ctx.createConicGradient ? ctx.createConicGradient(sweep - 1.1, cx, cy) : null;
      if (gr) {
        gr.addColorStop(0, rgba(colOf(e, 0), 0));
        gr.addColorStop(0.17, rgba(colOf(e, 0), 0.35 * e.op));
        gr.addColorStop(0.1751, rgba(colOf(e, 0), 0));
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, TAU);
        ctx.fill();
      }
      ctx.strokeStyle = rgba(mixc(colOf(e, 0), WHITE, 0.4), 0.8 * e.op);
      ctx.lineWidth = Math.max(1.5, 2 * e.sf);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(sweep) * R, cy + Math.sin(sweep) * R);
      ctx.stroke();
    }
    const th = hash(i + 5) * TAU;
    const rad = Math.sqrt(hash(i + 6)) * R;
    const since = (((sweep - th) % TAU) + TAU) % TAU; // radians since the sweep passed
    const k = Math.exp(-since / 1.3);
    if (k < 0.03) return;
    glow(ctx, cx + Math.cos(th) * rad, cy + Math.sin(th) * rad, e.size * (0.6 + hash(i) * 0.6) * (1 + e.drive * 0.5), colOf(e, i), k * e.op);
  },

  /* coins tumbling down, flipping edge-on as they spin */
  'Coin Rain': (ctx, e, i) => {
    const a = hash(i), b = hash(i + 1), c = hash(i + 2), d = hash(i + 3);
    const p = fract(e.t * (0.07 + c * 0.05) + a);
    const x = b * e.W + Math.sin(p * 8 + d * 6) * 24 * e.sf;
    const y = -30 * e.sf + p * (e.H + 60 * e.sf);
    const flip = Math.cos(e.t * (4 + c * 3) + d * 9);
    const r = e.size * (1.2 + c * 0.9) * (1 + e.treble * 0.3);
    const w = Math.max(0.12, Math.abs(flip));
    const col = colOf(e, i);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(e.t * 1.3 + d * 6) * 0.3);
    ctx.fillStyle = rgba(mixc(col, [120, 70, 0], 0.4), 0.95 * e.op);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * w, r, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba(mixc(col, WHITE, flip > 0 ? 0.25 : 0.0), 0.95 * e.op);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * w * 0.82, r * 0.82, 0, 0, TAU);
    ctx.fill();
    if (w > 0.45) {
      ctx.strokeStyle = rgba(mixc(col, [120, 70, 0], 0.5), 0.8 * e.op);
      ctx.lineWidth = Math.max(1, r * 0.1);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * w * 0.5, r * 0.5, 0, 0, TAU);
      ctx.stroke();
    }
    if (flip > 0.92) dot(ctx, -r * w * 0.3, -r * 0.35, r * 0.2, WHITE, 0.9 * e.op);
    ctx.restore();
  },

  /* nodes drift and crackle with jagged bolts to their neighbour */
  'Static Arcs': (ctx, e, i) => {
    const node = (k: number) => ({
      x: hash(k) * e.W + Math.sin(e.t * 0.3 + k * 2.1) * 50 * e.sf,
      y: hash(k + 0.5) * e.H + Math.cos(e.t * 0.27 + k * 1.7) * 40 * e.sf,
    });
    const p = node(i);
    const q = node(i + 1);
    const col = colOf(e, i);
    glow(ctx, p.x, p.y, e.size * 0.5, col, 0.7 * e.op);
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const dist = Math.hypot(dx, dy);
    const reach = (190 + e.drive * 240) * e.sf;
    if (dist > reach) return;
    const slot = Math.floor(e.t * 16);
    if (hash(i * 3.1 + slot * 0.7) < 0.45) return;
    const segs = 8;
    const nx = -dy / dist;
    const ny = dx / dist;
    ctx.strokeStyle = rgba(mixc(col, WHITE, 0.5), (0.45 + 0.4 * (1 - dist / reach)) * e.op);
    ctx.lineWidth = Math.max(1, e.size * 0.22);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    for (let s = 1; s < segs; s++) {
      const u = s / segs;
      const j = (hash(i * 13 + s * 5 + slot) - 0.5) * 26 * e.sf;
      ctx.lineTo(p.x + dx * u + nx * j, p.y + dy * u + ny * j);
    }
    ctx.lineTo(q.x, q.y);
    ctx.stroke();
  },

  /* rockets climb, burst into sparks and the sparks sink under gravity */
  'Fireworks Show': (ctx, e, i) => {
    const per = 36;
    const g = Math.floor(i / per);
    const k = i % per;
    const cyc = 3.8;
    const q = e.t / cyc + hash(g * 4.3);
    const ci = Math.floor(q);
    const p = q - ci;
    const cx = (0.12 + hash(g * 6.1 + ci * 3.9) * 0.76) * e.W;
    const top = (0.15 + hash(g * 2.7 + ci * 8.3) * 0.35) * e.H;
    const col = colOf(e, g * per + ci);
    const rise = 0.32;
    if (p < rise) {
      if (k !== 0) return;
      const u = p / rise;
      const y = e.H - (e.H - top) * (1 - Math.pow(1 - u, 2));
      glow(ctx, cx + Math.sin(u * 14) * 3 * e.sf, y, e.size * 0.45, WHITE, 0.9 * e.op);
      ctx.strokeStyle = rgba(col, 0.4 * e.op);
      ctx.lineWidth = Math.max(1, e.sf * 1.5);
      ctx.beginPath();
      ctx.moveTo(cx, y);
      ctx.lineTo(cx, y + 22 * e.sf);
      ctx.stroke();
      return;
    }
    const u = (p - rise) / (1 - rise);
    const a = (k / per) * TAU + hash(g + ci) * 6;
    const sp = (110 + hash(g * 3 + k * 5) * 90 + e.bass * 80) * e.sf * 2.4;
    const ring = k % 2 ? 1 : 0.62;
    const tt = u * 1.2;
    const x = cx + Math.cos(a) * sp * ring * (1 - Math.pow(1 - clamp01(tt), 2));
    const y = top + Math.sin(a) * sp * ring * (1 - Math.pow(1 - clamp01(tt), 2)) + 130 * e.sf * tt * tt;
    const al = (1 - u) * (0.65 + 0.35 * Math.sin(u * 50 + k)) * e.op;
    ctx.strokeStyle = rgba(k % 5 === 0 ? WHITE : col, al * 0.5);
    ctx.lineWidth = Math.max(1, e.size * 0.12);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - Math.cos(a) * 9 * e.sf, y - Math.sin(a) * 9 * e.sf + 6 * e.sf * u);
    ctx.stroke();
    glow(ctx, x, y, e.size * 0.62 * (1 - u * 0.5), k % 5 === 0 ? WHITE : col, al);
  },

  /* big soft puffs sliding past at different depths */
  'Cloud Puffs': (ctx, e, i) => {
    if (i > 40) return;
    const a = hash(i), b = hash(i + 1), c = hash(i + 2);
    const depth = 0.4 + c * 0.9;
    const x = fract(e.t * 0.006 * depth + a) * (e.W + 500 * e.sf) - 250 * e.sf;
    const y = (0.05 + b * 0.8) * e.H + Math.sin(e.t * 0.2 + a * 9) * 8 * e.sf;
    const r = e.size * (3 + depth * 3.5) * (1 + e.bass * 0.1);
    const col = colOf(e, i);
    const al = (0.05 + depth * 0.06) * e.op;
    const lobes = [
      [0, 0, 1],
      [-0.8, 0.15, 0.72],
      [0.85, 0.12, 0.78],
      [0.25, -0.5, 0.65],
    ];
    for (const [ox, oy, s] of lobes) {
      const rr = r * s;
      const gr = ctx.createRadialGradient(x + ox * r, y + oy * r, 0, x + ox * r, y + oy * r, rr);
      gr.addColorStop(0, rgba(col, al * 1.6));
      gr.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(x + ox * r, y + oy * r, rr, 0, TAU);
      ctx.fill();
    }
  },

  /* water circling the drain: faster and smaller as it nears the middle */
  'Whirlpool Drain': (ctx, e, i) => {
    const a = hash(i), b = hash(i + 1), c = hash(i + 2);
    const p = fract(e.t * (0.05 + c * 0.03) + a);
    const R0 = Math.min(e.W, e.H) * (0.3 + b * 0.25);
    const rad = R0 * Math.pow(1 - p, 1.4);
    const ang = b * TAU + (1 - Math.pow(1 - p, 2.2)) * 11 + e.t * 0.15;
    const x = e.W / 2 + Math.cos(ang) * rad * 1.4;
    const y = e.H / 2 + Math.sin(ang) * rad * 0.62;
    const s = e.size * (0.45 + (1 - p) * 0.9 + c * 0.4) * (1 + e.bass * 0.4);
    const col = colOf(e, i);
    const al = Math.min(1, p * 8) * (1 - Math.pow(p, 6)) * e.op;
    ctx.strokeStyle = rgba(col, al * 0.35);
    ctx.lineWidth = Math.max(1, s * 0.6);
    ctx.beginPath();
    for (let k = 0; k < 5; k++) {
      const pp = Math.max(0, p - k * 0.012);
      const r2 = R0 * Math.pow(1 - pp, 1.4);
      const a2 = b * TAU + (1 - Math.pow(1 - pp, 2.2)) * 11 + e.t * 0.15;
      const xx = e.W / 2 + Math.cos(a2) * r2 * 1.4;
      const yy = e.H / 2 + Math.sin(a2) * r2 * 0.62;
      if (k === 0) ctx.moveTo(xx, yy);
      else ctx.lineTo(xx, yy);
    }
    ctx.stroke();
    dot(ctx, x, y, s, col, al);
  },

  /* long wisps of wind rushing sideways on curving lines */
  'Wind Streaks': (ctx, e, i) => {
    const a = hash(i), b = hash(i + 1), c = hash(i + 2);
    const len = (120 + c * 340) * e.sf * (1 + e.treble * 0.6);
    const speed = 0.09 + c * 0.1;
    const x = fract(e.t * speed + a) * (e.W + len * 2) - len;
    const baseY = b * e.H;
    const wave = (px: number) => baseY + Math.sin(px * 0.004 + a * 12) * 36 * e.sf + Math.sin(px * 0.011 + b * 9) * 10 * e.sf;
    const col = colOf(e, i);
    const gr = ctx.createLinearGradient(x - len, 0, x, 0);
    gr.addColorStop(0, rgba(col, 0));
    gr.addColorStop(1, rgba(col, 0.55 * e.op));
    ctx.strokeStyle = gr;
    ctx.lineWidth = Math.max(1, e.size * (0.12 + c * 0.18));
    ctx.beginPath();
    for (let s = 0; s <= 10; s++) {
      const px = x - len + (len * s) / 10;
      if (s === 0) ctx.moveTo(px, wave(px));
      else ctx.lineTo(px, wave(px));
    }
    ctx.stroke();
  },

  /* gems that catch the light: a cross-shaped glint blooms on each facet at its own time */
  'Diamond Glints': (ctx, e, i) => {
    const a = hash(i), b = hash(i + 1), c = hash(i + 2), d = hash(i + 3);
    const x = a * e.W + Math.sin(e.t * 0.12 + d * 20) * 24 * e.sf;
    const y = b * e.H + Math.cos(e.t * 0.1 + c * 20) * 18 * e.sf;
    const k = Math.pow(Math.max(0, Math.sin(e.t * (0.5 + c * 0.9) + d * TAU)), 6) * (0.55 + e.treble * 0.9);
    const s = e.size * (0.9 + c * 0.9);
    const col = colOf(e, i);
    ctx.fillStyle = rgba(col, (0.35 + k * 0.5) * e.op);
    ctx.beginPath();
    ctx.moveTo(x, y - s);
    ctx.lineTo(x + s * 0.85, y - s * 0.2);
    ctx.lineTo(x, y + s * 1.1);
    ctx.lineTo(x - s * 0.85, y - s * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba(WHITE, (0.3 + k * 0.6) * e.op);
    ctx.lineWidth = Math.max(1, s * 0.09);
    ctx.beginPath();
    ctx.moveTo(x - s * 0.85, y - s * 0.2);
    ctx.lineTo(x + s * 0.85, y - s * 0.2);
    ctx.moveTo(x, y - s);
    ctx.lineTo(x - s * 0.3, y - s * 0.2);
    ctx.lineTo(x, y + s * 1.1);
    ctx.lineTo(x + s * 0.3, y - s * 0.2);
    ctx.lineTo(x, y - s);
    ctx.stroke();
    if (k > 0.06) {
      const L = s * (2 + k * 5);
      ctx.strokeStyle = rgba(WHITE, Math.min(1, k * 1.4) * e.op);
      ctx.lineWidth = Math.max(1, s * 0.12);
      ctx.beginPath();
      ctx.moveTo(x - L, y - s * 0.2);
      ctx.lineTo(x + L, y - s * 0.2);
      ctx.moveTo(x, y - s * 0.2 - L);
      ctx.lineTo(x, y - s * 0.2 + L);
      ctx.stroke();
      glow(ctx, x, y - s * 0.2, s * 0.35, WHITE, Math.min(1, k) * e.op);
    }
  },
};

let registered = false;
/** Idempotent: call once at import time of the particle system. */
export function ensureExtraParticles() {
  if (registered) return;
  registered = true;
  registerParticlePresets(PRESETS, PALETTES);
}
