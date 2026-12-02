import { projectStore } from '../../lib/stores/project.svelte';
import { kieStudio } from '../kiestudio/kieStudio.svelte';
import { CATEGORIES, PROVIDERS, VOCALS } from './lirikData';
import {
  LIRIK_MAX,
  STYLE_MAX,
  TITLE_MAX,
  WISH_MAX,
  LirikError,
  generateLirik,
  type AiSettings,
  type LirikRequest,
  type LirikResult,
} from './lirikApi';

export interface LirikForm {
  wish: string;
  language: string;
  categoryId: string;
  genre: string;
  mood: string;
  vocal: string;
  spoken: string;
  atmosphere: string;
  instrumental: boolean;
}

export interface LirikHistoryItem {
  id: string;
  createdAt: number;
  form: LirikForm;
  result: LirikResult;
}

const LS_AI = 'lirikstudio_ai_v1';
const LS_FORM = 'lirikstudio_form_v1';
const LS_HISTORY = 'lirikstudio_history_v1';
const LS_LAST = 'lirikstudio_last_v1';
const MAX_HISTORY = 60;

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.warn('[LirikStudio] gagal menyimpan', key, e);
  }
}

export const defaultForm = (): LirikForm => ({
  wish: '',
  language: 'English',
  categoryId: '',
  genre: '',
  mood: 'Sendu / Melankolis',
  vocal: 'Bebas',
  spoken: 'none',
  atmosphere: 'Bebas',
  instrumental: false,
});

const defaultAi = (): AiSettings => {
  const p = PROVIDERS[0];
  return { provider: p.id, baseUrl: p.baseUrl, model: p.model, keys: [] };
};

class LirikStudio {
  form = $state<LirikForm>(defaultForm());
  ai = $state<AiSettings>(defaultAi());
  result = $state<LirikResult | null>(null);
  history = $state<LirikHistoryItem[]>([]);
  activeHistoryId = $state<string | null>(null);

  busy = $state(false);
  error = $state('');
  toastMsg = $state('');
  settingsOpen = $state(false);
  historyOpen = $state(false);
  lastKeyUsed = $state(-1);
  elapsed = $state(0);

  private abort: AbortController | null = null;
  private toastTimer: ReturnType<typeof setTimeout> | null = null;
  private tick: ReturnType<typeof setInterval> | null = null;
  private nextKey = 0;
  private started = false;

  start() {
    if (this.started) return;
    this.started = true;
    const saved = readJson<Partial<AiSettings> | null>(LS_AI, null);
    if (saved) this.ai = { ...defaultAi(), ...saved, keys: Array.isArray(saved.keys) ? saved.keys : [] };
    // key Groq dari modul Lyrics dipakai otomatis bila belum ada key sendiri
    if (this.ai.provider === 'groq' && this.ai.keys.length === 0) {
      const g = (localStorage.getItem('groq_api_key') || '').trim();
      if (g) this.ai.keys = [g];
    }
    const f = readJson<Partial<LirikForm> | null>(LS_FORM, null);
    if (f) this.form = { ...defaultForm(), ...f };
    this.history = readJson<LirikHistoryItem[]>(LS_HISTORY, []).filter((h) => h && h.id && h.result);
    this.result = readJson<LirikResult | null>(LS_LAST, null);
  }

  /* ───────── form ───────── */

  get category() {
    return CATEGORIES.find((c) => c.id === this.form.categoryId);
  }
  get genres(): string[] {
    return this.category?.genres ?? [];
  }

  setCategory(id: string) {
    this.form.categoryId = id;
    this.form.genre = '';
    this.saveForm();
  }

  saveForm() {
    writeJson(LS_FORM, this.form);
  }

  resetForm() {
    this.form = defaultForm();
    this.error = '';
    this.saveForm();
  }

  get ready(): boolean {
    const f = this.form;
    return f.wish.trim().length >= 3 && !!f.categoryId && !!f.genre;
  }

  get missing(): string {
    const f = this.form;
    if (f.wish.trim().length < 3) return 'Ceritakan keinginanmu dulu (minimal 3 huruf).';
    if (!f.categoryId) return 'Pilih kategori dulu.';
    if (!f.genre) return 'Pilih genre.';
    return '';
  }

  /* ───────── pengaturan AI ───────── */

  saveAi() {
    this.ai.keys = this.ai.keys.map((k) => k.trim()).filter(Boolean);
    writeJson(LS_AI, this.ai);
  }

  setProvider(id: string) {
    const p = PROVIDERS.find((x) => x.id === id);
    if (!p) return;
    this.ai.provider = id;
    if (id !== 'custom') {
      this.ai.baseUrl = p.baseUrl;
      this.ai.model = p.model;
    }
    if (id === 'groq' && this.ai.keys.length === 0) {
      const g = (localStorage.getItem('groq_api_key') || '').trim();
      if (g) this.ai.keys = [g];
    }
    this.saveAi();
  }

  addKeys(raw: string): number {
    const incoming = raw
      .split(/[\s,;]+/)
      .map((k) => k.trim())
      .filter((k) => k.length >= 8 && !this.ai.keys.includes(k));
    if (incoming.length) {
      this.ai.keys = [...this.ai.keys, ...incoming];
      this.saveAi();
    }
    return incoming.length;
  }

  removeKey(i: number) {
    this.ai.keys = this.ai.keys.filter((_, idx) => idx !== i);
    this.saveAi();
  }

  /* ───────── generate ───────── */

  async generate() {
    if (this.busy) return;
    this.error = '';
    const miss = this.missing;
    if (miss) {
      this.error = miss;
      return;
    }
    if (!this.ai.keys.length) {
      this.settingsOpen = true;
      this.error = 'Tambahkan API key AI terlebih dahulu.';
      return;
    }
    const f = this.form;
    const cat = this.category!;
    const req: LirikRequest = {
      wish: f.wish,
      language: f.language,
      category: cat.label,
      genre: f.genre,
      mood: f.mood,
      vocal: f.vocal,
      spoken: f.spoken,
      atmosphere: f.atmosphere,
      instrumental: f.instrumental,
    };

    this.busy = true;
    this.elapsed = 0;
    this.tick = setInterval(() => (this.elapsed += 1), 1000);
    this.abort = new AbortController();
    this.saveForm();
    try {
      const { result, keyIndex } = await generateLirik(
        { ...this.ai, keys: [...this.ai.keys] },
        req,
        this.nextKey % Math.max(1, this.ai.keys.length),
        this.abort.signal
      );
      this.nextKey = keyIndex + 1; // giliran berikutnya pakai key lain (bagi rata kuota)
      this.lastKeyUsed = keyIndex;
      this.result = result;
      writeJson(LS_LAST, result);
      const item: LirikHistoryItem = { id: uid(), createdAt: Date.now(), form: { ...f }, result: { ...result } };
      this.history = [item, ...this.history].slice(0, MAX_HISTORY);
      this.activeHistoryId = item.id;
      writeJson(LS_HISTORY, this.history);
      this.toast('Lirik & style siap');
    } catch (e: any) {
      if (e instanceof LirikError && e.kind === 'abort') {
        this.toast('Dibatalkan');
      } else {
        this.error = e?.message || 'Gagal membuat lirik.';
      }
    } finally {
      this.busy = false;
      this.abort = null;
      if (this.tick) clearInterval(this.tick);
      this.tick = null;
    }
  }

  cancel() {
    this.abort?.abort();
  }

  /* ───────── hasil ───────── */

  updateResult(patch: Partial<LirikResult>) {
    if (!this.result) return;
    this.result = { ...this.result, ...patch };
    writeJson(LS_LAST, this.result);
    if (this.activeHistoryId) {
      const h = this.history.find((x) => x.id === this.activeHistoryId);
      if (h) {
        h.result = { ...this.result };
        writeJson(LS_HISTORY, this.history);
      }
    }
  }

  async copy(text: string, what: string) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      this.toast(`${what} disalin`);
    } catch {
      this.toast('Tidak bisa menyalin ke clipboard');
    }
  }

  /** Unduh judul + style + lirik sebagai berkas .txt. */
  saveTxt() {
    const r = this.result;
    if (!r) return;
    const body = `${r.title}\n\n[STYLE]\n${r.style}\n\n[LIRIK]\n${r.lyrics || '(instrumental)'}\n`;
    const name = (r.title || 'lirik').replace(/[\\/:*?"<>|]+/g, '').trim().slice(0, 80) || 'lirik';
    const blob = new Blob([body], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    const href = URL.createObjectURL(blob);
    a.href = href;
    a.download = `${name}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 10_000);
    this.toast('Tersimpan sebagai .txt');
  }

  /** Isi komposer Kie Studio dengan hasil ini, lalu pindah ke halaman Kie Studio. */
  sendToKie() {
    const r = this.result;
    if (!r) return;
    const instrumental = this.form.instrumental || !r.lyrics.trim();
    const kf = kieStudio.form;
    kf.type = instrumental ? 'instrumental' : 'vocal';
    if (!instrumental) {
      if (this.form.vocal === 'Pria') kf.gender = 'm';
      else if (this.form.vocal === 'Wanita') kf.gender = 'f';
    }
    kf.title = r.title.slice(0, TITLE_MAX);
    kf.lyrics = instrumental ? '' : r.lyrics.slice(0, 5000);
    kf.style = r.style.slice(0, 1000);
    kieStudio.saveDraft(); // jika Kie Studio belum pernah dibuka, draft ini yang dimuat saat dibuka
    projectStore.activeTab = 'kie-studio';
    kieStudio.toast('Lirik & style dimuat dari Lirik Studio');
  }

  /* ───────── riwayat ───────── */

  openHistory(h: LirikHistoryItem) {
    this.form = { ...defaultForm(), ...h.form };
    this.result = { ...h.result };
    this.activeHistoryId = h.id;
    this.error = '';
    writeJson(LS_LAST, this.result);
    this.saveForm();
  }

  removeHistory(id: string) {
    this.history = this.history.filter((h) => h.id !== id);
    if (this.activeHistoryId === id) this.activeHistoryId = null;
    writeJson(LS_HISTORY, this.history);
  }

  clearHistory() {
    this.history = [];
    this.activeHistoryId = null;
    writeJson(LS_HISTORY, this.history);
  }

  vocalLabel(v: string): string {
    return VOCALS.find((x) => x.value === v)?.label ?? v;
  }

  toast(msg: string, ms = 2400) {
    this.toastMsg = msg;
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => (this.toastMsg = ''), ms);
  }
}

export const lirikStudio = new LirikStudio();
export { LIRIK_MAX, STYLE_MAX, TITLE_MAX, WISH_MAX };
