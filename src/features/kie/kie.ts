/**
 * Kie.ai (Suno) client — verified against https://docs.kie.ai/suno-api
 *
 *  POST {BASE}/generate                    -> { code: 200, data: { taskId } }
 *  GET  {BASE}/generate/record-info?taskId -> { code: 200, data: { status, response: { sunoData: [...] } } }
 *
 * Notes from the official docs:
 *  - `callBackUrl` is REQUIRED by the API even if we poll instead (requests without it are rejected).
 *  - Every task returns two songs. Generated files are kept for only 14 days on Kie's side,
 *    so songs must be copied into the project (playlist) to be kept.
 */

export const KIE_BASE = 'https://api.kie.ai/api/v1';
export const DEFAULT_CALLBACK_URL = 'https://example.com/kie-callback';
export const KIE_FILE_RETENTION_DAYS = 14;

export type KieModelId = 'V5' | 'V4_5PLUS' | 'V4_5' | 'V4' | 'V3_5';

export interface KieModelInfo {
  id: KieModelId;
  label: string;
  maxPrompt: number; // lyrics / prompt limit in custom mode
  maxStyle: number;
}

export const KIE_MODELS: KieModelInfo[] = [
  { id: 'V5', label: 'V5 — musikalitas terbaik, paling cepat (maks 8 mnt)', maxPrompt: 5000, maxStyle: 1000 },
  { id: 'V4_5PLUS', label: 'V4.5+ — suara lebih kaya (maks 8 mnt)', maxPrompt: 5000, maxStyle: 1000 },
  { id: 'V4_5', label: 'V4.5 — prompt lebih pintar (maks 8 mnt)', maxPrompt: 5000, maxStyle: 1000 },
  { id: 'V4', label: 'V4 — vokal lebih bagus (maks 4 mnt)', maxPrompt: 3000, maxStyle: 200 },
  { id: 'V3_5', label: 'V3.5 — struktur lagu rapi (maks 4 mnt)', maxPrompt: 3000, maxStyle: 200 },
];

export const NON_CUSTOM_PROMPT_MAX = 500;
export const TITLE_MAX = 80;

export interface KieParams {
  /** auto = cukup deskripsi (customMode:false), custom = lirik + style + judul */
  mode: 'auto' | 'custom';
  model: KieModelId;
  /** Deskripsi lagu (mode auto) atau lirik (mode custom) */
  prompt: string;
  title: string;
  style: string;
  instrumental: boolean;
  negativeTags: string;
  vocalGender: '' | 'm' | 'f';
  /** null = otomatis (tidak dikirim) */
  styleWeight: number | null;
  weirdness: number | null;
  personaId: string;
}

export function defaultParams(): KieParams {
  return {
    mode: 'auto',
    model: 'V5',
    prompt: '',
    title: '',
    style: '',
    instrumental: false,
    negativeTags: '',
    vocalGender: '',
    styleWeight: null,
    weirdness: null,
    personaId: '',
  };
}

export type KieErrorKind = 'auth' | 'credits' | 'rate' | 'invalid' | 'network' | 'server' | 'task' | 'aborted';

export class KieError extends Error {
  kind: KieErrorKind;
  code?: number;
  constructor(kind: KieErrorKind, message: string, code?: number) {
    super(message);
    this.name = 'KieError';
    this.kind = kind;
    this.code = code;
  }
}

export function validateParams(p: KieParams): string | null {
  const model = KIE_MODELS.find((m) => m.id === p.model) ?? KIE_MODELS[0];
  if (p.mode === 'auto') {
    if (!p.prompt.trim()) return 'Tulis deskripsi lagunya dulu (genre, mood, tema).';
    if (p.prompt.length > NON_CUSTOM_PROMPT_MAX) return `Deskripsi maksimal ${NON_CUSTOM_PROMPT_MAX} karakter (sekarang ${p.prompt.length}).`;
    return null;
  }
  if (!p.title.trim()) return 'Mode Kustom wajib punya judul lagu.';
  if (p.title.length > TITLE_MAX) return `Judul maksimal ${TITLE_MAX} karakter.`;
  if (!p.style.trim()) return 'Mode Kustom wajib punya style (contoh: Acoustic Pop, 96 BPM, female vocal).';
  if (p.style.length > model.maxStyle) return `Style maksimal ${model.maxStyle} karakter untuk model ${model.id} (sekarang ${p.style.length}).`;
  if (!p.instrumental && !p.prompt.trim()) return 'Tulis lirik lagunya, atau aktifkan "Instrumental".';
  if (p.prompt.length > model.maxPrompt) return `Lirik maksimal ${model.maxPrompt} karakter untuk model ${model.id} (sekarang ${p.prompt.length}).`;
  return null;
}

const round2 = (n: number): number => Math.round(Math.max(0, Math.min(1, n)) * 100) / 100;

export function buildRequestBody(p: KieParams, callBackUrl: string): Record<string, unknown> {
  const custom = p.mode === 'custom';
  const body: Record<string, unknown> = {
    customMode: custom,
    instrumental: p.instrumental,
    model: p.model,
    callBackUrl: callBackUrl || DEFAULT_CALLBACK_URL,
  };
  // Auto mode always needs the description; custom mode needs lyrics unless it is instrumental.
  if ((!custom || !p.instrumental) && p.prompt.trim()) body.prompt = p.prompt.trim();
  if (custom) {
    body.title = p.title.trim();
    body.style = p.style.trim();
    if (p.vocalGender && !p.instrumental) body.vocalGender = p.vocalGender;
    if (p.personaId.trim()) body.personaId = p.personaId.trim();
  }
  if (p.negativeTags.trim()) body.negativeTags = p.negativeTags.trim();
  if (p.styleWeight !== null) body.styleWeight = round2(p.styleWeight);
  if (p.weirdness !== null) body.weirdnessConstraint = round2(p.weirdness);
  return body;
}

function mapError(code: number, msg: string | undefined, httpStatus: number): KieError {
  const m = msg ? ` (${msg})` : '';
  const c = code || httpStatus;
  if (c === 401) return new KieError('auth', 'API key Kie tidak valid atau belum diisi.' + m, c);
  if (c === 402) return new KieError('credits', 'Kredit Kie.ai tidak cukup. Top up dulu di dashboard Kie.' + m, c);
  if (c === 429) return new KieError('rate', 'Terlalu banyak permintaan ke Kie (rate limit). Tunggu sebentar lalu coba lagi.' + m, c);
  if (c === 400 || c === 422) return new KieError('invalid', `Kie menolak permintaan${msg ? ': ' + msg : ' (parameter tidak valid)'}.`, c);
  if (c >= 500) return new KieError('server', `Server Kie sedang bermasalah (${c}).${m}`, c);
  return new KieError('server', `Kie mengembalikan error ${c}.${m}`, c);
}

async function kieRequest(
  apiKey: string,
  path: string,
  init: { method: 'GET' | 'POST'; body?: unknown; signal?: AbortSignal }
): Promise<any> {
  if (!apiKey.trim()) throw new KieError('auth', 'Masukkan API key Kie.ai dulu.');
  let res: Response;
  try {
    res = await fetch(KIE_BASE + path, {
      method: init.method,
      headers: {
        Authorization: `Bearer ${apiKey.trim()}`,
        ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      signal: init.signal,
    });
  } catch (e: any) {
    if (e?.name === 'AbortError') throw new KieError('aborted', 'Dibatalkan.');
    throw new KieError(
      'network',
      'Tidak bisa terhubung ke api.kie.ai. Periksa koneksi internet; jika koneksi normal, kemungkinan permintaan diblokir kebijakan CORS webview.'
    );
  }
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    /* non-JSON error body */
  }
  const code = typeof json?.code === 'number' ? json.code : res.status;
  if (!res.ok || code !== 200) throw mapError(code, json?.msg, res.status);
  return json?.data;
}

export async function createSong(
  apiKey: string,
  params: KieParams,
  callBackUrl: string,
  signal?: AbortSignal
): Promise<string> {
  const err = validateParams(params);
  if (err) throw new KieError('invalid', err);
  const data = await kieRequest(apiKey, '/generate', {
    method: 'POST',
    body: buildRequestBody(params, callBackUrl),
    signal,
  });
  const taskId = data?.taskId;
  if (typeof taskId !== 'string' || !taskId) throw new KieError('server', 'Kie tidak mengembalikan taskId.');
  return taskId;
}

export interface NormSong {
  id: string;
  title: string;
  tags: string;
  lyrics: string;
  duration: number;
  audioUrl: string;
  streamUrl: string;
  imageUrl: string;
}

export interface NormTask {
  state: 'pending' | 'partial' | 'success' | 'failed';
  rawStatus: string;
  errorMessage?: string;
  songs: NormSong[];
}

const pick = (o: any, ...keys: string[]): string => {
  for (const k of keys) if (typeof o?.[k] === 'string' && o[k]) return o[k];
  return '';
};

export function normalizeTask(data: any): NormTask {
  const rawStatus: string = String(data?.status ?? 'PENDING');
  const list: any[] = data?.response?.sunoData ?? data?.response?.data ?? [];
  const songs: NormSong[] = (Array.isArray(list) ? list : [])
    .filter((s) => s && typeof s.id === 'string')
    .map((s) => ({
      id: s.id,
      title: pick(s, 'title') || 'Tanpa Judul',
      tags: pick(s, 'tags'),
      lyrics: pick(s, 'prompt'),
      duration: Number(s.duration) || 0,
      audioUrl: pick(s, 'audioUrl', 'audio_url', 'sourceAudioUrl', 'source_audio_url'),
      streamUrl: pick(s, 'streamAudioUrl', 'stream_audio_url', 'sourceStreamAudioUrl'),
      imageUrl: pick(s, 'imageUrl', 'image_url', 'sourceImageUrl'),
    }));

  const failMsg = (fallback: string): string => (typeof data?.errorMessage === 'string' && data.errorMessage ? data.errorMessage : fallback);

  switch (rawStatus) {
    case 'SUCCESS':
      return { state: 'success', rawStatus, songs };
    case 'FIRST_SUCCESS':
    case 'TEXT_SUCCESS':
      return { state: 'partial', rawStatus, songs };
    case 'CREATE_TASK_FAILED':
      return { state: 'failed', rawStatus, errorMessage: failMsg('Gagal membuat task di Kie.'), songs };
    case 'GENERATE_AUDIO_FAILED':
      return { state: 'failed', rawStatus, errorMessage: failMsg('Kie gagal menghasilkan audio.'), songs };
    case 'SENSITIVE_WORD_ERROR':
      return {
        state: 'failed',
        rawStatus,
        errorMessage: failMsg('Teks terkena filter kata sensitif. Hindari nama artis/band, lirik berhak cipta, atau kata yang dilarang.'),
        songs,
      };
    case 'CALLBACK_EXCEPTION':
      // Our callBackUrl is a placeholder. If the audio is there anyway, the result is still usable.
      if (songs.some((s) => s.audioUrl)) return { state: 'success', rawStatus, songs };
      return { state: 'failed', rawStatus, errorMessage: failMsg('Kie gagal mengirim callback dan belum ada audio.'), songs };
    default:
      return { state: 'pending', rawStatus, songs };
  }
}

export async function getTask(apiKey: string, taskId: string, signal?: AbortSignal): Promise<NormTask> {
  const data = await kieRequest(apiKey, `/generate/record-info?taskId=${encodeURIComponent(taskId)}`, {
    method: 'GET',
    signal,
  });
  return normalizeTask(data);
}

/** Download the finished audio as a Blob so it can become a real playlist track. */
export async function downloadAudio(url: string, signal?: AbortSignal): Promise<Blob> {
  let res: Response;
  try {
    res = await fetch(url, { signal });
  } catch (e: any) {
    if (e?.name === 'AbortError') throw new KieError('aborted', 'Dibatalkan.');
    throw new KieError('network', 'Gagal mengunduh audio dari Kie (koneksi atau CORS). Coba lagi, atau pakai tombol Buka untuk mengunduh manual.');
  }
  if (!res.ok) {
    throw new KieError(
      'server',
      res.status === 404 || res.status === 403
        ? 'File audio sudah kedaluwarsa di Kie (disimpan hanya 14 hari).'
        : `Unduhan audio gagal (HTTP ${res.status}).`,
      res.status
    );
  }
  const blob = await res.blob();
  if (blob.size < 10_000) throw new KieError('server', 'File audio dari Kie kosong atau rusak.');
  return blob;
}

export function sanitizeFileName(name: string): string {
  const cleaned = name
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/g, '');
  return (cleaned || 'Lagu Kie').slice(0, 100);
}

/** Version letters (A, B) are added only when both songs of a task share the same title. */
export function buildFileNames(songs: Array<{ title: string }>): string[] {
  const titles = songs.map((s) => sanitizeFileName(s.title));
  return titles.map((t, i) => {
    const dup = titles.filter((x) => x.toLowerCase() === t.toLowerCase()).length > 1;
    return `${dup ? `${t} (${String.fromCharCode(65 + i)})` : t}.mp3`;
  });
}

export function isExpired(createdAt: number, now = Date.now()): boolean {
  return now - createdAt > KIE_FILE_RETENTION_DAYS * 24 * 3600 * 1000;
}
