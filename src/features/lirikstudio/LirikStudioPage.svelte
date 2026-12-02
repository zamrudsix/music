<script lang="ts">
  import { onMount } from 'svelte';
  import '../kiestudio/kie.css';
  import './lirik.css';
  import KieIcon from '../kiestudio/KieIcon.svelte';
  import { ago } from '../kiestudio/kieApi';
  import { lirikStudio as ls, LIRIK_MAX, STYLE_MAX, TITLE_MAX, WISH_MAX } from './lirikStudio.svelte';
  import { ATMOSPHERES, CATEGORIES, LANGUAGES, MOODS, PROVIDERS, SPOKEN, SPOKEN_NOTE, VOCALS } from './lirikData';
  import { keyHint } from '../kiestudio/kieStudio.svelte';

  onMount(() => ls.start());

  let keyDraft = $state('');
  let keyMsg = $state('');

  const f = $derived(ls.form);
  const r = $derived(ls.result);
  const provider = $derived(PROVIDERS.find((p) => p.id === ls.ai.provider) ?? PROVIDERS[0]);
  const keyCount = $derived(ls.ai.keys.length);

  function onKey(e: KeyboardEvent) {
    if (e.ctrlKey && e.key === 'Enter') {
      e.preventDefault();
      void ls.generate();
    }
  }

  function addKeys() {
    const n = ls.addKeys(keyDraft);
    keyMsg = n ? `${n} key ditambahkan.` : 'Tidak ada key baru yang valid.';
    if (n) keyDraft = '';
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="ks ls ks-root" onkeydown={onKey}>
  <div class="topbar">
    <div class="brandmini">
      <span class="mark"><KieIcon name="lyrics" /></span>
      <div>
        <b>Lirik <i>Studio</i></b>
        <small>AI Lyrics & Style</small>
      </div>
    </div>
    <div style="margin-left:auto;display:flex;gap:8px">
      <button class="small-btn" onclick={() => (ls.historyOpen = !ls.historyOpen)} title="Riwayat lirik">
        <KieIcon name="history" size="xs" /> Riwayat
        {#if ls.history.length}<span class="pill gold" style="padding:0 7px;font-size:10px">{ls.history.length}</span>{/if}
      </button>
      <button class="small-btn" onclick={() => (ls.settingsOpen = true)} title="Model AI & API key">
        <KieIcon name="gear" size="xs" /> Pengaturan
      </button>
    </div>
  </div>

  <div class="panes" class:with-history={ls.historyOpen}>
    <!-- ───────── FORM ───────── -->
    <section class="pane">
      <div class="pane-head">
        <div class="head-title">
          <span class="head-ic"><KieIcon name="note" /></span>
          <div>
            <div class="eyebrow">Lirik Studio › Bahan Lagu</div>
            <h1>Bahan Lagu</h1>
          </div>
        </div>
        <button class="small-btn" onclick={() => ls.resetForm()}><KieIcon name="reset" size="xs" /> Reset</button>
      </div>

      <div class="pane-scroll">
        {#if ls.error}
          <div class="error" role="alert"><span class="err-line"><KieIcon name="alert" size="sm" /><span>{ls.error}</span></span></div>
        {/if}

        <div class="group">
          <div class="field">
            <div class="field-top">
              <label for="ls-wish">Ceritakan keinginanmu</label>
              <small class:warn={f.wish.length >= WISH_MAX}>{f.wish.length}/{WISH_MAX}</small>
            </div>
            <textarea
              id="ls-wish"
              class="wish"
              maxlength={WISH_MAX}
              spellcheck="false"
              placeholder="Contoh: minta petunjuk dan rejeki dalam kehidupan ini"
              bind:value={ls.form.wish}
              oninput={() => ls.saveForm()}
            ></textarea>
          </div>

          <div class="form-grid">
            <div class="field span2">
              <label for="ls-lang">Bahasa lirik</label>
              <select id="ls-lang" bind:value={ls.form.language} onchange={() => ls.saveForm()}>
                {#each LANGUAGES as l}<option value={l.value}>{l.label}</option>{/each}
              </select>
            </div>

            <div class="field">
              <div class="field-top"><label for="ls-cat">Kategori</label>{#if !f.categoryId}<small>pilih dulu</small>{/if}</div>
              <select id="ls-cat" value={f.categoryId} onchange={(e) => ls.setCategory((e.currentTarget as HTMLSelectElement).value)}>
                <option value="" disabled>Pilih kategori…</option>
                {#each CATEGORIES as c}<option value={c.id}>{c.label}</option>{/each}
              </select>
            </div>
            <div class="field">
              <div class="field-top"><label for="ls-genre">Genre</label></div>
              <select id="ls-genre" bind:value={ls.form.genre} disabled={!f.categoryId} onchange={() => ls.saveForm()}>
                <option value="" disabled>{f.categoryId ? 'Pilih genre…' : '—'}</option>
                {#each ls.genres as g}<option value={g}>{g}</option>{/each}
              </select>
            </div>

            <div class="field">
              <label for="ls-mood">Mood</label>
              <select id="ls-mood" bind:value={ls.form.mood} onchange={() => ls.saveForm()}>
                {#each MOODS as m}<option value={m}>{m}</option>{/each}
              </select>
            </div>
            <div class="field">
              <label for="ls-vocal">Vokal</label>
              <select id="ls-vocal" bind:value={ls.form.vocal} disabled={f.instrumental} onchange={() => ls.saveForm()}>
                {#each VOCALS as v}<option value={v.value}>{v.label}</option>{/each}
              </select>
            </div>

            <div class="field">
              <label for="ls-spoken">Spoken word</label>
              <select id="ls-spoken" bind:value={ls.form.spoken} disabled={f.instrumental} onchange={() => ls.saveForm()}>
                {#each SPOKEN as s}<option value={s.value}>{s.label}</option>{/each}
              </select>
              <p class="note">{SPOKEN_NOTE[f.spoken]}</p>
            </div>
            <div class="field">
              <label for="ls-atm">Suasana</label>
              <select id="ls-atm" bind:value={ls.form.atmosphere} onchange={() => ls.saveForm()}>
                {#each ATMOSPHERES as a}<option value={a.value}>{a.label}</option>{/each}
              </select>
              <p class="note">Style mengikuti genre dan mood.</p>
            </div>

            <label class="check span2">
              <input type="checkbox" bind:checked={ls.form.instrumental} onchange={() => ls.saveForm()} />
              <span>Instrumental (tanpa lirik) — tetap dapat judul &amp; style musik.</span>
            </label>
          </div>
        </div>

        <button class="engine" onclick={() => (ls.settingsOpen = true)} title="Ubah model / API key">
          <span class="dot" class:ok={keyCount > 0}></span>
          <span>
            <b>{keyCount ? `${keyCount} API key aktif` : 'Belum ada API key'}</b>
            <small>{provider.label.split(' (')[0]} · {ls.ai.model || 'model belum diisi'}</small>
          </span>
          <KieIcon name="gear" size="sm" />
        </button>
      </div>

      <div class="composer-foot">
        {#if ls.busy}
          <button class="clear-btn" onclick={() => ls.cancel()}><KieIcon name="close" size="sm" /> Batal</button>
        {/if}
        <button class="generate-btn" onclick={() => ls.generate()} disabled={ls.busy || !ls.ready}>
          {#if ls.busy}<span class="spinner"></span> Menulis… {ls.elapsed}s{:else}<KieIcon name="check" /> Buat Lirik{/if}
        </button>
      </div>
    </section>

    <!-- ───────── HASIL ───────── -->
    <section class="pane">
      <div class="pane-head">
        <div class="head-title">
          <div>
            <div class="eyebrow gold">Hasil lirik dan style</div>
            <div class="muted" style="font-size:11px">Mohon diperiksa kembali — hasil AI kadang masih memberikan kesalahan.</div>
          </div>
        </div>
      </div>

      {#if ls.busy}
        <div class="loading">
          <span class="spinner"></span>
          <b>Sedang menulis lirik &amp; menyusun style…</b>
          <small>{f.genre} · {f.mood} · {ls.elapsed} detik</small>
        </div>
      {:else if !r}
        <div class="empty">
          <span class="empty-ic"><KieIcon name="lyrics" size="lg" /></span>
          <b>Belum ada hasil</b>
          <p>Isi bahan lagu di sebelah kiri lalu tekan <b>Buat Lirik</b>. Hasilnya bisa diedit, disalin, atau dikirim langsung ke Kie Studio.</p>
        </div>
      {:else}
        <div class="result-scroll">
          <div class="r-block">
            <div class="r-head">
              <span class="eyebrow">Judul lagu</span><span class="cnt">{r.title.length} karakter</span>
              <button class="small-btn" onclick={() => ls.copy(r.title, 'Judul')}><KieIcon name="copy" size="xs" /> Salin</button>
            </div>
            <input class="r-title" type="text" maxlength={TITLE_MAX} value={r.title} oninput={(e) => ls.updateResult({ title: (e.currentTarget as HTMLInputElement).value })} />
          </div>

          <div class="r-block">
            <div class="r-head">
              <span class="eyebrow">Style</span><span class="cnt" class:warn={r.style.length > STYLE_MAX}>{r.style.length}/1000 karakter</span>
              <button class="small-btn" onclick={() => ls.copy(r.style, 'Style')}><KieIcon name="copy" size="xs" /> Salin</button>
            </div>
            <textarea class="r-style" spellcheck="false" value={r.style} oninput={(e) => ls.updateResult({ style: (e.currentTarget as HTMLTextAreaElement).value })}></textarea>
          </div>

          <div class="r-block">
            <div class="r-head">
              <span class="eyebrow">Lirik</span><span class="cnt" class:warn={r.lyrics.length > LIRIK_MAX}>{r.lyrics.length} karakter</span>
              <button class="small-btn" onclick={() => ls.copy(r.lyrics, 'Lirik')} disabled={!r.lyrics}><KieIcon name="copy" size="xs" /> Salin</button>
            </div>
            {#if r.lyrics || !f.instrumental}
              <textarea class="r-lyrics" spellcheck="false" value={r.lyrics} oninput={(e) => ls.updateResult({ lyrics: (e.currentTarget as HTMLTextAreaElement).value })}></textarea>
            {:else}
              <p class="muted" style="font-size:12.5px">Mode instrumental — tidak ada lirik. Judul dan style siap dipakai di Kie Studio.</p>
            {/if}
          </div>
        </div>
      {/if}

      <div class="r-foot">
        <div class="next">
          <span class="eyebrow">Lanjutkan ke</span>
          <b>Kie Studio</b>
          <small>Judul, lirik &amp; style akan diisi otomatis di Komposer.</small>
        </div>
        <div class="btns">
          <button class="ghost-btn" onclick={() => ls.saveTxt()} disabled={!r}><KieIcon name="download" size="sm" /> Simpan .txt</button>
          <button class="solid-btn" onclick={() => ls.sendToKie()} disabled={!r}><KieIcon name="send" size="sm" /> Kirim ke Kie Studio</button>
        </div>
      </div>
    </section>

    <!-- ───────── RIWAYAT ───────── -->
    {#if ls.historyOpen}
      <section class="pane hist-pane">
        <div class="pane-head">
          <div class="head-title">
            <span class="head-ic" style="width:34px;height:34px"><KieIcon name="history" size="sm" /></span>
            <div><div class="eyebrow">Tersimpan di perangkat</div><h1 style="font-size:16px">Riwayat</h1></div>
          </div>
          <div class="tools">
            {#if ls.history.length}<button class="small-btn danger" onclick={() => ls.clearHistory()}><KieIcon name="trash" size="xs" /> Kosongkan</button>{/if}
            <button class="icon-btn" onclick={() => (ls.historyOpen = false)} aria-label="Tutup"><KieIcon name="close" size="sm" /></button>
          </div>
        </div>
        <div class="hist-list">
          {#each ls.history as h (h.id)}
            <div class="hist-item" class:on={ls.activeHistoryId === h.id}>
              <button style="all:unset;display:block;width:100%;cursor:pointer" onclick={() => ls.openHistory(h)}>
                <b>{h.result.title}</b>
                <small>{h.form.genre} · {h.form.mood} · {ago(h.createdAt)}</small>
              </button>
              <button class="x" onclick={() => ls.removeHistory(h.id)} aria-label="Hapus"><KieIcon name="close" size="xs" /></button>
            </div>
          {:else}
            <div class="empty"><b>Riwayat kosong</b><p>Setiap lirik yang kamu buat tersimpan di sini.</p></div>
          {/each}
        </div>
      </section>
    {/if}
  </div>

  {#if ls.toastMsg}
    <div class="toast" role="status"><KieIcon name="check" size="xs" /><span>{ls.toastMsg}</span></div>
  {/if}

  <!-- ───────── PENGATURAN ───────── -->
  {#if ls.settingsOpen}
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="modal" onclick={(e) => e.target === e.currentTarget && (ls.settingsOpen = false)}>
      <div class="modal-card">
        <div class="modal-head">
          <div><span class="eyebrow gold">Lirik Studio</span><b>Model AI &amp; API key</b></div>
          <button class="icon-btn" onclick={() => (ls.settingsOpen = false)} aria-label="Tutup"><KieIcon name="close" size="sm" /></button>
        </div>

        <div class="field">
          <label for="ls-prov">Penyedia</label>
          <select id="ls-prov" value={ls.ai.provider} onchange={(e) => ls.setProvider((e.currentTarget as HTMLSelectElement).value)}>
            {#each PROVIDERS as p}<option value={p.id}>{p.label}</option>{/each}
          </select>
          <p class="hint">{provider.note}</p>
        </div>
        <div class="field">
          <label for="ls-url">Base URL</label>
          <input id="ls-url" type="text" spellcheck="false" bind:value={ls.ai.baseUrl} oninput={() => ls.saveAi()} placeholder="https://…/v1" />
        </div>
        <div class="field">
          <label for="ls-model">Model</label>
          <input id="ls-model" type="text" spellcheck="false" list="ls-models" bind:value={ls.ai.model} oninput={() => ls.saveAi()} placeholder="nama model" />
          <datalist id="ls-models">{#each provider.models as m}<option value={m}></option>{/each}</datalist>
        </div>

        <label for="ls-key" class="modal-label">API key <span class="optional">({keyCount} tersimpan · bergiliran, otomatis pindah bila kuota habis)</span></label>
        <div class="key-list" style="margin-bottom:10px">
          {#each ls.ai.keys as k, i}
            <div class="key-line" class:used={ls.lastKeyUsed === i}>
              <span class="key-no" style="width:26px;height:26px;border-radius:7px">{i + 1}</span>
              <code>{keyHint(k)}</code>
              {#if ls.lastKeyUsed === i}<i>terakhir dipakai</i>{/if}
              <button class="icon-btn" style="width:26px;height:26px" onclick={() => ls.removeKey(i)} aria-label="Hapus key"><KieIcon name="trash" size="xs" /></button>
            </div>
          {/each}
        </div>
        <div class="add-row">
          <input id="ls-key" type="password" spellcheck="false" autocomplete="off" placeholder="Tempel satu atau beberapa key (pisahkan spasi / baris)" bind:value={keyDraft} onkeydown={(e) => e.key === 'Enter' && addKeys()} />
          <button class="primary-btn" onclick={addKeys}>Tambah</button>
        </div>
        <div class="settings-message" class:err={keyMsg.startsWith('Tidak')}>{keyMsg}</div>
        <p class="hint">Key disimpan hanya di perangkat ini (localStorage) dan dikirim langsung ke penyedia yang kamu pilih.</p>
      </div>
    </div>
  {/if}
</div>
