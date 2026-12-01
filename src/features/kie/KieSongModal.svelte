<script lang="ts">
  import { kieLibrary, type KieSongRecord } from './kieLibrary.svelte';
  import {
    KIE_MODELS,
    KIE_FILE_RETENTION_DAYS,
    NON_CUSTOM_PROMPT_MAX,
    TITLE_MAX,
    DEFAULT_CALLBACK_URL,
    defaultParams,
    validateParams,
    type KieParams,
  } from './kie';
  import { isDesktop } from '../../lib/utils/platform';
  import {
    Sparkles,
    X,
    Key,
    Play,
    Pause,
    Plus,
    Check,
    Trash2,
    RotateCcw,
    ExternalLink,
    Loader2,
    Music,
    AlertCircle,
    ListMusic,
    Sliders,
  } from '@lucide/svelte';

  let isOpen = $state(false);
  let params = $state<KieParams>(defaultParams());
  let submitting = $state(false);
  let formError = $state('');
  let selected = $state<string[]>([]);
  let adding = $state(false);
  let addMessage = $state('');
  let playingId = $state<string | null>(null);
  let showAdvanced = $state(false);
  let audioEl: HTMLAudioElement | null = null;

  export function open() {
    isOpen = true;
  }

  export function close() {
    stopPreview();
    isOpen = false;
  }

  const model = $derived(KIE_MODELS.find((m) => m.id === params.model) ?? KIE_MODELS[0]);
  const promptMax = $derived(params.mode === 'auto' ? NON_CUSTOM_PROMPT_MAX : model.maxPrompt);
  const readySongs = $derived(kieLibrary.songs.filter((s) => kieLibrary.isReady(s)));
  const selectableIds = $derived(
    readySongs.filter((s) => !kieLibrary.isInPlaylist(s)).map((s) => s.id)
  );
  const selectedCount = $derived(selected.filter((id) => selectableIds.includes(id)).length);

  const STATUS_TEXT: Record<string, string> = {
    PENDING: 'Menunggu antrean di Kie…',
    TEXT_SUCCESS: 'Lirik selesai, sedang membuat audio…',
    FIRST_SUCCESS: 'Lagu pertama siap, menunggu yang kedua…',
  };

  function fmtDur(sec: number): string {
    if (!sec) return '--:--';
    return `${Math.floor(sec / 60)}:${Math.floor(sec % 60).toString().padStart(2, '0')}`;
  }

  async function openExternal(url: string) {
    if (isDesktop()) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        await invoke('open_external_url', { url });
        return;
      } catch {
        try {
          const { openUrl } = await import('@tauri-apps/plugin-opener');
          await openUrl(url);
          return;
        } catch {
          /* fall through to window.open */
        }
      }
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  async function submit() {
    formError = '';
    const err = validateParams(params);
    if (err) {
      formError = err;
      return;
    }
    if (!kieLibrary.apiKey.trim()) {
      formError = 'Masukkan API key Kie.ai dulu di kolom paling atas.';
      return;
    }
    submitting = true;
    try {
      await kieLibrary.generate(params);
    } catch (e: any) {
      formError = e?.message || String(e);
    } finally {
      submitting = false;
    }
  }

  async function regenerate(song: KieSongRecord) {
    formError = '';
    try {
      await kieLibrary.generate({ ...song.params });
    } catch (e: any) {
      formError = e?.message || String(e);
    }
  }

  function stopPreview() {
    if (audioEl) {
      audioEl.pause();
      audioEl = null;
    }
    playingId = null;
  }

  function togglePlay(song: KieSongRecord) {
    if (playingId === song.id) {
      stopPreview();
      return;
    }
    const url = song.audioUrl || song.streamUrl;
    if (!url) return;
    stopPreview();
    const a = new Audio(url);
    audioEl = a;
    playingId = song.id;
    a.onended = () => {
      if (playingId === song.id) stopPreview();
    };
    a.onerror = () => {
      if (playingId === song.id) {
        stopPreview();
        addMessage = 'Gagal memutar pratinjau (file mungkin sudah kedaluwarsa di Kie).';
      }
    };
    a.play().catch(() => {
      if (playingId === song.id) stopPreview();
    });
  }

  function toggleSelect(id: string) {
    selected = selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id];
  }

  function selectAll() {
    selected = selectedCount === selectableIds.length ? [] : [...selectableIds];
  }

  async function addIds(ids: string[]) {
    if (adding || ids.length === 0) return;
    adding = true;
    addMessage = '';
    try {
      const r = await kieLibrary.addToPlaylist(ids);
      const parts: string[] = [];
      if (r.added > 0) parts.push(`${r.added} lagu ditambahkan ke playlist.`);
      if (r.failed.length > 0) parts.push(r.failed.join(' • '));
      addMessage = parts.join(' ');
    } catch (e: any) {
      addMessage = e?.message || String(e);
    } finally {
      selected = selected.filter((id) => !ids.includes(id));
      adding = false;
    }
  }

  function setAuto(key: 'styleWeight' | 'weirdness', auto: boolean) {
    params[key] = auto ? null : 0.5;
  }
</script>

{#if isOpen}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    class="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
    onclick={(e) => e.target === e.currentTarget && close()}
  >
    <div class="bg-neutral-900 border border-neutral-800 rounded-2xl w-full max-w-6xl shadow-2xl overflow-hidden flex flex-col h-[88vh]">
      <!-- Header -->
      <div class="p-4 border-b border-neutral-800 flex items-center justify-between bg-neutral-950/60 shrink-0">
        <div class="flex items-center gap-2.5">
          <div class="w-8 h-8 rounded-lg bg-fuchsia-500/20 text-fuchsia-300 flex items-center justify-center border border-fuchsia-500/30">
            <Sparkles class="w-4 h-4" />
          </div>
          <div>
            <h3 class="font-bold text-sm text-neutral-100">Buat Lagu AI (Kie.ai)</h3>
            <p class="text-[11px] text-neutral-400">Setiap pembuatan menghasilkan 2 lagu. Pilih yang kamu suka lalu masukkan ke Playlist.</p>
          </div>
        </div>
        <button
          onclick={close}
          class="w-7 h-7 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 flex items-center justify-center transition-colors cursor-pointer"
        >
          <X class="w-4 h-4" />
        </button>
      </div>

      <!-- API key -->
      <div class="px-4 py-3 bg-neutral-950/80 border-b border-neutral-800 text-xs shrink-0 space-y-2">
        <div class="flex items-center gap-2">
          <Key class="w-4 h-4 text-fuchsia-300 shrink-0" />
          <input
            type="password"
            placeholder="API key Kie.ai"
            value={kieLibrary.apiKey}
            oninput={(e) => kieLibrary.setApiKey(e.currentTarget.value)}
            class="flex-1 bg-neutral-900 border border-neutral-800 rounded-lg px-2.5 py-1.5 text-xs text-neutral-200 placeholder-neutral-500 focus:border-fuchsia-500 outline-none"
          />
          <button
            onclick={() => openExternal('https://kie.ai/api-key')}
            class="px-2.5 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-300 flex items-center gap-1.5 cursor-pointer"
          >
            <ExternalLink class="w-3.5 h-3.5" /> Dapatkan key
          </button>
          <button
            onclick={() => (showAdvanced = !showAdvanced)}
            class="px-2.5 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-300 cursor-pointer"
            title="Pengaturan lanjutan"
          >
            <Sliders class="w-3.5 h-3.5" />
          </button>
        </div>
        {#if showAdvanced}
          <div class="flex items-center gap-2">
            <span class="text-neutral-400 shrink-0">Callback URL</span>
            <input
              type="text"
              value={kieLibrary.callBackUrl}
              oninput={(e) => kieLibrary.setCallBackUrl(e.currentTarget.value)}
              class="flex-1 bg-neutral-900 border border-neutral-800 rounded-lg px-2.5 py-1.5 text-xs text-neutral-200 focus:border-fuchsia-500 outline-none font-mono"
            />
            <button
              onclick={() => kieLibrary.setCallBackUrl(DEFAULT_CALLBACK_URL)}
              class="px-2 py-1.5 rounded-lg bg-neutral-900 border border-neutral-800 text-neutral-400 hover:text-neutral-200 cursor-pointer"
            >
              Reset
            </button>
          </div>
          <p class="text-[10px] text-neutral-500">
            Kie mewajibkan callback URL pada setiap permintaan. Aplikasi ini mengambil hasil lewat polling, jadi nilai bawaan sudah cukup.
          </p>
        {/if}
      </div>

      <!-- Body -->
      <div class="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <!-- Form -->
        <div class="overflow-y-auto p-4 space-y-3 border-b lg:border-b-0 lg:border-r border-neutral-800 text-xs">
          <div class="flex bg-neutral-950 p-0.5 rounded-lg border border-neutral-800 w-fit">
            <button
              class={`px-3 py-1.5 rounded text-xs font-medium cursor-pointer ${params.mode === 'auto' ? 'bg-neutral-800 text-fuchsia-300' : 'text-neutral-400'}`}
              onclick={() => (params.mode = 'auto')}
            >
              Otomatis (deskripsi)
            </button>
            <button
              class={`px-3 py-1.5 rounded text-xs font-medium cursor-pointer ${params.mode === 'custom' ? 'bg-neutral-800 text-fuchsia-300' : 'text-neutral-400'}`}
              onclick={() => (params.mode = 'custom')}
            >
              Kustom (lirik + style)
            </button>
          </div>

          <div>
            <span class="block text-neutral-400 mb-1 font-medium">Model</span>
            <select
              bind:value={params.model}
              class="w-full bg-neutral-950 border border-neutral-800 rounded-lg p-2 text-neutral-200 focus:border-fuchsia-500 outline-none cursor-pointer"
            >
              {#each KIE_MODELS as m}
                <option value={m.id}>{m.label}</option>
              {/each}
            </select>
          </div>

          {#if params.mode === 'custom'}
            <div>
              <div class="flex justify-between text-neutral-400 mb-1 font-medium">
                <span>Judul</span><span class="text-[10px]">{params.title.length}/{TITLE_MAX}</span>
              </div>
              <input
                type="text"
                bind:value={params.title}
                maxlength={TITLE_MAX}
                placeholder="Contoh: A Little Closer to the Sky"
                class="w-full bg-neutral-950 border border-neutral-800 rounded-lg p-2 text-neutral-200 placeholder-neutral-600 focus:border-fuchsia-500 outline-none"
              />
            </div>
            <div>
              <div class="flex justify-between text-neutral-400 mb-1 font-medium">
                <span>Style</span><span class="text-[10px]">{params.style.length}/{model.maxStyle}</span>
              </div>
              <textarea
                bind:value={params.style}
                rows="3"
                maxlength={model.maxStyle}
                placeholder="Feel-good acoustic indie pop, 96 BPM, warm female vocal, fingerpicked guitar…"
                class="w-full bg-neutral-950 border border-neutral-800 rounded-lg p-2 text-neutral-200 placeholder-neutral-600 focus:border-fuchsia-500 outline-none resize-y"
              ></textarea>
              <p class="text-[10px] text-neutral-500 mt-1">Hindari nama artis/band; Kie sering menolaknya.</p>
            </div>
          {/if}

          <label class="flex items-center gap-2 text-neutral-300 cursor-pointer">
            <input type="checkbox" bind:checked={params.instrumental} class="accent-fuchsia-500 w-4 h-4" />
            Instrumental (tanpa vokal)
          </label>

          {#if !(params.mode === 'custom' && params.instrumental)}
            <div>
              <div class="flex justify-between text-neutral-400 mb-1 font-medium">
                <span>{params.mode === 'auto' ? 'Deskripsi lagu' : 'Lirik'}</span>
                <span class={`text-[10px] ${params.prompt.length > promptMax ? 'text-rose-400' : ''}`}>{params.prompt.length}/{promptMax}</span>
              </div>
              <textarea
                bind:value={params.prompt}
                rows={params.mode === 'auto' ? 5 : 9}
                placeholder={params.mode === 'auto'
                  ? 'Lagu pop akustik ceria tentang pagi hari di kafe, vokal wanita, gitar fingerpicking…'
                  : '[Verse 1]\nI opened up the window wide…\n\n[Chorus]\n…'}
                class="w-full bg-neutral-950 border border-neutral-800 rounded-lg p-2 text-neutral-200 placeholder-neutral-600 focus:border-fuchsia-500 outline-none resize-y"
              ></textarea>
            </div>
          {/if}

          <div>
            <span class="block text-neutral-400 mb-1 font-medium">Negative tags <span class="text-neutral-600 font-normal">opsional</span></span>
            <input
              type="text"
              bind:value={params.negativeTags}
              placeholder="heavy metal, distorted vocals"
              class="w-full bg-neutral-950 border border-neutral-800 rounded-lg p-2 text-neutral-200 placeholder-neutral-600 focus:border-fuchsia-500 outline-none"
            />
          </div>

          <div class="grid grid-cols-2 gap-2">
            {#each [['styleWeight', 'Kekuatan style'], ['weirdness', 'Keanehan / eksperimen']] as [key, label]}
              {@const k = key as 'styleWeight' | 'weirdness'}
              <div class="p-2.5 rounded-xl bg-neutral-950 border border-neutral-800 space-y-1.5">
                <div class="flex items-center justify-between text-neutral-300">
                  <span class="font-medium">{label}</span>
                  <button
                    onclick={() => setAuto(k, params[k] !== null)}
                    class={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer border ${params[k] === null ? 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-500/40' : 'bg-neutral-900 text-neutral-400 border-neutral-700'}`}
                  >
                    {params[k] === null ? 'AUTO' : params[k]?.toFixed(2)}
                  </button>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  disabled={params[k] === null}
                  value={params[k] ?? 0.5}
                  oninput={(e) => (params[k] = Number(e.currentTarget.value))}
                  class="w-full accent-fuchsia-500 disabled:opacity-30"
                />
              </div>
            {/each}
          </div>

          {#if params.mode === 'custom'}
            <div class="grid grid-cols-2 gap-2">
              <div>
                <span class="block text-neutral-400 mb-1 font-medium">Vokal</span>
                <select
                  bind:value={params.vocalGender}
                  disabled={params.instrumental}
                  class="w-full bg-neutral-950 border border-neutral-800 rounded-lg p-2 text-neutral-200 focus:border-fuchsia-500 outline-none cursor-pointer disabled:opacity-40"
                >
                  <option value="">Otomatis</option>
                  <option value="f">Wanita</option>
                  <option value="m">Pria</option>
                </select>
              </div>
              <div>
                <span class="block text-neutral-400 mb-1 font-medium">Persona ID <span class="text-neutral-600 font-normal">opsional</span></span>
                <input
                  type="text"
                  bind:value={params.personaId}
                  placeholder="persona_123"
                  class="w-full bg-neutral-950 border border-neutral-800 rounded-lg p-2 text-neutral-200 placeholder-neutral-600 focus:border-fuchsia-500 outline-none"
                />
              </div>
            </div>
          {/if}

          {#if formError}
            <div class="p-2.5 rounded-lg bg-rose-950/50 border border-rose-900 text-rose-300 flex gap-2">
              <AlertCircle class="w-4 h-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          {/if}

          <button
            onclick={submit}
            disabled={submitting}
            class="w-full py-2.5 rounded-xl bg-fuchsia-500 hover:bg-fuchsia-400 disabled:opacity-60 text-neutral-950 font-bold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.99] cursor-pointer"
          >
            {#if submitting}
              <Loader2 class="w-4 h-4 animate-spin" /> Mengirim ke Kie…
            {:else}
              <Sparkles class="w-4 h-4" /> Buat 2 Lagu
            {/if}
          </button>
          <p class="text-[10px] text-neutral-500 text-center">Memakai kredit Kie.ai kamu. Biasanya selesai dalam 1–3 menit.</p>
        </div>

        <!-- Library -->
        <div class="flex flex-col min-h-0 text-xs">
          <div class="px-4 py-3 border-b border-neutral-800 flex items-center justify-between bg-neutral-950/40 shrink-0">
            <div class="flex items-center gap-2 text-neutral-200 font-semibold">
              <Music class="w-4 h-4 text-fuchsia-300" /> Library
              <span class="px-1.5 py-0.5 rounded-full bg-neutral-800 text-neutral-300 text-[10px] font-mono">{readySongs.length}</span>
            </div>
            <button
              onclick={selectAll}
              disabled={selectableIds.length === 0}
              class="px-2.5 py-1 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-300 disabled:opacity-40 cursor-pointer"
            >
              {selectedCount === selectableIds.length && selectableIds.length > 0 ? 'Batal pilih' : 'Pilih semua'}
            </button>
          </div>

          <div class="flex-1 overflow-y-auto p-3 space-y-2 min-h-0">
            {#each kieLibrary.jobs as job (job.taskId)}
              <div class={`p-3 rounded-xl border ${job.error ? 'bg-rose-950/30 border-rose-900/70' : 'bg-neutral-950 border-fuchsia-500/30'}`}>
                {#if job.error}
                  <div class="flex gap-2 text-rose-300">
                    <AlertCircle class="w-4 h-4 shrink-0 mt-0.5" />
                    <div class="min-w-0">
                      <div class="font-semibold">Gagal: {job.params.title || job.params.prompt.slice(0, 40) || 'lagu'}</div>
                      <div class="text-[11px] mt-0.5 break-words">{job.error}</div>
                      <div class="flex gap-2 mt-2">
                        <button onclick={() => kieLibrary.retryJob(job.taskId)} class="px-2 py-1 rounded-lg bg-neutral-900 border border-neutral-700 text-neutral-200 cursor-pointer">Cek lagi</button>
                        <button onclick={() => kieLibrary.dismissJob(job.taskId)} class="px-2 py-1 rounded-lg bg-neutral-900 border border-neutral-700 text-neutral-400 cursor-pointer">Tutup</button>
                      </div>
                    </div>
                  </div>
                {:else}
                  <div class="flex items-center gap-3">
                    <Loader2 class="w-5 h-5 text-fuchsia-300 animate-spin shrink-0" />
                    <div class="min-w-0">
                      <div class="font-semibold text-neutral-200 truncate">{job.params.title || job.params.prompt.slice(0, 50) || 'Lagu baru'}</div>
                      <div class="text-[11px] text-neutral-400">{STATUS_TEXT[job.status] ?? 'Sedang diproses…'}</div>
                    </div>
                  </div>
                {/if}
              </div>
            {/each}

            {#each kieLibrary.songs as song (song.id)}
              {@const inPl = kieLibrary.isInPlaylist(song)}
              {@const ready = kieLibrary.isReady(song)}
              {@const busy = kieLibrary.busyIds.includes(song.id)}
              <div class={`p-2.5 rounded-xl border flex gap-3 ${selected.includes(song.id) ? 'bg-fuchsia-500/5 border-fuchsia-500/40' : 'bg-neutral-950 border-neutral-800'}`}>
                <div class="flex items-center">
                  <input
                    type="checkbox"
                    disabled={!ready || inPl}
                    checked={selected.includes(song.id)}
                    onchange={() => toggleSelect(song.id)}
                    class="accent-fuchsia-500 w-4 h-4 cursor-pointer disabled:opacity-30"
                    title={inPl ? 'Sudah ada di playlist' : 'Pilih lagu'}
                  />
                </div>
                {#if song.imageUrl}
                  <img src={song.imageUrl} alt="" loading="lazy" class="w-14 h-14 rounded-lg object-cover bg-neutral-800 shrink-0" />
                {:else}
                  <div class="w-14 h-14 rounded-lg bg-neutral-800 flex items-center justify-center shrink-0"><Music class="w-5 h-5 text-neutral-500" /></div>
                {/if}
                <div class="min-w-0 flex-1">
                  <div class="flex items-center gap-2">
                    <div class="font-semibold text-neutral-100 truncate">{song.title}</div>
                    {#if inPl}
                      <span class="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[10px] font-semibold shrink-0 flex items-center gap-1"><Check class="w-3 h-3" /> Di playlist</span>
                    {:else if !ready}
                      <span class="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[10px] font-semibold shrink-0">Streaming</span>
                    {:else if kieLibrary.isExpired(song)}
                      <span class="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300 text-[10px] font-semibold shrink-0" title={`File Kie hanya disimpan ${KIE_FILE_RETENTION_DAYS} hari`}>Mungkin kedaluwarsa</span>
                    {/if}
                  </div>
                  <div class="text-[10px] text-neutral-500 truncate">{song.tags || song.params.style || '—'}</div>
                  <div class="text-[10px] text-neutral-500 font-mono mt-0.5">{fmtDur(song.duration)} • {song.model}</div>
                  <div class="flex flex-wrap items-center gap-1.5 mt-2">
                    <button
                      onclick={() => togglePlay(song)}
                      class="px-2.5 py-1 rounded-lg bg-fuchsia-500 hover:bg-fuchsia-400 text-neutral-950 font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      {#if playingId === song.id}<Pause class="w-3 h-3" /> Jeda{:else}<Play class="w-3 h-3" /> Putar{/if}
                    </button>
                    <button
                      onclick={() => addIds([song.id])}
                      disabled={!ready || inPl || busy || adding}
                      class="px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-300 font-semibold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                    >
                      {#if busy}<Loader2 class="w-3 h-3 animate-spin" /> Mengunduh…{:else}<Plus class="w-3 h-3" /> Playlist{/if}
                    </button>
                    {#if ready}
                      <button
                        onclick={() => openExternal(song.audioUrl)}
                        class="px-2 py-1 rounded-lg bg-neutral-900 border border-neutral-800 text-neutral-300 hover:text-white flex items-center gap-1 cursor-pointer"
                        title="Buka / unduh file audio"
                      >
                        <ExternalLink class="w-3 h-3" /> Buka
                      </button>
                    {/if}
                    <button
                      onclick={() => regenerate(song)}
                      class="px-2 py-1 rounded-lg bg-neutral-900 border border-neutral-800 text-neutral-300 hover:text-white flex items-center gap-1 cursor-pointer"
                      title="Buat ulang dengan pengaturan yang sama (memakai kredit)"
                    >
                      <RotateCcw class="w-3 h-3" /> Ulang
                    </button>
                    <button
                      onclick={() => kieLibrary.removeSong(song.id)}
                      class="p-1.5 rounded-lg bg-neutral-900 border border-neutral-800 text-neutral-500 hover:text-rose-400 cursor-pointer ml-auto"
                      title="Hapus dari library"
                    >
                      <Trash2 class="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            {/each}

            {#if kieLibrary.songs.length === 0 && kieLibrary.jobs.length === 0}
              <div class="p-10 border border-dashed border-neutral-800 rounded-2xl text-center space-y-2">
                <Music class="w-8 h-8 text-neutral-600 mx-auto" />
                <div class="text-neutral-300 font-semibold text-sm">Library masih kosong</div>
                <p class="text-neutral-500 text-xs max-w-xs mx-auto">Isi form di kiri lalu klik "Buat 2 Lagu". Hasilnya muncul di sini dan bisa dipilih untuk dimasukkan ke Playlist.</p>
              </div>
            {/if}
          </div>

          <!-- Footer action bar -->
          <div class="p-3 border-t border-neutral-800 bg-neutral-950 shrink-0 space-y-2">
            {#if addMessage}
              <div class="text-[11px] text-neutral-300 break-words">{addMessage}</div>
            {/if}
            <div class="flex items-center justify-between gap-2">
              <span class="text-[11px] text-neutral-500">File di Kie hanya disimpan {KIE_FILE_RETENTION_DAYS} hari. Tambahkan ke Playlist agar tersimpan di proyek.</span>
              <button
                onclick={() => addIds([...selected])}
                disabled={selectedCount === 0 || adding}
                class="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-neutral-950 font-bold text-xs flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                {#if adding}<Loader2 class="w-4 h-4 animate-spin" /> Memproses…{:else}<ListMusic class="w-4 h-4" /> Tambah {selectedCount} ke Playlist{/if}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
{/if}
