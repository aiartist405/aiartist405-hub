'use strict';
/* Hub – glass home screen for the MediaPad. Plain JS, no libraries. */

// ---------------------------------------------------------------- helpers
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pad2 = (n) => String(n).padStart(2, '0');
const todayKey = () => { const d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); };
const monthKey = (d = new Date()) => d.getFullYear() + '-' + pad2(d.getMonth() + 1);
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const money = (n) => '£' + (Math.round(n * 100) / 100).toLocaleString('en-GB', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
const gb = (b) => (b / 1073741824).toFixed(b > 10737418240 ? 0 : 1) + ' GB';
const decodeHtml = (s) => { const t = document.createElement('textarea'); t.innerHTML = s; return t.value; };

const S = {
  get(k, d) { try { const v = localStorage.getItem('hub.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('hub.' + k, JSON.stringify(v)); } catch (e) { toast('Storage is full'); } },
};

function toast(msg, ms = 2600) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), ms);
}

// ---------------------------------------------------------------- native bridge
const N = window.HubNative || makeMockNative();
const cbs = {}; let cbn = 0;
window.__hubCb = (id, json) => { const f = cbs[id]; delete cbs[id]; if (f) { try { f(JSON.parse(json)); } catch (e) { f({ error: String(e) }); } } };
function call(fn, ...args) { return new Promise((res) => { const id = 'c' + (++cbn); cbs[id] = res; N[fn](id, ...args); }); }
async function http(method, url, headers = {}, body = '') { return call('http', method, url, JSON.stringify(headers), typeof body === 'string' ? body : JSON.stringify(body)); }
async function getJSON(url, headers) {
  const r = await http('GET', url, headers);
  if (r.status >= 200 && r.status < 300) return JSON.parse(r.body);
  throw new Error(r.error || ('HTTP ' + r.status));
}
const isNative = !!window.HubNative;

function makeMockNative() {
  // Lets the interface run in a normal browser for testing.
  const fire = (id, obj) => setTimeout(() => window.__hubCb(id, JSON.stringify(obj)), 200);
  return {
    apps: () => JSON.stringify([{ pkg: 'com.android.chrome', label: 'Chrome' }, { pkg: 'com.google.android.youtube', label: 'YouTube' }, { pkg: 'com.spotify.music', label: 'Spotify' }, { pkg: 'com.netflix', label: 'Netflix' }, { pkg: 'com.android.camera', label: 'Camera' }, { pkg: 'com.aiartist.rotation', label: 'Rotation' }]),
    launch: () => true, hasApp: () => true, openIn: () => true, appInfo: () => {}, openSettings: () => {}, isDefaultHome: () => false,
    stats: () => JSON.stringify({ memTotal: 3.7 * 1073741824, memAvail: 1.6 * 1073741824, storageTotal: 52 * 1073741824, storageFree: 18 * 1073741824, battery: 64, charging: true, tempC: 31.5, health: 'Good', model: 'CMR-AL09', android: '8.0.0' }),
    boost: (id) => fire(id, { freedMB: 212, checked: 31 }),
    http: (id, method, url, headers, body) => {
      fetch(url, { method, headers: headers ? JSON.parse(headers) : {}, body: method === 'GET' ? undefined : body })
        .then(async (r) => fire(id, { status: r.status, body: await r.text() }))
        .catch((e) => fire(id, { status: 0, body: '', error: String(e) }));
    },
    keepAwake: () => {}, mediaState: () => {}, openScanner: () => {}, clearWebCache: () => {},
    healthScan: (id) => fire(id, { uptimeHours: 130, patch: '2019-06-01', android: '8.0.0', userApps: 74, bootApps: 31, huaweiManager: true, apps: [{ pkg: 'com.cleaner.super', label: 'Super Cleaner', outside: true, accessibility: true }, { pkg: 'com.free.vpn', label: 'Free VPN', outside: true }, { pkg: 'com.aiartist.hub', label: 'Hub', outside: true }] }),
    pick: (id) => fire(id, { cancelled: true }), controllers: () => '[]',
    openGame: (url) => window.open(url, '_blank'), toast: (m) => toast(m), version: () => 'browser',
  };
}

// ---------------------------------------------------------------- icons
const P = {
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  kitchen: '<path d="M4 11h16v4a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M2 11h20M9 7c0-1.2 1-1.6 1-3M14 7c0-1.2 1-1.6 1-3"/>',
  games: '<rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 10.5v3M5.5 12h3M16 11h.01M18 13h.01"/>',
  music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>',
  hustle: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  apps: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
  settings: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  camera: '<path d="M3 8h3l2-3h8l2 3h3v11H3z"/><circle cx="12" cy="13" r="4"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  next: '<path d="M9 5l7 7-7 7"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  edit: '<path d="M4 20h4L20 8l-4-4L4 16z"/>',
  pad: '<rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 10.5v3M5.5 12h3M16 11h.01M18 13h.01"/>',
  full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/>',
  power: '<path d="M12 3v9"/><path d="M6.3 6.3a8 8 0 1 0 11.4 0"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14-4.5L4 9"/><path d="M4 4v5h5"/><path d="M4 13a8 8 0 0 0 14 4.5l2-2.5"/><path d="M20 20v-5h-5"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>',
};
const FILL = {
  play: '<path d="M8 5l11 7-11 7z"/>',
  heartFill: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  pause: '<path d="M7 5h4v14H7zM13 5h4v14h-4z"/>',
  prev: '<path d="M6 5h2v14H6zM20 5v14L9 12z"/>',
  nextT: '<path d="M16 5h2v14h-2zM4 5v14l11-7z"/>',
};
function ic(n, s = 20) {
  if (FILL[n]) return `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${FILL[n]}</svg>`;
  return `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`;
}

// ---------------------------------------------------------------- settings & state
const BGS = {
  sofa: { label: 'Dark lounge', src: 'img/bg_sofa.jpg' },
  modern: { label: 'Modern grey room', src: 'img/bg_modern.jpg' },
  dune: { label: 'Soft dune', src: 'img/bg_dune.jpg' },
};
const DEFAULT_GAMES = [
  { id: 'prism', name: 'Prism Run', sub: 'Neon City', type: 'web', url: '', orient: 'portrait', img: 'img/game_prism.jpg' },
  { id: 'wild', name: 'Wildbound', sub: 'Monster adventure', type: 'web', url: '', orient: 'landscape', img: 'img/game_wild.jpg' },
];
const cfg = () => S.get('cfg', {});
function setCfg(patch) { S.set('cfg', Object.assign(cfg(), patch)); }
const C = (k, d) => { const v = cfg()[k]; return v == null || v === '' ? d : v; };

const state = { page: 'home', history: [] };
const PAGES = [
  ['home', 'Home', 'home'], ['kitchen', 'Kitchen', 'kitchen'], ['games', 'Games', 'games'], ['music', 'Music', 'music'],
  ['lights', 'Lights', 'bulb'], ['hustle', 'Side hustle', 'hustle'], ['device', 'Device', 'bolt'], ['apps', 'All apps', 'apps'],
];

// ---------------------------------------------------------------- shell
function renderRail() {
  $('#rail').innerHTML = PAGES.map(([id, label, icon]) =>
    `<button data-act="go" data-page="${id}" aria-label="${label}" class="${state.page === id ? 'on' : ''}">${ic(icon)}</button>`).join('') +
    `<div class="sep"></div><button data-act="go" data-page="settings" aria-label="Settings" class="${state.page === 'settings' ? 'on' : ''}">${ic('settings')}</button>`;
}
function go(page, push = true) {
  if (page === state.page) { render(); return; }
  if (push) state.history.push(state.page);
  state.page = page;
  $('#view').scrollTop = 0;
  render();
}
function render() {
  renderRail();
  const fn = VIEWS[state.page] || VIEWS.home;
  $('#view').innerHTML = `<div class="page-in" style="height:100%">${fn()}</div>`;
  (AFTER[state.page] || (() => {}))();
  placePlayer();
}
let bakedFor = '';
function bakeGlass(src) {
  // Live backdrop blur is heavy on the M5's GPU. Blur the wallpaper once and paint panels with that copy instead.
  const bkey = src + (isPortrait ? '|p' : '|l');
  if (bakedFor === bkey) return;
  bakedFor = bkey;
  const img = new Image();
  img.onload = () => {
    try {
      const W = isPortrait ? 800 : 1280, H = isPortrait ? 1280 : 800, c = document.createElement('canvas'); c.width = W / 2; c.height = H / 2;
      const x = c.getContext('2d');
      const k = Math.max(W / img.width, H / img.height);
      const dw = img.width * k / 2, dh = img.height * k / 2;
      x.filter = 'blur(15px)';
      x.drawImage(img, (c.width - dw) / 2, (c.height - dh) / 2, dw, dh);
      x.filter = 'none';
      c.toBlob((b) => {
        if (!b || bakedFor !== bkey) return;
        const url = URL.createObjectURL(b);
        document.documentElement.style.setProperty('--baked', `url(${url})`);
        document.body.classList.add('baked');
      }, 'image/jpeg', 0.85);
    } catch (e) { document.body.classList.remove('baked'); }
  };
  img.onerror = () => document.body.classList.remove('baked');
  img.src = src;
}
function applyLook() {
  const bg = C('bg', 'sofa');
  const src = bg === 'own' && C('bgOwn', '') ? C('bgOwn', '') : (BGS[bg] || BGS.sofa).src;
  const img = $('#bg'); if (img.getAttribute('src') !== src) img.src = src;
  bakeGlass(src);
  document.body.classList.toggle('lite', C('glass', 'full') === 'lite');
}
function tickClock() {
  const d = new Date();
  const h = d.getHours();
  const part = h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  const name = C('name', 'Jo');
  $('#greet').textContent = name ? `${part}, ${name}` : part;
  $('#sub').textContent = `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} · ${C('placeName', 'Dewsbury')}`;
  $('#clock').textContent = pad2(h) + ':' + pad2(d.getMinutes());
}

// ---------------------------------------------------------------- weather
const WX = (c) => c === 0 ? 'Clear' : c <= 2 ? 'Partly cloudy' : c === 3 ? 'Cloudy' : c <= 48 ? 'Foggy' : c <= 57 ? 'Drizzle' : c <= 67 ? 'Rain' : c <= 77 ? 'Snow' : c <= 82 ? 'Showers' : 'Thunder';
async function loadWeather() {
  try {
    const lat = C('lat', 53.69), lon = C('lon', -1.63);
    const j = await getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code&timezone=Europe%2FLondon`);
    $('#weather').textContent = `${Math.round(j.current.temperature_2m)}°C · ${WX(j.current.weather_code)}`;
  } catch (e) { $('#weather').textContent = 'Weather offline'; }
}

// ---------------------------------------------------------------- device stats
let lastStats = null;
function readStats() { try { lastStats = JSON.parse(N.stats()); } catch (e) { lastStats = null; } return lastStats; }
function statRows(s) {
  if (!s) return [];
  const usedMem = s.memTotal - s.memAvail, usedSt = s.storageTotal - s.storageFree;
  return [
    { k: 'mem', label: 'Memory', value: `${gb(usedMem)} / ${gb(s.memTotal)}`, pct: usedMem / s.memTotal * 100, color: '#fff' },
    { k: 'st', label: 'Storage', value: `${gb(s.storageFree)} free`, pct: usedSt / s.storageTotal * 100, color: 'rgba(255,255,255,.7)' },
    { k: 'bat', label: 'Battery' + (s.charging ? ' · charging' : ''), value: s.battery >= 0 ? s.battery + '%' : '–', pct: Math.max(2, s.battery), color: s.battery <= 15 && !s.charging ? 'var(--bad)' : 'var(--good)' },
  ];
}
function statsHTML(s) {
  return statRows(s).map((r) => `<div class="stack" style="gap:6px">
      <div class="row small" style="justify-content:space-between"><span class="muted" data-stat="${r.k}-l">${esc(r.label)}</span><span style="font-weight:500" data-stat="${r.k}-v">${esc(r.value)}</span></div>
      <div class="bar"><i data-stat="${r.k}-b" style="width:${r.pct.toFixed(1)}%;background:${r.color}"></i></div></div>`).join('');
}
function updateStats() {
  const s = readStats(); if (!s) return;
  statRows(s).forEach((r) => {
    const l = $(`[data-stat="${r.k}-l"]`), v = $(`[data-stat="${r.k}-v"]`), b = $(`[data-stat="${r.k}-b"]`);
    if (l) l.textContent = r.label; if (v) v.textContent = r.value;
    if (b) { b.style.width = r.pct.toFixed(1) + '%'; b.style.background = r.color; }
  });
  const t = $('[data-stat="temp"]'); if (t) t.textContent = s.tempC.toFixed(1) + '°C';
}
let boosting = false;
async function boost() {
  if (boosting) return;
  boosting = true;
  $$('[data-act="boost"]').forEach((b) => { b.innerHTML = '<span class="spin"></span> Boosting…'; });
  try { if (N.clearWebCache) N.clearWebCache(); } catch (e) {}
  const r = await call('boost');
  boosting = false;
  S.set('lastBoost', { at: Date.now(), freed: r.freedMB || 0 });
  toast(r.freedMB > 0 ? `Boosted – freed ${r.freedMB} MB of memory` : 'Boosted – background apps closed');
  $$('[data-act="boost"]').forEach((b) => { b.innerHTML = ic('bolt', 17) + ' Boosted'; });
  updateStats();
  setTimeout(() => $$('[data-act="boost"]').forEach((b) => { b.innerHTML = ic('bolt', 17) + ' Boost now'; }), 4000);
}


// ---------------------------------------------------------------- health check
const D = { scan: S.get('lastScan', null), busy: false };
const TRUSTED_PKGS = /^(com\.aiartist\.|com\.fogtone\.|org\.schabi\.newpipe|org\.fdroid\.)/;
function healthChecks() {
  const sc = D.scan, st = lastStats || readStats();
  if (!sc || !st) return [];
  const out = [];
  const freePct = st.storageFree / st.storageTotal * 100;
  out.push(freePct < 10 ? { lv: 'bad', t: `Storage almost full – ${gb(st.storageFree)} free (${Math.round(freePct)}%)`, d: 'This is the most common reason an Android tablet slows down and freezes. Aim for at least 20% free: delete old videos and downloads, and clear big apps\u2019 caches.', a: ['storage', 'Free up space'] }
    : freePct < 20 ? { lv: 'warn', t: `Storage getting full – ${Math.round(freePct)}% free`, d: 'Android slows down below about 20% free space.', a: ['storage', 'Free up space'] }
    : { lv: 'good', t: `Storage OK – ${gb(st.storageFree)} free` });
  const memPct = st.memAvail / st.memTotal * 100;
  out.push(memPct < 15 ? { lv: 'warn', t: `Memory is tight – ${gb(st.memAvail)} free`, d: 'Too many apps are running. Boost helps briefly; uninstalling apps that start by themselves helps for good.', a: ['boost', 'Boost now'] }
    : { lv: 'good', t: `Memory OK – ${gb(st.memAvail)} free` });
  const days = sc.uptimeHours / 24;
  out.push(days > 3 ? { lv: 'warn', t: `Not restarted for ${Math.floor(days)} days`, d: 'Restarting clears memory leaks and stuck background tasks. Do it every few days.' }
    : { lv: 'good', t: `Restarted recently (${sc.uptimeHours < 24 ? Math.round(sc.uptimeHours) + ' hours' : Math.floor(days) + ' days'} ago)` });
  if (st.tempC >= 40) out.push({ lv: 'bad', t: `Running hot – ${st.tempC.toFixed(0)}°C`, d: 'Heat makes the tablet slow itself down. Take it off soft surfaces and out of its case while charging.' });
  else out.push({ lv: 'good', t: `Temperature OK – ${st.tempC.toFixed(0)}°C` });
  if (st.health && st.health !== 'Good' && st.health !== 'Unknown') out.push({ lv: 'warn', t: `Battery health: ${st.health}`, d: 'A worn battery can cause sudden slowdowns and shut-offs.' });
  const isTrusted = (a) => TRUSTED_PKGS.test(a.pkg);
  const nonSys = (a) => !a.system && !isTrusted(a);
  const acc = sc.apps.filter((a) => a.accessibility && nonSys(a));
  out.push(acc.length ? { lv: 'bad', t: `${acc.length} app${acc.length > 1 ? 's' : ''} can read and control your screen`, d: 'Accessibility access is what most Android malware asks for. Unless you knowingly turned this on, switch it off.', apps: acc, a: ['scanner:accessibility', 'Accessibility settings'] }
    : { lv: 'good', t: 'No apps are controlling your screen' });
  const adm = sc.apps.filter((a) => a.admin && nonSys(a));
  if (adm.length) out.push({ lv: 'bad', t: `${adm.length} app${adm.length > 1 ? 's have' : ' has'} device admin rights`, d: 'Device admin apps can lock the tablet and are hard to remove. Remove the rights for anything you don\u2019t recognise.', apps: adm, a: ['scanner:admins', 'Device admin settings'] });
  const lis = sc.apps.filter((a) => a.notifications && nonSys(a));
  if (lis.length) out.push({ lv: 'warn', t: `${lis.length} app${lis.length > 1 ? 's read' : ' reads'} your notifications`, d: 'Fine for things like smartwatches. Otherwise, switch it off.', apps: lis, a: ['scanner:notifications', 'Notification access'] });
  const kb = sc.apps.find((a) => a.keyboard && nonSys(a));
  if (kb) out.push({ lv: 'warn', t: `Third-party keyboard: ${kb.label}`, d: 'Keyboards see everything you type, passwords included. Only keep one you trust.', apps: [kb], a: ['scanner:keyboard', 'Keyboard settings'] });
  const outside = sc.apps.filter((a) => a.outside && !isTrusted(a));
  out.push(outside.length ? { lv: 'warn', t: `${outside.length} app${outside.length > 1 ? 's' : ''} installed from outside the app stores`, d: 'Not always bad, but these are where problems usually come from. Remove any you don\u2019t recognise or no longer use.', apps: outside }
    : { lv: 'good', t: 'All apps came from the Play Store, Huawei AppGallery, F-Droid or Hub' });
  out.push(sc.bootApps > 25 ? { lv: 'warn', t: `${sc.bootApps} apps start when the tablet turns on`, d: 'Each one uses memory in the background. In Huawei\u2019s Battery → App launch, set apps you rarely use to manual and switch off auto-launch.', a: ['battery', 'App launch settings'] }
    : { lv: 'info', t: `${sc.userApps} apps installed, ${sc.bootApps} can start by themselves` });
  const patchYear = parseInt((sc.patch || '').slice(0, 4), 10);
  if (patchYear && new Date().getFullYear() - patchYear >= 2) out.push({ lv: 'info', t: `Last security update: ${sc.patch}`, d: 'Huawei no longer sends updates for this tablet, so stick to well-known apps and avoid installing files from websites.' });
  return out;
}
function healthScore(list) {
  let s = 100; list.forEach((c) => { s -= c.lv === 'bad' ? 22 : c.lv === 'warn' ? 9 : 0; }); return Math.max(5, s);
}
async function runHealth() {
  if (D.busy) return;
  if (!N.healthScan) { toast('Update Hub to use the health check'); return; }
  D.busy = true; render();
  const r = await call('healthScan');
  D.busy = false;
  if (r.error) { toast('Scan failed: ' + r.error); render(); return; }
  r.at = Date.now(); D.scan = r; S.set('lastScan', r);
  render();
}

// ---------------------------------------------------------------- recipes (TheMealDB + Claude)
const MEALDB = 'https://www.themealdb.com/api/json/v1/1/';
const CATS = ['Chicken', 'Beef', 'Pasta', 'Seafood', 'Vegetarian', 'Vegan', 'Lamb', 'Pork', 'Breakfast', 'Dessert'];
function fromMeal(m) {
  const ings = [];
  for (let i = 1; i <= 20; i++) {
    const n = (m['strIngredient' + i] || '').trim(), q = (m['strMeasure' + i] || '').trim();
    if (n) ings.push((q ? q + ' ' : '') + n);
  }
  const steps = (m.strInstructions || '').split(/\r?\n+/).map((s) => s.replace(/^\s*(step\s*\d+[:.]?|\d+[.)])\s*/i, '').trim())
    .filter((s) => s.length > 2);
  const finalSteps = steps.length <= 1 && steps[0] ? steps[0].split(/(?<=\.)\s+(?=[A-Z])/) : steps;
  return { id: 'm' + m.idMeal, mealId: m.idMeal, name: m.strMeal, img: m.strMealThumb, area: m.strArea || '', cat: m.strCategory || '', ingredients: ings, steps: finalSteps, src: 'mealdb' };
}
const lite = (m) => ({ id: 'm' + m.idMeal, mealId: m.idMeal, name: m.strMeal, img: m.strMealThumb, src: 'mealdb', partial: true });
async function mealById(id) { const j = await getJSON(MEALDB + 'lookup.php?i=' + id); return j.meals && j.meals[0] ? fromMeal(j.meals[0]) : null; }
async function dailyMeals() {
  const d = S.get('daily', null);
  if (d && d.date === todayKey() && d.meals && d.meals.length) return d.meals;
  const meals = []; const seen = new Set();
  for (let i = 0; i < 6 && meals.length < 3; i++) {
    try { const j = await getJSON(MEALDB + 'random.php'); const m = j.meals && j.meals[0]; if (m && !seen.has(m.idMeal)) { seen.add(m.idMeal); meals.push(fromMeal(m)); } } catch (e) { break; }
  }
  if (meals.length) S.set('daily', { date: todayKey(), meals });
  return meals.length ? meals : (d && d.meals) || [];
}
const recipeCache = {};
function rememberRecipe(r) { if (r && r.id) recipeCache[r.id] = r; return r; }
async function fullRecipe(id) {
  let r = recipeCache[id] || S.get('saved', []).find((x) => x.id === id) || (S.get('daily', {}).meals || []).find((x) => x.id === id);
  if (r && !r.partial) return r;
  if (r && r.mealId) { const full = await mealById(r.mealId); if (full) return rememberRecipe(full); }
  return r;
}

function parseJSONBlock(text) {
  const a = text.indexOf('{'), b = text.lastIndexOf('}');
  if (a < 0 || b < a) throw new Error('The reply had no recipes in it');
  return JSON.parse(text.slice(a, b + 1));
}
async function askClaude(content) {
  const key = C('claudeKey', '');
  if (!key) throw new Error('NO_KEY');
  const r = await http('POST', 'https://api.anthropic.com/v1/messages', {
    'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01',
  }, JSON.stringify({ model: C('claudeModel', 'claude-haiku-5-5'), max_tokens: 3000, messages: [{ role: 'user', content }] }));
  if (r.status !== 200) {
    let msg = r.error || ('HTTP ' + r.status);
    try { msg = JSON.parse(r.body).error.message; } catch (e) {}
    throw new Error(msg);
  }
  const j = JSON.parse(r.body);
  return (j.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('\n');
}
const RECIPE_SHAPE = 'Reply with JSON only, no other text, in exactly this shape: {"ingredients":["..."],"recipes":[{"name":"...","time":"25 min","serves":2,"why":"one short line on why it suits what they have","ingredients":["200g pasta"],"steps":["..."]}]}. Give 3 recipes. Use UK ingredient names and metric measurements. Keep each step to one or two sentences and include cooking times in minutes where relevant.';
async function aiFromPhoto(b64) {
  const text = await askClaude([
    { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: b64 } },
    { type: 'text', text: 'This is a photo of food someone has at home (fridge, cupboard or worktop). List the ingredients you can clearly see. Then suggest recipes that mainly use them, plus common store-cupboard basics (oil, salt, pepper, dried herbs and spices, flour, stock cubes). ' + RECIPE_SHAPE },
  ]);
  return parseJSONBlock(text);
}
async function aiFromText(list) {
  const text = await askClaude([{ type: 'text', text: 'Someone has these ingredients at home: ' + list + '. Suggest recipes that mainly use them, plus common store-cupboard basics (oil, salt, pepper, dried herbs and spices, flour, stock cubes). In "ingredients" at the top, repeat the ingredients they listed. ' + RECIPE_SHAPE }]);
  return parseJSONBlock(text);
}
const fromAI = (r) => ({ id: 'a' + uid(), name: r.name, time: r.time, serves: r.serves, why: r.why, ingredients: r.ingredients || [], steps: r.steps || [], src: 'ai' });

// ---------------------------------------------------------------- timers
let timers = S.get('timers', []);
function addTimer(mins, label) {
  timers.push({ id: uid(), label: label || `${mins} min timer`, end: Date.now() + mins * 60000, done: false });
  S.set('timers', timers); renderTimers(); toast(`Timer set for ${mins} min`);
}
let beepCtx = null;
function beep() {
  try {
    beepCtx = beepCtx || new (window.AudioContext || window.webkitAudioContext)();
    [0, .35, .7].forEach((t) => {
      const o = beepCtx.createOscillator(), g = beepCtx.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(beepCtx.destination);
      g.gain.setValueAtTime(.0001, beepCtx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(.4, beepCtx.currentTime + t + .02);
      g.gain.exponentialRampToValueAtTime(.0001, beepCtx.currentTime + t + .28);
      o.start(beepCtx.currentTime + t); o.stop(beepCtx.currentTime + t + .3);
    });
  } catch (e) {}
}
function renderTimers() {
  const now = Date.now();
  $('#timers').innerHTML = timers.map((t) => {
    const left = Math.max(0, Math.round((t.end - now) / 1000));
    const txt = t.done ? 'Done!' : `${Math.floor(left / 60)}:${pad2(left % 60)}`;
    return `<div class="timer ${t.done ? 'done' : ''}">${ic('clock', 18)}<span>${esc(t.label)}</span><b>${txt}</b><button class="iconbtn bare" data-act="timerX" data-id="${t.id}" aria-label="Stop timer">${ic('x', 18)}</button></div>`;
  }).join('');
}
setInterval(() => {
  if (!timers.length) return;
  const now = Date.now(); let changed = false;
  timers.forEach((t) => { if (!t.done && t.end <= now) { t.done = true; changed = true; toast(`${t.label} is done`, 5000); } });
  if (timers.some((t) => t.done)) beep();
  if (changed) S.set('timers', timers);
  renderTimers();
}, 1000);
function stepTimers(text) {
  const out = []; const re = /(\d+)(?:\s*(?:-|–|to)\s*(\d+))?\s*(minutes?|mins?|hours?|hrs?)\b/gi; let m;
  while ((m = re.exec(text))) {
    let n = parseInt(m[2] || m[1], 10); if (/^h/i.test(m[3])) n *= 60;
    if (n > 0 && n <= 600 && !out.includes(n)) out.push(n);
  }
  return out;
}

// ---------------------------------------------------------------- music (YouTube)
const M = { queue: S.get('queue', []), idx: S.get('qidx', 0), lib: S.get('lib', []), tab: 'search', libView: 'liked', openPl: null, openArtist: null, results: [], q: '', playing: false, ready: false, player: null, loading: false };
const curTrack = () => M.queue[M.idx] || null;
const playlists = () => S.get('playlists', []);
const isLiked = (t) => !!t && M.lib.some((x) => x.id === t.id);
function artistOf(t) {
  if (!t) return '';
  if (t.artist) return t.artist;
  const title = String(t.title || '');
  const m = title.match(/^\s*([^\-–—|]{2,60}?)\s+[-–—]\s+/);
  let a = m ? m[1] : String(t.channel || '');
  a = a.replace(/\s*-\s*Topic$/i, '').replace(/VEVO$/i, '').replace(/\s*(official|music|channel|tv)\s*$/i, '')
    .replace(/\s+(ft\.?|feat\.?|featuring|x|&)\s+.*$/i, '').trim();
  return a || String(t.channel || 'Unknown');
}
function artistGroups() {
  const g = {};
  M.lib.forEach((t) => { const a = artistOf(t); (g[a] = g[a] || []).push(t); });
  return g;
}
function trackFrom(src, i) {
  if (src === 'results') return M.results[i];
  if (src === 'queue') return M.queue[i];
  if (src === 'lib') return M.lib[i];
  if (src && src.startsWith('pl:')) { const p = playlists().find((x) => x.id === src.slice(3)); return p && p.tracks[i]; }
  return null;
}
const slim = (t) => ({ id: t.id, title: t.title, channel: t.channel, thumb: t.thumb });
function toggleLike(t) {
  if (!t) return;
  if (isLiked(t)) { M.lib = M.lib.filter((x) => x.id !== t.id); toast('Removed from liked music'); }
  else { M.lib.unshift(slim(t)); toast('Added to liked music'); }
  S.set('lib', M.lib);
}
function playListOf(list, shuffle) {
  if (!list || !list.length) return;
  let q = list.map(slim);
  if (shuffle) for (let i = q.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [q[i], q[j]] = [q[j], q[i]]; }
  M.queue = q; S.set('queue', q); playTrack(0); render();
}
function trackMenu(t) {
  if (!t) return;
  const pls = playlists();
  openModal(`<div class="row"><img src="${esc(thumbOf(t))}" alt="" style="width:96px;height:54px;border-radius:10px;object-fit:cover"><span class="grow stack" style="min-width:0"><span class="ellipsis" style="font-size:18px;font-weight:500">${esc(t.title)}</span><span class="small muted">${esc(artistOf(t))}</span></span><button class="iconbtn" data-act="close" aria-label="Close">${ic('x', 18)}</button></div>
    <div class="row" style="gap:10px;flex-wrap:wrap">
      <button class="btn" data-act="menuPlay">${ic('play', 16)} Play now</button>
      <button class="btn ghost" data-act="menuQueue">${ic('plus', 16)} Up next</button>
      <button class="btn ghost" data-act="menuLike">${ic(isLiked(t) ? 'heartFill' : 'heart', 16)} ${isLiked(t) ? 'Liked' : 'Like'}</button>
    </div>
    <span class="small muted">Add to a playlist</span>
    <div class="stack" style="gap:4px">${pls.map((p) => { const has = p.tracks.some((x) => x.id === t.id); return `<button class="list-item" data-act="menuAddPl" data-id="${p.id}"><span class="bulb ${has ? 'on' : ''}">${ic(has ? 'heartFill' : 'list', 18)}</span><span class="grow">${esc(p.name)}</span><span class="tiny muted">${has ? 'Added' : p.tracks.length + ' songs'}</span></button>`; }).join('')}</div>
    <form class="row" style="gap:8px" data-form="menuNewPl"><input class="field" name="name" placeholder="New playlist" style="height:44px"><button class="btn sm" type="submit">Create and add</button></form>`);
  M.menuTrack = t;
}
function addToPlaylist(id, t) {
  const pls = playlists(); const p = pls.find((x) => x.id === id); if (!p || !t) return;
  if (p.tracks.some((x) => x.id === t.id)) { toast(`Already in ${p.name}`); return; }
  p.tracks.push(slim(t)); S.set('playlists', pls); toast(`Added to ${p.name}`);
}
let ytLoading = false; let ytPending = null;
function loadYT(then) {
  if (window.YT && window.YT.Player) { then(); return; }
  ytPending = then;
  if (ytLoading) return;
  ytLoading = true;
  window.onYouTubeIframeAPIReady = () => { if (ytPending) { const f = ytPending; ytPending = null; f(); } };
  const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api';
  s.onerror = () => { ytLoading = false; toast('YouTube could not load – check the Wi-Fi'); };
  document.head.appendChild(s);
}
function playTrack(i) {
  if (!M.queue[i]) return;
  M.idx = i; S.set('qidx', i);
  const t = M.queue[i];
  loadYT(() => {
    if (!M.player) {
      M.player = new YT.Player('ytHost', {
        videoId: t.id, width: '100%', height: '100%',
        playerVars: { autoplay: 1, playsinline: 1, rel: 0, modestbranding: 1, cc_load_policy: 0, iv_load_policy: 3, origin: location.origin },
        events: {
          onReady: (e) => { M.ready = true; try { e.target.unloadModule('captions'); e.target.unloadModule('cc'); } catch (x) {} e.target.playVideo(); placePlayer(); },
          onStateChange: (e) => {
            M.playing = e.data === 1;
            if (e.data === 1 || e.data === 2) nativeMedia();
            if (e.data === 0) nextTrack();
            refreshMusicUI();
          },
          onError: () => { toast('That video can’t play here – skipping'); setTimeout(nextTrack, 800); },
        },
      });
    } else if (M.ready) { M.player.loadVideoById(t.id); }
    refreshMusicUI();
    placePlayer();
  });
}
const NP = 'org.schabi.newpipe';
const hasNewPipe = () => { try { return !!(N.hasApp && N.hasApp(NP)); } catch (e) { return false; } };
const npOn = () => false;
function openNewPipe(t) {
  if (M.player && M.ready && M.playing) M.player.pauseVideo();
  const ok = t ? N.openIn(NP, 'https://www.youtube.com/watch?v=' + t.id) : N.launch(NP);
  if (!ok) toast('NewPipe isn\u2019t installed');
  else if (t) toast('Opening in NewPipe – tap the headphones for background play', 4000);
}
function nativeMedia() {
  const t = curTrack();
  try { if (N.mediaState) N.mediaState(!!M.playing, t ? t.title : '', t ? artistOf(t) : ''); } catch (e) {}
}
window.hubMedia = (cmd) => {
  if (cmd === 'toggle') togglePlay(); else if (cmd === 'next') nextTrack(); else if (cmd === 'prev') prevTrack();
  else if (cmd === 'pause' && M.player && M.ready) M.player.pauseVideo();
};
function nextTrack() { if (M.idx < M.queue.length - 1) playTrack(M.idx + 1); else { M.playing = false; refreshMusicUI(); nativeMedia(); } }
function prevTrack() { if (M.player && M.ready && M.player.getCurrentTime() > 5) M.player.seekTo(0, true); else if (M.idx > 0) playTrack(M.idx - 1); }
function togglePlay() {
  if (!curTrack()) { go('music'); return; }
  if (!M.player) { playTrack(M.idx); return; }
  if (!M.ready) return;
  if (M.playing) M.player.pauseVideo(); else M.player.playVideo();
}
function queueAdd(t, playNow) {
  if (playNow) { M.queue.splice(M.idx + (M.queue.length ? 1 : 0), 0, t); S.set('queue', M.queue); playTrack(M.queue.length === 1 ? 0 : M.idx + 1); }
  else { M.queue.push(t); S.set('queue', M.queue); toast('Added to Up next'); if (!M.player && M.queue.length === 1) playTrack(0); }
  if (state.page === 'music') render();
}
async function ytSearch(q) {
  const key = C('ytKey', '');
  if (!key) { toast('Add your YouTube key in Settings to search'); return; }
  M.loading = true; M.q = q; render();
  try {
    const j = await getJSON('https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoEmbeddable=true&maxResults=20&q=' + encodeURIComponent(q) + '&key=' + encodeURIComponent(key));
    M.results = (j.items || []).map((it) => ({ id: it.id.videoId, title: decodeHtml(it.snippet.title), channel: decodeHtml(it.snippet.channelTitle), thumb: (it.snippet.thumbnails.medium || it.snippet.thumbnails.default).url }));
  } catch (e) { toast('Search failed: ' + e.message); }
  M.loading = false;
  if (state.page === 'music') render();
}
function ytIdFrom(s) {
  const m = String(s).match(/(?:v=|youtu\.be\/|embed\/|shorts\/|live\/)([A-Za-z0-9_-]{11})/) || String(s).match(/^([A-Za-z0-9_-]{11})$/);
  return m ? m[1] : null;
}
const thumbOf = (t) => t.thumb || `https://i.ytimg.com/vi/${t.id}/mqdefault.jpg`;
function placePlayer() {
  placePlayerNow();
  clearTimeout(placePlayer._t); placePlayer._t = setTimeout(placePlayerNow, 350);
}
function placePlayerNow() {
  const dock = $('#ytDock');
  const free = !$('#overlay').classList.contains('show');
  let box = null, interactive = false;
  if (free && curTrack() && M.player) {
    if (state.page === 'music') { box = $('#playerBox'); interactive = true; }
    else if (state.page === 'home') box = $('#homeVideo');
  }
  if (box) {
    const r = box.getBoundingClientRect();
    const px = (v) => Math.round(v) + 'px';
    Object.assign(dock.style, { left: px(r.left), top: px(r.top), width: px(r.width), height: px(r.height), borderRadius: interactive ? '22px' : '18px' });
    dock.classList.toggle('show', interactive);
  } else {
    // Off screen but still playing, so music carries on from any page.
    Object.assign(dock.style, { left: '-4000px', top: '0px', width: '640px', height: '360px' });
    dock.classList.remove('show');
  }
}
function refreshMusicUI() {
  const t = curTrack();
  $$('[data-music="play"]').forEach((b) => { b.innerHTML = ic(M.playing ? 'pause' : 'play', 18); b.setAttribute('aria-label', M.playing ? 'Pause' : 'Play'); });
  $$('[data-music="title"]').forEach((e) => { e.textContent = t ? t.title : 'Nothing playing'; });
  $$('[data-music="artist"]').forEach((e) => { e.textContent = t ? artistOf(t) : 'Search for a song or paste a link'; });
  $$('[data-music="thumb"]').forEach((e) => { e.src = t ? `https://i.ytimg.com/vi/${t.id}/hqdefault.jpg` : 'img/music_stage.jpg'; });
  if (state.page === 'music') {
    $$('.qitem').forEach((e) => e.classList.toggle('on', +e.dataset.i === M.idx));
  }
}
setInterval(() => {
  if (!M.player || !M.ready || !M.player.getDuration) return;
  const d = M.player.getDuration() || 0, c = M.player.getCurrentTime() || 0;
  const pct = d ? (c / d * 100) : 0;
  $$('[data-music="bar"]').forEach((b) => { b.style.width = pct.toFixed(1) + '%'; });
  const fmt = (x) => Math.floor(x / 60) + ':' + pad2(Math.floor(x % 60));
  $$('[data-music="time"]').forEach((e) => { e.textContent = `${fmt(c)} / ${fmt(d)}`; });
}, 1000);

// ---------------------------------------------------------------- lights (Shelly)
const L = { status: {}, busy: {}, last: 0 };
const lights = () => S.get('lights', []);
function shellyUrl(d, what) {
  const base = 'http://' + d.ip;
  if (d.gen >= 2) return base + (what === 'status' ? '/rpc/Switch.GetStatus?id=0' : what === 'on' ? '/rpc/Switch.Set?id=0&on=true' : '/rpc/Switch.Set?id=0&on=false');
  return base + (what === 'status' ? '/relay/0' : '/relay/0?turn=' + what);
}
async function lightStatus(d) {
  try {
    const j = await getJSON(shellyUrl(d, 'status'));
    L.status[d.id] = d.gen >= 2 ? !!j.output : !!j.ison;
  } catch (e) { L.status[d.id] = null; }
}
async function refreshLights(force) {
  const list = lights(); if (!list.length) return;
  if (!force && Date.now() - L.last < 8000) return;
  L.last = Date.now();
  await Promise.all(list.map(lightStatus));
  if (state.page === 'home' || state.page === 'lights') render();
}
async function setLight(id, on) {
  const d = lights().find((x) => x.id === id); if (!d) return;
  L.busy[id] = true; L.status[id] = on; render();
  try {
    const r = await http('GET', shellyUrl(d, on ? 'on' : 'off'));
    if (r.status !== 200) throw new Error(r.error || 'HTTP ' + r.status);
  } catch (e) { toast(`${d.name} isn't answering – is it on the Wi-Fi?`); L.status[id] = null; }
  L.busy[id] = false; render();
}
function lightRow(d, compact) {
  const st = L.status[d.id];
  const on = st === true;
  const sub = st == null ? 'Offline' : on ? 'On' : 'Off';
  return `<div class="light-row" style="${compact ? '' : 'min-height:72px'}">
    <span class="bulb ${on ? 'on' : ''}">${ic('bulb', 18)}</span>
    <span class="grow stack"><span class="ellipsis" style="font-size:15px;font-weight:500">${esc(d.name)}</span><span class="tiny muted ellipsis">${esc(compact ? sub : (d.room || 'Smart plug') + ' · ' + sub)}</span></span>
    <button class="switch ${on ? 'on' : ''} ${L.busy[d.id] ? 'busy' : ''}" role="switch" aria-checked="${on}" aria-label="${esc(d.name)}" data-act="light" data-id="${d.id}" data-on="${on ? 0 : 1}"><i></i></button>
  </div>`;
}

// ---------------------------------------------------------------- hustle
const sales = () => S.get('sales', []);
const target = () => +C('target', 500);
const monthTotal = (mk) => sales().filter((s) => s.date.slice(0, 7) === mk).reduce((a, s) => a + (+s.amount || 0), 0);
function ring(pct, size, stroke, label, sub) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, pct));
  return `<div class="ring-wrap" style="width:${size}px;height:${size}px">
    <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="${Math.round(p * 100)} percent of target">
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="rgba(255,255,255,.14)" stroke-width="${stroke}"/>
      ${p > 0 ? '' : '<!--'}<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="#F2C14E" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${(c * p).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/>${p > 0 ? '' : '-->'}
    </svg>${label ? `<div class="mid">${label}${sub || ''}</div>` : ''}</div>`;
}
const H = { month: monthKey() };

// ---------------------------------------------------------------- games
const games = () => S.get('games', DEFAULT_GAMES);
function gameArt(g) { return g.type === 'app' ? `/icon/${g.pkg}` : (g.img || 'img/game_prism.jpg'); }
function playGame(id) {
  const g = games().find((x) => x.id === id); if (!g) return;
  if (g.type === 'app') { if (!N.launch(g.pkg)) toast(`${g.name} isn't installed any more`); return; }
  if (!g.url) { editGame(id, true); return; }
  N.openGame(g.url, g.orient || 'sensor');
}
function controllerText() {
  let list = [];
  try { list = JSON.parse(N.controllers()); } catch (e) {}
  return list.length ? `Controller: ${list[0]}` : 'Controller: not connected';
}

// ---------------------------------------------------------------- apps
let appList = null;
function getApps(force) { if (!appList || force) { try { appList = JSON.parse(N.apps()); } catch (e) { appList = []; } } return appList; }
const A = { q: '' };

// ---------------------------------------------------------------- kitchen state
const K = { tab: 'ideas', cat: '', q: '', results: null, loading: false, have: '', ai: null, aiBusy: false, aiErr: '', photo: null };

// ================================================================= VIEWS
const VIEWS = {};
const AFTER = {};
let homeMeals = S.get('daily', {}).meals || [];

VIEWS.home = () => {
  const hero = homeMeals[0];
  const more = homeMeals.slice(1, 3);
  const g = games(); const g1 = g[0], g2 = g[1];
  const lts = lights().slice(0, 3);
  const t = curTrack();
  const mk = monthKey(); const tot = monthTotal(mk); const s = lastStats || readStats();
  const mm = sales().filter((x) => x.date.slice(0, 7) === mk);
  const byPlat = {}; mm.forEach((x) => { byPlat[x.platform] = (byPlat[x.platform] || 0) + (+x.amount || 0); });
  const plats = Object.keys(byPlat).length ? Object.keys(byPlat) : ['Etsy', 'Gumroad'];
  return `<div class="home">
  <section class="photo-card">
    <img class="fill" src="${esc(hero ? hero.img : 'img/food_pasta.jpg')}" alt="${esc(hero ? hero.name : 'Dinner idea')}" onerror="this.src='img/food_pasta.jpg'">
    <div class="scrim"></div>
    <div class="over row" style="top:18px;justify-content:space-between">
      <span class="pill">Tonight's idea</span>
      <button class="btn" data-act="fridge">${ic('camera', 18)} Snap the fridge</button>
    </div>
    <div class="over row" style="bottom:18px;justify-content:space-between;align-items:flex-end">
      <button class="stack" style="gap:4px;text-align:left;min-width:0" ${hero ? `data-act="recipe" data-id="${hero.id}"` : 'data-act="go" data-page="kitchen"'}>
        <span style="font-size:24px;font-weight:500;line-height:1.15">${esc(hero ? hero.name : 'Find something to cook')}</span>
        <span class="small" style="color:rgba(255,255,255,.8)">${esc(hero ? [hero.area, hero.cat].filter(Boolean).join(' · ') : 'Recipe ideas load when the tablet is online')}</span>
      </button>
      <div class="row" style="gap:8px">${more.map((m) => `<button data-act="recipe" data-id="${m.id}" aria-label="${esc(m.name)}"><img class="thumb" src="${esc(m.img)}" alt="" style="width:58px;height:58px;border:2px solid rgba(255,255,255,.4)"></button>`).join('')}</div>
    </div>
  </section>

  <section class="card" style="gap:10px">
    <div class="card-h"><h2>Lights</h2><button class="iconbtn" style="width:34px;height:34px" data-act="go" data-page="lights" aria-label="Manage lights">${ic('plus', 16)}</button></div>
    ${lts.length ? lts.map((d) => lightRow(d, true)).join('') : `<div class="empty">No smart plugs yet. When you get Shelly plugs, add them on the Lights page and they'll appear here.</div>`}
  </section>

  <section class="card" style="gap:10px">
    <div class="card-h"><h2>Games</h2><button class="small muted" data-act="go" data-page="games">View all</button></div>
    ${g1 ? `<div class="photo-card" style="flex:1 1 0;min-height:84px;border-radius:18px">
      <img class="fill" src="${esc(gameArt(g1))}" alt="" style="${g1.type === 'app' ? 'object-fit:contain;padding:24px' : ''}">
      <div class="scrim"></div>
      <div class="over row" style="left:12px;right:10px;bottom:10px;justify-content:space-between;align-items:flex-end">
        <span class="stack"><span style="font-size:16px;font-weight:500">${esc(g1.name)}</span><span class="tiny" style="color:rgba(255,255,255,.8)">${esc(g1.sub || '')}</span></span>
        <button class="btn sm" data-act="play" data-id="${g1.id}">Play</button>
      </div></div>` : ''}
    ${g2 ? `<div class="row" style="gap:10px"><img class="thumb" src="${esc(gameArt(g2))}" alt="" style="width:52px;height:52px">
      <span class="grow stack"><span class="ellipsis" style="font-size:15px;font-weight:500">${esc(g2.name)}</span><span class="tiny muted ellipsis">${esc(g2.sub || '')}</span></span>
      <button class="btn ghost sm" data-act="play" data-id="${g2.id}">Play</button></div>` : ''}
    <span class="tiny muted" data-ctrl>${esc(controllerText())}</span>
  </section>

  <section class="card">
    <button class="photo-card" id="homeVideo" style="flex:1 1 0;min-height:100px;border-radius:18px;text-align:left" data-act="go" data-page="music" aria-label="Open music">
      <img class="fill" data-music="thumb" src="${t ? `https://i.ytimg.com/vi/${t.id}/hqdefault.jpg` : 'img/music_stage.jpg'}" alt="">
      <span class="pill" style="position:absolute;left:12px;top:12px"><span style="width:7px;height:7px;border-radius:9px;background:#FF5A4E"></span>Music video</span>
      <span class="iconbtn" style="position:absolute;right:10px;bottom:10px;width:36px;height:36px;background:rgba(20,18,17,.55)">${ic('full', 16)}</span>
    </button>
    <div class="row">
      <span class="grow stack"><span class="ellipsis" style="font-size:16px;font-weight:500" data-music="title">${esc(t ? t.title : 'Nothing playing')}</span><span class="small muted ellipsis" data-music="artist">${esc(t ? t.channel : 'Search for a song or paste a link')}</span></span>
      <button class="iconbtn bare" data-act="mprev" aria-label="Previous">${ic('prev', 18)}</button>
      <button class="iconbtn white" style="width:48px;height:48px" data-act="mplay" data-music="play" aria-label="Play">${ic(M.playing ? 'pause' : 'play', 18)}</button>
      <button class="iconbtn bare" data-act="mnext" aria-label="Next">${ic('nextT', 18)}</button>
    </div>
    <div class="bar" style="height:4px"><i data-music="bar" style="width:0%"></i></div>
  </section>

  <section class="card" style="gap:10px">
    <div class="card-h"><h2>Side hustle</h2><span class="small muted">${MONTHS[new Date().getMonth()]}</span></div>
    <div class="row" style="gap:14px">${ring(tot / target(), 100, 9)}
      <span class="stack" style="gap:2px"><span style="font-size:28px;font-weight:500">${money(tot)}</span><span class="small muted">of ${money(target())} this month</span></span></div>
    ${plats.slice(0, 2).map((p) => `<div class="row small" style="justify-content:space-between"><span class="muted">${esc(p)}</span><span>${money(byPlat[p] || 0)}</span></div>`).join('')}
    <div class="flexfill"></div>
    <button class="btn ghost wide" style="height:40px;border-radius:14px" data-act="addSale">${ic('plus', 16)} Add sale</button>
  </section>

  <section class="card">
    <div class="card-h"><h2>Device</h2><span class="small muted">MediaPad M5</span></div>
    ${statsHTML(s)}
    <div class="flexfill"></div>
    <button class="btn wide" style="height:48px;border-radius:16px" data-act="boost">${ic('bolt', 17)} Boost now</button>
  </section>
</div>`;
};
AFTER.home = () => {
  if (!homeMeals.length || (S.get('daily', {}).date !== todayKey())) {
    dailyMeals().then((m) => { if (m.length) { homeMeals = m; m.forEach(rememberRecipe); if (state.page === 'home') render(); } });
  } else homeMeals.forEach(rememberRecipe);
  refreshLights();
};

// ---------------- Kitchen
VIEWS.kitchen = () => {
  const tabs = [['ideas', 'Recipe ideas'], ['have', "What's in?"], ['saved', 'Saved']];
  let body = '';
  if (K.tab === 'ideas') {
    const list = K.results || homeMeals;
    body = `<div class="row" style="gap:12px;flex-wrap:wrap">
        <form class="search grow" data-form="mealSearch" style="min-width:280px">${ic('search', 18)}<input name="q" value="${esc(K.q)}" placeholder="Search recipes, e.g. lasagne, curry, pancakes" aria-label="Search recipes"></form>
      </div>
      <div class="chips">${CATS.map((c) => `<button class="${K.cat === c ? 'on' : ''}" data-act="mealCat" data-cat="${c}">${c}</button>`).join('')}</div>
      ${K.loading ? '<div class="row muted"><span class="spin"></span> Finding recipes…</div>' : ''}
      ${list && list.length ? `<div class="grid tiles" style="grid-template-columns:repeat(4,minmax(0,1fr))">${list.map(mealCard).join('')}</div>`
        : K.loading ? '' : `<div class="empty">No recipes found. Try another word or category.</div>`}`;
  } else if (K.tab === 'have') {
    const hasKey = !!C('claudeKey', '');
    body = `<div class="grid" style="grid-template-columns:minmax(0,1fr) minmax(0,1.3fr);align-items:start">
      <div class="card">
        <h2>Show me what you've got</h2>
        <p class="small muted" style="line-height:1.45">Take a photo of the open fridge or cupboard, or type what you have. You'll get recipes that use it.</p>
        ${K.photo ? `<img src="data:image/jpeg;base64,${K.photo}" alt="Your photo" style="width:100%;max-height:220px;object-fit:cover;border-radius:18px">` : ''}
        <div class="row" style="gap:10px;flex-wrap:wrap">
          <button class="btn" data-act="snap" data-camera="1">${ic('camera', 18)} Take photo</button>
          <button class="btn ghost" data-act="snap" data-camera="0">${ic('image', 18)} Choose photo</button>
        </div>
        <form class="stack" style="gap:10px" data-form="haveText">
          <textarea class="field" name="have" rows="3" placeholder="Or type it: chicken, peppers, rice, half an onion…" aria-label="Ingredients you have">${esc(K.have)}</textarea>
          <button class="btn ghost" type="submit">${ic('sparkle', 18)} Get recipes</button>
        </form>
        ${hasKey ? '' : `<div class="empty">Photo recipes use Claude and need an Anthropic API key (a penny or two per photo). Add it in <button class="small" style="text-decoration:underline" data-act="go" data-page="settings">Settings</button>. Without a key, typed ingredients still work using the free recipe library.</div>`}
      </div>
      <div class="stack" style="gap:12px">
        ${K.aiBusy ? `<div class="card"><div class="row"><span class="spin"></span><span>Looking at your food and thinking up recipes…</span></div></div>` : ''}
        ${K.aiErr ? `<div class="card" style="border-color:rgba(255,138,122,.4)"><span style="color:var(--bad)">${esc(K.aiErr)}</span></div>` : ''}
        ${K.ai ? `${K.ai.ingredients && K.ai.ingredients.length ? `<div class="card" style="gap:8px"><span class="small muted">I can see</span><div class="chips">${K.ai.ingredients.map((x) => `<button tabindex="-1">${esc(x)}</button>`).join('')}</div></div>` : ''}
          ${K.ai.recipes.map((r) => r.src === 'ai' ? `<button class="ai-card" data-act="recipe" data-id="${r.id}">
              <span class="row" style="justify-content:space-between"><span style="font-size:18px;font-weight:500">${esc(r.name)}</span><span class="small muted">${esc([r.time, r.serves ? 'Serves ' + r.serves : ''].filter(Boolean).join(' · '))}</span></span>
              <span class="small muted">${esc(r.why || '')}</span></button>` : mealRow(r)).join('')}`
          : (K.aiBusy ? '' : `<div class="empty">Your recipe ideas will appear here.</div>`)}
      </div></div>`;
  } else {
    const saved = S.get('saved', []);
    body = saved.length ? `<div class="grid tiles" style="grid-template-columns:repeat(4,minmax(0,1fr))">${saved.map((r) => r.img ? mealCard(r) : `<button class="ai-card" data-act="recipe" data-id="${r.id}"><span style="font-size:17px;font-weight:500">${esc(r.name)}</span><span class="small muted">${esc(r.time || '')}</span></button>`).join('')}</div>`
      : `<div class="empty">Tap the heart on any recipe to save it here.</div>`;
  }
  return `<div class="page">
    <div class="page-h"><h2>Kitchen</h2><div class="tabs">${tabs.map(([k, l]) => `<button class="${K.tab === k ? 'on' : ''}" data-act="ktab" data-tab="${k}">${l}</button>`).join('')}</div></div>
    ${body}</div>`;
};
AFTER.kitchen = () => {
  if (K.tab === 'ideas' && !K.results && !K.loading && !K.q && !K.autoLoaded) {
    K.autoLoaded = true;
    const day = Math.floor(Date.now() / 86400000);
    ACT.mealCat({ cat: CATS[day % CATS.length] });
  }
};
function isSaved(id) { return S.get('saved', []).some((x) => x.id === id); }
function mealCard(m) {
  rememberRecipe(m);
  return `<div class="meal"><button data-act="recipe" data-id="${m.id}" style="position:absolute;inset:0;width:100%;text-align:left" aria-label="${esc(m.name)}">
      <img class="fill" src="${esc(m.img)}" alt="" loading="lazy"><div class="scrim"></div><span class="t">${esc(m.name)}</span></button>
    <button class="fav ${isSaved(m.id) ? 'on' : ''}" data-act="save" data-id="${m.id}" aria-label="Save recipe">${ic('heart', 18)}</button></div>`;
}
function mealRow(m) {
  rememberRecipe(m);
  return `<button class="ai-card row" data-act="recipe" data-id="${m.id}" style="flex-direction:row;align-items:center"><img class="thumb" src="${esc(m.img)}" alt="" style="width:64px;height:64px"><span style="font-size:16px;font-weight:500">${esc(m.name)}</span></button>`;
}

// ---------------- Games
VIEWS.games = () => `<div class="page">
  <div class="page-h"><h2>Games</h2><span class="chip">${ic('pad', 18)} <span data-ctrl>${esc(controllerText())}</span></span></div>
  <div class="grid tiles" style="grid-template-columns:repeat(3,minmax(0,1fr))">
    ${games().map((g) => `<div class="game ${g.type === 'app' ? 'app-icon-tile' : ''}">
      <button data-act="play" data-id="${g.id}" data-long="editGame" style="position:absolute;inset:0;width:100%" aria-label="Play ${esc(g.name)}">
        ${g.type === 'app' ? `<img class="ic" src="/icon/${esc(g.pkg)}" alt="">` : `<img class="fill" src="${esc(gameArt(g))}" alt="">`}<div class="scrim"></div></button>
      <div class="info" style="pointer-events:none"><span class="stack"><span style="font-size:18px;font-weight:500">${esc(g.name)}</span><span class="small" style="color:rgba(255,255,255,.8)">${esc(g.type === 'web' && !g.url ? 'Tap to add its link' : (g.sub || ''))}</span></span></div>
      <button class="iconbtn" style="position:absolute;right:10px;top:10px;width:36px;height:36px;background:rgba(20,18,17,.55)" data-act="editGame" data-id="${g.id}" aria-label="Edit ${esc(g.name)}">${ic('edit', 16)}</button>
    </div>`).join('')}
    <button class="game add" data-act="addGame">${ic('plus', 26)}<span>Add a game</span><span class="tiny">An installed app or a web game link</span></button>
  </div>
  <p class="small muted" style="line-height:1.5">With a Bluetooth controller: use the D-pad to move around the Hub, A to select and B to go back. Pair it in Android's Bluetooth settings. <button class="small" style="text-decoration:underline" data-act="settingsOpen" data-which="bluetooth">Open Bluetooth</button></p>
</div>`;
AFTER.games = () => {};

// ---------------- Music
VIEWS.music = () => {
  const t = curTrack();
  const hasKey = !!C('ytKey', '');
  const row = (r, i, src) => `<div class="row" style="gap:2px">
      <button class="list-item grow ${src === 'queue' ? 'qitem' : ''} ${src === 'queue' && i === M.idx ? 'on' : ''}" data-act="trackPlay" data-src="${src}" data-i="${i}" data-long="trackMenu">
        <img class="thumb" src="${esc(thumbOf(r))}" alt="" style="width:84px;height:47px;border-radius:10px">
        <span class="grow stack" style="min-width:0"><span class="ellipsis" style="font-size:14px;font-weight:500">${esc(r.title)}</span><span class="tiny muted ellipsis">${esc(artistOf(r))}</span></span></button>
      <button class="iconbtn bare" style="width:40px;${isLiked(r) ? 'color:var(--accent)' : ''}" data-act="likeTrack" data-src="${src}" data-i="${i}" aria-label="${isLiked(r) ? 'Unlike' : 'Like'}" aria-pressed="${isLiked(r)}">${ic(isLiked(r) ? 'heartFill' : 'heart', 18)}</button>
      ${src === 'results' ? `<button class="iconbtn bare" style="width:40px" data-act="ytQueue" data-i="${i}" aria-label="Add to Up next">${ic('plus', 18)}</button>` : ''}
      ${src === 'queue' ? `<button class="iconbtn bare" style="width:40px" data-act="qDel" data-i="${i}" aria-label="Remove">${ic('x', 16)}</button>` : ''}
    </div>`;
  let side = '';
  if (M.tab === 'search') {
    side = `<form class="search" data-form="ytSearch">${ic('search', 18)}<input name="q" value="${esc(M.q)}" placeholder="${hasKey ? 'Search songs and videos' : 'Paste a YouTube link'}" aria-label="Search music"></form>
      ${!hasKey ? `<div class="empty">Paste any YouTube link above to play it. To search, add your YouTube key in <button class="small" style="text-decoration:underline" data-act="go" data-page="settings">Settings</button> (the same key Rotation uses).</div>` : ''}
      ${M.loading ? '<div class="row muted"><span class="spin"></span> Searching…</div>' : ''}
      ${M.results.length ? '<span class="tiny muted">Long-press a song to add it to a playlist</span>' : ''}
      <div class="stack" style="gap:2px">${M.results.map((r, i) => row(r, i, 'results')).join('')}</div>`;
  } else if (M.tab === 'queue') {
    side = M.queue.length ? `<div class="row" style="justify-content:flex-end"><button class="small muted" data-act="qClear">Clear</button></div><div class="stack" style="gap:2px">${M.queue.map((r, i) => row(r, i, 'queue')).join('')}</div>`
      : `<div class="empty">Nothing queued. Search for something and tap + to add it.</div>`;
  } else {
    const views = [['liked', 'Liked'], ['playlists', 'Playlists'], ['artists', 'Artists']];
    const chips = `<div class="chips">${views.map(([k, l]) => `<button class="${M.libView === k ? 'on' : ''}" data-act="libView" data-v="${k}">${l}</button>`).join('')}</div>`;
    let inner = '';
    if (M.libView === 'liked') {
      inner = M.lib.length ? `<button class="btn ghost sm" data-act="playList" data-src="lib">${ic('play', 14)} Play all ${M.lib.length}</button>
        <div class="stack" style="gap:2px">${M.lib.map((r, i) => row(r, i, 'lib')).join('')}</div>`
        : `<div class="empty">Tap the heart on any song to keep it here.</div>`;
    } else if (M.libView === 'playlists') {
      const pls = playlists();
      const open = M.openPl && pls.find((p) => p.id === M.openPl);
      if (open) {
        inner = `<div class="row"><button class="iconbtn bare" data-act="plBack" aria-label="Back">${ic('back', 18)}</button><span class="grow ellipsis" style="font-size:17px;font-weight:500">${esc(open.name)}</span><button class="iconbtn bare" data-act="plDel" data-id="${open.id}" aria-label="Delete playlist">${ic('trash', 16)}</button></div>
          ${open.tracks.length ? `<button class="btn ghost sm" data-act="playList" data-src="pl:${open.id}">${ic('play', 14)} Play all ${open.tracks.length}</button>
          <div class="stack" style="gap:2px">${open.tracks.map((r, i) => `<div class="row" style="gap:2px">${row(r, i, 'pl:' + open.id).replace(/^<div class="row" style="gap:2px">/, '').replace(/<\/div>\s*$/, '')}<button class="iconbtn bare" style="width:40px" data-act="plRemove" data-id="${open.id}" data-i="${i}" aria-label="Remove from playlist">${ic('x', 16)}</button></div>`).join('')}</div>`
          : `<div class="empty">Empty for now. Long-press any song and choose this playlist.</div>`}`;
      } else {
        inner = `<form class="row" style="gap:8px" data-form="newPlaylist"><input class="field" name="name" placeholder="New playlist name" style="height:42px"><button class="btn sm" type="submit">Create</button></form>
          ${pls.length ? `<div class="stack" style="gap:2px">${pls.map((p) => `<button class="list-item" data-act="plOpen" data-id="${p.id}">
            ${p.tracks[0] ? `<img class="thumb" src="${esc(thumbOf(p.tracks[0]))}" alt="" style="width:56px;height:56px;border-radius:12px">` : `<span class="bulb" style="width:56px;height:56px;border-radius:12px">${ic('list', 20)}</span>`}
            <span class="grow stack"><span style="font-weight:500">${esc(p.name)}</span><span class="tiny muted">${p.tracks.length} song${p.tracks.length === 1 ? '' : 's'}</span></span></button>`).join('')}</div>`
          : `<div class="empty">No playlists yet. Make one above, or long-press any song.</div>`}`;
      }
    } else {
      const groups = artistGroups();
      if (M.openArtist && groups[M.openArtist]) {
        const list = groups[M.openArtist];
        inner = `<div class="row"><button class="iconbtn bare" data-act="artistBack" aria-label="Back">${ic('back', 18)}</button><span class="grow ellipsis" style="font-size:17px;font-weight:500">${esc(M.openArtist)}</span></div>
          <div class="row" style="gap:8px"><button class="btn ghost sm" data-act="playList" data-src="artist">${ic('play', 14)} Play all</button><button class="btn ghost sm" data-act="playList" data-src="artist" data-shuffle="1">Shuffle</button></div>
          <div class="stack" style="gap:2px">${list.map((r) => row(r, M.lib.indexOf(r), 'lib')).join('')}</div>`;
      } else {
        const names = Object.keys(groups).sort((a, b) => a.localeCompare(b));
        inner = names.length ? `<div class="grid tiles" style="grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">${names.map((n) => `<button class="ai-card" style="padding:10px;gap:6px" data-act="artistOpen" data-name="${esc(n)}">
            <img src="${esc(thumbOf(groups[n][0]))}" alt="" style="width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:12px">
            <span class="ellipsis" style="font-weight:500">${esc(n)}</span><span class="tiny muted">${groups[n].length} song${groups[n].length === 1 ? '' : 's'}</span></button>`).join('')}</div>`
          : `<div class="empty">Songs you like are sorted into artists here automatically.</div>`;
      }
    }
    side = chips + inner;
  }
  const liked = t && isLiked(t);
  return `<div class="split" style="height:100%;grid-template-columns:minmax(0,1fr) 390px">
    <div class="stack" style="gap:14px;min-width:0">
      <div class="player-box" id="playerBox">${t ? '' : `<div class="idle">${ic('music', 40)}<span>Pick something to play</span></div>`}</div>
      <div class="row">
        <span class="grow stack" style="min-width:0"><span class="ellipsis" style="font-size:20px;font-weight:500" data-music="title">${esc(t ? t.title : 'Nothing playing')}</span><span class="muted ellipsis" data-music="artist">${esc(t ? artistOf(t) : 'Search for a song or paste a link')}</span></span>
        <button class="iconbtn bare" data-act="like" aria-label="${liked ? 'Unlike' : 'Like'}" aria-pressed="${!!liked}" style="${liked ? 'color:var(--accent)' : ''}">${ic(liked ? 'heartFill' : 'heart', 20)}</button>
        <button class="iconbtn bare" data-act="trackMenuCur" aria-label="Add to playlist">${ic('list', 20)}</button>
        <button class="iconbtn bare" data-act="mprev" aria-label="Previous">${ic('prev', 20)}</button>
        <button class="iconbtn white" style="width:54px;height:54px" data-act="mplay" data-music="play" aria-label="Play">${ic(M.playing ? 'pause' : 'play', 20)}</button>
        <button class="iconbtn bare" data-act="mnext" aria-label="Next">${ic('nextT', 20)}</button>
      </div>
      <div class="row small muted"><div class="progress grow" data-act="seek"><i data-music="bar" style="width:0%"></i></div><span data-music="time" style="font-variant-numeric:tabular-nums">0:00 / 0:00</span></div>
      ${hasNewPipe() ? `<div class="row small muted" style="gap:10px"><span class="grow">Music keeps playing when you leave this page or switch the screen off.</span><button class="btn ghost sm" data-act="npOpen">Open in NewPipe (no ads)</button></div>` : `<span class="small muted">Music keeps playing when you leave this page or switch the screen off.</span>`}
    </div>
    <div class="card" style="overflow:hidden">
      <div class="tabs" style="justify-content:space-between">${[['search', 'Search'], ['queue', 'Up next'], ['lib', 'Library']].map(([k, l]) => `<button class="${M.tab === k ? 'on' : ''}" data-act="mtab" data-tab="${k}" style="flex:1">${l}</button>`).join('')}</div>
      <div class="stack" style="gap:10px;overflow-y:auto;min-height:0;flex:1">${side}</div>
    </div></div>`;
};
AFTER.music = () => { refreshMusicUI(); };

// ---------------- Lights
VIEWS.lights = () => {
  const list = lights();
  return `<div class="page">
  <div class="page-h"><h2>Lights</h2><div class="row" style="gap:10px">
    ${list.length ? `<button class="btn ghost" data-act="lightsAll" data-on="0">${ic('power', 18)} All off</button><button class="btn ghost" data-act="lightsAll" data-on="1">${ic('bulb', 18)} All on</button><button class="iconbtn" data-act="lightsRefresh" aria-label="Refresh">${ic('refresh', 18)}</button>` : ''}
    <button class="btn" data-act="addLight">${ic('plus', 18)} Add plug</button></div></div>
  ${list.length ? `<div class="grid" style="grid-template-columns:repeat(2,minmax(0,1fr))">${list.map((d) => `<div class="row" style="gap:8px"><div class="grow">${lightRow(d)}</div><button class="iconbtn" data-act="editLight" data-id="${d.id}" aria-label="Edit ${esc(d.name)}">${ic('edit', 16)}</button></div>`).join('')}</div>`
    : `<div class="card" style="max-width:720px;gap:10px"><h2>Getting set up</h2>
      <p class="muted" style="line-height:1.55">The Hub controls <b>Shelly</b> smart plugs directly over your Wi-Fi. They also work with Alexa and Google Home, so you can use voice too.</p>
      <ol class="muted" style="line-height:1.7;margin:0;padding-left:20px"><li>Set the plug up with the Shelly app and join it to your Wi-Fi.</li><li>In the Shelly app, find the plug's IP address (for example 192.168.1.40).</li><li>Tap <b>Add plug</b> here and type that address.</li></ol>
      <p class="small muted">Tip: in your router settings, reserve the plug's address so it doesn't change.</p></div>`}
</div>`;
};
AFTER.lights = () => refreshLights();

// ---------------- Hustle
VIEWS.hustle = () => {
  const mk = H.month; const [y, m] = mk.split('-').map(Number);
  const list = sales().filter((s) => s.date.slice(0, 7) === mk).sort((a, b) => b.date.localeCompare(a.date));
  const tot = list.reduce((a, s) => a + (+s.amount || 0), 0);
  const byPlat = {}; list.forEach((s) => { byPlat[s.platform] = (byPlat[s.platform] || 0) + (+s.amount || 0); });
  const months = []; for (let i = 5; i >= 0; i--) { const d = new Date(y, m - 1 - i, 1); months.push(monthKey(d)); }
  const totals = months.map(monthTotal); const max = Math.max(target(), ...totals);
  const left = Math.max(0, target() - tot);
  const dim = new Date(y, m, 0).getDate(); const isCur = mk === monthKey();
  const daysLeft = isCur ? dim - new Date().getDate() + 1 : 0;
  return `<div class="page">
  <div class="page-h"><h2>Side hustle</h2>
    <div class="row" style="gap:8px"><button class="iconbtn" data-act="hMonth" data-d="-1" aria-label="Previous month">${ic('back', 18)}</button>
    <span class="chip" style="min-width:170px;justify-content:center">${MONTHS[m - 1]} ${y}</span>
    <button class="iconbtn" data-act="hMonth" data-d="1" aria-label="Next month">${ic('next', 18)}</button>
    <button class="btn" data-act="addSale">${ic('plus', 18)} Add sale</button></div></div>
  <div class="grid" style="grid-template-columns:minmax(0,1fr) minmax(0,1.25fr);align-items:start">
    <div class="stack" style="gap:16px">
      <div class="card" style="flex-direction:row;align-items:center;gap:22px">
        ${ring(tot / target(), 170, 14, `<span style="font-size:30px;font-weight:500">${money(tot)}</span>`, `<span class="small muted">of ${money(target())}</span>`)}
        <div class="stack" style="gap:10px;min-width:0">
          <span style="font-size:17px">${tot >= target() ? 'Target hit – nice work!' : `${money(left)} to go`}</span>
          ${isCur && tot < target() && daysLeft > 0 ? `<span class="small muted">About ${money(left / daysLeft)} a day for the rest of the month</span>` : ''}
          ${Object.keys(byPlat).map((p) => `<div class="row small" style="justify-content:space-between;gap:20px"><span class="muted">${esc(p)}</span><span>${money(byPlat[p])}</span></div>`).join('')}
          <button class="small muted" style="text-align:left;text-decoration:underline" data-act="setTarget">Change target</button>
        </div>
      </div>
      <div class="card"><div class="card-h"><h2>Last 6 months</h2></div>
        <div class="bars">${months.map((k, i) => `<div class="b ${k === mk ? 'cur' : ''}"><span class="tiny muted">${totals[i] ? money(totals[i]) : ''}</span><i style="height:${Math.max(3, totals[i] / max * 100)}%"></i><span class="tiny muted">${MONTHS[+k.slice(5) - 1].slice(0, 3)}</span></div>`).join('')}</div>
      </div>
    </div>
    <div class="card"><div class="card-h"><h2>Sales</h2><span class="small muted">${list.length} this month</span></div>
      ${list.length ? list.map((s) => `<div class="light-row"><span class="grow stack" style="min-width:0"><span class="ellipsis" style="font-weight:500">${esc(s.item || s.platform)}</span><span class="tiny muted">${esc(s.platform)} · ${new Date(s.date + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span></span>
        <span style="font-weight:500">${money(+s.amount)}</span><button class="iconbtn bare" data-act="delSale" data-id="${s.id}" aria-label="Delete sale">${ic('trash', 16)}</button></div>`).join('')
        : `<div class="empty">No sales logged for this month yet. Tap <b>Add sale</b> each time something sells.</div>`}
    </div>
  </div></div>`;
};

// ---------------- Device
VIEWS.device = () => {
  const s = readStats();
  const lb = S.get('lastBoost', null);
  const checks = healthChecks();
  const score = checks.length ? healthScore(checks) : null;
  const order = { bad: 0, warn: 1, info: 2, good: 3 };
  checks.sort((x, y) => order[x.lv] - order[y.lv]);
  const scoreTxt = score == null ? '' : score >= 85 ? 'Looking healthy' : score >= 60 ? 'A few things to sort' : 'Needs attention';
  return `<div class="page">
  <div class="page-h"><h2>Device</h2><span class="chip">${esc(s ? `${s.model} · Android ${s.android}` : 'MediaPad M5')}</span></div>
  <div class="grid" style="grid-template-columns:360px minmax(0,1fr);align-items:start">
    <div class="stack" style="gap:16px">
      <div class="card" style="gap:14px">${statsHTML(s)}
        ${s ? `<div class="row small" style="justify-content:space-between"><span class="muted">Battery temperature</span><span data-stat="temp">${s.tempC.toFixed(1)}°C</span></div>` : ''}
        <button class="btn wide" style="height:52px;border-radius:18px;font-size:16px" data-act="boost">${ic('bolt', 18)} Boost now</button>
        <span class="tiny muted">${lb ? `Last boost ${new Date(lb.at).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}${lb.freed ? ` · freed ${lb.freed} MB` : ''}. ` : ''}Boost closes background apps. It can\u2019t fix a full storage or apps that restart themselves.</span>
      </div>
      <div class="card" style="gap:10px"><h2>Virus scanners</h2>
        <p class="small muted" style="line-height:1.5">Hub can\u2019t scan files for viruses itself. Android doesn\u2019t let normal apps look inside other apps. These built-in scanners can:</p>
        <button class="btn ghost" data-act="scanner" data-which="playprotect">${ic('search', 16)} Google Play Protect scan</button>
        ${D.scan && D.scan.huaweiManager ? `<button class="btn ghost" data-act="scanner" data-which="huawei">${ic('search', 16)} Huawei Optimizer virus scan</button>` : ''}
      </div>
    </div>
    <div class="card" style="gap:12px">
      <div class="card-h"><h2>Health check</h2><button class="btn sm" data-act="health">${D.busy ? '<span class="spin"></span> Checking…' : (D.scan ? ic('refresh', 14) + ' Check again' : ic('search', 14) + ' Run check')}</button></div>
      ${score == null ? `<div class="empty">Checks storage, memory, heat, how long since a restart, and looks for apps with risky permissions (screen control, device admin, reading notifications, keyboards, apps from outside the app stores). Nothing is changed without you.</div>`
        : `<div class="row" style="gap:18px">${ring(score / 100, 92, 9, `<span style="font-size:24px;font-weight:500">${score}</span>`)}
            <span class="stack" style="gap:2px"><span style="font-size:20px;font-weight:500">${scoreTxt}</span><span class="small muted">Checked ${new Date(D.scan.at).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}</span></span></div>
          <div class="stack" style="gap:8px">${checks.map((c) => `<div class="health-row" style="align-items:flex-start">
            <span class="dot ${c.lv}" style="margin-top:5px"></span>
            <span class="grow stack" style="gap:4px;min-width:0"><span style="font-weight:500">${esc(c.t)}</span>${c.d ? `<span class="small muted" style="line-height:1.45">${esc(c.d)}</span>` : ''}
              ${c.apps && c.apps.length ? `<span class="row" style="gap:6px;flex-wrap:wrap;margin-top:4px">${c.apps.slice(0, 12).map((a) => `<button class="chip" style="height:36px;padding:0 12px 0 6px;font-size:13px" data-act="appInfo" data-pkg="${esc(a.pkg)}"><img src="/icon/${esc(a.pkg)}" alt="" style="width:24px;height:24px;border-radius:6px">${esc(a.label)}</button>`).join('')}</span>
                <span class="tiny muted">Tap an app to see its details or uninstall it.</span>` : ''}</span>
            ${c.a ? `<button class="btn ghost sm" data-act="healthFix" data-fix="${c.a[0]}">${esc(c.a[1])}</button>` : ''}</div>`).join('')}</div>`}
    </div>
  </div></div>`;
};

// ---------------- Apps
VIEWS.apps = () => {
  const q = A.q.toLowerCase();
  const list = getApps().filter((a) => !q || a.label.toLowerCase().includes(q));
  return `<div class="page">
  <div class="page-h"><h2>All apps</h2><form class="search" data-form="appSearch" style="width:340px">${ic('search', 18)}<input name="q" value="${esc(A.q)}" placeholder="Search apps" aria-label="Search apps" data-live="appSearch"></form></div>
  <div class="apps" id="appGrid">${list.map((a) => `<button class="app" data-act="launch" data-pkg="${esc(a.pkg)}" data-long="appMenu"><img src="/icon/${esc(a.pkg)}" alt="" loading="lazy"><span>${esc(a.label)}</span></button>`).join('')}</div>
  <p class="small muted">Long-press an app to add it to Games or see its details.</p></div>`;
};

// ---------------- Settings
VIEWS.settings = () => {
  const c = cfg();
  const bg = C('bg', 'sofa');
  const homeOk = (() => { try { return N.isDefaultHome(); } catch (e) { return false; } })();
  return `<div class="page">
  <div class="page-h"><h2>Settings</h2><span class="small muted">Hub ${esc(N.version())}</span></div>
  <div class="grid" style="grid-template-columns:repeat(2,minmax(0,1fr));align-items:start">
    <div class="stack" style="gap:16px">
      <div class="card"><h2>Look</h2>
        <span class="small muted">Background</span>
        <div class="row" style="gap:10px;flex-wrap:wrap">
          ${Object.entries(BGS).map(([k, v]) => `<button data-act="setBg" data-bg="${k}" aria-label="${v.label}" style="width:112px;height:70px;border-radius:14px;overflow:hidden;border:3px solid ${bg === k ? '#fff' : 'transparent'}"><img src="${v.src}" alt="" style="width:100%;height:100%;object-fit:cover"></button>`).join('')}
          <button data-act="ownBg" aria-label="Use your own photo" style="width:112px;height:70px;border-radius:14px;overflow:hidden;border:3px solid ${bg === 'own' ? '#fff' : 'var(--faint)'};display:flex;align-items:center;justify-content:center;flex-direction:column;gap:2px;background:var(--card)">${C('bgOwn', '') ? `<img src="${esc(C('bgOwn', ''))}" alt="" style="width:100%;height:100%;object-fit:cover">` : `${ic('plus', 18)}<span class="tiny">Your photo</span>`}</button>
        </div>
        <div class="row" style="justify-content:space-between"><span class="stack"><span>Lite glass</span><span class="tiny muted">Turns off the blur for smoother scrolling</span></span>
          <button class="switch ${C('glass', 'full') === 'lite' ? 'on' : ''}" role="switch" aria-checked="${C('glass', 'full') === 'lite'}" aria-label="Lite glass" data-act="toggleLite"><i></i></button></div>
      </div>
      <form class="card" data-form="profile"><h2>You</h2>
        <label class="lbl">Your name<input class="field" name="name" value="${esc(C('name', 'Jo'))}"></label>
        <label class="lbl">Weather town<input class="field" name="place" value="${esc(C('placeName', 'Dewsbury'))}"></label>
        <button class="btn ghost" type="submit">Save</button>
      </form>
      <div class="card"><h2>Home screen</h2>
        <p class="small muted">${homeOk ? 'The Hub is your home screen. The home button brings you back here.' : 'Make the Hub open when you press the home button.'}</p>
        <div class="row" style="gap:10px;flex-wrap:wrap"><button class="btn ghost" data-act="settingsOpen" data-which="home">${homeOk ? 'Change home app' : 'Set Hub as home app'}</button>
        <button class="btn ghost" data-act="settingsOpen" data-which="defaults">Default apps</button></div>
        ${homeOk ? '' : '<p class="tiny muted" style="line-height:1.5">On Huawei: Settings → Apps → Default apps → Launcher → Hub. Or press the home button and pick Hub, then Always.</p>'}
      </div>
    </div>
    <div class="stack" style="gap:16px">
      <form class="card" data-form="keys"><h2>Connections</h2>
        <label class="lbl">Anthropic API key (fridge photos)<input class="field" name="claudeKey" type="password" value="${esc(c.claudeKey || '')}" placeholder="sk-ant-…" autocomplete="off"></label>
        <label class="lbl">Claude model<input class="field" name="claudeModel" value="${esc(C('claudeModel', 'claude-haiku-5-5'))}"></label>
        <label class="lbl">YouTube Data API key (music search)<input class="field" name="ytKey" type="password" value="${esc(c.ytKey || '')}" placeholder="AIza…" autocomplete="off"></label>
        <span class="tiny muted">Keys are kept on this tablet only.</span>
        <button class="btn ghost" type="submit">Save keys</button>
      </form>
      <div class="card"><h2>Backup</h2>
        <p class="small muted">Copies your sales, games, lights, saved recipes, music library and settings as text you can keep somewhere safe.</p>
        <div class="row" style="gap:10px"><button class="btn ghost" data-act="backup">Back up</button><button class="btn ghost" data-act="restore">Restore</button></div>
      </div>
    </div>
  </div></div>`;
};

// ================================================================= modals
function openModal(html, wide) {
  const o = $('#overlay');
  o.innerHTML = `<div class="modal ${wide ? 'wide' : ''} fade-in" role="dialog" aria-modal="true">${html}</div>`;
  o.classList.add('show');
  placePlayer();
  const f = o.querySelector('input,select,textarea,button'); if (f) setTimeout(() => f.focus(), 50);
}
function closeModal() {
  const o = $('#overlay');
  if (o.dataset.cook) { N.keepAwake(false); delete o.dataset.cook; }
  o.classList.remove('show'); o.innerHTML = '';
  placePlayer();
}
const modalOpen = () => $('#overlay').classList.contains('show');

async function showRecipe(id) {
  openModal('<div class="row"><span class="spin"></span> Loading recipe…</div>', true);
  let r;
  try { r = await fullRecipe(id); } catch (e) { r = null; }
  if (!r) { openModal(`<p>That recipe couldn't load. Check the Wi-Fi and try again.</p><button class="btn" data-act="close">Close</button>`); return; }
  rememberRecipe(r);
  openModal(`<div class="row" style="justify-content:space-between;align-items:flex-start">
      <span class="stack" style="gap:4px"><span style="font-size:26px;font-weight:500">${esc(r.name)}</span>
      <span class="muted">${esc([r.time, r.serves ? 'Serves ' + r.serves : '', r.area, r.cat].filter(Boolean).join(' · '))}</span></span>
      <button class="iconbtn" data-act="close" aria-label="Close">${ic('x', 18)}</button></div>
    <div class="grid" style="grid-template-columns:${r.img ? '300px ' : ''}minmax(0,1fr);gap:20px;align-items:start">
      ${r.img ? `<div class="stack" style="gap:12px"><img src="${esc(r.img)}" alt="" style="width:300px;height:220px;object-fit:cover;border-radius:20px">
        <div class="stack" style="gap:6px"><span class="small muted">Ingredients</span><ul style="margin:0;padding-left:18px;line-height:1.6">${r.ingredients.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div></div>` : ''}
      <div class="stack" style="gap:12px">
        ${!r.img ? `<div class="stack" style="gap:6px"><span class="small muted">Ingredients</span><ul style="margin:0;padding-left:18px;line-height:1.6">${r.ingredients.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
        <span class="small muted">Method</span>
        <ol style="margin:0;padding-left:20px;line-height:1.6">${r.steps.map((x) => `<li style="margin-bottom:8px">${esc(x)}</li>`).join('')}</ol>
      </div></div>
    <div class="row" style="gap:10px;justify-content:flex-end">
      <button class="btn ghost" data-act="save" data-id="${r.id}">${ic('heart', 18)} ${isSaved(r.id) ? 'Saved' : 'Save'}</button>
      <button class="btn" data-act="cook" data-id="${r.id}">${ic('kitchen', 18)} Cook mode</button></div>`, true);
}
function cookMode(id, step = 0) {
  const r = recipeCache[id] || S.get('saved', []).find((x) => x.id === id); if (!r) return;
  const steps = r.steps.length ? r.steps : ['No method was given for this recipe.'];
  step = Math.max(0, Math.min(steps.length - 1, step));
  const o = $('#overlay');
  o.dataset.cook = '1';
  N.keepAwake(true);
  const tms = stepTimers(steps[step]);
  o.innerHTML = `<div class="cook glass fade-in" role="dialog" aria-modal="true">
    <div class="stack" style="gap:12px;overflow:auto;min-height:0">
      <span style="font-size:20px;font-weight:500">${esc(r.name)}</span>
      <span class="small muted">Ingredients</span>
      <ul class="ing">${r.ingredients.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
    </div>
    <div class="stack" style="gap:20px;min-height:0">
      <div class="row" style="justify-content:space-between"><span class="muted">Step ${step + 1} of ${steps.length}</span><button class="btn ghost sm" data-act="close">Finish</button></div>
      <div class="step grow" style="overflow:auto">${esc(steps[step])}</div>
      ${tms.length ? `<div class="chips">${tms.map((n) => `<button data-act="timer" data-min="${n}" data-label="${esc(r.name.slice(0, 18))} · ${n} min">${ic('clock', 16)} Start ${n} min timer</button>`).join('')}</div>` : ''}
      <div class="row" style="gap:12px">
        <button class="btn ghost" style="height:64px;flex:1;font-size:17px;${step === 0 ? 'opacity:.4' : ''}" data-act="cookStep" data-id="${r.id}" data-step="${step - 1}" ${step === 0 ? 'disabled' : ''}>${ic('back', 20)} Back</button>
        <button class="btn" style="height:64px;flex:2;font-size:17px" data-act="${step === steps.length - 1 ? 'close' : 'cookStep'}" data-id="${r.id}" data-step="${step + 1}">${step === steps.length - 1 ? 'Done – enjoy!' : 'Next step'} ${ic('next', 20)}</button>
      </div>
    </div></div>`;
  o.classList.add('show');
  placePlayer();
  const nb = o.querySelector('.btn:not(.ghost)'); if (nb) nb.focus();
}

function saleModal() {
  const plats = ['Etsy', 'Gumroad', 'Other'];
  openModal(`<div class="row" style="justify-content:space-between"><h2 style="font-size:22px">Add a sale</h2><button class="iconbtn" data-act="close" aria-label="Close">${ic('x', 18)}</button></div>
    <form class="stack" style="gap:12px" data-form="sale">
      <label class="lbl">Amount you made (£)<input class="field" name="amount" inputmode="decimal" required placeholder="4.50"></label>
      <label class="lbl">Where<select class="field" name="platform">${plats.map((p) => `<option>${p}</option>`).join('')}</select></label>
      <label class="lbl">What sold (optional)<input class="field" name="item" placeholder="e.g. Wedding planner template"></label>
      <label class="lbl">Date<input class="field" name="date" type="date" value="${todayKey()}"></label>
      <button class="btn" type="submit">${ic('plus', 18)} Add sale</button>
    </form>`);
}
function editGame(id, needLink) {
  const g = games().find((x) => x.id === id); if (!g) return;
  openModal(`<div class="row" style="justify-content:space-between"><h2 style="font-size:22px">${esc(g.name)}</h2><button class="iconbtn" data-act="close" aria-label="Close">${ic('x', 18)}</button></div>
    ${needLink ? '<p class="muted">Add the link where this game is hosted (for example its GitHub Pages or Netlify address) and it will open full screen.</p>' : ''}
    <form class="stack" style="gap:12px" data-form="game" data-id="${g.id}">
      <label class="lbl">Name<input class="field" name="name" value="${esc(g.name)}"></label>
      <label class="lbl">Subtitle<input class="field" name="sub" value="${esc(g.sub || '')}"></label>
      ${g.type === 'web' ? `<label class="lbl">Game link<input class="field" name="url" value="${esc(g.url || '')}" placeholder="https://…" inputmode="url"></label>
      <label class="lbl">Screen<select class="field" name="orient">${[['portrait', 'Portrait (tall)'], ['landscape', 'Landscape (wide)'], ['sensor', 'Turn with the tablet']].map(([v, l]) => `<option value="${v}" ${g.orient === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>` : ''}
      <div class="row" style="gap:10px"><button class="btn grow" type="submit">Save</button>
      <button class="btn ghost" type="button" data-act="gameMove" data-id="${g.id}">Move to front</button>
      <button class="btn danger" type="button" data-act="gameDel" data-id="${g.id}">Remove</button></div>
    </form>`);
}
function addGameModal(tab = 'app', q = '') {
  const list = getApps().filter((a) => !q || a.label.toLowerCase().includes(q.toLowerCase()));
  openModal(`<div class="row" style="justify-content:space-between"><h2 style="font-size:22px">Add a game</h2><button class="iconbtn" data-act="close" aria-label="Close">${ic('x', 18)}</button></div>
    <div class="tabs"><button class="${tab === 'app' ? 'on' : ''}" data-act="addGameTab" data-tab="app">Installed app</button><button class="${tab === 'web' ? 'on' : ''}" data-act="addGameTab" data-tab="web">Web game link</button></div>
    ${tab === 'app' ? `<div class="stack" style="gap:2px;max-height:52vh;overflow:auto">${list.map((a) => `<button class="list-item" data-act="pickGameApp" data-pkg="${esc(a.pkg)}" data-label="${esc(a.label)}"><img src="/icon/${esc(a.pkg)}" alt="" style="width:40px;height:40px;border-radius:10px"><span>${esc(a.label)}</span></button>`).join('')}</div>`
      : `<form class="stack" style="gap:12px" data-form="newWebGame">
        <label class="lbl">Name<input class="field" name="name" required></label>
        <label class="lbl">Game link<input class="field" name="url" required placeholder="https://…" inputmode="url"></label>
        <label class="lbl">Screen<select class="field" name="orient"><option value="landscape">Landscape (wide)</option><option value="portrait">Portrait (tall)</option><option value="sensor">Turn with the tablet</option></select></label>
        <button class="btn" type="submit">Add game</button></form>`}`);
}
function lightModal(id) {
  const d = id ? lights().find((x) => x.id === id) : null;
  openModal(`<div class="row" style="justify-content:space-between"><h2 style="font-size:22px">${d ? 'Edit plug' : 'Add a Shelly plug'}</h2><button class="iconbtn" data-act="close" aria-label="Close">${ic('x', 18)}</button></div>
    <form class="stack" style="gap:12px" data-form="light" data-id="${d ? d.id : ''}">
      <label class="lbl">Name<input class="field" name="name" value="${esc(d ? d.name : '')}" placeholder="Living room lamp" required></label>
      <label class="lbl">Room (optional)<input class="field" name="room" value="${esc(d ? d.room || '' : '')}" placeholder="Living room"></label>
      <label class="lbl">IP address<input class="field" name="ip" value="${esc(d ? d.ip : '')}" placeholder="192.168.1.40" inputmode="decimal" required></label>
      <div class="row" style="gap:10px"><button class="btn grow" type="submit">${d ? 'Save' : 'Find and add'}</button>
      ${d ? `<button class="btn danger" type="button" data-act="delLight" data-id="${d.id}">Remove</button>` : ''}</div>
      <span class="small muted" data-light-msg></span>
    </form>`);
}

// ================================================================= actions
const ACT = {
  go: (d) => { if (modalOpen()) closeModal(); go(d.page); },
  close: () => closeModal(),
  boost: () => boost(),
  health: () => runHealth(),
  scanner: (d) => N.openScanner(d.which),
  healthFix: (d) => {
    if (d.fix === 'boost') boost();
    else if (d.fix.startsWith('scanner:')) N.openScanner(d.fix.slice(8));
    else N.openSettings(d.fix);
  },
  fridge: () => { K.tab = 'have'; go('kitchen'); },
  recipe: (d) => showRecipe(d.id),
  cook: (d) => cookMode(d.id, 0),
  cookStep: (d) => cookMode(d.id, +d.step),
  timer: (d) => addTimer(+d.min, d.label),
  timerX: (d) => { timers = timers.filter((t) => t.id !== d.id); S.set('timers', timers); renderTimers(); },
  save: (d, el) => {
    const r = recipeCache[d.id]; let saved = S.get('saved', []);
    if (saved.some((x) => x.id === d.id)) { saved = saved.filter((x) => x.id !== d.id); toast('Removed from saved'); }
    else if (r) {
      const doSave = (full) => { saved = S.get('saved', []); saved.unshift(full); S.set('saved', saved); toast('Saved'); if (modalOpen()) showRecipe(full.id); else render(); };
      if (r.partial) fullRecipe(d.id).then((full) => full && doSave(full)); else doSave(r);
      return;
    }
    S.set('saved', saved);
    if (modalOpen()) showRecipe(d.id); else render();
  },
  ktab: (d) => { K.tab = d.tab; render(); },
  mealCat: async (d) => {
    K.cat = K.cat === d.cat ? '' : d.cat; K.q = '';
    if (!K.cat) { K.results = null; render(); return; }
    K.loading = true; render();
    try { const j = await getJSON(MEALDB + 'filter.php?c=' + encodeURIComponent(K.cat)); K.results = (j.meals || []).slice(0, 40).map(lite); }
    catch (e) { toast('Recipes need the internet'); }
    K.loading = false; if (state.page === 'kitchen') render();
  },
  snap: (d) => {
    call('pick', 'fridge', d.camera === '1').then(async (r) => {
      if (r.cancelled) return;
      if (r.error) { toast(r.error); return; }
      K.photo = r.b64; K.ai = null; K.aiErr = ''; K.aiBusy = true; render();
      try {
        const j = await aiFromPhoto(r.b64);
        K.ai = { ingredients: j.ingredients || [], recipes: (j.recipes || []).map(fromAI).map(rememberRecipe) };
      } catch (e) { K.aiErr = e.message === 'NO_KEY' ? 'Add your Anthropic API key in Settings to get recipes from photos.' : 'Couldn’t get recipes: ' + e.message; }
      K.aiBusy = false; if (state.page === 'kitchen') render();
    });
  },
  play: (d) => playGame(d.id),
  editGame: (d) => editGame(d.id),
  addGame: () => addGameModal('app'),
  addGameTab: (d) => addGameModal(d.tab),
  pickGameApp: (d) => {
    const g = games(); g.push({ id: uid(), name: d.label, sub: 'Installed app', type: 'app', pkg: d.pkg });
    S.set('games', g); closeModal(); toast(`${d.label} added to Games`); render();
  },
  gameMove: (d) => { const g = games(); const i = g.findIndex((x) => x.id === d.id); if (i > 0) { g.unshift(g.splice(i, 1)[0]); S.set('games', g); } closeModal(); render(); },
  gameDel: (d) => { S.set('games', games().filter((x) => x.id !== d.id)); closeModal(); render(); },
  launch: (d) => { if (!N.launch(d.pkg)) toast('That app can’t be opened'); },
  appMenu: (d) => {
    const a = getApps().find((x) => x.pkg === d.pkg); if (!a) return;
    openModal(`<div class="row"><img src="/icon/${esc(a.pkg)}" alt="" style="width:52px;height:52px;border-radius:14px"><h2 class="grow" style="font-size:22px">${esc(a.label)}</h2><button class="iconbtn" data-act="close" aria-label="Close">${ic('x', 18)}</button></div>
      <button class="btn" data-act="launch" data-pkg="${esc(a.pkg)}">Open</button>
      <button class="btn ghost" data-act="pickGameApp" data-pkg="${esc(a.pkg)}" data-label="${esc(a.label)}">${ic('games', 18)} Add to Games</button>
      <button class="btn ghost" data-act="appInfo" data-pkg="${esc(a.pkg)}">${ic('info', 18)} App details and uninstall</button>`);
  },
  appInfo: (d) => { N.appInfo(d.pkg); if (modalOpen()) closeModal(); },
  mplay: () => { if (npOn() && !M.player) { openNewPipe(curTrack()); return; } togglePlay(); },
  mnext: () => nextTrack(),
  mprev: () => prevTrack(),
  mtab: (d) => { M.tab = d.tab; render(); },
  trackPlay: (d) => {
    const t = trackFrom(d.src, +d.i); if (!t) return;
    if (d.src === 'queue') { playTrack(+d.i); return; }
    queueAdd(slim(t), true);
  },
  trackMenu: (d) => trackMenu(trackFrom(d.src, +d.i)),
  trackMenuCur: () => trackMenu(curTrack()),
  likeTrack: (d) => { toggleLike(trackFrom(d.src, +d.i)); render(); },
  menuPlay: () => { const t = M.menuTrack; closeModal(); if (t) queueAdd(slim(t), true); },
  menuQueue: () => { const t = M.menuTrack; closeModal(); if (t) queueAdd(slim(t), false); },
  menuLike: () => { toggleLike(M.menuTrack); trackMenu(M.menuTrack); if (state.page === 'music') render(); },
  menuAddPl: (d) => { addToPlaylist(d.id, M.menuTrack); trackMenu(M.menuTrack); },
  libView: (d) => { M.libView = d.v; M.openPl = null; M.openArtist = null; render(); },
  plOpen: (d) => { M.openPl = d.id; render(); },
  plBack: () => { M.openPl = null; render(); },
  plDel: (d) => { if (!confirmTwice('pl' + d.id, 'Tap again to delete this playlist')) return; S.set('playlists', playlists().filter((p) => p.id !== d.id)); M.openPl = null; render(); },
  plRemove: (d) => { const pls = playlists(); const p = pls.find((x) => x.id === d.id); if (p) { p.tracks.splice(+d.i, 1); S.set('playlists', pls); } render(); },
  artistOpen: (d) => { M.openArtist = d.name; render(); },
  artistBack: () => { M.openArtist = null; render(); },
  playList: (d) => {
    let list = [];
    if (d.src === 'lib') list = M.lib;
    else if (d.src === 'artist') list = artistGroups()[M.openArtist] || [];
    else if (d.src.startsWith('pl:')) { const p = playlists().find((x) => x.id === d.src.slice(3)); list = p ? p.tracks : []; }
    playListOf(list, d.shuffle === '1');
  },
  ytPlay: (d) => { const t = M.results[+d.i]; if (npOn()) { openNewPipe(t); return; } queueAdd(t, true); },
  ytQueue: (d) => queueAdd(M.results[+d.i], false),
  qPlay: (d) => playTrack(+d.i),
  qDel: (d) => {
    const i = +d.i; M.queue.splice(i, 1);
    if (i < M.idx) M.idx--; else if (i === M.idx) { if (M.player && M.ready) M.player.stopVideo(); M.playing = false; if (M.idx >= M.queue.length) M.idx = Math.max(0, M.queue.length - 1); }
    S.set('queue', M.queue); S.set('qidx', M.idx); render();
  },
  qClear: () => { M.queue = []; M.idx = 0; if (M.player && M.ready) M.player.stopVideo(); M.playing = false; S.set('queue', []); S.set('qidx', 0); render(); },
  like: () => { toggleLike(curTrack()); render(); },
  libPlay: (d) => { const t = M.lib[+d.i]; if (npOn()) { openNewPipe(t); return; } queueAdd(t, true); },
  npOpen: () => openNewPipe(curTrack()),
  npToggle: () => { setCfg({ npDefault: !C('npDefault', true) }); render(); },
  npSave: (d) => { const t = M.results[+d.i]; if (!M.lib.some((x) => x.id === t.id)) { M.lib.unshift(t); S.set('lib', M.lib); toast('Kept in your library'); } },
  libDel: (d) => { M.lib.splice(+d.i, 1); S.set('lib', M.lib); render(); },
  libAll: () => { M.queue = M.lib.slice(); S.set('queue', M.queue); playTrack(0); M.tab = 'queue'; render(); },
  seek: (d, el, ev) => {
    if (!M.player || !M.ready) return;
    const r = el.getBoundingClientRect(); const x = ((ev && ev.clientX) || r.left) - r.left;
    M.player.seekTo(M.player.getDuration() * Math.max(0, Math.min(1, x / r.width)), true);
  },
  light: (d) => setLight(d.id, d.on === '1'),
  lightsAll: async (d) => { const on = d.on === '1'; for (const l of lights()) await setLight(l.id, on); },
  lightsRefresh: () => refreshLights(true),
  addLight: () => lightModal(null),
  editLight: (d) => lightModal(d.id),
  delLight: (d) => { S.set('lights', lights().filter((x) => x.id !== d.id)); closeModal(); render(); },
  addSale: () => saleModal(),
  delSale: (d) => { if (!confirmTwice('del' + d.id, 'Tap again to delete this sale')) return; S.set('sales', sales().filter((x) => x.id !== d.id)); render(); },
  hMonth: (d) => { const [y, m] = H.month.split('-').map(Number); H.month = monthKey(new Date(y, m - 1 + +d.d, 1)); render(); },
  setTarget: () => openModal(`<h2 style="font-size:22px">Monthly target</h2><form class="stack" style="gap:12px" data-form="target"><label class="lbl">Target (£)<input class="field" name="t" inputmode="decimal" value="${target()}"></label><button class="btn" type="submit">Save</button></form>`),
  setBg: (d) => { setCfg({ bg: d.bg }); applyLook(); render(); },
  ownBg: () => call('pick', 'bg', false).then((r) => { if (r.url) { setCfg({ bg: 'own', bgOwn: r.url }); applyLook(); render(); } else if (r.error) toast(r.error); }),
  toggleLite: () => { setCfg({ glass: C('glass', 'full') === 'lite' ? 'full' : 'lite' }); applyLook(); render(); },
  settingsOpen: (d) => N.openSettings(d.which),
  backup: () => {
    const data = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('hub.') && k !== 'hub.daily') data[k] = localStorage.getItem(k); }
    openModal(`<h2 style="font-size:22px">Your backup</h2><p class="small muted">Long-press the text, choose Select all, then Copy and paste it into Notes or an email to yourself.</p>
      <textarea class="field" rows="8" readonly>${esc(btoa(unescape(encodeURIComponent(JSON.stringify(data)))))}</textarea><button class="btn" data-act="close">Done</button>`);
  },
  restore: () => openModal(`<h2 style="font-size:22px">Restore a backup</h2><form class="stack" style="gap:12px" data-form="restore"><textarea class="field" name="code" rows="8" placeholder="Paste your backup here"></textarea><button class="btn" type="submit">Restore</button></form>`),
};
const confirmMarks = {};
function confirmTwice(key, msg) {
  if (confirmMarks[key] && Date.now() - confirmMarks[key] < 3000) { delete confirmMarks[key]; return true; }
  confirmMarks[key] = Date.now(); toast(msg); return false;
}

const FORMS = {
  mealSearch: async (f) => {
    const q = f.q.value.trim(); K.q = q; K.cat = '';
    if (!q) { K.results = null; render(); return; }
    K.loading = true; render();
    try { const j = await getJSON(MEALDB + 'search.php?s=' + encodeURIComponent(q)); K.results = (j.meals || []).map(fromMeal); }
    catch (e) { toast('Recipes need the internet'); }
    K.loading = false; if (state.page === 'kitchen') render();
  },
  haveText: async (f) => {
    const t = f.have.value.trim(); K.have = t; if (!t) return;
    K.ai = null; K.aiErr = ''; K.aiBusy = true; K.photo = null; render();
    try {
      if (C('claudeKey', '')) {
        const j = await aiFromText(t);
        K.ai = { ingredients: j.ingredients || [], recipes: (j.recipes || []).map(fromAI).map(rememberRecipe) };
      } else {
        const first = t.split(/[,\n]| and /)[0].trim().toLowerCase().replace(/\s+/g, '_');
        const j = await getJSON(MEALDB + 'filter.php?i=' + encodeURIComponent(first));
        K.ai = { ingredients: [], recipes: (j.meals || []).slice(0, 8).map(lite) };
        if (!K.ai.recipes.length) K.aiErr = `No recipes found using "${first.replace(/_/g, ' ')}". Try one main ingredient, like chicken or rice.`;
      }
    } catch (e) { K.aiErr = 'Couldn’t get recipes: ' + e.message; }
    K.aiBusy = false; if (state.page === 'kitchen') render();
  },
  ytSearch: (f) => {
    const q = f.q.value.trim(); if (!q) return;
    const id = ytIdFrom(q);
    if (id) { if (npOn()) { openNewPipe({ id }); return; } queueAdd({ id, title: 'YouTube video', channel: 'Pasted link' }, true); fillTitle(id); return; }
    ytSearch(q);
  },
  appSearch: () => {},
  newPlaylist: (f) => { const n = f.name.value.trim(); if (!n) return; const pls = playlists(); pls.push({ id: uid(), name: n, tracks: [] }); S.set('playlists', pls); render(); },
  menuNewPl: (f) => { const n = f.name.value.trim(); if (!n) return; const pls = playlists(); const p = { id: uid(), name: n, tracks: [] }; pls.push(p); S.set('playlists', pls); addToPlaylist(p.id, M.menuTrack); trackMenu(M.menuTrack); },
  sale: (f) => {
    const amount = parseFloat(String(f.amount.value).replace(/[£,\s]/g, ''));
    if (!(amount > 0)) { toast('Enter how much you made'); return; }
    const s = sales(); s.push({ id: uid(), amount, platform: f.platform.value, item: f.item.value.trim(), date: f.date.value || todayKey() });
    S.set('sales', s); closeModal(); toast(`${money(amount)} added`); render();
  },
  target: (f) => { const v = parseFloat(f.t.value); if (v > 0) setCfg({ target: v }); closeModal(); render(); },
  game: (f) => {
    const g = games(); const x = g.find((y) => y.id === f.dataset.id); if (!x) return;
    x.name = f.name.value.trim() || x.name; x.sub = f.sub.value.trim();
    if (f.url) { let u = f.url.value.trim(); if (u && !/^https?:\/\//i.test(u)) u = 'https://' + u; x.url = u; x.orient = f.orient.value; }
    S.set('games', g); closeModal(); render();
  },
  newWebGame: (f) => {
    let u = f.url.value.trim(); if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    const g = games(); g.push({ id: uid(), name: f.name.value.trim(), sub: 'Web game', type: 'web', url: u, orient: f.orient.value, img: g.length % 2 ? 'img/game_wild.jpg' : 'img/game_prism.jpg' });
    S.set('games', g); closeModal(); render();
  },
  light: async (f) => {
    const ip = f.ip.value.trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    const msg = f.querySelector('[data-light-msg]'); msg.textContent = 'Looking for the plug…';
    let gen = 1;
    try { const j = await getJSON('http://' + ip + '/shelly'); gen = j.gen || 1; }
    catch (e) { msg.textContent = 'Couldn’t reach a Shelly plug at that address. Check the IP and that the tablet is on the same Wi-Fi.'; return; }
    const list = lights(); const id = f.dataset.id;
    const rec = { id: id || uid(), name: f.name.value.trim(), room: f.room.value.trim(), ip, gen };
    if (id) list[list.findIndex((x) => x.id === id)] = rec; else list.push(rec);
    S.set('lights', list); closeModal(); await lightStatus(rec); render(); toast(`${rec.name} added`);
  },
  profile: async (f) => {
    const patch = { name: f.name.value.trim() };
    const place = f.place.value.trim();
    if (place && place !== C('placeName', 'Dewsbury')) {
      try {
        const j = await getJSON('https://geocoding-api.open-meteo.com/v1/search?count=1&language=en&name=' + encodeURIComponent(place));
        const g = j.results && j.results[0];
        if (g) Object.assign(patch, { placeName: g.name, lat: g.latitude, lon: g.longitude }); else toast('Couldn’t find that town');
      } catch (e) { toast('Couldn’t look up that town'); }
    }
    setCfg(patch); tickClock(); loadWeather(); toast('Saved');
  },
  keys: (f) => { setCfg({ claudeKey: f.claudeKey.value.trim(), claudeModel: f.claudeModel.value.trim(), ytKey: f.ytKey.value.trim() }); toast('Keys saved'); render(); },
  restore: (f) => {
    try {
      const data = JSON.parse(decodeURIComponent(escape(atob(f.code.value.trim()))));
      Object.keys(data).forEach((k) => { if (k.startsWith('hub.')) localStorage.setItem(k, data[k]); });
      toast('Backup restored'); setTimeout(() => location.reload(), 600);
    } catch (e) { toast('That backup code isn’t right'); }
  },
};
async function fillTitle(id) {
  try {
    const j = await getJSON('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + id));
    M.queue.forEach((t) => { if (t.id === id) { t.title = j.title; t.channel = j.author_name; } });
    S.set('queue', M.queue); refreshMusicUI(); if (state.page === 'music') render();
  } catch (e) {}
}

// ================================================================= events
let longFired = false; let longTimer = null;
document.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('[data-long]'); longFired = false;
  if (!el) return;
  longTimer = setTimeout(() => {
    longFired = true;
    const fn = ACT[el.dataset.long]; if (fn) fn({ ...el.dataset, id: el.dataset.id }, el);
    if (navigator.vibrate) navigator.vibrate(20);
  }, 550);
});
['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => document.addEventListener(t, () => clearTimeout(longTimer)));
document.addEventListener('contextmenu', (e) => { if (e.target.closest('[data-long]')) e.preventDefault(); });
document.addEventListener('click', (e) => {
  if (longFired) { longFired = false; e.preventDefault(); return; }
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  if (el.tagName === 'BUTTON' && el.type === 'submit' && el.closest('form')) return;
  e.preventDefault();
  const fn = ACT[el.dataset.act]; if (fn) fn(el.dataset, el, e);
});
document.addEventListener('submit', (e) => {
  const f = e.target.closest('[data-form]'); if (!f) return;
  e.preventDefault();
  const a = document.activeElement; if (a && a.blur && a.tagName === 'INPUT') a.blur();
  const fn = FORMS[f.dataset.form]; if (fn) fn(f);
});
document.addEventListener('input', (e) => {
  if (e.target.dataset && e.target.dataset.live === 'appSearch') {
    A.q = e.target.value;
    const q = A.q.toLowerCase();
    $$('#appGrid .app').forEach((b) => { b.style.display = b.textContent.toLowerCase().includes(q) ? '' : 'none'; });
  }
});
$('#overlay').addEventListener('click', (e) => { if (e.target.id === 'overlay' && !$('#overlay').dataset.cook) closeModal(); });
$('#view').addEventListener('scroll', () => placePlayer(), { passive: true });
window.addEventListener('resize', () => placePlayer());

// Swipe up/down on the panel to move through the sections (like turning pages).
const ORDER = PAGES.map((p) => p[0]).concat(['settings']);
let sw = null;
function swipeTo(dir) {
  const i = ORDER.indexOf(state.page);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= ORDER.length) return;
  state.history.push(state.page);
  state.page = ORDER[j];
  $('#view').scrollTop = 0;
  render();
  const inner = $('#view').firstElementChild;
  if (inner) { inner.classList.remove('page-in'); inner.classList.add(dir > 0 ? 'swipe-up' : 'swipe-down'); }
}
$('#panel').addEventListener('touchstart', (e) => {
  if (modalOpen() || e.touches.length !== 1) { sw = null; return; }
  const t = e.target;
  if (t.closest('input,textarea,select,.progress,[data-noswipe]')) { sw = null; return; }
  // a scrollable inner list (like the music library) scrolls instead of changing page
  let inner = t.closest('#view *');
  let scroller = null;
  while (inner && inner.id !== 'view') { const cs = getComputedStyle(inner); if (/(auto|scroll)/.test(cs.overflowY) && inner.scrollHeight > inner.clientHeight + 2) { scroller = inner; break; } inner = inner.parentElement; }
  const v = $('#view');
  sw = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now(), top: v.scrollTop <= 2, bottom: v.scrollTop + v.clientHeight >= v.scrollHeight - 2,
    sTop: scroller ? scroller.scrollTop <= 2 : true, sBottom: scroller ? scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2 : true };
}, { passive: true });
$('#panel').addEventListener('touchend', (e) => {
  if (!sw) return;
  const t = e.changedTouches[0];
  const dx = t.clientX - sw.x, dy = t.clientY - sw.y, ms = Date.now() - sw.t;
  const s0 = sw; sw = null;
  if (ms > 700 || Math.abs(dy) < 90 || Math.abs(dx) > Math.abs(dy) * 0.6) return;
  if (dy < 0 && s0.bottom && s0.sBottom) { longFired = true; setTimeout(() => { longFired = false; }, 50); swipeTo(1); }
  else if (dy > 0 && s0.top && s0.sTop) { longFired = true; setTimeout(() => { longFired = false; }, 50); swipeTo(-1); }
}, { passive: true });

// D-pad / keyboard navigation (works with Bluetooth controllers)
document.addEventListener('keydown', (e) => {
  const dirs = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  if (e.key === 'Escape') { window.hubBack(); return; }
  const d = dirs[e.key]; if (!d) return;
  const a = document.activeElement;
  if (a && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && d[1] === 0))) return;
  const scope = modalOpen() ? $('#overlay') : document;
  const items = $$('button:not([disabled]),a[href],input,select,textarea,[tabindex="0"]', scope)
    .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && el.tabIndex !== -1 && r.bottom > 0 && r.top < innerHeight + 400; });
  if (!items.length) return;
  e.preventDefault();
  if (!a || a === document.body || !items.includes(a)) { items[0].focus(); return; }
  const ra = a.getBoundingClientRect(); const ax = ra.left + ra.width / 2, ay = ra.top + ra.height / 2;
  let best = null, bestScore = Infinity;
  items.forEach((el) => {
    if (el === a) return;
    const r = el.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const dx = x - ax, dy = y - ay;
    const along = dx * d[0] + dy * d[1]; if (along <= 4) return;
    const across = Math.abs(dx * d[1]) + Math.abs(dy * d[0]);
    const score = along + across * 2.2;
    if (score < bestScore) { bestScore = score; best = el; }
  });
  if (best) { best.focus(); best.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
});

// ================================================================= native hooks
window.hubBack = () => {
  if (modalOpen()) { closeModal(); return; }
  const prev = state.history.pop();
  if (prev) go(prev, false); else if (state.page !== 'home') go('home', false);
};
window.hubHome = () => { if (modalOpen()) closeModal(); state.history = []; go('home', false); };
window.hubResume = () => {
  tickClock(); updateStats();
  if (state.page === 'apps') { getApps(true); render(); } else getApps(true);
  $$('[data-ctrl]').forEach((e) => { e.textContent = controllerText(); });
};

// ================================================================= start
let isPortrait = null;
function applyOrientation(force) {
  // Landscape is laid out 1280 wide, portrait 800 wide; the WebView scales either to fill the screen.
  const portrait = window.innerHeight > window.innerWidth;
  const target = portrait ? 800 : 1280;
  const meta = document.querySelector('meta[name="viewport"]');
  const want = `width=${target}, user-scalable=no`;
  if (meta && meta.getAttribute('content') !== want) meta.setAttribute('content', want);
  const w = window.innerWidth;
  document.documentElement.style.zoom = (w && Math.abs(w - target) > 40) ? (w / target).toFixed(4) : '';
  if (portrait === isPortrait && !force) return;
  isPortrait = portrait;
  document.body.classList.toggle('portrait', portrait);
  document.documentElement.style.setProperty('--vw', target + 'px');
  document.documentElement.style.setProperty('--vh', (portrait ? 1280 : 800) + 'px');
  bakedFor = ''; applyLook();
  if (typeof render === 'function' && $('#view').innerHTML) render();
}
let orientTimer = null;
window.addEventListener('resize', () => { clearTimeout(orientTimer); orientTimer = setTimeout(() => applyOrientation(false), 120); });
window.addEventListener('orientationchange', () => setTimeout(() => applyOrientation(false), 300));
applyOrientation(true);
function homePrompt() {
  if (!isNative || S.get('homePromptDone', false)) return;
  let ok = false; try { ok = N.isDefaultHome(); } catch (e) {}
  if (ok) { S.set('homePromptDone', true); return; }
  openModal(`<h2 style="font-size:22px">Make Hub your home screen?</h2>
    <p class="muted" style="line-height:1.5">Then the home button always brings you back here. On the next screen choose <b>Hub</b>. On Huawei it's under <b>Default apps → Launcher</b>.</p>
    <div class="row" style="gap:10px"><button class="btn" data-act="homeYes">Set it now</button><button class="btn ghost" data-act="homeLater">Not now</button></div>`);
}
ACT.homeYes = () => { S.set('homePromptDone', true); closeModal(); N.openSettings('home'); };
ACT.homeLater = () => { S.set('homePromptDone', true); closeModal(); };
applyLook();
tickClock();
render();
renderTimers();
loadWeather();
setInterval(tickClock, 15000);
setTimeout(homePrompt, 1200);
setInterval(() => { if (state.page === 'home' || state.page === 'device') updateStats(); }, 5000);
setInterval(() => { $$('[data-ctrl]').forEach((e) => { e.textContent = controllerText(); }); }, 5000);
setInterval(loadWeather, 30 * 60000);
setInterval(() => { if (state.page === 'home' || state.page === 'lights') refreshLights(); }, 30000);
