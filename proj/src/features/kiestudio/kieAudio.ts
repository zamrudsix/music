/**
 * Util audio untuk mode "Unggah Cover" Kie Studio — semuanya jalan di perangkat pengguna:
 *  - membaca durasi file referensi,
 *  - memotong bagian belakang agar ≤ 3:59 (batas Kie: 4 menit),
 *  - menyiapkan AudioBuffer 16 kHz untuk transkripsi "Auto Lyric".
 */

/** Batas Kie untuk audio referensi cover: 4 menit. */
export const COVER_LIMIT_SEC = 240;
/** Hasil potong: 3:59 supaya selalu di bawah batas. */
export const COVER_CUT_SEC = 239;
/** Ukuran file referensi maksimal yang diterima (sebelum dipotong). */
export const COVER_MAX_BYTES = 200 * 1024 * 1024;

const AUDIO_EXT = /\.(mp3|wav|m4a|aac|ogg|oga|opus|flac|wma|webm|mp4)$/i;

export function isAudioFile(f: File): boolean {
  return f.type.startsWith('audio/') || f.type === 'video/mp4' || f.type === 'video/webm' || AUDIO_EXT.test(f.name);
}

/** Durasi lewat metadata <audio> (cepat, tanpa decode penuh). Mengembalikan 0 bila gagal. */
export function probeDuration(file: Blob): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const a = new Audio();
    let done = false;
    const finish = (v: number) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      a.removeAttribute('src');
      a.load();
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(v) && v > 0 ? v : 0);
    };
    const timer = setTimeout(() => finish(0), 8000);
    a.preload = 'metadata';
    a.addEventListener('loadedmetadata', () => {
      if (Number.isFinite(a.duration) && a.duration > 0) return finish(a.duration);
      // beberapa VBR mp3 melaporkan Infinity: paksa browser menghitung
      a.currentTime = 1e7;
    });
    a.addEventListener('durationchange', () => {
      if (Number.isFinite(a.duration) && a.duration > 0) finish(a.duration);
    });
    a.addEventListener('error', () => finish(0));
    a.src = url;
  });
}

/** Decode ke sample rate tertentu (browser yang me-resample) — hemat memori dibanding decode 44.1 kHz penuh. */
export async function decodeAt(file: Blob, sampleRate: number): Promise<AudioBuffer> {
  const Offline = window.OfflineAudioContext || (window as any).webkitOfflineAudioContext;
  if (!Offline) throw new Error('Browser ini tidak mendukung Web Audio API.');
  const ctx: OfflineAudioContext = new Offline(2, sampleRate, sampleRate);
  const data = await file.arrayBuffer();
  try {
    return await ctx.decodeAudioData(data);
  } catch {
    throw new Error('Format audio tidak dapat dibaca. Coba MP3, WAV, M4A, OGG atau FLAC.');
  }
}

function encodeWav16Mono(channels: Float32Array[], from: number, to: number, sampleRate: number): Blob {
  const n = Math.max(0, to - from);
  const buf = new ArrayBuffer(44 + n * 2);
  const v = new DataView(buf);
  const str = (o: number, s: string) => {
    for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i));
  };
  str(0, 'RIFF');
  v.setUint32(4, 36 + n * 2, true);
  str(8, 'WAVE');
  str(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  str(36, 'data');
  v.setUint32(40, n * 2, true);
  const k = 1 / channels.length;
  let o = 44;
  for (let i = from; i < to; i++) {
    let s = 0;
    for (let c = 0; c < channels.length; c++) s += channels[c][i];
    s = Math.max(-1, Math.min(1, s * k));
    v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    o += 2;
  }
  return new Blob([buf], { type: 'audio/wav' });
}

/** Ambil `maxSec` detik pertama (bagian belakang dibuang) → WAV 16-bit mono 32 kHz (~1 MB per 33 dtk). */
export async function trimToWav(file: Blob, maxSec: number = COVER_CUT_SEC): Promise<{ blob: Blob; duration: number }> {
  const RATE = 32000;
  const buf = await decodeAt(file, RATE);
  const end = Math.min(buf.length, Math.floor(maxSec * buf.sampleRate));
  const chans: Float32Array[] = [];
  for (let c = 0; c < buf.numberOfChannels; c++) chans.push(buf.getChannelData(c));
  return { blob: encodeWav16Mono(chans, 0, end, buf.sampleRate), duration: end / buf.sampleRate };
}

/** AudioBuffer 16 kHz (maks. `maxSec` detik pertama) untuk dikirim ke Whisper. */
export async function lyricsBuffer(file: Blob, maxSec: number = COVER_CUT_SEC): Promise<AudioBuffer> {
  const buf = await decodeAt(file, 16000);
  const end = Math.min(buf.length, Math.floor(maxSec * buf.sampleRate));
  if (end >= buf.length) return buf;
  const Offline = window.OfflineAudioContext || (window as any).webkitOfflineAudioContext;
  const ctx: OfflineAudioContext = new Offline(buf.numberOfChannels, 16000, 16000);
  const out = ctx.createBuffer(buf.numberOfChannels, end, buf.sampleRate);
  for (let c = 0; c < buf.numberOfChannels; c++) out.getChannelData(c).set(buf.getChannelData(c).subarray(0, end));
  return out;
}

/* ───────────── "Perhalus Gaya" — rapikan style tanpa memakai kredit ───────────── */

const ID_EN: Array<[RegExp, string]> = [
  [/\bhangat\b/gi, 'warm'],
  [/\bbersih\b/gi, 'clean'],
  [/\bvokal\b/gi, 'vocal'],
  [/\bgitar\b/gi, 'guitar'],
  [/\bakustik\b/gi, 'acoustic'],
  [/\bsedih\b/gi, 'melancholic'],
  [/\bsemangat\b/gi, 'upbeat'],
  [/\bceria\b/gi, 'cheerful'],
  [/\bsantai\b/gi, 'laid-back'],
  [/\bpelan\b/gi, 'slow tempo'],
  [/\bcepat\b/gi, 'fast tempo'],
  [/\blembut\b/gi, 'soft'],
  [/\bmegah\b/gi, 'epic'],
  [/\bmewah\b/gi, 'lush'],
  [/\bromantis\b/gi, 'romantic'],
  [/\bdalam\b/gi, 'deep'],
  [/\bgendang\b/gi, 'drums'],
  [/\bsuling\b/gi, 'bamboo flute'],
  [/\bkoor\b/gi, 'choir'],
  [/\bpria\b/gi, 'male'],
  [/\bwanita\b/gi, 'female'],
  [/\bbersemangat\b/gi, 'energetic'],
  [/\bmodern\b/gi, 'modern'],
];

/** Frasa "seperti/mirip/ala <nama>" = rujukan artis → dibuang karena API sering menolaknya. */
const ARTIST_REF = /\b(?:seperti|mirip|ala|similar to|in the style of|style of|sounds like)\s+[^,;\n]+/gi;
/** Permintaan melodi baru bertentangan dengan mode cover (melodi harus tetap milik audio sumber). */
const NEW_SONG = /\b(?:jangan\s+minta\s+(?:lagu|melodi)(?:\/melodi)?\s+baru|new\s+melody|different\s+melody|melodi\s+baru)\b/gi;

export function polishStyle(raw: string, cover: boolean, max = 1000): string {
  let s = raw.replace(ARTIST_REF, ' ');
  if (cover) s = s.replace(NEW_SONG, ' ');
  for (const [re, en] of ID_EN) s = s.replace(re, en);
  const seen = new Set<string>();
  const parts: string[] = [];
  for (const piece of s.split(/[,;\n]+/)) {
    const t = piece.replace(/\s+/g, ' ').replace(/^[\s\-–•·.]+|[\s\-–•·.]+$/g, '');
    if (!t) continue;
    const key = t.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    parts.push(t);
  }
  if (!parts.length) return '';
  parts[0] = parts[0][0].toUpperCase() + parts[0].slice(1);
  let out = parts.join(', ');
  if (out.length > max) {
    // potong per tag, bukan di tengah kata
    const cut: string[] = [];
    let len = 0;
    for (const p of parts) {
      len += p.length + (cut.length ? 2 : 0);
      if (len > max) break;
      cut.push(p);
    }
    out = cut.join(', ');
  }
  return out;
}
