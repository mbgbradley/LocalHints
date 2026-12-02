/* Shopper side (index.html): discover, map, Main Street Loop, wallet, alerts. */
import { api, MODE, consumerId, ApiError } from './api.js';
import { CATEGORIES, DEMO_CENTER } from './engine.js';
import {
  esc, toast, openSheet, closeSheet, qrSvg, loadMapLibre, registerServiceWorker, getBrowserLocation, guard,
  milesLabel, timeLeft, fmtDate, ago, avatar, catEmoji, icon, installButtonHtml, settingsButtonHtml, bindChrome,
} from './ui.js';
import { initNav, navigate } from './nav.js';

const CID = consumerId();
const S = {
  tab: 'discover', deals: [], tips: [], passes: [], alerts: [], notify: false, health: null,
  cat: '', sort: 'newest', radius: '0', pos: loadPos(), loading: true, map: null, seen: +(safe('lh:alerts-seen') || 0),
};
function safe(k, v) {
  try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { /* storage blocked */ }
  return null;
}
function loadPos() {
  try { return JSON.parse(localStorage.getItem('lh:pos') || 'null'); } catch { return null; }
}
const root = document.getElementById('app');

// ---------------------------------------------------------------- data

async function loadDeals() {
  const q = S.pos ? { lat: S.pos.lat, lng: S.pos.lng } : {};
  const r = await api.get('/api/deals', q);
  S.deals = r.deals;
  S.tips = r.tips;
}
async function loadPasses() {
  S.passes = (await api.get('/api/passes', { consumerId: CID })).passes;
}
async function loadAlerts() {
  const r = await api.get('/api/alerts', { consumerId: CID });
  S.alerts = r.alerts;
  S.notify = r.notify;
}
const unseen = () => S.alerts.filter((a) => a.at > S.seen).length;

// ---------------------------------------------------------------- shell

const NAV = [['discover', 'home', 'Discover'], ['map', 'map', 'Map'], ['loop', 'loop', 'Loop'], ['wallet', 'heart', 'Favorites'], ['alerts', 'bell', 'Alerts']];
function shell() {
  root.className = 'app-shell';
  root.innerHTML = `
    ${MODE === 'demo' ? '<div class="banner">Demo mode: sample shops, and everything you do stays in this browser.</div>' : ''}
    <header class="topbar"><div class="topbar-in">
      <a class="brand" href="index.html"><img src="icon.svg" alt="">LocalHints</a>
      <span class="grow"></span>
      ${installButtonHtml()}
      <button class="btn btn-sm" id="locBtn" aria-label="Change location">${icon('pin', 16)} ${esc(S.pos ? S.pos.label : 'Set location')}</button>
      ${settingsButtonHtml()}
      <a class="btn btn-sm only-desktop" href="business.html">For business</a>
    </div></header>
    <div class="scroller${S.tab === 'map' ? ' fit' : ''}" id="scroller"><main class="page" id="view"></main></div>
    <nav class="nav" aria-label="Main"><div class="nav-in">
      ${NAV.map(([id, ico, label]) => `<button data-tab="${id}" ${S.tab === id ? 'aria-current="page"' : ''}><span class="ico">${icon(ico, 24)}</span>${label}${id === 'alerts' && unseen() ? `<span class="dot">${unseen()}</span>` : ''}</button>`).join('')}
    </div></nav>`;
  root.querySelector('#locBtn').onclick = locationSheet;
  bindChrome(root, 'LocalHints');
  root.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => go(b.dataset.tab)));
  render();
}
/** Tap on a nav button: remembered in history so the Back button returns to the previous screen. */
function go(tab) {
  if (tab === S.tab) { document.getElementById('scroller').scrollTop = 0; return; }
  navigate({ tab });
}
function show(tab) {
  S.tab = tab || 'discover';
  if (S.tab === 'alerts') {
    S.seen = Date.now();
    safe('lh:alerts-seen', String(S.seen));
  }
  shell();
  if (S.tab === 'wallet') loadPasses().then(() => S.tab === 'wallet' && render());
  if (S.tab === 'alerts') loadAlerts().then(() => S.tab === 'alerts' && render());
}
function render() {
  const v = document.getElementById('view');
  if (S.loading) return (v.innerHTML = '<div class="spinner">Loading deals…</div>');
  destroyMap();
  ({ discover: renderDiscover, map: renderMap, loop: renderLoop, wallet: renderWallet, alerts: renderAlerts })[S.tab](v);
}

// ---------------------------------------------------------------- discover

// [value, menu text, short text shown on the button]. Newest is the default, and it shows deals and spotted deals together.
const SORTS = [
  ['newest', 'Newest', 'Sort Deals'], ['oldest', 'Oldest', 'Oldest'],
  ['pct-asc', '% Off ▲', '% Off ▲'], ['pct-desc', '% Off ▼', '% Off ▼'],
  ['amt-asc', '$ Off ▲', '$ Off ▲'], ['amt-desc', '$ Off ▼', '$ Off ▼'],
  ['end-asc', 'Ending ▲', 'Ending ▲'], ['end-desc', 'Ending ▼', 'Ending ▼'],
];
const DEFAULT_SORT = 'newest';
const DISTANCES = [['0', 'Any distance', 'Deal Distance'], ['0.5', '0.5 mile', '0.5 mi'], ['1', '1 mile', '1 mi'], ['3', '3 miles', '3 mi'], ['10', '10 miles', '10 mi'], ['25', '25 miles', '25 mi'], ['50', '50 miles', '50 mi']];
const NO_END = 365 * 86400000; // an end date more than a year away counts as "not ending"

function sortDeals(list) {
  const k = S.sort || DEFAULT_SORT;
  const dir = k === 'newest' ? -1 : k.endsWith('desc') ? -1 : 1;
  let key;
  if (k === 'newest' || k === 'oldest') key = (d) => d.startsAt || 0;
  else if (k.startsWith('pct')) key = (d) => (d.type === 'percent' ? d.value : null);
  else if (k.startsWith('amt')) key = (d) => (d.type === 'amount' ? d.value : null);
  else key = (d) => (!d.endsAt || d.endsAt - Date.now() > NO_END ? Infinity : d.endsAt);
  const ending = k.startsWith('end');
  return list.map((d, i) => [d, i]).sort((a, z) => {
    const x = key(a[0]), y = key(z[0]);
    if (!ending && (x == null || y == null)) return x == null && y == null ? a[1] - z[1] : x == null ? 1 : -1; // other deal types always last
    if (x === y) return a[1] - z[1];
    return (x < y ? -1 : 1) * dir;
  }).map((x) => x[0]);
}
/** A spotted deal, shaped like a deal so one list can hold both. It has no % or $ value, so it sorts after real deals on those sorts. */
const tipAsItem = (t) => ({ isTip: true, id: t.id, tip: t, type: null, value: null, startsAt: t.publishedAt, endsAt: t.endsAt, category: t.category, distance: t.distance });
const catOf = (d) => (d.isTip ? d.category : d.biz.category);
function filteredDeals() {
  return S.deals.filter((d) => {
    if (S.cat && d.biz.category !== S.cat) return false;
    if (S.pos && +S.radius > 0 && d.distance > +S.radius) return false;
    return true;
  });
}
function filteredTips() {
  // a spotted deal whose street address could not be placed on the map has no distance, so it stays in the list
  return S.tips.map(tipAsItem).filter((d) => (!S.cat || d.category === S.cat) && !(S.pos && +S.radius > 0 && d.distance != null && d.distance > +S.radius));
}
const filtered = () => sortDeals([...filteredDeals(), ...filteredTips()]);
const savedIds = () => new Set(S.passes.filter((p) => p.deal).map((p) => p.deal.id));
function tipCard(d) {
  const t = d.tip, on = !!t.favorite, cat = CATEGORIES.find((c) => c.id === t.category);
  return `<div class="deal" role="button" tabindex="0" data-tip="${esc(t.id)}">
    <div class="avatar tipav" aria-hidden="true">${cat ? cat.emoji : '🏷️'}</div>
    <div class="grow">
      <span class="tag tip-tag">Spotted deal</span>
      <h3>${esc(t.name)}</h3>
      <div class="small">${esc(t.note)}</div>
      <div class="muted small">${t.address ? esc(t.address) + ' · ' : ''}${d.distance != null ? milesLabel(d.distance) + ' · ' : ''}${esc(timeLeft(t.endsAt))}</div>
    </div>
    <button class="heart ${on ? 'on' : ''}" data-tipheart="${esc(t.id)}" aria-pressed="${on}" aria-label="${on ? 'Saved to your Favorites. Tap to remove it' : 'Save to your Favorites'}">${icon('heart', 24, on)}</button></div>`;
}
function dealCard(d, saved) {
  const on = saved.has(d.id);
  return `<div class="deal" role="button" tabindex="0" data-deal="${esc(d.id)}">
    ${avatar(d.biz)}
    <div class="grow">
      <span class="tag" style="background:${esc(d.color)}">${esc(d.label)}</span>
      <h3>${esc(d.title)}</h3>
      <div class="muted small">${catEmoji(d.biz.category)} ${esc(d.biz.name)}${d.distance != null ? ' · ' + milesLabel(d.distance) : ''} · ${esc(timeLeft(d.endsAt))}</div>
      ${d.loop ? `<span class="loop-tag">🔁 Then ${esc(d.loop.rewardText)} at ${esc(d.loop.partner.name)}</span>` : ''}
      ${d.stamps > 1 ? `<span class="loop-tag">🎟️ ${d.stamps}-stamp card</span>` : ''}
      ${d.soldOut ? '<span class="badge b-bad">All spots taken</span>' : ''}
    </div>
    <button class="heart ${on ? 'on' : ''}" data-heart="${esc(d.id)}" aria-pressed="${on}" aria-label="${on ? 'Saved to your Favorites. Tap to remove it' : 'Save to your Favorites'}">${icon('heart', 24, on)}</button></div>`;
}
/** Equal buttons in one row: Deal Distance, Deal Type, Sort Deals and Add Deal. `sort:false` (the map) leaves out Sort and Add Deal. */
function filterBar({ sort = true } = {}) {
  const typeShort = (S.cat && CATEGORIES.find((c) => c.id === S.cat)) || null;
  const btn = (id, label, on) => `<button class="fbtn" data-menu="${id}" data-on="${on ? 1 : 0}" aria-haspopup="menu" aria-expanded="false"><span>${esc(label)}</span><svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 4l4 4 4-4"/></svg></button>`;
  const dist = DISTANCES.find((x) => x[0] === S.radius) || DISTANCES[0];
  const srt = SORTS.find((x) => x[0] === (S.sort || DEFAULT_SORT)) || SORTS[0];
  return `<div class="fbar ${sort ? 'four' : 'two'}" id="fbar">${btn('dist', dist[2], +S.radius > 0)}${btn('type', typeShort ? typeShort.label : 'Deal Type', !!S.cat)}${sort ? btn('sort', srt[2], S.sort !== DEFAULT_SORT) : ''}${sort ? '<button class="fbtn" id="tipBtn"><span>Add Deal</span></button>' : ''}</div>`;
}
function menuOptions(kind) {
  if (kind === 'dist') return DISTANCES.map(([v, l]) => [v, l, S.radius === v]);
  if (kind === 'type') return [['', 'All', !S.cat], ...CATEGORIES.map((c) => [c.id, `${c.emoji} ${c.label}`, S.cat === c.id])];
  return SORTS.map(([v, l]) => [v, l, (S.sort || DEFAULT_SORT) === v]);
}
function closeMenu() { document.querySelectorAll('.fmenu').forEach((m) => m.remove()); document.querySelectorAll('.fbtn[aria-expanded="true"]').forEach((b) => b.setAttribute('aria-expanded', 'false')); }
function bindFilters(v) {
  const bar = v.querySelector('#fbar');
  if (!bar) return;
  const add = bar.querySelector('#tipBtn');
  if (add) add.onclick = () => tipSheet();
  bar.querySelectorAll('[data-menu]').forEach((b) => (b.onclick = (e) => {
    e.stopPropagation();
    const kind = b.dataset.menu;
    const wasOpen = b.getAttribute('aria-expanded') === 'true';
    closeMenu();
    if (wasOpen) return;
    b.setAttribute('aria-expanded', 'true');
    const m = document.createElement('div');
    m.className = 'fmenu';
    m.setAttribute('role', 'menu');
    m.innerHTML = menuOptions(kind).map(([val, label, on]) => `<button role="menuitemradio" aria-checked="${on}" data-val="${esc(val)}"><span>${esc(label)}</span>${on ? '✓' : ''}</button>`).join('');
    const bb = b.getBoundingClientRect(), pr = bar.getBoundingClientRect();
    m.style.left = Math.max(0, Math.min(bb.left - pr.left, pr.width - 210)) + 'px';
    bar.appendChild(m);
    m.onclick = (ev) => {
      const o = ev.target.closest('[data-val]');
      if (!o) return;
      const val = o.dataset.val;
      if (kind === 'dist') {
        if (+val > 0 && !S.pos) { closeMenu(); toast('Set your location first so we can measure distance.'); return locationSheet(); }
        S.radius = val;
      } else if (kind === 'type') S.cat = val; else S.sort = val;
      closeMenu();
      const view = document.getElementById('view');
      const fb = view.querySelector('#fbar');
      fb.outerHTML = filterBar({ sort: !fb.classList.contains('two') });
      bindFilters(view);
      if (S.tab === 'map') drawPins(); else refreshList();
    };
  }));
}
document.addEventListener('click', (e) => { if (!e.target.closest('.fmenu')) closeMenu(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });

function listHtml() {
  const list = filtered();
  if (!list.length) return `<div class="empty"><div class="big">🔎</div><p>No deals match right now.</p>${S.cat || +S.radius ? '<button class="btn mt" id="clear">Clear filters</button>' : ''}</div>`;
  const saved = savedIds();
  return list.map((d) => (d.isTip ? tipCard(d) : dealCard(d, saved))).join('');
}
function bindList(v) {
  v.querySelectorAll('[data-deal]').forEach((b) => {
    b.onclick = () => openDeal(b.dataset.deal);
    b.onkeydown = (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === b) { e.preventDefault(); openDeal(b.dataset.deal); } };
  });
  v.querySelectorAll('[data-tip]').forEach((b) => {
    b.onclick = () => tipDetails(b.dataset.tip);
    b.onkeydown = (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === b) { e.preventDefault(); tipDetails(b.dataset.tip); } };
  });
  v.querySelectorAll('[data-heart]').forEach((h) => (h.onclick = (e) => { e.stopPropagation(); heart(h); }));
  v.querySelectorAll('[data-tipheart]').forEach((h) => (h.onclick = (e) => { e.stopPropagation(); tipHeart(h.dataset.tipheart, h, refreshList); }));
  const c = v.querySelector('#clear');
  if (c) c.onclick = () => { S.cat = ''; S.radius = '0'; S.sort = DEFAULT_SORT; renderDiscover(document.getElementById('view')); };
}
const passFor = (id) => S.passes.find((p) => p.kind !== 'loop' && p.deal && p.deal.id === id);
/** Tapping a deal box: a saved deal opens its pass, anything else opens the deal details. */
function openDeal(id) { const mine = passFor(id); return mine ? showPass(mine.id) : showDeal(id); }
/** Heart is a toggle: empty heart saves the pass to My Deals (red heart), red heart removes it again. Returns true if now saved. */
async function toggleHeart(id) {
  const mine = passFor(id);
  if (mine) {
    await api.post('/api/unsave', { dealId: id, consumerId: CID });
    await loadPasses();
    toast('Removed from your Favorites');
    return false;
  }
  const ref = safe('lh:ref:' + id) || '';
  await api.post('/api/claim', { dealId: id, consumerId: CID, ref });
  await loadPasses();
  toast('Saved to your Favorites ❤️');
  return true;
}
function heart(h) {
  guard(h, async () => {
    try { await toggleHeart(h.dataset.heart); refreshList(); } catch (e) { toast(e.message, 'bad'); }
  });
}
/** Heart on a spotted deal: toggles it in Favorites (no pass is made, because a spotted deal is not a LocalHints offer). */
function tipHeart(id, btn, after) {
  const t = S.tips.find((x) => x.id === id);
  if (!t) return;
  guard(btn, async () => {
    try {
      const r = await api.post('/api/tips/favorite', { tipId: id, consumerId: CID, on: !t.favorite });
      t.favorite = r.favorite;
      toast(r.favorite ? 'Saved to your Favorites ❤️' : 'Removed from your Favorites');
      after();
    } catch (e) { toast(e.message, 'bad'); }
  });
}
function tipDetails(id) {
  const t = S.tips.find((x) => x.id === id);
  if (!t) return;
  const cat = CATEGORIES.find((c) => c.id === t.category);
  const el = openSheet(`<div class="row"><div class="avatar tipav" aria-hidden="true">${cat ? cat.emoji : '🏷️'}</div><div class="grow"><h2>${esc(t.name)}</h2><div class="muted small">${t.address ? esc(t.address) : 'No address given'}</div></div></div>
    <div class="card flat mt-lg"><span class="tag tip-tag">Spotted deal</span>${cat ? ` <span class="small muted">${esc(cat.label)}</span>` : ''}<h3 class="mt">${esc(t.note)}</h3>
      <p class="small muted mt">A neighbor spotted this deal and we checked it before posting. The shop has not confirmed it, so ask at the counter. ${esc(timeLeft(t.endsAt))}.</p></div>
    ${t.address ? `<a class="btn btn-block mt" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(t.name + ' ' + t.address)}">🧭 Directions</a>` : ''}
    <button class="btn ${t.favorite ? '' : 'btn-primary'} btn-block mt" id="tf">${t.favorite ? 'Remove from Favorites' : '❤️ Save to Favorites'}</button>`);
  el.querySelector('#tf').onclick = (e) => tipHeart(id, e.currentTarget, () => { closeSheet(); refreshList(); });
}
function refreshList() {
  const el = document.getElementById('list');
  if (!el) return;
  el.innerHTML = listHtml();
  bindList(el);
  if (S.map) drawPins();
}
function renderDiscover(v) {
  v.innerHTML = `<div class="hero"><h1>Deals near you</h1><p class="muted">Tap the ❤️ to save a deal to your Favorites, then show it at the counter.</p></div>
    <div class="discover with-map mt">
      <div class="stack">${filterBar()}<div id="list" class="stack">${listHtml()}</div>
      </div>
      <div class="only-desktop"><div id="map"></div></div>
    </div>`;
  bindFilters(v);
  bindList(v);
  if (window.matchMedia('(min-width: 900px)').matches) initMap();
}

// ---------------------------------------------------------------- map

// Free map pictures from OpenFreeMap (no account, no key). To use another provider, change this one line:
// any MapLibre style URL works (for example a MapTiler or Protomaps style). See guides/01_MAP_MAPLIBRE.md.
const MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';

function destroyMap() {
  if (S.map) { S.map.remove(); S.map = null; S.markers = []; }
}
function renderMap(v) {
  v.innerHTML = `<div class="row between"><h1>Deal map</h1><span class="small muted">Tap a pin for details</span></div><div class="mt">${filterBar({ sort: false })}</div><div id="map" class="mt"></div>`;
  bindFilters(v);
  initMap();
}
async function initMap() {
  const el = document.getElementById('map');
  if (!el) return;
  let M;
  try { M = await loadMapLibre(); } catch {
    el.innerHTML = '<div class="map-fallback">The map needs an internet connection to load. The list view still works.</div>';
    return;
  }
  if (!document.getElementById('map') || S.map) return;
  const center = S.pos || (S.deals[0] ? { lat: S.deals[0].biz.lat, lng: S.deals[0].biz.lng } : DEMO_CENTER);
  let map;
  try {
    map = new M.Map({ container: el, style: MAP_STYLE, center: [center.lng, center.lat], zoom: 14, attributionControl: { compact: true } });
  } catch {
    el.innerHTML = '<div class="map-fallback">This phone or browser cannot draw the map (it needs WebGL). The list view still works.</div>';
    return;
  }
  map.addControl(new M.NavigationControl({ showCompass: false }), 'top-right');
  let ready = false;
  map.on('load', () => { ready = true; });
  // if the map style itself cannot be downloaded (offline, provider down) say so instead of showing a blank box
  map.on('error', () => { if (!ready && !el.querySelector('.map-fallback')) el.insertAdjacentHTML('beforeend', '<div class="map-fallback map-fallback-over">The map pictures could not load right now. The list view still works.</div>'); });
  S.map = map;
  S.markers = [];
  drawPins(true);
}
const popHeart = (id) => { const on = !!passFor(id); return `<button class="popheart ${on ? 'on' : ''}" data-popheart="${esc(id)}" aria-pressed="${on}" aria-label="${on ? 'Saved to your Favorites. Tap to remove it' : 'Save to your Favorites'}">${icon('heart', 18, on)}</button>`; };
function drawPins(fit) {
  const M = window.maplibregl;
  if (!S.map || !M) return;
  for (const m of S.markers) m.marker.remove();
  S.markers = [];
  const bounds = new M.LngLatBounds();
  let count = 0;
  const byBiz = new Map();
  for (const d of filteredDeals()) (byBiz.get(d.biz.id) || byBiz.set(d.biz.id, []).get(d.biz.id)).push(d);
  const addPin = (b, lat, lng, ds, saved, where) => {
    const el = document.createElement('div');
    el.className = 'lh-pin';
    el.setAttribute('role', 'button');
    el.tabIndex = 0;
    el.setAttribute('aria-label', `${b.name}${where ? ', ' + where : ''}`);
    el.innerHTML = `<div style="width:44px;height:44px;border-radius:50% 50% 50% 4px;transform:rotate(-45deg);background:${esc(ds[0].color)};box-shadow:0 2px 8px rgba(0,0,0,.3);display:flex;align-items:center;justify-content:center;border:${saved ? '3px solid #e11d48' : '2px solid #fff'}"><span style="transform:rotate(45deg);font-size:22px">${esc(b.emoji)}</span></div>`;
    const html = `<b>${esc(b.name)}</b>${where ? ' · ' + esc(where) : ''}<br>${ds.map((d) => `<div class="popdeal"><a href="#" data-popdeal="${esc(d.id)}">${esc(d.label)}: ${esc(d.title)}</a>${popHeart(d.id)}</div>`).join('')}`;
    const popup = new M.Popup({ offset: { top: [0, 0], 'top-left': [0, 0], 'top-right': [0, 0], bottom: [0, -46], 'bottom-left': [0, -46], 'bottom-right': [0, -46], left: [0, -23], right: [0, -23] }, maxWidth: '270px' }).setHTML(html);
    const marker = new M.Marker({ element: el, anchor: 'bottom' }).setLngLat([lng, lat]).setPopup(popup).addTo(S.map);
    popup.on('open', () => { for (const o of S.markers) if (!o.me && o.marker !== marker && o.marker.getPopup().isOpen()) o.marker.togglePopup(); }); // one popup at a time
    el.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); marker.togglePopup(); } };
    S.markers.push({ marker, lat, lng });
    bounds.extend([lng, lat]); count++;
  };
  for (const [, ds] of byBiz) {
    const b = ds[0].biz;
    const saved = ds.some((d) => passFor(d.id));
    addPin(b, b.lat, b.lng, ds, saved, b.locations && b.locations.length ? 'Main location' : '');
    for (const loc of b.locations || []) addPin(b, loc.lat, loc.lng, ds, saved, loc.name);
  }
  if (S.pos) {
    const dot = document.createElement('div');
    dot.title = 'You are here';
    dot.setAttribute('aria-label', 'You are here');
    dot.style.cssText = 'width:16px;height:16px;border-radius:50%;background:#2563eb;border:3px solid #fff;box-shadow:0 0 0 2px rgba(37,99,235,.35)';
    S.markers.push({ marker: new M.Marker({ element: dot }).setLngLat([S.pos.lng, S.pos.lat]).addTo(S.map), lat: S.pos.lat, lng: S.pos.lng, me: true });
    bounds.extend([S.pos.lng, S.pos.lat]); count++;
  }
  if (fit && count) S.map.fitBounds(bounds, { padding: 50, maxZoom: 16, duration: 0 });
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-popdeal]');
  if (a) { e.preventDefault(); openDeal(a.dataset.popdeal); }
  const h = e.target.closest('[data-popheart]');
  if (h) {
    e.preventDefault();
    guard(h, async () => {
      try {
        const on = await toggleHeart(h.dataset.popheart);
        h.classList.toggle('on', on); h.setAttribute('aria-pressed', on);
        h.innerHTML = icon('heart', 18, on);
        drawPins(); // the pin outline turns red (or back to white); the open popup is rebuilt below
        reopenPopup(h.dataset.popheart);
        if (document.getElementById('list')) refreshList();
      } catch (er) { toast(er.message, 'bad'); }
    });
  }
});
function reopenPopup(dealId) {
  const d = S.deals.find((x) => x.id === dealId);
  if (!d || !S.map) return;
  const hit = S.markers.find((m) => !m.me && Math.abs(m.lat - d.biz.lat) < 1e-9 && Math.abs(m.lng - d.biz.lng) < 1e-9);
  if (hit && !hit.marker.getPopup().isOpen()) hit.marker.togglePopup();
}

// ---------------------------------------------------------------- Main Street Loop

function renderLoop(v) {
  const loops = S.deals.filter((d) => d.loop);
  v.innerHTML = `<h1>Main Street Loop</h1><p class="muted mt">Neighbors who team up. Redeem at one shop and unlock a reward at the next.</p>
    <div class="stack mt-lg">${loops.length ? loops.map((d) => `
      <div class="card stack">
        <div class="row"><div class="grow"><div class="small muted">Step 1: ${esc(d.biz.name)}</div><h3>${esc(d.label)}: ${esc(d.title)}</h3></div>${avatar(d.biz, 44)}</div>
        <div class="center" style="font-size:22px">⬇️</div>
        <div class="row"><div class="grow"><div class="small muted">Step 2: ${esc(d.loop.partner.name)}</div><h3>${esc(d.loop.rewardText)}</h3></div>${avatar(d.loop.partner, 44)}</div>
        <button class="btn btn-primary btn-block" data-deal="${esc(d.id)}">Start the loop</button>
      </div>`).join('') : '<div class="empty"><div class="big">🔁</div><p>No loops yet. Neighbor shops will team up here soon.</p></div>'}</div>`;
  v.querySelectorAll('[data-deal]').forEach((b) => (b.onclick = () => showDeal(b.dataset.deal)));
}

// ---------------------------------------------------------------- deal + pass sheets

function dealBody(d) {
  const maps = `https://www.google.com/maps/dir/?api=1&destination=${d.biz.lat},${d.biz.lng}`;
  return `<div class="row">${avatar(d.biz)}<div class="grow"><h2>${esc(d.biz.name)}</h2><div class="muted small">${esc(d.biz.address)}</div></div></div>
    <div class="card flat mt-lg" style="border-color:${esc(d.color)}">
      <span class="tag" style="display:inline-block;background:${esc(d.color)};color:#fff;font-weight:800;padding:3px 10px;border-radius:8px">${esc(d.label)}</span>
      <h2 class="mt">${esc(d.title)}</h2>
      ${d.description ? `<p class="muted mt">${esc(d.description)}</p>` : ''}
      ${d.itemText ? `<p class="mt"><b>${esc(d.itemText)}</b></p>` : ''}
      <ul class="small muted" style="padding-left:18px;margin:12px 0 0">
        <li>${esc(timeLeft(d.endsAt))} (until ${esc(fmtDate(d.endsAt))})</li>
        ${d.minSpend ? `<li>Minimum spend $${esc(d.minSpend)}</li>` : ''}
        ${d.stamps > 1 ? `<li>Punch card: collect ${d.stamps} stamps</li>` : ''}
        ${d.upgrade ? `<li>Share with ${d.upgrade.friendsNeeded} friend${d.upgrade.friendsNeeded > 1 ? 's' : ''} to upgrade to ${(d.upgrade.upgradedType || d.type) === 'percent' ? d.upgrade.upgradedValue + '%' : '$' + d.upgrade.upgradedValue} off</li>` : ''}
        ${d.spotsLeft != null ? `<li>${d.spotsLeft} spots left</li>` : ''}
      </ul>
    </div>
    ${d.loop ? `<div class="loop-tag mt">🔁 Redeem this, then get ${esc(d.loop.rewardText)} at ${esc(d.loop.partner.name)}</div>` : ''}`;
}
async function showDeal(id, note) {
  const d = S.deals.find((x) => x.id === id);
  if (!d) return toast('That deal is no longer available.', 'bad');
  api.post('/api/view', { dealId: id }).catch(() => {});
  const mine = S.passes.find((p) => p.deal && p.deal.id === id);
  const el = openSheet(`${note ? `<div class="okmsg mb">${esc(note)}</div>` : ''}${dealBody(d)}
    <a class="btn btn-block mt" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${d.biz.lat},${d.biz.lng}">🧭 Directions</a>
    <button class="btn btn-primary btn-block mt" id="claim" ${d.soldOut && !mine ? 'disabled' : ''}>${mine ? 'View my pass' : d.soldOut ? 'All spots taken' : '❤️ Save to Favorites'}</button>`);
  el.querySelector('#claim').onclick = (e) => guard(e.currentTarget, async () => {
    if (mine) return showPass(mine.id);
    const ref = safe('lh:ref:' + id) || '';
    const r = await api.post('/api/claim', { dealId: id, consumerId: CID, ref });
    await loadPasses();
    toast(r.already ? 'You already have this pass.' : 'Saved to your Favorites!');
    showPass(r.pass.id);
  });
}

const STATUS = {
  active: ['Ready to use', 'b-good'], scheduled: ['Starts soon', 'b-warn'], paused: ['Paused by the shop', 'b-warn'],
  complete: ['Used', ''], expired: ['Expired', ''], ended: ['Offer ended', 'b-bad'], suspended: ['Unavailable', 'b-bad'],
};
async function showPass(id) {
  await loadPasses();
  const p = S.passes.find((x) => x.id === id);
  if (!p) return;
  const live = p.status === 'active';
  const color = p.deal ? p.deal.color : '#0d9488';
  const title = p.deal ? p.deal.title : 'Loop reward';
  const stamps = p.stampsNeeded > 1
    ? `<div class="stamps">${Array.from({ length: p.stampsNeeded }, (_, i) => `<div class="stamp ${i < p.stamps ? 'on' : ''}">${i < p.stamps ? '✓' : ''}</div>`).join('')}</div>` : '';
  const share = p.kind === 'deal' && p.deal && p.deal.upgrade
    ? `<div class="card flat mt"><b>${p.upgraded ? '🎉 Upgraded!' : 'Share to upgrade'}</b>
        <p class="small muted mt">${p.upgraded ? `Your pass is now ${esc(p.label)}.` : `${p.friendSaves} of ${p.deal.upgrade.friendsNeeded} friends saved this. When they do, your pass upgrades automatically.`}</p>
        ${p.upgraded ? '' : '<button class="btn btn-block mt" id="share">📤 Share with friends</button>'}</div>` : '';
  const el = openSheet(`
    <div class="pass ${live ? '' : 'dim'}" style="--passcolor:${esc(color)}">
      <div class="row between"><div class="lh-mark" style="color:#fff;opacity:.85"><img src="icon.svg" alt="">LocalHints</div><span class="badge ${STATUS[p.status][1]}">${STATUS[p.status][0]}</span></div>
      <div class="small mt" style="opacity:.9">${esc(p.biz.name)}</div>
      <div class="big">${esc(p.label)}</div>
      <div style="opacity:.9">${esc(title)}</div>
      ${p.loop ? `<div class="small mt" style="opacity:.9">Earned at ${esc(p.loop.from ? p.loop.from.name : 'a neighbor')}. Valid until ${esc(fmtDate(p.expiresAt))}.</div>` : `<div class="small mt" style="opacity:.9">${esc(timeLeft(p.expiresAt))}</div>`}
      ${stamps}
      <div class="qr" id="qr"></div>
      <div class="code">${esc(p.code)}</div>
      <div class="center small mt" style="opacity:.85">Show this at the counter</div>
    </div>
    ${share}
    <div class="walletbtns">
      <button class="wbtn" data-wallet="apple">🍎 Apple Wallet</button>
      <button class="wbtn" data-wallet="google">🟢 Google Wallet</button>
    </div>
    <p class="hint center">${esc(p.biz.address)}</p>`);
  qrSvg('LH-' + p.code).then((svg) => { const q = el.querySelector('#qr'); if (q) q.innerHTML = svg; });
  el.querySelectorAll('[data-wallet]').forEach((b) => (b.onclick = () => guard(b, () => walletSheet(p, b.dataset.wallet))));
  const sh = el.querySelector('#share');
  if (sh) sh.onclick = () => sharePass(p);
}
async function sharePass(p) {
  api.post('/api/share', { passId: p.id, consumerId: CID }).catch(() => {});
  const url = `${location.origin}${location.pathname.replace(/[^/]*$/, '')}index.html?deal=${encodeURIComponent(p.deal.id)}&ref=${encodeURIComponent(p.referralCode)}`;
  const text = `Save this deal at ${p.biz.name}: ${p.deal.title}`;
  try {
    if (navigator.share) return await navigator.share({ title: 'LocalHints deal', text, url });
    await navigator.clipboard.writeText(`${text} ${url}`);
    toast('Link copied. Send it to a friend!');
  } catch { /* share cancelled */ }
}
async function walletSheet(p, platform) {
  const r = await api.get(`/api/wallet/${platform}/${p.id}`, { consumerId: CID });
  if (r.saveUrl) { window.open(r.saveUrl, '_blank', 'noopener'); return; }
  const name = platform === 'apple' ? 'Apple Wallet' : 'Google Wallet';
  openSheet(`<h2>${name}</h2>
    <p class="muted mt">${platform === 'apple'
      ? 'Apple Wallet passes must be digitally signed by the LocalHints team, so this button is not live yet.'
      : 'Google Wallet is not connected on this server yet, so this button is not live yet.'} This is the pass data the button will use. It already includes the shop's location so your phone can show the pass when you are nearby.</p>
    <pre class="small" style="overflow:auto;background:var(--bg);padding:12px;border-radius:12px;max-height:40vh">${esc(JSON.stringify(r.payload, null, 2))}</pre>
    <button class="btn btn-block mt" data-close>Close</button>`, { wide: true });
}

// ---------------------------------------------------------------- wallet + alerts

function renderWallet(v) {
  const active = S.passes.filter((p) => ['active', 'scheduled', 'paused'].includes(p.status));
  const done = S.passes.filter((p) => !active.includes(p));
  const row = (p) => `<button class="deal" data-pass="${esc(p.id)}">${avatar(p.biz)}<div class="grow">
      <span class="tag" style="background:${esc(p.deal ? p.deal.color : '#0d9488')}">${esc(p.label)}</span>
      <h3>${esc(p.deal ? p.deal.title : 'Loop reward')}</h3>
      <div class="muted small">${esc(p.biz.name)} · <span class="badge ${STATUS[p.status][1]}">${STATUS[p.status][0]}</span>${p.stampsNeeded > 1 ? ` · ${p.stamps}/${p.stampsNeeded} stamps` : ''}</div></div></button>`;
  const favTips = S.tips.filter((t) => t.favorite);
  v.innerHTML = `<h1>My Deals</h1><p class="muted mt small">Deals you hearted or saved with LocalHints. Tap the heart on a deal again to remove it. Open one and use the <b>Apple Wallet</b> or <b>Google Wallet</b> button to also keep it on your phone.</p>
    <div class="stack mt-lg">
      ${S.passes.length || favTips.length ? '' : '<div class="empty"><div class="big">👛</div><p>Tap the ❤️ on a deal and it shows up here.</p><button class="btn btn-primary mt" id="find">Find deals</button></div>'}
      ${active.length ? `<h3 class="section-title">Ready to use</h3>${active.map(row).join('')}` : ''}
      ${favTips.length ? `<h3 class="section-title">Spotted deals you hearted</h3>${favTips.map((t) => tipCard(tipAsItem(t))).join('')}` : ''}
      ${done.length ? `<h3 class="section-title">History</h3>${done.map(row).join('')}` : ''}
    </div>`;
  v.querySelectorAll('[data-tip]').forEach((b) => (b.onclick = () => tipDetails(b.dataset.tip)));
  v.querySelectorAll('[data-tipheart]').forEach((h) => (h.onclick = (e) => { e.stopPropagation(); tipHeart(h.dataset.tipheart, h, () => renderWallet(v)); }));
  v.querySelectorAll('[data-pass]').forEach((b) => (b.onclick = () => showPass(b.dataset.pass)));
  const f = v.querySelector('#find');
  if (f) f.onclick = () => go('discover');
}
function renderAlerts(v) {
  const icons = { drop: '📍', push: '📣', loop: '🔁', upgrade: '🎉', redeem: '✅' };
  v.innerHTML = `<h1>Alerts</h1>
    <div class="card mt-lg stack">
      <div class="row between"><div><h3>Nearby deal alerts</h3><p class="small muted">Hear about deals from shops near you.</p></div>
        <label class="check"><input type="checkbox" id="notify" ${S.notify ? 'checked' : ''}> ${S.notify ? 'On' : 'Off'}</label></div>
      <p class="hint">We only keep your approximate area (about 1 km), never your exact position, and you can turn this off any time.</p>
    </div>
    <div class="stack mt-lg">${S.alerts.length ? S.alerts.map((a) => `<div class="card flat"><div class="row"><span style="font-size:22px">${icons[a.kind] || '🔔'}</span><div class="grow"><b>${esc(a.title)}</b><div class="small">${esc(a.body)}</div><div class="tiny muted mt">${esc(ago(a.at))}</div></div>${a.dealId && S.deals.some((d) => d.id === a.dealId) ? `<button class="btn btn-sm" data-deal="${esc(a.dealId)}">View</button>` : ''}</div></div>`).join('') : '<div class="empty"><div class="big">🔔</div><p>No alerts yet.</p></div>'}</div>`;
  v.querySelectorAll('[data-deal]').forEach((b) => (b.onclick = () => showDeal(b.dataset.deal)));
  v.querySelector('#notify').onchange = (e) => guard(e.target, async () => {
    const on = e.target.checked;
    let pos = S.pos;
    if (on && !pos) pos = await askLocation();
    await api.post('/api/subscribe', { consumerId: CID, notify: on, lat: pos && pos.lat, lng: pos && pos.lng });
    S.notify = on;
    toast(on ? 'Nearby alerts are on.' : 'Nearby alerts are off.');
    render();
  }).then(() => { if (S.tab === 'alerts') render(); });
}

// ---------------------------------------------------------------- location + tips

async function askLocation() {
  const p = await getBrowserLocation();
  setPos({ ...p, label: 'My location' });
  return S.pos;
}
function setPos(p) {
  S.pos = p;
  safe('lh:pos', JSON.stringify(p));
}
/** Looks up the centre of a US ZIP code (free public service, no key). Returns { lat, lng, label } or throws a friendly Error. */
async function lookupZip(zip) {
  let res;
  try { res = await fetch('https://api.zippopotam.us/us/' + zip); } catch { throw new Error('We could not look up that ZIP code right now. Check your connection and try again.'); }
  if (res.status === 404) throw new Error('We could not find that ZIP code. Check the 5 digits.');
  if (!res.ok) throw new Error('We could not look up that ZIP code right now. Please try again.');
  const j = await res.json();
  const pl = j.places && j.places[0];
  if (!pl || !isFinite(+pl.latitude) || !isFinite(+pl.longitude)) throw new Error('We could not find that ZIP code. Check the 5 digits.');
  return { lat: +pl.latitude, lng: +pl.longitude, label: `ZIP ${zip}`, zip };
}
function locationSheet() {
  const el = openSheet(`<h2>Where are you?</h2><p class="muted mt">We use this to sort deals by distance and show the map around you. It stays on your device.</p>
    <button class="btn btn-primary btn-block mt-lg" id="gps">📍 Use my current location</button>
    <form class="stack mt-lg" id="zipForm" novalidate>
      <label class="field"><span class="lbl">Or type your ZIP code</span><input class="input" id="zip" name="zip" inputmode="numeric" pattern="[0-9]{5}" maxlength="5" autocomplete="postal-code" placeholder="5 digits" value="${S.pos && S.pos.zip ? esc(S.pos.zip) : ''}" aria-describedby="zipErr"></label>
      <div id="zipErr" role="alert"></div>
      <button class="btn btn-block" id="zipGo">Use my zip code</button>
    </form>
    ${MODE === 'demo' ? '<button class="btn btn-block mt" id="demo">Use the demo neighborhood</button>' : ''}
    ${S.pos ? '<button class="btn btn-block mt" id="clearLoc">Clear my location</button>' : ''}`);
  const done = async () => {
    closeSheet(true); S.loading = true; shell(); await loadDeals(); S.loading = false; shell();
    if (S.map && S.pos) S.map.jumpTo({ center: [S.pos.lng, S.pos.lat], zoom: 13 }); // the map moves to the same point
    if (S.map) drawPins();
  };
  el.querySelector('#gps').onclick = (e) => guard(e.currentTarget, async () => { setPos({ ...(await getBrowserLocation()), label: 'My location' }); await done(); });
  const zi = el.querySelector('#zip');
  zi.oninput = () => { zi.value = zi.value.replace(/\D/g, '').slice(0, 5); el.querySelector('#zipErr').innerHTML = ''; };
  el.querySelector('#zipForm').onsubmit = (e) => {
    e.preventDefault();
    const zip = zi.value;
    if (!/^\d{5}$/.test(zip)) { el.querySelector('#zipErr').innerHTML = '<div class="err">Enter a 5-digit ZIP code.</div>'; return zi.focus(); }
    guard(el.querySelector('#zipGo'), async () => {
      try { setPos(await lookupZip(zip)); } catch (ex) { el.querySelector('#zipErr').innerHTML = `<div class="err">${esc(ex.message)}</div>`; return; }
      await done();
    });
  };
  const d = el.querySelector('#demo');
  if (d) d.onclick = async () => { setPos({ ...DEMO_CENTER, label: 'Demo area' }); await done(); };
  const c = el.querySelector('#clearLoc');
  if (c) c.onclick = async () => { S.pos = null; safe('lh:pos', ''); try { localStorage.removeItem('lh:pos'); } catch { /* ignore */ } await done(); };
}
/** Shrinks a camera photo so it uploads fast and stays small in storage. */
function shrinkPhoto(file, max = 1000) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      let q = 0.72, out = c.toDataURL('image/jpeg', q);
      while (out.length > 200000 && q > 0.3) { q -= 0.1; out = c.toDataURL('image/jpeg', q); }
      resolve(out);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That photo could not be read. Please try again.')); };
    img.src = url;
  });
}
/** Details that help the admin spot one person adding many deals. A website cannot read a MAC address, so this is a device ID plus a few browser traits. */
function deviceInfo() {
  let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { /* ignore */ }
  return { ua: navigator.userAgent, screen: `${screen.width}x${screen.height}`, tz, lang: navigator.language, platform: navigator.platform || '', cores: navigator.hardwareConcurrency || '', touch: navigator.maxTouchPoints || 0 };
}
function tipSheet() {
  let photo = '';
  const el = openSheet(`<h2>Add Deal</h2><p class="muted mt">Thank you for sharing a deal you found with the community. Deals get posted to the community once they are verified.</p>
    <form class="stack mt-lg" id="f">
      <label class="field"><span class="lbl">Business name</span><input class="input" name="name" required maxlength="60"></label>
      <label class="field"><span class="lbl">Address (optional)</span><input class="input" name="address" maxlength="120" autocomplete="street-address"></label>
      <label class="field"><span class="lbl">Deal Type</span><select class="input" name="category" required><option value="">Choose a deal type…</option>${CATEGORIES.map((c) => `<option value="${c.id}">${c.emoji} ${esc(c.label)}</option>`).join('')}</select></label>
      <label class="field"><span class="lbl">What is the deal?</span><textarea class="input" name="note" required maxlength="200"></textarea></label>
      <div class="field"><span class="lbl">Photo of the deal sign</span>
        <input type="file" id="photoIn" accept="image/*" capture="environment" hidden>
        <button type="button" class="btn btn-block" id="photoBtn">Add Photo</button>
        <div id="photoBox"></div>
        <p class="hint">Take a picture of the sign, whether it is in the window, on a sandwich board or on the counter. Only our team sees the photo. It is never shown on the deal.</p></div>
      <label class="field"><span class="lbl">Email or phone (optional)</span><input class="input" name="contact" maxlength="120" autocomplete="email"></label>
      <label class="check"><input type="checkbox" name="consent" value="1"> It is OK to share this contact with the business, so they can say thanks and claim their listing.</label>
      <p class="hint">Never shown to other shoppers. Leave it blank to stay anonymous.</p>
      <div id="tipErr"></div>
      <button class="btn btn-primary btn-block">Submit deal</button></form>`);
  const pin = el.querySelector('#photoIn'), box = el.querySelector('#photoBox'), pbtn = el.querySelector('#photoBtn');
  pbtn.onclick = () => pin.click();
  pin.onchange = async () => {
    const file = pin.files && pin.files[0];
    if (!file) return;
    try {
      photo = await shrinkPhoto(file);
      box.innerHTML = `<img class="photoprev" src="${photo}" alt="Your photo of the deal sign">`;
      pbtn.textContent = 'Retake Photo';
    } catch (ex) { box.innerHTML = `<div class="err" role="alert">${esc(ex.message)}</div>`; }
  };
  el.querySelector('#f').onsubmit = (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    delete f.photo;
    guard(e.target.querySelector('button.btn-primary'), async () => {
      try {
        await api.post('/api/tips', { ...f, consent: !!f.consent, photo, consumerId: CID, deviceId: CID, device: deviceInfo() });
        closeSheet(true);
        toast('Thanks! We will review it.');
      } catch (ex) { el.querySelector('#tipErr').innerHTML = `<div class="err" role="alert">${esc(ex.message)}</div>`; }
    });
  };
}

// ---------------------------------------------------------------- boot

async function boot() {
  registerServiceWorker();
  const startTab = ['discover', 'map', 'loop', 'wallet', 'alerts'].includes(new URLSearchParams(location.search).get('tab')) ? new URLSearchParams(location.search).get('tab') : 'discover';
  S.tab = startTab;
  initNav({ tab: startTab }, (st) => show(st.tab));
  shell();
  try {
    S.health = await api.get('/api/health');
    await Promise.all([loadDeals(), loadPasses(), loadAlerts()]);
  } catch (e) {
    root.querySelector('#view').innerHTML = `<div class="empty"><div class="big">📡</div><p>${esc(e.message)}</p><button class="btn mt" onclick="location.reload()">Try again</button></div>`;
    return;
  }
  S.loading = false;
  shell();
  const params = new URLSearchParams(location.search);
  const dealId = params.get('deal'), ref = params.get('ref');
  if (dealId && ref) safe('lh:ref:' + dealId, ref);
  if (dealId) showDeal(dealId, ref ? 'A friend shared this deal with you.' : undefined);
  setInterval(() => { if (!document.hidden) loadAlerts().then(() => { if (S.tab !== 'alerts') document.querySelectorAll('.nav .dot').forEach((n) => n.remove()); const b = document.querySelector('[data-tab="alerts"]'); if (b && unseen() && !b.querySelector('.dot')) b.insertAdjacentHTML('beforeend', `<span class="dot">${unseen()}</span>`); }).catch(() => {}); }, 45000);
}
boot();
