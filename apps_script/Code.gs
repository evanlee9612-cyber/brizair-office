/**
 * BRIZAIR Office App — server (Google Apps Script web app)
 *
 * The website (GitHub Pages) talks to this script. All data stays in the
 * "BRIZAIR Office Sheet" (same tabs the Telegram bot reads).
 *
 * Deploy: Deploy → New deployment → Web app → Execute as: Me / Who has access: Anyone
 * Login: each person has a personal PIN (stored hashed in Script Properties, never in code).
 *   First time only: POST {a:'setup', users:[{name, role, pin}]} (works only while no users exist).
 *   To change PINs: run resetUsers() in the editor, then setup again.
 * Optional Telegram alert: Script Properties TG_TOKEN + TG_CHAT → every change is sent there.
 * AI answers: questions go to tab ASK. Sir Kim's PC (ask_relay.py + Codex/ChatGPT) picks them up with
 *   RELAY_KEY (Script Property, set once by Evan) and writes the answer back. Materials: tab KNOWLEDGE + Drive folder.
 */
var VERSION = '3.0';
var SHEET_ID = '1jahKP1N3VVmiBqSXlr3xbmJxORVAWFVQNtxMLyqbCKE';
var TZ = 'Asia/Manila';
var SESSION_DAYS = 90;
var JOBS = ['Install', 'Service (AS)', 'Cleaning', 'Survey', 'Delivery', 'Pull-out', 'Meeting', 'Other'];
var STATUSES = ['Scheduled', 'Confirmed', 'Pending', 'Done', 'Moved', 'Cancelled'];  // Pending = waiting (parts etc.), date can be empty
/** billing for service / cleaning jobs (SOA): new columns at the right end of SCHEDULE */
var BILL_COLS = ['Charge (청구 금액)', 'Paid (받은 금액)', 'Paid date (입금일)', 'Pay ref (영수증·메모)', 'Payment (수금 상태)'];
var PAY_ST = ['Unpaid', 'Partial', 'Paid', 'No charge'];
var METHODS = ['Cash', 'Bank', 'GCash', 'Check', 'Other'];
var MAIN_FOLDER_ID = '1mzJaWt2sPB2yck9vy4AtkVk0A8NKGzJH';  // BRIZAIR Office (Bot + Sheets)
var ARCHIVE_FOLDER_ID = '1tuE7gj_2PPsjovROzIKJ25zw9J4aa3w3';  // BRIZAIR Original Excel (2026-11-12), read only

// ───────────────────────── entry points ─────────────────────────
function doGet() {
  return out({ok: true, app: 'BRIZAIR Office', v: VERSION});
}

function doPost(e) {
  var req;
  try { req = JSON.parse(e.postData.contents); } catch (x) { return out({ok: false, error: 'bad request'}); }
  try {
    if (req.a === 'setup') return out(setup_(req));
    if (req.a === 'login') return out(login_(req));
    if (String(req.a).indexOf('relay') === 0) return out(relay_(req));
    var me = auth_(req.t);
    if (!me) return out({ok: false, error: 'login', msg: 'Please log in again.'});
    var f = ACTIONS[req.a];
    if (!f) return out({ok: false, error: 'unknown action'});
    var res = f(req, me);
    var ch = req.a === 'recSave' && RECS[req.k] && RECS[req.k].money ? ['money', 'log'] : CHANGES[req.a];
    if (res && res.ok && req.withData && req.a !== 'boot') res.data = boot_(req, me, ch || SECTIONS);  // fresh numbers in the same reply
    return out(res);
  } catch (err) {
    if (!(err && err.user)) { try { log_('system', 'error', String(err && err.message || err) + ' @' + req.a); } catch (x) {} }
    return out({ok: false, error: err && err.user ? 'input' : 'server', msg: String(err && err.message || err)});
  }
}

/** which data sections each save changes (sent back right away) */
var CHANGES = {addJob: ['schedule', 'log'], updateJob: ['schedule', 'log'], jobPay: ['schedule', 'log'], stockMove: ['stock', 'log'], payment: ['money', 'log'],
  newReceivable: ['money', 'log'], cleaningDone: ['customers', 'log'], addInstall: ['customers', 'log'], saveQuote: ['docs', 'log'],
  quoteStatus: ['docs', 'log'], resAdd: ['stock', 'log'], resSet: ['stock', 'log'], recSave: ['stock', 'log'], orderRecv: ['stock', 'log'], addItem: ['stock', 'log'], itemPrice: ['stock', 'log'], serialSold: ['stock', 'log'], jobPhoto: ['schedule', 'log'], onlineAdd: ['stock', 'log'], onlineSet: ['stock', 'log'], onlinePhoto: ['stock', 'log'], kNote: ['ask', 'log'], kUpload: ['ask', 'log'], kHide: ['ask', 'log'], askRate: ['ask', 'log']};

var ACTIONS = {
  boot: boot_,
  logout: logout_,
  addJob: addJob_,
  updateJob: updateJob_,
  jobPay: jobPay_,
  stockMove: stockMove_,
  resAdd: resAdd_,
  resSet: resSet_,
  recSave: recSave_,
  hist: hist_,
  itemPrice: itemPrice_,
  histImport: histImport_,
  serialSold: serialSold_,
  orderRecv: orderRecv_,
  addItem: addItem_,
  payment: payment_,
  newReceivable: newReceivable_,
  cleaningDone: cleaningDone_,
  addInstall: addInstall_,
  saveQuote: saveQuote_,
  quoteStatus: quoteStatus_,
  ask: ask_,
  askGet: askGet_,
  askRate: askRate_,
  jobPhoto: jobPhoto_,
  onlineAdd: onlineAdd_,
  onlineSet: onlineSet_,
  onlinePhoto: onlinePhoto_,
  kNote: kNote_,
  kUpload: kUpload_,
  kHide: kHide_
};

/** an error caused by what the person typed (shown to them, not logged as a system error) */
function bad_(msg) { var e = new Error(msg); e.user = true; return e; }

function out(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

// ───────────────────────── login ─────────────────────────
function hash_(s) {
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'brizair|' + s, Utilities.Charset.UTF_8);
  return b.map(function (x) { return ('0' + (x & 255).toString(16)).slice(-2); }).join('');
}

function users_() {
  return JSON.parse(PropertiesService.getScriptProperties().getProperty('USERS') || '[]');
}

function setup_(req) {
  var props = PropertiesService.getScriptProperties();
  if (users_().length) return {ok: false, error: 'already set up'};
  var list = (req.users || []).filter(function (u) { return u.name && /^\d{6}$/.test(String(u.pin || '')); });
  if (!list.length) return {ok: false, error: 'no users'};
  props.setProperty('USERS', JSON.stringify(list.map(function (u) {
    return {name: String(u.name).slice(0, 40), role: u.role === 'owner' ? 'owner' : 'staff', h: hash_(String(u.pin))};
  })));
  return {ok: true, users: list.length};
}

function login_(req) {
  var cache = CacheService.getScriptCache();
  var fails = +(cache.get('fails') || 0);
  if (fails >= 10) return {ok: false, error: 'locked', msg: 'Too many wrong PINs. Wait 15 minutes.'};
  var pin = String(req.pin || '');
  var h = hash_(pin);
  var u = users_().filter(function (x) { return x.h === h; })[0];
  if (!/^\d{6}$/.test(pin) || !u) {
    cache.put('fails', String(fails + 1), 900);
    return {ok: false, error: 'pin', msg: 'Wrong PIN. Please try again.'};
  }
  var t = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  var props = PropertiesService.getScriptProperties();
  props.setProperty('S_' + t, JSON.stringify({n: u.name, r: u.role, x: Date.now() + SESSION_DAYS * 864e5}));
  pruneSessions_(props);
  log_(u.name, 'login', req.device ? String(req.device).slice(0, 80) : '');
  return {ok: true, t: t, me: {name: u.name, role: u.role}};
}

function auth_(t) {
  if (!t || !/^[0-9a-f]{64}$/.test(t)) return null;
  var props = PropertiesService.getScriptProperties();
  var s = props.getProperty('S_' + t);
  if (!s) return null;
  s = JSON.parse(s);
  if (s.x < Date.now()) { props.deleteProperty('S_' + t); return null; }
  return {name: s.n, role: s.r, t: t};
}

function logout_(req, me) {
  PropertiesService.getScriptProperties().deleteProperty('S_' + me.t);
  return {ok: true};
}

function pruneSessions_(props) {
  var all = props.getProperties(), now = Date.now();
  Object.keys(all).forEach(function (k) {
    if (k.indexOf('S_') === 0) { try { if (JSON.parse(all[k]).x < now) props.deleteProperty(k); } catch (x) { props.deleteProperty(k); } }
  });
}

/** Run in the editor to remove all PINs and sessions (then set up again). */
function resetUsers() {
  var props = PropertiesService.getScriptProperties();
  Object.keys(props.getProperties()).forEach(function (k) { if (k === 'USERS' || k.indexOf('S_') === 0) props.deleteProperty(k); });
}

/** Run once in the editor to approve access (sheet + Drive uploads + Telegram alerts). */
function authorize() {
  SpreadsheetApp.openById(SHEET_ID).getName();
  DriveApp.getFolderById(MAIN_FOLDER_ID).getName();
  Drive.Files.list({pageSize: 1});
  UrlFetchApp.fetch('https://www.google.com', {muteHttpExceptions: true});
  Logger.log('OK');
}

// ───────────────────────── sheet helpers ─────────────────────────
var _ss = null;
function ss_() { return _ss || (_ss = SpreadsheetApp.openById(SHEET_ID)); }
function sh_(name) {
  var s = ss_().getSheetByName(name);
  if (!s) throw new Error('Tab missing: ' + name);
  return s;
}
function norm_(h) { return String(h).replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase(); }

var _fast = false, _pre = null;
/** read many tabs in ONE request (Sheets API) — much faster than one by one. Falls back to the normal way on any problem. */
function prefetch_(names) {
  _pre = null; _fast = false;
  try {
    if (typeof Sheets === 'undefined') return;
    var res = Sheets.Spreadsheets.Values.batchGet(SHEET_ID, {ranges: names.map(function (n) { return "'" + n.replace(/'/g, "''") + "'"; }),
      valueRenderOption: 'UNFORMATTED_VALUE', dateTimeRenderOption: 'SERIAL_NUMBER'});
    var pre = {};
    (res.valueRanges || []).forEach(function (vr, i) {
      var rows = vr.values || [[]], w = 0;
      rows.forEach(function (r) { if (r.length > w) w = r.length; });
      pre[names[i]] = rows.map(function (r) { while (r.length < w) r.push(''); return r; });
    });
    _pre = pre; _fast = true;
  } catch (x) { _pre = null; _fast = false; }
}
function table_(name, keyCol) {
  if (_pre && _pre[name]) {
    var pv = _pre[name], ph = (pv[0] || []).map(norm_), pidx = {};
    ph.forEach(function (h, i) { if (h && pidx[h] === undefined) pidx[h] = i; });
    return {sh: null, vals: pv, head: ph, idx: pidx, lc: (pv[0] || []).length};
  }
  var sh = sh_(name);
  var vals = sh.getDataRange().getValues();
  var lc = vals[0] ? vals[0].length : 0;
  var head = vals[0].map(norm_);
  var idx = {};
  head.forEach(function (h, i) { if (h && idx[h] === undefined) idx[h] = i; });
  return {sh: sh, vals: vals, head: head, idx: idx, lc: lc};
}
function col_(T, name) {
  var i = T.idx[name.toLowerCase()];
  if (i === undefined) throw new Error('Column missing: ' + name);
  return i;
}
function colOpt_(T, name) { var i = T.idx[name.toLowerCase()]; return i === undefined ? -1 : i; }

function serialToIso_(n) {  // Google Sheets day number → yyyy-mm-dd (no time zone shift)
  var ms = Math.round((n - 25569) * 86400000), d = new Date(ms);
  var y = d.getUTCFullYear(), m = d.getUTCMonth() + 1, dd = d.getUTCDate();
  return y + '-' + (m < 10 ? '0' : '') + m + '-' + (dd < 10 ? '0' : '') + dd;
}
function d_(v) {
  if (typeof v === 'number' && v > 20000 && v < 2958466 && _fast) return serialToIso_(v);  // 1954..9999
  if (v instanceof Date && !isNaN(v)) {  // script time zone = Asia/Manila, so local getters are Manila dates (fast)
    var y = v.getFullYear(), m = v.getMonth() + 1, d = v.getDate();
    return y + '-' + (m < 10 ? '0' : '') + m + '-' + (d < 10 ? '0' : '') + d;
  }
  var s = String(v || '').trim(), m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return m[3] + '-' + ('0' + m[1]).slice(-2) + '-' + ('0' + m[2]).slice(-2);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '';
}
function n_(v) {
  if (typeof v === 'number') return v;
  var s = String(v || '').replace(/[,₱\s]/g, '');
  return s && !isNaN(+s) ? +s : null;
}
function s_(v) {
  if (v instanceof Date) return d_(v);
  return v === null || v === undefined ? '' : String(v).trim();
}
function toDate_(iso) {
  var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) throw bad_('Bad date: ' + iso);
  return new Date(+m[1], +m[2] - 1, +m[3]);
}
function clip_(v, n) {
  var s = String(v === undefined || v === null ? '' : v).trim().slice(0, n || 300);
  if (/^[=+\-@]/.test(s) || /^[\d\s\/\-.:,]+([ap]m)?$/i.test(s) || /^\d{1,2}[\/\-][a-z]{3}/i.test(s)) s = "'" + s;  // keep as plain text
  return s;
}
function today_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function id_(p) { return 'BRZ-' + p + '-' + Utilities.formatDate(new Date(), TZ, 'yyyyMMdd') + '-9' + ('000' + Math.floor(Math.random() * 10000)).slice(-4); }

function lastRowOf_(T, ci) {
  for (var r = T.vals.length - 1; r >= 1; r--) if (s_(T.vals[r][ci]) !== '') return r + 1;
  return 1;
}

/** write {header: value} into a row (only listed headers; formulas elsewhere stay) */
function writeRow_(T, row, obj) {
  Object.keys(obj).forEach(function (h) {
    var ci = colOpt_(T, h);
    if (ci >= 0) T.sh.getRange(row, ci + 1).setValue(obj[h]);
  });
}

function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { var r = fn(); SpreadsheetApp.flush(); return r; } finally { lock.releaseLock(); }
}

function log_(who, action, details) {
  var ss = ss_(), sh = ss.getSheetByName('APP LOG');
  if (!sh) {
    sh = ss.insertSheet('APP LOG');
    sh.getRange(1, 1, 1, 4).setValues([['Time (시간)', 'Who (누가)', 'Action (무엇)', 'Details (내용)']]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.setColumnWidths(1, 1, 140); sh.setColumnWidths(2, 2, 110); sh.setColumnWidth(4, 520);
  }
  sh.appendRow([Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'), who, action, String(details || '').slice(0, 500)]);
}

function notify_(text) {
  var p = PropertiesService.getScriptProperties();
  var tok = p.getProperty('TG_TOKEN'), chat = p.getProperty('TG_CHAT');
  if (!tok || !chat) return;
  try {
    UrlFetchApp.fetch('https://api.telegram.org/bot' + tok + '/sendMessage',
      {method: 'post', payload: {chat_id: chat, text: text, disable_web_page_preview: 'true'}, muteHttpExceptions: true});
  } catch (x) {}
}

function done_(me, action, details, alert) {
  log_(me.name, action, details);
  notify_((alert || '📝') + ' ' + me.name + ' · ' + action + '\n' + details);
}

// ───────────────────────── read everything ─────────────────────────
/** Read data for the website. parts = which sections (default all). Saves ask only for what changed (faster). */
var SECTIONS = ['stock', 'schedule', 'money', 'customers', 'docs', 'ask', 'log'];
function boot_(req, me, parts) {
  var t0 = Date.now(), tm = {};
  var want = {};
  (parts || SECTIONS).forEach(function (k) { want[k] = true; });
  var out = {ok: true, me: {name: me.name, role: me.role}, at: new Date().toISOString(), v: VERSION, sections: parts || SECTIONS,
    sheetUrl: 'https://docs.google.com/spreadsheets/d/' + SHEET_ID + '/edit', jobs: JOBS, statuses: STATUSES, methods: METHODS};
  var T, i, names = [];
  if (want.stock) names.push('UNITS', 'PARTS', 'UNIT IN-OUT', 'PART IN-OUT', RES_TAB, 'ORDERS', 'OTHER STOCK', 'PART ISSUES', 'SUPPLIERS', 'MATERIAL PRICES', 'REQUESTS', 'UNIT SERIALS');
  if (want.schedule) names.push('SCHEDULE');
  if (want.money) names.push('RECEIVABLES', 'PAYMENTS', 'OLD PAYMENTS', 'PAYABLES', 'CASH');
  if (want.customers) names.push('CUSTOMERS');
  if (req && req.slow) { _pre = null; _fast = false; } else prefetch_(names);
  out.fast = _fast;
  if (want.stock) {
    T = table_('UNITS');
    out.units = rows_(T, function (r, i) {
      var item = s_(r[col_(T, 'item')]); if (!item) return null;
      return {r: i + 1, item: item, type: s_(r[col_(T, 'type')]), hp: s_(r[col_(T, 'hp')]), start: n_(r[col_(T, 'start nov 1')]) || 0,
        now: n_(r[col_(T, 'now')]) || 0, srp: n_(r[col_(T, 'srp')]), cost: n_(r[col_(T, 'cost')]),
        supplier: s_(r[colOpt_(T, 'supplier')]), notes: s_(r[colOpt_(T, 'notes')])};
    });
    T = table_('PARTS');
    out.parts = rows_(T, function (r, i) {
      var item = s_(r[col_(T, 'item')]); if (!item) return null;
      return {r: i + 1, item: item, pn: s_(r[colOpt_(T, 'part no.')]), group: s_(r[colOpt_(T, 'group')]),
        start: n_(r[col_(T, 'start nov 1')]) || 0, now: n_(r[col_(T, 'now')]) || 0,
        price: n_(r[colOpt_(T, 'customer price w/ vat')]), cost: n_(r[colOpt_(T, 'lg cost')]), notes: s_(r[colOpt_(T, 'notes')])};
    });
    out.unitLog = moves_('UNIT IN-OUT');
    out.partLog = moves_('PART IN-OUT');
    out.unitRes = resRows_();
    Object.keys(RECS).forEach(function (k) { if (!RECS[k].money && !RECS[k].lazy) out[k] = recRows_(k); });
    tm.stock = Date.now() - t0;
  }
  if (want.schedule) {
    T = table_('SCHEDULE');
    out.schedule = rows_(T, function (r, i) {
      var date = d_(r[col_(T, 'date')]), cust = s_(r[col_(T, 'customer')]);
      if (!date && !cust) return null;
      return {r: i + 1, date: date, time: timeStr_(r[col_(T, 'time')]), job: s_(r[col_(T, 'job')]), customer: cust,
        location: s_(r[col_(T, 'location')]), units: s_(r[col_(T, 'units / model')]), tech: s_(r[col_(T, 'technician')]),
        status: s_(r[col_(T, 'status')]) || 'Scheduled', notes: s_(r[col_(T, 'notes')]), by: s_(r[colOpt_(T, 'added by')]),
        id: s_(r[colOpt_(T, 'bot record id')]), photos: s_(r[colOpt_(T, 'photos')]),
        charge: n_(r[colOpt_(T, 'charge')]), paid: n_(r[colOpt_(T, 'paid')]), paidDate: d_(r[colOpt_(T, 'paid date')]),
        payRef: s_(r[colOpt_(T, 'pay ref')]), pay: s_(r[colOpt_(T, 'payment')])};
    });
    tm.schedule = Date.now() - t0;
  }
  if (want.money) {
    T = table_('RECEIVABLES');
    var recs = [], total = null;
    for (i = 1; i < T.vals.length; i++) {
      var r = T.vals[i], proj = s_(r[col_(T, 'customer / project')]);
      if (/^total/i.test(proj)) { total = n_(r[col_(T, 'balance now')]); break; }
      if (!proj) continue;
      recs.push({r: i + 1, no: s_(r[col_(T, 'no.')]), project: proj, ref: s_(r[colOpt_(T, 'ref')]),
        contract: s_(r[col_(T, 'contract price')]), bal0: n_(r[col_(T, 'balance nov 12')]) || 0, paid: n_(r[col_(T, 'new payments')]) || 0,
        bal: n_(r[col_(T, 'balance now')]) || 0, status: s_(r[col_(T, 'status')]), remarks: s_(r[col_(T, 'remarks')])});
    }
    out.receivables = recs;
    out.arTotal = total;
    T = table_('PAYMENTS');
    out.payments = rows_(T, function (r, i) {
      var amt = n_(r[col_(T, 'amount')]), proj = s_(r[col_(T, 'customer / project')]);
      if (!proj && amt === null) return null;
      return {r: i + 1, date: d_(r[col_(T, 'date')]), project: proj, amount: amt || 0, method: s_(r[col_(T, 'method')]),
        by: s_(r[colOpt_(T, 'received by')]), notes: s_(r[colOpt_(T, 'notes')])};
    });
    if (_pre && _pre['OLD PAYMENTS'] || ss_().getSheetByName('OLD PAYMENTS')) {
      T = table_('OLD PAYMENTS');
      out.oldPayments = rows_(T, function (r, i) {
        var proj = s_(r[col_(T, 'customer / project')]), amt = n_(r[col_(T, 'amount')]);
        if (!proj && amt === null) return null;
        var dv = r[col_(T, 'date')];
        return {r: i + 1, project: proj, date: d_(dv) || s_(dv), amount: amt || 0};
      });
    }
    Object.keys(RECS).forEach(function (k) { if (RECS[k].money && !RECS[k].lazy) out[k] = recRows_(k); });
    // payroll lines in the daily cash book are owner-only (staff get the book without them)
    if (me.role !== 'owner' && out.dailybook) out.dailybook = out.dailybook.filter(function (r) { return !/payroll|salary|allowance/i.test(String(r.item || '')); });
    tm.money = Date.now() - t0;
  }
  if (want.customers) {
    T = table_('CUSTOMERS');
    var C = {c: col_(T, 'customer'), co: col_(T, 'company / project'), l: col_(T, 'location'), inv: col_(T, 'invoice date'),
      m: col_(T, 'model'), d: col_(T, 'description'), q: col_(T, 'qty'), isn: col_(T, 'indoor sn'),
      ii: col_(T, 'indoor installed'), osn: col_(T, 'outdoor sn'), oi: col_(T, 'outdoor installed'),
      lc: col_(T, 'last cleaning'), nc: col_(T, 'next cleaning'), rem: colOpt_(T, 'remarks')};
    out.customers = rows_(T, function (r, i) {
      var c = s_(r[C.c]), m = s_(r[C.m]);
      if (!c && !m) return null;
      if (/^(model|indoor serial #|serial #)$/i.test(s_(r[C.isn])) || /^model$/i.test(m)) return null;  // repeated header rows
      var o = {r: i + 1, c: c, co: s_(r[C.co]), l: s_(r[C.l]), m: m, d: s_(r[C.d]), q: s_(r[C.q]),
        isn: s_(r[C.isn]), osn: s_(r[C.osn]), inst: d_(r[C.ii]) || d_(r[C.oi]), inv: d_(r[C.inv]),
        lc: d_(r[C.lc]), nc: d_(r[C.nc]), rem: C.rem >= 0 ? s_(r[C.rem]) : ''};
      Object.keys(o).forEach(function (k) { if (o[k] === '') delete o[k]; });
      return o;
    });
    tm.customers = Date.now() - t0;
  }
  if (want.docs) {
    out.quotes = [];
    ['QUOTES', 'INVOICES'].forEach(function (tab) {
      var qs = ss_().getSheetByName(tab);
      if (!qs) return;
      var v = qs.getDataRange().getValues();
      for (var k = 1; k < v.length; k++) {
        var r = v[k];
        if (!r[0]) continue;
        var data = {}; try { data = JSON.parse(r[8] || '{}'); } catch (x) {}
        out.quotes.push({r: k + 1, no: s_(r[0]), type: tab === 'INVOICES' ? 'invoice' : 'quote', date: d_(r[1]), customer: s_(r[2]), project: s_(r[3]),
          total: n_(r[4]) || 0, status: s_(r[5]), by: s_(r[6]), updated: s_(r[7]), data: data});
      }
    });
    tm.docs = Date.now() - t0;
  }
  if (want.ask) {
    var all = askRows_(400);
    out.ask = all.slice(-40);
    out.needs = all.filter(function (r) { return r.missing || /^bad/.test(r.rating) || r.status === 'error'; }).slice(-40).reverse()
      .map(function (r) { return {id: r.id, time: r.time, who: r.who, q: r.q, missing: r.missing, rating: r.rating}; });
    out.know = knowRows_(false).map(function (k) { k.text = String(k.text || '').slice(0, 280); return k; });
    var seen = +(CacheService.getScriptCache().get('RELAY_SEEN') || 0);
    out.aiOnline = seen > 0 && Date.now() - seen < 3 * 60000;
    out.aiSeen = seen ? new Date(seen).toISOString() : '';
    tm.ask = Date.now() - t0;
  }
  if (want.log) {
    var lg = ss_().getSheetByName('APP LOG');
    out.log = [];
    if (lg && lg.getLastRow() > 1) {
      var n = Math.min(40, lg.getLastRow() - 1);
      out.log = lg.getRange(lg.getLastRow() - n + 1, 1, n, 4).getDisplayValues().reverse()
        .filter(function (r) { return r[2] !== 'login'; })
        .map(function (r) { return {time: r[0], who: r[1], action: r[2], details: r[3]}; });
    }
  }
  _pre = null; _fast = false;
  tm.total = Date.now() - t0;
  out.ms = tm;
  return out;
}

function rows_(T, fn) {
  var o = [];
  for (var i = 1; i < T.vals.length; i++) { var x = fn(T.vals[i], i); if (x) o.push(x); }
  return o;
}

function timeStr_(v) {
  if (_fast && typeof v === 'number' && v >= 0 && v < 1) {
    var mins = Math.round(v * 1440), h = Math.floor(mins / 60) % 24, mi = mins % 60;
    return (h % 12 || 12) + ':' + (mi < 10 ? '0' : '') + mi + ' ' + (h < 12 ? 'AM' : 'PM');
  }
  if (v instanceof Date) return Utilities.formatDate(v, TZ, 'h:mm a');
  return s_(v);
}

function moves_(name) {
  var T = table_(name);
  return rows_(T, function (r, i) {
    var item = s_(r[col_(T, 'item')]); if (!item) return null;
    return {r: i + 1, date: d_(r[col_(T, 'date')]), item: item, dir: s_(r[col_(T, 'in / out')]).toUpperCase(),
      qty: n_(r[col_(T, 'qty')]) || 0, party: s_(r[col_(T, 'customer / supplier')]), ref: s_(r[col_(T, 'po / invoice #')]),
      by: s_(r[col_(T, 'by')]), notes: s_(r[col_(T, 'notes')]), cost: n_(r[colOpt_(T, norm_(MOVE_COST))]), price: n_(r[colOpt_(T, norm_(MOVE_PRICE))])};
  });
}

// ───────────────────────── units reserved for a project (still in stock until installed) ─────────────────────────
var RES_TAB = 'UNIT RESERVED';
var RES_HEAD = ['ID', 'Date (날짜)', 'Item (모델)', 'Qty (수량)', 'Customer / Project (손님·현장)', 'PO / Ref (PO 번호)', 'Status (상태)',
  'Done date (끝난 날)', 'By (누가)', 'Notes (메모)'];
function resSheet_() {
  var ss = ss_(), sh = ss.getSheetByName(RES_TAB);
  if (!sh) {
    sh = ss.insertSheet(RES_TAB);
    sh.getRange(1, 1, 1, RES_HEAD.length).setValues([RES_HEAD]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}
function resRows_() {
  if (!(_pre && _pre[RES_TAB]) && !ss_().getSheetByName(RES_TAB)) return [];
  var T = table_(RES_TAB);
  return rows_(T, function (r, i) {
    var item = s_(r[col_(T, 'item')]); if (!item) return null;
    return {r: i + 1, id: s_(r[col_(T, 'id')]), date: d_(r[col_(T, 'date')]), item: item, qty: n_(r[col_(T, 'qty')]) || 0,
      party: s_(r[col_(T, 'customer / project')]), ref: s_(r[col_(T, 'po / ref')]), status: s_(r[col_(T, 'status')]) || 'Reserved',
      done: d_(r[colOpt_(T, 'done date')]), by: s_(r[colOpt_(T, 'by')]), notes: s_(r[colOpt_(T, 'notes')])};
  });
}
function resAdd_(req, me) {
  var x = req.res || {}, qty = Math.round(+x.qty);
  if (!(qty > 0 && qty < 1000)) throw bad_('Qty must be 1 or more');
  if (!String(x.party || '').trim()) throw bad_('Write the customer / project');
  return withLock_(function () {
    var L = table_('UNITS'), ic = col_(L, 'item'), found = false;
    for (var i = 1; i < L.vals.length; i++) if (s_(L.vals[i][ic]) === x.item) { found = true; break; }
    if (!found) throw bad_('Item not found in UNITS: ' + x.item);
    resSheet_();
    var T = table_(RES_TAB), row = lastRowOf_(T, col_(T, 'item')) + 1;
    writeRow_(T, row, {'id': id_('R'), 'date': toDate_(x.date || today_()), 'item': x.item, 'qty': qty, 'customer / project': clip_(x.party, 160),
      'po / ref': clip_(x.ref, 80), 'status': 'Reserved', 'by': me.name, 'notes': clip_(x.notes, 300)});
    done_(me, 'Unit reserved', qty + ' × ' + x.item + ' · ' + x.party + (x.ref ? ' · ' + x.ref : ''), '📌');
    return {ok: true, r: row};
  });
}
/** Installed (→ stock OUT, same qty) or Cancelled. Part of the qty: the rest stays reserved. */
function resSet_(req, me) {
  var st = String(req.status || ''), r = +req.r;
  if (st !== 'Installed' && st !== 'Cancelled') throw bad_('Bad status');
  return withLock_(function () {
    var T = table_(RES_TAB);
    if (!(r >= 2 && r <= T.vals.length)) throw bad_('Not found. Please refresh.');
    var cur = T.vals[r - 1], id = s_(cur[col_(T, 'id')]);
    if (!id || id !== String(req.id || '')) throw bad_('This was changed by someone else. Please refresh.');
    var now = s_(cur[col_(T, 'status')]) || 'Reserved';
    if (now !== 'Reserved') throw bad_('Already ' + now);
    var have = n_(cur[col_(T, 'qty')]) || 0, qty = Math.round(+req.qty || have);
    if (!(qty > 0 && qty <= have)) throw bad_('Qty must be 1 to ' + have);
    var item = s_(cur[col_(T, 'item')]), party = s_(cur[col_(T, 'customer / project')]), ref = s_(cur[col_(T, 'po / ref')]);
    var day = toDate_(req.date || today_());
    if (st === 'Installed') {
      var M = table_('UNIT IN-OUT'), mr = lastRowOf_(M, col_(M, 'item')) + 1;
      writeRow_(M, mr, {'date': day, 'item': item, 'in / out': 'OUT', 'qty': qty, 'customer / supplier': clip_(party, 120),
        'po / invoice #': clip_(ref, 60), 'by': me.name, 'notes': clip_('Installed (reserved ' + id + ')' + (req.notes ? ' ' + req.notes : ''), 300)});
    }
    if (qty < have) {
      T.sh.getRange(r, col_(T, 'qty') + 1).setValue(have - qty);
      var nr = lastRowOf_(T, col_(T, 'item')) + 1;
      writeRow_(T, nr, {'id': id_('R'), 'date': cur[col_(T, 'date')], 'item': item, 'qty': qty, 'customer / project': clip_(party, 160),
        'po / ref': clip_(ref, 80), 'status': st, 'done date': day, 'by': me.name, 'notes': clip_('Part of ' + id + (req.notes ? ' · ' + req.notes : ''), 300)});
    } else {
      var o = {'status': st, 'done date': day};
      if (req.notes) o['notes'] = clip_((s_(cur[colOpt_(T, 'notes')]) ? s_(cur[colOpt_(T, 'notes')]) + ' · ' : '') + req.notes, 300);
      writeRow_(T, r, o);
    }
    done_(me, st === 'Installed' ? 'Reserved unit installed' : 'Reservation cancelled', qty + ' × ' + item + ' · ' + party, st === 'Installed' ? '🚚' : '✖');
    return {ok: true};
  });
}

// ───────────────────────── simple record tabs (from Ladie's Excel: orders, other stock, missing parts, suppliers) ─────────────────────────
var RECS = {
  orders: {tab: 'ORDERS', pre: 'O', need: ['item', 'qty'], cols: [['id', 'ID'], ['status', 'Status (상태)'], ['po', 'PO # (발주 번호)'], ['date', 'Date (날짜)', 'date'],
    ['supplier', 'Supplier (공급처)'], ['kind', 'Kind (종류)'], ['item', 'Item (모델·부품)'], ['qty', 'Qty (수량)', 'num'], ['got', 'Received (입고)', 'num'],
    ['rate', 'Rate each (원가)', 'num'], ['for', 'For (손님·현장)'], ['notes', 'Notes (메모)']]},
  other: {tab: 'OTHER STOCK', pre: 'X', need: ['item'], cols: [['id', 'ID'], ['cat', 'Category (분류)'], ['item', 'Item / Model (모델)'], ['desc', 'Description (설명)'],
    ['sn', 'Serial # (시리얼)'], ['qty', 'Qty (수량)', 'num'], ['cost', 'Cost each (원가)', 'num'], ['srp', 'SRP (손님가)', 'num'], ['loc', 'Location (위치)'],
    ['cust', 'Customer (손님)'], ['status', 'Status (상태)'], ['notes', 'Remarks (메모)'], ['upd', 'Updated (수정일)', 'date']]},
  issues: {tab: 'PART ISSUES', pre: 'I', need: ['item'], cols: [['id', 'ID'], ['date', 'Date (날짜)', 'date'], ['pn', 'Part # (부품번호)'], ['item', 'Part (부품)'],
    ['qty', 'Qty (수량)', 'num'], ['type', 'Type (종류)'], ['since', 'Since (언제부터)'], ['status', 'Status (상태)'], ['notes', 'Remarks (메모)']]},
  suppliers: {tab: 'SUPPLIERS', pre: 'V', need: ['name'], cols: [['id', 'ID'], ['name', 'Name (공급처)'], ['supplies', 'Supplies (취급 품목)'], ['contact', 'Contact person (담당자)'],
    ['phone', 'Phone (전화)'], ['email', 'Email (이메일)'], ['addr', 'Address (주소)'], ['notes', 'Notes (메모)']]},
  payables: {tab: 'PAYABLES', pre: 'Y', money: true, need: ['name', 'amount'], cols: [['id', 'ID'], ['due', 'Due (기한)'], ['name', 'Pay to (거래처)'],
    ['amount', 'Amount (금액)', 'num'], ['status', 'Status (상태)'], ['paid', 'Paid date (지급일)', 'date'], ['notes', 'Notes (메모)'], ['upd', 'Updated (수정일)', 'date']]},
  cash: {tab: 'CASH', pre: 'C', money: true, need: ['date'], cols: [['id', 'ID'], ['date', 'Date (날짜)', 'date'], ['hand', 'Cash on hand (현금)', 'num'],
    ['bri', 'Bank BRIZAIR CORP (은행)', 'num'], ['good', 'Bank GOODLIVING CORP (은행)', 'num'], ['by', 'By (작성)'], ['notes', 'Notes (메모)']]},
  // daily cash book (DAILY CASH BOOK tab): one row per cash/check/bank line from the daily cash report
  dailybook: {tab: 'DAILY CASH BOOK', pre: 'D', money: true, need: ['date', 'item'], cols: [['id', 'ID'], ['date', 'Date (날짜)', 'date'], ['type', 'Type (구분)'],
    ['item', 'Item (항목)'], ['ref', 'Ref / PO# (번호)'], ['party', 'Party (상대)'], ['cin', 'Cash in (현금 수입)', 'num'], ['cout', 'Cash out (현금 지출)', 'num'],
    ['chk', 'Check / bank in (수표·은행 입금)', 'num'], ['method', 'Method (방식)'], ['status', 'Status (상태)'], ['notes', 'Notes (메모)']]},
  requests: {tab: 'REQUESTS', pre: 'Q', need: ['text'], cols: [['id', 'ID'], ['date', 'Date (날짜)', 'date'], ['who', 'Who (누가)'], ['type', 'Type (종류)'],
    ['text', 'Request (요청)'], ['status', 'Status (상태)'], ['reply', 'Reply (답)'], ['upd', 'Updated (수정일)', 'date']]},
  // service history per customer (from Ladie's AS SUMMARY REPORT + new lines). lazy = not in boot, read with action 'hist'
  hist: {tab: 'SERVICE HISTORY', pre: 'H', lazy: true, need: ['cust'], cols: [['id', 'ID'], ['cust', 'Customer (고객)'], ['date', 'Date (날짜)', 'dtxt'],
    ['grp', 'Group (구분)'], ['name', 'Name / branch (이름·지점)'], ['loc', 'ACU location (위치)'], ['addr', 'Address (주소)'],
    ['svc', 'Service / complaint (요청·고장)'], ['find', 'Technical findings (점검 결과)'], ['model', 'Model (모델)'], ['work', 'Work done (한 작업)'],
    ['tech', 'Technicians (기사)'], ['qty', 'Qty (수량)'], ['amount', 'Amount (단가)'], ['total', 'Total (합계)'], ['pay', 'Payment (결제)'],
    ['note', 'Note (메모)'], ['head', 'Heading (제목줄)'], ['src', 'Source (출처)'], ['by', 'Added by (작성)']]},
  // one machine (set) per line with its serial numbers (from Ladie's AIRCON UNIT INVENTORY W. SERIAL + Sales Report). unit = UNITS item name
  serials: {tab: 'UNIT SERIALS', pre: 'N', need: ['model'], cols: [['id', 'ID'], ['status', 'Status (상태)'], ['unit', 'Stock item (재고 품목)'], ['model', 'Model (모델)'],
    ['desc', 'Description (설명)'], ['isn', 'Indoor SN (실내기 시리얼)'], ['osn', 'Outdoor SN (실외기 시리얼)'], ['pmodel', 'Panel model (판넬 모델)'], ['psn', 'Panel SN (판넬 시리얼)'],
    ['po', 'PO # (발주 번호)'], ['din', 'Date in (입고일)', 'dtxt'], ['cost', 'LG cost (원가)', 'num'], ['cust', 'Customer (손님)'], ['idate', 'Installed (설치일)', 'dtxt'],
    ['price', 'Customer price (손님가)', 'num'], ['notes', 'Notes (메모)'], ['src', 'Source (출처)'], ['upd', 'Updated (수정일)', 'date']]},
  // online shop orders (Shopee / Lazada / Facebook / walk-in): 1 row per part line, same Channel + Order # = one order.
  // own = changed only by onlineAdd / onlineSet (so stock OUT / back IN always follows the status)
  online: {tab: 'ONLINE ORDERS', pre: 'E', own: true, cols: [['id', 'ID'], ['date', 'Date (주문일)', 'date'], ['channel', 'Channel (판매처)'], ['orderno', 'Order # (주문번호)'],
    ['status', 'Status (상태)'], ['shipby', 'Ship by (발송 마감)', 'date'], ['pn', 'Part # (부품번호)'], ['item', 'Item (부품)'], ['qty', 'Qty (수량)', 'num'],
    ['price', 'Price each (판매가)', 'num'], ['cust', 'Customer (손님)'], ['phone', 'Phone (전화)'], ['addr', 'Address (주소)'], ['courier', 'Courier (택배)'],
    ['track', 'Tracking # (송장번호)'], ['stock', 'Stock (재고 처리)'], ['photos', 'Photos (사진)'], ['by', 'Added by (작성)'], ['notes', 'Notes (메모)'], ['upd', 'Updated (수정일)', 'date']]},
  prices: {tab: 'MATERIAL PRICES', readOnly: true, cols: [['item', 'Item (자재)'], ['knp', 'KNP price (KNP 가격)', 'num'], ['hisys', 'Hisys price (Hisys 가격)', 'num'], ['notes', 'Notes (메모)']]}
};
function recRows_(k) {
  var R = RECS[k];
  if (!(_pre && _pre[R.tab]) && !ss_().getSheetByName(R.tab)) return [];
  var T = table_(R.tab);
  return rows_(T, function (r, i) {
    var o = {r: i + 1}, any = false;
    R.cols.forEach(function (c) {
      var ci = colOpt_(T, norm_(c[1])); if (ci < 0) return;
      var v = r[ci];
      o[c[0]] = c[2] === 'num' ? n_(v) : c[2] === 'date' || (c[2] === 'dtxt' && typeof v === 'number') ? d_(v) || s_(v) : s_(v);  // dtxt: fast read gives day numbers
      if (o[c[0]] === '' && R.lazy) { delete o[c[0]]; return; }  // smaller reply for long lists
      if (c[0] !== 'id' && o[c[0]] !== '' && o[c[0]] !== null) any = true;
    });
    return any ? o : null;
  });
}
function recVal_(c, v) {
  if (c[2] === 'num') { var n = n_(v); return n === null ? '' : n; }
  if (c[2] === 'dtxt') return /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? toDate_(v) : clip_(v, 120);
  if (c[2] === 'date') return v ? toDate_(v) : '';
  return clip_(v, 400);
}
/** add (no r) or change (r + id) one record. Only listed fields. */
function recSave_(req, me) {
  var R = RECS[req.k];
  if (!R || R.readOnly || R.own) throw bad_('Unknown list');
  var set = req.set || {}, cmap = {};
  R.cols.forEach(function (c) { cmap[c[0]] = c; });
  return withLock_(function () {
    var ss = ss_(), sh = ss.getSheetByName(R.tab);
    if (!sh) { sh = ss.insertSheet(R.tab); sh.getRange(1, 1, 1, R.cols.length).setValues([R.cols.map(function (c) { return c[1]; })]).setFontWeight('bold'); sh.setFrozenRows(1); }
    var T = table_(R.tab), obj = {}, row;
    Object.keys(set).forEach(function (f) { if (cmap[f] && f !== 'id') obj[norm_(cmap[f][1])] = recVal_(cmap[f], set[f]); });
    if (cmap.upd) obj[norm_(cmap.upd[1])] = toDate_(today_());
    if (req.r) {
      row = +req.r;
      if (!(row >= 2 && row <= T.vals.length)) throw bad_('Not found. Please refresh.');
      if (s_(T.vals[row - 1][col_(T, 'id')]) !== String(req.id || '')) throw bad_('This was changed by someone else. Please refresh.');
    } else {
      (R.need || []).forEach(function (f) { if (set[f] === undefined || String(set[f]).trim() === '') throw bad_('Write the ' + f); });
      row = lastRowOf_(T, col_(T, 'id')) + 1;
      obj['id'] = id_(R.pre);
    }
    writeRow_(T, row, obj);
    var name = set.item || set.name || (req.r ? s_(T.vals[row - 1][colOpt_(T, norm_((cmap.item || cmap.name)[1]))]) : '');
    done_(me, (req.r ? 'Updated' : 'Added') + ' · ' + R.tab, name + (set.status ? ' → ' + set.status : '') + (set.qty !== undefined ? ' · qty ' + set.qty : ''), '🗂️');
    return {ok: true, r: row};
  });
}
/** service history: no c → list of customers (name, lines, last date); c → that customer's lines (sheet order) */
function hist_(req, me) {
  var rows = recRows_('hist');
  if (req.c) return {ok: true, c: req.c, rows: rows.filter(function (x) { return x.cust === req.c; })};
  var m = {}, list = [];
  rows.forEach(function (x) {
    var k = x.cust; if (!k) return;
    if (!m[k]) { m[k] = {c: k, n: 0, last: '', names: {}}; list.push(m[k]); }
    if (x.head) return;
    m[k].n++;
    if (/^\d{4}-\d{2}-\d{2}$/.test(x.date || '') && x.date > m[k].last && x.date < '2100') m[k].last = x.date;
    if (x.name) m[k].names[x.name] = 1;
  });
  list.forEach(function (g) { g.names = Object.keys(g.names).slice(0, 12); });
  return {ok: true, list: list};
}
/** owner only: bulk import of Excel lines (k = 'hist' service history or 'serials' unit serials). mode 'start' removes old lines whose Source starts with req.prefix (website lines stay); 'add' appends rows */
function histImport_(req, me) {
  if (me.role !== 'owner') throw bad_('Owner only');
  var R = RECS[req.k === 'serials' ? 'serials' : 'hist'];
  return withLock_(function () {
    var ss = ss_(), sh = ss.getSheetByName(R.tab), heads = R.cols.map(function (c) { return c[1]; });
    if (!sh) { sh = ss.insertSheet(R.tab); sh.getRange(1, 1, 1, heads.length).setValues([heads]).setFontWeight('bold'); sh.setFrozenRows(1); }
    if (req.mode === 'start') {
      var pre = String(req.prefix || '');
      if (pre.length < 5) throw bad_('prefix needed');
      var vals = sh.getDataRange().getValues(), si = heads.indexOf('Source (출처)');
      var keep = vals.slice(1).filter(function (r) { return String(r[si] || '').indexOf(pre) !== 0 && r.join('') !== ''; });
      if (vals.length > 1) sh.getRange(2, 1, vals.length - 1, vals[0].length).clearContent();
      if (keep.length) sh.getRange(2, 1, keep.length, keep[0].length).setValues(keep);
      log_(me.name, 'History import start', pre + ' · kept ' + keep.length);
      return {ok: true, kept: keep.length, removed: vals.length - 1 - keep.length};
    }
    var day = Utilities.formatDate(new Date(), TZ, 'yyyyMMdd'), base = +req.base || 0;
    var add = (req.rows || []).map(function (o, i) {
      return R.cols.map(function (c) { return c[0] === 'id' ? 'BRZ-' + R.pre + '-' + day + '-X' + (base + i + 1) : o[c[0]] === undefined ? '' : recVal_(c, o[c[0]]); });
    });
    if (!add.length) return {ok: true, added: 0};
    var start = sh.getLastRow() + 1;
    sh.getRange(start, 1, add.length, heads.length).setValues(add);
    if (req.last) log_(me.name, 'History import done', String(req.label || '') + ' · total ' + (start + add.length - 2) + ' lines');
    return {ok: true, added: add.length, to: start + add.length - 1};
  });
}
/** one machine from the serial list installed / sold: status Installed + customer, date, price. out = also 1 OUT in UNIT IN-OUT for its stock item */
function serialSold_(req, me) {
  var R = RECS.serials, H = {};
  R.cols.forEach(function (c) { H[c[0]] = norm_(c[1]); });
  return withLock_(function () {
    var T = table_(R.tab), r = +req.r;
    if (!(r >= 2 && r <= T.vals.length)) throw bad_('Not found. Please refresh.');
    var cur = T.vals[r - 1], g = function (k) { var ci = colOpt_(T, H[k]); return ci < 0 ? '' : s_(cur[ci]); };
    if (g('id') !== String(req.id || '')) throw bad_('This was changed by someone else. Please refresh.');
    if (g('status') !== 'In stock') throw bad_('This unit is ' + (g('status') || 'not in stock') + ' already');
    var cust = clip_(req.cust, 160);
    if (!cust) throw bad_('Write the customer');
    var price = n_(String(req.price === undefined ? '' : req.price).replace(/,/g, ''));
    if (req.price !== undefined && req.price !== '' && (price === null || price < 0)) throw bad_('Check the customer price');
    var day = toDate_(req.date || today_()), unit = g('unit'), sn = [g('isn'), g('osn'), g('psn')].filter(String).join(' / ');
    var o = {};
    o[H.status] = 'Installed'; o[H.cust] = cust; o[H.idate] = day; o[H.upd] = toDate_(today_());
    if (price !== null) o[H.price] = price;
    if (req.notes) o[H.notes] = clip_([g('notes'), String(req.notes)].filter(String).join(' · '), 400);
    var out = '';
    if (req.out && unit) {
      var L = table_('UNITS'), ic = col_(L, 'item');
      for (var i = 1; i < L.vals.length && !out; i++) if (s_(L.vals[i][ic]) === unit) out = unit;
      if (!out) throw bad_('Stock item not found: ' + unit + '. Untick "take 1 out of stock" or fix the stock item.');
    }
    writeRow_(T, r, o);
    if (out) {
      var M = table_('UNIT IN-OUT'), mr = lastRowOf_(M, col_(M, 'item')) + 1;
      writeRow_(M, mr, {'date': day, 'item': out, 'in / out': 'OUT', 'qty': 1, 'customer / supplier': cust, 'po / invoice #': clip_(g('po'), 60),
        'by': me.name, 'notes': clip_('Installed · SN ' + sn, 300)});
    }
    done_(me, 'Unit installed (serial)', g('model') + ' · SN ' + sn + ' · ' + cust + (out ? ' → stock OUT 1' : ''), '🚚');
    return {ok: true, out: out};
  });
}
/** order line received (all or part): Received goes up; the unit / part goes IN to stock when it is in the stock list */
function orderRecv_(req, me) {
  return withLock_(function () {
    var T = table_('ORDERS'), r = +req.r;
    if (!(r >= 2 && r <= T.vals.length)) throw bad_('Not found. Please refresh.');
    var cur = T.vals[r - 1], g = function (h) { return cur[col_(T, h)]; };
    if (s_(g('id')) !== String(req.id || '')) throw bad_('This was changed by someone else. Please refresh.');
    var st = s_(g('status'));
    if (st !== 'Ordered' && st !== 'Planned') throw bad_('This line is ' + (st || 'not open'));
    var qty = n_(g('qty')) || 0, got = n_(g('received')) || 0, n = Math.round(+req.qty);
    if (!(n > 0 && n <= qty - got)) throw bad_('Qty must be 1 to ' + (qty - got));
    var day = toDate_(req.date || today_()), item = s_(g('item')), kind = s_(g('kind')).toLowerCase(), po = s_(g('po #'));
    T.sh.getRange(r, col_(T, 'received') + 1).setValue(got + n);
    T.sh.getRange(r, col_(T, 'status') + 1).setValue(got + n >= qty ? 'Received' : 'Ordered');
    var inStock = '', skip = !!req.noStock && (kind === 'unit' || kind === 'part');
    if (!skip && (kind === 'unit' || kind === 'part')) {
      var L = table_(kind === 'part' ? 'PARTS' : 'UNITS'), ic = col_(L, 'item'), pc = colOpt_(L, 'part no.'), pn = (item.match(/\[([^\]]+)\]\s*$/) || [])[1] || item;
      for (var i = 1; i < L.vals.length && !inStock; i++) if (s_(L.vals[i][ic]) === item) inStock = item;
      if (!inStock && pc >= 0) {
        var hits = [];
        for (i = 1; i < L.vals.length; i++) if (s_(L.vals[i][pc]) && s_(L.vals[i][pc]) === pn) hits.push(s_(L.vals[i][ic]));
        if (hits.length === 1) inStock = hits[0];
      }
      if (inStock) {
        var M = table_(kind === 'part' ? 'PART IN-OUT' : 'UNIT IN-OUT'), mr = lastRowOf_(M, col_(M, 'item')) + 1;
        writeRow_(M, mr, {'date': day, 'item': inStock, 'in / out': 'IN', 'qty': n, 'customer / supplier': clip_(s_(g('supplier')), 120),
          'po / invoice #': clip_(po, 60), 'by': me.name, 'notes': clip_('Received (order ' + s_(g('id')) + ')' + (req.notes ? ' ' + req.notes : ''), 300)});
      }
    }
    done_(me, 'Order received', n + ' × ' + item + (po ? ' · PO ' + po : '') + (skip ? ' (stock not changed — will add by hand)' : inStock ? ' → stock IN' : ' (not in stock list)'), '📦');
    return {ok: true, stock: inStock, noStock: skip};
  });
}

// ───────────────────────── online orders ─────────────────────────
var ONL_CH = ['Shopee', 'Lazada', 'TikTok', 'Facebook', 'Walk-in', 'Other'];
var ONL_MARKET = ['Shopee', 'Lazada', 'TikTok'];  // these need the shop's Order #
var ONL_NEXT = {New: ['Packed', 'Cancelled'], Packed: ['Shipped', 'Cancelled', 'New'], Shipped: ['Delivered', 'Returned'], Delivered: ['Returned']};
/** ONLINE ORDERS tab (made on the first order) */
function onlTable_() {
  var R = RECS.online, ss = ss_(), sh = ss.getSheetByName(R.tab);
  if (!sh) {
    sh = ss.insertSheet(R.tab);
    sh.getRange(1, 1, 1, R.cols.length).setValues([R.cols.map(function (c) { return c[1]; })]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return table_(R.tab);
}
/** {field: value} → {normalized header: sheet value} for writeRow_ */
function onlObj_(set) {
  var o = {};
  RECS.online.cols.forEach(function (c) { if (set[c[0]] !== undefined) o[norm_(c[1])] = recVal_(c, set[c[0]]); });
  return o;
}
function onlGet_(T, r, k) {
  var c = RECS.online.cols.filter(function (x) { return x[0] === k; })[0];
  var ci = colOpt_(T, norm_(c[1]));
  return ci < 0 ? '' : T.vals[r - 1][ci];
}
/** sheet rows (1-based) of one order */
function onlRows_(T, ch, no) {
  var out = [];
  for (var r = 2; r <= T.vals.length; r++) if (s_(onlGet_(T, r, 'channel')) === ch && s_(onlGet_(T, r, 'orderno')) === no) out.push(r);
  return out;
}
/** find a PARTS row by exact item name, else by part no. (only when exactly 1 row has it). Item text may also be a part no. */
function partFind_(P, item, pn) {
  var ic = col_(P, 'item'), pc = colOpt_(P, 'part no.'), nc = colOpt_(P, 'now'), i, hits = [];
  var hit = function (i) { return {r: i + 1, item: s_(P.vals[i][ic]), pn: pc >= 0 ? s_(P.vals[i][pc]) : '', now: nc >= 0 ? n_(P.vals[i][nc]) : null}; };
  item = String(item || '').trim(); pn = String(pn || '').trim().toUpperCase();
  if (item) for (i = 1; i < P.vals.length; i++) if (s_(P.vals[i][ic]) === item) return hit(i);
  var key = pn || ((item.match(/\[([^\]]+)\]\s*$/) || [])[1] || item).toUpperCase();
  if (!key || pc < 0) return null;
  for (i = 1; i < P.vals.length; i++) if (s_(P.vals[i][pc]).toUpperCase() === key) hits.push(i);
  return hits.length === 1 ? hit(hits[0]) : null;
}
/** new order: order {channel, orderno, date, shipby, cust, phone, addr, notes} + items [{item, pn, qty, price}] → 1 row per item */
function onlineAdd_(req, me) {
  var o = req.order || {}, ch = ONL_CH.indexOf(o.channel) >= 0 ? o.channel : 'Other';
  var items = (req.items || []).filter(function (x) { return x && String(x.item || x.pn || '').trim(); });
  var no = String(o.orderno || '').trim().replace(/^#/, '');
  if (!items.length) throw bad_('Add at least 1 part');
  if (items.length > 30) throw bad_('Too many lines (max 30)');
  if (!String(o.cust || '').trim()) throw bad_('Write the customer name');
  if (!no && ONL_MARKET.indexOf(ch) >= 0) throw bad_('Write the ' + ch + ' Order #');
  items.forEach(function (x) { var q = Math.round(+x.qty); if (!(q > 0 && q < 1000)) throw bad_('Qty must be 1 or more'); });
  return withLock_(function () {
    var T = onlTable_(), P = table_('PARTS');
    if (!no) no = {Facebook: 'FB', 'Walk-in': 'WI'}[ch] || 'OT';
    if (/^(FB|WI|OT)$/.test(no)) no += '-' + Utilities.formatDate(new Date(), TZ, 'yyMMdd-HHmm') + '-' + ('0' + Math.floor(Math.random() * 100)).slice(-2);
    if (onlRows_(T, ch, no).length) throw bad_(ch + ' order #' + no + ' is already in the list');
    var row = lastRowOf_(T, col_(T, 'id')) + 1, miss = [];
    items.forEach(function (x, k) {
      var h = partFind_(P, x.item, x.pn), price = n_(x.price);
      if (!h) miss.push(String(x.pn || x.item));
      writeRow_(T, row + k, onlObj_({id: id_('E'), date: o.date || today_(), channel: ch, orderno: no, status: 'New', shipby: o.shipby || '',
        pn: h ? h.pn : String(x.pn || '').toUpperCase(), item: h ? h.item : x.item || x.pn, qty: Math.round(+x.qty), price: price === null ? '' : price,
        cust: o.cust, phone: o.phone || '', addr: o.addr || '', by: me.name, notes: o.notes || '', upd: today_()}));
    });
    done_(me, 'Online order added', ch + ' #' + no + ' · ' + String(o.cust).trim() + ' · ' + items.map(function (x) { return Math.round(+x.qty) + ' × ' + (x.pn || x.item); }).join(', ')
      + (o.shipby ? ' · ship by ' + o.shipby : '') + (miss.length ? ' · NOT in parts list: ' + miss.join(', ') : ''), '🛒');
    return {ok: true, orderno: no, miss: miss};
  });
}
/** change one order: to = Packed (stock OUT) / Shipped (courier + tracking) / Delivered / Cancelled / Returned (back = put parts back IN) / New (undo packed → back IN).
 *  edit = change customer / phone / address / ship by / notes / courier / tracking on all lines. ver = status the person saw (stops double clicks). */
function onlineSet_(req, me) {
  var ch = String(req.channel || ''), no = String(req.orderno || '');
  return withLock_(function () {
    var T = onlTable_(), rows = onlRows_(T, ch, no);
    if (!rows.length) throw bad_('Order not found. Please refresh.');
    var cur = s_(onlGet_(T, rows[0], 'status')) || 'New', cust = s_(onlGet_(T, rows[0], 'cust'));
    if (req.ver && req.ver !== cur) throw bad_('This order is ' + cur + ' now (someone changed it). Please refresh.');
    if (req.edit) {
      var set = {}, ok = ['cust', 'phone', 'addr', 'shipby', 'notes', 'courier', 'track'];
      Object.keys(req.edit).forEach(function (k) { if (ok.indexOf(k) >= 0) set[k] = req.edit[k]; });
      if (set.cust !== undefined && !String(set.cust).trim()) throw bad_('Write the customer name');
      if (!Object.keys(set).length) return {ok: true};
      set.upd = today_();
      rows.forEach(function (r) { writeRow_(T, r, onlObj_(set)); });
      done_(me, 'Online order updated', ch + ' #' + no + ' · ' + cust + ' · ' + Object.keys(set).filter(function (k) { return k !== 'upd'; }).join(', '), '🛒');
      return {ok: true};
    }
    var to = String(req.to || '');
    if ((ONL_NEXT[cur] || []).indexOf(to) < 0) throw bad_('Cannot change ' + cur + ' → ' + to);
    if (to === 'Shipped' && !String(req.track || '').trim()) throw bad_('Write the tracking #');
    var day = req.date || today_(), P = null, M = null, mr = 0, outs = [], backs = [], miss = [], low = [];
    var back = to === 'New' || ((to === 'Cancelled' || to === 'Returned') && !!req.back);
    var move = function (dir, h, qty, price, why) {
      if (!M) { M = movePriceCols_(table_('PART IN-OUT')); mr = lastRowOf_(M, col_(M, 'item')); }
      var mo = {'date': toDate_(day), 'item': h.item, 'in / out': dir, 'qty': qty, 'customer / supplier': clip_(ch + ' · ' + cust, 120),
        'po / invoice #': clip_(ch + ' #' + no, 60), 'by': me.name, 'notes': clip_(why, 300)};
      mo[norm_(MOVE_PRICE)] = price === null ? '' : price;
      writeRow_(M, ++mr, mo);
    };
    rows.forEach(function (r) {
      var st = s_(onlGet_(T, r, 'stock')), qty = n_(onlGet_(T, r, 'qty')) || 0, price = n_(onlGet_(T, r, 'price')), upd = {status: to, upd: today_()};
      var item = s_(onlGet_(T, r, 'item')), pn = s_(onlGet_(T, r, 'pn'));
      if (to === 'Packed' && !/^OUT/.test(st) && qty > 0) {
        P = P || table_('PARTS');
        var h = partFind_(P, item, pn);
        if (h) {
          move('OUT', h, qty, price, 'Online order packed (' + ch + ')');
          upd.stock = 'OUT ' + day; outs.push(qty + ' × ' + h.item);
          if (h.now !== null && h.now < qty) low.push(h.item + ' (sheet shows ' + h.now + ')');
          if (item !== h.item) upd.item = h.item;
        } else { upd.stock = 'NOT IN LIST'; miss.push(pn || item); }
      }
      if (back && /^OUT/.test(st)) {
        P = P || table_('PARTS');
        var hb = partFind_(P, item, pn);
        if (hb) { move('IN', hb, qty, price, 'Back to stock: online order ' + (to === 'New' ? 'unpacked' : to.toLowerCase()) + ' (' + ch + ')'); upd.stock = 'BACK ' + day; backs.push(qty + ' × ' + hb.item); }
        else miss.push(pn || item);
      }
      if (to === 'Shipped') { upd.courier = req.courier || ''; upd.track = String(req.track || '').trim(); }
      writeRow_(T, r, onlObj_(upd));
    });
    done_(me, 'Online order ' + to, ch + ' #' + no + ' · ' + cust + (to === 'Shipped' ? ' · ' + (req.courier || '') + ' ' + String(req.track || '').trim() : '')
      + (outs.length ? ' · stock OUT: ' + outs.join(', ') : '') + (backs.length ? ' · back IN: ' + backs.join(', ') : '')
      + (miss.length ? ' · NOT in parts list (stock not changed): ' + miss.join(', ') : '') + (low.length ? ' · CHECK COUNT: ' + low.join(', ') : ''),
      {Packed: '📦', Shipped: '🚚', Delivered: '✅', Cancelled: '❌', Returned: '↩️', New: '↩️'}[to]);
    return {ok: true, out: outs, back: backs, miss: miss, low: low};
  });
}
/** packing photo for one order → Drive folder (link saved on every line of the order) */
function onlinePhoto_(req, me) {
  if (!req.b64) throw bad_('No photo');
  var bytes = Utilities.base64Decode(req.b64);
  if (bytes.length > 12 * 1024 * 1024) throw bad_('Photo is too big');
  var ch = String(req.channel || ''), no = String(req.orderno || '');
  return withLock_(function () {
    var T = onlTable_(), rows = onlRows_(T, ch, no);
    if (!rows.length) throw bad_('Order not found. Please refresh.');
    var link = s_(onlGet_(T, rows[0], 'photos')), folder = null, m = link.match(/folders\/([\w-]+)/), cust = s_(onlGet_(T, rows[0], 'cust'));
    if (m) { try { folder = DriveApp.getFolderById(m[1]); } catch (x) { folder = null; } }
    if (!folder) {
      folder = photoRoot_().createFolder('Online ' + today_() + ' ' + ch + ' #' + no + ' (' + cust.slice(0, 40) + ')');
      rows.forEach(function (r) { writeRow_(T, r, onlObj_({photos: folder.getUrl()})); });
    }
    folder.createFile(Utilities.newBlob(bytes, req.mime || 'image/jpeg', Utilities.formatDate(new Date(), TZ, 'yyyyMMdd-HHmmss') + '-' + me.name.replace(/\W+/g, '') + '.jpg'));
    if (req.last) done_(me, 'Online order photos', ch + ' #' + no + ' · ' + cust + ' · ' + (req.count || 1) + ' photo(s)', '📷');
    return {ok: true, folder: folder.getUrl()};
  });
}
/** new model / part in the stock list (IN / OUT / NOW formulas copied from the row above) */
/** change price of a stock model / part (SRP·cost or customer price·LG cost). Row + item name must match. Old → new goes to APP LOG */
/** change SRP/cost (unit) or customer price/LG cost (part) on row r of UNITS/PARTS. Returns list of "Cost 20000 → 23690" changes (call inside lock) */
function setPrice_(part, T, r, vals) {
  var cols = part ? [['price', 'customer price w/ vat', 'Customer price'], ['cost', 'lg cost', 'LG cost']] : [['srp', 'srp', 'SRP'], ['cost', 'cost', 'Cost']];
  var ch = [];
  cols.forEach(function (c) {
    if (vals[c[0]] === undefined || vals[c[0]] === '' || vals[c[0]] === null) return;
    var v = n_(String(vals[c[0]]).replace(/,/g, ''));
    if (v === null || v < 0 || v > 10000000) throw bad_('Check the ' + c[2]);
    var ci = col_(T, c[1]), old = n_(T.vals[r - 1][ci]);
    if (old === v) return;
    T.sh.getRange(r, ci + 1).setValue(v);
    ch.push(c[2] + ' ' + (old === null ? '-' : old) + ' → ' + v);
  });
  return ch;
}
function itemPrice_(req, me) {
  var part = req.kind === 'part';
  return withLock_(function () {
    var T = table_(part ? 'PARTS' : 'UNITS'), r = +req.r;
    if (!(r >= 2 && r <= T.vals.length) || s_(T.vals[r - 1][col_(T, 'item')]) !== String(req.item || '')) throw bad_('Not found. Please refresh.');
    var ch = setPrice_(part, T, r, req);
    if (!ch.length) return {ok: true, same: true};
    done_(me, 'Price changed', String(req.item) + ' · ' + ch.join(', ') + (req.why ? ' · ' + clip_(req.why, 120) : ''), '💲');
    return {ok: true};
  });
}
function addItem_(req, me) {
  var x = req.item || {}, part = x.kind === 'part', name = String(x.item || '').trim();
  if (!name) throw bad_('Write the model / part name');
  return withLock_(function () {
    var L = table_(part ? 'PARTS' : 'UNITS'), ic = col_(L, 'item');
    for (var i = 1; i < L.vals.length; i++) if (s_(L.vals[i][ic]) === name) throw bad_('Already in the list: ' + name);
    var row = lastRowOf_(L, ic) + 1, inC = col_(L, 'in') + 1;
    var f = L.sh.getRange(row - 1, inC, 1, 3).getFormulasR1C1()[0];
    var o = {'item': name, 'start nov 1': 0, 'notes': clip_(x.notes, 300), 'bot record id': id_(part ? 'P' : 'U')};
    if (part) { o['part no.'] = clip_(x.pn, 60); o['group'] = clip_(x.group, 80); o['customer price w/ vat'] = n_(x.price) === null ? '' : n_(x.price); o['lg cost'] = n_(x.cost) === null ? '' : n_(x.cost); }
    else { o['type'] = clip_(x.type, 80); o['hp'] = clip_(x.hp, 20); o['srp'] = n_(x.srp) === null ? '' : n_(x.srp); o['cost'] = n_(x.cost) === null ? '' : n_(x.cost);
      o['supplier'] = clip_(x.supplier, 120); o['po #'] = clip_(x.po, 60); }
    writeRow_(L, row, o);
    if (f.every(function (s) { return s; })) L.sh.getRange(row, inC, 1, 3).setFormulasR1C1([f]);
    else {
      var log = part ? "'PART IN-OUT'" : "'UNIT IN-OUT'";
      L.sh.getRange(row, inC, 1, 3).setFormulas([['=SUMIFS(' + log + '!D:D,' + log + '!B:B,A' + row + ',' + log + '!C:C,"IN")',
        '=SUMIFS(' + log + '!D:D,' + log + '!B:B,A' + row + ',' + log + '!C:C,"OUT")', '=IF(A' + row + '="","",D' + row + '+E' + row + '-F' + row + ')']]);
    }
    done_(me, part ? 'New part in list' : 'New model in list', name, '🆕');
    return {ok: true, r: row};
  });
}

// ───────────────────────── writes ─────────────────────────
function jobFields_(j) {
  var o = {};
  if (j.date !== undefined) o['date'] = j.date ? toDate_(j.date) : '';
  if (j.time !== undefined) o['time'] = clip_(j.time, 20);
  if (j.job !== undefined) { if (JOBS.indexOf(j.job) < 0) throw bad_('Pick a job type'); o['job'] = j.job; }
  if (j.customer !== undefined) o['customer'] = clip_(j.customer, 120);
  if (j.location !== undefined) o['location'] = clip_(j.location, 160);
  if (j.units !== undefined) o['units / model'] = clip_(j.units, 160);
  if (j.tech !== undefined) o['technician'] = clip_(j.tech, 80);
  if (j.status !== undefined) { if (STATUSES.indexOf(j.status) < 0) throw bad_('Bad status'); o['status'] = j.status; }
  if (j.notes !== undefined) o['notes'] = clip_(j.notes, 500);
  if (j.charge !== undefined) { var c = n_(j.charge); if (j.charge !== '' && (c === null || c < 0)) throw bad_('Charge must be a number'); o['charge'] = c === null ? '' : c; }
  if (j.pay !== undefined && j.pay !== '') { if (j.pay !== 'No charge' && j.pay !== 'Bill') throw bad_('Bad payment status'); o['payment'] = j.pay; }
  return o;
}
/** add the billing columns at the right end of SCHEDULE if they are not there yet (existing columns stay) */
function ensureBillCols_(T) {
  var miss = BILL_COLS.filter(function (h) { return colOpt_(T, norm_(h)) < 0; });
  if (!miss.length) return T;
  var last = T.sh.getLastColumn();
  T.sh.getRange(1, last + 1, 1, miss.length).setValues([miss]).setFontWeight('bold');
  T.sh.getRange(2, last + 1, Math.max(1, T.sh.getMaxRows() - 1), miss.length).setNumberFormat('@');
  var ci = BILL_COLS.map(function (h) { return miss.indexOf(h) >= 0 ? last + 1 + miss.indexOf(h) : -1; });
  [0, 1].forEach(function (k) { if (ci[k] > 0) T.sh.getRange(2, ci[k], T.sh.getMaxRows() - 1, 1).setNumberFormat('#,##0.00'); });
  if (ci[2] > 0) T.sh.getRange(2, ci[2], T.sh.getMaxRows() - 1, 1).setNumberFormat('m/d/yyyy');
  return table_('SCHEDULE');
}
/** Unpaid / Partial / Paid from charge and paid; 'No charge' (warranty / free) stays until a charge is set */
function payStatus_(charge, paid, cur) {
  if (cur === 'No charge' && !(charge > 0)) return 'No charge';
  if (!(charge > 0)) return '';
  paid = paid || 0;
  return paid >= charge - 0.005 ? 'Paid' : paid > 0 ? 'Partial' : 'Unpaid';
}
function lastJobRow_(T) {
  return Math.max(lastRowOf_(T, col_(T, 'date')), lastRowOf_(T, col_(T, 'customer')), colOpt_(T, 'bot record id') >= 0 ? lastRowOf_(T, colOpt_(T, 'bot record id')) : 1);
}

function addJob_(req, me) {
  var j = req.job || {};
  if (!String(j.customer || '').trim()) throw bad_('Customer is needed');
  if (!j.date && j.status !== 'Pending') throw bad_('Date is needed (or choose Pending)');
  return withLock_(function () {
    var T = table_('SCHEDULE');
    if (j.charge !== undefined || j.pay) T = ensureBillCols_(T);
    var row = lastJobRow_(T) + 1;
    var f = jobFields_(j), id = id_('S');
    if (!f['status']) f['status'] = 'Scheduled';
    T.sh.getRange(row, col_(T, 'bot record id') + 1).setValue(id);  // id first: a row is never left without its id
    if (f['charge'] !== undefined || f['payment']) f['payment'] = payStatus_(n_(f['charge']), 0, f['payment'] === 'No charge' ? 'No charge' : '');
    f['added by'] = me.name;
    f['bot record id'] = id;
    writeRow_(T, row, f);
    done_(me, 'New job', (j.date || 'PENDING (no date)') + ' ' + (j.time || '') + ' · ' + (j.job || '') + ' · ' + j.customer + (j.location ? ' · ' + j.location : '') + (j.tech ? ' · ' + j.tech : ''), '📅');
    return {ok: true, r: row};
  });
}

function updateJob_(req, me) {
  var r = +req.r, j = req.set || {};
  return withLock_(function () {
    var T = table_('SCHEDULE');
    if (!(r >= 2 && r <= T.vals.length)) throw bad_('Job not found. Please refresh.');
    var cur = T.vals[r - 1], idc = colOpt_(T, 'bot record id');
    var same = (req.id && idc >= 0) ? s_(cur[idc]) === req.id : s_(cur[col_(T, 'customer')]) === String(req.customer || '');
    if (!same) throw bad_('This job was changed by someone else. Please refresh.');
    var before = s_(cur[col_(T, 'status')]);
    var f = jobFields_(j);
    var newDate = j.date !== undefined ? j.date : d_(cur[col_(T, 'date')]), newSt = j.status !== undefined ? j.status : (before || 'Scheduled');
    if (!newDate && newSt !== 'Pending' && newSt !== 'Cancelled') throw bad_('Choose a date (or keep it Pending)');
    if (j.charge !== undefined || j.pay) {
      T = ensureBillCols_(T);
      var ch = f['charge'] !== undefined ? n_(f['charge']) : n_(cur[colOpt_(T, 'charge')]);
      var keep = j.pay ? (j.pay === 'No charge' ? 'No charge' : '') : s_(cur[colOpt_(T, 'payment')]);
      f['payment'] = payStatus_(ch, n_(cur[colOpt_(T, 'paid')]), keep);
    }
    writeRow_(T, r, f);
    var what = Object.keys(j).map(function (k) { return k + ': ' + j[k]; }).join(', ');
    done_(me, 'Job updated', s_(cur[col_(T, 'customer')]) + ' (' + d_(cur[col_(T, 'date')]) + ') → ' + what,
      j.status === 'Done' ? '✅' : j.status === 'Cancelled' ? '❌' : '✏️');
    return {ok: true, r: r, before: before};
  });
}

/** service / cleaning payment received: adds to Paid, sets Paid date, keeps refs (OR #) */
function jobPay_(req, me) {
  var r = +req.r, amt = n_(req.amount);
  if (!(amt > 0)) throw bad_('Write the amount received');
  return withLock_(function () {
    var T = ensureBillCols_(table_('SCHEDULE'));
    if (!(r >= 2 && r <= T.vals.length)) throw bad_('Job not found. Please refresh.');
    var cur = T.vals[r - 1], idc = colOpt_(T, 'bot record id');
    if (!(req.id && idc >= 0 && s_(cur[idc]) === req.id)) throw bad_('This job was changed by someone else. Please refresh.');
    var charge = n_(cur[col_(T, 'charge')]);
    if (!(charge > 0)) throw bad_('Set the charge first');
    var paid = Math.round(((n_(cur[col_(T, 'paid')]) || 0) + amt) * 100) / 100;
    var refOld = s_(cur[col_(T, 'pay ref')]), add = [req.method, req.ref].filter(function (x) { return x; }).join(' ');
    var o = {'paid': paid, 'paid date': toDate_(req.date || today_()), 'payment': payStatus_(charge, paid, '')};
    if (add) o['pay ref'] = clip_([refOld, add].filter(function (x) { return x; }).join(' / '), 300);
    writeRow_(T, r, o);
    done_(me, 'Service payment', s_(cur[col_(T, 'customer')]) + ' (' + (d_(cur[col_(T, 'date')]) || 'no date') + ') · ₱' + amt + (add ? ' · ' + add : '') + ' → ' + o['payment'], '💵');
    return {ok: true, r: r, status: o['payment']};
  });
}

var MOVE_COST = 'Cost each (원가)', MOVE_PRICE = 'SRP / price each (손님가)';
/** IN-OUT tabs: add the 2 price columns at the end if missing (old rows stay empty) */
function movePriceCols_(T) {
  var add = [MOVE_COST, MOVE_PRICE].filter(function (h) { return colOpt_(T, h) < 0; });
  if (!add.length) return T;
  T.sh.getRange(1, T.lc + 1, 1, add.length).setValues([add]).setFontWeight('bold');
  return table_(T.sh.getName());
}
function stockMove_(req, me) {
  var m = req.move || {}, part = m.kind === 'part';
  var tab = part ? 'PART IN-OUT' : 'UNIT IN-OUT', list = part ? 'PARTS' : 'UNITS';
  var qty = Math.round(+m.qty);
  if (!(qty > 0 && qty < 10000)) throw bad_('Qty must be 1 or more');
  if (m.dir !== 'IN' && m.dir !== 'OUT') throw bad_('Choose IN or OUT');
  var num = function (v, what) {
    if (v === undefined || v === null || String(v).trim() === '') return '';
    var x = n_(String(v).replace(/[₱,\s]/g, ''));
    if (x === null || x < 0 || x > 10000000) throw bad_('Check the ' + what);
    return x;
  };
  var cost = num(m.cost, part ? 'LG cost' : 'cost'), price = num(m.price, part ? 'customer price' : 'SRP');
  return withLock_(function () {
    var L = table_(list), ic = col_(L, 'item'), lr = 0;
    for (var i = 1; i < L.vals.length; i++) if (s_(L.vals[i][ic]) === m.item) { lr = i + 1; break; }
    if (!lr) throw bad_('Item not found in ' + list + ': ' + m.item);
    var T = table_(tab);
    if (cost !== '' || price !== '') T = movePriceCols_(T);
    var row = lastRowOf_(T, col_(T, 'item')) + 1;
    var o = {'date': toDate_(m.date || today_()), 'item': m.item, 'in / out': m.dir, 'qty': qty,
      'customer / supplier': clip_(m.party, 120), 'po / invoice #': clip_(m.ref, 60), 'by': me.name, 'notes': clip_(m.notes, 300)};
    o[norm_(MOVE_COST)] = cost; o[norm_(MOVE_PRICE)] = price;
    writeRow_(T, row, o);
    var ch = [];
    if (m.dir === 'IN' && m.setPrice) ch = setPrice_(part, L, lr, part ? {cost: cost, price: price} : {cost: cost, srp: price});
    var pr = [cost !== '' ? 'cost ₱' + cost : '', price !== '' ? (part ? 'price ₱' : 'SRP ₱') + price : ''].filter(function (x) { return x; }).join(' / ');
    done_(me, (part ? 'Part ' : 'Unit ') + m.dir, qty + ' × ' + m.item + (m.party ? ' · ' + m.party : '') + (m.ref ? ' · ' + m.ref : '') + (pr ? ' · ' + pr + ' each' : '')
      + (ch.length ? ' · price list updated: ' + ch.join(', ') : ''), m.dir === 'IN' ? '📦' : '🚚');
    return {ok: true, r: row, priceChanged: ch.length > 0};
  });
}

function payment_(req, me) {
  var p = req.pay || {};
  var amt = n_(p.amount);
  if (!(amt > 0)) throw bad_('Amount must be more than 0');
  if (METHODS.indexOf(p.method) < 0) throw bad_('Choose a method');
  return withLock_(function () {
    var R = table_('RECEIVABLES'), pc = col_(R, 'customer / project'), ok = false;
    for (var i = 1; i < R.vals.length; i++) if (s_(R.vals[i][pc]) === p.project) { ok = true; break; }
    if (!ok) throw bad_('Pick the customer / project from the list');
    var T = table_('PAYMENTS');
    var row = lastRowOf_(T, col_(T, 'customer / project')) + 1;
    writeRow_(T, row, {'date': toDate_(p.date || today_()), 'customer / project': p.project, 'amount': amt, 'method': p.method,
      'received by': clip_(p.by || me.name, 60), 'notes': clip_(p.notes, 300), 'bot record id': id_('P')});
    done_(me, 'Payment', '₱' + amt.toLocaleString('en-US', {minimumFractionDigits: 2}) + ' · ' + p.project + ' · ' + p.method, '💵');
    return {ok: true, r: row};
  });
}

function newReceivable_(req, me) {
  var x = req.rec || {};
  if (!x.project) throw bad_('Customer / project is needed');
  var bal = n_(x.balance);
  if (!(bal > 0)) throw bad_('Balance must be more than 0');
  return withLock_(function () {
    var T = table_('RECEIVABLES'), pc = col_(T, 'customer / project'), totalRow = -1, maxNo = 0;
    for (var i = 1; i < T.vals.length; i++) {
      var v = s_(T.vals[i][pc]);
      if (/^total/i.test(v)) { totalRow = i + 1; break; }
      if (v === x.project) throw bad_('This name already exists. Use a different name (add P.O number).');
      maxNo = Math.max(maxNo, n_(T.vals[i][col_(T, 'no.')]) || 0);
    }
    if (totalRow < 3) throw bad_('TOTAL row not found in RECEIVABLES');
    // insert inside the SUM range (above the blank spare row before TOTAL) so totals include it
    var at = totalRow - 1;
    T.sh.insertRowBefore(at);
    var src = at - 1, fc = [col_(T, 'new payments'), col_(T, 'balance now'), col_(T, 'status')];
    fc.forEach(function (c) {
      var f = T.sh.getRange(src, c + 1).getFormulaR1C1();
      if (f) T.sh.getRange(at, c + 1).setFormulaR1C1(f);
    });
    T.sh.getRange(at, 1, 1, T.lc).setFontWeight(null).setBackground(null);
    var T2 = table_('RECEIVABLES');
    writeRow_(T2, at, {'no.': maxNo + 1, 'customer / project': clip_(x.project, 120), 'ref': clip_(x.ref, 80),
      'contract price': n_(x.contract) !== null ? n_(x.contract) : clip_(x.contract, 80), 'balance nov 12': bal, 'remarks': clip_(x.remarks, 300)});
    done_(me, 'New receivable', x.project + ' · balance ₱' + bal.toLocaleString('en-US', {minimumFractionDigits: 2}), '🧾');
    return {ok: true, r: at};
  });
}

/** cleaning done: one unit {r, customer, isn} or many at once {units: [{r, customer, isn}, …]} (one request, one lock) */
function cleaningDone_(req, me) {
  var many = Array.isArray(req.units), list = many ? req.units.slice(0, 200) : [{r: req.r, customer: req.customer, isn: req.isn}];
  if (!list.length) throw bad_('Choose the units that were cleaned');
  var day = req.date || today_();
  return withLock_(function () {
    var T = table_('CUSTOMERS'), cc = col_(T, 'customer'), sc = col_(T, 'indoor sn'), mc = col_(T, 'model'), lc = col_(T, 'last cleaning') + 1;
    var okRows = [], bad = [];
    list.forEach(function (u) {
      var r = +u.r, cur = r >= 2 && r <= T.vals.length ? T.vals[r - 1] : null;
      if (!cur || s_(cur[cc]) !== String(u.customer || '') || s_(cur[sc]) !== String(u.isn || '')) { bad.push(r || 0); return; }
      T.sh.getRange(r, lc).setValue(toDate_(day));
      ensureNextCleaning_(T, r);
      okRows.push(r);
      if (!many) done_(me, 'Cleaning done', s_(cur[cc]) + ' · ' + s_(cur[mc]) + ' · SN ' + (u.isn || '-') + ' · ' + day, '🧽');
    });
    if (!many && bad.length) throw bad_('Customer list changed. Please refresh.');
    if (many && okRows.length) {
      var names = okRows.map(function (r) { var c = T.vals[r - 1]; return s_(c[mc]) + (s_(c[sc]) ? ' SN ' + s_(c[sc]) : ''); });
      done_(me, 'Cleaning done', s_(T.vals[okRows[0] - 1][cc]) + ' · ' + okRows.length + ' unit' + (okRows.length > 1 ? 's' : '') + ' · ' + day + ' · ' + names.join(', '), '🧽');
    }
    if (many && !okRows.length) throw bad_('Customer list changed. Please refresh.');
    return {ok: true, done: okRows.length, bad: bad};
  });
}

function ensureNextCleaning_(T, r) {
  var c = col_(T, 'next cleaning') + 1, cell = T.sh.getRange(r, c);
  if (!cell.getFormula()) {
    var f = T.sh.getRange(2, c).getFormulaR1C1();
    if (f) cell.setFormulaR1C1(f);
  }
}

function addInstall_(req, me) {
  var x = req.inst || {};
  if (!x.customer || !x.model) throw bad_('Customer and model are needed');
  return withLock_(function () {
    var T = table_('CUSTOMERS');
    var row = lastRowOf_(T, col_(T, 'customer')) + 1;
    var f = {'customer': clip_(x.customer, 120), 'company / project': clip_(x.company, 120), 'location': clip_(x.location, 160),
      'invoice name': clip_(x.invoiceName, 120), 'model': clip_(x.model, 120), 'description': clip_(x.desc, 120), 'qty': n_(x.qty) || 1,
      'indoor model': clip_(x.imodel, 60), 'indoor sn': clip_(x.isn, 60), 'outdoor model': clip_(x.omodel, 60), 'outdoor sn': clip_(x.osn, 60),
      'remarks': clip_(x.remarks, 300), 'bot record id': id_('C')};
    if (x.invoiceDate) f['invoice date'] = toDate_(x.invoiceDate);
    if (x.installed) { f['indoor installed'] = toDate_(x.installed); f['outdoor installed'] = toDate_(x.installed); }
    if (x.startup) f['start-up'] = toDate_(x.startup);
    writeRow_(T, row, f);
    ensureNextCleaning_(T, row);
    done_(me, 'New installation', x.customer + ' · ' + x.model + (x.isn ? ' · SN ' + x.isn : '') + (x.installed ? ' · ' + x.installed : ''), '🛠️');
    return {ok: true, r: row};
  });
}

function quotesSheet_(type) {
  var inv = type === 'invoice', name = inv ? 'INVOICES' : 'QUOTES';
  var ss = ss_(), sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, 9).setValues([[inv ? 'Invoice # (인보이스 번호)' : 'Quote # (견적번호)', 'Date (날짜)', 'Customer (손님)', 'Project / Location (현장)', 'Total PHP (합계)',
      'Status (상태)', 'Prepared by (작성)', 'Updated (수정)', 'Data - do not edit (웹 자료, 손대지 않기)']]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.setColumnWidth(1, 120); sh.setColumnWidth(3, 220); sh.setColumnWidth(4, 200); sh.setColumnWidth(9, 120);
    sh.getRange('B:B').setNumberFormat('mm/dd/yyyy'); sh.getRange('E:E').setNumberFormat('#,##0.00');
  }
  return sh;
}

function saveQuote_(req, me) {
  var q = req.quote || {};
  if (!q.customer) throw bad_('Customer name is needed');
  if (!(q.items || []).length) throw bad_('Add at least one item');
  var inv = q.type === 'invoice', pre = inv ? 'INV' : 'Q';
  return withLock_(function () {
    var sh = quotesSheet_(q.type), last = sh.getLastRow();
    var nos = last > 1 ? sh.getRange(2, 1, last - 1, 1).getValues().map(function (r) { return String(r[0]); }) : [];
    var row, no = q.no;
    if (no) {
      var k = nos.indexOf(no);
      if (k < 0) throw bad_('Quote not found: ' + no);
      row = k + 2;
    } else {
      var yy = Utilities.formatDate(new Date(), TZ, 'yyyy'), max = 0;
      nos.forEach(function (n) { var m = n.match(new RegExp('^' + pre + '-' + yy + '-(\\d+)$')); if (m) max = Math.max(max, +m[1]); });
      no = pre + '-' + yy + '-' + ('000' + (max + 1)).slice(-4);
      row = last + 1;
    }
    q.no = no;
    var data = JSON.stringify(q);
    if (data.length > 45000) throw bad_('Quote is too long');
    var prev = row <= last ? String(sh.getRange(row, 6).getValue()) : '';
    sh.getRange(row, 1, 1, 9).setValues([[no, toDate_(q.date || today_()), clip_(q.customer, 120), clip_(q.project, 160), +q.total || 0,
      q.status || prev || (inv ? 'Unpaid' : 'Draft'), q.by || me.name, Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm') + ' ' + me.name, data]]);
    done_(me, (inv ? (row > last ? 'New invoice' : 'Invoice edited') : (row > last ? 'New quotation' : 'Quotation edited')), no + ' · ' + q.customer + ' · ₱' + (+q.total || 0).toLocaleString('en-US', {minimumFractionDigits: 2}), '📄');
    return {ok: true, no: no, r: row};
  });
}

function quoteStatus_(req, me) {
  var inv = /^INV-/.test(String(req.no));
  var ok = inv ? ['Unpaid', 'Partially paid', 'Paid', 'Cancelled'] : ['Draft', 'Sent', 'Accepted', 'Lost'];
  if (ok.indexOf(req.status) < 0) throw bad_('Bad status');
  return withLock_(function () {
    var sh = quotesSheet_(inv ? 'invoice' : 'quote'), last = sh.getLastRow();
    var nos = last > 1 ? sh.getRange(2, 1, last - 1, 1).getValues().map(function (r) { return String(r[0]); }) : [];
    var k = nos.indexOf(req.no);
    if (k < 0) throw bad_('Quote not found');
    sh.getRange(k + 2, 6).setValue(req.status);
    done_(me, (inv ? 'Invoice ' : 'Quotation ') + req.status, req.no + ' · ' + sh.getRange(k + 2, 3).getValue(), req.status === 'Accepted' ? '🎉' : '📄');
    return {ok: true};
  });
}

// ───────────────────────── AI questions (answered by Sir Kim's PC) ─────────────────────────
var ASK_HEAD = ['ID', 'Time (시간)', 'Who (누가)', 'Question (질문)', 'Status (상태)', 'Answer (답)', 'Answered (답한 시간)', 'Rating (평가)', 'Missing info (부족한 자료)'];
function askSheet_() {
  var ss = ss_(), sh = ss.getSheetByName('ASK');
  if (!sh) {
    sh = ss.insertSheet('ASK');
    sh.getRange(1, 1, 1, ASK_HEAD.length).setValues([ASK_HEAD]).setFontWeight('bold');
    sh.setFrozenRows(1); sh.setColumnWidth(4, 360); sh.setColumnWidth(6, 520);
  }
  if (sh.getLastColumn() < ASK_HEAD.length) sh.getRange(1, 1, 1, ASK_HEAD.length).setValues([ASK_HEAD]).setFontWeight('bold');
  return sh;
}
function askRows_(n, ids) {
  var sh = askSheet_(), last = sh.getLastRow();
  if (last < 2) return [];
  var from = ids ? 2 : Math.max(2, last - n + 1);
  return sh.getRange(from, 1, last - from + 1, 9).getValues()
    .filter(function (r) { return r[0] && (!ids || ids.indexOf(String(r[0])) >= 0); })
    .map(function (r) {
      return {id: String(r[0]), time: r[1] instanceof Date ? Utilities.formatDate(r[1], TZ, 'yyyy-MM-dd HH:mm') : s_(r[1]),
        who: s_(r[2]), q: s_(r[3]), status: s_(r[4]), a: s_(r[5]), rating: s_(r[7]), missing: s_(r[8])};
    });
}
function ask_(req, me) {
  var q = String(req.q || '').trim();
  if (q.length < 2) throw bad_('Type your question');
  return withLock_(function () {
    var sh = askSheet_(), id = 'A' + Utilities.formatDate(new Date(), TZ, 'yyMMddHHmmss') + Math.floor(Math.random() * 90 + 10);
    sh.appendRow([id, new Date(), me.name, clip_(q, 2000), 'waiting', '', '']);
    CacheService.getScriptCache().put('ASK_PENDING', '1', 21600);
    return {ok: true, id: id};
  });
}
function askRate_(req, me) {
  return withLock_(function () {
    var sh = askSheet_(), last = sh.getLastRow();
    var ids = last > 1 ? sh.getRange(2, 1, last - 1, 1).getValues().map(function (r) { return String(r[0]); }) : [];
    var k = ids.indexOf(String(req.id));
    if (k < 0) throw bad_('Not found');
    var v = req.good ? 'good' : 'bad: ' + clip_(req.why || '', 200) + ' (' + me.name + ')';
    sh.getRange(k + 2, 8).setValue(v);
    if (!req.good) log_(me.name, 'GPT answer marked wrong', sh.getRange(k + 2, 4).getValue() + (req.why ? ' — ' + req.why : ''));
    return {ok: true};
  });
}
function askGet_(req, me) {
  var ids = (req.ids || []).map(String).slice(0, 20);
  var seen = +(CacheService.getScriptCache().get('RELAY_SEEN') || 0);
  return {ok: true, items: askRows_(0, ids), aiOnline: seen > 0 && Date.now() - seen < 3 * 60000};
}

// ───────────────────────── materials (knowledge for the AI) ─────────────────────────
var K_HEAD = ['ID', 'Date (날짜)', 'Who (누가)', 'Title (제목)', 'Type (종류)', 'Text for AI (AI가 읽는 글)', 'File (파일)', 'Status (상태)'];
function kSheet_() {
  var ss = ss_(), sh = ss.getSheetByName('KNOWLEDGE');
  if (!sh) {
    sh = ss.insertSheet('KNOWLEDGE');
    sh.getRange(1, 1, 1, K_HEAD.length).setValues([K_HEAD]).setFontWeight('bold');
    sh.setFrozenRows(1); sh.setColumnWidth(4, 240); sh.setColumnWidth(6, 520); sh.setColumnWidth(7, 220);
  }
  return sh;
}
function knowRows_(withHidden) {
  var sh = kSheet_(), last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, 8).getValues().filter(function (r) { return r[0] && (withHidden || r[7] !== 'hidden'); })
    .map(function (r) {
      return {id: String(r[0]), date: d_(r[1]), who: s_(r[2]), title: s_(r[3]), type: s_(r[4]), text: String(r[5] || ''), url: s_(r[6]), status: s_(r[7])};
    }).reverse();
}
function kFolder_() {
  var p = PropertiesService.getScriptProperties(), id = p.getProperty('K_FOLDER');
  if (id) { try { return DriveApp.getFolderById(id); } catch (x) {} }
  var f = DriveApp.getFolderById(MAIN_FOLDER_ID).createFolder('Materials for AI (uploads)');
  p.setProperty('K_FOLDER', f.getId());
  return f;
}
function kAdd_(me, title, type, text, url) {
  var sh = kSheet_(), id = 'K' + Utilities.formatDate(new Date(), TZ, 'yyMMddHHmmss') + Math.floor(Math.random() * 90 + 10);
  sh.appendRow([id, new Date(), me.name, clip_(title, 200), type, String(text || '').slice(0, 45000), url || '', 'active']);
  bumpKVer_();
  return id;
}
function kNote_(req, me) {
  var t = String(req.text || '').trim();
  if (t.length < 3) throw bad_('Write something first');
  var id = kAdd_(me, req.title || t.slice(0, 60), 'Note', t, '');
  done_(me, 'Material added', (req.title || t.slice(0, 60)), '📚');
  return {ok: true, id: id};
}
function kUpload_(req, me) {
  if (!req.b64 || !req.name) throw bad_('No file');
  var bytes = Utilities.base64Decode(req.b64);
  if (bytes.length > 15 * 1024 * 1024) throw bad_('File is too big (max 15 MB)');
  var mime = String(req.mime || 'application/octet-stream');
  var blob = Utilities.newBlob(bytes, mime, String(req.name).slice(0, 120));
  var file = kFolder_().createFile(blob);
  var text = '', note = String(req.note || '').trim();
  try { text = extractText_(blob, mime, file.getName()); } catch (x) { text = ''; }
  var body = (note ? 'Note from ' + me.name + ': ' + note + '\n\n' : '') + (text || '(no readable text found — the AI sees only the title and note)');
  var id = kAdd_(me, req.title || file.getName(), 'File', body, file.getUrl());
  done_(me, 'Material uploaded', (req.title || file.getName()) + (text ? ' · ' + text.length + ' chars read' : ' · no text'), '📚');
  return {ok: true, id: id, chars: text.length};
}
function extractText_(blob, mime, name) {
  if (/^text\/|csv|json/.test(mime) || /\.(txt|csv|md)$/i.test(name)) return blob.getDataAsString('UTF-8');
  var target = null;
  if (/spreadsheet|excel/.test(mime) || /\.(xlsx|xls)$/i.test(name)) target = 'application/vnd.google-apps.spreadsheet';
  else if (/pdf|image\/|word|document|presentation|powerpoint/.test(mime) || /\.(pdf|docx?|pptx?|jpe?g|png|heic)$/i.test(name)) target = 'application/vnd.google-apps.document';
  if (!target) return '';
  var tmp = Drive.Files.create({name: 'tmp-ocr-' + name, mimeType: target, parents: [kFolder_().getId()]}, blob, {ocrLanguage: 'en'});
  try {
    if (target === 'application/vnd.google-apps.spreadsheet') {
      var ss = SpreadsheetApp.openById(tmp.id), out = [];
      ss.getSheets().forEach(function (sh) {
        var v = sh.getDataRange().getDisplayValues();
        out.push('## ' + sh.getName());
        v.forEach(function (r) { var line = r.join(' | ').replace(/( \| )+$/, ''); if (line.replace(/[ |]/g, '')) out.push(line); });
      });
      return out.join('\n');
    }
    return DocumentApp.openById(tmp.id).getBody().getText();
  } finally {
    try { DriveApp.getFileById(tmp.id).setTrashed(true); } catch (x) {}
  }
}
function kHide_(req, me) {
  return withLock_(function () {
    var sh = kSheet_(), last = sh.getLastRow();
    var ids = last > 1 ? sh.getRange(2, 1, last - 1, 1).getValues().map(function (r) { return String(r[0]); }) : [];
    var k = ids.indexOf(String(req.id));
    if (k < 0) throw bad_('Not found');
    sh.getRange(k + 2, 8).setValue('hidden');
    bumpKVer_();
    done_(me, 'Material removed', sh.getRange(k + 2, 4).getValue(), '🗑️');
    return {ok: true};
  });
}

// ───────────────────────── relay (Sir Kim's PC) ─────────────────────────
function relay_(req) {
  var p = PropertiesService.getScriptProperties(), kc = CacheService.getScriptCache(), key = kc.get('RELAY_KEY');
  if (key === null) { key = p.getProperty('RELAY_KEY'); if (key) kc.put('RELAY_KEY', key, 21600); }
  if (req.a === 'relaySetKey') {  // once only, Evan sets it
    if (key) return {ok: false, error: 'already set'};
    if (!req.key || String(req.key).length < 32) return {ok: false, error: 'short'};
    p.setProperty('RELAY_KEY', String(req.key));
    return {ok: true};
  }
  if (!key || req.key !== key) return {ok: false, error: 'bad key'};
  var cache = CacheService.getScriptCache();
  cache.put('RELAY_SEEN', String(Date.now()), 21600);
  if (req.a === 'relayPoll') {
    // fast path: nothing asked since the last full check → do not open the sheet
    var lastScan = +(cache.get('ASK_SCAN') || 0);
    if (cache.get('ASK_PENDING') !== '1' && Date.now() - lastScan < 10 * 60000) {
      return {ok: true, questions: [], dataVer: dataVer_(), now: Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm (EEE)')};
    }
    cache.put('ASK_SCAN', String(Date.now()), 21600);
    return withLock_(function () {
      var sh = askSheet_(), last = sh.getLastRow(), outQ = [];
      if (last >= 2) {
        var v = sh.getRange(2, 1, last - 1, 7).getValues(), now = Date.now();
        for (var i = 0; i < v.length && outQ.length < 3; i++) {
          var st = String(v[i][4]);
          var stale = /^thinking@(\d+)$/.test(st) && now - (+st.split('@')[1]) > 8 * 60000;
          if (st === 'waiting' || stale) {
            sh.getRange(i + 2, 5).setValue('thinking@' + now);
            outQ.push({id: String(v[i][0]), who: s_(v[i][2]), q: s_(v[i][3]), time: v[i][1] instanceof Date ? Utilities.formatDate(v[i][1], TZ, 'yyyy-MM-dd HH:mm') : ''});
          }
        }
        var stillOpen = v.some(function (r) { return /^(waiting|thinking@)/.test(String(r[4])); });
        if (stillOpen || outQ.length) cache.put('ASK_PENDING', '1', 21600); else cache.remove('ASK_PENDING');
      } else {
        cache.remove('ASK_PENDING');
      }
      return {ok: true, questions: outQ, dataVer: dataVer_(), now: Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm (EEE)')};
    });
  }
  if (req.a === 'relayAnswer') {
    return withLock_(function () {
      var sh = askSheet_(), last = sh.getLastRow();
      var ids = last > 1 ? sh.getRange(2, 1, last - 1, 1).getValues().map(function (r) { return String(r[0]); }) : [];
      var k = ids.indexOf(String(req.id));
      if (k < 0) return {ok: false, error: 'not found'};
      sh.getRange(k + 2, 5, 1, 3).setValues([[req.error ? 'error' : 'answered', String(req.answer || '').slice(0, 20000), new Date()]]);
      if (req.missing) sh.getRange(k + 2, 9).setValue(String(req.missing).slice(0, 500));
      return {ok: true};
    });
  }
  if (req.a === 'relayArchive') {  // old Excel files (archive folder), once a day
    var files = {};
    var it = DriveApp.getFolderById(ARCHIVE_FOLDER_ID).getFilesByType(MimeType.GOOGLE_SHEETS);
    while (it.hasNext()) {
      var f = it.next(), book = {};
      SpreadsheetApp.openById(f.getId()).getSheets().forEach(function (sh) {
        var v = sh.getDataRange().getDisplayValues(), last = v.length;
        while (last > 0 && v[last - 1].join('') === '') last--;
        book[sh.getName()] = v.slice(0, last).map(function (r) {
          var e = r.length; while (e > 0 && r[e - 1] === '') e--; return r.slice(0, e);
        });
      });
      files[f.getName()] = book;
    }
    return {ok: true, files: files};
  }
  if (req.a === 'relayExport') {
    var ss = ss_(), tabs = {};
    ss.getSheets().forEach(function (sh) {
      var n = sh.getName();
      if (/^(ASK|BOT AUDIT|APP LOG)$/.test(n)) return;
      var v = sh.getDataRange().getDisplayValues(), last = v.length;
      while (last > 0 && v[last - 1].join('') === '') last--;
      tabs[n] = v.slice(0, last);
    });
    var ask = askRows_(60).filter(function (r) { return r.status === 'answered'; });
    return {ok: true, dataVer: dataVer_(), tabs: tabs, knowledge: knowRows_(false), recentQA: ask,
      at: Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm')};
  }
  return {ok: false, error: 'unknown'};
}
function dataVer_() {
  // changes whenever materials change; sheet edits are picked up by the PC every 10 minutes anyway
  var c = CacheService.getScriptCache(), v = c.get('K_VER');
  if (v === null) { v = PropertiesService.getScriptProperties().getProperty('K_VER') || '0'; c.put('K_VER', v, 21600); }
  return v;
}
function bumpKVer_() {
  var v = String(Date.now());
  PropertiesService.getScriptProperties().setProperty('K_VER', v);
  CacheService.getScriptCache().put('K_VER', v, 21600);
}

// ───────────────────────── job photos (Google Drive, one folder per job) ─────────────────────────
function jobPhoto_(req, me) {
  if (!req.b64) throw bad_('No photo');
  var bytes = Utilities.base64Decode(req.b64);
  if (bytes.length > 12 * 1024 * 1024) throw bad_('Photo is too big');
  var r = +req.r;
  return withLock_(function () {
    var T = table_('SCHEDULE');
    if (!(r >= 2 && r <= T.vals.length)) throw bad_('Job not found. Please refresh.');
    var cur = T.vals[r - 1], idc = colOpt_(T, 'bot record id');
    var same = (req.id && idc >= 0) ? s_(cur[idc]) === req.id : s_(cur[col_(T, 'customer')]) === String(req.customer || '');
    if (!same) throw bad_('This job was changed by someone else. Please refresh.');
    var pc = colOpt_(T, 'photos');
    if (pc < 0) {  // first photo ever: add a "Photos" column at the end of SCHEDULE
      pc = T.lc;
      T.sh.getRange(1, pc + 1).setValue('Photos (사진)').setFontWeight('bold');
    }
    var link = pc < cur.length ? s_(cur[pc]) : '';
    var folder = null, m = link.match(/folders\/([\w-]+)/);
    if (m) { try { folder = DriveApp.getFolderById(m[1]); } catch (x) { folder = null; } }
    if (!folder) {
      var root = photoRoot_();
      folder = root.createFolder((d_(cur[col_(T, 'date')]) || 'no-date') + ' ' + s_(cur[col_(T, 'customer')]).slice(0, 60) + ' (' + s_(cur[col_(T, 'job')]) + ')');
      T.sh.getRange(r, pc + 1).setValue(folder.getUrl());
    }
    var name = Utilities.formatDate(new Date(), TZ, 'yyyyMMdd-HHmmss') + '-' + me.name.replace(/\W+/g, '') + '.jpg';
    folder.createFile(Utilities.newBlob(bytes, req.mime || 'image/jpeg', name));
    if (req.last) done_(me, 'Job photos', s_(cur[col_(T, 'customer')]) + ' (' + d_(cur[col_(T, 'date')]) + ') · ' + (req.count || 1) + ' photo(s)', '📷');
    return {ok: true, folder: folder.getUrl()};
  });
}
function photoRoot_() {
  var p = PropertiesService.getScriptProperties(), id = p.getProperty('PHOTO_FOLDER');
  if (id) { try { return DriveApp.getFolderById(id); } catch (x) {} }
  var f = DriveApp.getFolderById(MAIN_FOLDER_ID).createFolder('Job photos (from website)');
  p.setProperty('PHOTO_FOLDER', f.getId());
  return f;
}
