// Zynk Overlay 2.5 – powered by Siad & Anton
'use strict';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isImg = (v) => typeof v === 'string' && /^data:image\/(png|jpe?g|gif|webp);/.test(v);
const isHex = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
const FX = ['glow', 'rainbow', 'gradient', 'wave', 'neon', 'fire', 'ocean', 'toxic', 'gold', 'chrome', 'glitch'];
const FONTS = ['bold', 'mono', 'serif', 'hand', 'impact'];
const RINGS = ['glow', 'rainbow', 'pulse', 'fire', 'ice', 'orbit'];
const $ = (id) => document.getElementById(id);
const root = $('root'), stack = $('stack'), toasts = $('toasts'), hud = $('hud');

const svg = (p, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const P = {
  mic: '<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z"/><path d="M19 11a7 7 0 0 1-14 0M12 18v3"/>',
  micOff: '<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z"/><path d="M19 11a7 7 0 0 1-14 0M12 18v3M3 3l18 18"/>',
  head: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="7" rx="1.5"/><rect x="17" y="14" width="4" height="7" rx="1.5"/>',
  headOff: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="7" rx="1.5"/><rect x="17" y="14" width="4" height="7" rx="1.5"/><path d="M3 3l18 18"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'
};
const LOGO = `<svg class="logo" viewBox="0 0 64 64"><defs><linearGradient id="oz" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#c9c9d0"/><stop offset="1" stop-color="#8c8c96"/></linearGradient></defs><rect x="2" y="2" width="60" height="60" rx="18" fill="#101014" stroke="rgba(255,255,255,.18)" stroke-width="2"/><path d="M17.5 15.3h30v6L29.5 33.3h12L23.5 50.3l4-12h-11v-5l17-12h-16z" fill="url(#oz)"/></svg>`;

let state = { room: null };
let stats = {};
let cfg = { position: 'top-left', size: 'm', opacity: 1, style: 'chips', onlySpeaking: false, toasts: true, events: true };
let prevMembers = null;
const lastSpoke = new Map();
const fpsHist = [];

function nameHTML(m, extraCls = '') {
  const fx = m.nameFx && FX.includes(m.nameFx.s) ? m.nameFx.s : null;
  const font = m.nameFx && FONTS.includes(m.nameFx.f) ? m.nameFx.f : null;
  const st = m.nameFx ? `--n1:${isHex(m.nameFx.c1) ? m.nameFx.c1 : '#fff'};--n2:${isHex(m.nameFx.c2) ? m.nameFx.c2 : '#888'}` : '';
  return `<span class="${extraCls}${fx ? ' nm-fx nfx-' + fx : ''}${font ? ' nf-' + font : ''}" style="${st}">${esc(m.name)}</span>`;
}
function av(m) {
  const inner = isImg(m.avatar) ? `<img src="${m.avatar}">` : esc(m.initials || String(m.name || '?').slice(0, 2).toUpperCase());
  const ring = RINGS.includes(m.ring) ? ` r r-${m.ring}` : '';
  return `<div class="avw${ring}" style="${isHex(m.rc) ? '--rc:' + m.rc : ''}"><div class="av">${inner}</div><div class="halo"></div></div>`;
}
const dur = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(r).padStart(2, '0'); };
function pingBars(ms) {
  const lvl = ms == null ? 0 : ms < 60 ? 4 : ms < 110 ? 3 : ms < 200 ? 2 : 1;
  const cls = ms != null && lvl <= 1 ? 'bad' : lvl === 2 ? 'mid' : '';
  return `<span class="bars ${cls}">${[4, 6, 8, 11].map((h, i) => `<i style="height:${h}px" class="${i < lvl ? 'on' : ''}"></i>`).join('')}</span>`;
}

function render() {
  root.className = `${cfg.position} ${cfg.style === 'panel' ? 'panel' : 'chips'}`;
  if (!state.room) { stack.innerHTML = ''; stack.style.display = 'none'; return; }
  stack.style.display = '';
  const rows = (state.members || []).map((m, i) => `
    <div class="m glass" data-i="${i}" style="--n:${i + 1}">
      ${av(m)}
      ${nameHTML(m, 'name')}${m.me ? '<span class="you">du</span>' : ''}
      <span class="spacer"></span>
      ${m.sharing ? '<span class="live">LIVE</span>' : ''}
      ${m.deaf ? svg(P.headOff, 'red') : m.muted ? svg(P.micOff, 'red') : ''}
    </div>`).join('');
  stack.innerHTML = `
    <div class="head glass">${LOGO}<span class="room">${esc(state.room)}</span><span class="sep"></span><span class="rec"></span><span class="time" id="t">${dur(Date.now() - state.since)}</span><span class="sep"></span><span id="ping">${pingBars(null)}</span>${state.e2e ? svg(P.lock, 'lock') : ''}</div>
    <div class="grp">${rows}</div>
    <div id="cards" class="grp"></div>`;
  renderStats();
  applySpeakingOnly();
}

function renderStats() {
  const p = $('ping');
  if (p) p.innerHTML = `${pingBars(stats.ping)}<span class="ms">${stats.ping == null ? '–' : stats.ping}</span>`;
  const cards = $('cards');
  if (!cards) return;
  let html = '';
  if (stats.live) {
    const parts = String(stats.live).split('•').map((s) => s.trim()).filter(Boolean);
    html += `<div class="card glass"><div class="card-h"><span class="live">LIVE</span><span class="t">Du streamst</span></div><div class="stat">${parts.map((x) => `<b>${esc(x)}</b>`).join('')}</div><canvas class="spark" id="spark" width="500" height="44"></canvas></div>`;
  }
  if (stats.viewing && stats.viewing.length) {
    html += `<div class="card glass"><div class="card-h">${svg(P.eye)}<span class="t">Du schaust ${stats.viewing.map(esc).join(', ')}</span></div>${stats.viewStat ? `<div class="stat">${String(stats.viewStat).split('•').map((x) => `<b>${esc(x.trim())}</b>`).join('')}</div>` : ''}</div>`;
  }
  if (cards.innerHTML !== html) cards.innerHTML = html;
  const fps = stats.live ? Number((/(\d+)\s*FPS/.exec(stats.live) || [])[1]) : NaN;
  if (!isNaN(fps)) { fpsHist.push(fps); while (fpsHist.length > 40) fpsHist.shift(); }
  drawSpark();
}
function drawSpark() {
  const c = $('spark');
  if (!c || fpsHist.length < 2) return;
  const g = c.getContext('2d'), w = c.width, h = c.height, max = Math.max(60, ...fpsHist);
  g.clearRect(0, 0, w, h);
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(255,255,255,.28)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.beginPath();
  fpsHist.forEach((v, i) => { const x = (i / 39) * w, y = h - (v / max) * (h - 6) - 3; i ? g.lineTo(x, y) : g.moveTo(x, y); });
  g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2.5; g.lineJoin = 'round'; g.stroke();
  g.lineTo(((fpsHist.length - 1) / 39) * w, h); g.lineTo(0, h); g.closePath(); g.fillStyle = grad; g.fill();
}

// Live-Pegel: Ring wächst mit der Lautstärke
function applyLevels(d) {
  if (!d || !Array.isArray(d.lv)) return;
  const now = Date.now();
  d.lv.forEach((lv, i) => {
    const row = stack.querySelector(`.m[data-i="${i}"]`);
    if (!row) return;
    const sp = !!(d.sp && d.sp[i]);
    if (sp) lastSpoke.set(i, now);
    row.classList.toggle('speaking', sp);
    row.style.setProperty('--lv', sp ? Math.min(1, lv).toFixed(2) : 0);
    const a = row.querySelector('.av');
    if (a) a.style.transform = sp ? `scale(${1 + Math.min(lv, 1) * 0.07})` : '';
  });
  applySpeakingOnly();
}
function applySpeakingOnly() {
  const now = Date.now();
  stack.querySelectorAll('.m').forEach((row) => {
    const i = Number(row.dataset.i);
    const m = (state.members || [])[i] || {};
    const keep = !cfg.onlySpeaking || m.sharing || (m.me && (m.muted || m.deaf)) || now - (lastSpoke.get(i) || 0) < 2500;
    row.classList.toggle('idle', !keep);
  });
}

// Mitte: Anzeige wenn du dich stumm schaltest
function showHud(kind) {
  const map = {
    muted: ['off', P.micOff, 'Mikrofon aus', 'Strg+Shift+M'],
    unmuted: ['', P.mic, 'Mikrofon an', 'Strg+Shift+M'],
    deaf: ['off', P.headOff, 'Ton aus', 'Strg+Shift+D'],
    undeaf: ['', P.head, 'Ton an', 'Strg+Shift+D']
  }[kind];
  if (!map) return;
  hud.innerHTML = `<div class="hud glass ${map[0]}"><span class="hi">${svg(map[1])}</span><div>${map[2]}<small>${map[3]}</small></div></div>`;
  clearTimeout(showHud.t);
  showHud.t = setTimeout(() => { const h = hud.firstElementChild; if (h) { h.classList.add('out'); setTimeout(() => { if (h.parentNode) h.remove(); }, 380); } }, 1500);
}

function toast(html, { sys = false, durMs = 6000 } = {}) {
  if (!cfg.toasts) return;
  const el = document.createElement('div');
  el.className = 'toast' + (sys ? ' sys' : '');
  el.style.setProperty('--dur', durMs + 'ms');
  el.innerHTML = html + (sys ? '' : '<div class="t-bar"></div>');
  toasts.appendChild(el);
  while (toasts.children.length > 4) toasts.firstElementChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, durMs);
}

function onUpdate(d) {
  const next = d && d.room ? d : { room: null };
  const was = prevMembers;
  const sameRoom = state.room && next.room === state.room;
  state = next;
  if (next.room) {
    const ids = new Map((next.members || []).map((m) => [m.id, m]));
    if (was && sameRoom && cfg.events) {
      for (const [id, m] of ids) if (!was.has(id)) toast(`${av(m)}<div class="t-text">${nameHTML(m)} <b>ist beigetreten</b></div>`, { sys: true, durMs: 3500 });
      for (const [id, m] of was) if (!ids.has(id)) toast(`${av(m)}<div class="t-text">${nameHTML(m)} hat den Call verlassen</div>`, { sys: true, durMs: 3500 });
      for (const [id, m] of ids) { const o = was.get(id); if (o && !o.sharing && m.sharing && !m.me) toast(`${av(m)}<div class="t-text">${nameHTML(m)} <b>streamt jetzt</b></div>`, { sys: true, durMs: 4000 }); }
    }
    const meNow = (next.members || []).find((m) => m.me), meWas = was && [...was.values()].find((m) => m.me);
    if (meNow && meWas && sameRoom) {
      if (meNow.deaf !== meWas.deaf) showHud(meNow.deaf ? 'deaf' : 'undeaf');
      else if (meNow.muted !== meWas.muted) showHud(meNow.muted ? 'muted' : 'unmuted');
    }
    prevMembers = ids;
  } else prevMembers = null;
  render();
}

function onToast(t) {
  if (!t) return;
  toast(`${av({ avatar: t.avatar, name: t.name, ring: t.ring, rc: t.rc })}
    <div class="t-body"><div class="t-top">${nameHTML({ name: t.name, nameFx: t.nameFx }, 't-name')}${t.where ? `<span class="t-where">in ${esc(t.where)}</span>` : ''}</div><div class="t-text">${esc(t.text)}</div></div>`);
}

function onConfig(c) {
  c = c || {};
  cfg = Object.assign(cfg, {
    position: ['top-left', 'top-right', 'bottom-left', 'bottom-right'].includes(c.position) ? c.position : cfg.position,
    size: c.size || cfg.size,
    style: c.style === 'panel' ? 'panel' : 'chips',
    onlySpeaking: !!c.onlySpeaking,
    toasts: c.toasts !== false,
    events: c.events !== false
  });
  root.style.setProperty('--scale', { s: 0.85, m: 1, l: 1.2 }[cfg.size] || 1);
  root.style.setProperty('--op', Math.max(0.3, Math.min(1, Number(c.opacity) || 1)));
  render();
}

setInterval(() => {
  const t = $('t');
  if (t && state.room) t.textContent = dur(Date.now() - state.since);
  if (cfg.onlySpeaking) applySpeakingOnly();
}, 1000);

// ---------- Vorschau-Modus (in den Einstellungen, ohne echte Verbindung) ----------
function demo() {
  const q = new URLSearchParams(location.hash.slice(1));
  const dot = (c) => `data:image/svg+xml;base64,${btoa(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset="1" stop-color="${c[1]}"/></linearGradient></defs><rect width="64" height="64" fill="url(#g)"/></svg>`)}`;
  document.documentElement.style.background = 'transparent';
  const mem = [
    { id: 'a', name: q.get('me') || 'Du', me: true, muted: false, deaf: false, sharing: q.get('live') === '1', initials: 'DU', nameFx: q.get('fx') ? { s: q.get('fx'), c1: '#ffffff', c2: '#888888' } : null },
    { id: 'b', name: 'Anton', initials: 'AN', nameFx: { s: 'fire' }, ring: 'fire' },
    { id: 'c', name: 'Mira', initials: 'MI', nameFx: { s: 'neon', c1: '#ff4dd8' } },
    { id: 'd', name: 'Luca', initials: 'LU', muted: true }
  ];
  onConfig({ position: q.get('pos'), size: q.get('size'), style: q.get('style'), onlySpeaking: q.get('only') === '1', opacity: Number(q.get('op') || 1), toasts: true, events: true });
  onUpdate({ room: 'Zocken heute', since: Date.now() - 754000, e2e: true, members: mem });
  stats = { ping: 23, live: mem[0].sharing ? '1920×1080 • 60 FPS • 8.4 Mbit/s' : null, viewing: [] };
  for (let i = 0; i < 25; i++) fpsHist.push(58 + Math.round(Math.random() * 2));
  renderStats();
  let tk = 0;
  setInterval(() => {
    tk++;
    const s1 = Math.sin(tk / 4) > 0.1, s2 = Math.sin(tk / 6 + 2) > 0.5;
    applyLevels({ lv: [0, s1 ? 0.4 + Math.random() * 0.6 : 0, s2 ? 0.3 + Math.random() * 0.5 : 0, 0], sp: [0, s1 ? 1 : 0, s2 ? 1 : 0, 0] });
  }, 90);
  const msgs = [['Anton', 'Bro komm in den Call, wir starten gleich 🔥', 'fire'], ['Mira', 'bin in 5 min da', 'neon']];
  let k = 0;
  setTimeout(function loop() { const m = msgs[k++ % msgs.length]; onToast({ name: m[0], text: m[1], nameFx: { s: m[2], c1: '#ff4dd8' } }); setTimeout(loop, 5200); }, 1200);
  setInterval(() => { stats.ping = 18 + Math.round(Math.random() * 10); if (stats.live) stats.live = `1920×1080 • ${58 + Math.round(Math.random() * 2)} FPS • 8.${Math.round(Math.random() * 9)} Mbit/s`; renderStats(); }, 1000);
}

if (window.api && !location.hash.includes('demo')) {
  window.api.on('overlay-update', onUpdate);
  window.api.on('overlay-stats', (d) => { stats = d || {}; renderStats(); });
  window.api.on('overlay-levels', applyLevels);
  window.api.on('overlay-config', onConfig);
  window.api.on('overlay-toast', onToast);
  render();
} else demo();
