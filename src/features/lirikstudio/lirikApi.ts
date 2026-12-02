/**
 * Klien AI untuk Lirik Studio — memakai endpoint OpenAI-compatible (`/chat/completions`),
 * jadi cocok untuk Groq, OpenAI, DeepSeek, OpenRouter, atau penyedia kustom.
 *
 * Output dipaksa memakai penanda (===JUDUL=== / ===STYLE=== / ===LIRIK===) agar tidak
 * rusak oleh escape JSON pada lirik multi-baris.
 */
import { ATMOSPHERES, SPOKEN, VOCALS, LANGUAGES } from './lirikData';

export const LIRIK_MAX = 4200; // batas aman (Kie menerima 5000)
export const STYLE_MAX = 950; // Kie menerima 1000
export const TITLE_MAX = 72;
export const WISH_MAX = 240;

export interface LirikRequest {
  wish: string;
  language: string;
  category: string;
  genre: string;
  mood: string;
  vocal: string;
  spoken: string;
  atmosphere: string;
  instrumental: boolean;
}

export interface LirikResult {
  title: string;
  lyrics: string;
  style: string;
}

export interface AiSettings {
  provider: string;
  baseUrl: string;
  model: string;
  keys: string[];
}

export class LirikError extends Error {
  kind: 'config' | 'auth' | 'rate' | 'network' | 'server' | 'parse' | 'abort';
  constructor(kind: LirikError['kind'], message: string) {
    super(message);
    this.name = 'LirikError';
    this.kind = kind;
  }
}

const label = (list: { value: string; label: string }[], v: string) => list.find((x) => x.value === v)?.label ?? v;

export function buildMessages(r: LirikRequest): { role: 'system' | 'user'; content: string }[] {
  const vocal = VOCALS.find((v) => v.value === r.vocal);
  const spoken = SPOKEN.find((v) => v.value === r.spoken);
  const atm = ATMOSPHERES.find((v) => v.value === r.atmosphere);
  const spokenOn = !!spoken && spoken.value !== 'none';

  const system = `You are a professional songwriter and music producer who writes lyrics and style prompts for AI music generators (Suno / Kie.ai).

OUTPUT FORMAT — return EXACTLY these three blocks and nothing else (no markdown fences, no commentary):
===JUDUL===
<song title, max 60 characters, no quotes>
===STYLE===
<one single line of comma-separated English tags, max ${STYLE_MAX} characters>
===LIRIK===
<the full lyrics>

LYRICS RULES
- Write the lyrics in the requested language only (a short foreign phrase is fine if the genre calls for it, e.g. Latin in a classical mass).
- Use bracketed structure tags on their own line: [Intro], [Verse 1], [Pre-Chorus], [Chorus], [Verse 2], [Bridge], [Final Chorus], [Outro]. Leave one blank line between sections.
- A short performance cue in parentheses is allowed on its own line right under a tag, e.g. (Soft organ, distant choir). Use sparingly.
- Typical length: 2 verses, a repeated chorus, a bridge, an outro. Keep the whole lyrics under ${LIRIK_MAX} characters.
- Lines must be singable: consistent syllable count within a section, natural rhyme or near-rhyme, concrete imagery instead of clichés. The chorus must be memorable and repeat the title idea.
- Never copy existing songs, famous lyrics, or mention real artist / band names anywhere.
- For religious categories (Islamic, Christian, Catholic) be respectful, theologically sensible and use the correct vocabulary of that tradition. Do not mix traditions.

STYLE RULES
- English tags only, ordered by importance: main genre, sub-genre, mood, tempo with BPM, key instruments (3–6), vocal type and delivery, production / mix character, era or texture.
- No artist names, no full sentences, no line breaks.`;

  const parts: string[] = [];
  parts.push(`Idea from the user (may be in Indonesian): "${r.wish.trim()}"`);
  parts.push(`Lyrics language: ${label(LANGUAGES, r.language)} (${r.language})`);
  parts.push(`Category: ${r.category}`);
  parts.push(`Genre: ${r.genre}`);
  parts.push(`Mood: ${r.mood}`);
  if (r.instrumental) {
    parts.push('This is an INSTRUMENTAL track: there are no vocals. In the ===LIRIK=== block output ONLY the single word NONE. The style must describe an instrumental arrangement and must not mention any vocals.');
  } else {
    parts.push(`Vocal: ${vocal?.hint ?? r.vocal}`);
    parts.push(spokenOn ? `Spoken word: ${spoken!.hint}` : 'Spoken word: none, everything is sung.');
  }
  if (atm && atm.hint) parts.push(`Atmosphere / production feel: ${atm.hint}`);

  return [
    { role: 'system', content: system },
    { role: 'user', content: parts.join('\n') },
  ];
}

/** Ambil judul / style / lirik dari teks balasan model (toleran terhadap variasi format). */
export function parseResult(raw: string, instrumental: boolean): LirikResult {
  const text = raw.replace(/\r/g, '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const grab = (name: string, next: string[]): string => {
    const re = new RegExp(`={2,}\\s*${name}\\s*={2,}\\s*([\\s\\S]*?)(?=\\n?={2,}\\s*(?:${next.join('|')})\\s*={2,}|$)`, 'i');
    return (re.exec(text)?.[1] ?? '').trim();
  };
  let title = grab('JUDUL', ['STYLE', 'LIRIK']);
  let style = grab('STYLE', ['JUDUL', 'LIRIK']);
  let lyrics = grab('LIRIK', ['JUDUL', 'STYLE']);

  if (!title && !lyrics && !style) {
    // cadangan: model membalas JSON
    const m = /\{[\s\S]*\}/.exec(text);
    if (m) {
      try {
        const j = JSON.parse(m[0]);
        title = String(j.title ?? j.judul ?? '').trim();
        style = String(j.style ?? '').trim();
        lyrics = String(j.lyrics ?? j.lirik ?? '').trim();
      } catch {
        /* abaikan */
      }
    }
  }

  const clean = (s: string) => s.replace(/^```[a-z]*\n?|```$/gim, '').trim();
  title = clean(title).replace(/^["'“”]+|["'“”]+$/g, '').replace(/\s+/g, ' ').slice(0, TITLE_MAX);
  style = clean(style).replace(/\s*\n\s*/g, ', ').replace(/,\s*,/g, ',').slice(0, STYLE_MAX);
  lyrics = clean(lyrics);
  if (instrumental || /^none\.?$/i.test(lyrics)) lyrics = '';
  lyrics = lyrics.replace(/\n{3,}/g, '\n\n').slice(0, LIRIK_MAX);

  if (!title || !style || (!instrumental && !lyrics)) {
    throw new LirikError('parse', 'Balasan AI tidak lengkap. Coba buat lagi (atau ganti model di Pengaturan).');
  }
  return { title, lyrics, style };
}

function friendlyHttp(status: number, detail: string): LirikError {
  const d = detail ? ` (${detail.slice(0, 160)})` : '';
  if (status === 401 || status === 403) return new LirikError('auth', 'API key ditolak oleh penyedia AI.' + d);
  if (status === 402) return new LirikError('auth', 'Saldo / kuota penyedia AI habis.' + d);
  if (status === 404) return new LirikError('config', 'Model atau Base URL tidak ditemukan. Periksa Pengaturan.' + d);
  if (status === 429) return new LirikError('rate', 'Terlalu banyak permintaan / kuota key habis.' + d);
  if (status >= 500) return new LirikError('server', `Server penyedia AI bermasalah (${status}).` + d);
  return new LirikError('server', `Penyedia AI menolak permintaan (${status}).` + d);
}

async function callOnce(s: AiSettings, key: string, messages: unknown, signal?: AbortSignal): Promise<string> {
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), 90_000);
  const sig = signal ? AbortSignal.any([signal, timeout.signal]) : timeout.signal;
  let res: Response;
  try {
    res = await fetch(`${s.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({ model: s.model, messages, temperature: 0.85, max_tokens: 4096 }),
      signal: sig,
    });
  } catch (e: any) {
    if (signal?.aborted) throw new LirikError('abort', 'Dibatalkan.');
    if (timeout.signal.aborted) throw new LirikError('network', 'AI terlalu lama merespons (90 detik). Coba lagi.');
    throw new LirikError('network', 'Tidak bisa terhubung ke penyedia AI. Periksa koneksi atau Base URL.');
  } finally {
    clearTimeout(timer);
  }
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    /* bukan JSON */
  }
  if (!res.ok) throw friendlyHttp(res.status, json?.error?.message || json?.message || '');
  const content = json?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) throw new LirikError('server', 'AI mengembalikan balasan kosong.');
  return content;
}

/**
 * Kirim ke AI. Memakai key bergiliran; bila sebuah key gagal (401/402/429/5xx) otomatis lanjut ke key berikutnya.
 * `startAt` menentukan key pertama yang dicoba; mengembalikan juga indeks key yang berhasil.
 */
export async function generateLirik(
  settings: AiSettings,
  req: LirikRequest,
  startAt: number,
  signal?: AbortSignal
): Promise<{ result: LirikResult; keyIndex: number }> {
  const keys = settings.keys.map((k) => k.trim()).filter(Boolean);
  if (!keys.length) throw new LirikError('config', 'Belum ada API key. Buka Pengaturan lalu tambahkan key AI.');
  if (!settings.baseUrl.trim() || !settings.model.trim()) throw new LirikError('config', 'Base URL dan Model belum diisi di Pengaturan.');

  const messages = buildMessages(req);
  let lastErr: LirikError | null = null;
  for (let n = 0; n < keys.length; n++) {
    const idx = (startAt + n) % keys.length;
    try {
      let parsed: LirikResult | null = null;
      // satu kali ulang bila balasan tidak lengkap (kadang model memotong format)
      for (let attempt = 0; attempt < 2 && !parsed; attempt++) {
        const raw = await callOnce(settings, keys[idx], messages, signal);
        try {
          parsed = parseResult(raw, req.instrumental);
        } catch (e) {
          if (attempt === 1) throw e;
        }
      }
      return { result: parsed!, keyIndex: idx };
    } catch (e) {
      const err = e instanceof LirikError ? e : new LirikError('server', (e as Error)?.message || 'Gagal');
      if (err.kind === 'abort' || err.kind === 'config' || err.kind === 'parse') throw err;
      lastErr = err;
    }
  }
  throw lastErr ?? new LirikError('server', 'Gagal menghubungi AI.');
}
