/* QBank Study — offline question bank trainer (desktop + iPad + Android, one codebase) */
'use strict';
(function () {
  // ======================================================================= helpers
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LET = 'ABCDEFGH';
  const root = () => document.getElementById('app');
  const pad = n => String(n).padStart(2, '0');
  const fmtTime = ms => { const t = Math.floor((ms || 0) / 1000), h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60; return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`; };
  const pct = (a, b) => b ? Math.round(a * 100 / b) : 0;
  const pctLabel = (a, b) => (a > 0 && pct(a, b) === 0 ? '<1' : pct(a, b)) + '%';
  const nf = n => Number(n).toLocaleString('en-US');
  const plural = (n, w, ws) => `${nf(n)} ${n === 1 ? w : (ws || w + 's')}`;
  const today0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const fmtDate = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const fmtDateTime = t => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const isTouch = () => window.matchMedia('(hover: none)').matches;
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  const plain = html => String(html || '').replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();

  // review text (written for this app): lines = paragraphs, "- " bullets ("  - " nested), "## " headings, **bold**
  const richInline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  function richText(s) {
    return String(s || '').split(/\n/).filter(l => l.trim()).map(l => {
      const b = l.match(/^(\s*)[-•]\s+(.*)$/);
      if (b) return `<div class="li ${b[1].length >= 2 ? 'l2' : 'l1'}">${richInline(b[2])}</div>`;
      const h = l.match(/^\s*##\s+(.*)$/);
      if (h) return `<div class="hd">${richInline(h[1])}</div>`;
      return `<div class="p">${richInline(l.trim())}</div>`;
    }).join('');
  }

  const SVG = {
    back: '<path d="M15 18l-6-6 6-6"/>',
    next: '<path d="M9 18l6-6-6-6"/>',
    chev: '<path d="M9 6l6 6-6 6"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
    x: '<path d="M18 6L6 18M6 6l12 12"/>',
    dash: '<path d="M6 12h12"/>',
    flag: '<path d="M5 21V4"/><path d="M5 4h12l-2.5 4.5L17 13H5"/>',
    flagFill: '<path d="M5 21V4"/><path d="M5 4h12l-2.5 4.5L17 13H5z" fill="currentColor"/>',
    grid: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/>',
    chart: '<path d="M4 20h16"/><path d="M7 16v-5M12 16V6M17 16v-8"/>',
    sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
    play: '<path d="M7 5l12 7-12 7z" fill="currentColor"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    book: '<path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2z"/><path d="M4 21V5"/>',
    zoom: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6M11 8v6M8 11h6"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 001 1h14a1 1 0 001-1v-3"/>',
    download: '<path d="M12 4v12M7 11l5 5 5-5"/><path d="M4 16v3a1 1 0 001 1h14a1 1 0 001-1v-3"/>',
    redo: '<path d="M20 11a8 8 0 10-2.3 5.7"/><path d="M20 4v7h-7"/>',
    bolt: '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>',
  };
  const icon = (n, cls) => `<svg${cls ? ` class="${cls}"` : ''} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SVG[n]}</svg>`;

  // ======================================================================= storage
  const KEY = { progress: 'qbs.progress.v1', sessions: 'qbs.sessions.v1', settings: 'qbs.settings.v1', builder: 'qbs.builder.v1' };
  function load(k, def) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (e) { return def; } }
  let saveWarned = false;
  function save(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); }
    catch (e) { if (!saveWarned) { saveWarned = true; toast('Could not save progress: browser storage is full or blocked.'); } }
  }
  let progress = load(KEY.progress, {});   // id -> {c: last choice, ok: 1|0|-1, n: attempts, k: correct attempts, t: time, f: flagged}
  let sessions = load(KEY.sessions, []);   // newest first
  const settings = Object.assign({ theme: 'system', size: 'm', revealSub: false, tips: true }, load(KEY.settings, {}));
  const saveProgress = () => save(KEY.progress, progress);
  const saveSettings = () => save(KEY.settings, settings);
  function saveSessions() {
    // keep: unfinished (15), finished (30), temporary search sessions (2)
    let u = 0, f = 0, t = 0;
    sessions = sessions.filter(s => s.temp ? ++t <= 2 : s.finished ? ++f <= 30 : ++u <= 15);
    save(KEY.sessions, sessions);
  }

  // ======================================================================= IndexedDB (imported packs on iPad / Android)
  const idb = {
    db: null,
    open() {
      if (this.db) return Promise.resolve(this.db);
      return new Promise((res, rej) => {
        if (!window.indexedDB) return rej(new Error('IndexedDB is not available'));
        const r = indexedDB.open('qbank-study', 1);
        r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('subjects', { keyPath: 'code' }); d.createObjectStore('images'); };
        r.onsuccess = () => { this.db = r.result; res(this.db); };
        r.onerror = () => rej(r.error);
      });
    },
    async req(store, mode, fn) {
      const db = await this.open();
      return new Promise((res, rej) => {
        const tx = db.transaction(store, mode); const st = tx.objectStore(store);
        const r = fn(st);
        tx.oncomplete = () => res(r && 'result' in r ? r.result : undefined);
        tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error || new Error('Storage aborted'));
      });
    },
    getAll(store) { return this.req(store, 'readonly', st => st.getAll()); },
    get(store, key) { return this.req(store, 'readonly', st => st.get(key)); },
    clear(store) { return this.req(store, 'readwrite', st => st.clear()); },
    putMany(store, entries) { return this.req(store, 'readwrite', st => { for (const [k, v] of entries) k == null ? st.put(v) : st.put(v, k); }); },
  };

  // ======================================================================= data registry
  const ORDER = ['IM', 'SURG', 'PED', 'OB', 'GYN'];
  const data = { subjects: [], byCode: {}, all: [], byId: {}, byKey: {}, bundled: false };
  let bundleCodes = null;
  window.QB_SUBJECTS = codes => { bundleCodes = codes; };
  window.QB_NO_BUNDLE = () => { bundleCodes = null; };
  window.QB_LOAD = subj => addSubject(subj, 'bundled');

  function addSubject(subj, source) {
    if (data.byCode[subj.code]) return; // bundled data wins over imported copies
    subj.source = source;
    data.subjects.push(subj);
    data.byCode[subj.code] = subj;
  }
  function finalizeData() {
    const rank = s => { const i = ORDER.indexOf(s.code); return i < 0 ? 99 : i; };
    data.subjects.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
    data.all = []; data.byId = {}; data.byKey = {};
    for (const s of data.subjects) {
      s.questions.forEach((q, i) => {
        if (q.s < 0 || q.s == null) { let g = s.topics[q.t].subs.indexOf('General'); if (g < 0) { s.topics[q.t].subs.push('General'); g = s.topics[q.t].subs.length - 1; } q.s = g; }
        q.code = s.code; q.i = i; q.key = `${s.code}|${q.t}|${q.s}`;
        // effective answer: a reviewed answer (fixed or supplied key) wins over the bank's original q.a
        q.k = q.r && q.r.ans != null && q.r.ans >= 0 ? q.r.ans : q.a;
        data.all.push(q); data.byId[q.id] = q;
        (data.byKey[q.key] = data.byKey[q.key] || []).push(q);
      });
    }
  }
  const subjOf = q => data.byCode[q.code];
  const topicOf = q => subjOf(q).topics[q.t].name;
  const subOf = q => subjOf(q).topics[q.t].subs[q.s] || '';

  function loadScript(src) {
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Could not load ' + src)); document.head.appendChild(s); });
  }
  async function loadImported() {
    const subs = await idb.getAll('subjects');
    for (const s of subs || []) addSubject(s, 'imported');
  }

  // images: bundled -> files next to the app; imported -> blobs in IndexedDB
  const blobUrls = {};
  async function imgSrc(ref) {
    const s = data.byCode[ref.split('/')[0]];
    if (s && s.source === 'bundled') return 'data/img/' + ref;
    if (blobUrls[ref]) return blobUrls[ref];
    try { const b = await idb.get('images', ref); if (b) return (blobUrls[ref] = URL.createObjectURL(b)); } catch (e) { /* ignore */ }
    return '';
  }
  function hydrateImages(el) {
    $$('img[data-img]', el).forEach(async img => {
      img.classList.add('fig'); img.alt = 'Figure'; img.title = 'Click to enlarge';
      const src = await imgSrc(img.dataset.img);
      if (src) img.src = src; else img.replaceWith(Object.assign(document.createElement('div'), { className: 'hint', textContent: '[image not available]' }));
    });
  }

  // ======================================================================= progress
  function qStatus(q) { const r = progress[q.id]; if (!r || !r.n) return 'unused'; return r.ok === 1 ? 'correct' : r.ok === 0 ? 'incorrect' : 'nokey'; }
  const isFlagged = q => !!(progress[q.id] && progress[q.id].f);
  function recordAnswer(q, choice) {
    const ok = q.k < 0 ? -1 : (choice === q.k ? 1 : 0);
    const r = progress[q.id] || { n: 0, k: 0 };
    r.c = choice; r.ok = ok; r.n = (r.n || 0) + 1; if (ok === 1) r.k = (r.k || 0) + 1; r.t = Date.now();
    progress[q.id] = r;
    saveProgress();
  }
  function toggleFlag(q) {
    const r = progress[q.id] || { n: 0, k: 0 };
    r.f = r.f ? 0 : 1; if (!r.n) r.t = r.t || 0;
    progress[q.id] = r;
    saveProgress();
    return !!r.f;
  }
  function summarize(qs) {
    let ans = 0, ok = 0, bad = 0;
    for (const q of qs) { const st = qStatus(q); if (st !== 'unused') ans++; if (st === 'correct') ok++; else if (st === 'incorrect') bad++; }
    return { total: qs.length, ans, ok, bad, acc: ok + bad ? Math.round(ok * 100 / (ok + bad)) : null };
  }

  // ======================================================================= ui primitives
  function toast(msg) {
    $$('.toast').forEach(t => t.remove());
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; t.setAttribute('role', 'status');
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2800);
  }
  function confirmBox({ title, body, ok = 'OK', cancel = 'Cancel', danger = false }) {
    return new Promise(res => {
      const w = document.createElement('div'); w.className = 'modal-wrap';
      w.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}"><h2>${esc(title)}</h2>${body ? `<p>${body}</p>` : ''}<div class="actions">${cancel ? `<button class="btn" data-r="0">${esc(cancel)}</button>` : ''}<button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-r="1">${esc(ok)}</button></div></div>`;
      const done = v => { w.remove(); document.removeEventListener('keydown', kd, true); res(v); };
      const kd = e => { if (e.key === 'Escape') { e.stopPropagation(); done(false); } else if (e.key === 'Enter') { e.stopPropagation(); e.preventDefault(); done(true); } };
      w.onclick = e => { const b = e.target.closest('[data-r]'); if (b) done(b.dataset.r === '1'); else if (e.target === w) done(false); };
      document.addEventListener('keydown', kd, true);
      document.body.appendChild(w);
      $('[data-r="1"]', w).focus();
    });
  }
  function closeOverlays() {
    const els = $$('.drawer, .scrim, .lightbox');
    els.forEach(e => e.remove());
    return els.length > 0;
  }
  function openLightbox(src) {
    const w = document.createElement('div'); w.className = 'lightbox';
    w.innerHTML = `<div class="lb-bar"><button class="icon-btn" data-lb="zoom" title="Zoom">${icon('zoom')}</button><button class="icon-btn" data-lb="close" title="Close (Esc)">${icon('x')}</button></div><div class="lb-body"><img src="${esc(src)}" alt="Figure"></div>`;
    w.onclick = e => {
      const b = e.target.closest('[data-lb]');
      if ((b && b.dataset.lb === 'close') || e.target.classList.contains('lb-body')) w.remove();
      else if (e.target.tagName === 'IMG' || b) w.classList.toggle('zoom');
    };
    document.body.appendChild(w);
  }
  function downloadText(name, text) {
    const file = new File([text], name, { type: 'application/json' });
    if (isTouch() && navigator.canShare && navigator.canShare({ files: [file] })) {
      return navigator.share({ files: [file], title: name }).catch(() => {});
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  function pickFile(accept) {
    return new Promise(res => {
      const i = document.createElement('input'); i.type = 'file'; i.accept = accept || '';
      i.onchange = () => res(i.files && i.files[0]);
      i.click();
    });
  }
  const readText = f => f.text ? f.text() : new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsText(f); });

  function topbar(opts) {
    const left = opts.back
      ? `<button class="icon-btn" data-go="${opts.back}" aria-label="Back" title="Back">${icon('back')}</button>`
      : `<div class="brand"><img src="app/icons/icon-192.png" alt="">QBank Study</div>`;
    return `<header class="topbar">${left}${opts.title ? `<div class="title">${esc(opts.title)}</div>` : ''}<div class="spacer"></div>${opts.right || ''}</header>`;
  }
  const navIcons = () => `<button class="icon-btn" data-go="#/search" title="Search questions" aria-label="Search">${icon('search')}</button><button class="icon-btn" data-go="#/stats" title="Statistics" aria-label="Statistics">${icon('chart')}</button><button class="icon-btn" data-go="#/settings" title="Settings" aria-label="Settings">${icon('sliders')}</button>`;
  function bar(ok, bad, total) {
    const a = total ? ok * 100 / total : 0, b = total ? bad * 100 / total : 0;
    return `<div class="bar" aria-hidden="true"><span class="b-ok" style="width:${a}%"></span><span class="b-bad" style="width:${b}%"></span></div>`;
  }
  function render(html, after) {
    const el = root();
    el.onclick = null; el.oncontextmenu = null; el.ontouchstart = null; el.ontouchmove = null; el.ontouchend = null; el.oninput = null; el.onchange = null; el.onkeydown = null;
    el.innerHTML = html;
    if (after) after(el);
  }

  // ======================================================================= theme
  const darkMQ = window.matchMedia('(prefers-color-scheme: dark)');
  function applySettings() {
    const theme = settings.theme === 'system' ? (darkMQ.matches ? 'dark' : 'light') : settings.theme;
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.size = settings.size;
    const m = $('meta[name="theme-color"]'); if (m) m.content = theme === 'dark' ? '#172027' : '#ffffff';
  }
  if (darkMQ.addEventListener) darkMQ.addEventListener('change', applySettings); else if (darkMQ.addListener) darkMQ.addListener(applySettings);

  // ======================================================================= router
  let view = null;
  function route() {
    if (view && view.leave) view.leave();
    view = null;
    closeOverlays();
    const parts = location.hash.replace(/^#\/?/, '').split('/');
    const r = parts[0] || 'home';
    if (!data.all.length && r !== 'settings') { renderOnboarding(); return; }
    switch (r) {
      case 'new': renderBuilder(parts[1]); break;
      case 's': renderSession(parts[1], parts[2]); return; // keeps its own scroll
      case 'sum': renderSummary(parts[1]); break;
      case 'stats': renderStats(); break;
      case 'search': renderSearch(decodeURIComponent(parts.slice(1).join('/') || '')); break;
      case 'settings': renderSettings(); break;
      default: renderHome();
    }
    window.scrollTo(0, 0);
  }
  function go(h) { if (location.hash === h) route(); else location.hash = h; }
  document.addEventListener('click', e => {
    const g = e.target.closest('[data-go]');
    if (g) { e.preventDefault(); go(g.dataset.go); }
  });

  // ======================================================================= sessions
  function newSession(qs, opts) {
    if (!qs.length) { toast('No questions match.'); return; }
    const s = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      name: opts.name || 'Session', mode: opts.mode || 'tutor', created: Date.now(),
      qids: qs.map(q => q.id), cur: opts.start || 0, ans: {}, done: {}, strike: {}, elapsed: 0, finished: false,
    };
    if (opts.temp) { s.temp = true; s.query = opts.query; }
    sessions.unshift(s);
    saveSessions();
    go('#/s/' + s.id);
  }
  function sessionResults(s) {
    let ok = 0, bad = 0, omit = 0, nokey = 0;
    const rows = s.qids.map((id, i) => {
      const q = data.byId[id]; if (!q) return null;
      const c = s.ans[i]; const sub = s.done[i] || s.finished;
      let st;
      if (!sub || c === undefined) { st = 'omit'; omit++; }
      else if (q.k < 0) { st = 'nokey'; nokey++; }
      else if (c === q.k) { st = 'ok'; ok++; }
      else { st = 'bad'; bad++; }
      return { i, q, c, st };
    }).filter(Boolean);
    return { rows, ok, bad, omit, nokey, answered: ok + bad + nokey, acc: ok + bad ? Math.round(ok * 100 / (ok + bad)) : null };
  }
  function remapMissing(s) {
    if (s.qids.every(id => data.byId[id])) return;
    const keep = [], ans = {}, done = {}, strike = {};
    s.qids.forEach((id, i) => {
      if (!data.byId[id]) return;
      const j = keep.length; keep.push(id);
      if (s.ans[i] !== undefined) ans[j] = s.ans[i];
      if (s.done[i]) done[j] = true;
      if (s.strike[i]) strike[j] = s.strike[i];
    });
    Object.assign(s, { qids: keep, ans, done, strike, cur: Math.min(s.cur, Math.max(0, keep.length - 1)) });
  }
  function sessionMeta(s) {
    const r = sessionResults(s);
    const answered = s.mode === 'exam' && !s.finished ? Object.keys(s.ans).length : r.answered;
    return { r, answered };
  }

  // ======================================================================= onboarding (no data yet: iPad / phone)
  function renderOnboarding() {
    render(topbar({ right: `<button class="icon-btn" data-go="#/settings" title="Settings">${icon('sliders')}</button>` }) + `
      <main class="page page-narrow"><div class="card empty">
        <div class="big">Welcome to QBank Study</div>
        <p>There are no questions on this device yet. Import your question pack once — it is stored on this device and works offline.</p>
        <ol class="steps">
          <li>Copy <b>QBank-pack.json</b> from your PC (the <i>packs</i> folder) to this device — AirDrop, Files, iCloud Drive, Google Drive or USB.</li>
          <li>Tap <b>Import question pack</b> and choose the file.</li>
          <li>Optional: import your progress backup from Settings to continue where you left off.</li>
        </ol>
        <button class="btn btn-primary btn-lg" data-act="import">${icon('upload')} Import question pack</button>
      </div></main>`, el => {
      el.onclick = e => { if (e.target.closest('[data-act="import"]')) importPackFlow(); };
    });
  }
  async function importPackFlow() {
    const f = await pickFile('.json,application/json');
    if (!f) return;
    const w = document.createElement('div'); w.className = 'modal-wrap';
    w.innerHTML = `<div class="modal"><h2>Importing…</h2><p class="imp-msg">Reading ${esc(f.name)}</p><div class="boot" style="min-height:0;padding:10px"><div class="spinner"></div></div></div>`;
    document.body.appendChild(w);
    const msg = t => { const m = $('.imp-msg', w); if (m) m.textContent = t; };
    try {
      const pack = JSON.parse(await readText(f));
      if (!pack || pack.format !== 'qbank-pack' || !Array.isArray(pack.subjects)) throw new Error('This is not a QBank pack file.');
      msg('Saving images…');
      const imgs = Object.entries(pack.images || {}).map(([ref, b64]) => {
        const bin = atob(b64); const u8 = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
        return [ref, new Blob([u8], { type: 'image/jpeg' })];
      });
      await idb.putMany('images', imgs);
      msg('Saving questions…');
      await idb.putMany('subjects', pack.subjects.map(s => [null, s]));
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
      // reload registry
      for (const s of pack.subjects) { if (data.byCode[s.code] && data.byCode[s.code].source === 'imported') { data.subjects = data.subjects.filter(x => x.code !== s.code); delete data.byCode[s.code]; } addSubject(s, 'imported'); }
      finalizeData();
      w.remove();
      toast(`Imported ${plural(pack.subjects.reduce((n, s) => n + s.questions.length, 0), 'question')}.`);
      go('#/home');
    } catch (e) {
      w.remove();
      confirmBox({ title: 'Import failed', body: esc(e.message || String(e)), cancel: '' });
    }
  }

  // ======================================================================= home
  function renderHome() {
    const all = data.all, s = summarize(all);
    const t0 = today0();
    let todayN = 0, flagged = 0, mistakes = 0;
    for (const q of all) { const r = progress[q.id]; if (!r) continue; if (r.n && r.t >= t0) todayN++; if (r.f) flagged++; if (r.n && r.ok === 0) mistakes++; }
    const unfinished = sessions.find(x => !x.finished && !x.temp);
    const hr = new Date().getHours();
    const greet = hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
    let cont = '';
    if (unfinished) {
      const m = sessionMeta(unfinished);
      cont = `<div class="card continue"><div class="grow"><div class="meta">Continue where you left off</div><div style="font-weight:650;font-size:16px;margin:2px 0">${esc(unfinished.name)}</div><div class="meta">${m.answered} of ${unfinished.qids.length} answered · ${unfinished.mode === 'exam' ? 'Exam' : 'Tutor'} mode · ${fmtTime(unfinished.elapsed)}</div></div><button class="btn btn-primary" data-go="#/s/${unfinished.id}">${icon('play')} Resume</button></div>`;
    }
    const subjects = data.subjects.map(sb => {
      const st = summarize(sb.questions);
      return `<button class="card subject" data-go="#/new/${sb.code}"><div class="name">${esc(sb.name)}</div><div class="muted" style="font-size:13px">${plural(sb.questions.length, 'question')} · ${sb.topics.length} topics</div>${bar(st.ok, st.bad, st.total)}<div class="counts"><span>${esc(pctLabel(st.ans, st.total))} done</span><span>${st.acc == null ? '—' : st.acc + '% correct'}</span></div></button>`;
    }).join('');
    const recent = sessions.filter(x => !x.temp).slice(0, 6).map(x => {
      const m = sessionMeta(x);
      const right = x.finished
        ? (m.r.acc == null ? '<span class="pill">Done</span>' : `<span class="pill ${m.r.acc >= 70 ? 'pill-ok' : m.r.acc < 50 ? 'pill-bad' : 'pill-pri'}">${m.r.acc}%</span>`)
        : '<span class="pill pill-pri">In progress</span>';
      return `<div class="list-item" style="cursor:pointer" data-go="${x.finished ? '#/sum/' + x.id : '#/s/' + x.id}"><div class="grow"><div class="t">${esc(x.name)}</div><div class="m">${fmtDateTime(x.created)} · ${x.qids.length} questions · ${x.mode === 'exam' ? 'Exam' : 'Tutor'}</div></div>${right}</div>`;
    }).join('');
    render(topbar({ right: navIcons() }) + `
      <main class="page">
        <h1>${greet}</h1>
        <div class="muted">${plural(all.length, 'question')} in ${plural(data.subjects.length, 'subject')}</div>
        <div class="tiles">
          <div class="card tile"><div class="label">Answered</div><div class="value">${esc(pctLabel(s.ans, s.total))}</div><div class="sub">${nf(s.ans)} of ${nf(s.total)}</div></div>
          <div class="card tile"><div class="label">Accuracy</div><div class="value">${s.acc == null ? '—' : s.acc + '%'}</div><div class="sub">${nf(s.ok)} correct · ${nf(s.bad)} wrong</div></div>
          <div class="card tile"><div class="label">Today</div><div class="value">${nf(todayN)}</div><div class="sub">questions answered</div></div>
          <div class="card tile"><div class="label">Flagged</div><div class="value">${nf(flagged)}</div><div class="sub">to revisit</div></div>
        </div>
        ${cont}
        <div class="quick">
          <button class="btn btn-primary btn-lg" data-go="#/new">${icon('plus')} New session</button>
          <button class="btn btn-lg" data-act="quick">${icon('bolt')} Quick 20</button>
          <button class="btn btn-lg" data-act="mistakes" ${mistakes ? '' : 'disabled'}>${icon('redo')} Retry mistakes <span class="pill pill-bad">${nf(mistakes)}</span></button>
          <button class="btn btn-lg" data-act="flagged" ${flagged ? '' : 'disabled'}>${icon('flag')} Flagged <span class="pill pill-flag">${nf(flagged)}</span></button>
        </div>
        <section class="section"><div class="section-head"><h2>Subjects</h2><span class="faint" style="font-size:13px">Pick a subject to choose topics</span></div><div class="subjects">${subjects}</div></section>
        ${recent ? `<section class="section"><div class="section-head"><h2>Recent sessions</h2></div><div class="card list">${recent}</div></section>` : ''}
        <div class="foot">Works offline · progress is saved on this device · <a href="#/settings">backup &amp; settings</a></div>
      </main>`, el => {
      el.onclick = e => {
        const b = e.target.closest('[data-act]'); if (!b) return;
        const act = b.dataset.act;
        if (act === 'quick') {
          let pool = all.filter(q => qStatus(q) === 'unused');
          if (!pool.length) pool = all.slice();
          newSession(shuffle(pool).slice(0, 20), { name: 'Quick 20', mode: 'tutor' });
        } else if (act === 'mistakes') {
          newSession(shuffle(all.filter(q => qStatus(q) === 'incorrect')), { name: 'Retry mistakes', mode: 'tutor' });
        } else if (act === 'flagged') {
          newSession(all.filter(isFlagged), { name: 'Flagged questions', mode: 'tutor' });
        }
      };
    });
  }

  // ======================================================================= builder
  const B = Object.assign({ sel: null, open: [], status: [], mode: 'tutor', order: 'random', count: 20 }, load(KEY.builder, {}));
  B.sel = new Set(B.sel || []); B.open = new Set(B.open || []); B.status = new Set(B.status || []);
  const saveBuilder = () => save(KEY.builder, { sel: [...B.sel], open: [...B.open], status: [...B.status], mode: B.mode, order: B.order, count: B.count });
  function keysUnder(k) {
    const [code, ti, si] = k.split('|'); const s = data.byCode[code]; if (!s) return [];
    if (si !== undefined) return [k];
    if (ti !== undefined) return s.topics[+ti].subs.map((_, j) => `${code}|${ti}|${j}`);
    const out = []; s.topics.forEach((t, i) => t.subs.forEach((_, j) => out.push(`${code}|${i}|${j}`))); return out;
  }
  function passStatus(q) {
    if (!B.status.size) return true;
    const st = qStatus(q);
    return (B.status.has('unused') && st === 'unused') || (B.status.has('incorrect') && st === 'incorrect') ||
      (B.status.has('correct') && (st === 'correct' || st === 'nokey')) || (B.status.has('flagged') && isFlagged(q));
  }
  function selectionName() {
    const parts = []; let everything = true;
    for (const s of data.subjects) {
      const keys = keysUnder(s.code); const n = keys.filter(k => B.sel.has(k)).length;
      if (n === keys.length) { parts.push(s.name); continue; }
      everything = false; if (!n) continue;
      s.topics.forEach((t, i) => {
        const tk = keysUnder(`${s.code}|${i}`); const m = tk.filter(k => B.sel.has(k)).length;
        if (m === tk.length) parts.push(t.name); else if (m) tk.forEach((k, j) => { if (B.sel.has(k)) parts.push(t.subs[j]); });
      });
    }
    let name = everything ? 'All subjects' : parts.length <= 2 ? parts.join(', ') : `${parts.slice(0, 2).join(', ')} +${parts.length - 2} more`;
    if (B.status.size) name += ' · ' + [...B.status].map(x => x[0].toUpperCase() + x.slice(1)).join('/');
    return name || 'Session';
  }
  function renderBuilder(preset) {
    if (preset && data.byCode[preset]) { B.sel = new Set(keysUnder(preset)); B.open = new Set([preset]); }
    else if (!B.sel.size || ![...B.sel].some(k => data.byKey[k])) B.sel = new Set(data.subjects.flatMap(s => keysUnder(s.code)));
    drawBuilder();
  }
  function drawBuilder() {
    const avail = {}; // key -> count passing the status filter
    for (const k in data.byKey) avail[k] = data.byKey[k].reduce((n, q) => n + (passStatus(q) ? 1 : 0), 0);
    const sum = keys => keys.reduce((n, k) => n + (avail[k] || 0), 0);
    const state = keys => { const n = keys.filter(k => B.sel.has(k)).length; return n === 0 ? '' : n === keys.length ? 'on' : 'part'; };
    const cb = (k, st) => `<button class="cb ${st}" data-act="sel" data-k="${esc(k)}" role="checkbox" aria-checked="${st === 'on' ? 'true' : st === 'part' ? 'mixed' : 'false'}"><svg class="i-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg><svg class="i-dash" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M6 12h12"/></svg></button>`;
    let tree = '';
    for (const s of data.subjects) {
      const keys = keysUnder(s.code), open = B.open.has(s.code), n = sum(keys);
      tree += `<div class="tree-row l0 ${n ? '' : 'empty'}"><button class="caret ${open ? 'open' : ''}" data-act="open" data-k="${s.code}" aria-label="Expand">${icon('chev')}</button>${cb(s.code, state(keys))}<span class="lbl" data-act="open" data-k="${s.code}">${esc(s.name)}</span><span class="cnt">${nf(n)}</span></div>`;
      if (!open) continue;
      s.topics.forEach((t, i) => {
        const tk = `${s.code}|${i}`, tkeys = keysUnder(tk), topen = B.open.has(tk), tn = sum(tkeys), expandable = t.subs.length > 1;
        tree += `<div class="tree-row l1 ${tn ? '' : 'empty'}"><button class="caret ${topen ? 'open' : ''} ${expandable ? '' : 'none'}" data-act="open" data-k="${tk}" aria-label="Expand">${icon('chev')}</button>${cb(tk, state(tkeys))}<span class="lbl" data-act="${expandable ? 'open' : 'sel'}" data-k="${tk}">${esc(t.name)}</span><span class="cnt">${nf(tn)}</span></div>`;
        if (topen && expandable) t.subs.forEach((sb, j) => {
          const k = `${tk}|${j}`;
          tree += `<div class="tree-row l2 ${avail[k] ? '' : 'empty'}">${cb(k, B.sel.has(k) ? 'on' : '')}<span class="lbl" data-act="sel" data-k="${k}">${esc(sb)}</span><span class="cnt">${nf(avail[k] || 0)}</span></div>`;
        });
      });
    }
    // status chip counts within the selected topics
    const selQs = []; B.sel.forEach(k => { if (data.byKey[k]) selQs.push(...data.byKey[k]); });
    const cnt = { unused: 0, incorrect: 0, correct: 0, flagged: 0 };
    for (const q of selQs) { const st = qStatus(q); if (st === 'unused') cnt.unused++; else if (st === 'incorrect') cnt.incorrect++; else cnt.correct++; if (isFlagged(q)) cnt.flagged++; }
    const pool = selQs.filter(passStatus);
    const n = Math.min(B.count === 'all' ? pool.length : B.count, pool.length);
    const chip = (k, label, c) => `<button class="chip ${k === 'all' ? (B.status.size ? '' : 'on') : B.status.has(k) ? 'on' : ''}" data-act="status" data-k="${k}">${label}${c == null ? '' : ` <span class="c">${nf(c)}</span>`}</button>`;
    const y = window.scrollY;
    render(topbar({ back: '#/home', title: 'New session' }) + `
      <main class="page page-narrow">
        <div class="section-head" style="margin-top:4px"><h2>Subjects &amp; topics</h2><div class="row"><button class="btn btn-sm btn-ghost" data-act="all">Select all</button><button class="btn btn-sm btn-ghost" data-act="none">Clear</button></div></div>
        <div class="card tree">${tree}</div>
        <div class="card card-pad section">
          <div class="field-label">Questions</div>
          <div class="chips">${chip('all', 'All', selQs.length)}${chip('unused', 'Unused', cnt.unused)}${chip('incorrect', 'Incorrect', cnt.incorrect)}${chip('correct', 'Correct', cnt.correct)}${chip('flagged', 'Flagged', cnt.flagged)}</div>
        </div>
        <div class="opts-grid section" style="margin-top:12px">
          <div class="card card-pad"><div class="field-label">Mode</div>
            <div class="seg"><button class="${B.mode === 'tutor' ? 'on' : ''}" data-act="mode" data-k="tutor">Tutor</button><button class="${B.mode === 'exam' ? 'on' : ''}" data-act="mode" data-k="exam">Exam</button></div>
            <div class="hint">${B.mode === 'tutor' ? 'Answer and explanation right after each question.' : 'Answer everything first; see answers and explanations at the end.'}</div></div>
          <div class="card card-pad"><div class="field-label">Order</div>
            <div class="seg"><button class="${B.order === 'random' ? 'on' : ''}" data-act="order" data-k="random">Random</button><button class="${B.order === 'bank' ? 'on' : ''}" data-act="order" data-k="bank">In order</button></div>
            <div class="hint">${B.order === 'random' ? 'Shuffled across the selected topics.' : 'Same order as the question bank.'}</div></div>
        </div>
        <div class="card card-pad" style="margin-top:12px"><div class="field-label">Number of questions</div>
          <div class="row wrap"><input class="count-input" type="number" min="1" max="${pool.length || 1}" value="${B.count === 'all' ? pool.length : B.count}" data-act="count" inputmode="numeric" aria-label="Number of questions">
          <div class="chips">${[10, 20, 40].map(v => `<button class="chip ${B.count === v ? 'on' : ''}" data-act="countq" data-k="${v}">${v}</button>`).join('')}<button class="chip ${B.count === 'all' ? 'on' : ''}" data-act="countq" data-k="all">All</button></div>
          <span class="muted" style="font-size:14px">of ${nf(pool.length)} available</span></div>
        </div>
        <div class="startbar"><span class="muted">${pool.length ? plural(n, 'question') : 'No questions match'}</span><button class="btn btn-primary btn-lg" data-act="start" ${n ? '' : 'disabled'}>${icon('play')} Start session</button></div>
      </main>`, el => {
      el.onclick = e => {
        const b = e.target.closest('[data-act]'); if (!b) return;
        const k = b.dataset.k;
        switch (b.dataset.act) {
          case 'open': B.open.has(k) ? B.open.delete(k) : B.open.add(k); break;
          case 'sel': { const ks = keysUnder(k); const allOn = ks.every(x => B.sel.has(x)); ks.forEach(x => allOn ? B.sel.delete(x) : B.sel.add(x)); break; }
          case 'all': data.subjects.forEach(s => keysUnder(s.code).forEach(x => B.sel.add(x))); break;
          case 'none': B.sel.clear(); break;
          case 'status': if (k === 'all') B.status.clear(); else B.status.has(k) ? B.status.delete(k) : B.status.add(k); break;
          case 'mode': B.mode = k; break;
          case 'order': B.order = k; break;
          case 'countq': B.count = k === 'all' ? 'all' : +k; break;
          case 'start': {
            let qs = B.order === 'random' ? shuffle(pool.slice()) : pool.slice();
            qs = qs.slice(0, n);
            saveBuilder();
            newSession(qs, { name: selectionName(), mode: B.mode });
            return;
          }
          default: return;
        }
        saveBuilder(); drawBuilder();
      };
      el.onchange = e => {
        if (e.target.dataset.act === 'count') { const v = parseInt(e.target.value, 10); B.count = v > 0 ? v : 20; saveBuilder(); drawBuilder(); }
      };
    });
    window.scrollTo(0, y);
  }

  // ======================================================================= session (question view)
  let S = null, timerId = null, lp = null, lastTouch = 0;
  function renderSession(id, idx) {
    const s = sessions.find(x => x.id === id);
    if (!s) { toast('That session no longer exists.'); go('#/home'); return; }
    remapMissing(s);
    if (!s.qids.length) { toast('The questions of this session are no longer available.'); go('#/home'); return; }
    if (idx !== undefined && idx !== '') s.cur = Math.max(0, Math.min(s.qids.length - 1, parseInt(idx, 10) || 0));
    if (history.replaceState && idx !== undefined) history.replaceState(null, '', '#/s/' + s.id);
    S = s;
    saveSessions();
    drawQ(false);
    timerId = setInterval(tick, 1000);
    view = { leave() { clearInterval(timerId); timerId = null; saveSessions(); S = null; } };
  }
  function tick() {
    if (!S || S.finished || document.hidden) return;
    S.elapsed = (S.elapsed || 0) + 1000;
    const t = $('.timer'); if (t) t.textContent = fmtTime(S.elapsed);
    if ((S.elapsed / 1000) % 15 === 0) saveSessions();
  }
  const examOpen = s => s.mode === 'exam' && !s.finished;
  function drawQ(keepScroll) {
    const s = S, i = s.cur, n = s.qids.length, q = data.byId[s.qids[i]];
    const chosen = s.ans[i];
    const shown = !!(s.done[i] || s.finished) && !examOpen(s);
    const struck = s.strike[i] || [];
    const flagged = isFlagged(q);
    const rec = progress[q.id];
    const sub = subOf(q);
    const revealSub = settings.revealSub || shown;
    const answeredCount = examOpen(s) ? Object.keys(s.ans).length : s.qids.reduce((m, _, j) => m + ((s.done[j] || s.finished) && s.ans[j] !== undefined ? 1 : 0), 0);

    const rv = q.r || null;
    const opts = q.o.map((o, k) => {
      let cls = 'opt', mark = '', why = '';
      if (shown && rv && rv.why && rv.why[k]) why = `<span class="why"><b>${k === q.k ? 'Why it is right:' : 'Why not:'}</b> ${richInline(rv.why[k])}</span>`;
      if (shown) {
        cls += ' locked';
        if (q.k >= 0) { if (k === q.k) { cls += ' right'; mark = icon('check'); } else if (k === chosen) { cls += ' wrong'; mark = icon('x'); } else cls += ' dim'; }
        else cls += k === chosen ? ' chosen-nokey' : ' dim';
      } else {
        if (k === chosen) cls += ' sel';
        if (struck.indexOf(k) >= 0) cls += ' struck';
      }
      return `<button class="${cls}" data-act="opt" data-k="${k}" aria-pressed="${k === chosen}"><span class="letter">${LET[k]}</span><span class="txt">${o}${why}</span><span class="mark">${mark}</span></button>`;
    }).join('');

    let result = '', expl = '';
    if (shown) {
      const hist = rec && rec.n ? `You have answered this ${plural(rec.n, 'time')} · ${nf(rec.k || 0)} correct` : '';
      if (chosen === undefined) result = `<div class="result info">${icon('info')}<div>Not answered<div class="rs">${q.k >= 0 ? `The correct answer is ${LET[q.k]}.` : 'No answer key in the source.'}</div></div></div>`;
      else if (q.k < 0) result = `<div class="result info">${icon('info')}<div>No answer key in the source for this question<div class="rs">Check your choice against the explanation below.</div></div></div>`;
      else if (chosen === q.k) result = `<div class="result ok">${icon('check')}<div>Correct<div class="rs">${hist}</div></div></div>`;
      else result = `<div class="result bad">${icon('x')}<div>Incorrect — the answer is ${LET[q.k]}<div class="rs">${hist}</div></div></div>`;
      let check = '';
      if (rv && rv.note) {
        const title = rv.v === 'fix' ? `Answer key corrected: the QBank marks ${LET[q.a]}, the correct answer is ${LET[q.k]}`
          : rv.v === 'add' ? `Answer added: the QBank has no answer marked for this question`
          : rv.v === 'debate' ? `Debatable answer: the QBank's answer ${LET[q.k]} is kept, but read this`
          : 'Correction to the QBank explanation';
        check = `<div class="review-note">${icon('info')}<div><div class="rn-title">${esc(title)}</div><div class="rn-body rich">${richText(rv.note)}</div></div></div>`;
      }
      const orig = q.x || (rv && rv.more ? '' : '<div class="expl-empty">The question bank has no explanation for this question.</div>');
      const added = rv && rv.more ? `<div class="added">${q.x ? '<div class="added-head">Additional notes <span class="pill">Review</span></div>' : '<div class="added-head">Explanation <span class="pill">Review — the QBank had none</span></div>'}<div class="rich">${richText(rv.more)}</div></div>` : '';
      expl = `${check}<section class="card expl"><div class="expl-head">${icon('book')} Explanation${sub ? `<span class="pill pill-pri tag">${esc(sub)}</span>` : ''}</div><div class="expl-body rich">${orig}${added}</div></section>`;
    }
    let main;
    if (examOpen(s)) main = i < n - 1 ? { label: 'Next', act: 'next' } : { label: 'Finish block', act: 'finish' };
    else if (!shown) main = { label: 'Submit answer', act: 'submit', disabled: chosen === undefined };
    else if (i < n - 1) main = { label: 'Next question', act: 'next' };
    else main = s.finished ? { label: 'Back to results', act: 'results' } : { label: 'Finish & see results', act: 'finish' };

    let prevNote = '';
    if (!shown && rec && rec.n) prevNote = `<span class="pill ${rec.ok === 1 ? 'pill-ok' : rec.ok === 0 ? 'pill-bad' : ''} prevnote" title="Your last attempt">Seen before · ${rec.ok === 1 ? 'last correct' : rec.ok === 0 ? 'last wrong' : 'answered'}</span>`;
    const tip = !shown && settings.tips
      ? `<div class="tip">${isTouch() ? 'Tip: long-press an option to cross it out.' : 'Tip: press <span class="kbd">A</span>–<span class="kbd">E</span> to choose, <span class="kbd">Enter</span> to submit, <span class="kbd">←</span> <span class="kbd">→</span> to move. Right-click an option to cross it out.'} <a href="#" data-act="hidetips">Hide tips</a></div>` : '';

    const y = window.scrollY;
    render(`
      <header class="topbar qtop">
        <button class="icon-btn" data-act="home" title="Save and go home" aria-label="Home">${icon('back')}</button>
        <div class="title hide-sm grow">${esc(s.name)}</div>
        <div class="center" style="flex:none"><button class="qcount" data-act="nav" title="All questions">${i + 1} / ${n} ${icon('grid')}</button></div>
        <span class="timer" title="Session time">${fmtTime(s.elapsed)}</span>
        <button class="icon-btn ${flagged ? 'on' : ''}" data-act="flag" title="Flag for review (F)" aria-pressed="${flagged}">${icon(flagged ? 'flagFill' : 'flag')}</button>
        <button class="icon-btn" data-act="size" title="Text size" aria-label="Text size" style="font-weight:700;font-size:15px">Aa</button>
      </header>
      <div class="qprog"><div style="width:${pct(answeredCount, n)}%"></div></div>
      <main class="qwrap">
        <div class="crumbs"><span>${esc(subjOf(q).name)}</span><span class="sep">›</span><span>${esc(topicOf(q))}</span>${sub ? `<span class="sep">›</span>${revealSub ? `<span>${esc(sub)}</span>` : '<span class="hiddensub" title="Shown after you answer">subtopic hidden</span>'}` : ''}${prevNote}</div>
        <div class="stem rich">${q.q}</div>
        <div class="options" role="group" aria-label="Answer options">${opts}</div>
        ${tip}
        ${result}
        ${expl}
      </main>
      <div class="actionbar"><div class="inner">
        <button class="btn" data-act="prev" ${i === 0 ? 'disabled' : ''} title="Previous (←)">${icon('back')}<span class="side-label">Previous</span></button>
        <div class="main"><button class="btn btn-primary btn-lg" data-act="${main.act}" ${main.disabled ? 'disabled' : ''}>${main.label}</button></div>
        <button class="btn" data-act="next" ${i === n - 1 ? 'disabled' : ''} title="Next (→)"><span class="side-label">Next</span>${icon('next')}</button>
      </div></div>`, el => {
      hydrateImages(el);
      el.onclick = onSessionClick;
      el.oncontextmenu = e => {
        const b = e.target.closest('.opt'); if (!b) return;
        e.preventDefault();
        if (Date.now() - lastTouch < 1000) return; // touch long-press handles it
        strike(+b.dataset.k);
      };
      el.ontouchstart = e => {
        lastTouch = Date.now();
        const b = e.target.closest('.opt'); if (!b || b.classList.contains('locked')) return;
        const k = +b.dataset.k;
        lp = { fired: false, t: setTimeout(() => { lp.fired = true; lastTouch = Date.now(); strike(k); if (navigator.vibrate) navigator.vibrate(12); }, 480) };
      };
      el.ontouchmove = () => { if (lp) { clearTimeout(lp.t); lp = null; } };
      el.ontouchend = e => { lastTouch = Date.now(); if (lp) { clearTimeout(lp.t); if (lp.fired) e.preventDefault(); lp = null; } };
    });
    window.scrollTo(0, keepScroll ? y : 0);
  }
  function onSessionClick(e) {
    if (e.target.matches && e.target.matches('img.fig')) { openLightbox(e.target.src); return; }
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act;
    if (act === 'opt') choose(+b.dataset.k);
    else if (act === 'submit') submit();
    else if (act === 'next') move(1);
    else if (act === 'prev') move(-1);
    else if (act === 'finish') finish();
    else if (act === 'results') go('#/sum/' + S.id);
    else if (act === 'home') go('#/home');
    else if (act === 'flag') { const on = toggleFlag(data.byId[S.qids[S.cur]]); toast(on ? 'Flagged for review' : 'Flag removed'); drawQ(true); }
    else if (act === 'nav') openNavigator();
    else if (act === 'size') {
      const order = ['s', 'm', 'l', 'xl'], names = { s: 'Small', m: 'Medium', l: 'Large', xl: 'Extra large' };
      settings.size = order[(order.indexOf(settings.size) + 1) % order.length]; saveSettings(); applySettings(); toast('Text size: ' + names[settings.size]);
    } else if (act === 'hidetips') { e.preventDefault(); settings.tips = false; saveSettings(); drawQ(true); }
  }
  const locked = () => !!(S.done[S.cur] || S.finished);
  // update the option buttons in place (no re-render: keeps scroll and an ongoing touch intact)
  function refreshOptions() {
    const i = S.cur, chosen = S.ans[i], struck = S.strike[i] || [];
    $$('.opt').forEach(b => {
      const k = +b.dataset.k;
      b.classList.toggle('sel', k === chosen);
      b.classList.toggle('struck', struck.indexOf(k) >= 0);
      b.setAttribute('aria-pressed', String(k === chosen));
    });
    const m = $('.actionbar .main .btn'); if (m && m.dataset.act === 'submit') m.disabled = chosen === undefined;
    if (examOpen(S)) { const p = $('.qprog > div'); if (p) p.style.width = pct(Object.keys(S.ans).length, S.qids.length) + '%'; }
  }
  function choose(k) {
    if (!S || locked()) return;
    const q = data.byId[S.qids[S.cur]]; if (k < 0 || k >= q.o.length) return;
    if (S.ans[S.cur] === k) delete S.ans[S.cur]; else S.ans[S.cur] = k;
    const st = S.strike[S.cur]; if (st && st.indexOf(k) >= 0 && S.ans[S.cur] === k) S.strike[S.cur] = st.filter(x => x !== k);
    saveSessions(); refreshOptions();
  }
  function strike(k) {
    if (!S || locked()) return;
    const st = (S.strike[S.cur] || []).slice(); const at = st.indexOf(k);
    if (at >= 0) st.splice(at, 1); else { st.push(k); if (S.ans[S.cur] === k) delete S.ans[S.cur]; }
    S.strike[S.cur] = st; saveSessions(); refreshOptions();
  }
  function submit() {
    if (!S || examOpen(S) || locked() || S.ans[S.cur] === undefined) return;
    S.done[S.cur] = true;
    recordAnswer(data.byId[S.qids[S.cur]], S.ans[S.cur]);
    saveSessions(); drawQ(true);
    const r = $('.result');
    if (r) { const top = r.getBoundingClientRect().top; if (top > window.innerHeight * 0.55) window.scrollBy({ top: top - window.innerHeight * 0.3, behavior: 'smooth' }); }
  }
  function move(d) {
    if (!S) return;
    const j = S.cur + d; if (j < 0 || j >= S.qids.length) return;
    S.cur = j; saveSessions(); drawQ(false);
  }
  async function finish() {
    const s = S; if (!s) return;
    const unanswered = s.qids.length - (examOpen(s) ? Object.keys(s.ans).length : Object.keys(s.done).length);
    if (unanswered > 0) {
      const ok = await confirmBox({ title: 'Finish this session?', body: `${plural(unanswered, 'question is', 'questions are')} still unanswered and will count as omitted.`, ok: 'Finish', cancel: 'Keep going' });
      if (!ok || S !== s) return;
    }
    if (examOpen(s)) {
      for (const i of Object.keys(s.ans)) { const q = data.byId[s.qids[i]]; if (q) { recordAnswer(q, s.ans[i]); s.done[i] = true; } }
    }
    s.finished = true; s.finishedAt = Date.now();
    saveSessions();
    go('#/sum/' + s.id);
  }
  function openNavigator() {
    const s = S; closeOverlays();
    const cells = s.qids.map((id, j) => {
      const q = data.byId[id]; let cls = 'navbtn';
      if (examOpen(s)) { if (s.ans[j] !== undefined) cls += ' s-ans'; }
      else if ((s.done[j] || s.finished) && s.ans[j] !== undefined) cls += q.k < 0 ? ' s-ans' : s.ans[j] === q.k ? ' s-ok' : ' s-bad';
      if (j === s.cur) cls += ' cur';
      return `<button class="${cls}" data-j="${j}" aria-label="Question ${j + 1}">${j + 1}${isFlagged(q) ? '<span class="fl"></span>' : ''}</button>`;
    }).join('');
    const legend = examOpen(s)
      ? '<span><i class="s-ans"></i>Answered</span><span><i></i>Not answered</span>'
      : '<span><i class="s-ok"></i>Correct</span><span><i class="s-bad"></i>Incorrect</span><span><i></i>Not answered</span>';
    const scrim = document.createElement('div'); scrim.className = 'scrim';
    const d = document.createElement('aside'); d.className = 'drawer'; d.setAttribute('aria-label', 'Questions');
    d.innerHTML = `<div class="drawer-head"><h2>Questions</h2><button class="icon-btn" data-x="1" aria-label="Close">${icon('x')}</button></div>
      <div class="drawer-body"><div class="legend">${legend}<span><i style="background:var(--flag);border-color:var(--flag);border-radius:50%"></i>Flagged</span></div><div class="navgrid">${cells}</div></div>
      <div class="drawer-foot">${s.finished ? `<button class="btn" data-sum="1">Results</button>` : `<button class="btn" data-end="1">End session</button>`}</div>`;
    const close = () => { d.remove(); scrim.remove(); };
    scrim.onclick = close;
    d.onclick = e => {
      if (e.target.closest('[data-x]')) return close();
      const b = e.target.closest('[data-j]');
      if (b) { close(); S.cur = +b.dataset.j; saveSessions(); drawQ(false); return; }
      if (e.target.closest('[data-end]')) { close(); finish(); }
      if (e.target.closest('[data-sum]')) { close(); go('#/sum/' + s.id); }
    };
    document.body.append(scrim, d);
    const cur = $('.navbtn.cur', d); if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'center' });
  }
  function onKey(e) {
    if (e.key === 'Escape' && closeOverlays()) return;
    if (!S || e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = document.activeElement && document.activeElement.tagName;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag) || $('.modal-wrap') || $('.lightbox') || $('.drawer')) return;
    const q = data.byId[S.qids[S.cur]];
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    let idx = -1;
    if (k.length === 1 && k >= 'a' && k <= 'h') idx = k.charCodeAt(0) - 97;
    else if (k.length === 1 && k >= '1' && k <= '8') idx = +k - 1;
    if (idx >= 0 && idx < q.o.length) { e.preventDefault(); choose(idx); return; }
    if (k === 'f') { e.preventDefault(); const on = toggleFlag(q); toast(on ? 'Flagged for review' : 'Flag removed'); drawQ(true); }
    else if (k === 'Enter') { e.preventDefault(); const m = $('.actionbar .main .btn'); if (m && !m.disabled) m.click(); }
    else if (k === 'ArrowRight') { e.preventDefault(); move(1); }
    else if (k === 'ArrowLeft') { e.preventDefault(); move(-1); }
  }

  // ======================================================================= summary
  function renderSummary(id) {
    const s = sessions.find(x => x.id === id);
    if (!s) { go('#/home'); return; }
    remapMissing(s);
    const r = sessionResults(s);
    const C = 2 * Math.PI * 52, acc = r.acc == null ? 0 : r.acc;
    const byTopic = {};
    for (const row of r.rows) {
      const k = row.q.code + '|' + row.q.t;
      const b = byTopic[k] || (byTopic[k] = { name: topicOf(row.q), subj: subjOf(row.q).name, ok: 0, bad: 0, n: 0 });
      b.n++; if (row.st === 'ok') b.ok++; else if (row.st === 'bad') b.bad++;
    }
    const topics = Object.values(byTopic).sort((a, b) => b.n - a.n);
    const dot = st => st === 'ok' ? `<span class="status-dot ok">${icon('check')}</span>` : st === 'bad' ? `<span class="status-dot bad">${icon('x')}</span>` : st === 'nokey' ? `<span class="status-dot info">${icon('info')}</span>` : `<span class="status-dot omit">${icon('dash')}</span>`;
    const list = r.rows.map(row => `<div class="list-item" data-i="${row.i}"><span class="idx">${row.i + 1}</span>${dot(row.st)}<div class="grow"><div class="m">${esc(topicOf(row.q))} › ${esc(subOf(row.q))}</div><div class="snip">${esc(plain(row.q.q).slice(0, 160))}</div></div>${isFlagged(row.q) ? `<span class="pill pill-flag">${icon('flagFill')}</span>` : ''}</div>`).join('');
    const wrong = r.rows.filter(x => x.st === 'bad' || x.st === 'omit').map(x => x.q);
    render(topbar({ back: '#/home', title: 'Results', right: navIcons() }) + `
      <main class="page page-narrow">
        <h1>${esc(s.name)}</h1>
        <div class="muted">${fmtDateTime(s.created)} · ${s.mode === 'exam' ? 'Exam' : 'Tutor'} mode · ${fmtTime(s.elapsed)}${s.finished ? '' : ' · in progress'}</div>
        <div class="card card-pad section score">
          <svg class="ring" viewBox="0 0 120 120" role="img" aria-label="${acc}% correct"><circle class="bg" cx="60" cy="60" r="52" fill="none" stroke-width="12"/><circle class="fg" cx="60" cy="60" r="52" fill="none" stroke-width="12" stroke-linecap="round" stroke-dasharray="${C * acc / 100} ${C}" transform="rotate(-90 60 60)"/><text x="60" y="68" text-anchor="middle">${r.acc == null ? '—' : acc + '%'}</text></svg>
          <div class="facts">
            <div><div class="v" style="color:var(--ok)">${r.ok}</div><div class="k">Correct</div></div>
            <div><div class="v" style="color:var(--bad)">${r.bad}</div><div class="k">Incorrect</div></div>
            <div><div class="v">${r.omit}</div><div class="k">Omitted</div></div>
          </div>
        </div>
        <div class="quick">
          <button class="btn btn-primary" data-act="review">${icon('book')} Review questions</button>
          <button class="btn" data-act="retry" ${wrong.length ? '' : 'disabled'}>${icon('redo')} Retry incorrect &amp; omitted (${wrong.length})</button>
          <button class="btn" data-go="#/new">${icon('plus')} New session</button>
        </div>
        ${topics.length > 1 ? `<section class="section"><h2>By topic</h2><div class="card"><table class="stat-table"><thead><tr><th>Topic</th><th class="n">Score</th><th></th></tr></thead><tbody>${topics.map(t => `<tr><td>${esc(t.name)}<div class="faint" style="font-size:12px">${esc(t.subj)}</div></td><td class="n">${t.ok}/${t.n}</td><td class="barcell">${bar(t.ok, t.bad, t.n)}</td></tr>`).join('')}</tbody></table></div></section>` : ''}
        <section class="section"><h2>Questions</h2><div class="card list qlist">${list}</div></section>
      </main>`, el => {
      el.onclick = e => {
        const b = e.target.closest('[data-act]');
        if (b && b.dataset.act === 'review') { go(`#/s/${s.id}/0`); return; }
        if (b && b.dataset.act === 'retry') { newSession(wrong, { name: 'Retry: ' + s.name.replace(/^Retry: /, ''), mode: 'tutor' }); return; }
        const it = e.target.closest('[data-i]');
        if (it) go(`#/s/${s.id}/${it.dataset.i}`);
      };
    });
  }

  // ======================================================================= stats
  const statOpen = new Set();
  function renderStats() {
    const all = summarize(data.all);
    const topicRows = [];
    for (const s of data.subjects) s.topics.forEach((t, i) => {
      const qs = s.questions.filter(q => q.t === i);
      topicRows.push(Object.assign({ code: s.code, ti: i, name: t.name, subj: s.name, qs }, summarize(qs)));
    });
    const weak = topicRows.filter(t => t.ok + t.bad >= 5).sort((a, b) => a.acc - b.acc || b.bad - a.bad).slice(0, 5);
    const accCls = a => a == null ? 'faint' : a >= 70 ? 'acc-hi' : a < 50 ? 'acc-lo' : '';
    let rows = '';
    for (const s of data.subjects) {
      const st = summarize(s.questions), open = statOpen.has(s.code);
      rows += `<tr class="subj" data-code="${s.code}"><td><span class="caret ${open ? 'open' : ''}" style="display:inline-grid;vertical-align:middle;width:22px;height:22px">${icon('chev')}</span> ${esc(s.name)}</td><td class="n">${nf(st.ans)}/${nf(st.total)}</td><td class="n ${accCls(st.acc)}">${st.acc == null ? '—' : st.acc + '%'}</td><td class="barcell">${bar(st.ok, st.bad, st.total)}</td></tr>`;
      if (open) for (const t of topicRows.filter(x => x.code === s.code)) rows += `<tr><td style="padding-left:44px">${esc(t.name)}</td><td class="n">${nf(t.ans)}/${nf(t.total)}</td><td class="n ${accCls(t.acc)}">${t.acc == null ? '—' : t.acc + '%'}</td><td class="barcell">${bar(t.ok, t.bad, t.total)}</td></tr>`;
    }
    render(topbar({ back: '#/home', title: 'Statistics' }) + `
      <main class="page">
        <div class="tiles" style="margin-top:0">
          <div class="card tile"><div class="label">Answered</div><div class="value">${nf(all.ans)}</div><div class="sub">of ${nf(all.total)} (${pct(all.ans, all.total)}%)</div></div>
          <div class="card tile"><div class="label">Accuracy</div><div class="value">${all.acc == null ? '—' : all.acc + '%'}</div><div class="sub">latest attempt per question</div></div>
          <div class="card tile"><div class="label">Correct</div><div class="value" style="color:var(--ok)">${nf(all.ok)}</div><div class="sub">questions</div></div>
          <div class="card tile"><div class="label">Incorrect</div><div class="value" style="color:var(--bad)">${nf(all.bad)}</div><div class="sub">questions</div></div>
        </div>
        ${weak.length ? `<section class="section"><div class="section-head"><h2>Weakest topics</h2><span class="faint" style="font-size:13px">at least 5 answered</span></div><div class="card list">${weak.map(t => `<div class="list-item"><div class="grow"><div class="t">${esc(t.name)}</div><div class="m">${esc(t.subj)} · ${t.ok}/${t.ok + t.bad} correct</div></div><span class="pill pill-bad">${t.acc}%</span><button class="btn btn-sm" data-practice="${t.code}|${t.ti}">Practice</button></div>`).join('')}</div></section>` : ''}
        <section class="section"><h2>By subject</h2><div class="card" style="overflow:hidden"><table class="stat-table"><thead><tr><th>Subject / topic</th><th class="n">Answered</th><th class="n">Correct</th><th></th></tr></thead><tbody>${rows}</tbody></table></div></section>
      </main>`, el => {
      el.onclick = e => {
        const p = e.target.closest('[data-practice]');
        if (p) {
          const [code, ti] = p.dataset.practice.split('|'); const t = topicRows.find(x => x.code === code && x.ti === +ti);
          newSession(shuffle(t.qs.filter(q => qStatus(q) !== 'correct')), { name: t.name + ' · practice', mode: 'tutor' });
          return;
        }
        const r = e.target.closest('tr.subj');
        if (r) { const c = r.dataset.code; statOpen.has(c) ? statOpen.delete(c) : statOpen.add(c); const y = window.scrollY; renderStats(); window.scrollTo(0, y); }
      };
    });
  }

  // ======================================================================= search
  let searchIndexed = false;
  function ensureIndex() {
    if (searchIndexed) return;
    for (const q of data.all) {
      q._stem = plain(q.q).toLowerCase();
      const r = q.r ? ' ' + [q.r.more || '', q.r.note || ''].concat(q.r.why || []).join(' ') : '';
      q._all = (q._stem + ' ' + plain(q.o.join(' ')) + ' ' + plain(q.x) + r).toLowerCase();
    }
    searchIndexed = true;
  }
  function doSearch(query) {
    ensureIndex();
    const toks = query.toLowerCase().split(/\s+/).filter(t => t.length > 1 || /\d/.test(t));
    if (!toks.length) return { toks, hits: [] };
    return { toks, hits: data.all.filter(q => toks.every(t => q._all.indexOf(t) >= 0)) };
  }
  function snippet(q, toks) {
    const src = plain(q.q);
    let txt = src, low = txt.toLowerCase(), at = -1;
    for (const t of toks) { at = low.indexOf(t); if (at >= 0) break; }
    if (at < 0) { txt = plain(q.x); low = txt.toLowerCase(); for (const t of toks) { at = low.indexOf(t); if (at >= 0) break; } if (at < 0) { txt = src; at = 0; } }
    const start = Math.max(0, at - 70), piece = (start ? '…' : '') + txt.slice(start, start + 220) + (start + 220 < txt.length ? '…' : '');
    let h = esc(piece);
    for (const t of toks) h = h.replace(new RegExp(esc(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), m => `<mark>${m}</mark>`);
    return h;
  }
  function renderSearch(initial) {
    render(topbar({ back: '#/home', title: 'Search' }) + `
      <main class="page page-narrow">
        <label class="searchbox">${icon('search')}<input type="search" placeholder="Search questions, answers and explanations…" value="${esc(initial)}" autocomplete="off" spellcheck="false" aria-label="Search"></label>
        <div class="row" style="margin:14px 2px 10px"><div class="grow muted sr-count"></div><button class="btn btn-primary btn-sm hidden" data-act="study">${icon('play')} Study these</button></div>
        <div class="card list sr-list hidden"></div>
      </main>`, el => {
      const input = $('input', el), list = $('.sr-list', el), count = $('.sr-count', el), study = $('[data-act="study"]', el);
      let last = { toks: [], hits: [] }, timer = null;
      const run = () => {
        const v = input.value.trim();
        if (history.replaceState) history.replaceState(null, '', '#/search/' + encodeURIComponent(v));
        last = doSearch(v);
        if (!last.toks.length) { list.classList.add('hidden'); study.classList.add('hidden'); count.textContent = 'Type at least two letters. All words must match.'; return; }
        count.textContent = last.hits.length ? `${plural(last.hits.length, 'question')} found${last.hits.length > 150 ? ' — showing the first 150' : ''}` : 'No matches';
        study.classList.toggle('hidden', !last.hits.length);
        list.classList.toggle('hidden', !last.hits.length);
        list.innerHTML = last.hits.slice(0, 150).map((q, i) => `<div class="result-item" data-i="${i}"><div class="where">${esc(subjOf(q).name)} › ${esc(topicOf(q))} › ${esc(subOf(q))}${qStatus(q) === 'correct' ? ' · <span style="color:var(--ok)">✓</span>' : qStatus(q) === 'incorrect' ? ' · <span style="color:var(--bad)">✗</span>' : ''}</div><div class="snip">${snippet(q, last.toks)}</div></div>`).join('');
      };
      el.oninput = () => { clearTimeout(timer); timer = setTimeout(run, 180); };
      el.onclick = e => {
        const it = e.target.closest('[data-i]');
        if (it || e.target.closest('[data-act="study"]')) {
          const name = 'Search: ' + input.value.trim();
          const start = it ? +it.dataset.i : 0;
          newSession(last.hits, { name, mode: 'tutor', temp: true, query: input.value.trim(), start });
        }
      };
      run(); input.focus();
    });
  }

  // ======================================================================= settings
  function renderSettings() {
    const seg = (key, opts) => `<div class="seg">${opts.map(([v, l]) => `<button class="${settings[key] === v ? 'on' : ''}" data-set="${key}" data-v="${v}">${l}</button>`).join('')}</div>`;
    const banks = data.subjects.map(s => `<div class="set-row"><div class="lbl"><div style="font-weight:600">${esc(s.name)}</div><div class="d">${plural(s.questions.length, 'question')} · ${s.topics.length} topics${s.updated ? ' · bank updated ' + esc(s.updated) : ''}</div></div><span class="pill">${s.source === 'bundled' ? 'Built-in' : 'Imported'}</span></div>`).join('') ||
      '<div class="set-row"><div class="lbl muted">No question banks loaded on this device.</div></div>';
    const hasImported = data.subjects.some(s => s.source === 'imported');
    const nokey = data.all.filter(q => q.k < 0).length;
    const reviewed = data.all.filter(q => q.r).length;
    const fixed = data.all.filter(q => q.r && q.r.v === 'fix').length;
    render(topbar({ back: '#/home', title: 'Settings' }) + `
      <main class="page page-narrow">
        <h2>Appearance</h2>
        <div class="card">
          <div class="set-row"><div class="lbl">Theme</div>${seg('theme', [['system', 'Auto'], ['light', 'Light'], ['dark', 'Dark']])}</div>
          <div class="set-row"><div class="lbl">Question text size</div>${seg('size', [['s', 'S'], ['m', 'M'], ['l', 'L'], ['xl', 'XL']])}</div>
          <div class="set-row"><div class="lbl">Show subtopic before answering<div class="d">Off by default — the subtopic name often gives the answer away.</div></div><button class="switch ${settings.revealSub ? 'on' : ''}" data-toggle="revealSub" role="switch" aria-checked="${settings.revealSub}" aria-label="Show subtopic before answering"></button></div>
          <div class="set-row"><div class="lbl">Show tips under questions</div><button class="switch ${settings.tips ? 'on' : ''}" data-toggle="tips" role="switch" aria-checked="${settings.tips}" aria-label="Show tips"></button></div>
        </div>
        <h2 class="section">Progress &amp; backup</h2>
        <div class="card">
          <div class="set-row"><div class="lbl">Export progress<div class="d">Saves your answers, flags and sessions to a file. Use it as a backup or to move to another device.</div></div><button class="btn" data-act="export">${icon('download')} Export</button></div>
          <div class="set-row"><div class="lbl">Import progress<div class="d">Merges a progress file into this device; the newest answer per question wins.</div></div><button class="btn" data-act="importprog">${icon('upload')} Import</button></div>
          <div class="set-row"><div class="lbl">Reset progress<div class="d">Clears all answers, flags and sessions on this device.</div></div><button class="btn btn-danger" data-act="reset">Reset…</button></div>
        </div>
        <h2 class="section">Question banks</h2>
        <div class="card">${banks}
          <div class="set-row"><div class="lbl">Import question pack<div class="d">For iPad and phones: choose <b>QBank-pack.json</b> to load or update the questions on this device.</div></div><button class="btn" data-act="importpack">${icon('upload')} Import</button></div>
          ${hasImported ? `<div class="set-row"><div class="lbl">Remove imported banks<div class="d">Frees the space used by imported questions and images. Progress is kept.</div></div><button class="btn btn-danger" data-act="removepack">Remove…</button></div>` : ''}
        </div>
        <div class="foot">${plural(data.all.length, 'question')} loaded · ${nf(reviewed)} reviewed${fixed ? ` (${plural(fixed, 'answer key')} corrected)` : ''}${nokey ? ` · ${plural(nokey, 'question has', 'questions have')} no answer key` : ''}<br><span class="storage"></span></div>
      </main>`, el => {
      if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then(est => { const sp = $('.storage', el); if (sp && est.usage) sp.textContent = `Storage used on this device: ${(est.usage / 1048576).toFixed(1)} MB`; }).catch(() => {});
      el.onclick = async e => {
        const s = e.target.closest('[data-set]');
        if (s) { settings[s.dataset.set] = s.dataset.v; saveSettings(); applySettings(); renderSettings(); return; }
        const t = e.target.closest('[data-toggle]');
        if (t) { settings[t.dataset.toggle] = !settings[t.dataset.toggle]; saveSettings(); renderSettings(); return; }
        const b = e.target.closest('[data-act]'); if (!b) return;
        const act = b.dataset.act;
        if (act === 'export') {
          const d = new Date();
          downloadText(`QBank-progress-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`, JSON.stringify({ format: 'qbank-progress', version: 1, exported: d.toISOString(), progress, sessions }));
        } else if (act === 'importprog') {
          const f = await pickFile('.json,application/json'); if (!f) return;
          try {
            const p = JSON.parse(await readText(f));
            if (!p || p.format !== 'qbank-progress') throw new Error('This is not a QBank progress file.');
            let n = 0;
            for (const [id, r] of Object.entries(p.progress || {})) {
              const cur = progress[id];
              if (!cur || (r.t || 0) > (cur.t || 0)) { progress[id] = Object.assign({}, r, { n: Math.max(r.n || 0, cur ? cur.n || 0 : 0), k: Math.max(r.k || 0, cur ? cur.k || 0 : 0) }); n++; }
            }
            const have = new Set(sessions.map(x => x.id)); let ns = 0;
            for (const x of p.sessions || []) if (!have.has(x.id)) { sessions.push(x); ns++; }
            sessions.sort((a, b) => b.created - a.created);
            saveProgress(); saveSessions();
            confirmBox({ title: 'Progress imported', body: `Updated ${plural(n, 'question')} and added ${plural(ns, 'session')}.`, cancel: '' });
          } catch (err) { confirmBox({ title: 'Import failed', body: esc(err.message || String(err)), cancel: '' }); }
        } else if (act === 'reset') {
          const ok = await confirmBox({ title: 'Reset all progress?', body: 'All answers, flags and sessions on this device will be deleted. Export a backup first if you might want them back.', ok: 'Delete progress', danger: true });
          if (ok) { progress = {}; sessions = []; saveProgress(); saveSessions(); toast('Progress reset.'); renderSettings(); }
        } else if (act === 'importpack') {
          importPackFlow();
        } else if (act === 'removepack') {
          const ok = await confirmBox({ title: 'Remove imported banks?', body: 'Questions and images imported on this device will be removed. Your progress stays.', ok: 'Remove', danger: true });
          if (ok) {
            await idb.clear('subjects'); await idb.clear('images');
            data.subjects = data.subjects.filter(x => x.source !== 'imported');
            data.byCode = {}; data.subjects.forEach(x => { data.byCode[x.code] = x; });
            finalizeData(); searchIndexed = false;
            toast('Imported banks removed.'); renderSettings();
          }
        }
      };
    });
  }

  // ======================================================================= boot
  async function boot() {
    applySettings();
    const web = /^https?:$/.test(location.protocol);
    if (web) {
      const l = document.createElement('link'); l.rel = 'manifest'; l.href = 'manifest.webmanifest'; document.head.appendChild(l);
    }
    if (bundleCodes) {
      for (const c of bundleCodes) { try { await loadScript('data/' + c + '.js'); } catch (e) { console.error(e); } }
      data.bundled = true;
    }
    try { await loadImported(); } catch (e) { console.warn('Imported banks unavailable:', e); }
    finalizeData();
    if (web && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
    window.addEventListener('hashchange', route);
    document.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', () => { if (document.hidden && S) saveSessions(); });
    window.addEventListener('pagehide', () => { if (S) saveSessions(); });
    route();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
