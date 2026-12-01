import { projectStore } from '../../lib/stores/project.svelte';
import {
  DEFAULT_CALLBACK_URL,
  KieError,
  buildFileNames,
  createSong,
  downloadAudio,
  getTask,
  isExpired,
  type KieParams,
  type NormSong,
} from './kie';

export interface KieSongRecord {
  id: string;
  taskId: string;
  title: string;
  tags: string;
  lyrics: string;
  duration: number;
  audioUrl: string;
  streamUrl: string;
  imageUrl: string;
  /** File name used when the song becomes a playlist track (also how we detect "already in playlist") */
  fileName: string;
  model: string;
  createdAt: number;
  params: KieParams;
}

export interface KieJob {
  taskId: string;
  params: KieParams;
  startedAt: number;
  /** Raw Kie status (PENDING / TEXT_SUCCESS / FIRST_SUCCESS ...) */
  status: string;
  error?: string;
  failures: number;
}

const LS_KEY = 'kie_api_key';
const LS_CALLBACK = 'kie_callback_url';
const LS_SONGS = 'kie_songs_v1';
const LS_JOBS = 'kie_jobs_v1';
const MAX_SONGS = 300;
const POLL_MS = 8000;
const JOB_TIMEOUT_MS = 15 * 60 * 1000;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

class KieLibrary {
  apiKey = $state<string>(localStorage.getItem(LS_KEY) || '');
  callBackUrl = $state<string>(localStorage.getItem(LS_CALLBACK) || DEFAULT_CALLBACK_URL);
  songs = $state<KieSongRecord[]>(readJson<KieSongRecord[]>(LS_SONGS, []));
  jobs = $state<KieJob[]>(readJson<KieJob[]>(LS_JOBS, []));
  /** song ids currently being downloaded into the playlist */
  busyIds = $state<string[]>([]);

  private timers = new Map<string, ReturnType<typeof setTimeout>>();
  private polling = new Set<string>();

  constructor() {
    // Resume tasks that were still running when the app was closed.
    const now = Date.now();
    this.jobs = this.jobs.filter((j) => now - j.startedAt < JOB_TIMEOUT_MS * 2);
    for (const j of this.jobs) {
      if (!j.error) this.schedule(j.taskId, 1500);
    }
  }

  setApiKey(key: string) {
    this.apiKey = key.trim();
    localStorage.setItem(LS_KEY, this.apiKey);
  }

  setCallBackUrl(url: string) {
    this.callBackUrl = url.trim() || DEFAULT_CALLBACK_URL;
    localStorage.setItem(LS_CALLBACK, this.callBackUrl);
  }

  private persist() {
    try {
      localStorage.setItem(LS_SONGS, JSON.stringify(this.songs.slice(0, MAX_SONGS)));
      localStorage.setItem(LS_JOBS, JSON.stringify(this.jobs));
    } catch (e) {
      console.warn('[Kie] could not persist library:', e);
    }
  }

  /** Start a generation. Throws KieError if Kie rejects the request (bad key, no credits, ...). */
  async generate(params: KieParams): Promise<void> {
    const taskId = await createSong(this.apiKey, params, this.callBackUrl);
    this.jobs.unshift({ taskId, params: { ...params }, startedAt: Date.now(), status: 'PENDING', failures: 0 });
    this.persist();
    this.schedule(taskId, POLL_MS - 2000);
  }

  retryJob(taskId: string) {
    const job = this.jobs.find((j) => j.taskId === taskId);
    if (!job) return;
    job.error = undefined;
    job.failures = 0;
    job.startedAt = Date.now();
    this.persist();
    this.schedule(taskId, 500);
  }

  dismissJob(taskId: string) {
    this.clearTimer(taskId);
    this.jobs = this.jobs.filter((j) => j.taskId !== taskId);
    this.persist();
  }

  removeSong(id: string) {
    this.songs = this.songs.filter((s) => s.id !== id);
    this.persist();
  }

  isReady(song: KieSongRecord): boolean {
    return !!song.audioUrl;
  }

  isInPlaylist(song: KieSongRecord): boolean {
    return !!projectStore.project.audio.tracks?.some((t) => t.name === song.fileName);
  }

  isExpired(song: KieSongRecord): boolean {
    return isExpired(song.createdAt);
  }

  /**
   * Download the chosen songs and add them to the project playlist in one batch
   * (the playlist re-analyzes audio only once per batch).
   */
  async addToPlaylist(ids: string[]): Promise<{ added: number; failed: string[] }> {
    const files: File[] = [];
    const failed: string[] = [];

    for (const id of ids) {
      const song = this.songs.find((s) => s.id === id);
      if (!song) continue;
      if (!song.audioUrl) {
        failed.push(`${song.title}: audio belum selesai dibuat.`);
        continue;
      }
      if (this.isInPlaylist(song)) continue;
      this.busyIds = [...this.busyIds, id];
      try {
        const blob = await downloadAudio(song.audioUrl);
        files.push(new File([blob], song.fileName, { type: blob.type || 'audio/mpeg' }));
      } catch (e: any) {
        failed.push(`${song.title}: ${e?.message || 'gagal diunduh'}`);
      } finally {
        this.busyIds = this.busyIds.filter((x) => x !== id);
      }
    }

    let added = 0;
    if (files.length > 0) {
      const before = projectStore.project.audio.tracks?.length ?? 0;
      await projectStore.addAudioTracks(files);
      added = Math.max(0, (projectStore.project.audio.tracks?.length ?? 0) - before);
      if (added < files.length) failed.push('Sebagian lagu gagal diproses oleh playlist.');
    }
    return { added, failed };
  }

  // ───────── polling ─────────

  private clearTimer(taskId: string) {
    const t = this.timers.get(taskId);
    if (t) clearTimeout(t);
    this.timers.delete(taskId);
  }

  private schedule(taskId: string, delay: number) {
    this.clearTimer(taskId);
    this.timers.set(
      taskId,
      setTimeout(() => {
        void this.poll(taskId);
      }, delay)
    );
  }

  private async poll(taskId: string) {
    const job = this.jobs.find((j) => j.taskId === taskId);
    if (!job || job.error || this.polling.has(taskId)) return;
    this.polling.add(taskId);

    let next = true;
    try {
      const task = await getTask(this.apiKey, taskId);
      job.failures = 0;
      job.status = task.rawStatus;
      this.upsertSongs(job, task.songs);

      if (task.state === 'success') {
        next = false;
        if (task.songs.some((s) => s.audioUrl)) {
          this.jobs = this.jobs.filter((j) => j.taskId !== taskId);
        } else {
          job.error = 'Kie menandai selesai tapi tidak ada file audio.';
        }
      } else if (task.state === 'failed') {
        next = false;
        job.error = task.errorMessage || 'Kie gagal membuat lagu.';
      }
    } catch (e: any) {
      if (e instanceof KieError && (e.kind === 'auth' || e.kind === 'credits' || e.kind === 'invalid')) {
        next = false;
        job.error = e.message;
      } else {
        job.failures += 1;
        if (job.failures >= 6) {
          next = false;
          job.error = e?.message || 'Gagal memeriksa status ke Kie.';
        }
      }
    } finally {
      this.polling.delete(taskId);
    }

    if (next && Date.now() - job.startedAt > JOB_TIMEOUT_MS) {
      next = false;
      job.error = 'Terlalu lama menunggu Kie (lebih dari 15 menit). Klik "Cek lagi" untuk memeriksa ulang.';
    }
    this.persist();
    if (next) this.schedule(taskId, POLL_MS);
  }

  private upsertSongs(job: KieJob, incoming: NormSong[]) {
    const usable = incoming.filter((s) => s.audioUrl || s.streamUrl);
    if (usable.length === 0) return;
    const names = buildFileNames(incoming);
    // iterate backwards so version A ends up above B after unshift()
    for (let i = incoming.length - 1; i >= 0; i--) {
      const s = incoming[i];
      if (!s.audioUrl && !s.streamUrl) continue;
      const existing = this.songs.find((x) => x.id === s.id);
      if (existing) {
        if (s.audioUrl) existing.audioUrl = s.audioUrl;
        if (s.streamUrl) existing.streamUrl = s.streamUrl;
        if (s.imageUrl) existing.imageUrl = s.imageUrl;
        if (s.duration) existing.duration = s.duration;
        existing.title = s.title;
        existing.tags = s.tags;
        if (s.lyrics) existing.lyrics = s.lyrics;
        existing.fileName = names[i];
      } else {
        this.songs.unshift({
          id: s.id,
          taskId: job.taskId,
          title: s.title,
          tags: s.tags,
          lyrics: s.lyrics,
          duration: s.duration,
          audioUrl: s.audioUrl,
          streamUrl: s.streamUrl,
          imageUrl: s.imageUrl,
          fileName: names[i],
          model: job.params.model,
          createdAt: Date.now(),
          params: { ...job.params },
        });
      }
    }
  }
}

export const kieLibrary = new KieLibrary();
