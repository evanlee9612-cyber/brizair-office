/* BRIZAIR Office — web app (no build step). Data lives in the Google Sheet; server = Apps Script (see apps_script/Code.gs). */
(function () {
  'use strict';
  const API = (window.BRZ_CONFIG || {}).api || '';
  const DEMO = !API || /[?&]demo\b/.test(location.search);
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full / blocked */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { } }
  };
  const KEY = DEMO ? 'brz_demo_' : 'brz_';
  const S = {
    t: LS.get(KEY + 't', ''), me: LS.get(KEY + 'me', null), D: LS.get(KEY + 'data', null),
    route: '', sync: 'ok', calYM: null, calSel: null, calMode: LS.get('brz_calmode', 'cal'),
    stockKind: 'unit', stockFilter: 'all', q: {}, money: 'ar', rep: {kind: 'unit', ym: null, all: false}
  };

  // ───────── icons ─────────
  const P = {
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    cal: '<rect x="3" y="4.5" width="18" height="17" rx="2.5"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
    box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17 14.6c2.4.3 4 1.9 4.5 4.6"/>',
    more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    peso: '<path d="M7 20V4h6a4.5 4.5 0 0 1 0 9H7M4 8h15M4 11h15"/>',
    doc: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5M8.5 13h7M8.5 17h7"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    inbox: '<path d="M12 3v11m0 0-4-4m4 4 4-4"/><path d="M3 14v5a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5"/>',
    outbox: '<path d="M12 15V4m0 0L8 8m4-4 4 4"/><path d="M3 14v5a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5"/>',
    wrench: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L3 17.8V21h3.2l6.3-6.3a4 4 0 0 0 5.2-5.4l-2.5 2.5-2.6-.6-.6-2.6z"/>',
    spark: '<path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    left: '<path d="m15 18-6-6 6-6"/>',
    right: '<path d="m9 6 6 6-6 6"/>',
    print: '<path d="M6 9V3h12v6M6 18H4a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-2"/><path d="M6 14h12v7H6z"/>',
    sheet: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18"/>',
    log: '<path d="M12 7v5l3 2"/><circle cx="12" cy="12" r="9"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.5V14M12 17.5v.01"/>',
    out: '<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H3"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
    check: '<path d="m5 12 5 5 9-10"/>',
    phone: '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>',
    pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    chat: '<path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5 4v-4H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"/><path d="M8 10h8M8 13h5"/>',
    book: '<path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H20v15H5.5A1.5 1.5 0 0 0 4 19.5z"/><path d="M4 19.5A1.5 1.5 0 0 0 5.5 21H20v-3"/>',
    upload: '<path d="M12 16V4m0 0-4 4m4-4 4 4"/><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
    send: '<path d="M4 12 20 4l-6 16-3-7z"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.9-3.9L3 9M4 13a8 8 0 0 0 14.9 3.9L21 15"/><path d="M3 4v5h5M21 20v-5h-5"/>'
  };
  const lang = () => (window.BRZ_I18N ? window.BRZ_I18N.lang : 'en');
  const tr = t => (window.BRZ_I18N ? window.BRZ_I18N.tr(t) : t);
  const ic = (n, w) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w || 2}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`;

  // ───────── utils ─────────
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const peso = (n, d) => (n == null || isNaN(n)) ? '-' : '₱' + Number(n).toLocaleString('en-US', {minimumFractionDigits: d === 0 ? 0 : 2, maximumFractionDigits: d === 0 ? 0 : 2});
  const money = n => Number(n || 0).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const today = () => new Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Manila'}).format(new Date());
  const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const dObj = iso => new Date(iso + 'T00:00:00Z');
  const fmtD = (iso, o) => iso ? dObj(iso).toLocaleDateString('en-US', Object.assign({timeZone: 'UTC', month: 'short', day: 'numeric'}, o || {})) : '';
  const fmtLong = iso => fmtD(iso, {weekday: 'short', year: 'numeric'});
  const fmtMDY = iso => iso ? iso.slice(5, 7) + '/' + iso.slice(8, 10) + '/' + iso.slice(0, 4) : '';
  const initials = n => String(n || '?').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
  const jobKey = j => String(j || 'Other').split(' ')[0];
  const lc = s => String(s || '').toLowerCase();
  const timeSort = t => { const m = String(t || '').match(/(\d{1,2})(?::(\d{2}))?\s*([ap])?/i); if (!m) return 9999; let h = +m[1] % 12; if (m[3] && /p/i.test(m[3])) h += 12; if (!m[3] && +m[1] < 7) h += 12; return h * 60 + (+m[2] || 0); };
  const greet = () => { const h = +new Intl.DateTimeFormat('en-US', {timeZone: 'Asia/Manila', hour: 'numeric', hour12: false}).format(new Date()); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };

  function toast(msg, err, ms) {
    $$('.toast').forEach(t => t.remove());
    const t = document.createElement('div');
    t.className = 'toast' + (err ? ' err' : '');
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), ms || (err ? 5000 : 2600));
  }

  // ───────── server ─────────
  async function call(a, body) {
    if (DEMO) return window.BRZ_DEMO.call(a, body || {}, S);
    let res, j;
    try {
      res = await fetch(API, {method: 'POST', body: JSON.stringify(Object.assign({a: a, t: S.t}, body || {}))});
    } catch (e) { throw new Error(navigator.onLine === false ? 'No internet. Please try again.' : 'Could not reach the server. Please try again.'); }
    try { j = await res.json(); } catch (e) { throw new Error('The server is busy. Please try again in a minute.'); }
    if (j.error === 'login') { logout(true); throw new Error('Please log in again'); }
    if (!j.ok) throw new Error(j.msg || j.error || 'Error');
    return j;
  }

  async function refresh(quiet) {
    setSync('busy');
    try {
      const d = await call('boot');
      S.D = d; S.me = d.me;
      LS.set(KEY + 'data', d); LS.set(KEY + 'me', d.me);
      setSync('ok');
      const ae = document.activeElement, main = $('#main');
      const typing = ae && main && main.contains(ae) && /INPUT|TEXTAREA|SELECT/.test(ae.tagName);
      if (S.route === 'quote' && S.qd && $('#q_items') && !S.forceRender) { /* keep the open editor as it is */ } else if (!typing) render();
      S.forceRender = false;
    } catch (e) {
      setSync('err');
      if (!quiet) toast('Could not load: ' + e.message, true);
      if (!S.D) render();
    }
  }

  function applyData(d) {
    if (!d || !d.ok) return false;
    const partial = Array.isArray(d.sections) && d.sections.length < 7 && S.D;
    S.D = partial ? Object.assign({}, S.D, d) : d;  // a save sends back only the sections it changed
    S.me = d.me || S.me;
    LS.set(KEY + 'data', S.D);
    setSync('ok');
    S._lastRefresh = Date.now();
    return true;
  }
  /** write → the server answers with fresh data in the same reply, so lists and totals are right at once */
  async function save(a, body, okMsg) {
    toast('Saving…', false, 60000);
    try {
      const r = await call(a, Object.assign({}, body, {withData: true}));
      closeSheet();
      if (applyData(r.data)) render(); else refresh(true);
      toast(okMsg || 'Saved ✓');
      return r;
    } catch (e) {
      toast(e.message, true);
      throw e;
    }
  }

  function setSync(s) {
    S.sync = s;
    const el = $('#sync');
    if (!el) return;
    el.className = 'sync ' + (s === 'busy' ? 'busy' : s === 'err' ? 'err' : '');
    $('span', el).textContent = s === 'busy' ? 'Updating…' : s === 'err' ? 'Offline – tap to retry' : 'Up to date';
  }

  function logout(silent) {
    if (!silent && S.t) call('logout').catch(() => {});
    S.t = ''; S.me = null; S.D = null;
    LS.del(KEY + 't'); LS.del(KEY + 'me'); LS.del(KEY + 'data');
    renderLogin();
  }

  // ───────── login ─────────
  function renderLogin() {
    document.body.innerHTML = `
      <div class="login"><div class="box">
        <div class="logo" style="justify-content:center"><span class="logo-mark">${logoSvg()}</span></div>
        <h1>BRIZAIR Office</h1>
        <p class="sub" style="margin:0">Enter your 6-digit PIN</p>
        ${DEMO ? '<p class="small" style="color:#7a5800;margin:8px 0 0">DEMO — PIN 111111 (Sir Kim), 222222 (Ladie), 333333 (Jheena)</p>' : ''}
        <div class="pinbox">${'<i></i>'.repeat(6)}</div>
        <div class="err" id="perr"></div>
        <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-k="${n}">${n}</button>`).join('')}<span></span><button data-k="0">0</button><button data-k="del" aria-label="Delete">⌫</button></div>
      </div></div>`;
    let pin = '';
    const dots = () => $$('.pinbox i').forEach((d, i) => d.classList.toggle('on', i < pin.length));
    const go = async () => {
      $('#perr').textContent = 'Checking…';
      try {
        const r = DEMO ? await window.BRZ_DEMO.call('login', {pin}, S) : await (await fetch(API, {method: 'POST', body: JSON.stringify({a: 'login', pin, device: navigator.userAgent})})).json();
        if (!r.ok) throw new Error(r.msg || 'Wrong PIN');
        S.t = r.t; S.me = r.me; LS.set(KEY + 't', r.t); LS.set(KEY + 'me', r.me);
        if (window.BRZ_I18N) window.BRZ_I18N.defaultFor(r.me.role);
        start();
        if (!LS.get('brz_seen_help', false)) setTimeout(() => ACT.help(), 600);
      } catch (e) {
        pin = ''; dots();
        const m = String(e.message || '');
        $('#perr').textContent = tr(/fetch|network|json|token/i.test(m) ? 'Could not reach the server. Please try again.' : (m || 'Wrong PIN'));
      }
    };
    $('.pad').addEventListener('click', e => {
      const k = e.target.closest('button'); if (!k) return;
      if (k.dataset.k === 'del') pin = pin.slice(0, -1); else if (pin.length < 6) pin += k.dataset.k;
      $('#perr').textContent = ''; dots();
      if (pin.length === 6) go();
    });
    document.onkeydown = e => {
      if (!$('.pad')) return;
      if (/^\d$/.test(e.key) && pin.length < 6) { pin += e.key; dots(); if (pin.length === 6) go(); }
      if (e.key === 'Backspace') { pin = pin.slice(0, -1); dots(); }
    };
  }
  const logoSvg = () => '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"><path d="M3 8h11a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h7"/></svg>';

  // ───────── shell ─────────
  const NAV = [
    ['home', 'Home', 'home'], ['ask', 'Ask GPT', 'chat'], ['schedule', 'Schedule', 'cal'], ['stock', 'Stock', 'box'], ['orders', 'Orders (PO)', 'inbox'], ['online', 'Online orders', 'send'], ['customers', 'Customers', 'users'], ['hist', 'Service history', 'log'],
    ['money', 'Money', 'peso'], ['soa', 'Service SOA', 'doc'], ['materials', 'Materials for AI', 'book'], ['quotes', 'Quotes & Invoices', 'doc'], ['report', 'LG Monthly Report', 'chart'], ['activity', 'Activity', 'log'], ['requests', 'Ask for a change', 'help']
  ];
  function shell() {
    document.body.innerHTML = `
      ${DEMO ? '<div class="demo-bar">DEMO — fake data. Nothing is saved to the real sheet.</div>' : ''}
      <header class="top">
        <div class="logo"><span class="logo-mark">${logoSvg()}</span>BRIZAIR <small>Office</small></div>
        <div class="grow"></div>
        <button class="sync" id="sync" data-act="refresh"><i class="dot"></i><span>Up to date</span></button>
        <button class="iconbtn" data-act="lang" aria-label="Language" title="Language"><b class="noi18n" style="font-size:13px">${lang() === 'ko' ? 'EN' : '한'}</b></button>
        <button class="iconbtn" data-act="help" aria-label="Help" title="Help">${ic('help')}</button>
        <button class="me" data-go="more"><span class="avatar">${esc(initials(S.me && S.me.name))}</span><span class="clip" style="max-width:90px">${esc(S.me ? S.me.name : '')}</span></button>
      </header>
      <div class="shell">
        <nav class="side">
          <button class="new" data-act="new">${ic('plus', 2.4)} New</button>
          ${NAV.map(n => `<button data-go="${n[0]}">${ic(n[2])}${n[1]}</button>`).join('')}
          <div class="sep"></div>
          <button data-act="openSheet">${ic('sheet')}Google Sheet</button>
          <button data-go="help">${ic('help')}Help</button>
          <button data-act="logout">${ic('out')}Log out</button>
        </nav>
        <main id="main"></main>
      </div>
      <button class="fab" data-act="new" aria-label="New">${ic('plus', 2.4)}</button>
      <nav class="tabs">
        ${[['home', 'Home', 'home'], ['schedule', 'Schedule', 'cal'], ['ask', 'Ask GPT', 'chat'], ['stock', 'Stock', 'box'], ['customers', 'Customers', 'users']]
          .map(n => `<button data-go="${n[0]}">${ic(n[2])}<span>${n[1]}</span></button>`).join('')}
      </nav>
      <div id="print"></div>`;
    setSync(S.sync);
  }

  // ───────── routing ─────────
  function go(r) { if (location.hash !== '#' + r) location.hash = r; else render(); }
  function render() {
    if (!S.t) return renderLogin();
    if (!$('#main')) shell();
    const h = decodeURIComponent(location.hash.slice(1)) || 'home';
    const [name, ...rest] = h.split('/');
    const arg = rest.join('/');
    S.route = name;
    document.body.dataset.route = name;
    const tabFor = {cust: 'customers', hist: 'customers', materials: 'ask', serials: 'stock'}[name] || name;
    $$('.me').forEach(b => b.classList.toggle('on', ['more', 'money', 'soa', 'quotes', 'quote', 'report', 'activity', 'help', 'orders', 'online', 'requests'].includes(name)));
    $$('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.go === tabFor));
    $$('.side button[data-go]').forEach(b => b.classList.toggle('on', b.dataset.go === ({cust: 'customers', quote: 'quotes'}[name] || name)));
    const main = $('#main');
    if (!S.D) { main.innerHTML = '<div class="empty" style="padding:60px 0">Loading your office data…</div>'; return; }
    const V = VIEWS[name] || VIEWS.home;
    const keep = name === S._lastRoute ? window.scrollY : 0;
    main.innerHTML = V(arg);
    S._lastRoute = name;
    if (keep) window.scrollTo(0, keep); else window.scrollTo(0, 0);
    if (V.after) V.after(arg);
  }

  // ───────── data helpers ─────────
  const D = () => S.D || {};
  function jobsOn(iso) {
    return (D().schedule || []).filter(j => j.date === iso).sort((a, b) => timeSort(a.time) - timeSort(b.time));
  }
  /** service / cleaning billing (SOA) */
  const isSvc = j => /^(service|cleaning)/i.test(j.job || '');
  const jBal = j => Math.round(((+j.charge || 0) - (+j.paid || 0)) * 100) / 100;
  const jPay = j => j.pay || (j.charge > 0 ? (jBal(j) <= 0 ? 'Paid' : j.paid > 0 ? 'Partial' : 'Unpaid') : '');
  const pendingJobs = () => (D().schedule || []).filter(j => j.status === 'Pending').sort((a, b) => (a.date || '9').localeCompare(b.date || '9') || b.r - a.r);
  const svcUnpaid = () => (D().schedule || []).filter(j => j.charge > 0 && jBal(j) > 0 && j.status !== 'Cancelled');
  const svcNotBilled = () => (D().schedule || []).filter(j => isSvc(j) && j.status === 'Done' && !(j.charge > 0) && j.pay !== 'No charge');
  function custGroups() {
    const m = new Map();
    (D().customers || []).forEach(c => {
      const k = c.c || '(no name)';
      if (!m.has(k)) m.set(k, {name: k, rows: [], locs: new Set(), co: new Set()});
      const g = m.get(k); g.rows.push(c); if (c.l) g.locs.add(c.l); if (c.co) g.co.add(c.co);
    });
    return m;
  }
  function stockList(kind) { return kind === 'part' ? (D().parts || []) : (D().units || []); }
  function stockLog(kind) { return kind === 'part' ? (D().partLog || []) : (D().unitLog || []); }
  // front panels sit in the UNITS tab but are not aircons
  const isPanel = x => /^PT-/i.test(x.item || '') || /front panel/i.test(x.type || '');
  // pieces on hand + money value (qty × cost, qty × selling price) of what is in stock now
  function stockSum(list, kind) {
    const r = {n: 0, panels: 0, cost: 0, sell: 0, noPrice: 0};
    list.forEach(x => {
      const q = Math.max(0, Number(x.now) || 0);
      if (!q) return;
      if (kind === 'unit' && isPanel(x)) r.panels += q; else r.n += q;
      const c = Number(x.cost) || 0, s = Number(kind === 'part' ? x.price : x.srp) || 0;
      if (!c || !s) r.noPrice += q;
      r.cost += q * c; r.sell += q * s;
    });
    return r;
  }
  // units reserved for a project (tab UNIT RESERVED): still in stock until installed
  const resOpen = () => (D().unitRes || []).filter(x => (x.status || 'Reserved') === 'Reserved');
  function resByItem() { const m = new Map(); resOpen().forEach(x => m.set(x.item, (m.get(x.item) || 0) + (+x.qty || 0))); return m; }
  // same as Ladie's Excel "Summary of Inventory Report": on hand → reserved (uninstalled) → after projects, at cost
  function afterProject(units) {
    const rm = resByItem(), r = {resN: 0, resPanels: 0, resCost: 0, afterN: 0, afterPanels: 0, afterCost: 0, waiting: 0};
    units.forEach(x => {
      const now = Math.max(0, +x.now || 0), want = rm.get(x.item) || 0, held = Math.min(now, want), free = now - held, c = +x.cost || 0;
      r.waiting += want - held;
      if (isPanel(x)) { r.resPanels += held; r.afterPanels += free; } else { r.resN += held; r.afterN += free; }
      r.resCost += held * c; r.afterCost += free * c;
    });
    return r;
  }
  function cleaningDue() {
    const t = today(), until = addDays(t, 30), from = addDays(t, -60);
    return (D().customers || []).filter(c => c.nc && c.nc >= from && c.nc <= until).sort((a, b) => a.nc.localeCompare(b.nc));
  }

  // ───────── what needs attention (home) ─────────
  function todos() {
    const t = today(), out = [];
    const onl = onlOrders().filter(o => o.status === 'New' || o.status === 'Packed');
    if (onl.length) {
      const late = onl.filter(o => o.shipby && o.shipby <= t).length;
      out.push({icon: 'send', cls: late ? 'c-red' : 'c-teal', t: 'Online orders to pack / ship: ' + onl.length, s: late ? late + ' must ship today (or late)' : onl.slice(0, 3).map(o => o.channel + ' · ' + o.cust).join(' · '), act: 'data-go="online"'});
    }
    (D().schedule || []).filter(j => j.date && j.date < t && (j.status === 'Scheduled' || j.status === 'Confirmed'))
      .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5)
      .forEach(j => out.push({icon: 'cal', cls: 'c-amber', t: 'Update status: ' + j.customer, s: fmtD(j.date) + ' · ' + j.job + ' — still ' + j.status, act: `data-act="job" data-r="${j.r}"`}));
    (D().quotes || []).filter(q => (q.type || 'quote') === 'invoice' && /Unpaid|Partially/.test(q.status) && q.data && q.data.due && q.data.due < t)
      .forEach(q => out.push({icon: 'peso', cls: 'c-red', t: 'Invoice overdue: ' + q.customer, s: q.no + ' · due ' + fmtD(q.data.due) + ' · ' + peso(q.total), act: `data-go="quote/${esc(q.no)}"`}));
    (D().quotes || []).filter(q => (q.type || 'quote') === 'quote' && q.status === 'Sent' && q.date && q.date <= addDays(t, -3))
      .forEach(q => out.push({icon: 'doc', cls: 'c-blue', t: 'Follow up quotation: ' + q.customer, s: q.no + ' · sent ' + fmtD(q.date) + ' · ' + peso(q.total), act: `data-go="quote/${esc(q.no)}"`}));
    const booked = new Set((D().schedule || []).filter(j => j.date >= t && /clean/i.test(j.job) && j.status !== 'Cancelled').map(j => lc(j.customer)));
    const seen = new Set();
    (D().customers || []).filter(c => c.c && c.nc && c.nc >= addDays(t, -14) && c.nc <= addDays(t, 14) && !booked.has(lc(c.c)))
      .sort((a, b) => a.nc.localeCompare(b.nc)).forEach(c => {
        if (seen.has(c.c) || seen.size >= 4) return; seen.add(c.c);
        out.push({icon: 'spark', cls: 'c-violet', t: 'Book cleaning: ' + c.c, s: [c.l, c.m, 'due ' + fmtD(c.nc)].filter(Boolean).join(' · '), act: `data-act="bookClean" data-cust="${esc(c.c)}"`});
      });
    const pj = pendingJobs();
    if (pj.length) out.push({icon: 'wrench', cls: 'c-amber', t: 'Pending jobs (no date yet): ' + pj.length, s: pj.slice(0, 3).map(j => j.customer).join(' · '), act: 'data-act="pendList"'});
    const nb = svcNotBilled();
    if (nb.length) out.push({icon: 'peso', cls: 'c-teal', t: 'Service / cleaning not billed yet: ' + nb.length, s: 'Set the charge (or No charge) → Service SOA', act: 'data-act="soaTab" data-t="nb"'});
    if (S.me && S.me.role === 'owner' && (D().needs || []).length)
      out.push({icon: 'book', cls: 'c-teal', t: 'GPT needs information (' + D().needs.length + ')', s: 'Questions GPT could not answer well', act: 'data-go="materials"'});
    return out;
  }
  function todoHtml() {
    const td = todos();
    if (!td.length) return `<div class="card"><div class="card-h"><h2>To do</h2></div><div class="empty">✓ Nothing waiting. Good job!</div></div>`;
    return `<div class="card"><div class="card-h"><h2>To do</h2><span class="muted small">${td.length}</span></div><div class="list">
      ${td.slice(0, 8).map(x => `<button class="item" ${x.act}><span class="qi ${x.cls}" style="width:36px;height:36px">${ic(x.icon)}</span>
        <span class="grow"><div class="t clip">${esc(x.t)}</div><div class="s clip">${esc(x.s)}</div></span>${ic('right')}</button>`).join('')}</div></div>`;
  }
  function ownerCard() {
    const t = today(), d = D();
    const jt = (d.schedule || []).filter(j => j.date === t && j.status !== 'Cancelled');
    const paidToday = (d.payments || []).filter(p => p.date === t).reduce((a, p) => a + p.amount, 0);
    const qWeek = (d.quotes || []).filter(q => (q.type || 'quote') === 'quote' && q.date >= addDays(t, -6));
    const askToday = (d.ask || []).filter(a => String(a.time).slice(0, 10) === t).length;
    return `<div class="card owner"><div class="card-h"><h2>Owner summary</h2><span class="muted small">${esc(fmtD(t, {weekday: 'short'}))}</span></div>
      <div class="osum">
        <div><span>Jobs done today</span><b>${jt.filter(j => j.status === 'Done').length} / ${jt.length}</b></div>
        <div><span>Paid today</span><b>${peso(paidToday, 0)}</b></div>
        <div><span>Unpaid total</span><b>${peso(d.arTotal, 0)}</b></div>
        <div><span>Quotations (7 days)</span><b>${qWeek.length} · ${peso(qWeek.reduce((a, q) => a + q.total, 0), 0)}</b></div>
        <div><span>GPT questions today</span><b>${askToday}</b></div>
        <div><span>Changes today</span><b>${(d.log || []).filter(l => String(l.time).slice(0, 10) === t).length}</b></div>
      </div></div>`;
  }

  // ───────── job card ─────────
  function jobRow(j, showDate) {
    const k = jobKey(j.job);
    return `<button class="item" data-act="job" data-r="${j.r}">
      <span class="jbar bar-${k}"></span>
      <span class="time">${!j.date ? '<b>No date</b><br>' : showDate ? esc(fmtD(j.date)) + '<br>' : ''}${esc(j.time || '—')}</span>
      <span class="grow"><span class="jt j-${k}">${esc(j.job || 'Job')}</span>${j.photos ? ` <span class="muted" title="Photos">📷</span>` : ''}
        <div class="t clip">${esc(j.customer)}</div>
        <div class="s clip">${esc([j.location, j.units, j.tech].filter(Boolean).join(' · '))}</div></span>
      <span class="r"><span class="pill p-${esc(j.status)}">${esc(j.status)}</span>${j.charge > 0 ? `<div class="small num" style="margin-top:3px">${jBal(j) > 0 ? peso(jBal(j), 0) + ' due' : '✓ paid'}</div>` : ''}</span>
    </button>`;
  }

  // ───────── views ─────────
  const VIEWS = {};

  VIEWS.home = () => {
    const t = today(), tm = addDays(t, 1);
    const tj = jobsOn(t).filter(j => j.status !== 'Cancelled'), mj = jobsOn(tm).filter(j => j.status !== 'Cancelled');
    const week = (D().schedule || []).filter(j => j.date > t && j.date <= addDays(t, 7) && j.status !== 'Cancelled').length;
    const unpaid = (D().receivables || []).filter(r => r.bal > 0);
    const arTotal = D().arTotal != null ? D().arTotal : unpaid.reduce((s, r) => s + r.bal, 0);
    const units = stockSum(D().units || [], 'unit').n;
    const name = S.me ? (/^sir\b/i.test(S.me.name) ? S.me.name : S.me.name.split(' ')[0]) : '';
    return `
      <h1>${greet()}, ${esc(name)}</h1>
      <p class="sub">${esc(fmtLong(t))}</p>
      <button class="askbar" data-go="ask">${ic('chat')}<span class="grow">Ask GPT anything — stock, prices, customers, schedule…</span>${ic('right')}</button>
      <div class="quick">
        <button data-act="newJob"><span class="qi c-blue">${ic('cal')}</span>New job</button>
        <button data-act="move" data-kind="unit"><span class="qi c-green">${ic('box')}</span>Unit in / out</button>
        <button data-act="move" data-kind="part"><span class="qi c-teal">${ic('wrench')}</span>Part in / out</button>
        <button data-act="pay"><span class="qi c-amber">${ic('peso')}</span>Payment</button>
        <button data-act="clean"><span class="qi c-violet">${ic('spark')}</span>Cleaning done</button>
        <button data-go="quote/new"><span class="qi c-red">${ic('doc')}</span>Quotation</button>
      </div>
      ${S.me && S.me.role === 'owner' ? ownerCard() : ''}
      ${todoHtml()}
      <div class="stats">
        <button class="stat" data-go="schedule"><span>Jobs today</span><b>${tj.length}</b></button>
        <button class="stat" data-go="schedule"><span>Next 7 days</span><b>${week}</b></button>
        <button class="stat" data-go="stock"><span>Units in stock</span><b>${units}</b></button>
        <button class="stat" data-go="money"><span>Unpaid balance</span><b style="font-size:20px">${peso(arTotal, 0)}</b></button>
      </div>
      <div class="grid2">
        <div class="card"><div class="card-h"><h2>Today</h2><button class="btn ghost sm" data-act="newJob" data-date="${t}">+ Add</button></div>
          <div class="list">${tj.map(j => jobRow(j)).join('') || '<div class="empty">No jobs today</div>'}</div></div>
        <div class="card"><div class="card-h"><h2>Tomorrow · ${esc(fmtD(tm, {weekday: 'short'}))}</h2><button class="btn ghost sm" data-act="newJob" data-date="${tm}">+ Add</button></div>
          <div class="list">${mj.map(j => jobRow(j)).join('') || '<div class="empty">No jobs tomorrow</div>'}</div></div>
      </div>
      <div class="grid2 mt">
        <div class="card"><div class="card-h"><h2>Recent activity</h2><button class="btn ghost sm" data-go="activity">See all</button></div>
          <div class="list">${(D().log || []).slice(0, 6).map(l => `<div class="item"><span class="avatar">${esc(initials(l.who))}</span>
            <span class="grow"><div class="t clip small">${esc(l.action)}</div><div class="s clip">${esc(l.details)}</div></span><span class="r muted small">${esc(String(l.time).slice(5))}</span></div>`).join('') || '<div class="empty">Changes made on this site will show here</div>'}</div></div>
      </div>`;
  };

  // schedule
  VIEWS.schedule = () => {
    const t = today();
    if (!S.calYM) S.calYM = t.slice(0, 7);
    if (!S.calSel) S.calSel = t;
    const [y, m] = S.calYM.split('-').map(Number);
    const first = new Date(Date.UTC(y, m - 1, 1)), startDow = first.getUTCDay();
    const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const title = first.toLocaleDateString('en-US', {timeZone: 'UTC', month: 'long', year: 'numeric'});
    const byDay = {};
    (D().schedule || []).forEach(j => { if (j.date && j.date.slice(0, 7) === S.calYM) (byDay[j.date] = byDay[j.date] || []).push(j); });
    Object.values(byDay).forEach(a => a.sort((p, q) => timeSort(p.time) - timeSort(q.time)));
    let cells = '';
    for (let i = 0; i < 42; i++) {
      const dn = i - startDow + 1;
      const d = new Date(Date.UTC(y, m - 1, dn)), iso = d.toISOString().slice(0, 10);
      if (i >= 35 && dn > days) break;
      const js = byDay[iso] || [];
      const cls = [dn < 1 || dn > days ? 'out' : '', iso === t ? 'today' : '', iso === S.calSel ? 'sel' : ''].join(' ');
      cells += `<button class="${cls}" data-act="calDay" data-d="${iso}"><span class="d">${d.getUTCDate()}</span>
        <span class="dots">${js.slice(0, 4).map(j => `<i class="bar-${jobKey(j.job)}"></i>`).join('')}</span>
        ${js.slice(0, 3).map(j => `<span class="ev bar-${jobKey(j.job)} ${j.status === 'Cancelled' || j.status === 'Done' ? 'dim' : ''}">${esc(j.time ? j.time.replace(/\s?([AP])M/i, '$1').toLowerCase() + ' ' : '')}${esc(j.customer)}</span>`).join('')}
        ${js.length > 3 ? `<span class="more">+${js.length - 3} more</span>` : ''}</button>`;
    }
    const sel = jobsOn(S.calSel), pend = pendingJobs();
    const upcoming = (D().schedule || []).filter(j => j.date >= t).sort((a, b) => a.date.localeCompare(b.date) || timeSort(a.time) - timeSort(b.time));
    const recent = (D().schedule || []).filter(j => j.date && j.date < t).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 15);
    return `
      <div class="row between wrap" style="margin-bottom:12px">
        <div class="seg"><button class="${S.calMode === 'cal' ? 'on' : ''}" data-act="calMode" data-m="cal">Calendar</button><button class="${S.calMode === 'list' ? 'on' : ''}" data-act="calMode" data-m="list">List</button><button class="${S.calMode === 'pending' ? 'on' : ''}" data-act="calMode" data-m="pending">Pending${pend.length ? ' (' + pend.length + ')' : ''}</button></div>
        ${S.calMode === 'pending' ? `<button class="btn primary sm" data-act="newJob" data-pending="1">${ic('plus')} New pending job</button>` : `<button class="btn primary sm" data-act="newJob" data-date="${S.calMode === 'cal' ? S.calSel : t}">${ic('plus')} New job</button>`}
      </div>
      ${S.calMode === 'pending' ? `<div class="card"><div class="card-h"><h2>Pending — no date yet</h2><span class="muted small">${pend.length}</span></div>
        <div class="list">${pend.map(j => jobRow(j, true)).join('') || '<div class="empty">No pending jobs 🎉</div>'}</div></div>
        <p class="muted small mt">Pending = waiting (parts, customer, approval). Open a job → “Set the date” when you know the day. It moves to the calendar as Scheduled.</p>`
      : S.calMode === 'cal' ? `
      <div class="cal-h"><h1>${esc(title)}</h1>
        <button class="iconbtn" data-act="calNav" data-n="-1" aria-label="Previous month">${ic('left')}</button>
        <button class="btn sm" data-act="calToday">Today</button>
        <button class="iconbtn" data-act="calNav" data-n="1" aria-label="Next month">${ic('right')}</button></div>
      <div class="cal"><div class="cal-w">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => `<div>${d}</div>`).join('')}</div><div class="cal-g">${cells}</div></div>
      <div class="day-h"><h2>${esc(fmtLong(S.calSel))}</h2><span class="muted small">${sel.length} job${sel.length === 1 ? '' : 's'}</span></div>
      <div class="card"><div class="list">${sel.map(j => jobRow(j)).join('') || `<div class="empty">No jobs. <button class="btn ghost sm" data-act="newJob" data-date="${S.calSel}">+ Add a job on this day</button></div>`}</div></div>`
      : `<div class="card"><div class="card-h"><h2>Upcoming</h2><span class="muted small">${upcoming.length}</span></div><div class="list">${upcoming.map(j => jobRow(j, true)).join('') || '<div class="empty">No upcoming jobs</div>'}</div></div>
         <div class="card"><div class="card-h"><h2>Recent</h2></div><div class="list">${recent.map(j => jobRow(j, true)).join('') || '<div class="empty">—</div>'}</div></div>`}
      <p class="muted small mt">Colors: <b class="j-Install">Install</b> · <b class="j-Service">Service</b> · <b class="j-Cleaning">Cleaning</b> · <b class="j-Survey">Survey</b> · <b class="j-Delivery">Delivery / Pull-out</b></p>`;
  };

  // stock
  VIEWS.stock = () => {
    if (S.stockKind === 'other') return otherView();
    const kind = S.stockKind, q = lc(S.q.stock);
    let list = stockList(kind).slice();
    if (S.stockFilter === 'in') list = list.filter(x => x.now > 0);
    if (S.stockFilter === 'zero') list = list.filter(x => x.now <= 0);
    if (q) list = list.filter(x => modelHit([x.item, x.type, x.hp, x.pn, x.group, x.notes].join(' '), q));
    const groups = new Map();
    list.forEach(x => { const g = (kind === 'part' ? x.group : x.type) || 'Other'; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(x); });
    const all = stockList(kind), sm = stockSum(all, kind), unit = kind === 'unit';
    return `
      <div class="row between wrap" style="margin-bottom:12px">
        ${stockSeg(kind)}
        <div class="row"><button class="btn sm" data-go="report">${ic('chart')} LG report</button>
        <button class="btn primary sm" data-act="move" data-kind="${kind}">${ic('plus')} In / Out</button></div>
      </div>
      <div class="btns" style="margin:-2px 0 12px"><button class="btn sm" data-act="itemNew" data-kind="${kind}">${ic('plus')} ${kind === 'part' ? 'New part' : 'New model'}</button>
        <button class="btn sm" data-act="countSheet" data-kind="${kind}">${ic('print')} Count sheet</button><button class="btn sm" data-go="orders">${ic('inbox')} Orders (PO)</button>${kind === 'unit' ? `<button class="btn sm" data-go="serials">${ic('doc')} Serials & sales report</button>` : ''}</div>
      <div class="search">${ic('search')}<input id="qstock" placeholder="Search ${kind === 'part' ? 'part, part no., model' : 'model, type, hp'}…" value="${esc(S.q.stock || '')}" autocomplete="off"></div>
      <div class="chips" style="margin-bottom:12px">
        ${[['all', 'All ' + all.length], ['in', 'In stock'], ['zero', 'Zero stock']].map(c => `<button class="chip ${S.stockFilter === c[0] ? 'on' : ''}" data-act="stockFilter" data-f="${c[0]}">${c[1]}</button>`).join('')}
      </div>
      <div class="stats">
        <div class="stat"><span>${unit ? 'Aircons on hand' : 'Parts on hand'}</span><b>${sm.n}</b></div>
        ${unit ? `<div class="stat"><span>Front panels</span><b>${sm.panels}</b></div>` : ''}
        <div class="stat"><span>${unit ? 'Value at cost' : 'Value at LG cost'}</span><b style="font-size:20px">${peso(sm.cost, 0)}</b></div>
        <div class="stat"><span>${unit ? 'Value at SRP' : 'Value at customer price'}</span><b style="font-size:20px">${peso(sm.sell, 0)}</b></div>
      </div>
      ${unit && sm.panels ? '<p class="muted small" style="margin:-4px 0 6px">Values include front panels.</p>' : ''}
      ${sm.noPrice ? `<p class="muted small" style="margin:-2px 0 10px">${sm.noPrice} pcs have no price in the sheet (not counted)</p>` : ''}
      ${unit ? resCardHtml(all, sm) : issuesCardHtml()}
      <div id="stockList">${stockGroupsHtml(groups, kind)}</div>`;
  };
  function resCardHtml(all, sm) {
    const ap = afterProject(all), open = resOpen(), byItem = new Map(all.map(x => [x.item, x]));
    const pcs = (n, p) => n + (p ? ` + ${p} panel${p > 1 ? 's' : ''}` : '');
    const groups = new Map();
    open.forEach(x => { const k = x.party || '—'; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(x); });
    const used = new Map();  // stock already taken by earlier reservations (oldest first)
    const rowHtml = x => {
      const u = byItem.get(x.item) || {}, now = Math.max(0, +u.now || 0), before = used.get(x.item) || 0;
      const held = Math.max(0, Math.min(+x.qty || 0, now - before)); used.set(x.item, before + (+x.qty || 0));
      const short = (+x.qty || 0) - held;
      return `<button class="item" data-act="res" data-r="${x.r}"><span class="grow"><div class="t clip">${esc(x.qty + ' × ' + x.item)}</div>
        <div class="s clip">${esc([x.ref, fmtD(x.date, {year: 'numeric'}), x.notes].filter(Boolean).join(' · '))}</div></span>
        <span class="r">${held && u.cost ? `<div class="num small" style="font-weight:700">${peso(held * u.cost, 0)}</div>` : ''}${short ? `<span class="pill p-UNPAID">${short} not in stock</span>` : ''}</span></button>`;
    };
    return `<div class="card"><div class="card-h"><h2>After current projects</h2><button class="btn sm" data-act="resNew">${ic('plus')} Reserve for a project</button></div>
      <p class="muted small" style="margin-top:0">Reserved = sold to a project but not installed yet (still in our stock). Values at cost.</p>
      <div class="stats" style="margin-bottom:10px">
        <div class="stat"><span>On hand now</span><b style="font-size:19px">${pcs(sm.n, sm.panels)}</b><div class="muted small num">${peso(sm.cost, 2)}</div></div>
        <div class="stat"><span>Reserved (not installed)</span><b style="font-size:19px">${pcs(ap.resN, ap.resPanels)}</b><div class="muted small num">${peso(ap.resCost, 2)}</div></div>
        <div class="stat"><span>Free after projects</span><b style="font-size:19px">${pcs(ap.afterN, ap.afterPanels)}</b><div class="muted small num" style="font-weight:800;color:var(--ink)">${peso(ap.afterCost, 2)}</div></div>
        ${ap.waiting ? `<div class="stat"><span>Reserved, not in stock</span><b>${ap.waiting}</b><div class="muted small">waiting for delivery</div></div>` : ''}
      </div>
      ${open.length ? Array.from(groups).map(([g, xs]) => `<h2 class="small" style="font-size:14px;color:var(--ink-2);margin:10px 0 2px">${esc(g)}</h2><div class="list">${xs.map(rowHtml).join('')}</div>`).join('')
        : '<div class="empty">No reserved units</div>'}</div>`;
  }
  // ───────── from Ladie's Excel: other stock, missing parts, orders (PO), suppliers ─────────
  const OTHER_CATS = ['Other brand aircon', 'LG appliance', 'Second-hand unit', 'Indoor / outdoor only', 'Water pump (Hisys)', 'Other materials', 'Customer unit (repair)', 'Project on hold'];
  const NOT_OURS = ['Customer unit (repair)', 'Project on hold'];
  const OTHER_ST = ['In stock', 'For repair', 'On hold', 'Done'];
  const ISSUE_T = ['Missing', 'Defective', 'Over'], ISSUE_ST = ['Open', 'Deducted', 'Found'];
  const ORDER_ST = ['Planned', 'Ordered', 'Received', 'Cancelled'];
  const stockSeg = kind => `<div class="seg"><button class="${kind === 'unit' ? 'on' : ''}" data-act="stockKind" data-k="unit">Aircon units</button><button class="${kind === 'part' ? 'on' : ''}" data-act="stockKind" data-k="part">Parts</button><button class="${kind === 'other' ? 'on' : ''}" data-act="stockKind" data-k="other">Other</button></div>`;
  const findRec = (k, r) => (D()[k] || []).find(x => x.r === +r);
  const num = v => (v === '' || v == null || isNaN(+String(v).replace(/,/g, ''))) ? '' : +String(v).replace(/,/g, '');

  function otherView() {
    const all = D().other || [];
    const live = all.filter(x => x.status !== 'Done'), ours = live.filter(x => !NOT_OURS.includes(x.cat));
    const pcs = ours.reduce((a, x) => a + (+x.qty || 0), 0), cost = ours.reduce((a, x) => a + (+x.qty || 0) * (+x.cost || 0), 0), sell = ours.reduce((a, x) => a + (+x.qty || 0) * (+x.srp || 0), 0);
    const cust = live.filter(x => NOT_OURS.includes(x.cat)).reduce((a, x) => a + (+x.qty || 0), 0);
    return `
      <div class="row between wrap" style="margin-bottom:12px">${stockSeg('other')}
        <button class="btn primary sm" data-act="otherEdit">${ic('plus')} Add</button></div>
      <p class="muted small" style="margin-top:0">Not in the LG lists: other brands, LG appliances, second-hand units, indoor / outdoor only, water pumps, other materials, and customer units we keep for repair. Saved in the sheet tab OTHER STOCK.</p>
      <div class="search">${ic('search')}<input id="qstock" placeholder="Search model, serial, customer…" value="${esc(S.q.stock || '')}" autocomplete="off"></div>
      <div class="stats">
        <div class="stat"><span>Our items</span><b>${pcs}</b></div>
        <div class="stat"><span>Value at cost</span><b style="font-size:20px">${peso(cost, 0)}</b></div>
        <div class="stat"><span>Value at SRP</span><b style="font-size:20px">${peso(sell, 0)}</b></div>
        <div class="stat"><span>Not our stock (customer / on hold)</span><b>${cust}</b></div>
      </div>
      <label class="chip ${S.otherDone ? 'on' : ''}" style="cursor:pointer;margin-bottom:12px;display:inline-flex"><input type="checkbox" data-act="otherDone" ${S.otherDone ? 'checked' : ''} style="display:none">Show done (sold / returned)</label>
      <div id="otherList">${otherListHtml()}</div>`;
  }
  function otherListHtml() {
    const all = D().other || [], q = lc(S.q.stock || '');
    let list = all.filter(x => S.otherDone || x.status !== 'Done');
    if (q) list = list.filter(x => lc([x.cat, x.item, x.desc, x.sn, x.loc, x.cust, x.notes].join(' ')).includes(q));
    const cats = OTHER_CATS.concat(Array.from(new Set(all.map(x => x.cat).filter(c => c && !OTHER_CATS.includes(c)))));
    let sep = false;
    return `${cats.map(c => { const xs = list.filter(x => (x.cat || 'Other materials') === c); if (!xs.length) return ''; const no = NOT_OURS.includes(c);
      const head = no && !sep ? (sep = true, `<h2 class="small" style="font-size:14px;margin:18px 0 4px">Not our stock — kept here, not counted</h2><p class="muted small" style="margin:0 0 8px">Belongs to customers or the project on hold. Not in our items or value. Do not sell.</p>`) : '';
      return `${head}<div class="card"${no ? ' style="opacity:.85"' : ''}><div class="card-h"><h2 class="small" style="font-size:14px;color:var(--ink-2)">${esc(c)}${no ? ' <span class="pill p-PARTIAL">Not our stock</span>' : ''}</h2><span class="muted small">${xs.length}</span></div><div class="list">
        ${xs.map(x => `<button class="item" data-act="otherEdit" data-r="${x.r}"><span class="grow"><div class="t clip">${esc(x.item)}${x.status && x.status !== 'In stock' ? ` <span class="pill ${x.status === 'Done' ? 'p-Done' : 'p-PARTIAL'}">${esc(x.status)}</span>` : ''}</div>
          <div class="s clip">${esc([x.desc, x.cust, x.sn ? 'SN ' + x.sn : '', x.loc, x.cost ? 'cost ' + peso(x.cost, 0) : '', x.srp ? 'SRP ' + peso(x.srp, 0) : '', x.notes].filter(Boolean).join(' · '))}</div></span>
          <span class="qty ${+x.qty > 0 ? 'has' : 'zero'}">${x.qty ?? ''}</span></button>`).join('')}</div></div>`; }).join('') || '<div class="card"><div class="empty">Nothing found</div></div>'}`;
  }
  function supForm(x) {
    x = x || {};
    return `<form id="frec">${field('Name *', `<input name="name" value="${esc(x.name || '')}">`)}
      ${field('Supplies', `<input name="supplies" value="${esc(x.supplies || '')}" placeholder="e.g. LG units, parts, copper tubes">`)}
      <div class="f2">${field('Contact person', `<input name="contact" value="${esc(x.contact || '')}">`)}${field('Phone', `<input name="phone" inputmode="tel" value="${esc(x.phone || '')}">`)}</div>
      ${field('Email', `<input name="email" inputmode="email" value="${esc(x.email || '')}">`)}
      ${field('Address', `<textarea name="addr">${esc(x.addr || '')}</textarea>`)}${field('Notes', `<input name="notes" value="${esc(x.notes || '')}">`)}</form>`;
  }
  function otherForm(x) {
    x = x || {cat: 'Other materials', status: 'In stock', qty: 1};
    return `<form id="frec">
      ${field('Category', `<input name="cat" list="dlocat" value="${esc(x.cat || '')}">${dl('dlocat', OTHER_CATS)}`)}
      ${field('Item / model *', `<input name="item" required value="${esc(x.item || '')}">`)}
      ${field('Description', `<input name="desc" value="${esc(x.desc || '')}">`)}
      <div class="f2">${field('Qty', `<input name="qty" inputmode="numeric" value="${esc(x.qty ?? '')}">`)}${field('Serial #', `<input name="sn" value="${esc(x.sn || '')}" autocapitalize="characters">`)}</div>
      <div class="f2">${field('Cost each ₱', `<input name="cost" inputmode="decimal" value="${esc(x.cost ?? '')}">`)}${field('SRP ₱', `<input name="srp" inputmode="decimal" value="${esc(x.srp ?? '')}">`)}</div>
      <div class="f2">${field('Location', `<input name="loc" value="${esc(x.loc || '')}" placeholder="Warehouse, office…">`)}${field('Customer', `<input name="cust" list="dlcust5" value="${esc(x.cust || '')}">`)}</div>${dl('dlcust5', custNames())}
      ${field('Status', choice('status', OTHER_ST, x.status || 'In stock'))}
      ${field('Remarks', `<textarea name="notes">${esc(x.notes || '')}</textarea>`)}
    </form>`;
  }

  function issuesCardHtml() {
    const all = D().issues || [], open = all.filter(x => (x.status || 'Open') === 'Open'), hist = all.filter(x => (x.status || 'Open') !== 'Open');
    const row = x => `<button class="item" data-act="issueEdit" data-r="${x.r}"><span class="pill ${x.type === 'Defective' ? 'p-PARTIAL' : x.type === 'Over' ? 'p-Done' : 'p-UNPAID'}">${esc(x.type || 'Missing')} ${x.qty ?? ''}</span>
      <span class="grow"><div class="t small clip">${esc(x.item || x.pn)}</div><div class="s clip">${esc([x.pn && x.item !== x.pn ? x.pn : '', x.since ? 'since ' + x.since : '', x.status !== 'Open' ? x.status : '', x.notes].filter(Boolean).join(' · '))}</div></span></button>`;
    return `<div class="card"><div class="card-h"><h2>Missing / defective parts</h2><button class="btn sm" data-act="issueEdit">${ic('plus')} Report</button></div>
      ${open.length ? `<div class="list">${open.map(row).join('')}</div>` : '<div class="empty" style="padding:10px">No open missing / defective parts</div>'}
      ${hist.length ? `<button class="btn ghost sm" data-act="issueHist" style="margin-top:6px">${S.issueHist ? 'Hide' : 'Show'} history (${hist.length} deducted / found)</button>${S.issueHist ? `<div class="list">${hist.map(row).join('')}</div>` : ''}` : ''}</div>`;
  }
  function issueForm(x) {
    const isNew = !x;
    x = x || {type: 'Missing', status: 'Open', qty: 1, date: today()};
    return `<form id="frec">
      <div class="f pick"><label>Part *</label><input id="i_item" name="item" autocomplete="off" placeholder="Type part name or part no." value="${esc(x.item || '')}"><div class="pick-list hidden" id="i_pick"></div></div>
      <div class="f2">${field('Part #', `<input name="pn" id="i_pn" value="${esc(x.pn || '')}">`)}${field('Qty', `<input name="qty" inputmode="numeric" value="${esc(x.qty ?? 1)}">`)}</div>
      ${field('Type', choice('type', ISSUE_T, x.type || 'Missing'))}
      <div class="f2">${field('Date found', `<input type="date" name="date" value="${esc(x.date || today())}">`)}${field('Since', `<input name="since" value="${esc(x.since || '')}" placeholder="e.g. 02/28/26">`)}</div>
      ${field('Status', choice('status', ISSUE_ST, x.status || 'Open'), 'Deducted = taken out of the stock count · Found = it was there after all')}
      ${field('Remarks', `<input name="notes" value="${esc(x.notes || '')}">`)}
      ${isNew ? '<label class="row small" style="font-weight:600"><input type="checkbox" id="i_out"> Also take it OUT of stock now (if it is in the parts list)</label>' : ''}
    </form>`;
  }

  // orders (PO): Planned = Excel "FOR PO" / "FOR ORDER", Ordered = waiting for delivery, Received / Cancelled = done
  const oAmt = o => (+o.qty || 0) * (+o.rate || 0), oLeft = o => Math.max(0, (+o.qty || 0) - (+o.got || 0));
  VIEWS.orders = () => {
    const tab = S.ordTab || 'open', all = D().orders || [];
    const pl = all.filter(o => o.status === 'Planned'), op = all.filter(o => o.status === 'Ordered'), dn = all.filter(o => o.status === 'Received' || o.status === 'Cancelled');
    const list = tab === 'planned' ? pl : tab === 'done' ? dn : op;
    const keyOf = o => tab === 'planned' ? (o.for || 'No project') : [o.po ? 'PO ' + o.po : 'No PO #', o.supplier].filter(Boolean).join(' · ');
    const groups = new Map(); list.forEach(o => { const k = keyOf(o); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(o); });
    const row = o => `<button class="item" data-act="ordOpen" data-r="${o.r}"><span class="grow"><div class="t clip">${esc((o.status === 'Ordered' ? oLeft(o) + ' of ' : '') + o.qty + ' × ' + o.item)}</div>
      <div class="s clip">${esc([tab === 'planned' ? o.supplier : o.for, o.kind, o.rate ? peso(o.rate) + ' each' : '', o.date ? fmtD(o.date, {year: 'numeric'}) : '', o.status === 'Cancelled' ? 'Cancelled' : '', o.notes].filter(Boolean).join(' · '))}</div></span>
      <span class="r num" style="font-weight:800">${o.rate ? peso(tab === 'open' ? oLeft(o) * o.rate : oAmt(o), 0) : ''}</span></button>`;
    const sup = D().suppliers || [], prices = D().prices || [];
    return `
      <div class="row between wrap" style="margin-bottom:12px"><h1 style="margin:0">Orders (PO)</h1><button class="btn primary sm" data-act="ordNew">${ic('plus')} New order line</button></div>
      <div class="stats">
        <button class="stat" data-act="ordTab" data-t="planned"><span>To order (planned)</span><b>${pl.length}</b><div class="muted small num">${peso(pl.reduce((a, o) => a + oAmt(o), 0), 2)}</div></button>
        <button class="stat" data-act="ordTab" data-t="open"><span>Ordered, not delivered</span><b>${op.reduce((a, o) => a + oLeft(o), 0)}</b><div class="muted small num">${peso(op.reduce((a, o) => a + oLeft(o) * (+o.rate || 0), 0), 2)}</div></button>
      </div>
      <div class="seg" style="margin-bottom:12px">${[['planned', 'To order'], ['open', 'Waiting delivery'], ['done', 'Done']].map(t => `<button class="${tab === t[0] ? 'on' : ''}" data-act="ordTab" data-t="${t[0]}">${t[1]}</button>`).join('')}</div>
      ${Array.from(groups).map(([g, xs]) => `<div class="card"><div class="card-h"><h2 class="small" style="font-size:14px;color:var(--ink-2)">${esc(g)}</h2><span class="muted small num">${peso(xs.reduce((a, o) => a + (tab === 'open' ? oLeft(o) * (+o.rate || 0) : oAmt(o)), 0), 0)}</span></div><div class="list">${xs.map(row).join('')}</div></div>`).join('')
        || `<div class="card"><div class="empty">${tab === 'planned' ? 'Nothing planned' : tab === 'done' ? 'Nothing yet' : 'Nothing waiting for delivery'}</div></div>`}
      <div class="card"><div class="card-h"><h2>Suppliers</h2><button class="btn sm" data-act="supEdit">${ic('plus')} Add</button></div><div class="list">
        ${sup.map(v => `<button class="item" data-act="supEdit" data-r="${v.r}"><span class="grow"><div class="t clip">${esc(v.name)}</div><div class="s clip">${esc([v.supplies, v.contact, v.phone, v.addr].filter(Boolean).join(' · '))}</div></span></button>`).join('') || '<div class="empty">No suppliers yet</div>'}</div></div>
      ${prices.length ? `<div class="card"><div class="card-h"><h2>Material prices: KNP vs Hisys</h2></div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Item</th><th>KNP</th><th>Hisys</th></tr></thead><tbody>
        ${prices.map(m => { const lo = m.knp && m.hisys ? Math.min(m.knp, m.hisys) : null; return `<tr><td style="text-align:left">${esc(m.item)}</td>${['knp', 'hisys'].map(k => `<td style="${lo !== null && m[k] === lo ? 'font-weight:800;color:var(--green)' : ''}">${m[k] ? money(m[k]) : '—'}</td>`).join('')}</tr>`; }).join('')}</tbody></table></div>
        <p class="muted small">${esc(prices.find(m => m.notes) ? prices.find(m => m.notes).notes : '')} Green = cheaper. Edit in the sheet tab MATERIAL PRICES.</p></div>` : ''}`;
  };
  function orderForm(o) {
    const isNew = !o, kind = (o && o.kind) || S.ordKind || 'Unit';
    o = o || {kind, qty: 1, date: today(), status: 'Planned'};
    const sups = Array.from(new Set((D().suppliers || []).map(v => v.name).concat((D().units || []).map(u => u.supplier)).filter(Boolean)));
    return `<form id="frec">
      ${field('Kind', `<div class="seg" style="width:100%">${[['Unit', 'Aircon unit'], ['Part', 'Part'], ['Other', 'Other']].map(k => `<button type="button" style="flex:1" class="${o.kind === k[0] ? 'on' : ''}" data-act="ordKind" data-k="${k[0]}">${k[1]}</button>`).join('')}</div>`)}
      <div class="f pick"><label>Item *</label><input id="o_item" name="item" autocomplete="off" placeholder="Type model or part (or any text)" value="${esc(o.item || '')}"><div class="pick-list hidden" id="o_pick"></div><div class="hint" id="o_hint"></div></div>
      <div class="f2">${field('Qty *', `<input name="qty" inputmode="numeric" value="${esc(o.qty ?? 1)}">`)}${field('Rate each ₱ (cost)', `<input name="rate" id="o_rate" inputmode="decimal" value="${esc(o.rate ?? '')}">`)}</div>
      ${field('For (customer / project)', `<input name="for" list="dlcust6" value="${esc(o.for || '')}">`)}${dl('dlcust6', custNames())}
      ${field('Supplier', `<input name="supplier" list="dlsup" value="${esc(o.supplier || '')}">`)}${dl('dlsup', sups)}
      <div class="f2">${field('PO #', `<input name="po" value="${esc(o.po || '')}" placeholder="Empty = not ordered yet">`)}${field('Date', `<input type="date" name="date" value="${esc(o.date || today())}">`)}</div>
      ${isNew ? '' : field('Status', choice('status', ORDER_ST, o.status || 'Planned'))}
      ${field('Notes', `<input name="notes" value="${esc(o.notes || '')}">`)}
      ${isNew ? '<p class="hint">No PO # yet = “To order”. With a PO # = “Waiting delivery”. When it arrives, open it → Received: it goes IN to stock by itself.</p>' : ''}
    </form>`;
  }
  function bindOrderForm(v) {
    picker($('#o_item', v), $('#o_pick', v), q => {
      q = lc(q); if (q.length < 2) return [];
      const k = S.ordKind, list = k === 'Part' ? (D().parts || []) : k === 'Unit' ? (D().units || []) : [];
      return list.filter(x => modelHit([x.item, x.pn, x.type, x.hp, x.group].join(' '), q)).slice(0, 30)
        .map(x => ({t: x.item, s: [x.pn || x.type, x.hp, 'stock ' + x.now, x.cost ? 'cost ' + peso(x.cost) : ''].filter(Boolean).join(' · '), v: x}));
    }, o => { $('#o_item', v).value = o.t; if (o.v.cost && !$('#o_rate', v).value) $('#o_rate', v).value = o.v.cost; if (o.v.supplier && !v.querySelector('[name=supplier]').value) v.querySelector('[name=supplier]').value = o.v.supplier; $('#o_hint', v).textContent = 'In the stock list ✓ — it will go IN to stock when received'; });
  }

  // ───────── online orders (Shopee / Lazada / Facebook / walk-in). Sheet tab ONLINE ORDERS = 1 row per part line, same channel + Order # = one order ─────────
  const ONL_CH = ['Shopee', 'Lazada', 'TikTok', 'Facebook', 'Walk-in', 'Other'], ONL_MARKET = ['Shopee', 'Lazada', 'TikTok'];
  const COURIERS = ['SPX', 'J&T', 'LEX', 'Flash', 'Lalamove', 'Other'];
  const onlCourier = ch => ({Shopee: 'SPX', Lazada: 'LEX'})[ch] || 'J&T';
  const ONL_PILL = {New: 'p-UNPAID', Packed: 'p-PARTIAL', Shipped: 'p-Confirmed', Delivered: 'p-Done', Cancelled: 'p-Cancelled', Returned: 'p-Moved'};
  function onlOrders() {
    const m = new Map();
    (D().online || []).forEach(x => {
      const k = (x.channel || '') + '|' + (x.orderno || '');
      if (!m.has(k)) m.set(k, {k, channel: x.channel || '', orderno: x.orderno || '', status: x.status || 'New', date: x.date, shipby: x.shipby, cust: x.cust || '', phone: x.phone,
        addr: x.addr, courier: x.courier, track: x.track, photos: x.photos, notes: x.notes, by: x.by, lines: []});
      m.get(k).lines.push(x);
    });
    return Array.from(m.values());
  }
  const onlTotal = o => o.lines.reduce((a, x) => a + (+x.qty || 0) * (+x.price || 0), 0);
  const onlOpenSt = o => o.status === 'New' || o.status === 'Packed';
  function onlPart(x) {
    const ps = D().parts || [], hit = ps.find(p => p.item === x.item);
    if (hit) return hit;
    const k = lc(x.pn || x.item), m = ps.filter(p => p.pn && lc(p.pn) === k);
    return m.length === 1 ? m[0] : null;
  }
  function onlDue(o) {
    if (!o.shipby || !onlOpenSt(o)) return '';
    const t = today();
    return o.shipby < t ? `<b style="color:var(--red)">LATE · ship by ${esc(fmtD(o.shipby))}</b>` : o.shipby === t ? '<b style="color:var(--red)">Ship today</b>'
      : o.shipby === addDays(t, 1) ? '<b style="color:var(--amber)">Ship by tomorrow</b>' : esc('Ship by ' + fmtD(o.shipby));
  }
  const onlRow = o => `<button class="item" data-act="onlOpen" data-k="${esc(o.k)}"><span class="pill ${ONL_PILL[o.status] || ''}">${esc(o.channel)}</span>
    <span class="grow"><div class="t clip">${esc(o.cust)}${onlOpenSt(o) ? '' : ' · ' + esc(o.status)}</div>
    <div class="s clip">${esc(o.lines.map(x => x.qty + ' × ' + (x.pn || x.item)).join(', '))}</div>
    <div class="s clip">${onlDue(o) ? `<span>${onlDue(o)}</span> · ` : ''}#${esc(o.orderno)}${!onlDue(o) && o.track ? ' · ' + esc(((o.courier || '') + ' ' + o.track).trim()) : ''}</div></span>
    <span class="r num" style="font-weight:800">${onlTotal(o) ? peso(onlTotal(o), 0) : ''}</span></button>`;
  VIEWS.online = () => {
    const tab = S.onlTab || 'pack', all = onlOrders(), t = today();
    const by = st => all.filter(o => st.includes(o.status));
    const L = {pack: by(['New']), ship: by(['Packed']), sent: by(['Shipped']), done: by(['Delivered', 'Cancelled', 'Returned'])};
    const late = all.filter(o => onlOpenSt(o) && o.shipby && o.shipby <= t);
    const list = L[tab].slice().sort((a, b) => tab === 'pack' || tab === 'ship' ? (a.shipby || '9').localeCompare(b.shipby || '9') || (a.date || '').localeCompare(b.date || '') : (b.date || '').localeCompare(a.date || ''));
    const shown = tab === 'done' && !S.onlAll ? list.slice(0, 30) : list;
    return `
      <div class="row between wrap" style="margin-bottom:12px"><h1 style="margin:0">Online orders</h1><button class="btn primary sm" data-act="onlNew">${ic('plus')} New order</button></div>
      <div class="stats">
        <button class="stat" data-act="onlTab" data-t="pack"><span>To pack</span><b>${L.pack.length}</b></button>
        <button class="stat" data-act="onlTab" data-t="ship"><span>Packed, to ship</span><b>${L.ship.length}</b></button>
        <button class="stat" data-act="onlTab" data-t="pack"><span>Ship today / late</span><b style="${late.length ? 'color:var(--red)' : ''}">${late.length}</b></button>
        <button class="stat" data-act="onlTab" data-t="sent"><span>Shipped, on the way</span><b>${L.sent.length}</b></button>
      </div>
      <div class="seg" style="margin-bottom:12px">${[['pack', 'To pack'], ['ship', 'To ship'], ['sent', 'Shipped'], ['done', 'Done']].map(x => `<button class="${tab === x[0] ? 'on' : ''}" data-act="onlTab" data-t="${x[0]}">${x[1]}</button>`).join('')}</div>
      <div class="card">${shown.length ? `<div class="list">${shown.map(onlRow).join('')}</div>` : `<div class="empty">${({pack: 'Nothing to pack ✓', ship: 'Nothing waiting for the courier', sent: 'Nothing on the way', done: 'Nothing yet'})[tab]}</div>`}
        ${shown.length < list.length ? `<button class="btn ghost sm" data-act="onlAll" style="margin-top:6px">Show all</button>` : ''}</div>
      <div class="card"><div class="card-h"><h2>How to send an online order</h2></div>
        <ol class="small" style="margin:0 0 8px;padding-left:20px;line-height:1.8">
          <li>Open the order. Take the part out and check the part no. label.</li>
          <li>Take 1 photo (part + label), then pack it.</li>
          <li>Tap “Packed”. Stock OUT is saved by itself.</li>
          <li>Print the waybill and stick it on the box.</li>
          <li>When the courier picks it up, tap “Shipped” and write the tracking #.</li>
        </ol>
        <p class="muted small">Shopee / Lazada orders will come in here by themselves after the shops open. Facebook / walk-in order: tap “New order”.</p></div>`;
  };
  function onlSheet(o) {
    const outNow = o.lines.some(x => /^OUT/.test(x.stock || '')), tot = onlTotal(o);
    const lines = o.lines.map(x => {
      const p = onlPart(x), low = p && o.status === 'New' && +p.now < +x.qty;
      return `<div class="item"><span class="grow"><div class="t small">${esc(x.qty + ' × ' + (x.pn || x.item))}</div>${x.pn && x.item !== x.pn ? `<div class="s">${esc(x.item)}</div>` : ''}
        <div class="s">${p ? `<span style="${low ? 'color:var(--red);font-weight:700' : ''}">${esc('In stock now: ' + p.now)}</span>` : '<span style="color:var(--red);font-weight:700">Not in the parts list (stock will not change)</span>'}${x.stock ? ' · ' + esc(x.stock) : ''}</div></span>
        <span class="r num">${x.price ? peso(x.price * x.qty, 0) : ''}</span></div>`;
    }).join('');
    const kv = (k, v) => v ? `<dt>${k}</dt><dd>${v}</dd>` : '';
    return `<dl class="kv">${kv('Order', esc(o.channel + ' #' + o.orderno))}${kv('Status', `<span class="pill ${ONL_PILL[o.status] || ''}">${esc(o.status)}</span>`)}${kv('Order date', esc(fmtD(o.date, {year: 'numeric'})))}
        ${kv('Ship by', onlDue(o) || esc(fmtD(o.shipby, {year: 'numeric'})))}${kv('Customer', esc(o.cust))}${kv('Phone', o.phone ? `<a href="tel:${esc(o.phone)}">${esc(o.phone)}</a>` : '')}${kv('Address', esc(o.addr || ''))}
        ${kv('Tracking #', esc(((o.courier || '') + ' ' + (o.track || '')).trim()))}${kv('Notes', esc(o.notes || ''))}${kv('Photos', o.photos ? `<a href="${esc(o.photos)}" target="_blank" rel="noopener">Open photos</a>` : '')}</dl>
      <div class="list">${lines}</div>
      ${tot ? `<div class="row between" style="margin:6px 2px"><b>Total</b><b class="num">${peso(tot, 2)}</b></div>` : ''}
      <div class="row wrap" style="gap:8px;margin:10px 0"><label class="btn sm" style="cursor:pointer">${ic('camera')} Add photo<input type="file" accept="image/*" multiple hidden data-onlphoto="${esc(o.k)}"></label><span class="muted small" id="photoMsg"></span></div>
      ${o.status === 'New' ? '<p class="hint">Take the part out, check the part no. label, take a photo and pack it. Then tap “Packed”.</p>' : ''}
      ${o.status === 'Packed' ? `<h2 style="margin:6px 0">Courier picked it up?</h2>${field('Courier', choice('o_courier', COURIERS, o.courier || onlCourier(o.channel)))}${field('Tracking #', '<input id="o_track" autocomplete="off">')}` : ''}
      ${outNow && ['Packed', 'Shipped', 'Delivered'].includes(o.status) ? '<label class="row small" style="font-weight:600"><input type="checkbox" id="o_back" checked> If cancelled / returned: put the parts back in stock</label>' : ''}`;
  }
  function onlFoot(o) {
    const b = (to, label, pri) => `<button class="btn${pri ? ' primary' : ''}" data-act="onlStep" data-to="${to}">${label}</button>`;
    return {New: `<button class="btn" data-act="onlEdit">${ic('edit')} Edit</button>${b('Cancelled', 'Cancel order')}${b('Packed', ic('box') + ' Packed', 1)}`,
      Packed: `${b('New', 'Undo packed')}${b('Cancelled', 'Cancel order')}${b('Shipped', ic('send') + ' Shipped', 1)}`,
      Shipped: `${b('Returned', 'Returned')}${b('Delivered', ic('check') + ' Delivered', 1)}`, Delivered: b('Returned', 'Returned')}[o.status] || '<button class="btn" data-act="close">Close</button>';
  }
  function onlLineHtml(i) {
    return `<div class="onl-line" style="border-top:1px solid var(--line);padding-top:8px;margin-top:6px">
      <div class="f pick"><label>Part ${i + 1} *</label><input class="ol_item" autocomplete="off" placeholder="Type part no. or name"><div class="pick-list hidden ol_pick"></div><div class="hint ol_hint"></div></div>
      <div class="f2">${field('Qty', '<input class="ol_qty" inputmode="numeric" value="1">')}${field('Price each ₱', '<input class="ol_price" inputmode="decimal">')}</div></div>`;
  }
  function onlNewForm() {
    return `<form id="fonl">
      ${field('Sold on', choice('channel', ONL_CH, 'Facebook'))}
      <div class="f2">${field('Order #', '<input name="orderno" autocomplete="off" placeholder="Facebook / walk-in: leave empty">', 'Shopee / Lazada: copy it from the order')}${field('Order date', `<input type="date" name="date" value="${today()}">`)}</div>
      <div class="f2">${field('Customer *', '<input name="cust" autocomplete="off">')}${field('Phone', '<input name="phone" inputmode="tel">')}</div>
      ${field('Address', '<textarea name="addr" rows="2"></textarea>')}
      ${field('Ship by', `<input type="date" name="shipby" value="${addDays(today(), 2)}">`, 'Shopee / Lazada: use the “ship by” date of the order (late = penalty)')}
      <h2 style="margin:12px 0 0">Parts</h2>
      <div id="onl_lines">${onlLineHtml(0)}</div>
      <button type="button" class="btn sm" data-act="onlLine" style="margin:8px 0 10px">${ic('plus')} Add another part</button>
      ${field('Notes', '<input name="notes">')}
    </form>`;
  }
  function onlEditForm(o) {
    return `<form id="fonl">
      <div class="f2">${field('Customer *', `<input name="cust" value="${esc(o.cust || '')}">`)}${field('Phone', `<input name="phone" inputmode="tel" value="${esc(o.phone || '')}">`)}</div>
      ${field('Address', `<textarea name="addr" rows="2">${esc(o.addr || '')}</textarea>`)}
      ${field('Ship by', `<input type="date" name="shipby" value="${esc(o.shipby || '')}">`)}
      ${field('Notes', `<input name="notes" value="${esc(o.notes || '')}">`)}
      <p class="hint">To change the parts or qty: cancel this order and add it again.</p></form>`;
  }
  function bindOnlLines(v) {
    $$('.onl-line', v || document).forEach(l => {
      if (l.dataset.b) return;
      l.dataset.b = '1';
      const inp = $('.ol_item', l);
      inp.addEventListener('input', () => { delete inp.dataset.pn; $('.ol_hint', l).textContent = ''; });
      picker(inp, $('.ol_pick', l), q => {
        q = lc(q); if (q.length < 2) return [];
        return (D().parts || []).filter(x => modelHit([x.item, x.pn, x.group].join(' '), q)).slice(0, 30)
          .map(x => ({t: x.item, s: [x.pn, x.group, 'stock ' + x.now, x.price ? peso(x.price, 0) : ''].filter(Boolean).join(' · '), v: x}));
      }, o => {
        inp.value = o.t; inp.dataset.pn = o.v.pn || '';
        if (o.v.price && !$('.ol_price', l).value) $('.ol_price', l).value = o.v.price;
        $('.ol_hint', l).textContent = tr('In stock now: ' + o.v.now);
      });
    });
  }
  async function uploadOnlPhotos(input) {
    const o = onlOrders().find(x => x.k === input.dataset.onlphoto), files = Array.from(input.files || []);
    if (!o || !files.length) return;
    const msg = $('#photoMsg');
    let done = 0, got = false;
    for (const f of files) {
      try {
        if (msg) msg.textContent = tr('Uploading photo') + ` ${done + 1} / ${files.length}…`;
        const b64 = await shrinkPhoto(f), last = done === files.length - 1;
        const r = await call('onlinePhoto', {channel: o.channel, orderno: o.orderno, b64, mime: 'image/jpeg', last, count: files.length, withData: last});
        done++;
        if (last) got = applyData(r.data);
      } catch (e) { toast(e.message, true); break; }
    }
    if (!done) return;
    if (got) render(); else await refresh(true);
    ONL_ACTS.onlOpen({dataset: {k: o.k}});
    toast('📷 ' + done + ' ' + tr('photo(s) saved ✓'));
  }
  const ONL_ACTS = {
    onlTab: el => { S.onlTab = el.dataset.t; S.onlAll = false; render(); },
    onlAll: () => { S.onlAll = true; render(); },
    onlOpen: el => {
      const o = onlOrders().find(x => x.k === el.dataset.k);
      if (!o) return toast('Order not found. Please refresh.', true);
      S.onl = o;
      openSheet(o.channel + ' #' + o.orderno, onlSheet(o), onlFoot(o));
    },
    onlStep: async el => {
      const o = S.onl; if (!o) return;
      const to = el.dataset.to, body = {channel: o.channel, orderno: o.orderno, ver: o.status, to};
      if (to === 'Shipped') {
        body.courier = ($('input[name=o_courier]:checked') || {}).value || '';
        body.track = (($('#o_track') || {}).value || '').trim();
        if (!body.track) return toast('Write the tracking #', true);
      }
      if (to === 'Cancelled' || to === 'Returned') {
        body.back = !!($('#o_back') && $('#o_back').checked);
        if (!confirm(tr(to === 'Cancelled' ? 'Cancel this order?' : 'Mark this order as returned?'))) return;
      }
      if (to === 'New' && !confirm(tr('Undo packed? The parts go back in stock.'))) return;
      el.disabled = true;
      try {
        const r = await save('onlineSet', body, {Packed: 'Packed ✓ Stock OUT saved', Shipped: 'Shipped ✓', Delivered: 'Delivered ✓', Cancelled: 'Order cancelled', Returned: 'Return saved', New: 'Back to “To pack” ✓'}[to]);
        if (r && r.miss && r.miss.length) toast(tr('Not in the parts list, so stock did not change') + ': ' + r.miss.join(', '), true, 9000);
        else if (r && r.low && r.low.length) toast(tr('Check the stock count') + ': ' + r.low.join(', '), true, 9000);
      } catch (e) { el.disabled = false; }
    },
    onlEdit: () => {
      const o = S.onl; if (!o) return;
      openSheet('Edit order', onlEditForm(o), `<button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="onlEditSave">Save</button>`);
    },
    onlEditSave: async el => {
      const o = S.onl; if (!o) return;
      const f = formData('#fonl'), set = {};
      ['cust', 'phone', 'addr', 'shipby', 'notes'].forEach(k => { if (String(f[k] ?? '') !== String(o[k] ?? '')) set[k] = f[k]; });
      if (!Object.keys(set).length) return closeSheet();
      if (set.cust !== undefined && !set.cust) return toast('Write the customer name', true);
      el.disabled = true;
      try { await save('onlineSet', {channel: o.channel, orderno: o.orderno, edit: set}, 'Saved ✓'); } catch (e) { el.disabled = false; }
    },
    onlNew: () => {
      S.onlLines = 1;
      openSheet('New online order', onlNewForm(), `<button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="onlSave">Save order</button>`, bindOnlLines);
    },
    onlLine: () => {
      const box = $('#onl_lines'); if (!box) return;
      box.insertAdjacentHTML('beforeend', onlLineHtml(S.onlLines++));
      bindOnlLines(box);
      const all = $$('.ol_item', box); all[all.length - 1].focus();
    },
    onlSave: async el => {
      const f = formData('#fonl'), ch = f.channel || 'Facebook';
      const items = $$('#onl_lines .onl-line').map(l => ({item: $('.ol_item', l).value.trim(), pn: $('.ol_item', l).dataset.pn || '', qty: num($('.ol_qty', l).value), price: num($('.ol_price', l).value)})).filter(x => x.item);
      if (ONL_MARKET.includes(ch) && !f.orderno) return toast('Write the Order # (copy it from the ' + ch + ' order)', true);
      if (!f.cust) return toast('Write the customer name', true);
      if (!items.length) return toast('Add at least one part', true);
      if (items.some(x => !(+x.qty > 0))) return toast('Qty must be 1 or more', true);
      el.disabled = true;
      S.onlTab = 'pack';
      try {
        const r = await save('onlineAdd', {order: {channel: ch, orderno: f.orderno, date: f.date, shipby: f.shipby, cust: f.cust, phone: f.phone, addr: f.addr, notes: f.notes}, items}, 'Order saved ✓');
        if (r && r.miss && r.miss.length) toast(tr('Saved. Not in the parts list (stock will not change)') + ': ' + r.miss.join(', '), true, 9000);
      } catch (e) { el.disabled = false; }
    }
  };

  function itemForm(kind) {
    const part = kind === 'part', list = stockList(kind);
    const opts = a => Array.from(new Set(a.filter(Boolean)));
    return `<form id="fitem">
      ${field(part ? 'Part name *' : 'Model *', `<input name="item" required placeholder="${part ? 'e.g. HSN12ISB main board [EBR78599014]' : 'e.g. HSN12ISB/HSU12ISB'}">`, 'Must be different from every name in the list.')}
      ${part ? `<div class="f2">${field('Part no.', '<input name="pn" autocapitalize="characters">')}${field('Group', `<input name="group" list="dlgrp">`)}</div>${dl('dlgrp', opts(list.map(x => x.group)))}
        <div class="f2">${field('Customer price ₱', '<input name="price" inputmode="decimal">')}${field('LG cost ₱', '<input name="cost" inputmode="decimal">')}</div>`
      : `<div class="f2">${field('Type', `<input name="type" list="dltype">`)}${field('HP', '<input name="hp" placeholder="e.g. 1.5hp">')}</div>${dl('dltype', opts(list.map(x => x.type)))}
        <div class="f2">${field('SRP ₱', '<input name="srp" inputmode="decimal">')}${field('Cost ₱', '<input name="cost" inputmode="decimal">')}</div>
        <div class="f2">${field('Supplier', `<input name="supplier" list="dlsup2">`)}${field('PO #', '<input name="po">')}</div>${dl('dlsup2', opts(list.map(x => x.supplier).concat((D().suppliers || []).map(v => v.name))))}`}
      ${field('Notes', '<input name="notes">')}
      <p class="hint">It starts with 0 in stock. When it arrives, record IN (or receive its order line).</p></form>`;
  }

  function countDoc(kind) {
    const part = kind === 'part';
    let list = stockList(kind).slice();
    if (S.stockFilter === 'in') list = list.filter(x => x.now > 0);
    const groups = new Map(); list.forEach(x => { const g = (part ? x.group : x.type) || 'Other'; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(x); });
    let n = 0;
    return `<div class="doc">${letterhead()}<h3>STOCK COUNT SHEET — ${part ? 'PARTS' : 'AIRCON UNITS'}</h3>
      <table class="noline" style="margin-bottom:8px"><tr><td><b>Count date:</b> ____________________</td><td><b>Counted by:</b> ____________________</td><td><b>System qty as of:</b> ${esc(fmtMDY(today()))}</td></tr></table>
      <table><thead><tr><th class="c" style="width:30px">#</th><th>${part ? 'Part' : 'Model'}</th><th style="width:${part ? 110 : 70}px">${part ? 'Part no.' : 'HP'}</th><th class="c" style="width:56px">System</th><th class="c" style="width:62px">Counted</th><th class="c" style="width:48px">Diff.</th><th style="width:130px">Remarks</th></tr></thead>
      <tbody>${Array.from(groups).map(([g, xs]) => `<tr><td colspan="7" style="background:#f3f5f8"><b>${esc(g)}</b></td></tr>${xs.map(x => `<tr><td class="c">${++n}</td><td style="font-size:${part ? 10 : 12}px">${esc(x.item)}</td><td>${esc(part ? x.pn : x.hp)}</td><td class="c"><b>${x.now}</b></td><td></td><td></td><td></td></tr>`).join('')}`).join('')}</tbody></table>
      <p class="tiny" style="margin-top:6px">Difference found? Record it on the website: Stock → IN / OUT (note “stock count”), or Parts → Missing / defective → Report.</p>
      <div class="sig"><div>Counted by</div><div>Checked by</div><div>Approved by</div></div></div>`;
  }
  function stockGroupsHtml(groups, kind) {
    if (!groups.size) return '<div class="card"><div class="empty">Nothing found</div></div>';
    return Array.from(groups).map(([g, xs]) => `<div class="card"><div class="card-h"><h2 class="small" style="font-size:14px;color:var(--ink-2)">${esc(g)}</h2><span class="muted small">${xs.length}</span></div><div class="list">
      ${xs.map(x => `<button class="item" data-act="stockItem" data-kind="${kind}" data-r="${x.r}">
        <span class="grow"><div class="t">${esc(x.item)}</div><div class="s clip">${esc(kind === 'part' ? [x.pn, x.price ? peso(x.price) : '', x.cost ? 'LG ' + peso(x.cost) : ''].filter(Boolean).join(' · ') : [x.hp, x.srp ? 'SRP ' + peso(x.srp, 0) : '', x.cost ? 'cost ' + peso(x.cost, 0) : '', (resByItem().get(x.item) || 0) ? 'reserved ' + resByItem().get(x.item) : ''].filter(Boolean).join(' · '))}</div></span>
        <span class="qty ${x.now > 0 ? 'has' : 'zero'}">${x.now}</span></button>`).join('')}</div></div>`).join('');
  }
  VIEWS.stock.after = () => {
    const inp = $('#qstock');
    if (S.stockKind === 'other') { inp && inp.addEventListener('input', () => { S.q.stock = inp.value; $('#otherList').innerHTML = otherListHtml(); }); return; }
    inp && inp.addEventListener('input', () => {
      S.q.stock = inp.value;
      const kind = S.stockKind, q = lc(inp.value);
      let list = stockList(kind).slice();
      if (S.stockFilter === 'in') list = list.filter(x => x.now > 0);
      if (S.stockFilter === 'zero') list = list.filter(x => x.now <= 0);
      if (q) list = list.filter(x => modelHit([x.item, x.type, x.hp, x.pn, x.group, x.notes].join(' '), q));
      const groups = new Map();
      list.forEach(x => { const g = (kind === 'part' ? x.group : x.type) || 'Other'; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(x); });
      $('#stockList').innerHTML = stockGroupsHtml(groups, kind);
    });
  };

  // customers
  VIEWS.customers = () => {
    const q = S.q.cust || '', tab = S.custTab || 'all', due = cleaningDue().length;
    return `
      <div class="row between wrap" style="margin-bottom:12px"><h1 style="margin:0">Customers</h1>
        <div class="btns"><button class="btn sm" data-go="hist">${ic('log')} Service history</button><button class="btn primary sm" data-act="install">${ic('plus')} New installation</button></div></div>
      <div class="seg" style="margin-bottom:12px">${[['all', 'Customer records'], ['due', 'Cleaning due' + (due ? ' (' + due + ')' : '')], ['recent', 'Recent installations']].map(t => `<button class="${tab === t[0] ? 'on' : ''}" data-act="custTab" data-t="${t[0]}">${t[1]}</button>`).join('')}</div>
      ${tab === 'all' ? `<div class="search">${ic('search')}<input id="qcust" placeholder="Search name, company, place, model or serial no." value="${esc(q)}" autocomplete="off"></div>` : ''}
      <div id="custRes">${custResults(tab === 'all' ? q : '', tab)}</div>`;
  };
  const custCell = g => {
    const last = g.rows.reduce((a, r) => (r.inst && r.inst > a ? r.inst : a), '');
    return `<button class="hcell" data-go="cust/${encodeURIComponent(g.name)}"><b class="clip">${esc(g.name)}</b><span class="muted small">${g.rows.length} unit${g.rows.length === 1 ? '' : 's'}${last ? ' · ' + esc(fmtD(last, {year: 'numeric'})) : ''}</span></button>`;
  };
  function custResults(q, tab) {
    q = lc(q).trim();
    const t = today();
    if (tab === 'due') {
      const due = cleaningDue();
      return `<div class="card"><div class="card-h"><h2>Cleaning due (30 days)</h2><span class="muted small">${due.length}</span></div><div class="list">
        ${due.slice(0, 200).map(c => `<button class="item" data-go="cust/${encodeURIComponent(c.c)}"><span class="grow"><div class="t clip">${esc(c.c)}</div><div class="s clip">${esc([c.m, c.l, c.isn ? 'SN ' + c.isn : ''].filter(Boolean).join(' · '))}</div></span>
        <span class="r small" style="${c.nc < t ? 'color:var(--red);font-weight:700' : 'color:var(--ink-2)'}">${esc(fmtD(c.nc))}</span></button>`).join('') || '<div class="empty">Nothing due</div>'}</div></div>`;
    }
    if (tab === 'recent') {
      const recent = (D().customers || []).filter(c => c.inst).sort((a, b) => b.inst.localeCompare(a.inst)).slice(0, 30);
      return `<div class="card"><div class="card-h"><h2>Recent installations</h2></div><div class="list">
        ${recent.map(c => `<button class="item" data-go="cust/${encodeURIComponent(c.c)}"><span class="grow"><div class="t clip">${esc(c.c)}</div><div class="s clip">${esc([c.m, c.l].filter(Boolean).join(' · '))}</div></span><span class="r muted small">${esc(fmtD(c.inst, {year: 'numeric'}))}</span></button>`).join('')}</div></div>`;
    }
    const all = Array.from(custGroups().values());
    if (!q) {
      all.sort((a, b) => a.name.localeCompare(b.name, 'en', {numeric: true, sensitivity: 'base'}));
      return `<div class="card"><div class="card-h"><h2>Customer's list</h2><span class="muted small">${all.length} customers · ${all.reduce((a, g) => a + g.rows.length, 0)} units</span></div><div class="hgrid">${all.map(custCell).join('') || '<div class="empty">No customers yet</div>'}</div></div>`;
    }
    const words = q.split(/\s+/);
    const hits = all.filter(g => {
      const text = lc(g.name + ' ' + Array.from(g.co).join(' ') + ' ' + Array.from(g.locs).join(' ') + ' ' + g.rows.map(r => [r.m, r.isn, r.osn, r.d].join(' ')).join(' '));
      return words.every(w => text.includes(w));
    });
    hits.sort((a, b) => (lc(a.name).startsWith(words[0]) ? 0 : 1) - (lc(b.name).startsWith(words[0]) ? 0 : 1) || b.rows.length - a.rows.length);
    const qs = q.replace(/\s+/g, ''), sers = qs.length >= 4 ? serAll().filter(s => [s.isn, s.osn, s.psn].some(v => v && lc(v).replace(/\s+/g, '').includes(qs))) : [];
    return (sers.length ? `<div class="card"><div class="card-h"><h2>Serial list (${sers.length})</h2></div><div class="list">${sers.slice(0, 20).map(serRow).join('')}</div></div>` : '')
      + `<div class="card"><div class="card-h"><h2>${hits.length} customer${hits.length === 1 ? '' : 's'}</h2></div><div class="hgrid">${hits.slice(0, 120).map(custCell).join('') || '<div class="empty">No customer found</div>'}</div></div>`;
  }
  VIEWS.customers.after = () => {
    const inp = $('#qcust');
    inp && inp.addEventListener('input', () => { S.q.cust = inp.value; $('#custRes').innerHTML = custResults(inp.value, 'all'); });
  };

  VIEWS.cust = name => {
    const g = custGroups().get(name);
    if (!g) return `<button class="btn ghost" data-go="customers">${ic('left')} Customers</button><div class="card mt"><div class="empty">Customer not found</div></div>`;
    const t = today();
    const jobs = (D().schedule || []).filter(j => lc(j.customer) === lc(name)).sort((a, b) => b.date.localeCompare(a.date));
    const recs = (D().receivables || []).filter(r => lc(r.project).includes(lc(name).split(/\s+/)[0]));
    const rows = g.rows.slice().sort((a, b) => a.r - b.r);  // same order as the Excel tab
    return `
      <button class="btn ghost sm" data-go="customers" style="padding-left:0">${ic('left')} Customers</button>
      <h1>${esc(name)}</h1>
      <p class="sub">${esc([Array.from(g.co).join(', '), Array.from(g.locs).slice(0, 3).join(' · ')].filter(Boolean).join(' — '))}</p>
      <div class="btns" style="margin-bottom:14px">
        <button class="btn primary" data-act="newJob" data-cust="${esc(name)}">${ic('cal')} New job</button>
        <button class="btn" data-act="quoteFor" data-cust="${esc(name)}">${ic('doc')} Quotation</button>
        <button class="btn" data-act="bookClean" data-cust="${esc(name)}">${ic('spark')} Book cleaning</button>
        <button class="btn" data-act="install" data-cust="${esc(name)}">${ic('plus')} Add unit</button>
        <button class="btn" data-act="histFor" data-cust="${esc(name)}">${ic('log')} Service history</button>
      </div>
      <div class="card"><div class="card-h"><h2>Units (${rows.length})</h2><span class="muted small">Slide the table left / right to see all columns</span></div>
        <div class="tbl-wrap" style="box-shadow:none"><table class="htbl ctbl"><thead><tr><th>#</th><th>Model</th><th>Description</th><th>Location</th><th>Indoor SN</th><th>Outdoor SN</th><th>Installed</th><th>Last cleaning</th><th>Next cleaning</th><th>Remarks</th><th></th></tr></thead><tbody>
        ${rows.map((c, i) => `<tr><td class="muted">${i + 1}</td><td><b>${esc(c.m || '—')}</b></td><td>${esc(c.d || '')}</td><td>${esc(c.l || '')}</td><td class="mono">${esc(c.isn || '')}</td><td class="mono">${esc(c.osn || '')}</td>
          <td class="nw">${esc(fmtD(c.inst, {year: 'numeric'}) || '—')}</td><td class="nw">${esc(fmtD(c.lc, {year: 'numeric'}) || '—')}</td><td class="nw"><b style="${c.nc && c.nc < t ? 'color:var(--red)' : ''}">${esc(fmtD(c.nc, {year: 'numeric'}) || '—')}</b></td>
          <td>${esc(c.rem || '')}</td><td><button class="btn sm" data-act="cleanRow" data-r="${c.r}">${ic('spark')} Cleaned</button></td></tr>`).join('') || '<tr><td colspan="11"><div class="empty">No units</div></td></tr>'}
        </tbody></table></div></div>
      <div class="card"><div class="card-h"><h2>Jobs</h2><button class="btn ghost sm" data-act="newJob" data-cust="${esc(name)}">+ Add</button></div><div class="list">${jobs.map(j => jobRow(j, true)).join('') || '<div class="empty">No jobs in the schedule</div>'}</div></div>
      ${recs.length ? `<div class="card"><div class="card-h"><h2>Receivables (name match)</h2></div><div class="list">${recs.map(arRow).join('')}</div></div>` : ''}`;
  };


  /** search text: normal match, or LG set name (HS12ISB → HSN12ISB/HSU12ISB): letters of the word in the same order, no spaces/dashes */
  function modelHit(text, q) {
    const t = lc(text);
    if (t.includes(q)) return true;
    const c = t.replace(/[^a-z0-9]/g, ''), w = q.replace(/[^a-z0-9]/g, '');
    if (w.length < 5 || !/\d/.test(w)) return false;
    if (c.includes(w)) return true;
    return t.split(/[\s\/]+/).some(part => { const pc = part.replace(/[^a-z0-9]/g, ''); let i = 0; for (const ch of pc) if (ch === w[i]) i++; return i === w.length && pc.length - w.length <= 2 && pc[0] === w[0]; });
  }
  // ───────── service history = Ladie's AS SUMMARY REPORT (one table per customer). Sheet tab SERVICE HISTORY, loaded only when opened ─────────
  const nk = x => lc(x || '').replace(/^(mr|ms|mrs|sir|maam|ma'am)\.?\s+/, '').replace(/[^a-z0-9]/g, '');
  const HS = S.hist = {idx: null, rows: {}, busy: {}};
  async function histLoad(c, force) {
    const key = c || '';
    if (HS.busy[key] || (!force && (c ? HS.rows[c] : HS.idx))) return;
    HS.busy[key] = true;
    try {
      const r = await call('hist', c ? {c} : {});
      if (c) HS.rows[c] = r.rows || []; else HS.idx = r.list || [];
    } catch (e) { toast(tr('Could not load the history') + ': ' + e.message, true); if (c) HS.rows[c] = HS.rows[c] || null; }
    HS.busy[key] = false;
    if (S.route === 'hist') render();
  }
  /** website jobs (Schedule › Done) of this history customer */
  function histJobMatch(tab, names) {
    const keys = [tab].concat(names || []).map(nk).filter(x => x.length >= 4);
    return j => { const b = nk(j.customer); return b.length >= 4 && keys.some(x => b.startsWith(x) || x.startsWith(b)); };
  }
  function histTabFor(cust) {
    const b = nk(cust), idx = HS.idx || [];
    if (b.length < 3) return '';
    const g = idx.find(x => nk(x.c) === b) || idx.find(x => hGroup(x.c) && (nk(hLabel(x.c)) === b || nk(hGroup(x.c) + hLabel(x.c)) === b))
      || idx.find(x => (x.names || []).some(n => nk(n) === b))
      || idx.find(x => { const a = nk(x.c); return a.length >= 4 && (b.startsWith(a) || (b.length >= 5 && a.startsWith(b))); });
    return g ? g.c : '';
  }
  // company files (Besco, Clarkhills, Philexcel, Sinyang) come as 'GROUP › category › place' — one box per company, like the MAIN tab of each file
  const HSEP = ' › ';
  const hParts = c => String(c || '').split(HSEP);
  const hGroup = c => { const p = hParts(c); return p.length > 1 ? p[0] : ''; };
  const hCat = c => { const p = hParts(c); return p.length > 2 ? p.slice(1, -1).join(HSEP) : ''; };
  const hLabel = c => hParts(c).slice(-1)[0];
  VIEWS.hist = arg => arg && arg[0] === '@' ? histGroup(arg.slice(1)) : arg ? histCust(arg) : histIndex();
  VIEWS.hist.after = arg => {
    const inp = $('#qhist');
    inp && inp.addEventListener('input', () => { S.q.hist = inp.value; $('#histRes').innerHTML = histIdxList(inp.value); });
    const t = $('#htWrap'); if (t && S._hScroll) { t.scrollLeft = 0; S._hScroll = 0; }
  };
  function histIndex() {
    const head = `<div class="row between wrap" style="margin-bottom:6px"><h1 style="margin:0">Service history</h1>
      <button class="btn primary sm" data-act="histAdd">${ic('plus')} New line</button></div>
      <p class="sub">Same as the AS Summary Report: tap a customer → all past services in one table.</p>`;
    if (!HS.idx) { histLoad(''); return head + '<div class="empty" style="padding:40px 0">Loading…</div>'; }
    return head + `<div class="search">${ic('search')}<input id="qhist" placeholder="Search customer, building or person" value="${esc(S.q.hist || '')}" autocomplete="off"></div>
      <div id="histRes">${histIdxList(S.q.hist || '')}</div>`;
  }
  const hSub = g => `${g.n} line${g.n === 1 ? '' : 's'}${g.last ? ' · ' + esc(fmtD(g.last, {year: 'numeric'})) : ''}`;
  const hCell = (g, showPath) => `<button class="hcell" data-go="hist/${encodeURIComponent(g.c)}"><b class="clip">${esc(hLabel(g.c))}</b>${showPath && hGroup(g.c) ? `<span class="muted small clip">${esc(hParts(g.c).slice(0, -1).join(HSEP))}</span>` : ''}<span class="muted small">${hSub(g)}</span></button>`;
  const hSort = (a, b) => a.localeCompare(b, 'en', {numeric: true, sensitivity: 'base'});
  function histIdxList(q) {
    const w = lc(q).trim().split(/\s+/).filter(Boolean), all = HS.idx || [];
    if (w.length) {
      const list = all.filter(g => { const t = lc(g.c + ' ' + (g.names || []).join(' ')); return w.every(x => t.includes(x)); })
        .sort((a, b) => (hGroup(a.c) ? 1 : 0) - (hGroup(b.c) ? 1 : 0) || hSort(a.c, b.c));
      return `<div class="card"><div class="card-h"><h2>${list.length} found</h2></div><div class="hgrid">${list.slice(0, 300).map(g => hCell(g, true)).join('') || '<div class="empty">No customer found</div>'}</div></div>`;
    }
    const groups = new Map(), main = [];
    all.forEach(g => { const k = hGroup(g.c); if (!k) { main.push(g); return; } const x = groups.get(k) || {k, places: 0, n: 0, last: ''}; x.places++; x.n += g.n; if (g.last > x.last) x.last = g.last; groups.set(k, x); });
    main.sort((a, b) => hSort(a.c, b.c));
    const gcell = x => `<button class="hcell hfold" data-go="hist/@${encodeURIComponent(x.k)}"><b class="clip">📁 ${esc(x.k)}</b><span class="muted small">${x.places} place${x.places === 1 ? '' : 's'} · ${x.n} lines${x.last ? ' · ' + esc(fmtD(x.last, {year: 'numeric'})) : ''}</span></button>`;
    return (groups.size ? `<div class="card"><div class="card-h"><h2>Company files</h2><span class="muted small">${groups.size}</span></div><div class="hgrid">${Array.from(groups.values()).map(gcell).join('')}</div></div>` : '')
      + `<div class="card"><div class="card-h"><h2>Customer's list</h2><span class="muted small">${main.length}</span></div><div class="hgrid">${main.map(g => hCell(g)).join('') || '<div class="empty">No customer found</div>'}</div></div>`;
  }
  /** one company file (e.g. BESCO): places grouped like the MAIN tab of that Excel file (Elim 1, Elim 2A, …) */
  function histGroup(G) {
    const back = `<button class="btn ghost sm" data-go="hist" style="padding-left:0">${ic('left')} Service history</button>`;
    if (!HS.idx) { histLoad(''); return back + `<h1>${esc(G)}</h1><div class="empty" style="padding:40px 0">Loading…</div>`; }
    const list = HS.idx.filter(g => hGroup(g.c) === G), cats = new Map();
    list.forEach(g => { const k = hCat(g.c); if (!cats.has(k)) cats.set(k, []); cats.get(k).push(g); });
    const n = list.reduce((a, g) => a + g.n, 0);
    return back + `<div class="row between wrap"><h1 style="margin:0">${esc(G)}</h1><span class="muted small">${list.length} place${list.length === 1 ? '' : 's'} · ${n} lines</span></div>
      <div class="btns" style="margin:10px 0 12px"><button class="btn primary sm" data-act="histAdd" data-cust="${esc(G + HSEP)}">${ic('plus')} New line</button></div>
      ${Array.from(cats.entries()).map(([k, gs]) => `<div class="card"><div class="card-h"><h2>${esc(k || G)}</h2><span class="muted small">${gs.length}</span></div><div class="hgrid">${gs.map(g => hCell(g)).join('')}</div></div>`).join('') || '<div class="card"><div class="empty">Nothing here</div></div>'}`;
  }
  const H_COLS = [['date', 'Date'], ['name', 'Name / ACU location'], ['svc', 'Service / complaint'], ['find', 'Technical findings'], ['model', 'Model'],
    ['work', 'Work done'], ['tech', 'Technicians'], ['qty', 'Qty'], ['amount', 'Amount'], ['total', 'Total'], ['pay', 'Payment status']];
  function histBlocks(c) {
    const rows = HS.rows[c] || [], g = (HS.idx || []).find(x => x.c === c) || {};
    const blocks = [{head: '', lines: []}], byHead = {'': blocks[0]};
    const blk = h => byHead[h] || (byHead[h] = blocks[blocks.push({head: h, lines: []}) - 1]);
    rows.forEach(x => { if (x.head) blk(x.note || ''); else blk(x.grp || '').lines.push(x); });  // a line goes under its building / group
    const dates = new Set(rows.map(x => x.date).filter(Boolean)), m = histJobMatch(c, g.names);
    const web = (D().schedule || []).filter(j => j.status === 'Done' && j.date && m(j) && !dates.has(j.date)).sort((a, b) => a.date.localeCompare(b.date))
      .map(j => ({web: 1, r: j.r, date: j.date, name: j.customer, loc: j.location, svc: j.job, model: j.units, work: j.notes, tech: j.tech, total: j.charge > 0 ? j.charge : '', pay: jPay(j)}));
    if (web.length) blocks.unshift({head: '🆕 Done on the website (Schedule) — not in this list yet', lines: web, web: 1});
    const out = blocks.filter(b => b.lines.length);
    if (S.histOld) return out;
    const last = b => b.lines.reduce((a, x) => (/^\d{4}-/.test(x.date || '') && x.date > a ? x.date : a), '');
    return out.map(b => Object.assign({}, b, {lines: b.lines.slice().reverse()})).sort((a, b) => (b.web || 0) - (a.web || 0) || last(b).localeCompare(last(a)));
  }
  const hMoney = v => v === '' || v === undefined || v === null ? '' : isNaN(+String(v).replace(/,/g, '')) ? esc(v) : peso(+String(v).replace(/,/g, ''));
  function histTable(c, forPrint) {
    const bl = histBlocks(c), n = H_COLS.length;
    const cell = (x, k, prev) => {
      if (k === 'date') return prev && prev.date === x.date && prev.name === x.name ? '' : esc(/^\d{4}-\d{2}-\d{2}$/.test(x.date || '') ? fmtD(x.date, {year: 'numeric'}) : (x.date || ''));
      if (k === 'name') return esc([x.name, x.loc].filter(Boolean).join(' — ')) + (x.addr && !forPrint ? `<div class="muted small">${esc(x.addr)}</div>` : '');
      if (k === 'amount' || k === 'total') return hMoney(x[k]);
      return esc(x[k] || '');
    };
    const body = bl.map(b => (b.head ? `<tr class="hhead${b.web ? ' hweb' : ''}"><td colspan="${n}">${esc(b.head)}</td></tr>` : '') + b.lines.map((x, i) => x.note && !x.work
      ? `<tr><td colspan="${n}" class="muted"><i>${esc(x.note)}</i></td></tr>`
      : `<tr${forPrint ? '' : x.web ? ` class="hrow" data-act="job" data-r="${x.r}"` : ` class="hrow" data-act="histEdit" data-r="${x.r}"`}>${H_COLS.map(k => `<td class="h-${k[0]}">${cell(x, k[0], b.lines[i - 1])}</td>`).join('')}</tr>`).join('')).join('');
    return `<table class="htbl"><thead><tr>${H_COLS.map(k => `<th class="h-${k[0]}">${k[1]}</th>`).join('')}</tr></thead><tbody>${body || `<tr><td colspan="${n}"><div class="empty">No lines yet</div></td></tr>`}</tbody></table>`;
  }
  function histCust(c) {
    const G = hGroup(c), back = `<button class="btn ghost sm" data-go="${G ? 'hist/@' + encodeURIComponent(G) : 'hist'}" style="padding-left:0">${ic('left')} ${esc(G || 'Service history')}</button>`;
    const title = G ? `<div class="muted small" style="margin-bottom:2px">${esc(hParts(c).slice(0, -1).join(HSEP))}</div><h1 style="margin:0">${esc(hLabel(c))}</h1>` : `<h1 style="margin:0">${esc(c)}</h1>`;
    if (!HS.idx) histLoad('');
    if (!HS.rows[c]) { histLoad(c); return back + title + `<div class="empty" style="padding:40px 0">Loading…</div>`; }
    const n = HS.rows[c].filter(x => !x.head).length, cg = custGroups(), cust = cg.get(c) ? c : Array.from(cg.keys()).find(k => histTabFor(k) === c);
    return back + `<div class="row between wrap"><div>${title}</div><span class="muted small">${n} line${n === 1 ? '' : 's'}</span></div>
      <div class="btns" style="margin:10px 0 12px">
        <button class="btn primary" data-act="histAdd" data-cust="${esc(c)}">${ic('plus')} Add line</button>
        <button class="btn" data-act="histOrder">⇅ ${S.histOld ? 'Oldest first' : 'Newest first'}</button>
        <button class="btn" data-act="histPrint" data-cust="${esc(c)}">${ic('print')} Print / PDF</button>
        ${cust ? `<button class="btn" data-go="cust/${encodeURIComponent(cust)}">${ic('users')} Units & jobs</button>` : ''}
      </div>
      <p class="small muted" style="margin:0 0 8px">Tap a line to edit it. Slide the table left / right to see all columns.</p>
      <div class="tbl-wrap" id="htWrap">${histTable(c)}</div>`;
  }
  function histForm(x, c) {
    x = x || {};
    const cu = x.cust || c || '', isoD = !x.date || /^\d{4}-\d{2}-\d{2}$/.test(x.date);
    const heads = (HS.rows[cu] || []).filter(r => r.head).map(r => r.note);
    const inp = (k, ph, v) => `<input name="${k}" value="${esc(v === undefined ? (x[k] === undefined || x[k] === null ? '' : x[k]) : v)}"${ph ? ` placeholder="${esc(ph)}"` : ''}>`;
    return `<form id="fhist">
      ${field('Customer', `<input name="cust" list="hcustl" value="${esc(cu)}" required><datalist id="hcustl">${(HS.idx || []).map(g => `<option value="${esc(g.c)}">`).join('')}</datalist>`, 'Same name as the tab in the AS Summary Report. A new name = a new customer.')}
      ${field('Date', isoD ? `<input type="date" name="date" value="${esc(x.date || (x.r ? '' : today()))}">` : inp('date'))}
      ${heads.length || x.grp ? field('Building / group', `<input name="grp" list="hgrpl" value="${esc(x.grp || '')}"><datalist id="hgrpl">${heads.map(h => `<option value="${esc(h)}">`).join('')}</datalist>`) : ''}
      <div class="f2">${field('Name / branch', inp('name'))}${field('ACU location / room', inp('loc'))}</div>
      ${field('Service request / complaint', inp('svc', 'e.g. Not cooling, Cleaning, Water leaking'))}
      ${field('Technical findings', inp('find', 'e.g. Dirty filter, Lack of freon'))}
      ${field('Model', inp('model', 'e.g. Split Type, ATUQ36GNLE6'))}
      ${field('Action taken / work done', `<textarea name="work" style="min-height:70px">${esc(x.work || '')}</textarea>`)}
      ${field('Assigned technicians', inp('tech'))}
      <div class="f3">${field('Qty', inp('qty'))}${field('Amount', inp('amount'))}${field('Total', inp('total'))}</div>
      ${field('Payment status', inp('pay', 'e.g. PAID 11.24.26, FREE CHARGE, UNPAID'))}
      ${field('Address', inp('addr'))}
      ${x.src ? `<p class="small muted">From: ${esc(x.src)}${x.by ? ' · ' + esc(x.by) : ''}</p>` : ''}
    </form>`;
  }
  const HIST_ACTS = {
    histAdd: el => {
      const c = el.dataset.cust || '';
      if (!HS.idx) histLoad('');
      openSheet(c ? 'Add line — ' + c : 'New service history line', histForm(null, c), `<button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="histSave">Save</button>`);
    },
    histEdit: el => {
      const c = decodeURIComponent(location.hash.split('/').slice(1).join('/'));
      const x = (HS.rows[c] || []).find(r => r.r === +el.dataset.r);
      if (!x) return;
      S._hEdit = x;
      openSheet('Edit line', histForm(x, c), `<button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="histSave" data-r="${x.r}">Save</button>`);
    },
    histSave: async el => {
      const f = formData('#fhist'), x = el.dataset.r ? S._hEdit : null;
      if (!f.cust) return toast(tr('Write the customer'), true);
      if (!x && !f.work && !f.svc) return toast(tr('Write the service or the work done'), true);
      el.disabled = true; toast('Saving…', false, 60000);
      const set = Object.assign({}, f);
      if (!x) { set.src = 'Website'; set.by = S.me ? S.me.name : ''; }
      try {
        await call('recSave', {k: 'hist', r: x ? x.r : undefined, id: x ? x.id : undefined, set});
        closeSheet(); toast('Saved ✓');
        delete HS.rows[f.cust]; if (x && x.cust !== f.cust) delete HS.rows[x.cust];
        await histLoad('', true);
        if (location.hash !== '#hist/' + encodeURIComponent(f.cust)) go('hist/' + encodeURIComponent(f.cust)); else histLoad(f.cust, true);
      } catch (e) { toast(e.message, true); el.disabled = false; }
    },
    histOrder: () => { S.histOld = !S.histOld; render(); },
    histPrint: el => {
      const c = el.dataset.cust;
      printHtml(`<div class="doc hprint"><h2 style="margin:0 0 4px">BRIZAIR CORP — Service history</h2><div style="margin-bottom:8px"><b>${esc(c)}</b> · printed ${esc(fmtD(today(), {year: 'numeric'}))}</div>${histTable(c, true)}</div>`, true);
    },
    histFor: async el => {
      const name = el.dataset.cust;
      if (!HS.idx) { toast('Loading…', false, 20000); await histLoad(''); }
      const t = histTabFor(name);
      if (t) go('hist/' + encodeURIComponent(t)); else { S.q.hist = name.split(/\s+/)[0]; go('hist'); toast(tr('No exact match — check the list or add a new line')); }
    }
  };

  // ───────── unit serial numbers (sheet tab UNIT SERIALS, from Ladie's AIRCON UNIT INVENTORY W. SERIAL + Sales Report) ─────────
  const SER_ST = ['In stock', 'Installed', 'Other'];
  const serAll = () => D().serials || [];
  const serIn = item => serAll().filter(s => s.status === 'In stock' && s.unit === item);
  const serSN = s => [s.isn && 'In ' + s.isn, s.osn && 'Out ' + s.osn, s.psn && 'Panel ' + s.psn].filter(Boolean).join(' · ');
  const serPill = s => `<span class="pill ${s.status === 'In stock' ? 'p-Done' : s.status === 'Installed' ? 'p-Confirmed' : 'p-Moved'}">${esc(s.status || '?')}</span>`;
  function serRow(s) {
    return `<button class="item" data-act="serial" data-r="${s.r}"><span class="grow"><div class="t small clip">${esc(serSN(s) || '(no serial)')}</div>
      <div class="s clip">${esc([s.model, s.cust, s.idate ? 'installed ' + fmtD(s.idate, {year: 'numeric'}) : s.din ? 'in ' + fmtD(s.din, {year: 'numeric'}) : '', s.po ? 'PO ' + s.po : ''].filter(Boolean).join(' · '))}</div></span>${serPill(s)}</button>`;
  }
  /** stock › model: serial numbers of the machines in stock (+ warning when the count is not the same as the stock qty) */
  function serialBox(x) {
    const list = serIn(x.item), n = list.length, has = serAll().length > 0;
    if (!has) return '';
    const warn = n !== (+x.now || 0) ? `<p class="small" style="margin:0 0 6px;color:var(--red)">Serial list has ${n}, stock count says ${x.now}. Please check (maybe an IN / OUT or a serial is missing).</p>` : '';
    return `<div class="row between" style="margin-bottom:4px"><h2 style="margin:0">Serial numbers in stock (${n})</h2><button class="btn ghost sm" data-act="serialEdit" data-unit="${esc(x.item)}">${ic('plus')} Add</button></div>${warn}
      <div class="list" style="margin-bottom:12px">${list.map(serRow).join('') || '<div class="empty">No serial numbers saved</div>'}</div>`;
  }
  const splitModel = m => { const p = String(m || '').split(/\/+/); return [p[0] || '', p.slice(1).join('/')]; };
  const SR_COLS = ['Date delivered / installed', 'Company / customer name', 'Indoor model', 'Serial #', 'Outdoor model', 'Serial #', 'Front panel model', 'Serial #', 'LG Manila price', 'Customer price', 'Remarks', 'PO'];
  function salesRows(ym) { return serAll().filter(s => s.status === 'Installed' && String(s.idate || '').slice(0, 7) === ym).sort((a, b) => (a.idate || '').localeCompare(b.idate || '') || a.r - b.r); }
  function salesTable(ym, forPrint) {
    const rows = salesRows(ym), sum = k => rows.reduce((a, s) => a + (+s[k] || 0), 0);
    const body = rows.map((s, i) => {
      const [im, om] = splitModel(s.model), p = rows[i - 1], same = p && p.idate === s.idate && p.cust === s.cust;
      const td = [same ? '' : fmtD(s.idate, {year: 'numeric'}), same ? '' : s.cust, im, s.isn, om || (s.osn ? im : ''), s.osn, s.pmodel || (s.psn ? '' : 'N/A'), s.psn, s.cost ? peso(s.cost) : '', s.price ? peso(s.price) : '', s.notes, s.po];
      return `<tr${forPrint ? '' : ` class="hrow" data-act="serial" data-r="${s.r}"`}>${td.map((v, k) => `<td class="${k >= 8 && k <= 9 ? 'sr-num' : k === 0 ? 'h-date' : ''}">${esc(v || '')}</td>`).join('')}</tr>`;
    }).join('');
    const tot = rows.length ? `<tr class="hhead"><td colspan="8">Total — ${rows.length} unit${rows.length === 1 ? '' : 's'}</td><td class="sr-num">${peso(sum('cost'))}</td><td class="sr-num">${peso(sum('price'))}</td><td colspan="2"></td></tr>` : '';
    return `<table class="htbl"><thead><tr>${SR_COLS.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${body || `<tr><td colspan="12"><div class="empty">No installed units saved for this month</div></td></tr>`}${tot}</tbody></table>`;
  }
  const ymName = ym => new Date(ym + '-15T00:00:00').toLocaleDateString('en-US', {month: 'long', year: 'numeric'}).toUpperCase();
  VIEWS.serials = () => {
    const tab = S.serTab || 'sales', ym = S.serYM || today().slice(0, 7);
    const head = `<button class="btn ghost sm" data-go="stock" style="padding-left:0">${ic('left')} Stock</button>
      <div class="row between wrap" style="margin-bottom:12px"><h1 style="margin:0">Serial numbers & sales report</h1>
      <div class="seg"><button class="${tab === 'sales' ? 'on' : ''}" data-act="serTab" data-t="sales">Unit sales report</button><button class="${tab === 'all' ? 'on' : ''}" data-act="serTab" data-t="all">All serials</button></div></div>`;
    if (tab === 'sales') return head + `<div class="row wrap" style="gap:8px;margin-bottom:10px"><input type="month" id="serYM" value="${esc(ym)}" style="max-width:180px">
        <button class="btn" data-act="serPrint">${ic('print')} Print / PDF</button><button class="btn primary" data-act="serialEdit" data-st="Installed">${ic('plus')} Add sold unit</button></div>
      <p class="small muted" style="margin:0 0 8px">Same as the Excel "Sales Report": units delivered and installed in ${esc(ymName(ym))}. Tap a line to see or fix it. In stock, tap a model → a serial → “Installed / sold” and it shows here.</p>
      <div class="tbl-wrap">${salesTable(ym)}</div>`;
    const c = {}; serAll().forEach(s => { c[s.status] = (c[s.status] || 0) + 1; });
    return head + `<div class="search">${ic('search')}<input id="qser" placeholder="Search serial no., model, customer, PO…" value="${esc(S.q.ser || '')}" autocomplete="off"></div>
      <div class="chips" style="margin-bottom:12px">${[['', 'All ' + serAll().length]].concat(SER_ST.map(x => [x, x + ' ' + (c[x] || 0)])).map(x => `<button class="chip ${(S.serSt || '') === x[0] ? 'on' : ''}" data-act="serSt" data-s="${x[0]}">${x[1]}</button>`).join('')}
        <button class="chip" data-act="serialEdit">${ic('plus')} Add</button></div>
      <div id="serList">${serListHtml()}</div>`;
  };
  function serListHtml() {
    const q = lc(S.q.ser || '').replace(/\s+/g, ''), st = S.serSt || '';
    const list = serAll().filter(s => (!st || s.status === st) && (!q || lc([s.isn, s.osn, s.psn, s.model, s.unit, s.cust, s.po, s.notes].join('|')).replace(/\s+/g, '').includes(q)));
    return `<div class="card"><div class="list">${list.slice(0, 200).map(serRow).join('') || '<div class="empty">Nothing found</div>'}</div></div>`;
  }
  VIEWS.serials.after = () => {
    const m = $('#serYM'); m && m.addEventListener('change', () => { S.serYM = m.value || today().slice(0, 7); render(); });
    const q = $('#qser'); q && q.addEventListener('input', () => { S.q.ser = q.value; $('#serList').innerHTML = serListHtml(); });
  };
  function serialForm(s, unit, st) {
    s = s || {};
    const v = k => esc(s[k] === undefined || s[k] === null ? '' : s[k]), units = stockList('unit');
    const status = s.status || st || 'In stock', u = s.unit !== undefined ? s.unit : unit || '';
    const iso = k => !s[k] || /^\d{4}-\d{2}-\d{2}$/.test(s[k]);
    return `<form id="fser">
      <div class="f2">${field('Status', `<select name="status">${SER_ST.map(x => `<option${x === status ? ' selected' : ''}>${x}</option>`).join('')}</select>`)}
        ${field('Stock item', `<select name="unit"><option value="">— not in the stock list —</option>${units.map(x => `<option${x.item === u ? ' selected' : ''} value="${esc(x.item)}">${esc(x.item)}</option>`).join('')}</select>`)}</div>
      ${field('Model', `<input name="model" value="${esc(s.model || (u ? u.replace(/\s.*$/, '') : ''))}" autocapitalize="characters" placeholder="e.g. HSN12ISB/HSU12ISB">`)}
      <div class="f2">${field('Indoor SN', `<input name="isn" value="${v('isn')}" autocapitalize="characters">`)}${field('Outdoor SN', `<input name="osn" value="${v('osn')}" autocapitalize="characters">`)}</div>
      <div class="f2">${field('Front panel model', `<input name="pmodel" value="${v('pmodel')}" autocapitalize="characters">`)}${field('Front panel SN', `<input name="psn" value="${v('psn')}" autocapitalize="characters">`)}</div>
      <div class="f3">${field('PO #', `<input name="po" value="${v('po')}">`)}${field('Date in', `<input ${iso('din') ? 'type="date"' : ''} name="din" value="${v('din')}">`)}${field('LG cost', `<input name="cost" inputmode="decimal" value="${v('cost')}">`)}</div>
      <div class="f3">${field('Customer', `<input name="cust" value="${v('cust')}">`)}${field('Installed', `<input ${iso('idate') ? 'type="date"' : ''} name="idate" value="${v('idate')}">`)}${field('Customer price', `<input name="price" inputmode="decimal" value="${v('price')}">`)}</div>
      ${field('Remarks', `<input name="notes" value="${v('notes')}">`)}
      ${s.src ? `<p class="small muted">From: ${esc(s.src)}${s.upd ? ' · updated ' + esc(s.upd) : ''}</p>` : ''}
      <p class="small muted">Saving here does not change the stock qty. To take it out of stock use “Installed / sold”.</p></form>`;
  }
  const SER_ACTS = {
    serTab: el => { S.serTab = el.dataset.t; render(); },
    serSt: el => { S.serSt = el.dataset.s; render(); },
    serPrint: () => { const ym = S.serYM || today().slice(0, 7); printHtml(`<div class="doc hprint"><h2 style="margin:0 0 4px">BRIZAIR CORP — Aircondition units delivered and installed</h2><div style="margin-bottom:8px">As of <b>${esc(ymName(ym))}</b> · printed ${esc(fmtD(today(), {year: 'numeric'}))}</div>${salesTable(ym, true)}</div>`, true); },
    serial: el => {
      const s = findRec('serials', el.dataset.r); if (!s) return;
      const kv = [['Status', s.status], ['Stock item', s.unit], ['Model', s.model], ['Description', s.desc], ['Indoor SN', s.isn], ['Outdoor SN', s.osn], ['Front panel', [s.pmodel, s.psn].filter(Boolean).join(' · ')],
        ['PO #', s.po], ['Date in', s.din && fmtD(s.din, {year: 'numeric'})], ['LG cost', s.cost ? peso(s.cost) : ''], ['Customer', s.cust], ['Installed', s.idate && fmtD(s.idate, {year: 'numeric'})],
        ['Customer price', s.price ? peso(s.price) : ''], ['Remarks', s.notes]].filter(x => x[1]);
      openSheet(s.model || 'Unit', `<dl class="kv">${kv.map(x => `<dt>${x[0]}</dt><dd>${esc(x[1])}</dd>`).join('')}</dl>`,
        `<button class="btn" data-act="serialEdit" data-r="${s.r}">Edit</button>${s.status === 'In stock' ? `<button class="btn primary" data-act="serialSold" data-r="${s.r}">${ic('outbox')} Installed / sold</button>` : ''}`);
    },
    serialEdit: el => {
      const s = el.dataset.r ? findRec('serials', el.dataset.r) : null;
      S.serX = s;
      openSheet(s ? 'Edit serial' : 'Add serial', serialForm(s, el.dataset.unit, el.dataset.st), `<button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="serialSave">Save</button>`);
    },
    serialSave: async el => {
      const f = formData('#fser'), s = S.serX;
      if (!f.model && !f.unit) return toast(tr('Write the model'), true);
      if (!f.model) f.model = f.unit.replace(/\s.*$/, '');
      if (!f.isn && !f.osn && !f.psn) return toast(tr('Write at least one serial number'), true);
      const dup = serAll().find(x => x !== s && [x.isn, x.osn, x.psn].some(v => v && [f.isn, f.osn, f.psn].includes(v)));
      if (dup && !confirm(tr('This serial is already in the list') + ' (' + (dup.model || '') + ' · ' + (dup.status || '') + '). ' + tr('Save anyway?'))) return;
      ['cost', 'price'].forEach(k => { f[k] = String(f[k] || '').replace(/,/g, ''); });
      if (!s) f.src = 'Website · ' + (S.me ? S.me.name : '');
      el.disabled = true;
      try { await save('recSave', {k: 'serials', r: s ? s.r : undefined, id: s ? s.id : undefined, set: f}, 'Saved ✓'); } catch (e) { el.disabled = false; }
    },
    serialSold: el => {
      const s = findRec('serials', el.dataset.r); if (!s) return;
      S.serX = s;
      const u = s.unit ? stockList('unit').find(x => x.item === s.unit) : null;
      const names = Array.from(custGroups().keys()).slice(0, 2000);
      openSheet('Installed / sold — ' + (s.model || ''), `<p class="small" style="margin-top:0">${esc(serSN(s))}</p><form id="fsold">
        ${field('Customer / company', `<input name="cust" list="soldCl" required placeholder="e.g. Mr. Denny / Sweetville 301"><datalist id="soldCl">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist>`)}
        <div class="f2">${field('Date installed', `<input type="date" name="date" value="${today()}">`)}${field('Customer price', `<input name="price" inputmode="decimal" placeholder="${u && u.srp ? 'SRP ' + u.srp : ''}">`)}</div>
        ${field('Remarks', '<input name="notes" placeholder="e.g. Delivered, installed and start up">')}
        ${u ? `<label class="row" style="gap:8px;margin-top:6px"><input type="checkbox" name="out" checked style="width:20px;height:20px"> <span>Also take 1 out of stock (OUT) — ${esc(u.item)}, now ${u.now}</span></label>
          <p class="small muted">Untick if you already pressed OUT for this unit.</p>` : '<p class="small muted">Not linked to a stock item, so the stock qty does not change.</p>'}</form>`,
        `<button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="serialSoldSave">Save</button>`);
    },
    serialSoldSave: async el => {
      const f = formData('#fsold'), s = S.serX; if (!s) return;
      if (!f.cust) return toast(tr('Write the customer'), true);
      el.disabled = true;
      try { await save('serialSold', {r: s.r, id: s.id, cust: f.cust, date: f.date || today(), price: String(f.price || '').replace(/,/g, ''), notes: f.notes, out: !!f.out}, f.out ? 'Saved ✓ 1 OUT from stock' : 'Saved ✓'); } catch (e) { el.disabled = false; }
    }
  };

  // money
  function arRow(r) {
    return `<button class="item" data-act="ar" data-r="${r.r}"><span class="grow"><div class="t clip">${esc(r.project)}</div>
      <div class="s clip">${esc([r.remarks, r.ref].filter(Boolean).join(' · '))}</div></span>
      <span class="r"><div class="num" style="font-weight:800">${peso(r.bal)}</div><span class="pill p-${esc(r.status)}">${esc(r.status || '')}</span></span></button>`;
  }
  // Jheena's money: payables (PAYABLES tab), cash & bank (CASH tab), AR report like her Excel
  const isSalary = x => /salary/i.test(x.name || '');
  const payOpen = () => (D().payables || []).filter(x => (x.status || 'Open') !== 'Paid');
  const cashLast = () => (D().cash || []).filter(c => c.date).slice().sort((a, b) => a.date.localeCompare(b.date)).pop() || null;
  // daily cash book: sort key yyyymmdd from "2026-11-27" or "11/27/2026"
  const dkey = s => { s = String(s || ''); let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return m[1] + m[2] + m[3]; m = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m ? m[3] + m[1].padStart(2, '0') + m[2].padStart(2, '0') : ''; };
  const dbRows = () => (D().dailybook || []).filter(x => x.item && !/^(Calculated|Difference)/.test(String(x.item))).slice().sort((a, b) => dkey(b.date).localeCompare(dkey(a.date)));
  const dbRow = x => `<div class="item"><span class="grow"><div class="t small">${esc(x.item)}</div><div class="s">${esc([x.date, x.type, x.party, x.ref, x.method, x.status].filter(Boolean).join(' · '))}</div></span><span class="r num">${esc([x.cin ? '+' + money(x.cin) : '', x.cout ? '-' + money(x.cout) : '', x.chk ? 'chk ' + money(x.chk) : ''].filter(Boolean).join(' '))}</span></div>`;
  const cashSum = c => c ? (+c.hand || 0) + (+c.bri || 0) + (+c.good || 0) : 0;
  function payRow(x) {
    return `<div class="item"><span class="grow"><div class="t clip">${esc(x.name)}</div><div class="s clip">${esc([x.due ? 'Due ' + x.due : '', x.status === 'Paid' && x.paid ? 'Paid ' + fmtD(x.paid, {year: 'numeric'}) : '', x.notes].filter(Boolean).join(' · '))}</div></span>
      <span class="r"><div class="num" style="font-weight:800">${peso(x.amount)}</div>${x.status === 'Paid' ? '<span class="pill p-PAID">PAID</span>' : `<button class="btn sm" data-act="apPaid" data-r="${x.r}">Paid</button>`}</span></div>`;
  }
  // Service SOA: service & cleaning jobs with a charge (SCHEDULE columns Charge / Paid / Paid date / Pay ref / Payment)
  function svcGroups(list) {
    const m = new Map();
    list.forEach(j => { const k = j.customer || '(no name)'; if (!m.has(k)) m.set(k, []); m.get(k).push(j); });
    return Array.from(m.entries()).map(([name, js]) => ({name, js: js.sort((a, b) => (a.date || '').localeCompare(b.date || '')), bal: js.reduce((s, j) => s + jBal(j), 0)}));
  }
  function svcRow(j) {
    const st = jPay(j);
    return `<button class="item" data-act="job" data-r="${j.r}"><span class="grow"><div class="t clip">${esc(j.date ? fmtD(j.date, {year: 'numeric'}) : 'No date')} · ${esc(j.job || 'Job')}</div>
      <div class="s clip">${esc([j.location, j.units, j.payRef].filter(Boolean).join(' · '))}</div></span>
      <span class="r">${j.charge > 0 ? `<div class="num" style="font-weight:800">${peso(jBal(j) > 0 ? jBal(j) : j.charge)}</div>` : ''}${st ? `<span class="pill p-${esc(st.replace(/\s/g, ''))}">${esc(st)}</span>` : '<span class="pill p-Moved">Set charge</span>'}</span></button>`;
  }
  VIEWS.soa = () => {
    const tab = S.soaTab || 'unpaid', all = D().schedule || [];
    const unpaid = svcUnpaid(), nb = svcNotBilled();
    const paid = all.filter(j => j.charge > 0 && jBal(j) <= 0).sort((a, b) => (b.paidDate || '').localeCompare(a.paidDate || '')).slice(0, 60);
    const tot = unpaid.reduce((s, j) => s + jBal(j), 0), groups = svcGroups(unpaid).sort((a, b) => b.bal - a.bal);
    const T = [['unpaid', 'Unpaid' + (unpaid.length ? ' (' + unpaid.length + ')' : '')], ['nb', 'Not billed' + (nb.length ? ' (' + nb.length + ')' : '')], ['paid', 'Paid']];
    return `
      <div class="row between wrap" style="margin-bottom:12px"><h1 style="margin:0">Service SOA</h1>
        <div class="row wrap"><button class="btn sm" data-act="soaList">${ic('print')} Collection list</button><button class="btn sm" data-go="money">${ic('peso')} Money</button></div></div>
      <div class="stats" style="grid-template-columns:1fr 1fr 1fr">
        <button class="stat" data-act="soaTab" data-t="unpaid"><span>Total to collect</span><b style="font-size:18px">${peso(tot, 0)}</b></button>
        <button class="stat" data-act="soaTab" data-t="unpaid"><span>Customers</span><b>${groups.length}</b></button>
        <button class="stat" data-act="soaTab" data-t="nb"><span>Not billed yet</span><b>${nb.length}</b></button>
      </div>
      <div class="seg" style="margin-bottom:12px">${T.map(t => `<button class="${tab === t[0] ? 'on' : ''}" data-act="soaTab" data-t="${t[0]}">${t[1]}</button>`).join('')}</div>
      ${tab === 'unpaid' ? (groups.map(g => `<div class="card"><div class="card-h"><h2 class="clip">${esc(g.name)}</h2><span class="row"><b class="num">${peso(g.bal)}</b>
          <button class="btn sm" data-act="soaCust" data-cust="${esc(g.name)}">${ic('print')} SOA</button></span></div>
          <div class="list">${g.js.map(svcRow).join('')}</div></div>`).join('') || '<div class="card"><div class="empty">Nothing to collect 🎉</div></div>') : ''}
      ${tab === 'nb' ? `<div class="card"><div class="card-h"><h2>Done, but no charge yet</h2></div><div class="list">${nb.slice().sort((a, b) => (b.date || '').localeCompare(a.date || '')).map(svcRow).join('') || '<div class="empty">All service / cleaning jobs are billed ✓</div>'}</div></div>` : ''}
      ${tab === 'paid' ? `<div class="card"><div class="list">${paid.map(svcRow).join('') || '<div class="empty">—</div>'}</div></div>` : ''}
      <p class="muted small mt">How to use: open a service / cleaning job → “Set charge” (or “No charge” for warranty). When the customer pays → “Payment received”. “SOA” prints the statement for one customer, “Collection list” prints all unpaid.</p>`;
  };
  /** STATEMENT OF ACCOUNT for service / cleaning jobs — Ladie's “Statement of Account” Excel form */
  function svcSoaDoc(name) {
    const js = (D().schedule || []).filter(j => lc(j.customer) === lc(name) && j.charge > 0 && jBal(j) > 0 && j.status !== 'Cancelled').sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    const charged = js.reduce((s, j) => s + (+j.charge || 0), 0), tot = js.reduce((s, j) => s + jBal(j), 0), paid = charged - tot;
    const work = j => ((String(j.notes || '').match(/Work Done:\s*([^/]+)/i) || [])[1] || '').trim();
    const g = custGroups().get(name), addr = g ? Array.from(g.locs || [])[0] || '' : '';
    // qty from the units text ("3 units" → 3); unit price only when the charge divides evenly
    const qp = j => { const n = +((String(j.units || '').match(/^\s*(\d+)\b/) || [])[1] || 1) || 1, up = j.charge / n; return Math.abs(Math.round(up * 100) - up * 100) < 1e-6 ? [n, up] : [1, j.charge]; };
    const sums = paid > 0.005 ? [['Total charges', money(charged), 'sub'], ['Less: payment received', '(' + money(paid) + ')', 'sub'], ['GRAND TOTAL (balance due)', money(tot)]] : [['GRAND TOTAL', money(tot)]];
    return `<div class="doc qf">${bzHead()}<div class="qf-title">STATEMENT OF ACCOUNT</div>
      ${qfTo(today(), esc(name), addr)}
      <table class="qf-items qf-soa"><thead><tr><th>Date Serviced</th><th>ACU Location</th><th>Model/Type of Aircon</th><th>Particulars</th><th>Qty</th><th>Unit Price</th><th>Total Price</th></tr></thead>
      <tbody>${js.map(j => { const [n, up] = qp(j); return `<tr><td class="c">${esc(fmtMDY(j.date))}</td><td class="c">${esc(j.location || '')}</td><td class="c">${esc(j.units || '')}</td>
        <td>${esc([j.job, work(j)].filter(Boolean).join(' — '))}</td><td class="c">${n}</td><td class="r">${money(up)}</td><td class="r">${money(j.charge)}</td></tr>`; }).join('')}
        ${gtRows(6, 0, sums)}</tbody></table>
      ${bzPayFoot(true)}</div>`;
  }
  /** bottom of both SOA forms: payment details (+ warranty / VAT remarks for services), contact line, 3 signatures */
  const bzPayFoot = svc => `<p class="qf-p mt8"><b>Payment Details:</b></p>
      <table class="noline qf-kv"><tr><td>Mode of Payment:</td><td><b>Cash/Check</b></td></tr><tr><td>Check Payable to:</td><td><b>Brizair Corp.</b></td></tr></table>
      ${svc ? `<div class="qf-sec"><b>Warranty Terms:</b><ul><li>Five (5)-day warranty from service completion applies to labor and replaced parts, covering defects related to the repair work performed.</li>
        <li>Warranty coverage on parts is subject to the cause of the defect.</li><li>Damages arising from natural disasters, electrical faults, corrosion, insect damage or other excluded causes are not covered under this warranty.</li></ul></div>
      <div class="qf-sec"><b>Remarks:</b><ul><li>All charges are exclusive of VAT</li></ul></div>` : ''}
      <p class="qf-p mt8"><b>For further inquiries, please feel free to contact our office</b></p>
      ${bzSign(SIGN_SVC)}`;
  function svcListDoc() {
    const js = svcUnpaid().sort((a, b) => lc(a.customer).localeCompare(lc(b.customer)) || (a.date || '').localeCompare(b.date || ''));
    const tot = js.reduce((s, j) => s + jBal(j), 0);
    return `<div class="doc wide">${letterhead()}<h3>ACU SERVICES & CLEANING — FOR COLLECTION — As of ${esc(fmtMDY(today()))}</h3>
      <table><thead><tr><th>Service date</th><th>Customer</th><th>Service</th><th>Location</th><th class="r">Amount</th><th>Payment date</th><th class="r">Amount paid</th><th class="r">Balance</th><th>Remarks</th></tr></thead>
      <tbody>${js.map(j => `<tr><td>${esc(fmtMDY(j.date))}</td><td>${esc(j.customer)}</td><td>${esc(j.job)}</td><td>${esc(j.location)}</td><td class="r">${money(j.charge)}</td>
        <td>${esc(fmtMDY(j.paidDate))}</td><td class="r">${j.paid ? money(j.paid) : ''}</td><td class="r"><b>${money(jBal(j))}</b></td><td>${esc(j.payRef)}</td></tr>`).join('')}
        <tr><td colspan="7" class="r"><b>TOTAL</b></td><td class="r"><b>${money(tot)}</b></td><td></td></tr></tbody></table></div>`;
  }
  VIEWS.money = () => {
    const recs = (D().receivables || []).slice().sort((a, b) => b.bal - a.bal);
    const open = recs.filter(r => r.bal > 0), paid = recs.filter(r => r.bal <= 0);
    const total = D().arTotal != null ? D().arTotal : open.reduce((s, r) => s + r.bal, 0);
    const pays = (D().payments || []).slice().sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 30);
    const ap = payOpen(), apTot = ap.reduce((s, x) => s + (+x.amount || 0), 0), cl = cashLast();
    const tab = S.money;
    const T = [['ar', 'Unpaid'], ['pay', 'Payments'], ['ap', 'Payables'], ['cash', 'Cash'], ['paid', 'Paid']];
    return `
      <div class="row between wrap" style="margin-bottom:12px"><h1 style="margin:0">Money</h1>
        <div class="row wrap"><button class="btn sm" data-go="soa">${ic('doc')} Service SOA</button><button class="btn sm" data-act="arReport">${ic('print')} AR report</button><button class="btn sm" data-act="newAr">${ic('plus')} New contract</button><button class="btn primary sm" data-act="pay">${ic('peso')} Payment received</button></div></div>
      <div class="stats" style="grid-template-columns:1fr 1fr 1fr">
        <button class="stat" data-act="moneyTab" data-t="ar"><span>Total unpaid</span><b style="font-size:18px">${peso(total, 0)}</b></button>
        <button class="stat" data-act="moneyTab" data-t="ap"><span>We must pay</span><b style="font-size:18px">${peso(apTot, 0)}</b></button>
        <button class="stat" data-act="moneyTab" data-t="cash"><span>Cash & bank${cl ? ' · ' + fmtD(cl.date) : ''}</span><b style="font-size:18px">${peso(cashSum(cl), 0)}</b></button>
      </div>
      <div class="seg" style="margin-bottom:12px;overflow-x:auto">${T.map(t => `<button class="${tab === t[0] ? 'on' : ''}" data-act="moneyTab" data-t="${t[0]}">${t[1]}</button>`).join('')}</div>
      ${tab === 'ar' ? `<div class="card"><div class="list">${open.map(arRow).join('') || '<div class="empty">Nothing unpaid 🎉</div>'}</div></div>` : ''}
      ${tab === 'paid' ? `<div class="card"><div class="list">${paid.map(arRow).join('') || '<div class="empty">—</div>'}</div></div>` : ''}
      ${tab === 'pay' ? `<div class="card"><div class="list">${pays.map(p => `<div class="item"><span class="grow"><div class="t clip">${esc(p.project)}</div><div class="s">${esc([fmtD(p.date, {year: 'numeric'}), p.method, p.by, p.notes].filter(Boolean).join(' · '))}</div></span><span class="r num" style="font-weight:800;color:var(--green)">${peso(p.amount)}</span></div>`).join('') || '<div class="empty">No payments recorded yet.<br>Tap “Payment received” when a customer pays.</div>'}</div></div>` : ''}
      ${tab === 'ap' ? `<div class="card"><div class="card-h"><h2>Payables (we must pay)</h2><button class="btn sm" data-act="apAdd">${ic('plus')} Add</button></div>
        <div class="list">${ap.map(payRow).join('') || '<div class="empty">Nothing to pay</div>'}</div>
        ${(D().payables || []).some(x => x.status === 'Paid') ? `<details style="margin-top:10px"><summary class="muted small">Paid (${(D().payables || []).filter(x => x.status === 'Paid').length})</summary><div class="list">${(D().payables || []).filter(x => x.status === 'Paid').map(payRow).join('')}</div></details>` : ''}</div>` : ''}
      ${tab === 'cash' ? `<div class="card"><div class="card-h"><h2>Cash & bank</h2><button class="btn primary sm" data-act="cashAdd">${ic('plus')} Update balances</button></div>
        ${cl ? `<dl class="kv"><dt>As of</dt><dd>${esc(fmtLong(cl.date))}</dd><dt>Cash on hand</dt><dd>${peso(cl.hand)}</dd><dt>Bank BRIZAIR CORP</dt><dd>${peso(cl.bri)}</dd><dt>Bank GOODLIVING CORP</dt><dd>${peso(cl.good)}</dd><dt>Total</dt><dd class="big">${peso(cashSum(cl))}</dd></dl>` : '<div class="empty">No balances yet</div>'}
        <div class="list" style="margin-top:8px">${(D().cash || []).slice().sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(1, 8).map(c => `<div class="item"><span class="grow"><div class="t small">${esc(fmtD(c.date, {year: 'numeric'}))}</div><div class="s">${esc(['Cash ' + money(c.hand), 'BRIZAIR ' + money(c.bri), 'GOODLIVING ' + money(c.good), c.by].filter(Boolean).join(' · '))}</div></span><span class="r num">${peso(cashSum(c))}</span></div>`).join('')}</div>
        <div class="card" style="margin-top:12px"><div class="card-h"><h2>Daily cash book</h2><button class="btn sm" data-act="dbAdd">${ic('plus')} Add line</button></div>
        <div class="list">${dbRows().slice(0, 60).map(dbRow).join('') || '<div class="empty">No lines yet</div>'}</div>
        <p class="muted small">Check / bank lines are not in cash on hand. Newest first.</p></div></div>` : ''}
      <p class="muted small mt">Unpaid = balance on Nov 12 minus payments recorded here. “AR report” prints the same report as the Excel “Account Receivable” (receivables, cash & bank, inventory, payables).</p>`;
  };
  function arReportDoc(asOf) {
    const recs = (D().receivables || []).filter(r => r.bal > 0);
    const allPays = (D().oldPayments || []).concat((D().payments || []).map(p => ({project: p.project, date: p.date, amount: p.amount})));
    const arTot = recs.reduce((s, r) => s + r.bal, 0), cl = cashLast(), cash = cashSum(cl);
    const units = (D().units || []), onHand = stockSum(units, 'unit').cost, after = afterProject(units).afterCost;
    const ap = payOpen(), apMain = ap.filter(x => !isSalary(x)), sal = ap.filter(isSalary);
    const apTot = apMain.reduce((s, x) => s + (+x.amount || 0), 0), salTot = sal.reduce((s, x) => s + (+x.amount || 0), 0);
    const arAll = arTot + cash + after, apAll = apTot + salTot;
    const dt = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? fmtMDY(v) : esc(v || '');
    const rows = recs.map(r => {
      const ps = allPays.filter(p => p.project === r.project);
      const n = Math.max(1, ps.length);
      return Array.from({length: n}, (_, i) => `<tr>${i === 0 ? `<td rowspan="${n}">${esc(r.ref)}</td><td rowspan="${n}">${esc(r.project)}</td><td rowspan="${n}" class="r">${esc(/^-?[\d.]+$/.test(String(r.contract)) ? money(r.contract) : r.contract)}</td>` : ''}
        <td>${ps[i] ? dt(ps[i].date) : ''}</td><td class="r">${ps[i] ? money(ps[i].amount) : ''}</td>
        ${i === 0 ? `<td rowspan="${n}" class="r"><b>${money(r.bal)}</b></td><td rowspan="${n}">${esc(r.remarks)}</td>` : ''}</tr>`).join('');
    }).join('');
    return `<div class="doc wide">${letterhead()}<h3>ACCOUNT RECEIVABLE — As of ${esc(fmtMDY(asOf))}</h3>
      <table><thead><tr><th>Quotation date / Ref</th><th>Location / Project</th><th class="r">Contract price</th><th>Payment date</th><th class="r">Amount paid</th><th class="r">Total balance</th><th>Remarks</th></tr></thead>
      <tbody>${rows}<tr><td colspan="5" class="r"><b>TOTAL</b></td><td class="r"><b>${money(arTot)}</b></td><td></td></tr></tbody></table>
      <table style="margin-top:10px;width:60%"><tr><td>CASH ON HAND ${cl ? esc(fmtMDY(cl.date)) : ''}</td><td class="r">${cl ? money(cl.hand) : '—'}</td></tr>
        <tr><td>CASH IN BANK (BRIZAIR CORP)</td><td class="r">${cl ? money(cl.bri) : '—'}</td></tr>
        <tr><td>CASH IN BANK (GOODLIVING CORP)</td><td class="r">${cl ? money(cl.good) : '—'}</td></tr>
        <tr><td><b>TOTAL CASH</b></td><td class="r"><b>${money(cash)}</b></td></tr>
        <tr><td>INVENTORY ON HAND (at cost)</td><td class="r">${money(onHand)}</td></tr>
        <tr><td>INVENTORY AFTER PROJECT (on hand, at cost)</td><td class="r">${money(after)}</td></tr></table>
      <p style="margin:12px 0 4px"><b>ACCOUNTS PAYABLE</b></p>
      <table style="width:80%"><tr><th>Due date</th><th>Name of company</th><th class="r">Amount</th></tr>
        ${apMain.map(x => `<tr><td>${esc(x.due)}</td><td>${esc(x.name)}</td><td class="r">${money(x.amount)}</td></tr>`).join('')}
        <tr><td colspan="2" class="r"><b>TOTAL PAYABLES</b></td><td class="r"><b>${money(apTot)}</b></td></tr>
        ${sal.map(x => `<tr><td></td><td>${esc(x.name)}</td><td class="r">${money(x.amount)}</td></tr>`).join('')}</table>
      <table style="margin-top:10px;width:60%"><tr><td>ACCTS RECEIVABLE <span class="tiny">(unpaid + cash + inventory after project)</span></td><td class="r">${money(arAll)}</td></tr>
        <tr><td>ACCTS PAYABLE <span class="tiny">(payables + salary)</span></td><td class="r">${money(apAll)}</td></tr>
        <tr><td><b>INCOME</b></td><td class="r"><b>${money(arAll - apAll)}</b></td></tr></table>
      <div class="sig"><div>Prepared by<br><b>${esc(S.me ? S.me.name : '')}</b></div><div>Checked by</div><div>Approved by</div></div></div>`;
  }

  // quotes & forms
  // quotation forms = Ladie's Excel files (Dec 18): acu = NEW QUOTE FOR ACU 2026, as = Quotation for After Service, parts = Quotation form Parts
  const QFORMS = [['acu', 'ACU (aircon units)'], ['as', 'After-service'], ['parts', 'Parts']];
  const qForm = q => (q && (q.form === 'as' || q.form === 'parts')) ? q.form : 'acu';
  // quick lines [model, description, unit, price] — after-service prices are the ones in Ladie's form (staff can change them)
  const QADD = {
    acu: [['', '10ft Basic Installation', 'Unit', ''], ['', 'Indoor & Outdoor Bracket', 'Set', ''], ['', 'Dismantle Old ACU', 'Unit', ''], ['', 'Excess Pipes', 'Meter', '']],
    as: [['Split Type', 'General Cleaning Indoor and Outdoor Unit', '', 1500], ['Window Type', 'General Cleaning', '', 1200], ['1 Way Ceiling Cassette', 'General Cleaning Indoor and Outdoor Unit', '', 2500],
      ['4 Way Ceiling Cassette', 'General Cleaning Indoor and Outdoor Unit', '', 3000], ['', 'Charging Freon/kg', '', 2000]],
    parts: []};
  const docRow = q => `<button class="item" data-go="quote/${esc(q.no)}"><span class="grow"><div class="t clip">${esc(q.no)} · ${esc(q.customer)}</div>
          <div class="s clip">${esc([(q.type || 'quote') === 'quote' && q.data && qForm(q.data) !== 'acu' ? (qForm(q.data) === 'as' ? 'After-service' : 'Parts') : '', fmtD(q.date, {year: 'numeric'}), q.project, q.by].filter(Boolean).join(' · '))}</div></span>
          <span class="r"><div class="num" style="font-weight:800">${peso(q.total)}</div><span class="pill p-${esc(String(q.status).replace(/\s/g, ''))}">${esc(q.status)}</span></span></button>`;
  VIEWS.quotes = () => {
    const all = (D().quotes || []).slice().sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.no.localeCompare(a.no));
    const tab = S.docTab || 'quote', qs = all.filter(q => (q.type || 'quote') === tab);
    return `
      <div class="row between wrap" style="margin-bottom:12px"><h1 style="margin:0">Quotes & Invoices</h1>
        <div class="row"><button class="btn sm" data-go="quote/newinv">${ic('plus')} New invoice</button><button class="btn primary sm" data-go="quote/new">${ic('plus')} New quotation</button></div></div>
      <div class="seg" style="margin-bottom:12px"><button class="${tab === 'quote' ? 'on' : ''}" data-act="docTab" data-t="quote">Quotations</button><button class="${tab === 'invoice' ? 'on' : ''}" data-act="docTab" data-t="invoice">Invoices</button></div>
      <div class="card"><div class="list">${qs.map(docRow).join('') || `<div class="empty">${tab === 'invoice' ? 'No invoices yet' : 'No quotations yet'}</div>`}</div></div>
      <div class="card"><div class="card-h"><h2>Print a form</h2></div>
        <p class="muted small" style="margin-top:0">Tip: open a job in Schedule → “Service report” fills in the customer, model and technician for you.</p>
        <div class="btns"><button class="btn" data-act="printForm" data-f="service">${ic('print')} Service report (blank)</button>
        <button class="btn" data-act="printForm" data-f="startup">${ic('print')} Start-up report (blank)</button></div></div>`;
  };

  VIEWS.quote = arg => {
    arg = arg || 'new';
    const isNew = /^(new|newinv|fromq)(:|$)/.test(arg);
    const ex = !isNew ? (D().quotes || []).find(q => q.no === arg) : null;
    if (!isNew && !ex) return `<button class="btn ghost" data-go="quotes">${ic('left')} Quotes</button><div class="card mt"><div class="empty">Quotation not found</div></div>`;
    let q;
    if (S.qdKeep === arg && S.qd) q = S.qd;
    else if (ex) q = Object.assign(JSON.parse(JSON.stringify(ex.data || {})), {no: ex.no, status: ex.status, type: ex.type || 'quote'});
    else if (arg.startsWith('fromq:')) {
      const src = (D().quotes || []).find(x => x.no === decodeURIComponent(arg.slice(6)));
      q = Object.assign(newQuote('', 'invoice'), src ? JSON.parse(JSON.stringify(src.data || {})) : {}, {no: '', status: '', type: 'invoice', date: today(), by: S.me ? S.me.name : '', quoteRef: src ? src.no : ''});
      q.due = ''; q.pay = LS.get('brz_paydetails', '');
    } else q = newQuote(arg.includes(':') ? decodeURIComponent(arg.split(':').slice(1).join(':')) : '', arg.startsWith('newinv') ? 'invoice' : 'quote');
    S.qd = q; S.qdKeep = null; S.qdArg = arg;
    const inv = q.type === 'invoice', F = inv ? 'acu' : qForm(q);
    S.docTab = inv ? 'invoice' : 'quote';
    return `
      <button class="btn ghost sm" data-go="quotes" style="padding-left:0">${ic('left')} ${inv ? 'Invoices' : 'Quotes'}</button>
      <div class="row between wrap"><h1>${ex ? esc(ex.no) : inv ? 'New invoice' : 'New quotation'}</h1>${ex ? `<span class="pill p-${esc(String(ex.status).replace(/\s/g, ''))}">${esc(ex.status)}</span>` : ''}</div>
      ${inv ? `<p class="muted small" style="margin-top:0">Temporary invoice layout — it will be changed to BRIZAIR's own invoice form.</p>` : ''}
      ${inv ? '' : `<div class="card"><h2 style="margin-bottom:8px">Form</h2><div class="seg qform">${QFORMS.map(f => `<button class="${F === f[0] ? 'on' : ''}" data-act="qForm" data-f="${f[0]}">${f[1]}</button>`).join('')}</div>
        <p class="muted small" style="margin:8px 0 0">${F === 'as' ? 'AFTER-SERVICE QUOTATION — cleaning, repair, freon (your “Quotation for After Service” Excel).' : F === 'parts' ? 'QUOTATION FOR AIRCON PARTS (your “Quotation form Parts” Excel).' : 'QUOTATION for aircon units + installation (your “NEW QUOTE FOR ACU 2026” Excel).'}</p></div>`}
      <div class="card"><h2 style="margin-bottom:12px">Customer</h2>
        <div class="f pick"><label>Customer name *</label><input id="q_customer" value="${esc(q.customer)}" autocomplete="off" placeholder="Type to search existing customers"><div class="pick-list hidden" id="q_pick"></div></div>
        <div class="f2"><div class="f"><label>Company</label><input id="q_company" value="${esc(q.company)}"></div><div class="f"><label>Contact person</label><input id="q_attn" value="${esc(q.attn)}"></div></div>
        <div class="f"><label>Address</label><input id="q_address" value="${esc(q.address)}"></div>
        <div class="f2"><div class="f"><label>Phone</label><input id="q_phone" value="${esc(q.phone)}" inputmode="tel"></div><div class="f"><label>Email</label><input id="q_email" value="${esc(q.email)}" inputmode="email"></div></div>
        ${inv || F === 'acu' ? `<div class="f"><label>${inv ? 'Project / subject' : 'Project site'}</label><input id="q_project" value="${esc(q.project)}" placeholder="${inv ? 'e.g. Supply and installation of 2 units split type' : 'e.g. Dia Town Commercial Bldg. 2nd Flr'}"></div>` : ''}
        ${inv ? `<div class="f2"><div class="f"><label>Invoice date</label><input id="q_date" type="date" value="${esc(q.date)}"></div><div class="f"><label>Due date</label><input id="q_due" type="date" value="${esc(q.due || '')}"></div></div>
          <div class="f2"><div class="f"><label>Customer P.O. no.</label><input id="q_po" value="${esc(q.po || '')}"></div><div class="f"><label>Payment terms</label><input id="q_termsShort" value="${esc(q.termsShort || '')}" placeholder="e.g. 30 days, COD"></div></div>
          <div class="f2"><div class="f"><label>Customer TIN</label><input id="q_tin" value="${esc(q.tin || '')}"></div><div class="f"><label>Business style</label><input id="q_style" value="${esc(q.style || '')}"></div></div>
          ${q.quoteRef ? `<p class="muted small">From quotation ${esc(q.quoteRef)}</p>` : ''}`
        : F !== 'acu' ? `<div class="f"><label>Date</label><input id="q_date" type="date" value="${esc(q.date)}"></div><p class="muted small" style="margin:0">Valid for seven (7) days — printed on the form.</p>`
        : `<div class="f2"><div class="f"><label>Date</label><input id="q_date" type="date" value="${esc(q.date)}"></div><div class="f"><label>Valid until</label><input id="q_validUntil" type="date" value="${esc(q.validUntil || '')}"></div></div>${q.valid ? `<p class="muted small">Old “valid for”: ${esc(q.valid)}</p>` : ''}`}
      </div>
      <div class="card"><div class="card-h"><h2>Items</h2></div>
        <div class="f pick" style="margin-bottom:10px"><input id="q_add" placeholder="➕ Add from stock: type model or part…" autocomplete="off"><div class="pick-list hidden" id="q_addpick"></div></div>
        <div class="qitems" id="q_items"></div>
        <div class="btns" style="margin-top:10px">${QADD[F].map(x => `<button class="btn sm" data-act="qAddLine" data-m="${esc(x[0])}" data-d="${esc(x[1])}" data-u="${esc(x[2])}" data-p="${x[3]}">+ ${esc(x[0] || x[1])}</button>`).join('')}<button class="btn sm" data-act="qAddLine" data-d="" data-u="">+ Other line</button></div>
        ${F === 'as' ? '<p class="muted small" style="margin:6px 0 0">Cleaning / freon prices on these buttons are from your Excel form — change the price if needed.</p>' : ''}
        <div class="f2 mt"><div class="f"><label>Discount (₱)</label><input id="q_disc" inputmode="decimal" value="${q.discount || ''}" placeholder="0"></div>
          <div class="f"><label>VAT</label><select id="q_vat">${[['none', inv ? 'No VAT line' : 'Excluding VAT (BRIZAIR form)'], ['incl', 'Prices include 12% VAT'], ['add', 'Add 12% VAT']].map(v => `<option value="${v[0]}" ${q.vat === v[0] ? 'selected' : ''}>${v[1]}</option>`).join('')}</select></div></div>
        <div class="qtot" id="q_tot"></div>
      </div>
      ${inv ? `<div class="card"><div class="f"><label>Payment details (bank / GCash) — printed on the invoice</label><textarea id="q_pay" placeholder="e.g. BDO · Account name: BRIZAIR CORP · Account no. ...">${esc(q.pay || '')}</textarea><div class="hint">Saved on this phone for the next invoice.</div></div>
        ${!ex ? `<label class="row small" style="font-weight:600"><input type="checkbox" id="q_ar" checked> Also add to Money (receivables) so payments are tracked</label>` : ''}</div>` : ''}
      <div class="card"><div class="f" style="margin:0"><label>${inv ? 'Notes & terms (printed at the bottom)' : 'Extra notes (printed above the terms)'}</label><textarea id="q_terms" placeholder="${inv ? 'e.g. payment terms, delivery, warranty' : 'e.g. Free 1st cleaning · Delivery within 7 days'}">${esc(q.terms)}</textarea>${inv ? '' : `<div class="hint">${F === 'as' ? 'BRIZAIR after-service terms (valid 7 days, payment 50/50, 5-day warranty, remarks) are always printed.' : F === 'parts' ? 'BRIZAIR parts terms (no warranty, delivery 3-5 days / back order 30-45 days, valid 7 days, payment 50/50) are always printed.' : 'BRIZAIR terms and conditions (delivery, warranty, exclusions, payment 50/30/20) are always printed.'}</div>`}</div></div>
      <div class="btns mt savebar">
        <button class="btn primary" data-act="qSave">${ic('check')} Save</button>
        <button class="btn" data-act="qSave" data-print="1">${ic('print')} Save & print / PDF</button>
        ${ex ? `<button class="btn" data-act="qStatus">Status…</button>` : ''}
        ${ex && !inv ? `<button class="btn" data-go="quote/fromq:${encodeURIComponent(ex.no)}">${ic('doc')} Make invoice</button>` : ''}
      </div>`;
  };
  function newQuote(cust, type) {
    const g = cust ? custGroups().get(cust) : null;
    return {type: type || 'quote', form: type === 'invoice' ? '' : LS.get('brz_qform', 'acu'), due: '', po: '', termsShort: '', tin: '', style: '', pay: type === 'invoice' ? LS.get('brz_paydetails', '') : '', customer: cust || '', company: g ? Array.from(g.co)[0] || '' : '', address: g ? Array.from(g.locs)[0] || '' : '', attn: '', phone: '', email: '',
      project: '', date: today(), valid: '', validUntil: '', items: [], discount: 0, vat: type === 'invoice' ? 'incl' : 'none', terms: '', by: S.me ? S.me.name : ''};
  }
  function qCalc(q) {
    const sub = q.items.reduce((s, it) => s + (+it.qty || 0) * (+it.price || 0), 0);
    const disc = +q.discount || 0, base = sub - disc;
    const vat = q.vat === 'add' ? base * 0.12 : q.vat === 'incl' ? base - base / 1.12 : 0;
    const total = q.vat === 'add' ? base + vat : base;
    return {sub, disc, vat, total};
  }
  // our margin on lines added from stock (selling unit price − cost), for the office only — never printed
  function qMargin(q) {
    let sell = 0, cost = 0;
    q.items.forEach(it => { if (+it.cost > 0) { sell += (+it.qty || 0) * (+it.price || 0); cost += (+it.qty || 0) * (+it.cost); } });
    return cost ? {m: sell - cost, pct: sell ? Math.round((sell - cost) / sell * 100) : 0} : null;
  }
  function qRender() {
    const q = S.qd; if (!q || !$('#q_items')) return;
    const F = q.type === 'invoice' ? 'acu' : qForm(q);
    const inp = (it, f, label, cls, mode) => `<div${cls ? ` class="${cls}"` : ''}><small>${label}</small><input data-f="${f}" value="${esc(it[f] == null ? '' : it[f])}"${mode ? ` inputmode="${mode}"` : ''}${f === 'unit' ? ' list="dlqunit"' : ''}></div>`;
    $('#q_items').innerHTML = q.items.map((it, i) => {
      const del = `<button class="iconbtn" data-act="qDel" data-i="${i}" aria-label="Remove">${ic('x')}</button>`;
      const amt = `<div class="amt"><small>Amount</small>${money((+it.qty || 0) * (+it.price || 0))}</div>`;
      const body = F === 'as' ? inp(it, 'model', 'Model / type', 'w3') + del + inp(it, 'loc', 'ACU location', 'desc') + inp(it, 'desc', 'Description', 'desc')
          + inp(it, 'qty', 'Qty', '', 'numeric') + inp(it, 'price', 'Price ₱', '', 'decimal') + '<div></div>' + amt + inp(it, 'rem', 'Remarks', 'desc')
        : F === 'parts' ? inp(it, 'model', 'Model (customer unit)', 'w3') + del + inp(it, 'pn', 'Part #', 'desc') + inp(it, 'desc', 'Parts description', 'desc')
          + inp(it, 'qty', 'Qty', '', 'numeric') + inp(it, 'price', 'Unit price ₱', '', 'decimal') + '<div></div>' + amt + inp(it, 'rem', 'Remarks', 'desc')
        : inp(it, 'model', 'Model', 'model') + inp(it, 'unit', 'Unit') + del + inp(it, 'desc', 'Description', 'desc')
          + inp(it, 'qty', 'Qty', '', 'numeric') + inp(it, 'srp', 'SRP ₱', '', 'decimal') + inp(it, 'price', 'Unit price ₱', '', 'decimal') + amt;
      return `<div class="qline" data-i="${i}">${body}</div>`;
    }).join('') + dl('dlqunit', ['Unit', 'Set', 'Meter', 'Pc', 'Lot']);
    if (!q.items.length) $('#q_items').innerHTML = `<div class="empty">${F === 'as' ? 'No items yet — tap “+ Split Type” (or another button) or add parts from stock.' : F === 'parts' ? 'No items yet — add parts from stock or tap “+ Other line”.' : 'No items yet — add from stock or tap “+ 10ft Basic Installation”.'}</div>`;
    qTotals();
  }
  function qTotals() {
    const c = qCalc(S.qd);
    $('#q_tot').innerHTML = `<span>Subtotal</span><b>${money(c.sub)}</b>${c.disc ? `<span>Discount</span><b>−${money(c.disc)}</b>` : ''}
      ${S.qd.vat === 'add' ? `<span>VAT 12%</span><b>${money(c.vat)}</b>` : ''}<span class="grand">Total</span><b class="grand">₱${money(c.total)}</b>
      ${S.qd.vat === 'incl' ? `<span class="muted small">VAT included</span><b class="muted small">${money(c.vat)}</b>` : ''}
      ${qMargin(S.qd) ? `<span class="muted small">Margin on stock items (not printed)</span><b class="muted small">${money(qMargin(S.qd).m)} (${qMargin(S.qd).pct}%)</b>` : ''}`;
    $$('.qline').forEach(el => { const it = S.qd.items[+el.dataset.i]; if (it) $('.amt', el).innerHTML = '<small>Amount</small>' + money((+it.qty || 0) * (+it.price || 0)); });
  }
  function qRead() {
    const q = S.qd;
    ['customer', 'company', 'attn', 'address', 'phone', 'email', 'project', 'date', 'valid', 'validUntil', 'terms', 'due', 'po', 'termsShort', 'tin', 'style', 'pay'].forEach(k => { const el = $('#q_' + k); if (el) q[k] = el.value.trim(); });
    if (q.type === 'invoice' && q.pay) LS.set('brz_paydetails', q.pay);
    q.discount = +($('#q_disc').value.replace(/,/g, '')) || 0;
    q.vat = $('#q_vat').value;
    q.items = q.items.filter(it => String(it.desc || '').trim() || String(it.model || '').trim() || String(it.pn || '').trim() || +it.price);
    q.total = Math.round(qCalc(q).total * 100) / 100;
    return q;
  }
  VIEWS.quote.after = () => {
    if (!S.qd) return;
    qRender();
    $('#q_items').addEventListener('input', e => {
      const line = e.target.closest('.qline'); if (!line) return;
      const it = S.qd.items[+line.dataset.i]; const f = e.target.dataset.f;
      it[f] = /^(desc|model|unit|loc|pn|rem)$/.test(f) ? e.target.value : e.target.value.replace(/[^\d.]/g, '');
      qTotals();
    });
    $('#q_disc').addEventListener('input', () => { S.qd.discount = +$('#q_disc').value.replace(/,/g, '') || 0; qTotals(); });
    $('#q_vat').addEventListener('change', () => { S.qd.vat = $('#q_vat').value; qTotals(); });
    picker($('#q_customer'), $('#q_pick'), q => {
      q = lc(q); if (q.length < 2) return [];
      const out = []; custGroups().forEach(g => { if (lc(g.name).includes(q) && out.length < 12) out.push({t: g.name, s: [Array.from(g.co)[0], Array.from(g.locs)[0]].filter(Boolean).join(' · '), v: g}); });
      return out;
    }, o => {
      $('#q_customer').value = o.t;
      if (!$('#q_company').value) $('#q_company').value = Array.from(o.v.co)[0] || '';
      if (!$('#q_address').value) $('#q_address').value = Array.from(o.v.locs)[0] || '';
    });
    picker($('#q_add'), $('#q_addpick'), q => {
      q = lc(q); if (q.length < 2) return [];
      const F = S.qd.type === 'invoice' ? 'acu' : qForm(S.qd);
      if (F === 'parts' || F === 'as') return (D().parts || []).filter(x => modelHit(x.item + ' ' + x.pn + ' ' + x.group, q)).slice(0, 12).map(x => {
        const m = String(x.item || '').match(/^(.*?)\s*\[[^\]]*\]\s*$/), mods = m ? m[1].trim() : '', one = mods && !/[*\s]/.test(mods) ? mods : '';
        return {t: x.item, s: [x.pn, x.group, 'stock ' + x.now, x.price != null ? peso(x.price) : ''].filter(Boolean).join(' · '),
          v: F === 'parts' ? {model: one, pn: x.pn || '', desc: x.group || x.item, price: x.price || '', cost: x.cost || ''}
            : {model: one, desc: [x.group || x.item, x.pn ? 'Part# ' + x.pn : ''].filter(Boolean).join(' · '), price: x.price || '', cost: x.cost || ''}};
      });
      const u = (D().units || []).filter(x => modelHit(x.item + ' ' + x.type + ' ' + x.hp, q)).slice(0, 10).map(x => ({t: x.item, s: [x.type, x.hp, 'stock ' + x.now, x.srp != null ? 'SRP ' + peso(x.srp, 0) : ''].filter(Boolean).join(' · '), v: {model: x.item, desc: [x.hp && x.hp !== '-' ? x.hp : '', x.type].filter(Boolean).join(' '), unit: 'Unit', srp: x.srp || '', price: x.srp || '', cost: x.cost || ''}}));
      const p = (D().parts || []).filter(x => modelHit(x.item + ' ' + x.pn + ' ' + x.group, q)).slice(0, 8).map(x => ({t: x.item, s: [x.group, 'stock ' + x.now, x.price != null ? peso(x.price) : ''].filter(Boolean).join(' · '), v: {model: x.pn || '', desc: `${x.group ? x.group + ' – ' : ''}${x.item}`, unit: 'Pc', srp: x.price || '', price: x.price || '', cost: x.cost || ''}}));
      return u.concat(p);
    }, o => { S.qd.items.push(Object.assign({qty: 1}, o.v)); $('#q_add').value = ''; qRender(); });
  };

  // LG monthly report
  function monthsAvail() {
    const out = [], t = today().slice(0, 7);
    let ym = '2026-11';
    while (ym <= t) { out.push(ym); const [y, m] = ym.split('-').map(Number); ym = m === 12 ? (y + 1) + '-01' : y + '-' + String(m + 1).padStart(2, '0'); }
    return out.reverse();
  }
  function monthly(kind, ym, showAll) {
    const items = stockList(kind), log = stockLog(kind);
    const [y, m] = ym.split('-').map(Number), days = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const rows = items.map(x => {
      const ins = Array(days + 1).fill(0), outs = Array(days + 1).fill(0);
      let beg = x.start;
      log.forEach(l => {
        if (l.item !== x.item || !l.date) return;
        const s = l.dir === 'IN' ? 1 : -1;
        if (l.date < ym + '-01') beg += s * l.qty;
        else if (l.date.slice(0, 7) === ym) (l.dir === 'IN' ? ins : outs)[+l.date.slice(8, 10)] += l.qty;
      });
      const ti = ins.reduce((a, b) => a + b, 0), to = outs.reduce((a, b) => a + b, 0);
      return {x, beg, ins, outs, ti, to, end: beg + ti - to};
    }).filter(r => showAll || r.beg || r.ti || r.to || r.end);
    return {rows, days};
  }
  VIEWS.report = () => {
    const R = S.rep, months = monthsAvail();
    if (!R.ym || !months.includes(R.ym)) R.ym = months[0];
    const {rows, days} = monthly(R.kind, R.ym, R.all);
    const dn = Array.from({length: days}, (_, i) => i + 1);
    return `
      <div class="row between wrap" style="margin-bottom:12px"><h1 style="margin:0">LG Monthly Report</h1>
        <button class="btn primary sm" data-act="printReport">${ic('print')} Print / PDF</button></div>
      <p class="sub">Same layout as the old Excel: beginning stock, daily IN and OUT, ending stock. Made automatically from Unit / Part in-out records.</p>
      <div class="row wrap" style="margin-bottom:12px">
        <div class="seg"><button class="${R.kind === 'unit' ? 'on' : ''}" data-act="repKind" data-k="unit">Aircon units</button><button class="${R.kind === 'part' ? 'on' : ''}" data-act="repKind" data-k="part">Parts</button></div>
        <select id="repYm" class="btn sm">${months.map(ym => `<option value="${ym}" ${ym === R.ym ? 'selected' : ''}>${dObj(ym + '-01').toLocaleDateString('en-US', {timeZone: 'UTC', month: 'long', year: 'numeric'})}</option>`).join('')}</select>
        <label class="chip ${R.all ? 'on' : ''}" style="cursor:pointer"><input type="checkbox" id="repAll" ${R.all ? 'checked' : ''} style="display:none">Show items with no stock</label>
      </div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Item</th><th>Beg</th>${dn.map(d => `<th class="in">${d}</th>`).join('')}<th class="tot">IN</th>${dn.map(d => `<th class="out">${d}</th>`).join('')}<th class="tot">OUT</th><th class="tot">End</th></tr>
        <tr><th></th><th></th><th colspan="${days}" style="text-align:center" class="in">IN — deliveries (day of month)</th><th></th><th colspan="${days}" style="text-align:center" class="out">OUT — issued / installed (day of month)</th><th></th><th></th></tr></thead>
        <tbody>${rows.map(r => `<tr><td title="${esc(r.x.item)}">${esc(r.x.item)}</td><td>${r.beg}</td>${dn.map(d => `<td class="${r.ins[d] ? 'in' : ''}">${r.ins[d] || ''}</td>`).join('')}<td class="tot">${r.ti}</td>${dn.map(d => `<td class="${r.outs[d] ? 'out' : ''}">${r.outs[d] || ''}</td>`).join('')}<td class="tot">${r.to}</td><td class="tot">${r.end}</td></tr>`).join('') || `<tr><td colspan="${days * 2 + 5}" class="empty">No items</td></tr>`}</tbody></table></div>`;
  };
  VIEWS.report.after = () => {
    $('#repYm') && $('#repYm').addEventListener('change', e => { S.rep.ym = e.target.value; render(); });
    $('#repAll') && $('#repAll').addEventListener('change', e => { S.rep.all = e.target.checked; render(); });
  };

  // staff tell us what they need (tab REQUESTS) — Evan's daily check reads it, changes the site and writes the reply
  const REQ_ST = {New: 'p-UNPAID', Doing: 'p-PARTIAL', Done: 'p-PAID', 'Not now': 'p-Moved'};
  VIEWS.requests = () => {
    const all = (D().requests || []).slice().sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.r - a.r);
    return `<h1>Ask for a change</h1><p class="sub">Something slow, confusing, missing — or still done in Excel / paper? Tell us here. We read it every day, change the website, and answer below.</p>
      <div class="card">${reqForm()}<div class="btns" style="margin-top:8px"><button class="btn primary" data-act="reqSave">Send</button></div></div>
      <div class="card"><div class="card-h"><h2>Requests</h2></div><div class="list">${all.map(x => `<div class="item"><span class="grow">
        <div class="t" style="white-space:normal">${esc(x.text)}</div><div class="s">${esc([x.who, x.date ? fmtD(x.date, {year: 'numeric'}) : '', x.type].filter(Boolean).join(' · '))}</div>
        ${x.reply ? `<div class="small" style="margin-top:6px;white-space:normal">↳ ${esc(x.reply)}</div>` : ''}</span>
        <span class="r"><span class="pill ${REQ_ST[x.status] || 'p-UNPAID'}">${esc(x.status || 'New')}</span></span></div>`).join('') || '<div class="empty">No requests yet</div>'}</div></div>`;
  };
  const reqForm = () => `<form id="freq">${field('What do you need?', `<textarea name="text" placeholder="e.g. I want to see all cleaning jobs this week · Payment screen needs the OR number · I still write the daily report in Excel"></textarea>`)}
    ${field('Type', choice('type', ['Change / new feature', 'Problem / error', 'Still in Excel / paper'], 'Change / new feature'))}</form>`;
  async function sendRequests(list) {
    for (const x of list) await call('recSave', {k: 'requests', set: {date: today(), who: S.me ? S.me.name : '', type: x.type, text: x.text, status: 'New'}});
    await refresh(true);
  }
  const REQ_ACTS = {};
  REQ_ACTS.reqSave = async el => {
    const f = formData('#freq'); if (!f.text) return toast('Write what you need', true);
    el.disabled = true; toast('Sending…', false, 60000);
    try { await sendRequests([{type: f.type, text: f.text}]); render(); toast('Sent ✓ Thank you!'); } catch (e) { toast(e.message, true); el.disabled = false; }
  };
  // one-time short survey (asks what they still need)
  const SURVEY = {id: '2026-11-17', qs: [['excel', 'What do you still do in Excel, on paper or in chat instead of this website?', 'Still in Excel / paper'],
    ['slow', 'What is slow or confusing on this website?', 'Problem / error'], ['want', 'What would make your work easier? (anything)', 'Change / new feature']]};
  function showSurvey() {
    const st = LS.get('brz_survey', {});
    if (st.id === SURVEY.id && (st.done || st.later === today())) return false;
    if ($('.veil')) return false;
    openSheet('Help us make this easier 🙏', `<p class="small" style="margin:0 0 10px">3 quick questions. Write in English, Tagalog or Korean — short is fine. We read every answer and change the website for you.</p>
      <form id="fsurv">${SURVEY.qs.map(q => field(q[1], `<textarea name="${q[0]}" style="min-height:70px"></textarea>`)).join('')}</form>`,
      `<button class="btn" data-act="survLater">Later</button><button class="btn primary" data-act="survSend">Send</button>`);
    return true;
  }
  REQ_ACTS.survLater = () => { LS.set('brz_survey', {id: SURVEY.id, later: today()}); closeSheet(); };
  REQ_ACTS.survSend = async el => {
    const f = formData('#fsurv'), list = SURVEY.qs.filter(q => f[q[0]]).map(q => ({type: q[2], text: q[1].replace(/\?.*$/, '?') + ' → ' + f[q[0]]}));
    if (!list.length) return toast('Write at least one answer (or tap Later)', true);
    el.disabled = true; toast('Sending…', false, 60000);
    try { await sendRequests(list); LS.set('brz_survey', {id: SURVEY.id, done: true}); closeSheet(); render(); toast('Sent ✓ Thank you!'); } catch (e) { toast(e.message, true); el.disabled = false; }
  };

  VIEWS.activity = () => `<h1>Activity</h1><p class="sub">Latest changes made on this site (also saved in the sheet tab APP LOG).</p>
    <div class="card"><div class="list">${(D().log || []).map(l => `<div class="item"><span class="avatar">${esc(initials(l.who))}</span><span class="grow"><div class="t small">${esc(l.who)} · ${esc(l.action)}</div><div class="s">${esc(l.details)}</div></span><span class="r muted small">${esc(l.time)}</span></div>`).join('') || '<div class="empty">No activity yet</div>'}</div></div>`;

  VIEWS.more = () => `<h1>More</h1><p class="sub">Logged in as <b>${esc(S.me && S.me.name)}</b></p>
    <div class="card"><div class="list">
      ${[['hist', 'Service history (AS Summary)', 'log', 'c-green'], ['ask', 'Ask GPT', 'chat', 'c-blue'], ['materials', 'Materials for AI (upload)', 'book', 'c-violet'], ['orders', 'Orders (PO) & suppliers', 'inbox', 'c-teal'], ['online', 'Online orders (Shopee · Lazada · Facebook)', 'send', 'c-red'], ['serials', 'Serial numbers & unit sales report', 'doc', 'c-green'], ['money', 'Money — unpaid & payments', 'peso', 'c-amber'], ['soa', 'Service SOA — service & cleaning collection', 'doc', 'c-teal'], ['quotes', 'Quotes, invoices & forms', 'doc', 'c-red'], ['report', 'LG Monthly Report', 'chart', 'c-green'], ['activity', 'Activity', 'log', 'c-blue'], ['requests', '💡 Ask for a change / report a problem', 'help', 'c-amber'], ['help', 'Help', 'help', 'c-violet']]
        .map(x => `<button class="item" data-go="${x[0]}"><span class="qi ${x[3]}" style="width:38px;height:38px">${ic(x[2])}</span><span class="grow t">${x[1]}</span>${ic('right')}</button>`).join('')}
      <button class="item" data-act="lang"><span class="qi c-blue" style="width:38px;height:38px"><b class="noi18n">A/가</b></span><span class="grow t">Language</span><span class="muted small noi18n">${lang() === 'ko' ? '한국어 → English' : 'English → 한국어'}</span></button>
      <button class="item" data-act="openSheet"><span class="qi c-teal" style="width:38px;height:38px">${ic('sheet')}</span><span class="grow t">Open Google Sheet</span>${ic('right')}</button>
      <button class="item" data-act="logout"><span class="qi" style="width:38px;height:38px;background:var(--bg)">${ic('out')}</span><span class="grow t">Log out</span></button>
    </div></div>
    <p class="muted small mt">Add this site to your phone's Home Screen: Chrome menu ⋮ → “Add to Home screen” (iPhone: Share → “Add to Home Screen”).</p>`;

  // ask GPT
  function askItem(a) {
    const st = a.status || '';
    const rate = st === 'answered' && a.who === (S.me && S.me.name) ? (a.rating ? `<div class="rated">${/^good/.test(a.rating) ? '👍' : '👎'}</div>`
      : `<div class="rate"><span>Was this answer helpful?</span><button data-act="rate" data-id="${esc(a.id)}" data-good="1">👍 Good</button><button data-act="rate" data-id="${esc(a.id)}" data-good="">👎 Wrong / not enough</button></div>`) : '';
    const ans = st === 'answered' ? `<div class="bub ai">${fmtAnswer(a.a)}</div>${rate}`
      : st === 'error' ? `<div class="bub ai err">${esc(tr(/^GPT LIMIT: /.test(a.a || '') ? a.a.replace(/^GPT LIMIT: /, '') : 'Sorry, GPT could not answer this one. Please ask again in a different way, or ask Sir Kim.'))}</div>`
      : `<div class="bub ai wait"><span class="dots3"><i></i><i></i><i></i></span> ${esc(tr(st.indexOf('thinking') === 0 ? 'GPT is reading the sheet…' : D().aiOnline === false ? 'Waiting — Sir Kim\'s PC is offline. It will answer when the PC is on.' : 'Sent. GPT will answer in about 20–60 seconds…'))}</div>`;
    return `<div class="qa"><div class="meta">${esc(a.who)} · ${esc(String(a.time || '').slice(5))}</div><div class="bub me">${esc(a.q)}</div>${ans}</div>`;
  }
  function fmtAnswer(t) {
    return esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/^#{1,4}\s*(.+)$/gm, '<b>$1</b>').replace(/^[-*]\s+/gm, '• ').replace(/\n/g, '<br>');
  }
  VIEWS.ask = () => {
    const list = (D().ask || []).slice(-40);
    const on = D().aiOnline;
    return `<div class="row between wrap"><h1 style="margin:0">Ask GPT</h1><button class="btn sm" data-go="materials">${ic('book')} Materials for AI</button></div>
      <p class="sub" style="margin-top:6px">GPT reads the whole office sheet and the uploaded materials, then answers. English, Tagalog, Kapampangan or Korean is OK.
        <br><span class="pill ${on ? 'p-Done' : 'p-Moved'}">${on ? '● GPT online' : '● GPT offline — Sir Kim\'s PC is off'}</span></p>
      <div id="qaList" class="qalist">${list.map(askItem).join('') || `<div class="empty">No questions yet. Try:<br>“How many HSN12 units do we have?”<br>“How much does Kodec still owe?”<br>“When is the next cleaning for Café Dia?”</div>`}</div>
      <form id="askForm" class="askform"><textarea id="askQ" rows="1" placeholder="Type your question…"></textarea><button class="btn primary" aria-label="Send">${ic('send')}</button></form>`;
  };
  VIEWS.ask.after = () => {
    const box = $('#qaList'); if (box) window.scrollTo(0, document.body.scrollHeight);
    const ta = $('#askQ');
    ta.addEventListener('input', () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 160) + 'px'; });
    ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && window.innerWidth > 900) { e.preventDefault(); $('#askForm').requestSubmit(); } });
    $('#askForm').addEventListener('submit', async e => {
      e.preventDefault();
      const q = ta.value.trim(); if (!q) return;
      ta.value = ''; ta.style.height = 'auto';
      try {
        const r = await call('ask', {q});
        const item = {id: r.id, who: S.me.name, time: new Date().toLocaleString('sv-SE', {timeZone: 'Asia/Manila'}).slice(0, 16), q, status: 'waiting', a: ''};
        (S.D.ask = S.D.ask || []).push(item);
        render(); pollAsk();
      } catch (err) { toast(err.message, true); ta.value = q; }
    });
    pollAsk();
  };
  function pollAsk() {
    clearTimeout(S.askTimer);
    const pend = (D().ask || []).filter(a => a.status !== 'answered' && a.status !== 'error').map(a => a.id);
    if (!pend.length) return;
    S.askTimer = setTimeout(async () => {
      try {
        const r = await call('askGet', {ids: pend});
        S.D.aiOnline = r.aiOnline;
        let changed = false;
        r.items.forEach(it => { const a = S.D.ask.find(x => x.id === it.id); if (a && (a.status !== it.status || a.a !== it.a)) { Object.assign(a, it); changed = true; } });
        if (changed && S.route === 'ask') { const ae = document.activeElement; const typing = ae && ae.id === 'askQ' && ae.value; if (!typing) render(); else $('#qaList').innerHTML = S.D.ask.slice(-40).map(askItem).join(''); }
        if (changed && S.route !== 'ask' && r.items.some(i => i.status === 'answered')) toast('GPT answered your question ✓');
      } catch (e) { }
      pollAsk();
    }, 3500);
  }

  // materials
  VIEWS.materials = () => {
    const ks = D().know || [];
    return `<button class="btn ghost sm" data-go="ask" style="padding-left:0">${ic('left')} Ask GPT</button>
      <div class="row between wrap"><h1 style="margin:0">Materials for AI</h1></div>
      <p class="sub" style="margin-top:6px">Teach GPT. Upload price lists, LG brochures, rules, FAQ, sample quotations, photos of documents. GPT reads them before answering.</p>
      <div class="quick" style="grid-template-columns:repeat(2,1fr)">
        <button data-act="kUpload"><span class="qi c-blue">${ic('upload')}</span>Upload a file or photo</button>
        <button data-act="kNote"><span class="qi c-violet">${ic('edit')}</span>Write a rule / answer</button>
      </div>
      ${(D().needs || []).length ? `<div class="card"><div class="card-h"><h2>GPT needs this information</h2><span class="muted small">${D().needs.length}</span></div>
        <p class="muted small" style="margin-top:0">Questions GPT could not answer well — upload the missing info so it can answer next time.</p><div class="list">
        ${D().needs.slice(0, 15).map(n => `<div class="item" style="align-items:flex-start"><span class="grow"><div class="t small" style="white-space:normal">“${esc(n.q)}”</div>
          <div class="s" style="white-space:normal">${esc(n.missing || (/^bad/.test(n.rating) ? 'Marked wrong: ' + n.rating.replace(/^bad:\s*/, '') : 'No answer'))}</div></span><span class="r muted small">${esc(String(n.time).slice(5, 10))}</span></div>`).join('')}</div></div>` : ''}
      <div class="card"><div class="card-h"><h2>Uploaded (${ks.length})</h2></div><div class="list">
        ${ks.map(k => `<div class="item" style="align-items:flex-start"><span class="qi ${k.type === 'File' ? 'c-blue' : 'c-violet'}" style="width:36px;height:36px">${ic(k.type === 'File' ? 'doc' : 'edit')}</span>
          <span class="grow"><div class="t">${esc(k.title)}</div><div class="s">${esc([fmtD(k.date, {year: 'numeric'}), k.who].filter(Boolean).join(' · '))}</div>
          <div class="s" style="white-space:normal;max-height:3.8em;overflow:hidden">${esc(k.text)}</div>
          ${k.url ? `<a class="small" href="${esc(k.url)}" target="_blank" rel="noopener">Open file</a>` : ''}</span>
          <button class="iconbtn" data-act="kHide" data-id="${esc(k.id)}" aria-label="Remove">${ic('x')}</button></div>`).join('') || '<div class="empty">Nothing uploaded yet</div>'}</div></div>
      <p class="muted small">Tip: one topic per upload, with a clear title (e.g. “LG price list Nov 2026”). Wrong or old? Tap ✕ to remove it.</p>`;
  };

  VIEWS.help = () => `<h1>How to use</h1><p class="sub">Everything is saved to the BRIZAIR Office Sheet. Every change is listed in Activity.</p>
    <div class="card"><div class="list">
      ${[['📅 New job', 'Tap + → New job. Pick the date, job type and customer. When the job is done, open it and tap “Done”.'],
        ['📦 Unit came in / went out', 'Tap + → Unit in / out. Choose the model, IN or OUT, and the quantity. Stock updates by itself.'],
        ['🔧 Part used', 'Tap + → Part in / out → OUT. Write the customer name.'],
        ['💵 Customer paid', 'Tap + → Payment. Choose the customer / project and type the amount. The balance updates by itself.'],
        ['🧽 Cleaning done', 'Customers → find the customer → “Cleaned” on the unit. Next cleaning (6 months) is automatic.'],
        ['📄 Quotation', 'Quotes & Invoices → New quotation. Add items from stock (price fills in), save, then Print / PDF and send to the customer.'],
        ['🧾 Invoice', 'Quotes & Invoices → New invoice (or open a quotation → Make invoice). Save & print / PDF. It can add itself to Money so payments are tracked.'],
        ['💬 Ask GPT', 'Bottom middle button. Ask in English, Tagalog, Kapampangan or Korean. Wrong answer? Tap 👎 and upload the right info in Materials for AI.'],
        ['🖨️ Service report / Start-up form', 'Open a job → Service report or Start-up report. Customer, model and technician are filled in.'],
        ['📊 LG monthly report', 'More → LG Monthly Report → choose the month → Print / PDF.'],
        ['✅ To do (Home)', 'Home shows what needs attention: old jobs to update, overdue invoices, quotations to follow up, customers to book for cleaning.'],
        ['📷 Job photos', 'Open a job → Add photos. They are saved in Google Drive, one folder per job.'],
        ['❓ Mistake?', 'Jobs, quotations and invoices: open and fix. Stock in / out: record the opposite (IN 1 cancels a wrong OUT 1). Wrong payment: tell Jheena or Sir Kim to fix it in the Google Sheet.']]
        .map(x => `<div class="item" style="align-items:flex-start"><span class="grow"><div class="t">${x[0]}</div><div class="s" style="white-space:normal">${x[1]}</div></span></div>`).join('')}
    </div></div>`;

  // ───────── sheets (forms) ─────────
  function openSheet(title, body, foot, onOpen) {
    closeSheet();
    const v = document.createElement('div');
    v.className = 'veil';
    v.innerHTML = `<div class="sheet" role="dialog" aria-label="${esc(title)}"><div class="sheet-h"><h2>${esc(title)}</h2><button class="iconbtn" data-act="close" aria-label="Close">${ic('x')}</button></div>
      <div class="sheet-b">${body}</div>${foot ? `<div class="sheet-f">${foot}</div>` : ''}</div>`;
    v.addEventListener('mousedown', e => { if (e.target === v) closeSheet(); });
    document.body.appendChild(v);
    document.body.style.overflow = 'hidden';
    if (onOpen) onOpen(v);
    return v;
  }
  function closeSheet() { $$('.veil').forEach(v => v.remove()); document.body.style.overflow = ''; }

  function picker(input, box, search, choose) {
    let opts = [];
    const show = () => {
      opts = search(input.value);
      if (!opts.length) { box.classList.add('hidden'); return; }
      box.innerHTML = opts.map((o, i) => `<button type="button" data-i="${i}"><div>${esc(o.t)}</div>${o.s ? `<div class="s">${esc(o.s)}</div>` : ''}</button>`).join('');
      box.classList.remove('hidden');
    };
    input.addEventListener('input', show);
    input.addEventListener('focus', show);
    input.addEventListener('blur', () => setTimeout(() => box.classList.add('hidden'), 180));
    box.addEventListener('mousedown', e => e.preventDefault());
    box.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; choose(opts[+b.dataset.i]); box.classList.add('hidden'); });
  }

  const field = (label, html, hint) => `<div class="f"><label>${label}</label>${html}${hint ? `<div class="hint">${hint}</div>` : ''}</div>`;
  const choice = (name, vals, cur, cls) => `<div class="choice ${cls || ''}">${vals.map(v => `<label><input type="radio" name="${name}" value="${esc(v)}" ${v === cur ? 'checked' : ''}><span>${esc(v)}</span></label>`).join('')}</div>`;
  const techs = () => Array.from(new Set((D().schedule || []).map(j => j.tech).filter(Boolean)));
  const custNames = () => Array.from(custGroups().keys());
  const dl = (id, arr) => `<datalist id="${id}">${arr.slice(0, 400).map(x => `<option value="${esc(x)}">`).join('')}</datalist>`;

  function jobForm(j, preset) {
    j = j || {};
    preset = preset || {};
    const jobs = D().jobs || ['Install', 'Service (AS)', 'Cleaning', 'Survey', 'Delivery', 'Pull-out', 'Meeting', 'Other'];
    const pend = j.r ? j.status === 'Pending' : !!preset.pending;
    return `<form id="fjob">
      <label class="row pendbox"><input type="checkbox" name="pending" value="1" ${pend ? 'checked' : ''}> <span><b>Pending — no date yet</b><br><span class="muted small">Waiting for parts / customer. Set the date later.</span></span></label>
      <div class="f2">${field('Date' + (pend ? '' : ' *'), `<input type="date" name="date" value="${esc(j.r ? (j.date || '') : pend ? '' : (preset.date || today()))}">`)}
        ${field('Time', `<input name="time" placeholder="e.g. 9:00 AM" value="${esc(j.time || '')}" list="dltime">`)}</div>
      ${dl('dltime', ['8:00 AM', '9:00 AM', '10:00 AM', '11:00 AM', '1:00 PM', '2:00 PM', '3:00 PM', '4:00 PM'])}
      ${field('Job *', choice('job', jobs, j.job || preset.job || (pend ? 'Service (AS)' : 'Install')))}
      ${field('Customer *', `<input name="customer" required list="dlcust" autocomplete="off" value="${esc(j.customer || preset.cust || '')}" placeholder="Customer name">`)}
      ${dl('dlcust', custNames())}
      ${j.r ? '' : field('Complain / request', `<input name="comp" list="dlcomp0" placeholder="e.g. Water leaking, Not cooling, Cleaning">`, 'Saved in Notes as “Complain: …”. You can leave it empty.') + dl('dlcomp0', ['Cleaning', 'Water Leaking', 'Not Cooling', 'Not Working', 'Noisy', 'Error code'])}
      ${field('Location', `<input name="location" value="${esc(j.location || '')}" placeholder="Address / building / room">`)}
      ${field('Units / model', `<input name="units" value="${esc(j.units || '')}" placeholder="e.g. 2 × HSN12ISB 1.5hp">`)}
      ${field('Technician', `<input name="tech" list="dltech" value="${esc(j.tech || '')}">`)}${dl('dltech', techs())}
      ${field('Notes', `<textarea name="notes" placeholder="Contact person, special request…">${esc(j.notes || '')}</textarea>`)}
      ${field('Charge to customer (₱)', `<input name="charge" inputmode="decimal" placeholder="e.g. 1500" value="${esc(j.charge > 0 ? j.charge : '')}">`, 'For service / cleaning SOA. You can leave it empty and add it later.')}
    </form>`;
  }
  /** Pending tick ↔ date box */
  function bindJobForm(v) {
    const cb = $('input[name=pending]', v), dt = $('input[name=date]', v);
    if (!cb || !dt) return;
    const lab = () => { const l = dt.closest('.f') && $('label', dt.closest('.f')); if (l) l.textContent = tr(cb.checked ? 'Date' : 'Date *'); };
    cb.addEventListener('change', () => { if (cb.checked) dt.value = ''; else if (!dt.value) dt.value = S.editJob && S.editJob.date ? S.editJob.date : today(); lab(); });
    dt.addEventListener('change', () => { if (dt.value && cb.checked && !(S.editJob && S.editJob.status === 'Pending' && S.editJob.date)) { cb.checked = false; lab(); } });
  }
  const chargeVal = v => { const s = String(v || '').replace(/[₱,\s]/g, ''); return s === '' ? '' : (isNaN(+s) || +s < 0 ? null : String(+s)); };
  const formData = id => { const o = {}; new FormData($(id)).forEach((v, k) => { o[k] = String(v).trim(); }); return o; };

  function moveForm(kind, item, dir) {
    const list = stockList(kind);
    return `<form id="fmove">
      ${field('What?', `<div class="seg" style="width:100%"><button type="button" style="flex:1" class="${kind === 'unit' ? 'on' : ''}" data-act="moveKind" data-kind="unit">Aircon unit</button><button type="button" style="flex:1" class="${kind === 'part' ? 'on' : ''}" data-act="moveKind" data-kind="part">Part</button></div>`)}
      <div class="f pick"><label>${kind === 'part' ? 'Part' : 'Model'} *</label><input id="m_item" autocomplete="off" placeholder="Type to search…" value="${esc(item || '')}"><div class="pick-list hidden" id="m_pick"></div><div class="hint" id="m_now">${item ? 'In stock now: ' + ((list.find(x => x.item === item) || {}).now ?? '?') : ''}</div></div>
      <div id="m_new" class="hidden" style="margin:-4px 0 12px;padding:10px 12px;border-radius:10px;background:#fff7e6;border:1px solid #f5d08a">
        <div class="small" style="margin-bottom:8px"><b>New ${kind === 'part' ? 'part' : 'model'}</b> — not in the stock list yet. It will be added when you save.</div>
        ${kind === 'part' ? `<div class="f2">${field('Part no.', '<input name="npn" autocapitalize="characters">')}${field('Group', `<input name="ngroup" list="dlgrp3">`)}</div>${dl('dlgrp3', Array.from(new Set(list.map(x => x.group).filter(Boolean))))}`
          : `<div class="f2">${field('Type', `<input name="ntype" list="dltype3" placeholder="e.g. Split Type">`)}${field('HP', '<input name="nhp" placeholder="e.g. 1hp">')}</div>${dl('dltype3', Array.from(new Set(list.map(x => x.type).filter(Boolean))))}`}
      </div>
      ${field('IN or OUT *', choice('dir', ['IN', 'OUT'], dir || '', 'inout'), 'IN = came in (delivery from supplier) · OUT = went out (installed / sold / used)')}
      <div class="f2">${field('Qty *', `<input name="qty" inputmode="numeric" value="1" required>`)}${field('Date', `<input type="date" name="date" value="${today()}">`)}</div>
      ${field('Customer / supplier', `<input name="party" list="dlcust2" autocomplete="off">`)}${dl('dlcust2', custNames())}
      ${field('PO / invoice #', `<input name="ref">`)}
      <div class="f2">${field(kind === 'part' ? 'LG cost each (₱)' : 'Cost each (₱)', `<input name="cost" id="m_cost" inputmode="decimal" placeholder="our price">`)}${field(kind === 'part' ? 'Customer price each (₱)' : 'SRP each (₱)', `<input name="price" id="m_price" inputmode="decimal" placeholder="customer price">`)}</div>
      <label class="row small hidden" id="m_upd" style="gap:8px;margin:-4px 0 12px;align-items:flex-start"><input type="checkbox" name="setPrice" value="1" checked style="width:20px;height:20px;flex:none"><span id="m_updt"></span></label>
      ${field('Notes', `<input name="notes">`)}
    </form>`;
  }
  /** typed name not in the stock list → show the "new model" box */
  function moveNew(v) {
    const typed = $('#m_item', v).value.trim(), known = stockList(S.mv.kind).find(x => lc(x.item) === lc(typed));
    if (known && !S.mv.item) { S.mv.item = known.item; $('#m_now', v).textContent = 'In stock now: ' + known.now; movePrice(v, known, true); }
    const isNew = !!typed && !known;
    $('#m_new', v).classList.toggle('hidden', !isNew);
    if (isNew) $('#m_now', v).textContent = '';
    return isNew;
  }
  /** price boxes: fill with the model's price; on IN, if changed, offer to update the price list */
  function movePrice(v, x, fill) {
    const kind = S.mv.kind, pk = kind === 'part' ? 'price' : 'srp';
    const c = $('#m_cost', v), p = $('#m_price', v);
    if (fill) { c.value = x && x.cost != null ? x.cost : ''; p.value = x && x[pk] != null ? x[pk] : ''; }
    const dir = ($('input[name=dir]:checked', v) || {}).value || '';
    const num = el => { const t = el.value.replace(/[₱,\s]/g, ''); return t === '' || isNaN(+t) ? null : +t; };
    const diff = x && dir === 'IN' && ((num(c) !== null && num(c) !== x.cost) || (num(p) !== null && num(p) !== x[pk]));
    $('#m_upd', v).classList.toggle('hidden', !diff);
    if (diff) $('#m_updt', v).textContent = `Also change the price list to this (now: cost ${x.cost != null ? peso(x.cost, 0) : '—'} / ${kind === 'part' ? 'price' : 'SRP'} ${x[pk] != null ? peso(x[pk], 0) : '—'})`;
  }
  function openMove(kind, item, dir) {
    S.mv = {kind, item: item || ''};
    openSheet(kind === 'part' ? 'Part in / out' : 'Unit in / out', moveForm(kind, item, dir),
      `<button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="saveMove">Save</button>`, bindMove);
  }
  function bindMove(v) {
    const kind = S.mv.kind;
    picker($('#m_item', v), $('#m_pick', v), q => {
      q = lc(q);
      const typed = $('#m_item', v).value.trim();
      const hits = stockList(kind).filter(x => !q || modelHit([x.item, x.type, x.hp, x.pn, x.group].join(' '), q)).slice(0, 40)
        .map(x => ({t: x.item, s: [kind === 'part' ? x.pn || x.group : x.type, x.hp, 'stock ' + x.now, x.cost ? (kind === 'part' ? 'LG ' + peso(x.cost) : 'cost ' + peso(x.cost, 0)) : ''].filter(Boolean).join(' · '), v: x}));
      if (typed && !stockList(kind).some(x => lc(x.item) === lc(typed))) hits.push({t: '＋ Add new ' + (kind === 'part' ? 'part' : 'model') + ': ' + typed, s: 'Not in the list yet — it will be added when you save', v: null, add: typed});
      return hits;
    }, o => {
      if (o.add) { $('#m_item', v).value = o.add; S.mv.item = ''; moveNew(v); return; }
      $('#m_item', v).value = o.t; S.mv.item = o.t; $('#m_now', v).textContent = 'In stock now: ' + o.v.now; moveNew(v); movePrice(v, o.v, true);
    });
    $('#m_item', v).addEventListener('input', () => { S.mv.item = ''; movePrice(v, null, true); moveNew(v); });
    const cur = () => stockList(kind).find(x => x.item === S.mv.item);
    if (S.mv.item) movePrice(v, cur(), true);
    $('#fmove', v).addEventListener('input', e => { if (e.target.id !== 'm_item') movePrice(v, cur(), false); });
    $('#fmove', v).addEventListener('change', e => { if (e.target.name === 'dir') movePrice(v, cur(), false); });
  }

  function payForm(project) {
    const recs = (D().receivables || []).slice().sort((a, b) => (b.bal > 0) - (a.bal > 0) || a.project.localeCompare(b.project));
    return `<form id="fpay">
      ${field('Customer / project *', `<select name="project" required><option value="">Choose…</option>${recs.map(r => `<option value="${esc(r.project)}" ${r.project === project ? 'selected' : ''}>${esc(r.project)} — balance ${peso(r.bal)}</option>`).join('')}</select>`, 'Not in the list? Add it first with “New contract” in Money.')}
      <div class="f2">${field('Amount ₱ *', `<input name="amount" inputmode="decimal" required placeholder="0.00">`)}${field('Date', `<input type="date" name="date" value="${today()}">`)}</div>
      ${field('Method *', choice('method', D().methods || ['Cash', 'Bank', 'GCash', 'Check', 'Other'], 'Bank'))}
      ${field('Received by', `<input name="by" value="${esc(S.me ? S.me.name : '')}">`)}
      ${field('Notes', `<input name="notes" placeholder="OR #, check #, bank ref…">`)}
    </form>`;
  }

  function cleanForm() {
    return `<div class="f pick"><label>Find the customer or serial no.</label><input id="c_q" autocomplete="off" placeholder="Type name, place or SN…"><div class="pick-list hidden" id="c_pick"></div></div>
      <div id="c_sel" class="muted small">Then choose the unit.</div>
      ${field('Cleaning date', `<input type="date" id="c_date" value="${today()}">`)}`;
  }

  function installForm(cust) {
    const g = cust ? custGroups().get(cust) : null;
    return `<form id="finst">
      ${field('Customer *', `<input name="customer" required list="dlcust3" value="${esc(cust || '')}">`)}${dl('dlcust3', custNames())}
      <div class="f2">${field('Company / project', `<input name="company" value="${esc(g ? Array.from(g.co)[0] || '' : '')}">`)}${field('Location', `<input name="location" value="${esc(g ? Array.from(g.locs)[0] || '' : '')}">`)}</div>
      ${field('Model *', `<input name="model" required list="dlmodel" placeholder="e.g. HSN12ISB/HSU12ISB">`)}${dl('dlmodel', (D().units || []).map(u => u.item))}
      <div class="f2">${field('Description', `<input name="desc" placeholder="e.g. 1.5hp Split Type">`)}${field('Qty', `<input name="qty" inputmode="numeric" value="1">`)}</div>
      <div class="f2">${field('Indoor SN', `<input name="isn" autocapitalize="characters">`)}${field('Outdoor SN', `<input name="osn" autocapitalize="characters">`)}</div>
      <div class="f2">${field('Installed', `<input type="date" name="installed" value="${today()}">`)}${field('Start-up', `<input type="date" name="startup">`)}</div>
      <div class="f2">${field('Invoice date', `<input type="date" name="invoiceDate">`)}${field('Invoice name', `<input name="invoiceName">`)}</div>
      ${field('Remarks', `<input name="remarks">`)}
      <p class="hint">If this unit came from stock, also record it as OUT in Unit in / out.</p>
    </form>`;
  }

  function jobSheet(j) {
    const k = jobKey(j.job);
    openSheet(j.customer, `
      <div class="row" style="margin-bottom:12px"><span class="jt j-${k}">${esc(j.job)}</span><span class="pill p-${esc(j.status)}">${esc(j.status)}</span></div>
      <dl class="kv"><dt>When</dt><dd>${j.date ? esc(fmtLong(j.date)) : `<b>${esc(tr('No date yet (Pending)'))}</b>`}${j.time ? ' · ' + esc(j.time) : ''}</dd>
        ${j.location ? `<dt>Location</dt><dd>${esc(j.location)}</dd>` : ''}${j.units ? `<dt>Units</dt><dd>${esc(j.units)}</dd>` : ''}
        ${j.tech ? `<dt>Technician</dt><dd>${esc(j.tech)}</dd>` : ''}${j.notes ? `<dt>Notes</dt><dd>${esc(j.notes)}</dd>` : ''}${j.by ? `<dt>Added by</dt><dd>${esc(j.by)}</dd>` : ''}</dl>
      <div class="f"><label>Change status</label><div class="choice">${(D().statuses || ['Scheduled', 'Confirmed', 'Done', 'Moved', 'Cancelled']).map(s => `<label><input type="radio" name="st" value="${s}" ${s === j.status ? 'checked' : ''} data-act="jobStatus" data-r="${j.r}"><span>${s === 'Done' ? '✅ ' : s === 'Cancelled' ? '✖ ' : ''}${s}</span></label>`).join('')}</div></div>
      ${j.status === 'Pending' ? `<div class="btns" style="margin-bottom:12px"><button class="btn primary" data-act="jobEdit" data-r="${j.r}">📅 Set the date</button></div>` : ''}
      ${billHtml(j)}
      <div class="f"><label>Photos</label><div class="btns">
        <label class="btn" style="cursor:pointer">${ic('camera')} Add photos<input type="file" accept="image/*" multiple hidden data-photo="${j.r}"></label>
        ${j.photos ? `<a class="btn" href="${esc(j.photos)}" target="_blank" rel="noopener">${ic('sheet')} Open photos</a>` : ''}</div>
        <div class="hint" id="photoMsg">Photos are saved in Google Drive, one folder per job.</div></div>
      <div class="btns">${j.status !== 'Done' ? `<button class="btn primary" data-act="jobDoneOpen" data-r="${j.r}">✅ Done + work done</button>` : ''}
        ${j.status !== 'Done' && j.status !== 'Cancelled' && j.status !== 'Pending' ? `<button class="btn" data-act="jobMoveOpen" data-r="${j.r}">📅 Move / continue another day</button>` : ''}
        <button class="btn" data-act="jobEdit" data-r="${j.r}">${ic('edit')} Edit</button>
        ${j.location ? `<a class="btn" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(j.location)}" target="_blank" rel="noopener">${ic('pin')} Map</a>` : ''}
        <button class="btn" data-act="quoteFor" data-cust="${esc(j.customer)}">${ic('doc')} Quotation</button>
        <button class="btn" data-act="printForm" data-f="service" data-r="${j.r}">${ic('print')} Service report</button>
        <button class="btn" data-act="printForm" data-f="startup" data-r="${j.r}">${ic('print')} Start-up report</button>
        <button class="btn" data-go="cust/${encodeURIComponent(j.customer)}">${ic('users')} Customer</button></div>`);
  }

  function billHtml(j) {
    if (!isSvc(j) && !(j.charge > 0) && !j.pay) return '';
    const st = jPay(j), bal = jBal(j);
    return `<div class="f"><label>Billing (Service SOA)</label>
      ${j.charge > 0 ? `<dl class="kv"><dt>Charge</dt><dd>${peso(j.charge)}</dd><dt>Paid</dt><dd>${peso(j.paid || 0)}${j.paidDate ? ' · ' + esc(fmtD(j.paidDate, {year: 'numeric'})) : ''}</dd>
        <dt>Balance</dt><dd class="big">${peso(bal)}</dd>${j.payRef ? `<dt>Ref</dt><dd>${esc(j.payRef)}</dd>` : ''}</dl>` : `<p class="small" style="margin:0 0 8px">${st === 'No charge' ? '✓ No charge (warranty / free)' : 'No charge set yet.'}</p>`}
      <div class="btns">${st ? `<span class="pill p-${esc(st.replace(/\s/g, ''))}">${esc(st)}</span>` : ''}
        <button class="btn sm" data-act="jobChargeOpen" data-r="${j.r}">${ic('edit')} ${j.charge > 0 ? 'Change charge' : 'Set charge'}</button>
        ${j.charge > 0 && bal > 0 ? `<button class="btn primary sm" data-act="jobPayOpen" data-r="${j.r}">${ic('peso')} Payment received</button>` : ''}
        ${j.charge > 0 ? `<button class="btn sm" data-act="soaCust" data-cust="${esc(j.customer)}">${ic('print')} SOA</button>` : ''}</div></div>`;
  }
  const addNote = (old, add) => [String(old || '').trim(), add].filter(Boolean).join(' / ');
  /** Done → "Complain / Work Done" like Ladie writes it; Cleaning jobs can also mark the customer's units cleaned */
  const normName = x => lc(String(x || '')).replace(/[’'`.]/g, '').replace(/\b(restaurant|corp|corporation|inc|co|ltd|mr|ms|mrs|sir|the|and|of|philippines)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
  function guessCustomer(name) {
    const a = normName(name).split(' ').filter(w => w.length > 1);
    if (!a.length) return '';
    let best = '', score = 0;
    custGroups().forEach((g, k) => {
      const b = normName(k + ' ' + Array.from(g.co).join(' ')).split(' ');
      const hit = a.filter(w => b.includes(w)).length / a.length;
      if (hit > score) { score = hit; best = k; }
    });
    return score >= 0.6 ? best : '';
  }
  function cleanUnitsHtml(cust) {
    const g = custGroups().get(cust);
    if (!g) return cust ? '<div class="hint">No units found for this customer.</div>' : '';
    return `<div class="row" style="margin:4px 0 6px"><button type="button" class="btn" data-act="cuAll">Select all (${g.rows.length})</button></div>
      <div class="list">${g.rows.map(c => `<label class="item" style="cursor:pointer"><input type="checkbox" name="cu" value="${c.r}" style="width:20px;height:20px;margin-right:10px">
        <span class="grow"><div class="t small">${esc([c.m, c.d].filter(Boolean).join(' · '))}</div><div class="s">${esc([c.l, c.isn ? 'SN ' + c.isn : '', c.lc ? 'last cleaned ' + c.lc : ''].filter(Boolean).join(' · '))}</div></span></label>`).join('')}</div>`;
  }
  function jobDoneSheet(j) {
    S.doneJob = j;
    const isClean = /clean/i.test(j.job || '');
    const guess = isClean ? guessCustomer(j.customer) : '';
    // already moved to another day → the new job is the one to mark Done (else the customer is charged twice)
    const mvTo = ((j.notes || '').match(/Moved to \d{4}-\d{2}-\d{2}/g) || []).pop();
    const moved = j.status === 'Moved' || !!mvTo;
    openSheet('Job done', `<form id="fdone">
      <p class="small" style="margin:0 0 10px">${esc(j.customer)} · ${esc(j.date ? fmtLong(j.date) : fmtLong(today()))}${j.job ? ' · ' + esc(j.job) : ''}</p>
      ${moved ? `<div style="background:#fff4e5;border:1px solid #f0b46a;border-radius:10px;padding:10px;margin:0 0 10px"><b>⚠️ This job was already moved to another day.</b>${mvTo ? `<div class="small" style="margin:4px 0">${esc(mvTo)}</div>` : ''}<div class="small">Open the job on the new date and mark that one Done — or the customer is charged twice.</div></div>` : ''}
      ${/complain|request/i.test(j.notes || '') ? '' : field('Complain / request', `<input name="comp" list="dlcomp" placeholder="e.g. Water leaking, Not cooling, Cleaning">`) + dl('dlcomp', ['Cleaning', 'Water Leaking', 'Not Cooling', 'Not Working', 'Noisy', 'Error code'])}
      ${field('Work done', `<textarea name="work" placeholder="e.g. General cleaning 3 units ceiling suspended · Flush out drain"></textarea>`, 'Saved in Notes as “Complain: … / Work Done: …”. You can leave it empty.')}
      ${isSvc(j) && !(j.charge > 0) ? field('Charge to customer (₱)', `<input name="charge" inputmode="decimal" placeholder="e.g. 1500 (empty = later)">`, 'Goes to Service SOA (unpaid list). Leave empty if you don’t know yet.') : ''}
      ${isClean ? `<div class="f"><label>Units cleaned (sets the next cleaning date)</label>
        <input id="cu_cust" list="dlcust4" autocomplete="off" value="${esc(guess)}" placeholder="Customer in the customer list">${dl('dlcust4', custNames())}
        <div id="cu_list" style="margin-top:8px">${cleanUnitsHtml(guess)}</div></div>` : ''}
    </form>`, `<button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="saveJobDone">✅ Save as Done</button>`, v => {
      const inp = $('#cu_cust', v);
      if (inp) inp.addEventListener('change', () => { $('#cu_list', v).innerHTML = cleanUnitsHtml(inp.value.trim()); });
    });
  }
  /** Moved → old job becomes "Moved", a new job is made on the new date (e.g. backjob → resched for cleaning) */
  function jobMoveSheet(j) {
    S.moveJob = j;
    const jobs = D().jobs || ['Install', 'Service (AS)', 'Cleaning', 'Survey', 'Delivery', 'Pull-out', 'Meeting', 'Other'];
    openSheet('Move to another day', `<form id="fmovejob">
      <p class="small" style="margin:0 0 10px">${esc(j.customer)} · ${esc(fmtLong(j.date))}${j.time ? ' · ' + esc(j.time) : ''}</p>
      <div class="f2">${field('New date *', `<input type="date" name="date" required value="${addDays(j.date > today() ? j.date : today(), 1)}">`)}
        ${field('Time', `<input name="time" placeholder="e.g. 9:00 AM" list="dltime2" value="${esc(j.time || '')}">`)}</div>
      ${dl('dltime2', ['8:00 AM', '8:30 AM', '9:00 AM', '10:00 AM', '11:00 AM', '1:00 PM', '1:30 PM', '2:00 PM', '3:00 PM', '4:00 PM'])}
      ${field('Job on the new day', choice('job', jobs, j.job || 'Cleaning'))}
      ${field('Why moved', `<input name="why" list="dlwhy" placeholder="e.g. Backjob, customer not available">`)}${dl('dlwhy', ['Continue cleaning', 'Continue work', 'Backjob', 'Customer not available', 'Rain', 'No parts yet', 'Technician not available'])}
      ${field('Technician', `<input name="tech" list="dltech2" value="${esc(j.tech || '')}">`)}${dl('dltech2', techs())}
      ${field('Notes for the new job', `<textarea name="notes"></textarea>`)}
      <p class="hint">The old job is marked “Moved” and a new job is added on the new date (same customer, location and units).</p>
    </form>`, `<button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="saveJobMove">Move</button>`);
  }

  function arSheet(r) {
    const pays = (D().payments || []).filter(p => p.project === r.project);
    openSheet(r.project, `
      <dl class="kv"><dt>Balance now</dt><dd class="big">${peso(r.bal)}</dd><dt>Status</dt><dd><span class="pill p-${esc(r.status)}">${esc(r.status)}</span></dd>
        <dt>Contract</dt><dd>${esc(/^-?[\d.]+$/.test(String(r.contract)) ? money(r.contract) : (r.contract || '—'))}</dd><dt>Balance Nov 12</dt><dd>${peso(r.bal0)}</dd><dt>Paid since</dt><dd>${peso(r.paid)}</dd>
        ${r.ref ? `<dt>Ref</dt><dd>${esc(r.ref)}</dd>` : ''}${r.remarks ? `<dt>Remarks</dt><dd>${esc(r.remarks)}</dd>` : ''}</dl>
      <h2 style="margin-bottom:6px">Payments</h2><div class="list">${pays.map(p => `<div class="item"><span class="grow"><div class="t small">${esc(fmtD(p.date, {year: 'numeric'}))} · ${esc(p.method)}</div><div class="s">${esc([p.by, p.notes].filter(Boolean).join(' · '))}</div></span><span class="r num" style="font-weight:800;color:var(--green)">${peso(p.amount)}</span></div>`).join('') || '<div class="empty">No payments recorded since Nov 12</div>'}</div>`,
      `<button class="btn" data-act="soa" data-r="${r.r}">${ic('print')} Statement</button><button class="btn primary" data-act="pay" data-p="${esc(r.project)}">${ic('peso')} Payment received</button>`);
  }

  // ───────── printing ─────────
  const CO = {name: 'Brizair Corp.', tag: 'Authorized Seller, Installer and Service Center',
    addr: 'Bldg 7256 Unit A-2 CM Recto Avenue, Clark Freeport Zone, Pampanga',
    tel: 'Tel: (045) 499-8061 · Globe: 0927-584-4545 · Smart: 0928-343-4923', email: 'brizair.corp@gmail.com'};
  const letterhead = right => `<div class="lh"><img src="lg-logo.png" alt="LG"><div class="co"><b>${CO.name}</b><br>${CO.tag}<br><span class="tiny">${CO.addr}</span></div>
    <div class="ct">${right || `${CO.tel.split(' · ').join('<br>')}<br>${CO.email}`}</div></div>`;
  function printHtml(html, landscape) {
    const p = $('#print');
    p.innerHTML = html + `<style>@page{size:${landscape ? 'A4 landscape' : 'A4'};margin:${landscape ? '8mm' : '12mm'}}</style>`;
    document.body.classList.add('printing');
    const imgs = $$('img', p).filter(i => !i.complete);
    const go = () => { setTimeout(() => { window.print(); }, 50); };
    if (imgs.length) { let n = imgs.length; imgs.forEach(i => { i.onload = i.onerror = () => { if (--n === 0) go(); }; }); } else go();
  }
  window.addEventListener('afterprint', () => { document.body.classList.remove('printing'); });

  const QF_TERMS = [
    ['DELIVERY PERIOD', ['For items currently out of stock, delivery shall be within a maximum lead time of sixty (60) days, subject to stock availability and supplier confirmation.']],
    ['WARRANTY', ['<b>CAC:</b> 1 year for parts and services · 5 years for Compressor &nbsp;/&nbsp; <b>RAC:</b> 1 year for parts and services · 3 years for PCB (ISB Models) · 10 years for Compressor']],
    ['WARRANTY EXCLUSIONS', ['<i>Warranty coverage excludes the following:</i>',
      'Product failure or damage resulting from power failures, power interruptions, or inadequate electrical supply.',
      'Damage caused by natural disasters or force majeure, including lightning, flooding, earthquakes, strong winds, and fire.',
      'Defects or damage resulting from abnormal use, misuse, abuse, unauthorized modification, alteration or blown fuses caused by improper use or electrical conditions.',
      'Tampering with or removal of the product\'s serial number.',
      'Units installed or serviced by personnel not authorized by LG Electronics Philippines (LGEPH).',
      'Damage caused by exposure to highly corrosive environments or the entry of insects, vermin or foreign objects into the product.']],
    ['EXCLUSIONS & ADDITIONAL WORK', ['Masonry, Civil, Plastering, and other structural works.', 'Floor Drain Installation.',
      'Electrical supply, wiring, and circuit breakers, unless specifically included in the proposal.',
      'Permits, signed and sealed engineering plans, and other statutory requirements.',
      'Water pumps and other accessories not supplied with the unit, unless specifically included in the proposal.', 'Routine air-conditioning cleaning.',
      'Extended refrigerant piping, additional insulation, drain piping, and electrical cables beyond the quoted allowance.',
      'Any repair or replacement of damaged copper piping occurring during the waiting period shall be subject to additional charges.',
      'Any adjustment, dismantling, transfer, or relocation of units after installation has been completed shall be charged separately.',
      '<b>Any additional work or materials not included in the quoted scope shall be subject to separate pricing and approval.</b>']],
    ['PAYMENT TERMS', ['<b>Payment Schedule:</b> 50% DP upon order confirmation · 30% upon delivery of the unit · 20% upon completion of installation',
      '<b>Mode of Payment:</b> CASH / CHECK &nbsp; · &nbsp; Check Payable to: <b>BRIZAIR CORP.</b>']]];
  // letterhead + signatures exactly as in Ladie's Excel forms (Dec 18) — signature pictures are not used (public website)
  const bzHead = () => `<div class="qf-head"><div class="qf-logo"><img src="lg-logo.png" alt="LG"><div>Authorized Dealer &amp; Service Center</div></div>
        <div class="qf-co"><div class="qf-name">Brizair Corp.</div>
          <div>Bldg. 7256 Unit A-2 CM Recto Highway, Civil Aviation Complex, Clark Freeport Zone, Pamp.</div>
          <div>Email Add: brizair.corp@gmail.com</div><div>www.facebook.com/brizair.corp</div>
          <div>Tel No: (045) 499-8061 / (Globe) 0927-584-4545 / (Smart) 0928-343-4923</div></div></div>`;
  const SIGN_SVC = [['PREPARED BY:', 'Ladie Lyn Salamat', 'Admin Officer'], ['CHECKED BY:', 'Ms. Jheena Calma', 'Acct. Dept.'], ['APPROVED BY:', 'Mr Bryan Kim', 'General Manager / CFO']];
  const bzSign = (who, conform) => `<div class="qf-sign${conform ? '' : ' n3'}">${who.map(w => `<div><b>${w[0]}</b><span class="ln"></span>${w[1]}<br>${w[2]}</div>`).join('')}${conform ? `<div><b>${conform}</b><span class="ln"></span></div>` : ''}</div>`;
  const fmtFull = iso => iso ? dObj(iso).toLocaleDateString('en-US', {timeZone: 'UTC', month: 'long', day: 'numeric', year: 'numeric'}) : '';
  const qWho = q => [q.attn ? '<b>Attn:</b> ' + esc(q.attn) : '', q.phone ? '<b>Tel:</b> ' + esc(q.phone) : '', q.email ? '<b>Email:</b> ' + esc(q.email) : ''].filter(Boolean).join(' &nbsp; ');
  const qfTo = (date, to, addr, right, extra) => `<table class="noline qf-to qf-dta">
        <tr><td class="k">Date:</td><td><b>${esc(fmtFull(date))}</b></td><td class="qf-r">${right || ''}</td></tr>
        <tr><td class="k">To:</td><td colspan="2"><b>${to}</b></td></tr>
        <tr><td class="k">Address:</td><td colspan="2">${esc(addr || '')}${extra ? '<br>' + extra : ''}</td></tr></table>`;
  /** grand total rows under an item table (no borders, red like the Excel GRAND TOTAL) */
  const gtRows = (span, after, rows) => rows.map(r => `<tr class="qf-gt${r[2] ? ' ' + r[2] : ''}"><td colspan="${span}" class="r">${r[0]}</td><td class="r gtv">${r[1]}</td>${after ? `<td colspan="${after}"></td>` : ''}</tr>`).join('');

  /** AFTER-SERVICE QUOTATION and QUOTATION FOR AIRCON PARTS — Ladie's two Excel forms */
  function svcQuoteDoc(q, F) {
    const c = qCalc(q), P = F === 'parts', none = q.vat === 'none';
    const n = v => (v === '' || v == null || isNaN(+v)) ? '' : money(v);
    const head = P ? ['Model', 'PART #', 'PARTS DESCRIPTION', 'Qty', 'Unit Price', 'Total Price', 'REMARKS'] : ['Model', 'ACU LOCATION', 'Description', 'Qty', 'Price', 'Total Price', 'REMARKS'];
    const sums = [];
    if (c.disc || q.vat === 'add') sums.push(['Subtotal', money(c.sub), 'sub']);
    if (c.disc) sums.push(['Less: discount', '(' + money(c.disc) + ')', 'sub']);
    if (q.vat === 'add') sums.push(['Add: 12% VAT', money(c.vat), 'sub']);
    sums.push([q.vat === 'none' ? 'GRAND TOTAL:' : 'GRAND TOTAL (VAT inclusive):', money(c.total)]);
    const kv = rows => `<table class="noline qf-kv">${rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('')}</table>`;
    return `<div class="doc qf">${bzHead()}
      <div class="qf-title${P ? ' sm' : ''}">${P ? 'QUOTATION FOR AIRCON PARTS' : 'AFTER-SERVICE QUOTATION'}</div>
      ${qfTo(q.date, esc(q.customer) + (q.company && q.company !== q.customer ? ' / ' + esc(q.company) : ''), q.address, `<b>Quotation No.:</b> ${esc(q.no || '(draft)')}`, qWho(q))}
      <p class="qf-p"><b>Dear Sir/Madam,</b></p>
      <p class="qf-p"><b>We are pleased to submit our formal quotation as detailed below:</b></p>
      <table class="qf-items qf-svc${P ? ' parts' : ''}"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead>
      <tbody>${q.items.map(it => `<tr><td class="c">${esc(it.model || '')}</td><td class="c">${esc((P ? it.pn : it.loc) || '')}</td><td class="c">${esc(it.desc || '')}</td><td class="c">${esc(it.qty)}</td>
          <td class="r">${n(it.price)}</td><td class="r">${money((+it.qty || 0) * (+it.price || 0))}</td><td>${esc(it.rem || '')}</td></tr>`).join('')}
        ${gtRows(5, 1, sums)}</tbody></table>
      ${q.terms ? `<p class="qf-notes"><b>Notes:</b><br>${esc(q.terms).replace(/\n/g, '<br>')}</p>` : ''}
      ${P ? `<div class="qf-th mt8">TERMS AND CONDITIONS:</div>
      <p class="qf-p"><b>NO WARRANTY for purchased parts</b></p>
      <p class="qf-p"><b>Delivery Terms for Parts Order:</b></p>
      <p class="qf-p"><b>Parts with Stocks: Estimated Delivery within 3-5 Business Days</b><br><b>No Stocks (Back Order): Estimated delivery within 30-45 days, subject to supplier lead times and availability</b></p>
      ${kv([['Price Validity:', '<b>Seven (7) Days</b>'], ['Mode of Payment:', '<b>Cash / Check</b>'], ['Check Payable to:', '<b>Brizair Corp.</b>'], ['Payment Term:', '<b>50% Downpayment, 50% upon Delivery or Pick up</b>'],
        ['<b>Please Note:</b>', 'Prices and Stock Availability are subject to change without prior notice' + (none ? '<br>All prices quoted are exclusive of VAT' : '')]])}`
      : `<p class="qf-p mt8"><b>We trust that our quotation meets your requirements and look forward to your favorable response</b></p>
      ${kv([['<b>Price Validity:</b>', 'This quotation is valid for seven (7) calendar days from the date of issue'], ['<b>Mode of Payment:</b>', 'Cash or Check'], ['<b>Check Payable to:</b>', 'Brizair Corp.'],
        ['<b>Payment Term:</b>', '50% upon confirmation, 50% upon delivery or completion of service']])}
      <div class="qf-sec"><b>Warranty Terms:</b><ul><li>Five (5)-day warranty from service completion applies to labor and replaced parts, covering defects related to the repair work performed.</li>
        <li>Warranty coverage on parts is subject to the cause of the defect.</li><li>Damages arising from natural disasters, electrical faults, corrosion, insect damage or other excluded causes are not covered under this warranty.</li></ul></div>
      <div class="qf-sec"><b>Remarks:</b><ul><li>Any services not included in this quotation will be charged separately, subject to your approval.</li>${none ? '<li>All prices quoted are exclusive of VAT</li>' : ''}</ul></div>`}
      <p class="qf-p mt8"><b>For further inquiries, please feel free to contact our office</b></p>
      ${bzSign(SIGN_SVC, 'CONFORM BY:')}</div>`;
  }

  function quoteDoc(q) {
    if (q.type === 'invoice') return invoiceDoc(q);
    if (qForm(q) !== 'acu') return svcQuoteDoc(q, qForm(q));
    const c = qCalc(q), m = v => (v === '' || v == null || isNaN(+v) || +v === 0) ? '' : money(v);
    const totalLabel = q.vat === 'none' ? 'TOTAL QUOTED PRICE (PHP)' : 'TOTAL QUOTED PRICE (PHP) — VAT INCLUSIVE';
    const showSub = c.disc || q.vat === 'add';
    const who = qWho(q);
    return `<div class="doc qf">${bzHead()}
      <table class="noline qf-to">
        <tr><td><b>Customer / Company Name:</b> ${esc(q.customer)}${q.company && q.company !== q.customer ? ' / ' + esc(q.company) : ''}</td><td class="qf-r"><b>Date:</b> ${esc(fmtMDY(q.date))}</td></tr>
        <tr><td><b>Project Site:</b> ${esc(q.project || '')}</td><td class="qf-r"><b>Valid until:</b> ${q.validUntil ? esc(fmtMDY(q.validUntil)) : q.valid ? esc(q.valid) : ''}</td></tr>
        <tr><td><b>Address:</b> ${esc(q.address || '')}${who ? '<br>' + who : ''}</td><td class="qf-r"><b>Quotation No.:</b> ${esc(q.no || '(draft)')}</td></tr></table>
      <div class="qf-title">QUOTATION</div>
      <p class="qf-intro">We are pleased to present our quotation for your review and approval</p>
      <table class="qf-items"><thead><tr><th>Model</th><th>Description</th><th class="c">Qty.</th><th class="c">Unit</th><th class="r">SRP</th><th class="r">Unit price</th><th class="r">Amount</th></tr></thead>
      <tbody>${q.items.map(it => `<tr><td>${esc(it.model || '')}</td><td>${esc(it.desc || '')}</td><td class="c">${esc(it.qty)}</td><td class="c">${esc(it.unit || '')}</td>
          <td class="r">${m(it.srp)}</td><td class="r">${m(it.price)}</td><td class="r"><b>${money((+it.qty || 0) * (+it.price || 0))}</b></td></tr>`).join('')}
        ${showSub ? `<tr><td colspan="6" class="r">Subtotal</td><td class="r">${money(c.sub)}</td></tr>` : ''}
        ${c.disc ? `<tr><td colspan="6" class="r">Less: discount</td><td class="r">(${money(c.disc)})</td></tr>` : ''}
        ${q.vat === 'add' ? `<tr><td colspan="6" class="r">Add: 12% VAT</td><td class="r">${money(c.vat)}</td></tr>` : ''}
        ${gtRows(6, 0, [[totalLabel + (q.vat === 'incl' ? ' <span class="tiny">(VAT ' + money(c.vat) + ')</span>' : ''), money(c.total), 'blk']])}</tbody></table>
      ${q.terms ? `<p class="qf-notes"><b>Notes:</b><br>${esc(q.terms).replace(/\n/g, '<br>')}</p>` : ''}
      <div class="qf-terms"><div class="qf-th">TERMS AND CONDITIONS</div>
        ${QF_TERMS.concat(q.vat === 'none' ? [['REMARKS', ['<b>All prices quoted are exclusive of VAT</b>']]] : []).map(([h, xs]) => `<div class="qf-sec"><b>${h}</b><ul>${xs.map(x => /^<i>/.test(x) ? `<li class="nob">${x}</li>` : `<li>${x}</li>`).join('')}</ul></div>`).join('')}</div>
      <div class="qf-sign">
        <div><b>PREPARED BY:</b><span class="ln"></span><b>LADIE LYN SALAMAT</b><br>Admin Officer</div>
        <div><b>CHECKED BY:</b><span class="ln"></span><b>JHEENA CALMA</b><br>Accounting Officer</div>
        <div><b>APPROVED BY:</b><span class="ln"></span><b>MR. EUICHAN KIM</b><br>Corporate Treasurer</div>
        <div><b>CUSTOMER ACCEPTANCE</b><span class="ln"></span><b>DATE &amp; SIGNATURE OVER PRINTED NAME</b></div></div></div>`;
  }

  function invoiceDoc(q) {
    const c = qCalc(q), F = qForm(q);
    const idesc = it => F === 'as' ? [it.model, it.loc, it.desc].filter(Boolean).join(' – ') : F === 'parts' ? [it.desc, it.pn ? 'Part# ' + it.pn : '', it.model].filter(Boolean).join(' · ') : it.desc;
    return `<div class="doc">${letterhead()}
      <h3>INVOICE</h3>
      <table class="noline" style="margin-bottom:10px"><tr><td style="width:58%"><b>Bill to:</b> ${esc(q.customer)}${q.company && q.company !== q.customer ? '<br>' + esc(q.company) : ''}${q.address ? '<br>' + esc(q.address) : ''}
        ${q.tin ? '<br><b>TIN:</b> ' + esc(q.tin) : ''}${q.style ? '<br><b>Business style:</b> ' + esc(q.style) : ''}${q.attn ? '<br><b>Attn:</b> ' + esc(q.attn) : ''}${q.phone ? '<br><b>Tel:</b> ' + esc(q.phone) : ''}</td>
        <td><b>Invoice No.:</b> ${esc(q.no || '(draft)')}<br><b>Date:</b> ${esc(fmtMDY(q.date))}${q.due ? '<br><b>Due date:</b> ' + esc(fmtMDY(q.due)) : ''}${q.termsShort ? '<br><b>Terms:</b> ' + esc(q.termsShort) : ''}
        ${q.po ? '<br><b>Customer P.O.:</b> ' + esc(q.po) : ''}${q.quoteRef ? '<br><b>Ref. quotation:</b> ' + esc(q.quoteRef) : ''}</td></tr></table>
      ${q.project ? `<p><b>Project:</b> ${esc(q.project)}</p>` : ''}
      <table><thead><tr><th style="width:36px" class="c">#</th><th>Description</th><th style="width:50px" class="c">Qty</th><th style="width:110px" class="r">Unit price</th><th style="width:120px" class="r">Amount</th></tr></thead>
      <tbody>${q.items.map((it, i) => `<tr><td class="c">${i + 1}</td><td>${esc(idesc(it))}</td><td class="c">${esc(it.qty)}</td><td class="r">${money(it.price)}</td><td class="r">${money((+it.qty || 0) * (+it.price || 0))}</td></tr>`).join('')}
        <tr><td colspan="4" class="r">Subtotal</td><td class="r">${money(c.sub)}</td></tr>
        ${c.disc ? `<tr><td colspan="4" class="r">Less: discount</td><td class="r">(${money(c.disc)})</td></tr>` : ''}
        ${q.vat === 'add' ? `<tr><td colspan="4" class="r">Add: 12% VAT</td><td class="r">${money(c.vat)}</td></tr>` : ''}
        ${q.vat === 'incl' ? `<tr><td colspan="4" class="r">VATable sales</td><td class="r">${money(c.total - c.vat)}</td></tr><tr><td colspan="4" class="r">VAT (12%)</td><td class="r">${money(c.vat)}</td></tr>` : ''}
        <tr><td colspan="4" class="r"><b>TOTAL AMOUNT DUE (PHP)</b></td><td class="r"><b>${money(c.total)}</b></td></tr></tbody></table>
      ${q.pay ? `<p style="margin-top:12px"><b>Payment details:</b><br>${esc(q.pay).replace(/\n/g, '<br>')}</p>` : ''}
      ${q.terms ? `<p><b>Notes:</b><br>${esc(q.terms).replace(/\n/g, '<br>')}</p>` : ''}
      <div class="sig" style="grid-template-columns:1fr 1fr"><div>Prepared by<br><b>${esc(q.by || '')}</b></div><div>Received by (customer) / Date</div></div>
      <p class="tiny" style="text-align:center;margin-top:18px">This document is not valid for claim of input tax. An Official Receipt / Sales Invoice will be issued upon payment.</p></div>`;
  }

  function serviceDoc(j) {
    j = j || {};
    const c = j.customer ? (custGroups().get(j.customer) || null) : null;
    const unit = c ? c.rows[0] : null;
    const L = (k, v) => `<tr><td class="lbl">${k}</td><td>${esc(v || '')}</td></tr>`;
    const meas = ['Indoor Unit Temp (°C)', 'Outdoor Unit Temp (°C)', 'Compressor Temp (°C)', 'Low Pressure (psi)', 'High Pressure (psi)', 'Running Voltage (V)'];
    return `<div class="doc">${letterhead(`<b>CONTACT US:</b><br>Tel No.: (045) 499-8061<br>Globe: 0927-584-4545<br>Smart: 0928-343-4923<br>${CO.email}`)}
      <h3>AIRCON SERVICE REPORT</h3>
      <p><span class="cb"></span>FIELD &nbsp; <span class="cb"></span>SHOP &nbsp;&nbsp;&nbsp;&nbsp; <span class="cb"></span>WARRANTY &nbsp; <span class="cb"></span>W/O WARRANTY</p>
      <table>${L('DATE', j.date ? fmtMDY(j.date) : '')}${L('CUSTOMER NAME', j.customer)}${L('ADDRESS', j.location || (unit && unit.l))}${L('COMPLAINT', j.job && /service/i.test(j.job) ? j.notes : '')}
        ${L('AIRCON # / LOCATED', '')}${L('MODEL', j.units || (unit && unit.m))}${L('SERIAL #', '')}${L('PART NUMBER', '')}${L('TECHNICIAN ASSIGNED', j.tech)}</table>
      <table style="margin-top:10px"><tr><th colspan="3">WORK PROGRESS (FULL LOAD TEST – 18°C / MAX FAN SPEED)</th><th style="width:40%">WORK DONE</th></tr>
        <tr><th></th><th class="c" style="width:16%">Before</th><th class="c" style="width:16%">After</th><td rowspan="${meas.length + 1}"></td></tr>
        ${meas.map(m => `<tr><td>${m}</td><td></td><td></td></tr>`).join('')}</table>
      <p style="margin:10px 0 4px"><b>NOTE / NEED TO BE DONE</b></p><div class="box"></div>
      <div class="sig" style="grid-template-columns:1fr 1fr"><div>Technician Assigned<br><span class="tiny">Signature over printed name</span></div><div>Customer / Customer Representative<br><span class="tiny">Signature over printed name</span></div></div>
      <p class="tiny" style="text-align:center">I confirm that the information provided in this report is correct and accurate.</p>
      <table style="margin-top:8px"><tr><th colspan="2">PAYMENT DETAILS</th></tr><tr><td style="width:50%"><span class="cb"></span>PAID &nbsp; Amount paid: ________________</td><td><span class="cb"></span>NOT YET PAID UPON SERVICE / INSTALLATION</td></tr></table></div>`;
  }

  function startupDoc(j) {
    j = j || {};
    const c = j.customer ? (custGroups().get(j.customer) || null) : null;
    const unit = c ? c.rows[0] : null;
    const yn = '<span class="cb"></span>YES &nbsp; <span class="cb"></span>NO';
    const two = (a, av, b, bv) => `<tr><td class="lbl">${a}</td><td>${esc(av || '')}</td><td class="lbl">${b}</td><td>${esc(bv || '')}</td></tr>`;
    const checks = ['Wrapped w/ polyethylene tape', 'Pipe support & hangers w/ sleeve', 'Conduit pipe for transmission wire', 'Drain pipe w/ rubber insulation', 'P-trap installed on drain line',
      'Rubber pad installed for outdoor unit', 'Complete bolts and nuts', 'Drain line flow test', 'Oil trap provided in the system', 'System flushing (dry nitrogen)', 'Leak test (398 psig) — standing press: ____ / hrs', 'System evacuation (2–4 hrs) — hours: ____'];
    return `<div class="doc"><div class="lh"><img src="lg-logo.png" alt="LG"><div class="co"><b>LG Electronics Philippines Inc.</b><br>Installed by ${CO.name} — ${CO.tag}</div><div class="ct">Rev.Form-1-070208</div></div>
      <h3>START-UP REPORT FORM (SINGLE SPLIT)</h3>
      <table>${two('Project name', j.customer, 'Date', j.date ? fmtMDY(j.date) : '')}${two('Address', j.location || (unit && unit.l), 'Contact no.', '')}${two('Installers', j.tech, 'Contact no.', '')}${two('Date purchased', '', 'Date installed', '')}</table>
      <p style="margin:10px 0 4px"><b>Indoor unit data</b></p><table>${two('Model', j.units || (unit && unit.m), 'Capacity', '')}${two('Serial no.', '', 'Area served', '')}${two('FCU type', '', '', '')}</table>
      <p style="margin:10px 0 4px"><b>Outdoor unit data</b></p><table>${two('Model', '', 'Location', '')}${two('Serial no.', '', 'Designed current', '')}</table>
      <p style="margin:10px 0 4px"><b>Piping data</b></p><table><tr><th>Gas pipe</th><th>Liquid pipe</th><th>Drain line</th></tr><tr><td>Diameter:<br>Total length:<br>Elevation:</td><td>Diameter:<br>Total length:<br>Elevation:</td><td>Diameter:<br>Material:</td></tr></table>
      <p style="margin:10px 0 4px"><b>Electrical installation data</b></p><table><tr><td class="lbl">Circuit breaker</td><td>______ Amp</td><td class="lbl">Main power supply cable</td><td>______ mm</td></tr><tr><td class="lbl">Power cable (ODU–IDU)</td><td>______ mm</td><td class="lbl">Terminal clip / lugs connected</td><td>${yn}</td></tr></table>
      <p style="margin:10px 0 4px"><b>Mechanical installation data</b></p><table><tr><td class="lbl">Pipe insulation — inside diameter</td><td>Gas ____ mm · Liquid ____ mm</td><td class="lbl">Outside diameter</td><td>Gas ____ mm · Liquid ____ mm</td></tr>
        ${checks.reduce((acc, ch, i) => acc + (i % 2 === 0 ? '<tr>' : '') + `<td colspan="1">${ch}</td><td>${yn}</td>` + (i % 2 === 1 ? '</tr>' : ''), '')}
        <tr><td class="lbl">Additional refrigerant charge</td><td colspan="3"></td></tr></table>
      <p class="tiny">Oil trap every 5–7 m (wall mounted, floor standing, multi-split), 7–10 m (ceiling cassette, ceiling concealed, ducted) when the indoor unit is below the outdoor unit. Inverter loop when the outdoor unit is below the indoor unit. Oil trap radius 5 cm.</p>
      <div class="sig"><div>Installer</div><div>Checked by</div><div>Customer</div></div></div>`;
  }

  function soaDoc(recs, name) {
    const pays = (D().payments || []).filter(p => recs.some(r => r.project === p.project)).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    const tot = recs.reduce((s, r) => s + r.bal, 0);
    return `<div class="doc qf">${bzHead()}<div class="qf-title">STATEMENT OF ACCOUNT</div>
      ${qfTo(today(), esc(name), '')}
      <table class="qf-items"><thead><tr><th>Project / P.O.</th><th>Ref</th><th>Contract price</th><th>Remarks</th><th>Balance due</th></tr></thead>
      <tbody>${recs.map(r => `<tr><td>${esc(r.project)}</td><td>${esc(r.ref)}</td><td class="r">${esc(/^-?[\d.]+$/.test(String(r.contract)) ? money(r.contract) : r.contract)}</td><td>${esc(r.remarks)}</td><td class="r">${money(r.bal)}</td></tr>`).join('')}
        ${gtRows(4, 0, [['GRAND TOTAL (balance due)', money(tot)]])}</tbody></table>
      ${pays.length ? `<p class="qf-p mt8"><b>Payments received (since Nov 12, 2026)</b></p><table class="qf-items"><thead><tr><th>Date</th><th>Project</th><th>Method</th><th>Amount</th></tr></thead><tbody>${pays.map(p => `<tr><td class="c">${esc(fmtMDY(p.date))}</td><td>${esc(p.project)}</td><td class="c">${esc(p.method)}</td><td class="r">${money(p.amount)}</td></tr>`).join('')}</tbody></table>` : ''}
      ${bzPayFoot(false)}</div>`;
  }

  function reportDoc() {
    const R = S.rep, {rows, days} = monthly(R.kind, R.ym, R.all), dn = Array.from({length: days}, (_, i) => i + 1);
    const title = dObj(R.ym + '-01').toLocaleDateString('en-US', {timeZone: 'UTC', month: 'long', year: 'numeric'}).toUpperCase();
    return `<div class="doc wide"><div class="lh"><img src="lg-logo.png" alt="LG" style="height:44px"><div class="co"><b>${CO.name}</b><br><span class="tiny">${CO.addr} · ${CO.email} · ${CO.tel}</span></div></div>
      <h3 style="font-size:13px">${R.kind === 'part' ? 'AIRCON PARTS DAILY INVENTORY' : 'DAILY INVENTORY STOCKS OF AIRCON UNITS'} — PERIOD COVERED: ${title} 01–${days}</h3>
      <table><tr><th>${R.kind === 'part' ? 'ITEM DESCRIPTION' : 'MODEL'}</th><th>Beg</th><th colspan="${days}">Add: Purchases / Deliveries (IN)</th><th>Total</th><th colspan="${days}">Less: Issued / Sold (OUT)</th><th>Total</th><th>Ending</th></tr>
      <tr><th></th><th></th>${dn.map(d => `<th>${d}</th>`).join('')}<th></th>${dn.map(d => `<th>${d}</th>`).join('')}<th></th><th></th></tr>
      ${rows.map(r => `<tr><td>${esc(r.x.item)}</td><td>${r.beg}</td>${dn.map(d => `<td class="${r.ins[d] ? 'in' : ''}">${r.ins[d] || ''}</td>`).join('')}<td><b>${r.ti}</b></td>${dn.map(d => `<td class="${r.outs[d] ? 'out' : ''}">${r.outs[d] || ''}</td>`).join('')}<td><b>${r.to}</b></td><td><b>${r.end}</b></td></tr>`).join('')}</table>
      <div class="sig"><div>Prepared by<br><b>${esc(S.me ? S.me.name : '')}</b></div><div>Checked by</div><div>Approved by</div></div></div>`;
  }

  // ───────── actions ─────────
  const ACT = {
    refresh: () => refresh(),
    logout: () => { if (confirmBox('Log out on this device?')) logout(); },
    openSheet: () => window.open(D().sheetUrl || 'https://docs.google.com/spreadsheets/d/1jahKP1N3VVmiBqSXlr3xbmJxORVAWFVQNtxMLyqbCKE/edit', '_blank', 'noopener'),
    close: () => closeSheet(),
    new: () => openSheet('New', `<div class="quick" style="grid-template-columns:repeat(2,1fr);margin:0">
        <button data-act="newJob"><span class="qi c-blue">${ic('cal')}</span>New job</button>
        <button data-act="move" data-kind="unit"><span class="qi c-green">${ic('box')}</span>Unit in / out</button>
        <button data-act="move" data-kind="part"><span class="qi c-teal">${ic('wrench')}</span>Part in / out</button>
        <button data-act="ordNew"><span class="qi c-teal">${ic('inbox')}</span>Order (PO)</button>
        <button data-act="pay"><span class="qi c-amber">${ic('peso')}</span>Payment received</button>
        <button data-act="clean"><span class="qi c-violet">${ic('spark')}</span>Cleaning done</button>
        <button data-act="install"><span class="qi c-blue">${ic('users')}</span>New installation</button>
        <button data-act="goQuote"><span class="qi c-red">${ic('doc')}</span>Quotation</button>
        <button data-act="goInvoice"><span class="qi c-violet">${ic('doc')}</span>Invoice</button>
        <button data-act="newAr"><span class="qi c-amber">${ic('doc')}</span>New contract (receivable)</button></div>`),
    goQuote: () => { closeSheet(); go('quote/new'); },
    bookClean: el => {
      const name = el.dataset.cust, g = custGroups().get(name);
      const rows = g ? g.rows : [];
      const loc = rows.map(r => r.l).filter(Boolean)[0] || '';
      const models = {}; rows.forEach(r => { if (r.m) models[r.m] = (models[r.m] || 0) + 1; });
      const units = Object.entries(models).map(([m, n]) => n + ' × ' + m).join(', ').slice(0, 150);
      openSheet('Book cleaning', jobForm({customer: name, job: 'Cleaning', location: loc, units, date: addDays(today(), 1)}),
        `<button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="saveJob">Save job</button>`);
    },
    goInvoice: () => { closeSheet(); go('quote/newinv'); },
    newJob: el => { S.editJob = null; openSheet('New job', jobForm(null, {date: el.dataset.date, cust: el.dataset.cust, pending: el.dataset.pending}),
      `<button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="saveJob">Save job</button>`, bindJobForm); },
    pendList: () => { S.calMode = 'pending'; LS.set('brz_calmode', 'pending'); go('schedule'); },
    saveJob: async el => {
      const f = formData('#fjob'), pend = !!f.pending;
      delete f.pending;
      if (!f.customer) return toast('Customer is needed', true);
      if (!f.date && !pend) return toast('Choose the date, or tick “Pending — no date yet”', true);
      if (pend) f.status = 'Pending';
      const c = chargeVal(f.charge); if (c === null) return toast('Charge must be a number', true);
      if (c === '') delete f.charge; else f.charge = c;
      if (f.comp) f.notes = addNote(/^request|cleaning$/i.test(f.comp) ? 'Request: ' + f.comp : 'Complain: ' + f.comp, f.notes);
      delete f.comp;
      el.disabled = true;
      try { await save('addJob', {job: f}, pend ? 'Saved in Pending ✓' : 'Job added ✓'); if (f.date) { S.calSel = f.date; S.calYM = f.date.slice(0, 7); } } catch (e) { el.disabled = false; }
    },
    job: el => { const j = (D().schedule || []).find(x => x.r === +el.dataset.r); if (j) jobSheet(j); },
    jobStatus: async el => {
      const j = (D().schedule || []).find(x => x.r === +el.dataset.r); if (!j || el.value === j.status) return;
      if (el.value === 'Done') return jobDoneSheet(j);
      if (el.value === 'Moved') return jobMoveSheet(j);
      if (!j.date && el.value !== 'Pending' && el.value !== 'Cancelled') { toast('Choose the date first', true); return ACT.jobEdit({dataset: {r: j.r}}); }
      try { await save('updateJob', {r: j.r, id: j.id, customer: j.customer, set: {status: el.value}}, j.customer + ' → ' + el.value); } catch (e) { }
    },
    jobDoneOpen: el => { const j = (D().schedule || []).find(x => x.r === +el.dataset.r); if (j) jobDoneSheet(j); },
    jobMoveOpen: el => { const j = (D().schedule || []).find(x => x.r === +el.dataset.r); if (j) jobMoveSheet(j); },
    cuAll: () => { const b = $$('#fdone input[name=cu]'), on = b.some(x => !x.checked); b.forEach(x => { x.checked = on; }); },
    saveJobDone: async el => {
      const j = S.doneJob, f = formData('#fdone');
      const set = {status: 'Done'};
      if (!j.date) set.date = today();
      if (f.charge !== undefined && f.charge !== '') { const c = chargeVal(f.charge); if (c === null) return toast('Charge must be a number', true); set.charge = c; }
      const add = [f.comp ? 'Complain: ' + f.comp : '', f.work ? 'Work Done: ' + f.work : ''].filter(Boolean).join(' / ');
      if (add) set.notes = addNote(j.notes, add);
      const ids = $$('#fdone input[name=cu]:checked').map(x => +x.value);
      const units = (D().customers || []).filter(c => ids.includes(c.r));
      el.disabled = true;
      if (!units.length) {
        try { await save('updateJob', {r: j.r, id: j.id, customer: j.customer, set}, j.customer + ' → Done ✓'); } catch (e) { el.disabled = false; }
        return;
      }
      toast('Saving…', false, 120000);
      try {
        let fresh = applyData((await call('updateJob', {r: j.r, id: j.id, customer: j.customer, set, withData: true})).data);
        let bad = units.length;
        try {
          const r = await call('cleaningDone', {units: units.map(c => ({r: c.r, customer: c.c || '', isn: c.isn || ''})), date: j.date || today(), withData: true});
          bad = (r.bad || []).length; fresh = applyData(r.data) && fresh;
        } catch (e) { fresh = false; /* counted as failed below */ }
        closeSheet(); if (!fresh) await refresh(true); render();
        toast(bad ? `Done ✓ — ${units.length - bad} units cleaned, ${bad} failed (refresh and try again)` : `Done ✓ — ${units.length} units cleaned, next cleaning in 6 months`, !!bad);
      } catch (e) { toast(e.message, true); el.disabled = false; }
    },
    saveJobMove: async el => {
      const j = S.moveJob, f = formData('#fmovejob');
      if (!f.date) return toast('Choose the new date', true);
      if (f.date === j.date && (f.time || '') === (j.time || '')) return toast('Same day and time as now — choose the new date', true);
      const why = f.why ? ' (' + f.why + ')' : '';
      el.disabled = true;
      try {
        await call('updateJob', {r: j.r, id: j.id, customer: j.customer, set: {status: 'Moved', notes: addNote(j.notes, 'Moved to ' + f.date + (f.time ? ' ' + f.time : '') + why)}});
        await save('addJob', {job: {date: f.date, time: f.time || '', job: f.job || j.job, customer: j.customer, location: j.location || '', units: j.units || '',
          tech: f.tech || '', notes: addNote(f.notes, 'Moved from ' + j.date + why)}}, 'Moved to ' + f.date + ' ✓');
        S.calSel = f.date; S.calYM = f.date.slice(0, 7);
      } catch (e) { el.disabled = false; refresh(true); }
    },
    jobEdit: el => {
      const j = (D().schedule || []).find(x => x.r === +el.dataset.r); if (!j) return;
      S.editJob = j;
      openSheet(j.status === 'Pending' ? 'Pending job — set the date' : 'Edit job', jobForm(j), `<button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="saveEdit">Save</button>`, bindJobForm);
    },
    saveEdit: async el => {
      const j = S.editJob, f = formData('#fjob'), set = {}, pend = !!f.pending;
      ['date', 'time', 'job', 'customer', 'location', 'units', 'tech', 'notes'].forEach(k => { if ((f[k] || '') !== (j[k] || '')) set[k] = f[k] || ''; });
      const c = chargeVal(f.charge); if (c === null) return toast('Charge must be a number', true);
      if (c !== (j.charge > 0 ? String(+j.charge) : '')) set.charge = c;
      if (!pend && !f.date) return toast('Choose the date, or tick “Pending — no date yet”', true);
      if (pend && j.status !== 'Pending') set.status = 'Pending';
      if (!pend && j.status === 'Pending') set.status = 'Scheduled';
      if (!Object.keys(set).length) return closeSheet();
      el.disabled = true;
      try { await save('updateJob', {r: j.r, id: j.id, customer: j.customer, set}, set.status === 'Scheduled' ? 'Scheduled on ' + fmtD(f.date) + ' ✓' : 'Job updated ✓'); if (set.status === 'Scheduled' && f.date) { S.calSel = f.date; S.calYM = f.date.slice(0, 7); } } catch (e) { el.disabled = false; }
    },
    jobChargeOpen: el => {
      const j = (D().schedule || []).find(x => x.r === +el.dataset.r); if (!j) return;
      S.billJob = j;
      openSheet('Charge — ' + j.customer, `<form id="fcharge"><p class="small" style="margin:0 0 10px">${esc([j.date ? fmtD(j.date, {year: 'numeric'}) : 'No date', j.job, j.location].filter(Boolean).join(' · '))}</p>
        ${field('Charge to customer (₱)', `<input name="charge" inputmode="decimal" value="${esc(j.charge > 0 ? j.charge : '')}" placeholder="e.g. 1500">`)}</form>`,
        `<button class="btn" data-act="close">Cancel</button><button class="btn" data-act="jobNoCharge">No charge (warranty / free)</button><button class="btn primary" data-act="saveJobCharge">Save</button>`);
    },
    saveJobCharge: async el => {
      const j = S.billJob, c = chargeVal(formData('#fcharge').charge);
      if (c === null || c === '' || +c <= 0) return toast('Write the charge (more than 0)', true);
      if (j.paid > 0 && +c < j.paid) return toast('Charge is less than already paid (' + peso(j.paid) + ')', true);
      el.disabled = true;
      try { await save('updateJob', {r: j.r, id: j.id, customer: j.customer, set: {charge: c, pay: 'Bill'}}, 'Charge saved ✓'); } catch (e) { el.disabled = false; }
    },
    jobNoCharge: async el => {
      const j = S.billJob;
      if (j.paid > 0) return toast('Already paid ' + peso(j.paid) + ' — change the charge instead', true);
      el.disabled = true;
      try { await save('updateJob', {r: j.r, id: j.id, customer: j.customer, set: {charge: '', pay: 'No charge'}}, 'No charge ✓'); } catch (e) { el.disabled = false; }
    },
    jobPayOpen: el => {
      const j = (D().schedule || []).find(x => x.r === +el.dataset.r); if (!j) return;
      S.billJob = j;
      openSheet('Payment — ' + j.customer, `<form id="fjpay"><p class="small" style="margin:0 0 10px">${esc([j.date ? fmtD(j.date, {year: 'numeric'}) : 'No date', j.job].filter(Boolean).join(' · '))} · Balance <b>${peso(jBal(j))}</b></p>
        <div class="f2">${field('Amount received (₱) *', `<input name="amount" inputmode="decimal" value="${esc(jBal(j))}">`)}${field('Date', `<input type="date" name="date" value="${today()}">`)}</div>
        ${field('Method', choice('method', D().methods || ['Cash', 'Bank', 'GCash', 'Check', 'Other'], 'Cash'))}
        ${field('OR # / reference', `<input name="ref" placeholder="e.g. OR 1234">`)}</form>`,
        `<button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="saveJobPay">${ic('peso')} Save payment</button>`);
    },
    saveJobPay: async el => {
      let j = S.billJob; const f = formData('#fjpay'), a = chargeVal(f.amount);
      if (!a || +a <= 0) return toast('Write the amount received', true);
      if (+a > jBal(j) + 0.005) return toast('More than the balance (' + peso(jBal(j)) + ')', true);
      el.disabled = true;
      // 11/24: Ladie and Jheena saved the same payment 1 min apart → check the latest balance first
      toast('Checking the latest balance…', false, 60000);
      try {
        const d = await call('boot'), fj = (d.schedule || []).find(x => j.id ? x.id === j.id : x.r === j.r);
        if (fj) { S.D = d; S.me = d.me; LS.set(KEY + 'data', d); j = S.billJob = fj; }
      } catch (e) { /* offline: keep the old check */ }
      if (jBal(j) <= 0.005) { el.disabled = false; closeSheet(); render(); return toast('Already paid (' + peso(j.paid) + ') — someone saved this payment already', true); }
      if (+a > jBal(j) + 0.005) { el.disabled = false; return toast('Balance changed just now: ' + peso(jBal(j)) + ' left. Check the amount', true); }
      try { await save('jobPay', {r: j.r, id: j.id, amount: +a, date: f.date || today(), method: f.method || '', ref: f.ref || ''}, 'Payment saved ✓'); } catch (e) { el.disabled = false; }
    },
    soaTab: el => { S.soaTab = el.dataset.t; go('soa'); },
    soaCust: el => { closeSheet(); printHtml(svcSoaDoc(el.dataset.cust)); },
    soaList: () => printHtml(svcListDoc(), true),
    calDay: el => { S.calSel = el.dataset.d; if (el.dataset.d.slice(0, 7) !== S.calYM) S.calYM = el.dataset.d.slice(0, 7); render(); },
    calNav: el => { const [y, m] = S.calYM.split('-').map(Number); const d = new Date(Date.UTC(y, m - 1 + +el.dataset.n, 1)); S.calYM = d.toISOString().slice(0, 7); S.calSel = S.calYM + '-01'; if (S.calYM === today().slice(0, 7)) S.calSel = today(); render(); },
    calToday: () => { S.calYM = today().slice(0, 7); S.calSel = today(); render(); },
    calMode: el => { S.calMode = el.dataset.m; LS.set('brz_calmode', S.calMode); render(); },
    custTab: el => { S.custTab = el.dataset.t; render(); },
    stockKind: el => { if (S.stockKind !== el.dataset.k) S.q.stock = ''; S.stockKind = el.dataset.k; render(); },
    stockFilter: el => { S.stockFilter = el.dataset.f; render(); },
    stockItem: el => {
      const kind = el.dataset.kind, x = stockList(kind).find(i => i.r === +el.dataset.r); if (!x) return;
      const moves = stockLog(kind).filter(l => l.item === x.item).sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 20);
      openSheet(x.item, `<div class="row" style="gap:16px;margin-bottom:14px"><span class="qty ${x.now > 0 ? 'has' : 'zero'}" style="height:56px;min-width:70px;font-size:28px">${x.now}</span><div><b>In stock now</b><div class="muted small">Start Nov 1: ${x.start}</div></div></div>
        <dl class="kv">${kind === 'unit' ? `<dt>Type</dt><dd>${esc(x.type)} ${esc(x.hp)}</dd><dt>SRP</dt><dd>${peso(x.srp)}</dd><dt>Cost</dt><dd>${peso(x.cost)}</dd>${x.supplier ? `<dt>Supplier</dt><dd>${esc(x.supplier)}</dd>` : ''}`
          : `<dt>Part no.</dt><dd>${esc(x.pn || '—')}</dd><dt>Group</dt><dd>${esc(x.group)}</dd><dt>Customer price</dt><dd>${peso(x.price)}</dd><dt>LG cost</dt><dd>${peso(x.cost)}</dd>`}
          ${x.notes ? `<dt>Notes</dt><dd>${esc(x.notes)}</dd>` : ''}</dl>
        ${kind === 'unit' ? serialBox(x) : ''}
        ${kind === 'unit' && resOpen().some(r => r.item === x.item) ? `<h2 style="margin-bottom:4px">Reserved for projects</h2><div class="list" style="margin-bottom:12px">${resOpen().filter(r => r.item === x.item).map(r => `<button class="item" data-act="res" data-r="${r.r}"><span class="pill p-PARTIAL">${r.qty}</span><span class="grow"><div class="t small clip">${esc(r.party)}</div><div class="s clip">${esc([r.ref, fmtD(r.date, {year: 'numeric'})].filter(Boolean).join(' · '))}</div></span></button>`).join('')}</div>` : ''}
        <h2 style="margin-bottom:4px">Recent moves</h2><div class="list">${moves.map(l => `<div class="item"><span class="pill ${l.dir === 'IN' ? 'p-Done' : 'p-UNPAID'}">${l.dir} ${l.qty}</span><span class="grow"><div class="s">${esc([fmtD(l.date, {year: 'numeric'}), l.party, l.ref, l.cost != null ? 'cost ' + peso(l.cost, 0) : '', l.price != null ? (kind === 'part' ? 'price ' : 'SRP ') + peso(l.price, 0) : '', l.by].filter(Boolean).join(' · '))}</div></span></div>`).join('') || '<div class="empty">No moves recorded</div>'}</div>`,
        `<button class="btn" data-act="priceEdit" data-kind="${kind}" data-r="${x.r}">₱ Edit price</button>${kind === 'unit' ? `<button class="btn" data-act="resNew" data-item="${esc(x.item)}">${ic('plus')} Reserve</button>` : ''}<button class="btn green" data-act="move" data-kind="${kind}" data-item="${esc(x.item)}" data-dir="IN">${ic('inbox')} IN</button><button class="btn red" data-act="move" data-kind="${kind}" data-item="${esc(x.item)}" data-dir="OUT">${ic('outbox')} OUT</button>`);
    },
    priceEdit: el => {
      const kind = el.dataset.kind, x = stockList(kind).find(i => i.r === +el.dataset.r); if (!x) return;
      S.priceX = {kind, x};
      const f1 = kind === 'part' ? ['price', 'Customer price (w/ VAT)'] : ['srp', 'SRP (customer price)'], f2 = kind === 'part' ? ['cost', 'LG cost'] : ['cost', 'Cost (our price)'];
      const val = v => v === null || v === undefined ? '' : v;
      openSheet('Edit price — ' + x.item, `<form id="fprice">
        <div class="f2">${field(f1[1], `<input name="${f1[0]}" inputmode="decimal" value="${esc(val(x[f1[0]]))}">`)}${field(f2[1], `<input name="${f2[0]}" inputmode="decimal" value="${esc(val(x[f2[0]]))}">`)}</div>
        ${field('Why (optional)', '<input name="why" placeholder="e.g. new PO price CSAS 2026-08">')}
        <p class="small muted">Only the price changes. Stock qty and old IN / OUT records stay the same. The change is saved in Activity.</p></form>`,
        `<button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="priceSave">Save</button>`);
    },
    priceSave: async el => {
      const {kind, x} = S.priceX || {}; if (!x) return;
      const f = formData('#fprice');
      el.disabled = true;
      try { await save('itemPrice', Object.assign({kind, r: x.r, item: x.item}, f), 'Price saved ✓'); } catch (e) { el.disabled = false; }
    },
    otherDone: () => { S.otherDone = !S.otherDone; render(); },
    otherEdit: el => {
      const x = el.dataset.r ? findRec('other', el.dataset.r) : null;
      S.rec = {k: 'other', x};
      openSheet(x ? x.item : 'Add other item', otherForm(x), `<button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="recSave">Save</button>`);
    },
    issueHist: () => { S.issueHist = !S.issueHist; render(); },
    issueEdit: el => {
      const x = el.dataset.r ? findRec('issues', el.dataset.r) : null;
      S.rec = {k: 'issues', x};
      openSheet(x ? 'Missing / defective part' : 'Report missing / defective part', issueForm(x), `<button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="recSave">Save</button>`, v => {
        picker($('#i_item', v), $('#i_pick', v), q => {
          q = lc(q); if (q.length < 2) return [];
          return (D().parts || []).filter(p => lc(p.item + ' ' + p.pn).includes(q)).slice(0, 30).map(p => ({t: p.item, s: [p.pn, p.group, 'stock ' + p.now].filter(Boolean).join(' · '), v: p}));
        }, o => { $('#i_item', v).value = o.t; if (o.v.pn) $('#i_pn', v).value = o.v.pn; });
      });
    },
    supEdit: el => {
      const x = el.dataset.r ? findRec('suppliers', el.dataset.r) : null;
      S.rec = {k: 'suppliers', x};
      openSheet(x ? x.name : 'Add supplier', supForm(x), `<button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="recSave">Save</button>`);
    },
    ordTab: el => { S.ordTab = el.dataset.t; render(); },
    ordNew: () => {
      closeSheet(); S.ordKind = 'Unit'; S.rec = {k: 'orders', x: null};
      openSheet('New order line', orderForm(null), `<button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="recSave">Save</button>`, bindOrderForm);
    },
    ordKind: el => { S.ordKind = el.dataset.k; $$('[data-act="ordKind"]').forEach(b => b.classList.toggle('on', b.dataset.k === S.ordKind)); },
    ordOpen: el => {
      const o = findRec('orders', el.dataset.r); if (!o) return;
      S.rec = {k: 'orders', x: o};
      const left = oLeft(o), open = (o.status === 'Ordered' || o.status === 'Planned') && left > 0;
      openSheet('Order line', `<dl class="kv"><dt>Item</dt><dd>${esc(o.item)}</dd>${o.kind ? `<dt>Kind</dt><dd>${esc(o.kind)}</dd>` : ''}<dt>Qty</dt><dd>${o.qty}${o.got ? ' · received ' + o.got : ''}</dd>
          ${o.rate ? `<dt>Rate</dt><dd>${peso(o.rate)} each · ${peso(oAmt(o))}</dd>` : ''}<dt>Status</dt><dd>${esc(o.status || '')}</dd>${o.po ? `<dt>PO #</dt><dd>${esc(o.po)}</dd>` : ''}
          ${o.supplier ? `<dt>Supplier</dt><dd>${esc(o.supplier)}</dd>` : ''}${o.for ? `<dt>For</dt><dd>${esc(o.for)}</dd>` : ''}${o.date ? `<dt>Date</dt><dd>${esc(fmtD(o.date, {year: 'numeric'}))}</dd>` : ''}${o.notes ? `<dt>Notes</dt><dd>${esc(o.notes)}</dd>` : ''}</dl>
        ${open ? `<h2 style="margin:6px 0">Delivery came?</h2><div class="f2">${field('How many arrived?', `<input id="or_qty" inputmode="numeric" value="${left}">`)}${field('Date', `<input type="date" id="or_date" value="${today()}">`)}</div>${/unit|part/i.test(o.kind || '') ? `<label class="row small" style="font-weight:600"><input type="checkbox" id="or_nostock"> Don’t add to stock — I will add it myself (new model / new price)</label>` : ''}` : ''}`,
        `<button class="btn" data-act="ordEdit">${ic('edit')} Edit</button>${open ? `<button class="btn primary" data-act="ordRecv">${ic('inbox')} Received</button>` : ''}`);
    },
    ordEdit: () => {
      const o = S.rec && S.rec.x; if (!o) return;
      S.ordKind = o.kind || 'Unit';
      openSheet('Edit order line', orderForm(o), `<button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="recSave">Save</button>`, bindOrderForm);
    },
    ordRecv: async el => {
      const o = S.rec && S.rec.x; if (!o) return;
      const n = +$('#or_qty').value;
      if (!(n > 0 && n <= oLeft(o))) return toast('How many: 1 to ' + oLeft(o), true);
      el.disabled = true;
      try {
        const noStock = !!($('#or_nostock') && $('#or_nostock').checked);
        const r = await save('orderRecv', {r: o.r, id: o.id, qty: n, date: $('#or_date').value, noStock}, `Received ✓ ${n} × ${o.item}`);
        if (r && r.noStock) toast('Received ✓ — stock not changed. Add it yourself: Stock → New model / Stock IN.');
        else if (r && r.stock === '' && /unit|part/i.test(o.kind || '')) toast('Received ✓ — not in the stock list, so stock did not change. Add it with “New model / New part”.', true);
      } catch (e) { el.disabled = false; }
    },
    recSave: async el => {
      const {k, x} = S.rec || {}; if (!k) return;
      const f = formData('#frec');
      ['qty', 'cost', 'srp', 'rate'].forEach(n => { if (f[n] !== undefined) f[n] = String(f[n]).replace(/[,₱\s]/g, ''); });
      if (k === 'orders') {
        f.kind = S.ordKind || 'Unit';
        if (!x) f.status = f.po ? 'Ordered' : 'Planned'; else if (f.status === 'Planned' && f.po) f.status = 'Ordered';
        if (!f.item) return toast('Write the item', true);
        if (!(+f.qty > 0)) return toast('Qty must be 1 or more', true);
      }
      if (k === 'other' && !f.item) return toast('Write the item / model', true);
      if (k === 'issues' && !f.item && !f.pn) return toast('Choose the part', true);
      if (k === 'suppliers' && !f.name) return toast('Write the supplier name', true);
      let set = f;
      if (x) { set = {}; Object.keys(f).forEach(n => { if (String(f[n] ?? '') !== String(x[n] ?? '')) set[n] = f[n]; }); if (!Object.keys(set).length) return closeSheet(); }
      const outNow = k === 'issues' && !x && $('#i_out') && $('#i_out').checked;
      el.disabled = true;
      try {
        await save('recSave', {k, r: x ? x.r : undefined, id: x ? x.id : undefined, set}, 'Saved ✓');
        if (outNow) {
          const p = (D().parts || []).find(q => q.item === f.item);
          if (p) await save('stockMove', {move: {kind: 'part', item: p.item, dir: 'OUT', qty: +f.qty || 1, date: f.date || today(), party: '', ref: '', notes: (f.type || 'Missing') + ' part'}}, `OUT ${+f.qty || 1} × ${p.item} ✓`);
          else toast('Saved. Not in the parts list, so stock did not change.', true);
        }
      } catch (e) { el.disabled = false; }
    },
    itemNew: el => {
      S.newKind = el.dataset.kind === 'part' ? 'part' : 'unit';
      openSheet(S.newKind === 'part' ? 'New part in the list' : 'New model in the list', itemForm(S.newKind), `<button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="itemSave">Save</button>`);
    },
    itemSave: async el => {
      const f = formData('#fitem');
      if (!f.item) return toast(S.newKind === 'part' ? 'Write the part name' : 'Write the model', true);
      if (stockList(S.newKind).some(x => x.item === f.item)) return toast('Already in the list', true);
      ['srp', 'cost', 'price'].forEach(n => { if (f[n] !== undefined) f[n] = String(f[n]).replace(/[,₱\s]/g, ''); });
      el.disabled = true;
      try { await save('addItem', {item: Object.assign(f, {kind: S.newKind})}, 'Added ✓ ' + f.item); } catch (e) { el.disabled = false; }
    },
    countSheet: el => printHtml(countDoc(el.dataset.kind)),
    resNew: el => {
      S.rv = {item: el.dataset.item || ''};
      const u = (D().units || []).find(x => x.item === S.rv.item);
      openSheet('Reserve for a project', `<form id="fres">
        <div class="f pick"><label>Model *</label><input id="r_item" autocomplete="off" placeholder="Type to search…" value="${esc(S.rv.item)}"><div class="pick-list hidden" id="r_pick"></div><div class="hint" id="r_now">${u ? 'In stock now: ' + u.now + ' · already reserved: ' + (resByItem().get(u.item) || 0) : ''}</div></div>
        <div class="f2">${field('Qty *', '<input name="qty" inputmode="numeric" value="1" required>')}${field('Date', `<input type="date" name="date" value="${today()}">`)}</div>
        ${field('Customer / project *', '<input name="party" list="dlcust4" autocomplete="off" placeholder="e.g. Sinyang Mugs Corp. / Dia Town 2nd Flr">')}${dl('dlcust4', custNames())}
        ${field('PO / ref', '<input name="ref" placeholder="Customer PO or quotation no.">')}
        ${field('Notes', '<input name="notes">')}
        <p class="hint">The unit stays in stock until it is installed. When it is installed, open it here and tap “Installed” — it goes OUT of stock automatically.</p></form>`,
        `<button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="saveRes">Save</button>`, v => {
          picker($('#r_item', v), $('#r_pick', v), q => {
            q = lc(q);
            return (D().units || []).filter(x => !q || modelHit([x.item, x.type, x.hp].join(' '), q)).slice(0, 40)
              .map(x => ({t: x.item, s: [x.type, x.hp, 'stock ' + x.now, (resByItem().get(x.item) || 0) ? 'reserved ' + resByItem().get(x.item) : '', x.cost ? 'cost ' + peso(x.cost, 0) : ''].filter(Boolean).join(' · '), v: x}));
          }, o => { $('#r_item', v).value = o.t; S.rv.item = o.t; $('#r_now', v).textContent = 'In stock now: ' + o.v.now + ' · already reserved: ' + (resByItem().get(o.t) || 0); });
          $('#r_item', v).addEventListener('input', () => { S.rv.item = ''; });
        });
    },
    saveRes: async el => {
      const f = formData('#fres'), item = S.rv.item || $('#r_item').value.trim();
      if (!(D().units || []).some(x => x.item === item)) return toast('Choose the model from the list', true);
      if (!(+f.qty > 0)) return toast('Qty must be 1 or more', true);
      if (!f.party) return toast('Write the customer / project', true);
      el.disabled = true;
      try { await save('resAdd', {res: Object.assign(f, {item})}, `Reserved ${f.qty} × ${item} ✓`); } catch (e) { el.disabled = false; }
    },
    res: el => {
      const x = (D().unitRes || []).find(r => r.r === +el.dataset.r); if (!x) return;
      const u = (D().units || []).find(i => i.item === x.item) || {};
      S.rs = x;
      openSheet('Reserved unit', `<dl class="kv"><dt>Model</dt><dd>${esc(x.item)}</dd><dt>Qty</dt><dd>${x.qty}</dd><dt>Customer / project</dt><dd>${esc(x.party)}</dd>
          ${x.ref ? `<dt>PO / ref</dt><dd>${esc(x.ref)}</dd>` : ''}<dt>Reserved on</dt><dd>${esc(fmtD(x.date, {year: 'numeric'}))}${x.by ? ' · ' + esc(x.by) : ''}</dd>
          ${x.notes ? `<dt>Notes</dt><dd>${esc(x.notes)}</dd>` : ''}<dt>In stock now</dt><dd>${u.now ?? '?'}${u.cost ? ' · cost ' + peso(u.cost) + ' each' : ''}</dd></dl>
        <div class="f2">${field('How many?', `<input id="rs_qty" inputmode="numeric" value="${x.qty}">`, 'Less than all = the rest stays reserved')}${field('Date', `<input type="date" id="rs_date" value="${today()}">`)}</div>
        ${field('Notes', '<input id="rs_notes" placeholder="e.g. technician, invoice no.">')}`,
        `<button class="btn" data-act="resSet" data-st="Cancelled">✖ Cancel reservation</button><button class="btn primary" data-act="resSet" data-st="Installed">${ic('check')} Installed (stock OUT)</button>`);
    },
    resSet: async el => {
      const x = S.rs; if (!x) return;
      const st = el.dataset.st, qty = +$('#rs_qty').value;
      if (!(qty > 0 && qty <= x.qty)) return toast('How many: 1 to ' + x.qty, true);
      if (st === 'Cancelled' && !confirmBox(`Cancel the reservation of ${qty} × ${x.item}? (stock does not change)`)) return;
      el.disabled = true;
      try { await save('resSet', {r: x.r, id: x.id, status: st, qty, date: $('#rs_date').value, notes: $('#rs_notes').value.trim()}, st === 'Installed' ? `Installed ✓ ${qty} × ${x.item} went OUT of stock` : 'Reservation cancelled ✓'); } catch (e) { el.disabled = false; }
    },
    move: el => openMove(el.dataset.kind || 'unit', el.dataset.item, el.dataset.dir),
    moveKind: el => { closeSheet(); openMove(el.dataset.kind); },
    saveMove: async el => {
      const f = formData('#fmove');
      const kind = S.mv.kind, word = kind === 'part' ? 'part' : 'model';
      const typed = $('#m_item').value.trim(), list = stockList(kind);
      const known = list.find(x => x.item === S.mv.item) || list.find(x => lc(x.item) === lc(typed));
      const item = known ? known.item : typed;
      if (!item) return toast('Type the ' + word, true);
      if (!f.dir) return toast('Choose IN or OUT', true);
      const qty = +f.qty;
      if (!(qty > 0)) return toast('Qty must be 1 or more', true);
      const pnum = t => String(t || '').replace(/[₱,\s]/g, '');
      for (const k of ['cost', 'price']) { f[k] = pnum(f[k]); if (f[k] !== '' && (isNaN(+f[k]) || +f[k] < 0)) return toast('Price must be a number', true); }
      const nw = {type: f.ntype, hp: f.nhp, pn: f.npn, group: f.ngroup}; ['ntype', 'nhp', 'npn', 'ngroup'].forEach(k => delete f[k]);
      if (!known) {
        if (!confirmBox(`"${item}" is not in the stock list yet. Add it as a new ${word} and save this ${f.dir}?`)) return;
        el.disabled = true; toast('Adding new ' + word + '…', false, 60000);
        const add = kind === 'part' ? {kind, item, pn: nw.pn || '', group: nw.group || '', price: f.price, cost: f.cost, notes: 'Added from ' + f.dir + ' ' + (f.ref || '')}
          : {kind, item, type: nw.type || '', hp: nw.hp || '', srp: f.price, cost: f.cost, supplier: f.dir === 'IN' ? f.party : '', po: f.ref, notes: 'Added from ' + f.dir + (f.ref ? ' · ' + f.ref : '')};
        try { await call('addItem', {item: add}); }
        catch (e) { if (!/already in the list/i.test(e.message)) { el.disabled = false; return toast(e.message, true); } }
        f.setPrice = false;
      } else {
        const now = known.now || 0;
        if (f.dir === 'OUT' && qty > now && !confirmBox(`Stock is only ${now}. Record OUT ${qty} anyway?`)) return;
      }
      if (known) f.setPrice = f.dir === 'IN' && !$('#m_upd').classList.contains('hidden') && !!f.setPrice;
      el.disabled = true;
      try { await save('stockMove', {move: Object.assign(f, {kind, item})}, `${known ? '' : 'New ' + word + ' added · '}${f.dir} ${qty} × ${item} ✓${f.setPrice ? ' · price updated' : ''}`); } catch (e) { el.disabled = false; }
    },
    pay: el => openSheet('Payment received', payForm(el.dataset.p), `<button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="savePay">Save payment</button>`),
    savePay: async el => {
      const f = formData('#fpay');
      if (!f.project) return toast('Choose the customer / project', true);
      const amt = +String(f.amount).replace(/[,₱\s]/g, '');
      if (!(amt > 0)) return toast('Type the amount', true);
      el.disabled = true;
      try { await save('payment', {pay: Object.assign(f, {amount: amt})}, 'Payment saved ✓ ' + peso(amt)); } catch (e) { el.disabled = false; }
    },
    newAr: () => openSheet('New contract (receivable)', `<form id="far">
        ${field('Customer / project *', '<input name="project" required placeholder="e.g. Kodec P.O 03500">', 'Use a clear name. Payments are matched to this exact name.')}
        <div class="f2">${field('Contract price', '<input name="contract" inputmode="decimal">')}${field('Balance to collect ₱ *', '<input name="balance" inputmode="decimal" required>')}</div>
        ${field('Ref (quotation / invoice no.)', '<input name="ref">')}${field('Remarks', '<input name="remarks" placeholder="e.g. due Dec 4, 2026">')}</form>`,
      `<button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="saveAr">Save</button>`),
    saveAr: async el => {
      const f = formData('#far');
      f.balance = String(f.balance).replace(/[,₱\s]/g, ''); f.contract = String(f.contract).replace(/[₱\s]/g, '');
      if (!f.project || !(+f.balance > 0)) return toast('Name and balance are needed', true);
      el.disabled = true;
      try { await save('newReceivable', {rec: f}, 'Contract added ✓'); } catch (e) { el.disabled = false; }
    },
    ar: el => { const r = (D().receivables || []).find(x => x.r === +el.dataset.r); if (r) arSheet(r); },
    moneyTab: el => { S.money = el.dataset.t; render(); },
    arReport: () => printHtml(arReportDoc(today()), true),
    apAdd: () => openSheet('Add payable', `<form id="fap">
      ${field('Pay to *', `<input name="name" required list="dlsup" placeholder="e.g. LG ELECTRONICS PHILIPPINES INC.">`)}${dl('dlsup', Array.from(new Set((D().payables || []).map(x => x.name).concat((D().suppliers || []).map(x => x.name)))))}
      <div class="f2">${field('Amount *', `<input name="amount" inputmode="decimal" required>`)}${field('Due', `<input name="due" placeholder="e.g. Dec 7, 2026">`)}</div>
      ${field('Notes', `<input name="notes" placeholder="Invoice #, PO #…">`)}</form>`,
      `<button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="apSave">Save</button>`),
    apSave: async el => {
      const f = formData('#fap'); if (!f.name || !(+String(f.amount).replace(/,/g, '') > 0)) return toast('Pay to and amount are needed', true);
      el.disabled = true;
      try { await save('recSave', {k: 'payables', set: {name: f.name, amount: String(f.amount).replace(/,/g, ''), due: f.due, notes: f.notes, status: 'Open'}}, 'Payable added ✓'); } catch (e) { el.disabled = false; }
    },
    apPaid: el => {
      const x = (D().payables || []).find(p => p.r === +el.dataset.r); if (!x) return;
      S.apX = x;
      openSheet('Mark as paid', `<p class="small" style="margin:0 0 10px">${esc(x.name)} · ${peso(x.amount)}</p><form id="fapp">
        ${field('Paid date', `<input type="date" name="paid" value="${today()}">`)}${field('Notes', `<input name="notes" value="${esc(x.notes || '')}" placeholder="Check #, bank…">`)}</form>`,
        `<button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="apPaidSave">Paid ✓</button>`);
    },
    apPaidSave: async el => {
      const x = S.apX, f = formData('#fapp'); el.disabled = true;
      try { await save('recSave', {k: 'payables', r: x.r, id: x.id, set: {status: 'Paid', paid: f.paid || today(), notes: f.notes}}, 'Marked paid ✓'); } catch (e) { el.disabled = false; }
    },
    cashAdd: () => { const c = cashLast() || {}; openSheet('Update cash & bank', `<form id="fcash">
      ${field('Date', `<input type="date" name="date" value="${today()}">`)}
      ${field('Cash on hand', `<input name="hand" inputmode="decimal" value="${esc(c.hand ?? '')}">`)}
      ${field('Bank BRIZAIR CORP', `<input name="bri" inputmode="decimal" value="${esc(c.bri ?? '')}">`)}
      ${field('Bank GOODLIVING CORP', `<input name="good" inputmode="decimal" value="${esc(c.good ?? '')}">`)}
      ${field('Notes', `<input name="notes">`)}<p class="hint">Last numbers are filled in — change only what moved.</p></form>`,
      `<button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="cashSave">Save</button>`); },
    cashSave: async el => {
      const f = formData('#fcash'), n = v => String(v || '').replace(/,/g, '');
      if (!f.date) return toast('Date is needed', true);
      el.disabled = true;
      try { await save('recSave', {k: 'cash', set: {date: f.date, hand: n(f.hand), bri: n(f.bri), good: n(f.good), notes: f.notes, by: S.me ? S.me.name : ''}}, 'Balances saved ✓'); } catch (e) { el.disabled = false; }
    },
    dbAdd: () => { openSheet('Add cash book line', `<form id="fdb">
      ${field('Date', `<input type="date" name="date" value="${today()}">`)}
      ${field('Type', `<select name="type"><option>In</option><option>Out</option><option>Check</option><option>Note</option></select>`)}
      ${field('Item', `<input name="item">`)}
      ${field('Ref / PO#', `<input name="ref">`)}
      ${field('Party', `<input name="party">`)}
      ${field('Cash in', `<input name="cin" inputmode="decimal">`)}
      ${field('Cash out', `<input name="cout" inputmode="decimal">`)}
      ${field('Check / bank in', `<input name="chk" inputmode="decimal">`)}
      ${field('Method', `<select name="method"><option>Cash</option><option>Check</option><option>Bank</option></select>`)}
      ${field('Status', `<input name="status">`)}
      ${field('Notes', `<input name="notes">`)}</form>`,
      `<button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="dbSave">Save</button>`); },
    dbSave: async el => {
      const f = formData('#fdb'), n = v => String(v || '').replace(/,/g, '');
      if (!f.date) return toast('Date is needed', true);
      if (!String(f.item || '').trim()) return toast('Item is needed', true);
      el.disabled = true;
      try { await save('recSave', {k: 'dailybook', set: {date: f.date, type: f.type, item: f.item, ref: f.ref, party: f.party, cin: n(f.cin), cout: n(f.cout), chk: n(f.chk), method: f.method, status: f.status, notes: f.notes}}, 'Line saved ✓'); } catch (e) { el.disabled = false; }
    },
    soa: el => {
      const r = (D().receivables || []).find(x => x.r === +el.dataset.r); if (!r) return;
      const key = lc(r.project).split(/[\s.]+/)[0];
      const same = (D().receivables || []).filter(x => x.bal > 0 && lc(x.project).split(/[\s.]+/)[0] === key);
      openSheet('Statement of account', `<div class="f"><label>Customer name on the statement</label><input id="soa_name" value="${esc(r.project.split(/\s+P\.?O/i)[0])}"></div>
        <div class="f"><label>Include</label>${same.map(x => `<label class="row" style="padding:6px 0"><input type="checkbox" class="soa_r" value="${x.r}" checked> <span class="grow">${esc(x.project)}</span><b class="num">${peso(x.bal)}</b></label>`).join('')}</div>`,
        `<button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="soaPrint">${ic('print')} Print / PDF</button>`);
    },
    soaPrint: () => {
      const ids = $$('.soa_r').filter(c => c.checked).map(c => +c.value);
      const recs = (D().receivables || []).filter(x => ids.includes(x.r));
      if (!recs.length) return toast('Choose at least one', true);
      const name = $('#soa_name').value.trim();
      closeSheet(); printHtml(soaDoc(recs, name));
    },
    clean: () => openSheet('Cleaning done', cleanForm(), `<button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="saveClean" id="c_save" disabled>Save</button>`, v => {
      picker($('#c_q', v), $('#c_pick', v), q => {
        q = lc(q).trim(); if (q.length < 2) return [];
        const w = q.split(/\s+/);
        return (D().customers || []).filter(c => { const t = lc([c.c, c.co, c.l, c.m, c.isn, c.osn].join(' ')); return w.every(x => t.includes(x)); }).slice(0, 30)
          .map(c => ({t: c.c + ' · ' + (c.m || ''), s: [c.l, c.isn ? 'SN ' + c.isn : '', c.lc ? 'last cleaned ' + fmtD(c.lc, {year: 'numeric'}) : ''].filter(Boolean).join(' · '), v: c}));
      }, o => { S.cl = o.v; $('#c_q', v).value = o.v.c; $('#c_sel', v).innerHTML = `<b>${esc(o.v.c)}</b> · ${esc(o.v.m || '')} ${o.v.isn ? '· SN ' + esc(o.v.isn) : ''}`; $('#c_save').disabled = false; });
    }),
    cleanRow: el => {
      const c = (D().customers || []).find(x => x.r === +el.dataset.r); if (!c) return;
      S.cl = c;
      openSheet('Cleaning done', `<p><b>${esc(c.c)}</b><br>${esc([c.m, c.l, c.isn ? 'SN ' + c.isn : ''].filter(Boolean).join(' · '))}</p>${field('Cleaning date', `<input type="date" id="c_date" value="${today()}">`)}`,
        `<button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="saveClean">Save</button>`);
    },
    saveClean: async el => {
      const c = S.cl; if (!c) return;
      el.disabled = true;
      try { await save('cleaningDone', {r: c.r, customer: c.c || '', isn: c.isn || '', date: $('#c_date').value}, 'Cleaning saved ✓ next cleaning in 6 months'); } catch (e) { el.disabled = false; }
    },
    install: el => openSheet('New installation', installForm(el.dataset.cust), `<button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="saveInstall">Save</button>`),
    saveInstall: async el => {
      const f = formData('#finst');
      if (!f.customer || !f.model) return toast('Customer and model are needed', true);
      el.disabled = true;
      try { await save('addInstall', {inst: f}, 'Installation saved ✓'); } catch (e) { el.disabled = false; }
    },
    quoteFor: el => go('quote/new:' + encodeURIComponent(el.dataset.cust)),
    qAddLine: el => { S.qd.items.push({model: el.dataset.m || '', desc: el.dataset.d, qty: 1, unit: el.dataset.u || '', srp: '', price: el.dataset.p || ''}); qRender(); const ins = $$('.qline input[data-f=desc]'); const last = ins[ins.length - 1]; if (last && !el.dataset.d) last.focus(); },
    qDel: el => { S.qd.items.splice(+el.dataset.i, 1); qRender(); },
    qForm: el => { const q = qRead(); q.form = el.dataset.f; LS.set('brz_qform', q.form); S.qdKeep = S.qdArg; render(); },
    qSave: async el => {
      const q = qRead();
      if (!q.customer) return toast('Customer name is needed', true);
      if (!q.items.length) return toast('Add at least one item', true);
      el.disabled = true;
      try {
        const isNewInv = q.type === 'invoice' && !q.no, addAr = isNewInv && $('#q_ar') && $('#q_ar').checked;
        toast('Saving…', false, 60000);
        const r = await call('saveQuote', {quote: q, withData: !addAr});
        q.no = r.no;
        if (addAr) {
          try { const r2 = await call('newReceivable', {withData: true, rec: {project: (q.customer + ' ' + r.no).slice(0, 110), ref: r.no + (q.po ? ' / PO ' + q.po : ''), contract: String(q.total), balance: String(q.total), remarks: q.due ? 'due ' + fmtD(q.due, {year: 'numeric'}) : ''}}); r.data = r2.data; }
          catch (e) { toast('Invoice saved, but could not add to Money: ' + e.message, true); }
        }
        toast('Saved ✓ ' + r.no);
        if (el.dataset.print) printHtml(quoteDoc(q));
        S.forceRender = true;
        if (location.hash !== '#quote/' + r.no) history.replaceState(null, '', '#quote/' + r.no);
        if (applyData(r.data)) { S.forceRender = false; render(); } else await refresh(true);
      } catch (e) { toast(e.message, true); }
      el.disabled = false;
    },
    qStatus: () => {
      const q = S.qd;
      const inv = q.type === 'invoice';
      openSheet(inv ? 'Invoice status' : 'Quotation status', `<p class="muted">${esc(q.no)} · ${esc(q.customer)}</p>${choice('qst', inv ? ['Unpaid', 'Partially paid', 'Paid', 'Cancelled'] : ['Draft', 'Sent', 'Accepted', 'Lost'], q.status)}
        <p class="hint mt">${inv ? 'Payments are recorded in Money → Payment received.' : 'Accepted? Tap “Make invoice”, or add it in Money → New contract so the balance is tracked.'}</p>`,
        `<button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="qStatusSave">Save</button>`);
    },
    qStatusSave: async el => {
      const v = ($('input[name=qst]:checked') || {}).value; if (!v) return;
      el.disabled = true;
      try { await save('quoteStatus', {no: S.qd.no, status: v}, 'Status: ' + v); } catch (e) { el.disabled = false; }
    },
    docTab: el => { S.docTab = el.dataset.t; render(); },
    lang: () => {
      if (!window.BRZ_I18N) return;
      window.BRZ_I18N.set(lang() === 'ko' ? 'en' : 'ko');
      closeSheet(); shell(); render();
    },
    rate: async el => {
      const good = !!el.dataset.good;
      let why = '';
      if (!good) { why = window.prompt(tr('What was wrong or missing? (optional)')) || ''; }
      const a = (S.D.ask || []).find(x => x.id === el.dataset.id);
      try { await call('askRate', {id: el.dataset.id, good, why}); if (a) a.rating = good ? 'good' : 'bad: ' + why; toast(good ? 'Thanks! ✓' : 'Thanks — saved so we can teach GPT'); render(); } catch (e) { toast(e.message, true); }
    },
    help: () => {
      LS.set('brz_seen_help', true);
      const r = S.route || 'home';
      const tips = {
        schedule: ['Tap a day to see its jobs. Tap a job to change status (Confirmed / Done) or print the Service report.', 'New job: the blue “New job” button.'],
        stock: ['Tap a model to see stock and recent moves, then IN or OUT.', 'Unit came from the supplier = IN. Installed / sold = OUT.', 'Sold to a project but not installed yet → “Reserve for a project”.', 'Other = other brands, appliances, second-hand and customer units for repair.'],
        orders: ['To order = planned (Excel “FOR PO”). Add the PO # when you order it.', 'Delivery came → open the line → Received. Units / parts go IN to stock by itself (tick “Don’t add to stock” to add them yourself).'],
        customers: ['Search by name, place, model or serial number.', 'Open a customer → “Cleaned” after cleaning; next cleaning is set 6 months later.'],
        money: ['Customer paid → “Payment received”. The balance updates by itself.', 'New sale on credit → “New contract”. “Statement” prints a statement of account.'],
        quotes: ['New quotation → add items from stock (price fills in) → Save & print / PDF.', 'Quotation accepted → open it → “Make invoice”.'],
        quote: ['Type the customer, add items from stock, then Save & print / PDF.', 'Invoices can add themselves to Money so payments are tracked.'],
        ask: ['Ask like you talk to a person. English, Tagalog, Kapampangan or Korean.', 'Answer wrong or missing? Tap 👎 — then upload the right info in Materials for AI.'],
        materials: ['Upload price lists, LG brochures, warranty rules, sample documents, photos of papers.', 'Or tap “Write a rule / answer” and type it. GPT reads it from the next question.'],
        report: ['Choose units or parts and the month → Print / PDF for LG.']
      }[r] || ['Tap the big buttons on Home for daily work: New job, Unit in / out, Part in / out, Payment, Cleaning done, Quotation.', 'Not sure? Ask GPT (bottom middle) — e.g. “How do I record a unit we installed today?”'];
      openSheet('How to use', `
        <div class="list">${tips.map(t => `<div class="item" style="align-items:flex-start"><span class="qi c-blue" style="width:30px;height:30px;font-weight:800">✓</span><span class="grow" style="white-space:normal">${esc(t)}</span></div>`).join('')}</div>
        <div class="card mt" style="background:var(--brand-2);box-shadow:none"><b>Ask GPT in your language</b><div class="small" style="margin-top:4px">English · Tagalog / Taglish · Kapampangan · 한국어</div></div>
        <div class="card mt" style="box-shadow:none;border:1px solid var(--line)"><b>Everything you save goes to the BRIZAIR Office Sheet.</b><div class="small muted" style="margin-top:4px">Nothing is deleted. Made a mistake? Open it and fix it, or record a correction.</div></div>`,
        `<button class="btn" data-go="help">All instructions</button><button class="btn primary" data-act="close">OK, got it</button>`);
    },
    printForm: el => {
      const j = el.dataset.r ? (D().schedule || []).find(x => x.r === +el.dataset.r) : null;
      closeSheet(); printHtml(el.dataset.f === 'startup' ? startupDoc(j) : serviceDoc(j));
    },
    printReport: () => printHtml(reportDoc(), true),
    kNote: () => openSheet('Write a rule / answer', `<form id="fk">${field('Title', '<input name="title" placeholder="e.g. Cleaning price, Warranty rule">')}
        ${field('What should GPT know?', '<textarea name="text" style="min-height:180px" placeholder="e.g. Cleaning is ₱1,500 per split-type unit. Floor stand ₱3,000. Free check-up within 1 year of installation."></textarea>')}</form>`,
      `<button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="kNoteSave">Save</button>`),
    kNoteSave: async el => {
      const f = formData('#fk'); if (!f.text) return toast('Write something first', true);
      el.disabled = true;
      try { await save('kNote', f, 'Saved ✓ GPT will use it'); } catch (e) { el.disabled = false; }
    },
    kUpload: () => openSheet('Upload for GPT', `<form id="fku">
        <div class="f"><label>File or photo *</label><input type="file" name="file" id="ku_file" accept="image/*,.pdf,.xlsx,.xls,.docx,.doc,.csv,.txt,.pptx"><div class="hint">PDF, Excel, Word, photo of a document (max 15 MB)</div></div>
        ${field('Title', '<input name="title" placeholder="e.g. LG price list Nov 2026">')}
        ${field('Note for GPT (optional)', '<input name="note" placeholder="e.g. Use this for quotations from Nov 2026">')}</form>`,
      `<button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="kUploadSave">Upload</button>`),
    kUploadSave: async el => {
      const fi = $('#ku_file'), file = fi && fi.files[0];
      if (!file) return toast('Choose a file first', true);
      if (file.size > 15 * 1024 * 1024) return toast('File is too big (max 15 MB)', true);
      const f = formData('#fku');
      el.disabled = true; el.textContent = 'Uploading… (GPT is reading the file)';
      try {
        const b64 = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(file); });
        const r = await call('kUpload', {b64, name: file.name, mime: file.type, title: f.title || file.name, note: f.note, withData: true});
        closeSheet();
        if (applyData(r.data)) render(); else refresh(true);
        toast(r.chars ? `Uploaded ✓ GPT can read ${r.chars.toLocaleString()} characters` : 'Uploaded ✓ (no text found — add a note so GPT knows what it is)');
      } catch (e) { toast(e.message, true); el.disabled = false; el.textContent = 'Upload'; }
    },
    kHide: async el => {
      if (!confirmBox('Remove this from GPT\'s materials?')) return;
      try { await save('kHide', {id: el.dataset.id}, 'Removed'); } catch (e) { }
    },
    repKind: el => { S.rep.kind = el.dataset.k; render(); }
  };
  function confirmBox(msg) { return window.confirm(tr(msg)); }

  document.addEventListener('click', e => {
    const g = e.target.closest('[data-go]');
    if (g) { e.preventDefault(); closeSheet(); go(g.dataset.go); return; }
    const a = e.target.closest('[data-act]');
    if (a && ACT[a.dataset.act]) {
      if (a.tagName === 'INPUT' && a.type === 'radio') return;  // handled on change
      e.preventDefault(); ACT[a.dataset.act](a);
    }
  });
  async function uploadPhotos(input) {
    const j = (D().schedule || []).find(x => x.r === +input.dataset.photo);
    const files = Array.from(input.files || []);
    if (!j || !files.length) return;
    const msg = $('#photoMsg');
    let done = 0, got = false;
    for (const f of files) {
      try {
        if (msg) msg.textContent = tr('Uploading photo') + ` ${done + 1} / ${files.length}…`;
        const b64 = await shrinkPhoto(f);
        const last = done === files.length - 1;
        const r = await call('jobPhoto', {r: j.r, id: j.id, customer: j.customer, b64, mime: 'image/jpeg', last, count: files.length, withData: last});
        done++;
        if (last) got = applyData(r.data);
      } catch (e) { toast(e.message, true); break; }
    }
    if (done) { closeSheet(); if (got) render(); else await refresh(true); toast('📷 ' + done + ' ' + tr('photo(s) saved ✓')); }
  }
  /** phone photos are big: resize to max 1600 px JPEG (about 300 KB) before upload */
  function shrinkPhoto(file) {
    return new Promise((ok, no) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        const k = Math.min(1, 1600 / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        ok(c.toDataURL('image/jpeg', 0.82).split(',')[1]);
      };
      img.onerror = () => { URL.revokeObjectURL(url); no(new Error('Could not read this photo')); };
      img.src = url;
    });
  }
  document.addEventListener('change', e => {
    if (e.target.matches && e.target.matches('input[data-photo]')) { uploadPhotos(e.target); return; }
    if (e.target.matches && e.target.matches('input[data-onlphoto]')) { uploadOnlPhotos(e.target); return; }
    const a = e.target.closest('input[type=radio][data-act]');
    if (a && ACT[a.dataset.act]) ACT[a.dataset.act](a);
  });
  window.addEventListener('hashchange', render);
  // new website version → reload by itself (only when nothing is open or being typed), so staff never need to refresh
  const APP_V = +((($('script[src*="app.js"]') || {}).src || '').match(/[?&]v=(\d+)/) || [])[1] || 0;
  async function checkUpdate() {
    if (DEMO || !APP_V) return;
    try {
      const h = await (await fetch('index.html?cb=' + Date.now(), {cache: 'no-store'})).text();
      const v = +(h.match(/app\.js\?v=(\d+)/) || [])[1] || 0;
      const ae = document.activeElement, busy = $('.veil') || (ae && /INPUT|TEXTAREA|SELECT/.test(ae.tagName)) || document.body.classList.contains('printing');
      if (v > APP_V && !busy) location.reload();
    } catch (e) { /* offline — try next time */ }
  }
  setInterval(checkUpdate, 10 * 60000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkUpdate(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.t && Date.now() - (S._lastRefresh || 0) > 120000) { S._lastRefresh = Date.now(); refresh(true); } });

  /** one-time "What's new" popup — change NOTICE.id to show a new one; each phone shows it until "Got it" */
  const NOTICE = {id: '2026-12-18b', who: ['Ladie', 'Jheena'], go: 'quotes', goLabel: 'Open quotes', title: 'What’s new (Dec 18)', items: [
    ['📄 Quotation & SOA = your 4 Excel forms', 'New quotation → choose the form on top: ACU (aircon units), After-service (cleaning / repair) or Parts. “Save & print / PDF” gives the same layout as your Excel. “SOA” in Service SOA and “Statement” in Money now print your Statement of Account form.'],
    ['📦 Parts = your December file', 'Stock now matches your PARTS INVENTORY DECEMBER 2026 (533 pcs). Your 29 December IN / OUT are in each part’s moves, 11 new parts were added, and prices / LG cost follow your file. Old parts that are not in your file now show 0 (names kept).'],
    ['🛠️ Service history = your 5 AS Summary files', 'The main list is your AS SUMMARY REPORT. Besco, Clarkhills, Philexcel and Sinyang Mugs are 📁 folders on top — tap one to see the same boxes as the MAIN tab of that file (Elim 1, Elim 2A, Villa 1-9 …).'],
    ['👥 Customers = boxes like your Excel', 'Customer names are the same as the MAIN list of your Customers Records file. Tap a box to see all units in one table. “Cleaning due” and “Recent installations” are the buttons on top.']]};
  const noticeForMe = () => !NOTICE.who || (S.me && NOTICE.who.some(w => lc(S.me.name).startsWith(lc(w))));
  /** shows after login / start; if another window (help, a form) is open or she is typing, it waits and tries again */
  function showNotice(tries) {
    clearTimeout(S._noticeT);
    if (!S.t || !noticeForMe() || LS.get('brz_notice', '') === NOTICE.id) return;
    const ae = document.activeElement, typing = ae && /INPUT|TEXTAREA|SELECT/.test(ae.tagName) && !$('.pad');
    if ($('.veil') || typing || !S.D) { if ((tries || 0) < 200) S._noticeT = setTimeout(() => showNotice((tries || 0) + 1), 3000); return; }
    openSheet(NOTICE.title, `<div class="list">${NOTICE.items.map(x => `<div class="item"><span class="grow"><div class="t">${x[0]}</div><div class="s" style="white-space:normal">${x[1]}</div></span></div>`).join('')}</div>`,
      `<div class="btns" style="width:100%"><button class="btn" data-act="noticeOrders">${ic('log')} ${esc(NOTICE.goLabel || 'Open')}</button><button class="btn primary" data-act="noticeOk">Got it</button></div>`);
  }
  ACT.noticeOk = () => { LS.set('brz_notice', NOTICE.id); closeSheet(); setTimeout(showSurvey, 600); };
  ACT.noticeOrders = () => { LS.set('brz_notice', NOTICE.id); closeSheet(); go(NOTICE.go || 'hist'); };
  Object.assign(ACT, REQ_ACTS, HIST_ACTS, SER_ACTS, ONL_ACTS);

  function start() {
    shell();
    render();
    S._lastRefresh = Date.now();
    refresh(!!S.D);
    setTimeout(() => { showNotice(); if (!$('.veil')) showSurvey(); }, LS.get('brz_seen_help', false) ? 900 : 2500);
  }
  if (S.t) start(); else renderLogin();
  window.BRZ = {S, render, refresh};
})();
