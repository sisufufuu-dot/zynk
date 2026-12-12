/* Zynk – App-Logik
 * Chat, Freunde, Server, Sprachchat und Bildschirmübertragung direkt von PC zu PC (WebRTC).
 * powered by Siad & Anton
 */
'use strict';

// =====================================================================
//  Helfer
// =====================================================================
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
const isHex = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
const isImg = (v, max) => typeof v === 'string' && /^data:image\/(png|jpe?g|gif|webp);base64,/.test(v) && v.length <= max;
const initials = (n) => (String(n || '?').trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2) || '?').toUpperCase();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function hashColor(s) {
  let h = 0;
  for (const ch of String(s || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const palette = ['#3a3a40', '#4a4a52', '#2e2e34', '#55555e', '#404047', '#34343a', '#5e5e66', '#46464d', '#38383e'];
  return palette[h % palette.length];
}

function fmtText(text) {
  let s = esc(text);
  s = s.replace(/```([\s\S]+?)```/g, '<pre>$1</pre>');
  s = s.replace(/`([^`\n]+)`/g, '<code>$1</code>');
  s = s.replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>');
  s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<i>$2</i>');
  s = s.replace(/~~([^~\n]+)~~/g, '<s>$1</s>');
  s = s.replace(/(https?:\/\/[^\s<]+[^\s<.,!?)])/g, '<a href="$1" target="_blank">$1</a>');
  return s.replace(/\n/g, '<br>');
}

function timeStr(ts) {
  const d = new Date(ts);
  return d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
}
function dayStr(ts) {
  const d = new Date(ts);
  const today = new Date();
  const y = new Date(); y.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Heute';
  if (d.toDateString() === y.toDateString()) return 'Gestern';
  return d.toLocaleDateString('de-DE', { day: '2-digit', month: 'long', year: 'numeric' });
}
function durStr(ms) {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(r).padStart(2, '0');
}

// ---------- Bild-Cache: data:-URLs werden einmal in Blob-URLs umgewandelt (viel schneller im DOM) ----------
const blobCache = new Map();
function imgURL(d) {
  if (!d || typeof d !== 'string') return '';
  if (!d.startsWith('data:')) return d;
  let u = blobCache.get(d);
  if (u) return u;
  try {
    const comma = d.indexOf(',');
    const mime = /data:([^;,]+)/.exec(d)[1];
    const bin = atob(d.slice(comma + 1));
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    u = URL.createObjectURL(new Blob([arr], { type: mime }));
  } catch (_) { u = d; }
  blobCache.set(d, u);
  return u;
}
function hashStr(str) {
  let h = 2166136261 >>> 0;
  const step = Math.max(1, Math.floor(str.length / 4000));
  for (let i = 0; i < str.length; i += step) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return (h >>> 0).toString(36) + '.' + str.length.toString(36);
}

// ---------- Icons ----------
const ICON_PATHS = {
  mic: '<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z"/><path d="M19 11a7 7 0 0 1-14 0M12 18v3"/>',
  micOff: '<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z"/><path d="M19 11a7 7 0 0 1-14 0M12 18v3"/><path d="M3 3l18 18" class="slash"/>',
  head: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="7" rx="1.5"/><rect x="17" y="14" width="4" height="7" rx="1.5"/>',
  headOff: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="7" rx="1.5"/><rect x="17" y="14" width="4" height="7" rx="1.5"/><path d="M3 3l18 18" class="slash"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
  hangup: '<g transform="rotate(135 12 12)"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></g>',
  screen: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
  screenOff: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/><path d="M3 3l18 18" class="slash"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  hash: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>',
  speaker: '<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  userPlus: '<path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><path d="M20 8v6M23 11h-6"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
  send: '<path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7z"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  crown: '<path d="m2 18 3-11 5 5 2-7 2 7 5-5 3 11z"/>',
  edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  full: '<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  more: '<circle cx="12" cy="5" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="12" cy="19" r="1.4"/>',
  trash: '<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>',
  layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  signal: '<path d="M2 20h.01M7 20v-4M12 20v-8M17 20V8M22 4v16"/>',
  palette: '<circle cx="13.5" cy="6.5" r="1.5"/><circle cx="17.5" cy="10.5" r="1.5"/><circle cx="8.5" cy="7.5" r="1.5"/><circle cx="6.5" cy="12.5" r="1.5"/><path d="M12 2a10 10 0 0 0 0 20c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1.1.9-2 2-2h2.3A5.7 5.7 0 0 0 22 9.7C22 5.4 17.5 2 12 2z"/>',
  music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  play: '<path d="M7 4.5v15l12.5-7.5z" fill="currentColor" stroke="none"/>',
  pause: '<rect x="6" y="4.5" width="4" height="15" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="4.5" width="4" height="15" rx="1" fill="currentColor" stroke="none"/>',
  smile: '<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><path d="M9 9h.01M15 9h.01"/>',
  pad: '<path d="M6 11h4M8 9v4M15 12h.01M18 10h.01"/><path d="M17.3 5H6.7a4 4 0 0 0-4 3.6L2 15.4A3 3 0 0 0 5 19c1 0 1.9-.5 2.5-1.3L9 16h6l1.5 1.7c.6.8 1.5 1.3 2.5 1.3a3 3 0 0 0 3-3.6l-.7-6.8A4 4 0 0 0 17.3 5z"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
  clip: '<path d="M21.4 11.1 12.2 20.3a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/>',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>'
};
const LOGO = (size = 20) => `<svg width="${size}" height="${size}" viewBox="0 0 64 64"><defs><linearGradient id="zgz${size}" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#cdcdd4"/><stop offset=".7" stop-color="#8c8c96"/><stop offset="1" stop-color="#ececf0"/></linearGradient><linearGradient id="zgr${size}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7a7a82"/><stop offset=".5" stop-color="#28282e"/><stop offset="1" stop-color="#96969e"/></linearGradient></defs><rect x="2.5" y="2.5" width="59" height="59" rx="16" fill="#0d0d10" stroke="url(#zgr${size})" stroke-width="2"/><path d="M17.5 15.3h30v6L29.5 33.3h12L23.5 50.3l4-12h-11v-5l17-12h-16z" fill="url(#zgz${size})"/></svg>`;
const I = (name, size = 20) => `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON_PATHS[name] || ''}</svg>`;

// =====================================================================
//  Speicher
// =====================================================================
const DB = (window.api && window.api.loadAll()) || {};
const saveTimers = {};
function load(k, d) { return Object.prototype.hasOwnProperty.call(DB, k) && DB[k] !== null ? DB[k] : d; }
function save(k, v) {
  DB[k] = v;
  clearTimeout(saveTimers[k]);
  saveTimers[k] = setTimeout(() => window.api.save(k, DB[k]), 250);
}

let me = load('me', null);
let friends = load('friends', {});     // id -> { since }
let pending = load('pending', {});     // eingehende Anfragen: id -> { ts }
let outgoing = load('outgoing', {});   // ausgehende Anfragen: id -> ts
let people = load('people', {});       // bekannte Profile: id -> profile
let groups = load('groups', {});       // Server: id -> group
let unread = load('unread', {});       // chatKey -> Anzahl
let outbox = load('outbox', []);       // noch nicht bestätigte Nachrichten
let settings = Object.assign({
  sounds: true, notify: true, micId: '', outId: '', echo: true, noise: true,
  quality: '1080p60', hint: 'motion', shareAudio: true,
  overlay: true, overlayPos: 'top-left', overlayToasts: true, overlaySize: 'm', overlayOpacity: 1, overlayStyle: 'chips', overlayOnly: false, overlayEvents: true, threshold: 0.035,
  msgSound: 'zynk', ringtone: 'zynk', bg: 'stars', bgDim: 0.2, bgBlur: 0, bgAnim: true,
  showActivity: true, customGames: []
}, load('settings', {}));

const STATUS = {
  online: { label: 'Online', color: 'var(--online)' },
  idle: { label: 'Abwesend', color: 'var(--idle)' },
  dnd: { label: 'Bitte nicht stören', color: 'var(--dnd)' },
  invisible: { label: 'Unsichtbar', color: 'var(--offline)' },
  offline: { label: 'Offline', color: 'var(--offline)' }
};

const QUALITIES = {
  '720p30': { w: 1280, h: 720, fps: 30, br: 3500000, label: '720p • 30 FPS' },
  '1080p30': { w: 1920, h: 1080, fps: 30, br: 6000000, label: '1080p • 30 FPS' },
  '1080p60': { w: 1920, h: 1080, fps: 60, br: 10000000, label: '1080p • 60 FPS' },
  '1440p60': { w: 2560, h: 1440, fps: 60, br: 16000000, label: '1440p • 60 FPS' }
};

function person(id) {
  if (id === me.id) return me;
  return people[id] || { id, name: 'Unbekannt' };
}
function nameOf(id) { return person(id).name || 'Unbekannt'; }

// =====================================================================
//  Sounds
// =====================================================================
let actx = null;
function ac() {
  if (!actx) actx = new AudioContext();
  if (actx.state === 'suspended') actx.resume().catch(() => {});
  return actx;
}
function tone(freqs, dur = 0.12, type = 'sine', vol = 0.15, gap = 0.09) {
  const ctx = ac();
  let t = ctx.currentTime + 0.01;
  for (const f of freqs) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.03);
    t += gap;
  }
}
// Effekt-Bus: Kompressor + leichtes Echo für einen satten Klang
let fxBus = null;
function bus() {
  const ctx = ac();
  if (fxBus) return fxBus;
  const out = ctx.createGain();
  out.gain.value = 0.9;
  const comp = ctx.createDynamicsCompressor();
  const delay = ctx.createDelay(1);
  delay.delayTime.value = 0.19;
  const fb = ctx.createGain();
  fb.gain.value = 0.26;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 3000;
  const wet = ctx.createGain();
  wet.gain.value = 0.3;
  out.connect(comp);
  out.connect(delay);
  delay.connect(lp);
  lp.connect(fb);
  fb.connect(delay);
  lp.connect(wet);
  wet.connect(comp);
  comp.connect(ctx.destination);
  fxBus = out;
  return out;
}
function bell(f, t, d = 1.2, vol = 0.12, ratio = 3.5, idx = 2.2) {
  const ctx = ac();
  const car = ctx.createOscillator(), mod = ctx.createOscillator(), mg = ctx.createGain(), g = ctx.createGain();
  car.frequency.value = f;
  mod.frequency.value = f * ratio;
  mg.gain.setValueAtTime(f * idx, t);
  mg.gain.exponentialRampToValueAtTime(Math.max(1, f * 0.05), t + d);
  mod.connect(mg).connect(car.frequency);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  car.connect(g).connect(bus());
  car.start(t); mod.start(t);
  car.stop(t + d + 0.05); mod.stop(t + d + 0.05);
}
function blip(f, t, d = 0.15, vol = 0.12, type = 'sine', f2 = null) {
  const ctx = ac();
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d * 0.8);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g).connect(bus());
  o.start(t);
  o.stop(t + d + 0.03);
}
function padChord(freqs, t, d, vol) {
  const ctx = ac();
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1400;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.25);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  lp.connect(g).connect(bus());
  for (const f of freqs) for (const det of [-7, 7]) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = f;
    o.detune.value = det;
    o.connect(lp);
    o.start(t);
    o.stop(t + d + 0.05);
  }
}
const MSG_SOUNDS = {
  zynk: { label: 'Zynk', play: (t) => { blip(1318, t, 0.08, 0.08, 'triangle'); bell(1760, t + 0.07, 0.55, 0.07, 2, 1.2); } },
  pop: { label: 'Pop', play: (t) => blip(880, t, 0.12, 0.18, 'sine', 360) },
  glas: { label: 'Glas', play: (t) => { bell(2093, t, 0.9, 0.07, 3.01, 1.5); bell(2637, t + 0.05, 0.8, 0.05, 3.01, 1.2); } },
  blubb: { label: 'Blubb', play: (t) => { blip(300, t, 0.1, 0.15, 'sine', 900); blip(420, t + 0.09, 0.1, 0.12, 'sine', 1200); } },
  ding: { label: 'Ding', play: (t) => bell(1046, t, 1.1, 0.1, 1.41, 2) },
  soft: { label: 'Sanft', play: (t) => { blip(660, t, 0.3, 0.07); blip(990, t + 0.07, 0.35, 0.05); } },
  off: { label: 'Aus', play: () => {} }
};
const RINGTONES = {
  zynk: { label: 'Zynk', play: (t) => [659, 784, 988, 1319, 988, 1319].forEach((f, i) => bell(f, t + i * 0.13, 0.7, 0.085, 2, 1.4)) },
  night: { label: 'Nachthimmel', play: (t) => { padChord([220, 277, 330], t, 1.7, 0.035); [880, 1109, 1319, 1760].forEach((f, i) => bell(f, t + 0.1 + i * 0.18, 1.0, 0.06, 3.5, 1.5)); } },
  pulse: { label: 'Puls', play: (t) => { for (let i = 0; i < 4; i++) blip(523, t + i * 0.15, 0.1, 0.09, 'square'); blip(784, t + 0.7, 0.35, 0.08, 'triangle'); } },
  chill: { label: 'Chill', play: (t) => [523, 659, 784, 659].forEach((f, i) => { bell(f, t + i * 0.28, 1.2, 0.07, 1, 0.6); }) },
  classic: { label: 'Klassisch', play: (t) => { for (let k = 0; k < 2; k++) for (let i = 0; i < 9; i++) blip(i % 2 ? 480 : 620, t + k * 0.55 + i * 0.045, 0.05, 0.08); } }
};
const SFX = {
  msg: () => (MSG_SOUNDS[settings.msgSound] || MSG_SOUNDS.zynk).play(ac().currentTime + 0.02),
  ring: () => (RINGTONES[settings.ringtone] || RINGTONES.zynk).play(ac().currentTime + 0.02),
  join: () => { const t = ac().currentTime + 0.02; bell(659, t, 0.5, 0.07, 2, 1); bell(988, t + 0.09, 0.6, 0.07, 2, 1); },
  leave: () => { const t = ac().currentTime + 0.02; bell(988, t, 0.5, 0.07, 2, 1); bell(587, t + 0.09, 0.6, 0.07, 2, 1); },
  mute: () => blip(520, ac().currentTime + 0.01, 0.07, 0.06, 'triangle', 380),
  unmute: () => blip(420, ac().currentTime + 0.01, 0.07, 0.06, 'triangle', 640),
  req: () => { const t = ac().currentTime + 0.02; [784, 988, 1319].forEach((f, i) => bell(f, t + i * 0.08, 0.6, 0.06, 2, 1.2)); },
  live: () => { const t = ac().currentTime + 0.02; [440, 660, 880].forEach((f, i) => blip(f, t + i * 0.06, 0.12, 0.06, 'sawtooth')); }
};
function sfx(n, force) {
  if (!force && (!settings.sounds || me.status === 'dnd')) return;
  try { SFX[n](); } catch (_) {}
}

// =====================================================================
//  Netzwerk (PeerJS / WebRTC)
// =====================================================================
const PeerCtor = window.Peer || (window.peerjs && window.peerjs.Peer);
let peer = null;
let netState = 'offline';
let netMsg = '';
const connSets = new Map();   // peerId -> Set(DataConnection)
const connecting = new Map(); // peerId -> ts
let restartTimer = null;

function setNet(state, msg = '') {
  netState = state;
  netMsg = msg;
  const el = $('#net-status');
  if (!el) return;
  const txt = { online: 'Online • P2P', reconnecting: 'Verbinde neu…', offline: 'Offline', error: 'Fehler' }[state] || state;
  el.className = 'net-status ' + state;
  el.textContent = msg ? txt + ' – ' + msg : txt;
}

function startPeer() {
  if (!PeerCtor) { setNet('error', 'PeerJS nicht geladen'); return; }
  setNet('reconnecting');
  peer = new PeerCtor(me.id, {
    debug: 1,
    pingInterval: 4000,
    config: {
      iceServers: [
        { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun2.l.google.com:19302'] },
        { urls: 'stun:stun.cloudflare.com:3478' },
        { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' }
      ],
      iceCandidatePoolSize: 4
    }
  });
  peer.on('open', () => { setNet('online'); connectAll(); renderAll(); });
  peer.on('connection', (c) => { if (c.metadata && c.metadata.ft) return serveFile(c); setupConn(c); });
  peer.on('call', onIncomingCall);
  peer.on('disconnected', () => {
    setNet('reconnecting');
    setTimeout(() => { if (peer && !peer.destroyed && peer.disconnected) { try { peer.reconnect(); } catch (_) { scheduleRestart(); } } }, 3000);
  });
  peer.on('close', () => scheduleRestart());
  peer.on('error', (err) => {
    const t = err && err.type;
    if (t === 'peer-unavailable') {
      const m = /peer (\S+)/i.exec(err.message || '');
      if (m) connecting.delete(m[1]);
      return;
    }
    if (t === 'unavailable-id') { setNet('error', 'Deine ID ist schon online (läuft die App zweimal?)'); scheduleRestart(10000); return; }
    if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(t)) { setNet('reconnecting'); scheduleRestart(5000); return; }
    console.warn('Peer-Fehler', err);
  });
}
function scheduleRestart(ms = 4000) {
  if (restartTimer) return;
  restartTimer = setTimeout(() => {
    restartTimer = null;
    try { peer && peer.destroy(); } catch (_) {}
    peer = null;
    for (const id of Array.from(connSets.keys())) { connSets.delete(id); onPeerGone(id); }
    connecting.clear();
    startPeer();
  }, ms);
}

function getConn(id) {
  const set = connSets.get(id);
  if (!set) return null;
  for (const c of set) if (c.open) return c;
  return null;
}
function isConnected(id) { return !!getConn(id); }
function isOnline(id) {
  if (id === me.id) return me.status !== 'invisible';
  return isConnected(id) && person(id).status !== 'invisible';
}
function statusOf(id) {
  if (id === me.id) return me.status;
  if (!isOnline(id)) return 'offline';
  return person(id).status || 'online';
}

function send(id, msg) {
  const c = getConn(id);
  if (!c) return false;
  try { rawSend(c, msg); return true; } catch (e) { console.warn('Senden fehlgeschlagen', e); return false; }
}

function connectTo(id) {
  if (!peer || !peer.open || id === me.id || !/^zynk-[a-z0-9]{6,24}$/.test(id)) return;
  if (getConn(id)) return;
  const t = connecting.get(id);
  if (t && Date.now() - t < 9000) return;
  connecting.set(id, Date.now());
  try {
    const c = peer.connect(id, { reliable: true, serialization: 'json', metadata: { from: me.id } });
    if (c) setupConn(c);
  } catch (e) { console.warn(e); }
}

function wantedPeers() {
  const s = new Set([...Object.keys(friends), ...Object.keys(outgoing), ...Object.keys(pending)]);
  for (const g of Object.values(groups)) for (const m of g.members) s.add(m);
  for (const e of outbox) s.add(e.to);
  for (const r of relayBox) s.add(r.to);
  for (const d of relayDone) s.add(d.origin);
  s.delete(me.id);
  return s;
}
function connectAll() { for (const id of wantedPeers()) connectTo(id); }

// ---------- Verbindung: Warteschlange, Aufteilen großer Daten, Heartbeat ----------
const chunkBuf = new Map();
const peerRTT = new Map();
function connInit(c) { return (c.metadata && c.metadata.from) || null; }

function enqueue(c, obj, lo) {
  if (!c._hi) { c._hi = []; c._lo = []; }
  (lo ? c._lo : c._hi).push(obj);
  pump(c);
}
function pump(c) {
  if (c._pumping) return;
  c._pumping = true;
  const step = () => {
    if (!c.open) { c._pumping = false; return; }
    const dc = c.dataChannel;
    let n = 0;
    while ((c._hi.length || c._lo.length) && (!dc || dc.bufferedAmount < 256 * 1024) && n < 40) {
      const o = c._hi.length ? c._hi.shift() : c._lo.shift();
      try { c.send(o); } catch (e) { console.warn('Senden', e); }
      n++;
    }
    if (c._hi.length || c._lo.length) setTimeout(step, 15);
    else c._pumping = false;
  };
  step();
}
const enc = new TextEncoder();
const dec = new TextDecoder();
function toB64(str) {
  const bytes = enc.encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
function fromB64(b) {
  const bin = atob(b);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return dec.decode(arr);
}
// PeerJS verwirft im JSON-Modus alles über ~16 KB -> große Nachrichten werden in Stücke geteilt
function rawSend(c, obj) {
  const str = JSON.stringify(obj);
  if (str.length * 3 < 15000 || enc.encode(str).length < 15000) { enqueue(c, obj, false); return; }
  const b = toB64(str);
  const id = uid();
  const n = Math.ceil(b.length / 12000);
  for (let i = 0; i < n; i++) enqueue(c, { t: 'chunk', id, i, n, d: b.slice(i * 12000, (i + 1) * 12000) }, true);
}
function onChunk(from, m) {
  if (typeof m.id !== 'string' || !(m.n > 0 && m.n <= 900) || !(m.i >= 0 && m.i < m.n) || typeof m.d !== 'string') return;
  const k = from + '|' + m.id;
  let b = chunkBuf.get(k);
  if (!b) { b = { n: m.n, parts: new Array(m.n), got: 0, ts: Date.now() }; chunkBuf.set(k, b); }
  if (b.parts[m.i] === undefined) { b.parts[m.i] = m.d; b.got++; }
  if (b.got === b.n) {
    chunkBuf.delete(k);
    let obj;
    try { obj = JSON.parse(fromB64(b.parts.join(''))); } catch (_) { return; }
    if (obj && obj.t !== 'chunk') handle(from, obj);
  }
}
setInterval(() => { const now = Date.now(); for (const [k, b] of chunkBuf) if (now - b.ts > 90000) chunkBuf.delete(k); }, 30000);

function setupConn(c) {
  c.on('open', () => {
    connecting.delete(c.peer);
    if (isBanned(c.peer) || isBlocked(c.peer)) { try { c.close(); } catch (_) {} return; }
    c._last = Date.now();
    if (!connSets.has(c.peer)) connSets.set(c.peer, new Set());
    const set = connSets.get(c.peer);
    const others = Array.from(set).filter((x) => x.open && x !== c);
    set.add(c);
    // Doppelte Verbindungen aufräumen: die Verbindung der kleineren ID gewinnt
    if (others.length) {
      const winner = me.id < c.peer ? me.id : c.peer;
      const all = [c, ...others];
      const keep = all.find((x) => connInit(x) === winner) || c;
      for (const x of all) if (x !== keep) setTimeout(() => { try { x.close(); } catch (_) {} }, 1500);
    }
    try {
      rawSend(c, { t: 'hello', profile: publicProfile(), request: !!outgoing[c.peer], known: !!friends[c.peer], iv: myImgVer() });
    } catch (_) {}
    authOnOpen(c);
    if (!others.length) {
      flushOutbox(c.peer);
      deliverRelayed(c.peer);
      shareOwnerCmds(c.peer);
      flushRelayDone(c.peer);
      syncGroupsWith(c.peer);
      if (room && roomPeers(room.key).includes(c.peer)) send(c.peer, { t: 'call-join', room: room.key, state: myCallState() });
    }
    renderAll();
  });
  c.on('data', (d) => {
    c._last = Date.now();
    if (!d || typeof d !== 'object') return;
    try {
      if (!floodCheck(c, d.t === 'chunk')) return;
      if (d.t === 'auth-chal') { authOnChal(c, d); return; }
      if (d.t === 'auth-resp') { authOnResp(c, d); return; }
      if (d.t === 'ping') { enqueue(c, { t: 'pong', ts: d.ts }, false); return; }
      if (d.t === 'pong') { if (typeof d.ts === 'number') peerRTT.set(c.peer, Date.now() - d.ts); return; }
      if (d.t === 'chunk') { onChunk(c.peer, d); return; }
      handle(c.peer, d);
    } catch (e) { console.error('Fehler bei Nachricht', e); }
  });
  c.on('close', () => {
    connecting.delete(c.peer);
    const set = connSets.get(c.peer);
    if (set) {
      set.delete(c);
      if (!Array.from(set).some((x) => x.open)) { connSets.delete(c.peer); if (authState.get(c.peer) !== 'bad') authState.delete(c.peer); onPeerGone(c.peer); setTimeout(() => connectTo(c.peer), 800); }
    }
    renderAll();
  });
  c.on('error', () => {});
}

// Heartbeat: tote Verbindungen schnell erkennen und neu aufbauen
setInterval(() => {
  const now = Date.now();
  for (const [id, set] of connSets) {
    for (const c of set) {
      if (!c.open) continue;
      if (now - (c._last || now) > 15000) { try { c.close(); } catch (_) {} continue; }
      enqueue(c, { t: 'ping', ts: now }, false);
    }
  }
}, 4000);
window.addEventListener('online', () => { if (peer && (peer.disconnected || peer.destroyed)) scheduleRestart(500); connectAll(); });

let _imgVer = null, _imgVerKey = null;
function myImgVer() {
  const k = (me.avatar || '').length + ':' + (me.banner || '').length + ':' + (me.avatar || '').slice(-40) + (me.banner || '').slice(-40);
  if (k !== _imgVerKey) { _imgVerKey = k; _imgVer = hashStr((me.avatar || '') + '|' + (me.banner || '')); }
  return _imgVer;
}
function sendImages(id) {
  send(id, { t: 'pimg', avatar: me.avatar || null, iv: myImgVer() });
  send(id, { t: 'pimg', banner: me.banner || null, iv: myImgVer() });
}

function onPeerGone(id) {
  for (const map of roomPresence.values()) map.delete(id);
  for (const k of Object.keys(typing)) delete typing[k][id];
  if (room && members.has(id)) removeMember(id);
  if (ringing && ringing.from === id) stopRinging();
}

function publicProfile() {
  return {
    id: me.id, name: me.name, bio: me.bio || '', customStatus: me.customStatus || '',
    status: me.status, accent: me.accent, bannerColor: me.bannerColor, since: me.since,
    activity: settings.showActivity && me.activity ? me.activity : null,
    ek: myKeys ? myKeys.pub : null,
    sk: myKeys ? myKeys.spub : null,
    ver: APP_VER,
    kid: license ? license.kid : null,
    listening: settings.spotify !== false && settings.showActivity ? cleanListening(me.listening) : null,
    nameFx: cleanNameFx(me.nameFx),
    profileFx: cleanProfileFx(me.profileFx)
  };
}
function cleanActivity(a) {
  if (!a || typeof a !== 'object' || typeof a.name !== 'string' || !a.name.trim()) return null;
  return { name: a.name.slice(0, 60), since: typeof a.since === 'number' ? Math.min(a.since, Date.now()) : Date.now() };
}
function activityOf(id) {
  if (id === me.id) return settings.showActivity ? me.activity : null;
  if (!isOnline(id)) return null;
  return person(id).activity || null;
}
function sinceStr(ts) {
  const m = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (m < 1) return 'gerade gestartet';
  if (m < 60) return `seit ${m} Min.`;
  const h = Math.floor(m / 60);
  return `seit ${h} Std.${m % 60 ? ' ' + (m % 60) + ' Min.' : ''}`;
}
function subLine(id) {
  const a = activityOf(id);
  if (a) return `<span class="playing">${I('pad', 13)} Spielt <b>${esc(a.name)}</b></span>`;
  const l = listeningOf(id);
  if (l) return `<span class="playing sp">${SPOTIFY_SVG(12)} Hört <b>${esc(l.title)}</b></span>`;
  const p = person(id);
  return esc(p.customStatus || STATUS[statusOf(id)].label);
}
function setActivity(a) {
  a = cleanActivity(a);
  const prev = me.activity ? me.activity.name : null;
  if ((a ? a.name : null) === prev) return;
  me.activity = a;
  save('me', me);
  broadcastProfile();
  renderAll();
}
function cleanProfile(p, from) {
  if (!p || typeof p !== 'object') return null;
  const old = people[from] || {};
  return pinKeys(from, {
    id: from,
    name: str(p.name, 32).trim() || 'Unbekannt',
    bio: str(p.bio, 300),
    customStatus: str(p.customStatus, 80),
    status: ['online', 'idle', 'dnd', 'invisible'].includes(p.status) ? p.status : 'online',
    accent: isHex(p.accent) ? p.accent : hashColor(from),
    bannerColor: isHex(p.bannerColor) ? p.bannerColor : '#1c1c20',
    since: typeof p.since === 'number' ? p.since : Date.now(),
    activity: cleanActivity(p.activity),
    ver: str(p.ver, 12),
    kid: Number.isInteger(p.kid) && p.kid > 0 && p.kid <= 100000 ? p.kid : null,
    listening: cleanListening(p.listening),
    nameFx: cleanNameFx(p.nameFx),
    profileFx: cleanProfileFx(p.profileFx),
    avatar: old.avatar || null,
    banner: old.banner || null
  }, p);
}
function broadcastProfile() {
  for (const id of connSets.keys()) send(id, { t: 'profile', profile: publicProfile(), iv: myImgVer() });
}
function broadcastImages() { broadcastProfile(); }

// ---------- Ausgangskorb (Nachrichten kommen an, sobald beide online sind) ----------
function wire(p) {
  if (!p.imgRef && !p.audRef) return p;
  const o = Object.assign({}, p);
  if (p.imgRef) { o.img = load('img:' + p.imgRef, null); delete o.imgRef; }
  if (p.audRef) { o.voice = Object.assign({}, p.voice, { data: load('aud:' + p.audRef, null) }); delete o.audRef; }
  return o;
}
function queue(to, payload) {
  payload.ack = true;
  if (!payload.id) payload.id = uid();
  if (typeof payload.img === 'string' && payload.img.startsWith('data:')) {
    if (!DB['img:' + payload.id]) save('img:' + payload.id, payload.img);
    delete payload.img;
    payload.imgRef = payload.id;
  }
  if (payload.voice && typeof payload.voice.data === 'string') {
    if (!DB['aud:' + payload.id]) save('aud:' + payload.id, payload.voice.data);
    payload.voice = { dur: payload.voice.dur, peaks: payload.voice.peaks };
    payload.audRef = payload.id;
  }
  const e = { to, payload, ts: Date.now(), sent: 0 };
  outbox.push(e);
  save('outbox', outbox);
  if (send(to, wire(payload))) e.sent = Date.now();
  else connectTo(to);
}
// Unbestätigte Nachrichten regelmäßig erneut senden (bis der Empfänger sie bestätigt)
setInterval(() => {
  const now = Date.now();
  for (const e of outbox) {
    if (now - (e.sent || 0) < 5000) continue;
    if (isConnected(e.to)) { if (send(e.to, wire(e.payload))) e.sent = now; }
    else {
      connectTo(e.to);
      if (now - e.ts > 6000 && RELAYABLE.has(e.payload.t)) tryRelay(e);
    }
  }
}, 2500);
function flushOutbox(to) {
  const cutoff = Date.now() - 30 * 864e5;
  const before = outbox.length;
  outbox = outbox.filter((e) => e.ts > cutoff);
  if (outbox.length !== before) save('outbox', outbox);
  for (const e of outbox) if (e.to === to) { if (send(to, wire(e.payload))) e.sent = Date.now(); }
}
function onAck(from, id) {
  const before = outbox.length;
  outbox = outbox.filter((e) => !(e.to === from && e.payload.id === id));
  if (outbox.length !== before) save('outbox', outbox);
  const key = 'dm:' + from;
  const arr = DB['chat:' + key];
  if (arr) {
    for (let i = arr.length - 1; i >= 0 && i >= arr.length - 400; i--) {
      const m = arr[i];
      if (m.id !== id) continue;
      if (m.pending) { m.pending = false; save('chat:' + key, arr); chatVer[key] = (chatVer[key] || 0) + 1; if (currentChatKey() === key) renderMessages(false); }
      break;
    }
  }
}

// =====================================================================
//  Protokoll
// =====================================================================
const typing = {}; // chatKey -> { peerId: ts }

function handle(from, m, trusted) {
  if (!m || typeof m !== 'object' || typeof m.t !== 'string') return;
  if (m.t !== 'owner' && (isBanned(from) || isBlocked(from))) return;
  if (!trusted && !authGate(from, m)) return;
  switch (m.t) {
    case 'hello': {
      if (m.known && wantRestore()) send(from, { t: 'bk-get' });
      const p = cleanProfile(m.profile, from);
      if (!p) return;
      p.iv = (people[from] && people[from].iv) || null;
      people[from] = p;
      save('people', people);
      peopleVer++;
      if (m.iv && m.iv !== p.iv) send(from, { t: 'get-img' });
      if (m.request && !friends[from] && settings.allowRequests === false) {
        // Anfragen sind ausgeschaltet
      } else if (m.request && !friends[from]) {
        if (outgoing[from]) { makeFriend(from); send(from, { t: 'accept' }); }
        else if (!pending[from]) {
          pending[from] = { ts: Date.now() };
          save('pending', pending);
          toast(`${p.name} möchte mit dir befreundet sein`, 'req');
          sfx('req');
          notify('Freundschaftsanfrage', `${p.name} möchte mit dir befreundet sein`, null, 'friends');
        }
      } else if (m.request && friends[from]) {
        send(from, { t: 'accept' });
      } else if (m.known && outgoing[from]) {
        makeFriend(from);
      }
      renderAll();
      break;
    }
    case 'get-img':
      sendImages(from);
      break;
    case 'profile': {
      const p = cleanProfile(m.profile, from);
      if (!p) return;
      p.iv = (people[from] && people[from].iv) || null;
      if (m.iv && m.iv !== p.iv) send(from, { t: 'get-img' });
      people[from] = p;
      save('people', people);
      peopleVer++;
      renderAll();
      syncOverlay(true);
      break;
    }
    case 'pimg': {
      if (!people[from]) return;
      if ('avatar' in m && (m.avatar === null || isImg(m.avatar, 220000))) people[from].avatar = m.avatar;
      if ('banner' in m && (m.banner === null || isImg(m.banner, 230000))) people[from].banner = m.banner;
      if ('banner' in m && typeof m.iv === 'string') people[from].iv = m.iv.slice(0, 40);
      save('people', people);
      peopleVer++;
      syncOverlay(true);
      renderAll();
      break;
    }
    case 'accept':
      if (outgoing[from] || pending[from]) makeFriend(from);
      break;
    case 'decline':
      if (outgoing[from]) { delete outgoing[from]; save('outgoing', outgoing); renderAll(); }
      break;
    case 'unfriend':
      if (friends[from]) { delete friends[from]; save('friends', friends); renderAll(); }
      break;
    case 'dm': {
      if (!friends[from]) return;
      const msg = cleanMsg(m, from);
      if (msg) receiveMsg('dm:' + from, msg);
      break;
    }
    case 'gmsg': {
      const g = groups[m.g];
      if (!g || !g.members.includes(from) || !g.channels.some((c) => c.id === m.c)) return;
      const msg = cleanMsg(m, from);
      if (msg) receiveMsg(`g:${g.id}:${m.c}`, msg);
      break;
    }
    case 'ack':
      onAck(from, m.id);
      break;
    case 'relay-put': onRelayPut(from, m); break;
    case 'call-fp': onCallFp(from, m); break;
    case 'moved': onMoved(from, m); break;
    case 'bk-put': onBackupPut(from, m); break;
    case 'bk-get': onBackupGet(from); break;
    case 'bk': onBackup(from, m); break;
    case 'sb': onSoundboard(from, m); break;
    case 'owner': onOwnerMsg(from, m); break;
    case 'census-r': onCensusReply(from, m); break;
    case 'relayed': onRelayed(from, m); break;
    case 'relay-ack': onRelayAck(from, m); break;
    case 'relay-done': onRelayDone(from, m); break;
    case 'mop': {
      const key = m.g ? `g:${m.g}:${m.c}` : 'dm:' + from;
      if (m.g) { const g = groups[m.g]; if (!g || !g.members.includes(from)) break; }
      else if (!friends[from]) break;
      const arr = DB['chat:' + key];
      if (!arr) break;
      const i = arr.findIndex((x) => x.id === m.mid);
      if (i < 0 || arr[i].from !== from) break;
      const msg = arr[i];
      if (m.op === 'del') {
        arr.splice(i, 1);
        if (msg.img === true) save('img:' + msg.id, null);
        if (msg.voice) save('aud:' + msg.id, null);
      } else if (m.op === 'edit') {
        const t = str(m.text, 4000);
        if (!t.trim()) break;
        msg.text = t;
        msg.edited = Date.now();
      } else break;
      save('chat:' + key, arr);
      chatVer[key] = (chatVer[key] || 0) + 1;
      if (currentChatKey() === key) renderMessages(false);
      break;
    }
    case 'typing': {
      const key = m.g ? `g:${m.g}:${m.c}` : 'dm:' + from;
      typing[key] = typing[key] || {};
      typing[key][from] = Date.now();
      renderTyping();
      setTimeout(renderTyping, 4200);
      break;
    }
    case 'gsync':
      mergeGroup(m.group, from);
      break;
    case 'call-join': onCallJoin(from, m.room, m.state); break;
    case 'call-here': onCallHere(from, m.room, m.state); break;
    case 'call-leave': onCallLeave(from, m.room); break;
    case 'call-state': onCallState(from, m.room, m.state); break;
    case 'call-decline':
      if (room && room.key === m.room && room.key.startsWith('dm:')) {
        toast(`${nameOf(from)} hat den Anruf abgelehnt`);
        if (members.size === 0) leaveRoom();
      }
      break;
  }
  if (m.ack && m.id) send(from, { t: 'ack', id: m.id });
}

function cleanVoice(v) {
  if (!v || typeof v !== 'object' || typeof v.data !== 'string' || !/^data:audio\/(webm|ogg|mp4|mpeg)[;,]/.test(v.data) || v.data.length > 2000000) return null;
  const dur = Number(v.dur);
  if (!(dur > 0 && dur <= 185)) return null;
  const peaks = Array.isArray(v.peaks) ? v.peaks.slice(0, 64).map((x) => clamp(Number(x) || 0, 0, 1)) : [];
  return { data: v.data, dur, peaks };
}
function cleanMsg(m, from) {
  const text = str(m.text, 4000);
  const img = isImg(m.img, 240000) ? m.img : null;
  const voice = cleanVoice(m.voice);
  const file = cleanFile(m.file);
  if (!text.trim() && !img && !voice && !file) return null;
  let ts = typeof m.ts === 'number' ? m.ts : Date.now();
  if (ts > Date.now() + 60000) ts = Date.now();
  const o = { id: str(m.id, 40) || uid(), from, text, img, voice, ts };
  if (file) o.file = file;
  return o;
}

// =====================================================================
//  Chats & Nachrichten
// =====================================================================
function chatMsgs(key) { return DB['chat:' + key] || []; }
function msgImg(m) {
  if (!m.img) return null;
  if (m.img === true) return load('img:' + m.id, null);
  return m.img;
}
function pushMsg(key, msg) {
  const arr = chatMsgs(key);
  if (arr.some((x) => x.id === msg.id)) return false;
  if (typeof msg.img === 'string' && msg.img.startsWith('data:')) {
    save('img:' + msg.id, msg.img);
    msg = Object.assign({}, msg, { img: true });
  }
  if (msg.voice && typeof msg.voice.data === 'string') {
    save('aud:' + msg.id, msg.voice.data);
    msg = Object.assign({}, msg, { voice: { dur: msg.voice.dur, peaks: msg.voice.peaks } });
  }
  arr.push(msg);
  if (arr.length > 1 && arr[arr.length - 2].ts > msg.ts) arr.sort((a, b) => a.ts - b.ts);
  if (arr.length > 3000) {
    for (const old of arr.splice(0, arr.length - 3000)) if (old.img === true) save('img:' + old.id, null);
  }
  save('chat:' + key, arr);
  chatVer[key] = (chatVer[key] || 0) + 1;
  return true;
}
function lastTs(key) { const a = chatMsgs(key); return a.length ? a[a.length - 1].ts : 0; }

function currentChatKey() {
  if (view.type === 'dm') return 'dm:' + view.peer;
  if (view.type === 'group') {
    const ch = channelOf(view.gid, view.cid);
    if (ch && ch.type === 'text') return `g:${view.gid}:${view.cid}`;
  }
  return null;
}

function receiveMsg(key, msg) {
  if (!pushMsg(key, msg)) return;
  if (typing[key]) delete typing[key][msg.from];
  const visible = currentChatKey() === key && document.hasFocus();
  if (!visible) {
    unread[key] = (unread[key] || 0) + 1;
    save('unread', unread);
  }
  if (!visible) {
    const where = key.startsWith('g:') ? chatTitle(key) : null;
    const body = msg.text ? msg.text.slice(0, 140) : msg.file ? '📎 ' + msg.file.name : msg.voice ? '🎤 Sprachnachricht' : '📷 Bild';
    sfx('msg');
    notify(where ? `${nameOf(msg.from)} (${where})` : nameOf(msg.from), body, person(msg.from).avatar, key);
    if (!document.hasFocus()) {
      window.api.overlayToast({ name: nameOf(msg.from), avatar: person(msg.from).avatar, accent: person(msg.from).accent, nameFx: person(msg.from).nameFx || null, ring: person(msg.from).profileFx ? person(msg.from).profileFx.r : null, rc: person(msg.from).profileFx ? person(msg.from).profileFx.c : null, where, text: body });
    }
  }
  if (currentChatKey() === key) renderMessages(false);
  renderRail();
  renderSidebar();
}

function chatTitle(key) {
  if (key.startsWith('dm:')) return nameOf(key.slice(3));
  const [, gid, cid] = key.split(':');
  const g = groups[gid];
  const ch = channelOf(gid, cid);
  return g ? `${g.name} • #${ch ? ch.name : '?'}` : '?';
}

function notify(title, body, icon, target) {
  if (!settings.notify || me.status === 'dnd') return;
  if (document.hasFocus() && target && currentChatKey() === target) return;
  window.api.notify({ title, body, icon: icon || null, target });
  window.api.flash();
}

let pendingImg = null;
const chatVer = {};
let msgLimit = 150;
let lastMsgSig = '';
let peopleVer = 0;
function sendChat() {
  const input = $('#input');
  if (!input) return;
  const text = input.value.replace(/\s+$/, '');
  if (!text.trim() && !pendingImg && !pendingFile) return;
  const id = uid();
  const ts = Date.now();
  const img = pendingImg;
  let file;
  if (pendingFile) {
    const fid = uid().replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0, 24) + Math.random().toString(36).slice(2, 8);
    myFiles[fid] = { path: pendingFile.path, name: pendingFile.name, size: pendingFile.size, ts };
    save('myfiles', myFiles);
    file = { fid, name: pendingFile.name, size: pendingFile.size };
  }
  const extra = file ? { file } : {};
  if (view.type === 'dm') {
    if (!friends[view.peer]) return toast('Ihr seid keine Freunde mehr');
    pushMsg('dm:' + view.peer, Object.assign({ id, from: me.id, text, img, ts, pending: true }, extra));
    queue(view.peer, Object.assign({ t: 'dm', id, text, img, ts }, extra));
  } else if (view.type === 'group') {
    const g = groups[view.gid];
    if (!g) return;
    pushMsg(`g:${g.id}:${view.cid}`, Object.assign({ id, from: me.id, text, img, ts }, extra));
    for (const mid of g.members) if (mid !== me.id) queue(mid, Object.assign({ t: 'gmsg', g: g.id, c: view.cid, id, text, img, ts }, extra));
  }
  pendingFile = null;
  input.value = '';
  autoGrow(input);
  pendingImg = null;
  renderAttachPreview();
  renderMessages(true);
  renderSidebar();
}

let lastTypingSent = 0;
function sendTyping() {
  if (Date.now() - lastTypingSent < 2500) return;
  lastTypingSent = Date.now();
  if (view.type === 'dm') send(view.peer, { t: 'typing' });
  else if (view.type === 'group') {
    const g = groups[view.gid];
    if (g) for (const mid of g.members) if (mid !== me.id) send(mid, { t: 'typing', g: g.id, c: view.cid });
  }
}

// =====================================================================
//  Freunde
// =====================================================================
function addFriend(code) {
  code = String(code || '').trim().toLowerCase();
  if (!/^zynk-[a-z0-9]{6,24}$/.test(code)) return toast('Ungültiger Freundescode. Er sieht so aus: zynk-xxxxxxxxxx', 'err');
  if (code === me.id) return toast('Das ist dein eigener Code 😄', 'err');
  if (friends[code]) return toast('Ihr seid schon Freunde');
  if (pending[code]) { makeFriend(code); send(code, { t: 'accept' }); return; }
  outgoing[code] = Date.now();
  save('outgoing', outgoing);
  if (isConnected(code)) send(code, { t: 'hello', profile: publicProfile(), request: true, known: false });
  else connectTo(code);
  toast('Freundschaftsanfrage gesendet. Dein Freund muss dafür online sein.', 'ok');
  renderAll();
}
function makeFriend(id) {
  const isNew = !friends[id];
  friends[id] = friends[id] || { since: Date.now() };
  delete outgoing[id];
  delete pending[id];
  save('friends', friends); save('outgoing', outgoing); save('pending', pending);
  if (isNew) { toast(`${nameOf(id)} ist jetzt dein Freund 🎉`, 'ok'); sfx('req'); }
  renderAll();
}
function acceptFriend(id) { makeFriend(id); queue(id, { t: 'accept' }); }
function declineFriend(id) {
  delete pending[id];
  save('pending', pending);
  send(id, { t: 'decline' });
  renderAll();
}
function cancelRequest(id) { delete outgoing[id]; save('outgoing', outgoing); renderAll(); }
async function removeFriend(id) {
  if (!(await confirmBox(`${nameOf(id)} entfernen?`, 'Ihr könnt euch danach keine Direktnachrichten mehr schicken.', 'Entfernen'))) return;
  delete friends[id];
  save('friends', friends);
  queue(id, { t: 'unfriend' });
  if (view.type === 'dm' && view.peer === id) setView({ type: 'friends', tab: 'all' });
  renderAll();
}

// =====================================================================
//  Server (Gruppen)
// =====================================================================
function channelOf(gid, cid) {
  const g = groups[gid];
  return g ? g.channels.find((c) => c.id === cid) : null;
}
function cleanGroup(g) {
  if (!g || typeof g !== 'object' || typeof g.id !== 'string' || !/^g[a-z0-9]+$/.test(g.id)) return null;
  const members = Array.isArray(g.members) ? g.members.filter((x) => typeof x === 'string' && /^zynk-[a-z0-9]{6,24}$/.test(x)).slice(0, 50) : [];
  const channels = Array.isArray(g.channels) ? g.channels
    .filter((c) => c && typeof c.id === 'string' && /^[cv][a-z0-9]+$/.test(c.id) && (c.type === 'text' || c.type === 'voice'))
    .slice(0, 40)
    .map((c) => ({ id: c.id, type: c.type, name: str(c.name, 32) || 'kanal' })) : [];
  if (!members.length || !channels.length) return null;
  return {
    id: g.id, name: str(g.name, 40) || 'Server', icon: isImg(g.icon, 80000) ? g.icon : null,
    owner: typeof g.owner === 'string' ? g.owner : members[0], members, channels,
    rev: typeof g.rev === 'number' ? g.rev : 0, created: typeof g.created === 'number' ? g.created : Date.now()
  };
}
function mergeGroup(raw, from) {
  const g = cleanGroup(raw);
  if (!g) return;
  const existing = groups[g.id];
  const allowed = (existing && existing.members.includes(from)) || g.members.includes(from);
  if (!allowed) return;
  if (existing && g.rev <= existing.rev) return;
  if (!g.members.includes(me.id)) {
    if (existing) {
      delete groups[g.id];
      save('groups', groups);
      if (view.type === 'group' && view.gid === g.id) setView({ type: 'friends', tab: 'online' });
      toast(`Du bist nicht mehr auf „${g.name}“`);
      renderAll();
    }
    return;
  }
  groups[g.id] = g;
  save('groups', groups);
  if (!existing) { toast(`${nameOf(from)} hat dich zu „${g.name}“ hinzugefügt`, 'ok'); sfx('req'); }
  for (const mid of g.members) connectTo(mid);
  renderAll();
}
function syncGroupsWith(id) {
  for (const g of Object.values(groups)) if (g.members.includes(id)) send(id, { t: 'gsync', group: g });
}
function pushGroup(g, extraRecipients = []) {
  g.rev = Date.now();
  save('groups', groups);
  const to = new Set([...g.members, ...extraRecipients]);
  to.delete(me.id);
  for (const id of to) { if (!send(id, { t: 'gsync', group: g })) connectTo(id); }
  renderAll();
}
function createServer(name, icon, memberIds) {
  const g = {
    id: 'g' + uid().replace(/[^a-z0-9]/g, ''), name, icon: icon || null, owner: me.id,
    members: [me.id, ...memberIds], created: Date.now(), rev: Date.now(),
    channels: [
      { id: 'c' + uid().replace(/[^a-z0-9]/g, ''), type: 'text', name: 'allgemein' },
      { id: 'c' + uid().replace(/[^a-z0-9]/g, ''), type: 'text', name: 'clips' },
      { id: 'v' + uid().replace(/[^a-z0-9]/g, ''), type: 'voice', name: 'Lounge' },
      { id: 'v' + uid().replace(/[^a-z0-9]/g, ''), type: 'voice', name: 'Zocken' }
    ]
  };
  groups[g.id] = g;
  pushGroup(g);
  setView({ type: 'group', gid: g.id, cid: g.channels[0].id });
}
async function leaveServer(gid) {
  const g = groups[gid];
  if (!g) return;
  if (!(await confirmBox(`„${g.name}“ verlassen?`, 'Du kannst nur wieder rein, wenn dich jemand einlädt.', 'Verlassen'))) return;
  if (room && room.key.startsWith('gv:' + gid + ':')) leaveRoom();
  const others = g.members.filter((x) => x !== me.id);
  g.members = others;
  if (g.owner === me.id && others.length) g.owner = others[0];
  pushGroup(g, others);
  delete groups[gid];
  save('groups', groups);
  setView({ type: 'friends', tab: 'online' });
}

// =====================================================================
//  Sprachchat & Bildschirmübertragung
// =====================================================================
let room = null;                 // { key, since }
const members = new Map();       // peerId -> { state, voice, voiceInit, stream, speaking, volume }
const roomPresence = new Map();  // roomKey -> Map(peerId -> state)
let mic = null;
let muted = !!load('muted', false);
let deafened = false;
let screenStream = null;
let shareQuality = settings.quality;
const screenOut = new Map();     // peerId -> MediaConnection (mein Stream an sie)
const screenIn = new Map();      // peerId -> { call, stream }
const analysers = new Map();     // id -> { an, buf, src, last }
const speaking = new Set();
const streamStats = new Map();   // 'local' | peerId -> Text
let stageFocus = null;
let ringing = null;              // { from, key, close, timer }
let outRingTimer = null;

function roomKeyDM(id) { return 'dm:' + [me.id, id].sort().join('|'); }
function roomPeers(key) {
  if (!key) return [];
  if (key.startsWith('dm:')) {
    const ids = key.slice(3).split('|');
    if (!ids.includes(me.id)) return [];
    return ids.filter((x) => x !== me.id);
  }
  if (key.startsWith('gv:')) {
    const [, gid] = key.split(':');
    return ((groups[gid] && groups[gid].members) || []).filter((x) => x !== me.id);
  }
  return [];
}
function roomLabel(key) {
  if (!key) return '';
  if (key.startsWith('dm:')) return nameOf(roomPeers(key)[0]);
  const [, gid, cid] = key.split(':');
  const g = groups[gid];
  const ch = channelOf(gid, cid);
  return g ? `${ch ? ch.name : 'Sprache'} / ${g.name}` : 'Sprachkanal';
}
function myCallState() { return { muted: muted || deafened, deaf: deafened, sharing: !!screenStream }; }
function cleanState(s) { return { muted: !!(s && s.muted), deaf: !!(s && s.deaf), sharing: !!(s && s.sharing) }; }
function presence(key) {
  if (!roomPresence.has(key)) roomPresence.set(key, new Map());
  return roomPresence.get(key);
}

async function getMic() {
  const base = { echoCancellation: settings.echo, noiseSuppression: settings.noise, autoGainControl: true, channelCount: 1 };
  if (settings.micId) {
    try { return await navigator.mediaDevices.getUserMedia({ audio: Object.assign({ deviceId: { exact: settings.micId } }, base) }); } catch (_) {}
  }
  return navigator.mediaDevices.getUserMedia({ audio: base });
}
function silentStream() {
  const dst = ac().createMediaStreamDestination();
  return dst.stream;
}

async function joinRoom(key) {
  if (room && room.key === key) return;
  if (!peer || !peer.open) return toast('Noch nicht verbunden – kurz warten', 'err');
  let stream;
  try { stream = await getMic(); }
  catch (e) {
    toast('Kein Mikrofon gefunden – du bist stummgeschaltet', 'err');
    stream = silentStream();
    muted = true;
  }
  if (room) leaveRoom(true);
  mic = stream;
  room = { key, since: Date.now() };
  applyMute();
  addAnalyser('me', mic);
  sfx('join', true);
  for (const id of roomPeers(key)) send(id, { t: 'call-join', room: key, state: myCallState() });
  if (key.startsWith('dm:')) startOutRing();
  stopRinging();
  renderAll();
  syncOverlay();
}

function leaveRoom(silent) {
  if (!room) return;
  const key = room.key;
  for (const id of roomPeers(key)) send(id, { t: 'call-leave', room: key });
  stopShare(false);
  for (const id of Array.from(members.keys())) removeMember(id, true);
  if (mic) mic.getTracks().forEach((t) => t.stop());
  mic = null;
  removeAnalyser('me');
  room = null;
  stageFocus = null;
  stopOutRing();
  if (!silent) sfx('leave', true);
  renderAll();
  syncOverlay();
}

function startOutRing() {
  stopOutRing();
  let n = 0;
  sfx('ring', true);
  outRingTimer = setInterval(() => {
    n++;
    if (!room || !room.key.startsWith('dm:') || members.size > 0) return stopOutRing();
    if (n > 12) { stopOutRing(); toast('Keine Antwort'); leaveRoom(); return; }
    sfx('ring', true);
  }, 2600);
}
function stopOutRing() { if (outRingTimer) clearInterval(outRingTimer); outRingTimer = null; }

function ensureMember(id, state) {
  let m = members.get(id);
  if (!m) {
    m = { state: cleanState(state), voice: null, voiceInit: null, stream: null, volume: load('vol:' + id, 1) };
    members.set(id, m);
    stopOutRing();
  } else if (state) m.state = cleanState(state);
  return m;
}
function removeMember(id, silent) {
  const m = members.get(id);
  if (m && m.voice) { try { m.voice.close(); } catch (_) {} }
  const so = screenOut.get(id);
  if (so) { try { so.close(); } catch (_) {} screenOut.delete(id); }
  const si = screenIn.get(id);
  if (si) { try { si.call.close(); } catch (_) {} screenIn.delete(id); }
  removeAnalyser(id);
  const a = document.getElementById('aud-' + id);
  if (a) { a.srcObject = null; a.remove(); }
  dropVideo(id);
  members.delete(id);
  if (stageFocus === id) stageFocus = null;
  if (!silent) { sfx('leave', true); renderAll(); syncOverlay(); }
}

function onCallJoin(from, key, state) {
  if (typeof key !== 'string' || !roomPeers(key).includes(from)) return;
  presence(key).set(from, cleanState(state));
  if (room && room.key === key) {
    ensureMember(from, state);
    send(from, { t: 'call-here', room: key, state: myCallState() });
    if (screenStream) startScreenTo(from);
    sfx('join', true);
    renderAll();
    syncOverlay();
  } else if (key.startsWith('dm:') && friends[from]) {
    showRinging(from, key);
  } else {
    renderAll();
  }
}
function onCallHere(from, key, state) {
  if (typeof key !== 'string' || !roomPeers(key).includes(from)) return;
  presence(key).set(from, cleanState(state));
  if (room && room.key === key) {
    const m = ensureMember(from, state);
    if (!m.voice) callVoice(from);
    if (screenStream) startScreenTo(from);
    renderAll();
    syncOverlay();
  } else renderAll();
}
function onCallLeave(from, key) {
  if (typeof key !== 'string') return;
  presence(key).delete(from);
  if (ringing && ringing.from === from && ringing.key === key) stopRinging();
  if (room && room.key === key && members.has(from)) removeMember(from);
  renderAll();
}
function onCallState(from, key, state) {
  if (typeof key !== 'string' || !roomPeers(key).includes(from)) return;
  presence(key).set(from, cleanState(state));
  const m = members.get(from);
  if (room && room.key === key && m) {
    const wasSharing = m.state.sharing;
    m.state = cleanState(state);
    if (!wasSharing && m.state.sharing) { sfx('live', true); toast(`${nameOf(from)} streamt jetzt live 🔴`); }
  }
  renderAll();
  syncOverlay();
}
function broadcastCallState() {
  if (!room) return;
  for (const id of roomPeers(room.key)) send(id, { t: 'call-state', room: room.key, state: myCallState() });
}

function callVoice(id) {
  if (!peer || !room || !mic) return;
  const c = peer.call(id, mic, { metadata: { room: room.key, kind: 'voice' } });
  if (c) attachVoice(id, c, me.id);
}

function onIncomingCall(call) {
  const md = call.metadata || {};
  if (!room || md.room !== room.key || !roomPeers(room.key).includes(call.peer)) { try { call.close(); } catch (_) {} return; }
  if (md.kind === 'voice') {
    const m = ensureMember(call.peer);
    // Falls beide gleichzeitig angerufen haben: der Anruf der kleineren ID gewinnt
    if (m.voice && m.voiceInit === me.id && me.id < call.peer) { try { call.close(); } catch (_) {} return; }
    call.answer(mic);
    attachVoice(call.peer, call, call.peer);
  } else if (md.kind === 'screen') {
    const q = QUALITIES[md.q] ? md.q : '1080p60';
    call.answer(undefined, { sdpTransform: (sdp) => boostSdp(sdp, q) });
    attachScreenIn(call.peer, call);
  } else {
    try { call.close(); } catch (_) {}
  }
}

function attachVoice(id, call, initiator) {
  const m = ensureMember(id);
  if (m.voice && m.voice !== call) { const old = m.voice; m.voice = null; try { old.close(); } catch (_) {} }
  m.voice = call;
  m.voiceInit = initiator;
  watchCall(call, () => m.voice === call && room && members.has(id), () => {
    // Die kleinere ID baut den Sprachanruf neu auf
    if (me.id < id) { try { call.close(); } catch (_) {} m.voice = null; callVoice(id); }
  });
  call.on('stream', (s) => {
    m.stream = s;
    setTimeout(() => sendCallFp(id, call, 'voice'), 600);
    playAudio(id, s);
    addAnalyser(id, s);
    renderStage();
  });
  call.on('close', () => { if (m.voice === call) m.voice = null; });
  call.on('error', (e) => console.warn('Sprachverbindung', e));
}

// Überwacht eine Medienverbindung und baut sie neu auf, wenn sie abreißt
function watchCall(call, stillValid, repair) {
  let timer = null;
  let tries = 0;
  const hook = () => {
    const pc = call.peerConnection;
    if (!pc) return setTimeout(hook, 200);
    const check = () => {
      const st = pc.iceConnectionState;
      if (st === 'connected' || st === 'completed') { tries = 0; clearTimeout(timer); timer = null; return; }
      if ((st === 'failed' || st === 'disconnected') && !timer) {
        timer = setTimeout(() => {
          timer = null;
          const now = pc.iceConnectionState;
          if ((now === 'failed' || now === 'disconnected') && stillValid() && tries < 6) { tries++; repair(); }
        }, st === 'failed' ? 600 : 3500);
      }
    };
    pc.addEventListener('iceconnectionstatechange', check);
    // Falls die Verbindung gar nicht erst zustande kommt
    setTimeout(() => {
      const st = pc.iceConnectionState;
      if ((st === 'new' || st === 'checking') && stillValid()) repair();
    }, 15000);
  };
  hook();
}

function playAudio(id, s) {
  let a = document.getElementById('aud-' + id);
  if (!a) {
    a = document.createElement('audio');
    a.id = 'aud-' + id;
    a.autoplay = true;
    $('#audio-root').appendChild(a);
  }
  a.srcObject = s;
  a.muted = deafened;
  const m = members.get(id);
  a.volume = clamp(m ? m.volume : 1, 0, 1);
  if (settings.outId && a.setSinkId) a.setSinkId(settings.outId).catch(() => {});
  a.play().catch(() => {});
}

function applyMute() {
  if (mic) mic.getAudioTracks().forEach((t) => { t.enabled = !(muted || deafened); });
  for (const id of members.keys()) {
    const a = document.getElementById('aud-' + id);
    if (a) a.muted = deafened;
  }
  for (const [k, v] of videoEls) if (k !== 'local') v.muted = deafened || !watching.has(k);
  save('muted', muted);
}
function toggleMute() {
  if (deafened) { deafened = false; muted = false; }
  else muted = !muted;
  applyMute();
  sfx(muted ? 'mute' : 'unmute', true);
  broadcastCallState();
  renderUserPanel();
  renderStage();
  syncOverlay();
}
function toggleDeafen() {
  deafened = !deafened;
  applyMute();
  sfx(deafened ? 'mute' : 'unmute', true);
  broadcastCallState();
  renderUserPanel();
  renderStage();
  syncOverlay();
}

// ---------- Sprecher-Erkennung ----------
function addAnalyser(id, stream) {
  removeAnalyser(id);
  if (!stream || !stream.getAudioTracks().length) return;
  try {
    const ctx = ac();
    const src = ctx.createMediaStreamSource(stream);
    const an = ctx.createAnalyser();
    an.fftSize = 512;
    src.connect(an);
    analysers.set(id, { an, src, buf: new Uint8Array(an.fftSize), last: 0 });
  } catch (e) { console.warn(e); }
}
function removeAnalyser(id) {
  const a = analysers.get(id);
  if (a) { try { a.src.disconnect(); } catch (_) {} analysers.delete(id); }
  speaking.delete(id);
}
const levels = new Map();
setInterval(() => {
  let changed = false;
  const now = Date.now();
  for (const [id, a] of analysers) {
    a.an.getByteTimeDomainData(a.buf);
    let sum = 0;
    for (let i = 0; i < a.buf.length; i++) { const v = (a.buf[i] - 128) / 128; sum += v * v; }
    const rms = Math.sqrt(sum / a.buf.length);
    levels.set(id, rms);
    let silenced = false;
    if (id === 'me') silenced = muted || deafened;
    else { const m = members.get(id); silenced = !m || m.state.muted; }
    if (rms > settings.threshold && !silenced) a.last = now;
    const on = now - a.last < 320;
    if (on !== speaking.has(id)) { on ? speaking.add(id) : speaking.delete(id); changed = true; }
  }
  if (changed) {
    for (const el of $$('[data-speak]')) {
      const id = el.dataset.speak === me.id ? 'me' : el.dataset.speak;
      el.classList.toggle('speaking', speaking.has(id));
    }
  }
  if (room) sendOverlayLevels(levels);
}, 80);

// ---------- Bildschirmübertragung ----------
function boostSdp(sdp, qKey) {
  const q = QUALITIES[qKey] || QUALITIES['1080p60'];
  const kb = Math.round(q.br / 1000);
  const extra = `x-google-start-bitrate=${Math.round(kb * 0.6)};x-google-min-bitrate=${Math.round(kb * 0.2)};x-google-max-bitrate=${kb}`;
  const lines = sdp.split('\r\n');
  const pts = new Set();
  for (const l of lines) { const m = /^a=rtpmap:(\d+) (VP8|VP9|H264|AV1)\/90000/i.exec(l); if (m) pts.add(m[1]); }
  const has = new Set();
  const mod = lines.map((l) => {
    const m = /^a=fmtp:(\d+) (.*)$/.exec(l);
    if (m && pts.has(m[1])) { has.add(m[1]); return /x-google-/.test(m[2]) ? l : `a=fmtp:${m[1]} ${m[2]};${extra}`; }
    return l;
  });
  const out = [];
  let inVideo = false;
  for (const l of mod) {
    if (l.startsWith('m=')) inVideo = l.startsWith('m=video');
    if (inVideo && l.startsWith('b=AS:')) continue;
    out.push(l);
    if (inVideo && l.startsWith('c=')) out.push('b=AS:' + kb);
    const m = /^a=rtpmap:(\d+) /.exec(l);
    if (m && pts.has(m[1]) && !has.has(m[1])) out.push(`a=fmtp:${m[1]} ${extra}`);
  }
  return out.join('\r\n');
}

async function startShare(sourceId, qKey, withAudio) {
  if (!room) return toast('Tritt zuerst einem Anruf oder Sprachkanal bei', 'err');
  const q = QUALITIES[qKey] || QUALITIES['1080p60'];
  try {
    await window.api.pickSource(sourceId, withAudio);
    const s = await navigator.mediaDevices.getDisplayMedia({
      video: { width: { ideal: q.w, max: q.w }, height: { ideal: q.h, max: q.h }, frameRate: { ideal: q.fps, max: q.fps } },
      audio: !!withAudio
    });
    const vt = s.getVideoTracks()[0];
    if (!vt) throw new Error('Kein Videobild');
    vt.contentHint = settings.hint === 'detail' ? 'detail' : 'motion';
    try { await vt.applyConstraints({ width: { ideal: q.w, max: q.w }, height: { ideal: q.h, max: q.h }, frameRate: { ideal: q.fps, max: q.fps } }); } catch (_) {}
    if (screenStream) stopShare(false);
    screenStream = s;
    shareQuality = qKey;
    vt.addEventListener('ended', () => stopShare(true));
    for (const id of members.keys()) startScreenTo(id);
    sfx('live', true);
    broadcastCallState();
    renderAll();
    syncOverlay();
  } catch (e) {
    console.error(e);
    toast('Stream konnte nicht gestartet werden: ' + (e.message || e), 'err');
  }
}

function startScreenTo(id) {
  if (!screenStream || !peer || !room) return;
  const old = screenOut.get(id);
  if (old) { try { old.close(); } catch (_) {} }
  const q = shareQuality;
  const c = peer.call(id, screenStream, { metadata: { room: room.key, kind: 'screen', q }, sdpTransform: (sdp) => boostSdp(sdp, q) });
  if (!c) return;
  screenOut.set(id, c);
  tuneSenders(c, q);
  watchCall(c, () => screenOut.get(id) === c && !!screenStream, () => startScreenTo(id));
  c.on('close', () => { if (screenOut.get(id) === c) screenOut.delete(id); });
  c.on('error', (e) => console.warn('Stream', e));
}

function tuneSenders(call, qKey) {
  const q = QUALITIES[qKey] || QUALITIES['1080p60'];
  const apply = async () => {
    const pc = call.peerConnection;
    if (!pc) return;
    for (const s of pc.getSenders()) {
      if (!s.track || s.track.kind !== 'video') continue;
      const p = s.getParameters();
      if (!p.encodings || !p.encodings.length) continue;
      p.encodings[0].maxBitrate = q.br;
      p.encodings[0].maxFramerate = q.fps;
      p.encodings[0].scaleResolutionDownBy = 1;
      p.encodings[0].priority = 'high';
      p.encodings[0].networkPriority = 'high';
      const withPref = Object.assign({}, p, { degradationPreference: settings.hint === 'detail' ? 'maintain-resolution' : 'maintain-framerate' });
      try { await s.setParameters(withPref); }
      catch (_) { try { await s.setParameters(p); } catch (e) { console.warn('setParameters', e); } }
    }
  };
  const wait = () => {
    const pc = call.peerConnection;
    if (!pc) return setTimeout(wait, 200);
    pc.addEventListener('connectionstatechange', () => { if (pc.connectionState === 'connected') apply(); });
    setTimeout(apply, 1500);
    setTimeout(apply, 4000);
  };
  wait();
}

function stopShare(broadcast = true) {
  if (!screenStream) return;
  screenStream.getTracks().forEach((t) => t.stop());
  screenStream = null;
  for (const c of screenOut.values()) { try { c.close(); } catch (_) {} }
  screenOut.clear();
  dropVideo('local');
  streamStats.delete('local');
  if (stageFocus === 'local') stageFocus = null;
  if (broadcast) { broadcastCallState(); renderAll(); syncOverlay(); }
}

function attachScreenIn(id, call) {
  const old = screenIn.get(id);
  if (old && old.call !== call) { try { old.call.close(); } catch (_) {} }
  const entry = { call, stream: null };
  screenIn.set(id, entry);
  call.on('stream', (s) => { entry.stream = s; renderStage(); setTimeout(() => sendCallFp(id, call, 'screen'), 600); });
  call.on('close', () => {
    if (screenIn.get(id) === entry) { screenIn.delete(id); dropVideo(id); streamStats.delete(id); if (stageFocus === id) stageFocus = null; renderStage(); }
  });
  call.on('error', () => {});
}

// Live-Statistiken (FPS / Auflösung / Bitrate)
const prevBytes = new Map();
setInterval(async () => {
  const jobs = [];
  if (screenStream) {
    const first = screenOut.values().next().value;
    if (first && first.peerConnection) jobs.push(['local', first.peerConnection, 'outbound-rtp']);
    else {
      const st = screenStream.getVideoTracks()[0] && screenStream.getVideoTracks()[0].getSettings();
      if (st) streamStats.set('local', `${st.width}×${st.height} • ${Math.round(st.frameRate || 0)} FPS • wartet auf Zuschauer`);
    }
  }
  for (const [id, e] of screenIn) if (e.call.peerConnection) jobs.push([id, e.call.peerConnection, 'inbound-rtp']);
  for (const [key, pc, type] of jobs) {
    try {
      const rep = await pc.getStats();
      rep.forEach((r) => {
        if (r.type !== type || r.kind !== 'video') return;
        const bytes = type === 'outbound-rtp' ? r.bytesSent : r.bytesReceived;
        const prev = prevBytes.get(key);
        let mbit = 0;
        if (prev && r.timestamp > prev.t) mbit = ((bytes - prev.b) * 8) / ((r.timestamp - prev.t) / 1000) / 1e6;
        prevBytes.set(key, { b: bytes, t: r.timestamp });
        const w = r.frameWidth || 0, h = r.frameHeight || 0, fps = Math.round(r.framesPerSecond || 0);
        streamStats.set(key, `${w}×${h} • ${fps} FPS • ${mbit.toFixed(1)} Mbit/s`);
      });
    } catch (_) {}
  }
  for (const el of $$('[data-stat]')) { const v = streamStats.get(el.dataset.stat); if (v) el.textContent = v; }
  const vs = $('#voice-stat');
  const ping = avgPing();
  if (vs && room) vs.textContent = durStr(Date.now() - room.since) + (ping != null ? ` • ${ping} ms` : '') + (screenStream ? ' • ' + (streamStats.get('local') || QUALITIES[shareQuality].label) : '');
  if (room) sendOverlayStats();
}, 1000);

// ---------- Video-Elemente (bleiben beim Neuzeichnen erhalten) ----------
const videoEls = new Map();
function getVideo(key, stream, isLocal) {
  let v = videoEls.get(key);
  if (!v) {
    v = document.createElement('video');
    v.autoplay = true;
    v.playsInline = true;
    videoEls.set(key, v);
  }
  if (v.srcObject !== stream) v.srcObject = stream;
  v.muted = isLocal ? true : deafened;
  v.play().catch(() => {});
  return v;
}
const watching = new Set();
function dropVideo(key) {
  watching.delete(key);
  const v = videoEls.get(key);
  if (v) { v.srcObject = null; v.remove(); videoEls.delete(key); }
}

// ---------- Eingehender Anruf ----------
function showRinging(from, key) {
  if (ringing && ringing.key === key) return;
  stopRinging();
  if (me.status === 'dnd') { toast(`Verpasster Anruf von ${nameOf(from)}`); return; }
  const p = person(from);
  const close = modal(`
    <div class="ring-box">
      <div class="ring-avatar">${avatarHTML(p, 96)}</div>
      <h2>${esc(p.name)}</h2>
      <p class="muted">ruft dich an…</p>
      <div class="ring-actions">
        <button class="round-btn red" data-act="ring-decline" title="Ablehnen">${I('hangup', 26)}</button>
        <button class="round-btn green" data-act="ring-accept" title="Annehmen">${I('phone', 24)}</button>
      </div>
    </div>`, { cls: 'ring-modal', locked: true });
  ringing = { from, key, close, timer: setInterval(() => sfx('ring', true), 2600) };
  sfx('ring', true);
  notify('Eingehender Anruf', `${p.name} ruft dich an`, p.avatar, 'dm:' + from);
}
function stopRinging() {
  if (!ringing) return;
  clearInterval(ringing.timer);
  ringing.close();
  ringing = null;
}

// =====================================================================
//  Overlay
// =====================================================================
let overlayTimer = null;
let overlaySig = '';
function overlayMembers() {
  const list = [{ id: me.id, me: true, ...myCallState() }];
  for (const [id, m] of members) list.push({ id, me: false, ...m.state });
  return list;
}
function syncOverlay(force) {
  clearTimeout(overlayTimer);
  overlayTimer = setTimeout(() => {
    if (!room) {
      if (overlaySig !== 'none') { overlaySig = 'none'; window.api.overlayUpdate({ room: null }); }
      return;
    }
    const list = overlayMembers().map((x) => {
      const p = person(x.id);
      const fx = p.profileFx || null;
      return { id: x.id, name: p.name, avatar: p.avatar || null, initials: initials(p.name), muted: x.muted, deaf: x.deaf, sharing: x.sharing, me: x.me, nameFx: p.nameFx || null, ring: fx ? fx.r : null, rc: fx ? fx.c : null };
    });
    const sig = room.key + '|' + list.map((x) => [x.id, x.name, (x.avatar || '').length, x.muted, x.deaf, x.sharing, JSON.stringify(x.nameFx), x.ring].join(',')).join(';');
    if (!force && sig === overlaySig) return;
    overlaySig = sig;
    window.api.overlayUpdate({ room: roomLabel(room.key), since: room.since, members: list, e2e: list.filter((x) => !x.me).every((x) => isVerified(x.id)) });
    sendOverlayStats();
  }, 30);
}
function avgPing() {
  const v = Array.from(members.keys()).map((id) => peerRTT.get(id)).filter((x) => typeof x === 'number');
  if (!v.length) return null;
  return Math.round(v.reduce((a, b) => a + b, 0) / v.length);
}
function sendOverlayStats() {
  if (!room) return;
  const firstView = screenIn.keys().next().value;
  window.api.overlayStats({
    ping: avgPing(),
    live: screenStream ? (streamStats.get('local') || QUALITIES[shareQuality].label) : null,
    viewing: Array.from(screenIn.keys()).map(nameOf),
    viewStat: firstView ? streamStats.get(firstView) || null : null
  });
}
let lastLevelsSent = 0;
function sendOverlayLevels(levels) {
  if (!room || !settings.overlay) return;
  const now = Date.now();
  if (now - lastLevelsSent < 80) return;
  lastLevelsSent = now;
  const ids = overlayMembers().map((x) => (x.me ? 'me' : x.id));
  window.api.overlayLevels({ lv: ids.map((id) => Math.round(Math.min(1, (levels.get(id) || 0) * 7) * 100) / 100), sp: ids.map((id) => (speaking.has(id) ? 1 : 0)) });
}
function pushOverlayConfig() {
  window.api.overlayConfig({ enabled: settings.overlay, position: settings.overlayPos, toasts: settings.overlayToasts, size: settings.overlaySize, opacity: settings.overlayOpacity, style: settings.overlayStyle, onlySpeaking: settings.overlayOnly, events: settings.overlayEvents });
}

// =====================================================================
//  Oberfläche
// =====================================================================
let view = load('view', { type: 'friends', tab: 'online' });
let renderedViewKey = null;
let showSide = load('showSide', true);

function setView(v) {
  if (v.type === 'dm' && !friends[v.peer]) v = { type: 'friends', tab: 'all' };
  if (v.type === 'group' && !groups[v.gid]) v = { type: 'friends', tab: 'online' };
  if (rec) stopRecording(true);
  stopVoicePlayback();
  editingId = null;
  $$('.emoji-pop').forEach((m) => m.remove());
  view = v;
  save('view', view);
  pendingImg = null;
  msgLimit = 150;
  lastMsgSig = '';
  markRead();
  renderAll();
}
function markRead() {
  const k = currentChatKey();
  if (k && unread[k] && document.hasFocus()) { delete unread[k]; save('unread', unread); }
}

function avatarHTML(p, size = 40, statusId = null) {
  const color = (p && p.accent) || hashColor(p && p.id);
  const inner = p && p.avatar ? `<img src="${imgURL(p.avatar)}" alt="" draggable="false">` : `<span style="font-size:${Math.round(size * 0.38)}px">${esc(initials(p && p.name))}</span>`;
  let dot = '';
  if (statusId) {
    const st = statusOf(statusId);
    dot = `<i class="sdot s-${st}" title="${STATUS[st].label}"></i>`;
  }
  return `<div class="avatar${ringClass(p)}" data-speak="${esc(p && p.id)}" style="width:${size}px;height:${size}px;--ac:${color}${p && p.profileFx ? ';--rc:' + p.profileFx.c : ''}">${inner}${dot}</div>`;
}

let renderPending = false;
function renderAll() {
  if (renderPending) return;
  renderPending = true;
  requestAnimationFrame(() => { renderPending = false; renderAllNow(); });
}
function renderAllNow() {
  if (!me) return;
  renderRail();
  renderSidebar();
  renderMain();
  renderUserPanel();
  renderVoicePanel();
}

// ---------- Leiste links ----------
function groupUnread(gid) {
  return Object.entries(unread).filter(([k]) => k.startsWith('g:' + gid + ':')).reduce((a, [, v]) => a + v, 0);
}
function renderRail() {
  const dmUnread = Object.entries(unread).filter(([k]) => k.startsWith('dm:')).reduce((a, [, v]) => a + v, 0) + Object.keys(pending).length;
  const gs = Object.values(groups).sort((a, b) => a.created - b.created);
  $('#rail').innerHTML = `
    <button class="rail-btn home ${view.type !== 'group' ? 'active' : ''}" data-act="home" title="Freunde & Direktnachrichten">
      <span class="logo">${LOGO(30)}</span>${dmUnread ? `<i class="badge">${dmUnread > 99 ? '99+' : dmUnread}</i>` : ''}
    </button>
    <div class="rail-sep"></div>
    ${gs.map((g) => {
      const u = groupUnread(g.id);
      const active = view.type === 'group' && view.gid === g.id;
      const inVoice = room && room.key.startsWith('gv:' + g.id + ':');
      return `<button class="rail-btn ${active ? 'active' : ''} ${u ? 'unread' : ''}" data-act="open-group" data-id="${g.id}" title="${esc(g.name)}">
        ${g.icon ? `<img src="${imgURL(g.icon)}" alt="">` : `<span>${esc(initials(g.name))}</span>`}
        ${u ? `<i class="badge">${u > 99 ? '99+' : u}</i>` : ''}
        ${inVoice ? `<i class="vbadge">${I('speaker', 12)}</i>` : ''}
      </button>`;
    }).join('')}
    <button class="rail-btn add" data-act="new-server" title="Server erstellen">${I('plus', 22)}</button>`;
}

// ---------- Seitenleiste ----------
function renderSidebar() {
  const head = $('#sidebar-head');
  const body = $('#sidebar-body');
  if (view.type === 'group' && groups[view.gid]) {
    const g = groups[view.gid];
    head.innerHTML = `<button class="server-head" data-act="server-menu" data-id="${g.id}"><span>${esc(g.name)}</span>${I('more', 18)}</button>`;
    const text = g.channels.filter((c) => c.type === 'text');
    const voice = g.channels.filter((c) => c.type === 'voice');
    body.innerHTML = `
      <div class="sb-section"><span>Textkanäle</span><button class="icon-btn sm" data-act="new-channel" data-type="text" title="Kanal erstellen">${I('plus', 14)}</button></div>
      ${text.map((c) => {
        const k = `g:${g.id}:${c.id}`;
        const u = unread[k] || 0;
        return `<button class="channel ${view.cid === c.id ? 'active' : ''} ${u ? 'unread' : ''}" data-act="open-channel" data-id="${c.id}">${I('hash', 18)}<span>${esc(c.name)}</span>${u ? `<i class="badge sm">${u}</i>` : ''}</button>`;
      }).join('')}
      <div class="sb-section"><span>Sprachkanäle</span><button class="icon-btn sm" data-act="new-channel" data-type="voice" title="Kanal erstellen">${I('plus', 14)}</button></div>
      ${voice.map((c) => {
        const key = `gv:${g.id}:${c.id}`;
        const inside = [];
        if (room && room.key === key) inside.push([me.id, myCallState()]);
        for (const [id, st] of presence(key)) if (isConnected(id)) inside.push([id, st]);
        return `<button class="channel voice ${view.cid === c.id ? 'active' : ''} ${room && room.key === key ? 'joined' : ''}" data-act="open-channel" data-id="${c.id}">${I('speaker', 18)}<span>${esc(c.name)}</span>${inside.length ? `<i class="count">${inside.length}</i>` : ''}</button>
        ${inside.map(([id, st]) => `<div class="voice-user" data-act="profile" data-id="${id}">
          ${avatarHTML(person(id), 22)}<span>${esc(nameOf(id))}</span>
          ${st.sharing ? '<b class="live-pill">LIVE</b>' : ''}
          ${st.deaf ? I('headOff', 14) : st.muted ? I('micOff', 14) : ''}
        </div>`).join('')}`;
      }).join('')}`;
    return;
  }
  head.innerHTML = `<div class="sb-title">Direktnachrichten</div>`;
  const pend = Object.keys(pending).length;
  const fr = Object.keys(friends).sort((a, b) => (lastTs('dm:' + b) - lastTs('dm:' + a)) || nameOf(a).localeCompare(nameOf(b)));
  body.innerHTML = `
    <button class="channel big ${view.type === 'friends' ? 'active' : ''}" data-act="home">${I('users', 20)}<span>Freunde</span>${pend ? `<i class="badge sm">${pend}</i>` : ''}</button>
    <div class="sb-section"><span>Chats</span><button class="icon-btn sm" data-act="go-add" title="Freund hinzufügen">${I('plus', 14)}</button></div>
    ${fr.length ? fr.map((id) => {
      const p = person(id);
      const u = unread['dm:' + id] || 0;
      const inCall = presence(roomKeyDM(id)).size > 0 || (room && room.key === roomKeyDM(id));
      return `<button class="dm-item ${view.type === 'dm' && view.peer === id ? 'active' : ''} ${u ? 'unread' : ''}" data-act="open-dm" data-id="${id}">
        ${avatarHTML(p, 34, id)}
        <div class="dm-text"><b>${nameHTML(p)}</b><small>${inCall ? `${I('speaker', 12)} Im Anruf` : subLine(id)}</small></div>
        ${u ? `<i class="badge sm">${u}</i>` : ''}
      </button>`;
    }).join('') : `<div class="empty-hint">Noch keine Freunde.<br>Teile deinen Freundescode!</div>`}`;
}

// ---------- Benutzer-Panel ----------
function renderUserPanel() {
  const st = STATUS[me.status] || STATUS.online;
  $('#user-panel').innerHTML = `
    <button class="me-btn" data-act="status-menu" title="Status ändern">
      ${avatarHTML(me, 36, me.id)}
      <div class="me-text"><b>${esc(me.name)}</b><small>${esc(me.customStatus || st.label)}</small></div>
    </button>
    <button class="icon-btn ${muted || deafened ? 'danger' : ''}" data-act="mute" title="Stummschalten (Strg+Shift+M)">${I(muted || deafened ? 'micOff' : 'mic')}</button>
    <button class="icon-btn ${deafened ? 'danger' : ''}" data-act="deafen" title="Ton aus (Strg+Shift+D)">${I(deafened ? 'headOff' : 'head')}</button>
    <button class="icon-btn" data-act="settings" title="Einstellungen">${I('gear')}</button>`;
}
function renderVoicePanel() {
  const el = $('#voice-panel');
  if (!room) { el.classList.add('hidden'); el.innerHTML = ''; return; }
  el.classList.remove('hidden');
  el.innerHTML = `
    <div class="vp-top">
      <div class="vp-info" data-act="goto-room">
        <b class="vp-conn">${I('signal', 14)} Sprachverbindung</b>
        <small>${esc(roomLabel(room.key))}</small>
        <small id="voice-stat" class="vp-stat">${durStr(Date.now() - room.since)}</small>
      </div>
      <button class="icon-btn danger" data-act="leave" title="Auflegen">${I('hangup')}</button>
    </div>
    <div class="vp-actions">
      <button class="vp-btn ${screenStream ? 'on' : ''}" data-act="share">${I(screenStream ? 'screenOff' : 'screen', 18)}<span>${screenStream ? 'Stream beenden' : 'Bildschirm'}</span></button>
    </div>`;
}

// ---------- Hauptbereich ----------
function renderMain() {
  const key = JSON.stringify(view);
  const force = key !== renderedViewKey;
  renderedViewKey = key;
  if (view.type === 'friends') return renderFriendsPage(force);
  if (view.type === 'dm') return renderChatView(force);
  if (view.type === 'group') {
    const ch = channelOf(view.gid, view.cid);
    if (!ch) { const g = groups[view.gid]; if (g) { view.cid = g.channels[0].id; return renderMain(); } return; }
    return ch.type === 'voice' ? renderVoiceView(force) : renderChatView(force);
  }
}

function renderFriendsPage() {
  const tab = view.tab || 'online';
  const pend = Object.keys(pending).length + Object.keys(outgoing).length;
  $('#main-head').innerHTML = `
    <div class="head-title">${I('users', 22)}<b>Freunde</b></div>
    <div class="tabs">
      ${[['online', 'Online'], ['all', 'Alle'], ['pending', 'Ausstehend' + (pend ? ` (${pend})` : '')]].map(([t, l]) => `<button class="tab ${tab === t ? 'active' : ''}" data-act="tab" data-tab="${t}">${l}</button>`).join('')}
      <button class="tab add ${tab === 'add' ? 'active' : ''}" data-act="tab" data-tab="add">Freund hinzufügen</button>
    </div>`;
  const body = $('#main-body');
  if (tab === 'add') {
    const prev = $('#add-input') ? $('#add-input').value : '';
    body.innerHTML = `
      <div class="friends-page">
        <div class="add-card">
          <h2>Freund hinzufügen</h2>
          <p class="muted">Gib den Freundescode deines Freundes ein. Ihr müsst beide gleichzeitig online sein, damit die Anfrage ankommt.</p>
          <form class="add-row" data-form="add-friend">
            <input id="add-input" placeholder="zynk-…" autocomplete="off" spellcheck="false" value="${esc(prev)}">
            <button class="btn primary" type="submit">Anfrage senden</button>
          </form>
        </div>
        <div class="code-card">
          <div><small class="muted">DEIN FREUNDESCODE</small><div class="code">${esc(me.id)}</div></div>
          <button class="btn" data-act="copy-code">${I('copy', 16)} Kopieren</button>
        </div>
      </div>`;
    return;
  }
  let list = [];
  if (tab === 'online') list = Object.keys(friends).filter(isOnline);
  if (tab === 'all') list = Object.keys(friends);
  list.sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  const row = (id, actions) => {
    const p = person(id);
    return `<div class="friend-row" data-act="profile" data-id="${id}">
      ${avatarHTML(p, 40, id)}
      <div class="fr-text"><b>${nameHTML(p)}</b><small>${subLine(id)}</small></div>
      <div class="fr-actions">${actions}</div>
    </div>`;
  };
  let html = '';
  if (tab === 'pending') {
    const inc = Object.keys(pending), out = Object.keys(outgoing);
    html += `<div class="list-title">Eingehend — ${inc.length}</div>`;
    html += inc.map((id) => row(id, `
      <button class="icon-btn round ok" data-act="accept" data-id="${id}" title="Annehmen">${I('check', 18)}</button>
      <button class="icon-btn round danger" data-act="decline" data-id="${id}" title="Ablehnen">${I('x', 18)}</button>`)).join('') || '<div class="empty-hint">Keine Anfragen</div>';
    html += `<div class="list-title">Ausgehend — ${out.length}</div>`;
    html += out.map((id) => row(id, `<span class="muted small">${people[id] ? 'gesendet' : 'wartet bis online…'}</span>
      <button class="icon-btn round danger" data-act="cancel-req" data-id="${id}" title="Zurückziehen">${I('x', 18)}</button>`)).join('') || '<div class="empty-hint">Keine</div>';
  } else {
    html += heroHTML();
    html += `<div class="list-title">${tab === 'online' ? 'Online' : 'Alle Freunde'} — ${list.length}</div>`;
    html += list.map((id) => row(id, `
      <button class="icon-btn round" data-act="open-dm" data-id="${id}" title="Nachricht">${I('chat', 18)}</button>
      <button class="icon-btn round" data-act="call" data-id="${id}" title="Anrufen">${I('phone', 18)}</button>
      <button class="icon-btn round danger" data-act="unfriend" data-id="${id}" title="Freund entfernen">${I('trash', 18)}</button>`)).join('');
    if (!list.length) {
      html += `<div class="empty-big">
        <div class="empty-art">${I('users', 54)}</div>
        <p>${tab === 'online' ? 'Gerade ist niemand online.' : 'Du hast noch keine Freunde hinzugefügt.'}</p>
        <button class="btn primary" data-act="tab" data-tab="add">Freund hinzufügen</button>
      </div>`;
    }
  }
  body.innerHTML = `<div class="friends-wrap"><div class="friends-page">${html}</div><aside class="active-now">${activeNowHTML()}</aside></div>
    <div class="code-float">${I('userPlus', 16)} Dein Code: <b>${esc(me.id)}</b> <button class="link-btn" data-act="copy-code">kopieren</button></div>`;
}

function activeNowHTML() {
  const items = [];
  for (const id of Object.keys(friends)) {
    if (!isOnline(id)) continue;
    const a = activityOf(id);
    const l = listeningOf(id);
    let call = null;
    for (const [k, map] of roomPresence) if (map.has(id)) { call = k; break; }
    if (!a && !call && !l) continue;
    items.push(`<div class="an-card" data-act="profile" data-id="${id}">
      <div class="an-top">${avatarHTML(person(id), 36, id)}<div class="an-text"><b>${nameHTML(person(id))}</b><small>${a ? 'Spielt gerade' : call ? 'Im Sprachchat' : 'Hört Spotify'}</small></div></div>
      ${a ? `<div class="an-game"><div class="game-ico sm">${I('pad', 18)}</div><div><b>${esc(a.name)}</b><small>${sinceStr(a.since)}</small></div></div>` : ''}
      ${l ? `<div class="an-game sp"><div class="game-ico sm">${SPOTIFY_SVG(18)}</div><div><b>${esc(l.title)}</b><small>${esc(l.artist)}</small></div><button class="icon-btn sm" data-act="listen-along" data-id="${id}" title="Mithören">${I('play', 14)}</button></div>` : ''}
      ${call ? `<div class="an-call">${I('speaker', 14)} ${esc(roomLabel(call))}</div>` : ''}
    </div>`);
  }
  return `<h3>Aktiv jetzt</h3>` + (items.join('') || `<div class="an-empty"><b>Gerade ist es ruhig …</b><p>Wenn deine Freunde zocken oder im Sprachchat sind, siehst du es hier.</p></div>`);
}

function renderChatView(force) {
  const isDM = view.type === 'dm';
  const g = isDM ? null : groups[view.gid];
  const ch = isDM ? null : channelOf(view.gid, view.cid);
  const p = isDM ? person(view.peer) : null;
  const inThisCall = isDM && room && room.key === roomKeyDM(view.peer);
  $('#main-head').innerHTML = isDM ? `
    <div class="head-title clickable" data-act="profile" data-id="${p.id}">${avatarHTML(p, 28, p.id)}<b>${nameHTML(p)}</b>${secBadgeHTML(p.id)}<small class="muted">${esc(p.customStatus || '')}</small></div>
    <div class="head-actions">
      ${inThisCall ? '' : `<button class="icon-btn" data-act="call" data-id="${p.id}" title="Sprachanruf starten">${I('phone')}</button>`}
      <button class="icon-btn" data-act="call-share" data-id="${p.id}" title="Anrufen und Bildschirm streamen">${I('screen')}</button>
      <button class="icon-btn ${showSide ? 'on' : ''}" data-act="toggle-side" title="Profil anzeigen">${I('user')}</button>
    </div>` : `
    <div class="head-title">${I('hash', 22)}<b>${esc(ch.name)}</b><small class="muted">${esc(g.name)}</small></div>
    <div class="head-actions">
      <button class="icon-btn" data-act="invite" data-id="${g.id}" title="Freunde einladen">${I('userPlus')}</button>
      <button class="icon-btn ${showSide ? 'on' : ''}" data-act="toggle-side" title="Mitglieder">${I('users')}</button>
    </div>`;
  if (force || !$('#msgs')) {
    const placeholder = isDM ? `Nachricht an @${p.name}` : `Nachricht an #${ch.name}`;
    $('#main-body').innerHTML = `
      <div class="chat-wrap">
        <div class="chat-col">
          <div id="stage-slot"></div>
          <div id="msgs" class="msgs"></div>
          <div id="typing" class="typing"></div>
          <div id="offline-note"></div>
          <div id="attach-preview"></div>
          <form class="composer" data-form="send">
            <button type="button" class="icon-btn" data-act="attach-file" title="Datei senden (auch .exe, bis 4 GB)">${I('clip')}</button>
            <button type="button" class="icon-btn" data-act="attach" title="Bild senden">${I('image')}</button>
            <textarea id="input" rows="1" placeholder="${esc(placeholder)}" maxlength="4000"></textarea>
            <button type="button" class="icon-btn" data-act="emoji" title="Emoji">${I('smile')}</button>
            <button type="button" class="icon-btn" data-act="voice-rec" title="Sprachnachricht aufnehmen">${I('mic')}</button>
            <button type="submit" class="icon-btn send" title="Senden">${I('send')}</button>
          </form>
          <div id="recbar" class="recbar hidden"></div>
        </div>
        <div id="side-col" class="side-col"></div>
      </div>`;
    const input = $('#input');
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChat(); }
      if (e.key === 'ArrowUp' && !input.value) {
        const k = currentChatKey();
        const last = k && chatMsgs(k).slice().reverse().find((x) => x.from === me.id && x.text);
        if (last) { e.preventDefault(); startEdit(last.id); }
      }
    });
    input.addEventListener('input', () => { autoGrow(input); if (input.value) sendTyping(); });
    input.addEventListener('paste', onPaste);
    setTimeout(() => input.focus(), 0);
    renderMessages(true);
  } else {
    renderMessages(false);
  }
  renderAttachPreview();
  renderTyping();
  renderStage();
  renderSideCol();
}

function renderVoiceView() {
  const g = groups[view.gid];
  const ch = channelOf(view.gid, view.cid);
  const key = `gv:${g.id}:${ch.id}`;
  $('#main-head').innerHTML = `
    <div class="head-title">${I('speaker', 22)}<b>${esc(ch.name)}</b><small class="muted">${esc(g.name)}</small></div>
    <div class="head-actions"><button class="icon-btn" data-act="invite" data-id="${g.id}" title="Freunde einladen">${I('userPlus')}</button></div>`;
  if (room && room.key === key) {
    if (!$('#stage-slot') || !$('.voice-view')) $('#main-body').innerHTML = `<div class="voice-view"><div id="stage-slot" class="big"></div></div>`;
    renderStage();
    return;
  }
  const inside = Array.from(presence(key).keys()).filter(isConnected);
  $('#main-body').innerHTML = `
    <div class="voice-view">
      <div class="voice-lobby">
        <div class="lobby-ico">${I('speaker', 48)}</div>
        <h2>${esc(ch.name)}</h2>
        <p class="muted">${inside.length ? `Gerade drin: ${inside.map((id) => esc(nameOf(id))).join(', ')}` : 'Noch niemand hier. Sei der Erste!'}</p>
        <div class="lobby-avatars">${inside.map((id) => avatarHTML(person(id), 56)).join('')}</div>
        <button class="btn primary big" data-act="join-voice" data-id="${ch.id}">${I('phone', 18)} Beitreten</button>
      </div>
    </div>`;
}

function renderSideCol() {
  const el = $('#side-col');
  if (!el) return;
  el.classList.toggle('hidden', !showSide);
  if (!showSide) return;
  if (view.type === 'dm') {
    el.innerHTML = profileCardHTML(view.peer, true);
    return;
  }
  const g = groups[view.gid];
  if (!g) return;
  const on = g.members.filter((id) => isOnline(id));
  const off = g.members.filter((id) => !isOnline(id));
  const row = (id) => `<div class="member ${isOnline(id) ? '' : 'off'}" data-act="profile" data-id="${id}">
    ${avatarHTML(person(id), 32, id)}<div class="mem-text"><span>${nameHTML(person(id))}</span>${activityOf(id) ? `<small>${subLine(id)}</small>` : ''}</div>${g.owner === id ? `<i class="crown" title="Besitzer">${I('crown', 14)}</i>` : ''}
  </div>`;
  el.innerHTML = `<div class="members">
    <div class="list-title">Online — ${on.length}</div>${on.map(row).join('')}
    <div class="list-title">Offline — ${off.length}</div>${off.map(row).join('')}
  </div>`;
}

function profileCardHTML(id, compact, noActions) {
  const p = person(id);
  const st = statusOf(id);
  const isMe = id === me.id;
  const banner = p.banner ? `background-image:url('${imgURL(p.banner)}')` : `background:linear-gradient(135deg, ${esc(p.bannerColor || '#1c1c20')}, #0a0a0c)`;
  return `<div class="pcard ${compact ? 'compact' : ''}" style="--ac:${esc(p.accent || hashColor(id))}">
    <div class="pc-banner" style="${banner}"></div>
    ${profileFxHTML(p)}
    <div class="pc-avatar">${avatarHTML(p, compact ? 80 : 92, id)}</div>
    <div class="pc-body">
      <h3>${nameHTML(p)}</h3>
      <div class="pc-status"><i class="sdot inline s-${st}"></i>${STATUS[st].label}${p.customStatus ? ' • ' + esc(p.customStatus) : ''}</div>
      ${activityOf(id) ? `<div class="pc-sec"><small>SPIELT GERADE</small><div class="game-card"><div class="game-ico">${I('pad', 26)}</div><div><b>${esc(activityOf(id).name)}</b><span>${sinceStr(activityOf(id).since)}</span></div></div></div>` : ''}
      ${listeningCardHTML(id, compact)}
      ${p.bio ? `<div class="pc-sec"><small>ÜBER MICH</small><p>${fmtText(p.bio)}</p></div>` : ''}
      <div class="pc-sec"><small>DABEI SEIT</small><p>${new Date(p.since || Date.now()).toLocaleDateString('de-DE', { day: '2-digit', month: 'short', year: 'numeric' })}</p></div>
      <div class="pc-sec"><small>FREUNDESCODE</small><p class="mono">${esc(id)}</p></div>
      ${!compact && !noActions && !isMe ? `<div class="pc-actions">
        ${isBlocked(id) ? `<button class="btn" data-act="unblock" data-id="${id}">Entblocken</button>` : friends[id] ? `<button class="btn primary" data-act="open-dm" data-id="${id}">${I('chat', 16)} Nachricht</button><button class="btn" data-act="call" data-id="${id}">${I('phone', 16)} Anrufen</button><button class="icon-btn danger" data-act="block" data-id="${id}" title="Blockieren">${I('shield', 16)}</button>` :
        pending[id] ? `<button class="btn primary" data-act="accept" data-id="${id}">Anfrage annehmen</button>` :
        outgoing[id] ? `<button class="btn" disabled>Anfrage gesendet</button>` :
        `<button class="btn primary" data-act="add-direct" data-id="${id}">${I('userPlus', 16)} Freund hinzufügen</button>`}
      </div>` : ''}
      ${!compact && !noActions && isMe ? `<div class="pc-actions"><button class="btn primary" data-act="settings" data-sec="profile">${I('edit', 16)} Profil bearbeiten</button></div>` : ''}
    </div>
  </div>`;
}

// ---------- Nachrichtenliste ----------
function renderMessages(toBottom) {
  const box = $('#msgs');
  const key = currentChatKey();
  if (!box || !key) return;
  const nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 140;
  const all = chatMsgs(key);
  const note = $('#offline-note');
  if (note) {
    const off = view.type === 'dm' && friends[view.peer] && !isConnected(view.peer);
    const html = off ? `<div class="offline-note">${I('clock', 14)}<span><b>${nameHTML(person(view.peer))}</b> ist offline – schreib trotzdem. Deine Nachrichten kommen an, sobald er online ist, notfalls über gemeinsame Freunde.</span></div>` : '';
    if (note.innerHTML !== html) note.innerHTML = html;
  }
  if (editingId && !toBottom) return;
  const sig = key + '|' + (chatVer[key] || 0) + '|' + all.length + '|' + msgLimit + '|' + peopleVer + '|' + (view.type === 'dm' ? isConnected(view.peer) : '');
  if (!toBottom && sig === lastMsgSig && box.childElementCount) { markRead(); return; }
  lastMsgSig = sig;
  const msgs = all.length > msgLimit ? all.slice(-msgLimit) : all;
  let html = '';
  if (all.length > msgLimit) {
    html += `<div class="more-msgs"><button class="btn ghost" data-act="more-msgs">Ältere Nachrichten laden (${all.length - msgLimit})</button></div>`;
  } else if (view.type === 'dm') {
    const p = person(view.peer);
    html += `<div class="chat-intro">${avatarHTML(p, 80)}<h1>${nameHTML(p)}</h1><p class="muted">Das ist der Anfang eures Chats. Alles läuft direkt zwischen euren PCs.</p></div>`;
  } else {
    const ch = channelOf(view.gid, view.cid);
    html += `<div class="chat-intro"><div class="intro-hash">${I('hash', 40)}</div><h1>Willkommen in #${esc(ch.name)}!</h1><p class="muted">Das ist der Anfang dieses Kanals.</p></div>`;
  }
  let prev = null;
  let prevDay = '';
  for (const m of msgs) {
    const day = dayStr(m.ts);
    if (day !== prevDay) { html += `<div class="day-sep"><span>${day}</span></div>`; prevDay = day; prev = null; }
    const grouped = prev && prev.from === m.from && m.ts - prev.ts < 5 * 60000;
    const p = person(m.from);
    const im = msgImg(m);
    const own = m.from === me.id;
    const tools = `<div class="m-tools">${m.text ? `<button class="icon-btn sm" data-act="copy-msg" data-id="${esc(m.id)}" title="Text kopieren">${I('copy', 14)}</button>` : ''}${own && m.text ? `<button class="icon-btn sm" data-act="edit-msg" data-id="${esc(m.id)}" title="Bearbeiten">${I('edit', 14)}</button>` : ''}<button class="icon-btn sm danger" data-act="del-msg" data-id="${esc(m.id)}" title="${own ? 'Für alle löschen' : 'Für mich löschen'}">${I('trash', 14)}</button></div>`;
    const body = `${tools}${m.text ? `<div class="m-text">${fmtText(m.text)}${m.edited ? ' <span class="m-edited" title="Bearbeitet">(bearbeitet)</span>' : ''}</div>` : ''}${im ? `<img class="m-img" src="${imgURL(im)}" data-act="lightbox" alt="" loading="lazy">` : ''}${m.voice ? voiceHTML(m) : ''}${m.file ? fileCardHTML(m) : ''}`;
    const pend = m.pending ? `<span class="m-pending${m.via ? ' via' : ''}" title="${m.via ? `Unterwegs über ${esc(m.via.map(nameOf).join(', '))} – kommt an, auch wenn du offline gehst` : `Wird zugestellt, sobald ${esc(nameOf(view.peer))} online ist`}">${I('clock', 13)}${m.via ? `<em>über ${esc(nameOf(m.via[0]))}</em>` : ''}</span>` : '';
    if (grouped) {
      html += `<div class="msg cont ${m.pending ? 'is-pending' : ''}" data-mid="${esc(m.id)}"><span class="m-hover-time">${timeStr(m.ts)}</span><div class="m-body">${body}${pend}</div></div>`;
    } else {
      html += `<div class="msg ${m.pending ? 'is-pending' : ''}" data-mid="${esc(m.id)}">
        <div class="m-av" data-act="profile" data-id="${esc(m.from)}">${avatarHTML(p, 42)}</div>
        <div class="m-body"><div class="m-head"><b data-act="profile" data-id="${esc(m.from)}">${nameHTML(p)}</b><small>${day} um ${timeStr(m.ts)}</small>${pend}</div>${body}</div>
      </div>`;
    }
    prev = m;
  }
  box.innerHTML = html;
  for (const img of $$('.m-img', box)) img.addEventListener('load', () => { if (toBottom || nearBottom) box.scrollTop = box.scrollHeight; });
  if (toBottom || nearBottom) box.scrollTop = box.scrollHeight;
  markRead();
}

function renderTyping() {
  const el = $('#typing');
  if (!el) return;
  const key = currentChatKey();
  const map = typing[key] || {};
  const now = Date.now();
  const who = Object.keys(map).filter((id) => now - map[id] < 4000);
  el.innerHTML = who.length ? `<span class="dots"><i></i><i></i><i></i></span><b>${who.map((id) => esc(nameOf(id))).join(', ')}</b> ${who.length > 1 ? 'schreiben' : 'schreibt'}…` : '';
}

function renderAttachPreview() {
  const el = $('#attach-preview');
  if (!el) return;
  el.innerHTML = (pendingImg ? `<div class="attach"><img src="${esc(pendingImg)}" alt=""><button class="icon-btn round danger" data-act="remove-attach" title="Entfernen">${I('x', 16)}</button></div>` : '') +
    (pendingFile ? `<div class="attach file-attach"><div class="f-ico"><span>${esc(fileExt(pendingFile.name))}</span></div><div class="f-info"><b>${esc(pendingFile.name)}</b><small>${fmtSize(pendingFile.size)} · wird direkt von deinem PC geladen</small></div><button class="icon-btn round danger" data-act="remove-file" title="Entfernen">${I('x', 16)}</button></div>` : '');
}

function autoGrow(t) {
  t.style.height = 'auto';
  t.style.height = Math.min(t.scrollHeight, 220) + 'px';
}

// ---------- Anruf-Bühne ----------
function stageKeyForView() {
  if (view.type === 'dm') return roomKeyDM(view.peer);
  if (view.type === 'group') return `gv:${view.gid}:${view.cid}`;
  return null;
}
function renderStage() {
  const slot = $('#stage-slot');
  if (!slot) return;
  if (!room || room.key !== stageKeyForView()) { slot.innerHTML = ''; slot.className = slot.classList.contains('big') ? 'big' : ''; return; }
  const big = slot.classList.contains('big');
  slot.className = 'stage' + (big ? ' big' : '');
  const parts = [[me.id, myCallState(), true], ...Array.from(members.entries()).map(([id, m]) => [id, m.state, false])];
  const screens = [];
  if (screenStream) screens.push(['local', me.id, screenStream]);
  for (const [id, e] of screenIn) if (e.stream) screens.push([id, id, e.stream]);

  const userTile = ([id, st, isMe]) => {
    const p = person(id);
    const m = members.get(id);
    return `<div class="tile user ${speaking.has(isMe ? 'me' : id) ? 'speaking' : ''}" data-speak="${esc(id)}" style="--ac:${esc(p.accent || hashColor(id))}">
      <div class="tile-bg" ${p.banner ? `style="background-image:url('${imgURL(p.banner)}')"` : ''}></div>
      ${avatarHTML(p, big ? 96 : 72)}
      <div class="tile-name">${nameHTML(p)}${isMe ? ' (du)' : ''} ${st.deaf ? I('headOff', 14) : st.muted ? I('micOff', 14) : ''}</div>
      ${!isMe && m ? `<input class="vol" type="range" min="0" max="1" step="0.05" value="${m.volume}" data-vol="${esc(id)}" title="Lautstärke">` : ''}
    </div>`;
  };
  const screenTile = ([key, owner]) => {
    const watched = key === 'local' || watching.has(key);
    return `
    <div class="tile screen ${stageFocus === key ? 'focus' : ''} ${watched ? '' : 'unwatched'}" data-act="focus-tile" data-id="${esc(key)}">
      <div class="vid-slot" data-vid="${esc(key)}"></div>
      ${watched ? '' : `<div class="watch-cover"><span class="live-pill">LIVE</span><b>${esc(nameOf(owner))} streamt</b><button class="btn primary watch-btn" data-act="watch-stream" data-id="${esc(key)}">${I('screen', 16)} Stream ansehen</button></div>`}
      <div class="tile-name"><b class="live-pill">LIVE</b> ${esc(nameOf(owner))}${key === 'local' ? ' (dein Stream)' : ''}</div>
      <div class="tile-stat" data-stat="${esc(key)}">${esc(streamStats.get(key) || 'Verbinde…')}</div>
      <button class="tile-full icon-btn" data-act="fullscreen" data-id="${esc(key)}" title="Vollbild">${I('full', 16)}</button>
    </div>`;
  };

  const waiting = room.key.startsWith('dm:') && members.size === 0;
  const focusTiles = stageFocus ? screens.filter((s) => s[0] === stageFocus) : [];
  const restScreens = stageFocus ? screens.filter((s) => s[0] !== stageFocus) : screens;
  slot.innerHTML = `
    ${focusTiles.length ? `<div class="stage-focus">${focusTiles.map(screenTile).join('')}</div>` : ''}
    <div class="stage-grid ${focusTiles.length ? 'strip' : ''}">
      ${restScreens.map(screenTile).join('')}
      ${parts.map(userTile).join('')}
    </div>
    ${waiting ? `<div class="stage-wait">Klingelt bei ${esc(nameOf(roomPeers(room.key)[0]))}…</div>` : ''}
    <div class="stage-controls">
      ${stageFocus ? `<button class="ctrl" data-act="exit-theater" title="Zurück zum Chat">${I('chat', 22)}</button>` : ''}
      <button class="ctrl ${muted || deafened ? 'off' : ''}" data-act="mute" title="Mikro">${I(muted || deafened ? 'micOff' : 'mic', 22)}</button>
      <button class="ctrl ${deafened ? 'off' : ''}" data-act="deafen" title="Ton">${I(deafened ? 'headOff' : 'head', 22)}</button>
 <button class="ctrl" data-act="soundboard" title="Soundboard">${I('music', 22)}</button>
      <button class="ctrl ${screenStream ? 'live' : ''}" data-act="share" title="${screenStream ? 'Stream beenden' : 'Bildschirm übertragen'}">${I(screenStream ? 'screenOff' : 'screen', 22)}</button>
      <button class="ctrl hang" data-act="leave" title="Auflegen">${I('hangup', 24)}</button>
    </div>`;
  for (const [key, , stream] of screens) {
    const vs = slot.querySelector(`[data-vid="${CSS.escape(key)}"]`);
    if (vs) vs.appendChild(getVideo(key, stream, key === 'local' || !watching.has(key)));
  }
  if (stageFocus && !screens.some((x) => x[0] === stageFocus)) stageFocus = null;
  const col = slot.closest('.chat-col');
  if (col) col.classList.toggle('theater', !!stageFocus);
  for (const k of Array.from(videoEls.keys())) if (!screens.some((s) => s[0] === k)) dropVideo(k);
  for (const r of $$('input.vol', slot)) {
    r.addEventListener('input', () => {
      const id = r.dataset.vol;
      const m = members.get(id);
      if (!m) return;
      m.volume = Number(r.value);
      save('vol:' + id, m.volume);
      const a = document.getElementById('aud-' + id);
      if (a) a.volume = m.volume;
    });
    r.addEventListener('click', (e) => e.stopPropagation());
  }
}

// =====================================================================
//  Modale Fenster
// =====================================================================
function modal(html, opts = {}) {
  const root = $('#modal-root');
  const wrap = document.createElement('div');
  wrap.className = 'modal-back';
  wrap.innerHTML = `<div class="modal ${opts.cls || ''}">${opts.locked ? '' : `<button class="modal-x icon-btn" data-close>${I('x')}</button>`}${html}</div>`;
  root.appendChild(wrap);
  requestAnimationFrame(() => wrap.classList.add('show'));
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    wrap.classList.remove('show');
    setTimeout(() => wrap.remove(), 180);
    document.removeEventListener('keydown', onKey);
    if (opts.onClose) opts.onClose();
  };
  const onKey = (e) => { if (e.key === 'Escape' && !opts.locked && wrap === root.lastElementChild) close(); };
  document.addEventListener('keydown', onKey);
  wrap.addEventListener('mousedown', (e) => { if (e.target === wrap && !opts.locked) close(); });
  wrap.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) close(); });
  if (opts.onMount) opts.onMount(wrap.firstElementChild, close);
  return close;
}

function confirmBox(title, text, okLabel = 'OK') {
  return new Promise((resolve) => {
    let result = false;
    modal(`<div class="mbody"><h2>${esc(title)}</h2><p class="muted">${esc(text)}</p></div>
      <div class="mfoot"><button class="btn" data-close>Abbrechen</button><button class="btn danger" data-ok>${esc(okLabel)}</button></div>`, {
      cls: 'small',
      onMount: (el, close) => el.querySelector('[data-ok]').addEventListener('click', () => { result = true; close(); }),
      onClose: () => resolve(result)
    });
  });
}

function promptBox(title, label, value = '', okLabel = 'Speichern') {
  return new Promise((resolve) => {
    let result = null;
    modal(`<form class="mbody"><h2>${esc(title)}</h2><label class="field"><span>${esc(label)}</span><input data-in maxlength="40" value="${esc(value)}"></label>
      <div class="mfoot inline"><button type="button" class="btn" data-close>Abbrechen</button><button class="btn primary" type="submit">${esc(okLabel)}</button></div></form>`, {
      cls: 'small',
      onMount: (el, close) => {
        const inp = el.querySelector('[data-in]');
        setTimeout(() => { inp.focus(); inp.select(); }, 30);
        el.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); result = inp.value.trim(); close(); });
      },
      onClose: () => resolve(result)
    });
  });
}

function openProfile(id) {
  modal(profileCardHTML(id, false), { cls: 'profile-modal' });
}

// ---------- Bilder ----------
function pickImageFile() {
  return new Promise((res) => {
    const i = document.createElement('input');
    i.type = 'file';
    i.accept = 'image/png,image/jpeg,image/gif,image/webp';
    i.onchange = () => res(i.files[0] || null);
    i.click();
  });
}
function readDataURL(file) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
}
function loadImage(src) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
}
// mode: 'cover' (zuschneiden auf w×h) oder 'fit' (max w×h)
async function imageToDataURL(file, w, h, mode, maxLen) {
  if (file.type === 'image/gif' && file.size * 1.37 < maxLen) return readDataURL(file); // animierte GIFs behalten
  const src = URL.createObjectURL(file);
  try {
    const img = await loadImage(src);
    const c = document.createElement('canvas');
    let sx = 0, sy = 0, sw = img.width, sh = img.height, dw, dh;
    if (mode === 'cover') {
      const r = w / h;
      if (sw / sh > r) { sw = sh * r; sx = (img.width - sw) / 2; } else { sh = sw / r; sy = (img.height - sh) / 2; }
      dw = w; dh = h;
    } else {
      const s = Math.min(1, w / img.width, h / img.height);
      dw = Math.round(img.width * s); dh = Math.round(img.height * s);
    }
    let scale = 1;
    for (let tries = 0; tries < 8; tries++) {
      c.width = Math.max(1, Math.round(dw * scale));
      c.height = Math.max(1, Math.round(dh * scale));
      const ctx = c.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
      for (const q of [0.9, 0.8, 0.7, 0.6, 0.5]) {
        const url = c.toDataURL('image/jpeg', q);
        if (url.length <= maxLen) return url;
      }
      scale *= 0.8;
    }
    throw new Error('Bild zu groß');
  } finally { URL.revokeObjectURL(src); }
}
async function attachImage(file) {
  if (!file || !file.type.startsWith('image/')) return;
  try {
    pendingImg = await imageToDataURL(file, 1600, 1600, 'fit', 230000);
    renderAttachPreview();
  } catch (e) { toast('Bild konnte nicht geladen werden', 'err'); }
}
function onPaste(e) {
  const items = e.clipboardData && e.clipboardData.items;
  if (!items) return;
  for (const it of items) {
    if (it.type.startsWith('image/')) { e.preventDefault(); attachImage(it.getAsFile()); return; }
  }
}

// ---------- Erster Start ----------
function onboarding() {
  const draft = { avatar: null };
  modal(`
    <div class="onboard">
      <div class="ob-logo">${LOGO(72)}</div>
      <h1>Willkommen bei Zynk</h1>
      <p class="muted">Chat, Sprachchat und Streams in 1080p mit 60 FPS – direkt von PC zu PC. Kein Konto, kein Server.</p>
      <div class="ob-av" data-ob-av>${avatarHTML({ name: '?', id: 'x' }, 96)}<span>Bild wählen</span></div>
      <form data-ob-form>
        <label class="field"><span>Wie willst du heißen?</span><input data-ob-name maxlength="32" placeholder="Dein Name" required></label>
        <button class="btn primary big" type="submit">Los geht's</button>
      </form>
      <small class="by">powered by Siad &amp; Anton</small>
    </div>`, {
    cls: 'onboard-modal',
    locked: true,
    onMount: (el, close) => {
      const nameIn = el.querySelector('[data-ob-name]');
      setTimeout(() => nameIn.focus(), 50);
      el.querySelector('[data-ob-av]').addEventListener('click', async () => {
        const f = await pickImageFile();
        if (!f) return;
        try {
          draft.avatar = await imageToDataURL(f, 256, 256, 'cover', 190000);
          el.querySelector('[data-ob-av] .avatar').outerHTML = avatarHTML({ name: nameIn.value, avatar: draft.avatar, id: 'x' }, 96);
        } catch (_) { toast('Bild konnte nicht geladen werden', 'err'); }
      });
      el.querySelector('[data-ob-form]').addEventListener('submit', (e) => {
        e.preventDefault();
        const name = nameIn.value.trim();
        if (!name) return;
        const rnd = Array.from(crypto.getRandomValues(new Uint8Array(12))).map((b) => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
        me = {
          id: 'zynk-' + rnd, name, avatar: draft.avatar, banner: null, bannerColor: '#1c1c20',
          accent: '#d8d8de', bio: '', customStatus: '', status: 'online', since: Date.now()
        };
        save('me', me);
        close();
        boot();
        toast('Profil erstellt! Teile deinen Freundescode mit deinen Freunden.', 'ok');
        setView({ type: 'friends', tab: 'add' });
      });
    }
  });
}

// ---------- Server erstellen / einladen / Kanal ----------
function friendPicker(ids) {
  if (!ids.length) return '<div class="empty-hint">Keine Freunde zum Einladen</div>';
  return `<div class="pick-list">${ids.map((id) => `<label class="pick-row">${avatarHTML(person(id), 32, id)}<span>${esc(nameOf(id))}</span><input type="checkbox" value="${esc(id)}"></label>`).join('')}</div>`;
}
function newServerModal() {
  let icon = null;
  modal(`<form class="mbody" data-f>
      <h2>Server erstellen</h2>
      <p class="muted">Dein Server lebt auf den PCs der Mitglieder – kein zentraler Server nötig.</p>
      <div class="srv-icon-pick" data-icon><span>${I('image', 26)}<br>Icon</span></div>
      <label class="field"><span>Servername</span><input data-name maxlength="40" value="${esc(me.name)}s Server" required></label>
      <div class="field"><span>Freunde hinzufügen</span>${friendPicker(Object.keys(friends))}</div>
      <div class="mfoot inline"><button type="button" class="btn" data-close>Abbrechen</button><button class="btn primary" type="submit">Erstellen</button></div>
    </form>`, {
    onMount: (el, close) => {
      el.querySelector('[data-icon]').addEventListener('click', async () => {
        const f = await pickImageFile();
        if (!f) return;
        try {
          icon = await imageToDataURL(f, 128, 128, 'cover', 70000);
          el.querySelector('[data-icon]').innerHTML = `<img src="${esc(icon)}" alt="">`;
        } catch (_) { toast('Bild konnte nicht geladen werden', 'err'); }
      });
      el.querySelector('[data-f]').addEventListener('submit', (e) => {
        e.preventDefault();
        const name = el.querySelector('[data-name]').value.trim();
        if (!name) return;
        const ids = $$('input[type=checkbox]:checked', el).map((c) => c.value);
        close();
        createServer(name, icon, ids);
      });
    }
  });
}
function inviteModal(gid) {
  const g = groups[gid];
  if (!g) return;
  const ids = Object.keys(friends).filter((id) => !g.members.includes(id));
  modal(`<form class="mbody" data-f><h2>Freunde zu „${esc(g.name)}“ einladen</h2>${friendPicker(ids)}
      <div class="mfoot inline"><button type="button" class="btn" data-close>Abbrechen</button><button class="btn primary" type="submit" ${ids.length ? '' : 'disabled'}>Einladen</button></div></form>`, {
    onMount: (el, close) => el.querySelector('[data-f]').addEventListener('submit', (e) => {
      e.preventDefault();
      const sel = $$('input[type=checkbox]:checked', el).map((c) => c.value);
      if (!sel.length) return;
      g.members.push(...sel.filter((x) => !g.members.includes(x)));
      pushGroup(g);
      toast(`${sel.length} ${sel.length === 1 ? 'Freund' : 'Freunde'} eingeladen`, 'ok');
      close();
    })
  });
}
async function newChannel(type) {
  const g = groups[view.gid];
  if (!g) return;
  const name = await promptBox(type === 'voice' ? 'Sprachkanal erstellen' : 'Textkanal erstellen', 'Kanalname', '', 'Erstellen');
  if (!name) return;
  const ch = { id: (type === 'voice' ? 'v' : 'c') + uid().replace(/[^a-z0-9]/g, ''), type, name: type === 'text' ? name.toLowerCase().replace(/\s+/g, '-') : name };
  g.channels.push(ch);
  pushGroup(g);
  setView({ type: 'group', gid: g.id, cid: ch.id });
}
function serverMenu(gid, anchor) {
  const g = groups[gid];
  if (!g) return;
  popMenu(anchor, [
    ['userPlus', 'Freunde einladen', () => inviteModal(gid)],
    ['hash', 'Textkanal erstellen', () => newChannel('text')],
    ['speaker', 'Sprachkanal erstellen', () => newChannel('voice')],
    ['edit', 'Server umbenennen', async () => { const n = await promptBox('Server umbenennen', 'Name', g.name); if (n) { g.name = n; pushGroup(g); } }],
    ['image', 'Server-Icon ändern', async () => {
      const f = await pickImageFile();
      if (!f) return;
      try { g.icon = await imageToDataURL(f, 128, 128, 'cover', 70000); pushGroup(g); } catch (_) { toast('Bild konnte nicht geladen werden', 'err'); }
    }],
    null,
    ['logout', 'Server verlassen', () => leaveServer(gid), 'danger']
  ]);
}
function popMenu(anchor, items) {
  $$('.popmenu').forEach((m) => m.remove());
  const r = anchor.getBoundingClientRect();
  const menu = document.createElement('div');
  menu.className = 'popmenu';
  menu.innerHTML = items.map((it, i) => it ? `<button data-i="${i}" class="${it[3] || ''}">${I(it[0], 16)}<span>${esc(it[1])}</span></button>` : '<hr>').join('');
  document.body.appendChild(menu);
  const mh = menu.offsetHeight;
  const top = r.bottom + 6 + mh > window.innerHeight ? r.top - mh - 6 : r.bottom + 6;
  menu.style.top = Math.max(8, top) + 'px';
  menu.style.left = Math.min(r.left, window.innerWidth - menu.offsetWidth - 8) + 'px';
  menu.addEventListener('click', (e) => {
    const b = e.target.closest('[data-i]');
    if (!b) return;
    menu.remove();
    items[Number(b.dataset.i)][2]();
  });
  setTimeout(() => document.addEventListener('mousedown', function off(e) {
    if (!menu.contains(e.target)) { menu.remove(); document.removeEventListener('mousedown', off); }
  }), 0);
}
function statusMenu(anchor) {
  const set = (s) => () => { me.status = s; save('me', me); broadcastProfile(); renderAll(); };
  popMenu(anchor, [
    ['user', 'Profil ansehen', () => openProfile(me.id)],
    ['edit', 'Profil bearbeiten', () => openSettings('profile')],
    null,
    ['signal', 'Online', set('online')],
    ['clock', 'Abwesend', set('idle')],
    ['bell', 'Bitte nicht stören', set('dnd')],
    ['x', 'Unsichtbar', set('invisible')],
    null,
    ['copy', 'Freundescode kopieren', copyCode]
  ]);
}

// ---------- Bildschirm-Auswahl ----------
async function openSharePicker() {
  if (!room) return toast('Starte zuerst einen Anruf oder tritt einem Sprachkanal bei', 'err');
  if (screenStream) { stopShare(true); return; }
  let sources = [];
  try { sources = await window.api.getSources(); } catch (e) { return toast('Bildschirme konnten nicht gelesen werden', 'err'); }
  let selected = (sources.find((s) => s.isScreen) || sources[0] || {}).id;
  const tile = (s) => `<button class="src ${s.id === selected ? 'sel' : ''}" data-src="${esc(s.id)}">
      <div class="src-thumb">${s.thumb ? `<img src="${esc(s.thumb)}" alt="">` : I('screen', 36)}</div>
      <div class="src-name">${s.icon ? `<img src="${esc(s.icon)}" alt="">` : ''}<span>${esc(s.name)}</span></div>
    </button>`;
  modal(`<div class="mbody">
      <h2>Bildschirm übertragen</h2>
      <div class="src-tabs"><button class="tab active" data-st="screen">Bildschirme</button><button class="tab" data-st="window">Fenster / Spiele</button></div>
      <div class="src-grid" data-grid></div>
      <div class="share-opts">
        <label class="field"><span>Qualität</span><div class="seg" data-q>
          ${Object.entries(QUALITIES).map(([k, q]) => `<button type="button" class="${k === settings.quality ? 'active' : ''}" data-qk="${k}">${q.label.replace(' • ', '<br>')}</button>`).join('')}
        </div></label>
        <label class="switch-row"><input type="checkbox" data-audio ${settings.shareAudio ? 'checked' : ''}><span>PC-Sound mitübertragen</span></label>
      </div>
    </div>
    <div class="mfoot"><button class="btn" data-close>Abbrechen</button><button class="btn primary live-btn" data-go>${I('screen', 16)} Live gehen</button></div>`, {
    cls: 'wide',
    onMount: (el, close) => {
      let tab = 'screen';
      const grid = el.querySelector('[data-grid]');
      const draw = () => {
        const list = sources.filter((s) => (tab === 'screen') === s.isScreen);
        grid.innerHTML = list.map(tile).join('') || '<div class="empty-hint">Nichts gefunden</div>';
      };
      draw();
      el.querySelector('.src-tabs').addEventListener('click', (e) => {
        const b = e.target.closest('[data-st]');
        if (!b) return;
        tab = b.dataset.st;
        $$('.src-tabs .tab', el).forEach((t) => t.classList.toggle('active', t === b));
        draw();
      });
      grid.addEventListener('click', (e) => {
        const b = e.target.closest('[data-src]');
        if (!b) return;
        selected = b.dataset.src;
        $$('.src', grid).forEach((x) => x.classList.toggle('sel', x === b));
      });
      grid.addEventListener('dblclick', (e) => { if (e.target.closest('[data-src]')) el.querySelector('[data-go]').click(); });
      el.querySelector('[data-q]').addEventListener('click', (e) => {
        const b = e.target.closest('[data-qk]');
        if (!b) return;
        settings.quality = b.dataset.qk;
        save('settings', settings);
        $$('[data-qk]', el).forEach((x) => x.classList.toggle('active', x === b));
      });
      el.querySelector('[data-go]').addEventListener('click', () => {
        const audio = el.querySelector('[data-audio]').checked;
        settings.shareAudio = audio;
        save('settings', settings);
        close();
        if (selected) startShare(selected, settings.quality, audio);
      });
    }
  });
}

// ---------- Einstellungen ----------
let micTest = null;
function stopMicTest() {
  if (!micTest) return;
  clearInterval(micTest.timer);
  micTest.stream.getTracks().forEach((t) => t.stop());
  try { micTest.src.disconnect(); } catch (_) {}
  micTest = null;
}
function openSettings(section = 'profile') {
  let sec = section;
  let draft = null;
  modal(`<div class="settings">
      <nav class="set-nav">
        <small>BENUTZER</small>
        <button data-sec="profile">${I('user', 16)} Mein Profil</button>
        <button data-sec="voice">${I('mic', 16)} Sprache & Audio</button>
        <button data-sec="stream">${I('screen', 16)} Streaming</button>
        ${isOwner() ? `<button data-sec="owner" class="fx-nav own-nav">${I('crown', 16)} Owner-Panel</button>` : ''}
        <button data-sec="security">${I('shield', 16)} Sicherheit</button>
        <button data-sec="effects" class="fx-nav">${I('sparkle', 16)} Effekte <b class="new-pill">NEU</b></button>
        <button data-sec="design">${I('palette', 16)} Design</button>
        <button data-sec="overlay">${I('layers', 16)} Overlay</button>
        <button data-sec="notify">${I('music', 16)} Sounds</button>
        <button data-sec="games">${I('pad', 16)} Spiele & Aktivität</button>
        <small>APP</small>
        <button data-sec="about">${I('info', 16)} Über</button>
        <div class="set-by">Zynk<br><b>powered by Siad &amp; Anton</b></div>
      </nav>
      <div class="set-body" data-body></div>
    </div>`, {
    cls: 'settings-modal',
    onClose: stopMicTest,
    onMount: (el) => {
      const body = el.querySelector('[data-body]');
      const nav = el.querySelector('.set-nav');
      const go = (s) => { sec = s; stopMicTest(); draw(); };
      nav.addEventListener('click', (e) => { const b = e.target.closest('[data-sec]'); if (b) go(b.dataset.sec); });
      const setOpt = (k, v) => { settings[k] = v; save('settings', settings); };

      function draw() {
        $$('[data-sec]', nav).forEach((b) => b.classList.toggle('active', b.dataset.sec === sec));
        if (sec === 'profile') return drawProfile();
        if (sec === 'voice') return drawVoice();
        if (sec === 'stream') return drawStream();
        if (sec === 'overlay') return drawOverlay();
        if (sec === 'notify') return drawNotify();
        if (sec === 'design') return drawDesign();
        if (sec === 'effects') return drawEffects();
        if (sec === 'security') return drawSecurity(body, () => sec === 'security');
        if (sec === 'owner' && isOwner()) return ownerPanel(body, () => sec === 'owner');
        if (sec === 'games') return drawGames();
        return drawAbout();
      }

      function drawProfile() {
        draft = draft || { name: me.name, avatar: me.avatar, banner: me.banner, bannerColor: me.bannerColor, accent: me.accent, bio: me.bio || '', customStatus: me.customStatus || '' };
        body.innerHTML = `<h2>Mein Profil</h2>
          <div class="prof-edit">
            <div class="prof-form">
              <label class="field"><span>Anzeigename</span><input data-k="name" maxlength="32" value="${esc(draft.name)}"></label>
              <div class="field"><span>Avatar</span><div class="row"><button class="btn" data-pick="avatar">${I('image', 16)} Avatar ändern</button>${draft.avatar ? '<button class="btn ghost" data-clear="avatar">Entfernen</button>' : ''}</div><small class="muted">GIFs bleiben animiert (bis ca. 130 KB).</small></div>
              <div class="field"><span>Banner</span><div class="row"><button class="btn" data-pick="banner">${I('image', 16)} Banner ändern</button>${draft.banner ? '<button class="btn ghost" data-clear="banner">Entfernen</button>' : ''}</div></div>
              <div class="field"><span>Bannerfarbe & Akzentfarbe</span><div class="row"><input type="color" data-k="bannerColor" value="${esc(draft.bannerColor || '#1c1c20')}"><input type="color" data-k="accent" value="${esc(draft.accent || '#d8d8de')}"></div></div>
              <label class="field"><span>Status-Text</span><input data-k="customStatus" maxlength="80" placeholder="z. B. Am Zocken 🎮" value="${esc(draft.customStatus)}"></label>
              <label class="field"><span>Über mich</span><textarea data-k="bio" maxlength="300" rows="4" placeholder="Erzähl was über dich">${esc(draft.bio)}</textarea></label>
              <div class="row"><button class="btn primary" data-save>Speichern</button><button class="btn ghost" data-reset>Zurücksetzen</button></div>
            </div>
            <div class="prof-preview"><small class="muted">VORSCHAU</small><div data-prev></div></div>
          </div>`;
        const prev = () => {
          const fake = Object.assign({}, me, draft);
          const old = me;
          me = fake;
          body.querySelector('[data-prev]').innerHTML = profileCardHTML(old.id, false, true);
          me = old;
        };
        prev();
        body.addEventListener('input', onInput);
        function onInput(e) {
          const k = e.target.dataset && e.target.dataset.k;
          if (!k || sec !== 'profile') return;
          draft[k] = e.target.value;
          prev();
        }
        body.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', async () => {
          const f = await pickImageFile();
          if (!f) return;
          try {
            if (b.dataset.pick === 'avatar') draft.avatar = await imageToDataURL(f, 256, 256, 'cover', 190000);
            else draft.banner = await imageToDataURL(f, 960, 340, 'cover', 220000);
            body.removeEventListener('input', onInput);
            drawProfile();
          } catch (_) { toast('Bild konnte nicht geladen werden', 'err'); }
        }));
        body.querySelectorAll('[data-clear]').forEach((b) => b.addEventListener('click', () => { draft[b.dataset.clear] = null; body.removeEventListener('input', onInput); drawProfile(); }));
        body.querySelector('[data-reset]').addEventListener('click', () => { draft = null; body.removeEventListener('input', onInput); drawProfile(); });
        body.querySelector('[data-save]').addEventListener('click', () => {
          if (!String(draft.name).trim()) return toast('Name darf nicht leer sein', 'err');
          const imgChanged = draft.avatar !== me.avatar || draft.banner !== me.banner;
          Object.assign(me, draft, { name: String(draft.name).trim() });
          save('me', me);
          peopleVer++;
          broadcastProfile();
          if (imgChanged) broadcastImages();
          renderAll();
          syncOverlay();
          toast('Profil gespeichert', 'ok');
        });
      }

      function drawEffects() {
        const d = {
          nameFx: Object.assign({ s: 'none', f: '', c1: '#ffffff', c2: '#7d7d86' }, me.nameFx || {}),
          profileFx: Object.assign({ e: 'none', r: 'none', c: '#ffffff' }, me.profileFx || {})
        };
        const tile = (group, key, label, active, inner) => `<button class="fx-tile ${active ? 'on' : ''}" data-g="${group}" data-v="${key}"><div class="fx-demo">${inner}</div><span>${label}</span></button>`;
        const paint = () => {
          const fake = Object.assign({}, me, { nameFx: cleanNameFx(d.nameFx), profileFx: cleanProfileFx(d.profileFx) });
          body.innerHTML = `<h2>Effekte</h2>
            <p class="muted">Lass deinen Namen leuchten und gib deinem Profil Effekte – alle deine Freunde sehen sie. Komplett gratis.</p>
            <div class="fx-layout">
              <div class="fx-opts">
                <div class="field"><span>NAMENS-EFFEKT</span><div class="fx-grid">${NAME_FX.map(([k, l]) => tile('s', k, l, d.nameFx.s === k, nameHTML({ name: me.name, nameFx: cleanNameFx(Object.assign({}, d.nameFx, { s: k })) || null }))).join('')}</div></div>
                <div class="field"><span>FARBEN (für Leuchten, Verlauf, Welle, Neon)</span><div class="row"><input type="color" data-c="c1" value="${esc(d.nameFx.c1)}"><input type="color" data-c="c2" value="${esc(d.nameFx.c2)}">
                  ${[['#ff3b3b', '#ff9a3b'], ['#3dff8b', '#00c2ff'], ['#ff4dd8', '#8a4dff'], ['#ffd23b', '#ff4d4d'], ['#ffffff', '#6d6d76'], ['#00f0ff', '#0050ff']].map(([a, b]) => `<button class="swatch" data-sw="${a},${b}" style="background:linear-gradient(135deg,${a},${b})"></button>`).join('')}</div></div>
                <div class="field"><span>SCHRIFT</span><div class="fx-chips">${NAME_FONTS.map(([k, l]) => `<button class="chip ${d.nameFx.f === k ? 'on' : ''}" data-g="f" data-v="${k}"><span class="nf-${k || 'x'}">${l}</span></button>`).join('')}</div></div>
                <div class="field"><span>PROFIL-EFFEKT</span><div class="fx-grid">${PROFILE_FX.map(([k, l]) => tile('e', k, l, d.profileFx.e === k, `<div class="fx-mini">${profileFxHTML({ id: me.id, profileFx: { e: k, r: 'none', c: d.profileFx.c } })}</div>`)).join('')}</div></div>
                <div class="field"><span>AVATAR-RAHMEN</span><div class="fx-grid">${RINGS.map(([k, l]) => tile('r', k, l, d.profileFx.r === k, avatarHTML(Object.assign({}, me, { profileFx: { e: 'none', r: k, c: d.profileFx.c } }), 44))).join('')}</div></div>
                <div class="field"><span>EFFEKTFARBE</span><div class="row"><input type="color" data-c="pc" value="${esc(d.profileFx.c)}"><small class="muted">für Funkeln, Blasen, Glühen und Puls</small></div></div>
                <label class="switch-row"><input type="checkbox" data-anim ${settings.fxAnim !== false ? 'checked' : ''}><span>Effekte animieren (aus = spart Leistung)</span></label>
                <div class="row"><button class="btn primary" data-save>Speichern</button><button class="btn ghost" data-reset>Alles zurücksetzen</button></div>
              </div>
              <div class="prof-preview"><small class="muted">VORSCHAU</small><div data-prev></div>
                <div class="fx-msg-prev"><small class="muted">IM CHAT</small><div class="msg">${'<div class="m-av">' + avatarHTML(fake, 42) + '</div>'}<div class="m-body"><div class="m-head"><b>${nameHTML(fake)}</b><small>Heute</small></div><div class="m-text">So sieht dein Name jetzt aus.</div></div></div></div>
              </div>
            </div>`;
          const old = me; me = fake;
          body.querySelector('[data-prev]').innerHTML = profileCardHTML(old.id, false, true);
          me = old;
        };
        paint();
        body.onclick = (e) => {
          if (sec !== 'effects') return;
          const t = e.target.closest('[data-g]');
          const sw = e.target.closest('[data-sw]');
          if (t) {
            const g = t.dataset.g, v = t.dataset.v;
            if (g === 's' || g === 'f') d.nameFx[g] = v; else d.profileFx[g] = v;
            const sc = body.scrollTop; paint(); body.scrollTop = sc;
          } else if (sw) {
            [d.nameFx.c1, d.nameFx.c2] = sw.dataset.sw.split(',');
            const sc = body.scrollTop; paint(); body.scrollTop = sc;
          } else if (e.target.closest('[data-save]')) {
            me.nameFx = cleanNameFx(d.nameFx);
            me.profileFx = cleanProfileFx(d.profileFx);
            save('me', me); peopleVer++; broadcastProfile(); renderAll(); syncOverlay();
            toast('Effekte gespeichert – deine Freunde sehen sie jetzt', 'ok');
          } else if (e.target.closest('[data-reset]')) {
            d.nameFx = { s: 'none', f: '', c1: '#ffffff', c2: '#7d7d86' }; d.profileFx = { e: 'none', r: 'none', c: '#ffffff' };
            paint();
          }
        };
        body.onchange = (e) => {
          if (sec !== 'effects') return;
          const c = e.target.dataset && e.target.dataset.c;
          if (c === 'c1' || c === 'c2') d.nameFx[c] = e.target.value;
          else if (c === 'pc') d.profileFx.c = e.target.value;
          else if ('anim' in e.target.dataset) { settings.fxAnim = e.target.checked; save('settings', settings); document.body.classList.toggle('no-fx-anim', !settings.fxAnim); return; }
          else return;
          const sc = body.scrollTop; paint(); body.scrollTop = sc;
        };
      }

      async function drawVoice() {
        let devs = [];
        try { devs = await navigator.mediaDevices.enumerateDevices(); } catch (_) {}
        if (sec !== 'voice') return;
        const ins = devs.filter((d) => d.kind === 'audioinput');
        const outs = devs.filter((d) => d.kind === 'audiooutput');
        const opt = (list, cur) => `<option value="">Standard</option>` + list.filter((d) => d.deviceId && d.deviceId !== 'default').map((d, i) => `<option value="${esc(d.deviceId)}" ${d.deviceId === cur ? 'selected' : ''}>${esc(d.label || 'Gerät ' + (i + 1))}</option>`).join('');
        body.innerHTML = `<h2>Sprache & Audio</h2>
          <label class="field"><span>Mikrofon</span><select data-o="micId">${opt(ins, settings.micId)}</select></label>
          <label class="field"><span>Ausgabegerät</span><select data-o="outId">${opt(outs, settings.outId)}</select></label>
          <div class="field"><span>Mikrofon testen & Empfindlichkeit</span>
            <div class="meter"><div class="meter-bar" data-meter></div><div class="meter-th" data-th style="left:${Math.min(100, settings.threshold * 500)}%"></div></div>
            <input type="range" min="0.005" max="0.2" step="0.005" value="${settings.threshold}" data-o="threshold">
            <button class="btn" data-test>${I('mic', 16)} Test starten</button>
          </div>
          <label class="switch-row"><input type="checkbox" data-c="echo" ${settings.echo ? 'checked' : ''}><span>Echo-Unterdrückung</span></label>
          <label class="switch-row"><input type="checkbox" data-c="noise" ${settings.noise ? 'checked' : ''}><span>Rauschunterdrückung</span></label>
          <p class="muted small">Tastenkürzel überall: <kbd>Strg</kbd>+<kbd>Shift</kbd>+<kbd>M</kbd> Mikro, <kbd>Strg</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd> Ton aus.</p>
          <p class="muted small">Änderungen am Mikrofon gelten ab dem nächsten Anruf.</p>`;
        body.querySelectorAll('select[data-o]').forEach((s) => s.addEventListener('change', () => {
          setOpt(s.dataset.o, s.value);
          if (s.dataset.o === 'outId') for (const a of $$('audio', $('#audio-root'))) if (a.setSinkId) a.setSinkId(s.value).catch(() => {});
        }));
        const th = body.querySelector('[data-o=threshold]');
        th.addEventListener('input', () => { setOpt('threshold', Number(th.value)); body.querySelector('[data-th]').style.left = Math.min(100, settings.threshold * 500) + '%'; });
        body.querySelectorAll('[data-c]').forEach((c) => c.addEventListener('change', () => setOpt(c.dataset.c, c.checked)));
        body.querySelector('[data-test]').addEventListener('click', async (e) => {
          if (micTest) { stopMicTest(); e.currentTarget.innerHTML = `${I('mic', 16)} Test starten`; return; }
          try {
            const stream = await getMic();
            const ctx = ac();
            const src = ctx.createMediaStreamSource(stream);
            const an = ctx.createAnalyser();
            an.fftSize = 512;
            src.connect(an);
            const buf = new Uint8Array(512);
            const bar = body.querySelector('[data-meter]');
            micTest = { stream, src, timer: setInterval(() => {
              an.getByteTimeDomainData(buf);
              let s = 0;
              for (const v of buf) { const x = (v - 128) / 128; s += x * x; }
              const rms = Math.sqrt(s / buf.length);
              if (bar) { bar.style.width = Math.min(100, rms * 500) + '%'; bar.classList.toggle('hot', rms > settings.threshold); }
            }, 50) };
            e.currentTarget.innerHTML = `${I('micOff', 16)} Test stoppen`;
          } catch (_) { toast('Mikrofon nicht verfügbar', 'err'); }
        });
      }

      function drawStream() {
        body.innerHTML = `<h2>Streaming</h2>
          <div class="field"><span>Standard-Qualität</span><div class="seg">
            ${Object.entries(QUALITIES).map(([k, q]) => `<button type="button" class="${k === settings.quality ? 'active' : ''}" data-qk="${k}">${q.label.replace(' • ', '<br>')}</button>`).join('')}
          </div></div>
          <div class="field"><span>Optimieren für</span><div class="seg">
            <button type="button" data-hint="motion" class="${settings.hint !== 'detail' ? 'active' : ''}">Flüssigkeit<br><small>Spiele, 60 FPS halten</small></button>
            <button type="button" data-hint="detail" class="${settings.hint === 'detail' ? 'active' : ''}">Schärfe<br><small>Text, Code, Folien</small></button>
          </div></div>
          <label class="switch-row"><input type="checkbox" data-c="shareAudio" ${settings.shareAudio ? 'checked' : ''}><span>PC-Sound standardmäßig mitübertragen</span></label>
          <div class="info-box">${I('info', 18)}<div>1080p mit 60 FPS braucht ca. <b>10 Mbit/s Upload</b> pro Zuschauer. Bei 5 Zuschauern also rund 50 Mbit/s. Wenn dein Upload kleiner ist, regelt WebRTC die Qualität automatisch runter.</div></div>`;
        body.querySelectorAll('[data-qk]').forEach((b) => b.addEventListener('click', () => { setOpt('quality', b.dataset.qk); drawStream(); }));
        body.querySelectorAll('[data-hint]').forEach((b) => b.addEventListener('click', () => { setOpt('hint', b.dataset.hint); drawStream(); }));
        body.querySelectorAll('[data-c]').forEach((c) => c.addEventListener('change', () => setOpt(c.dataset.c, c.checked)));
      }

      function drawOverlay() {
        const prevHash = () => `#demo&pos=${settings.overlayPos}&size=${settings.overlaySize}&style=${settings.overlayStyle}&only=${settings.overlayOnly ? 1 : 0}&op=${settings.overlayOpacity}&me=${encodeURIComponent(me.name)}${me.nameFx ? '&fx=' + me.nameFx.s : ''}`;
        body.innerHTML = `<h2>Overlay</h2>
          <p class="muted">Zeigt im Spiel, wer im Call ist und wer gerade redet, dazu deinen Stream, neue Nachrichten und wer beitritt.</p>
          <div class="ov-prev"><iframe data-ovprev src="overlay.html${prevHash()}" tabindex="-1"></iframe><span class="ov-prev-tag">LIVE-VORSCHAU</span></div>
          <label class="switch-row"><input type="checkbox" data-c="overlay" ${settings.overlay ? 'checked' : ''}><span>Overlay aktivieren</span></label>
          <div class="field"><span>Stil</span><div class="seg">
            ${[['chips', 'Schwebend'], ['panel', 'Karte']].map(([k, l]) => `<button type="button" data-style="${k}" class="${settings.overlayStyle === k ? 'active' : ''}">${l}</button>`).join('')}
          </div></div>
          <div class="field"><span>Position</span><div class="pos-grid">
            ${[['top-left', 'Oben links'], ['top-right', 'Oben rechts'], ['bottom-left', 'Unten links'], ['bottom-right', 'Unten rechts']].map(([k, l]) => `<button type="button" data-pos="${k}" class="${settings.overlayPos === k ? 'active' : ''}">${l}</button>`).join('')}
          </div></div>
          <div class="field"><span>Größe</span><div class="seg">
            ${[['s', 'Klein'], ['m', 'Normal'], ['l', 'Groß']].map(([k, l]) => `<button type="button" data-size="${k}" class="${settings.overlaySize === k ? 'active' : ''}">${l}</button>`).join('')}
          </div></div>
          <div class="field"><span>Deckkraft</span><input type="range" min="0.3" max="1" step="0.05" value="${settings.overlayOpacity}" data-op></div>
          <label class="switch-row"><input type="checkbox" data-c="overlayOnly" ${settings.overlayOnly ? 'checked' : ''}><span>Nur zeigen, wer gerade redet</span></label>
          <label class="switch-row"><input type="checkbox" data-c="overlayToasts" ${settings.overlayToasts ? 'checked' : ''}><span>Neue Nachrichten im Overlay</span></label>
          <label class="switch-row"><input type="checkbox" data-c="overlayEvents" ${settings.overlayEvents ? 'checked' : ''}><span>Anzeigen, wer beitritt, geht oder streamt</span></label>
          <p class="muted small">Ein-/Ausblenden: <kbd>Strg</kbd>+<kbd>Shift</kbd>+<kbd>O</kbd> · Beim Stummschalten erscheint kurz eine Anzeige in der Mitte.</p>
          <div class="info-box">${I('info', 18)}<div>Das Overlay funktioniert bei Spielen im <b>Fenster-</b> oder <b>randlosen Vollbildmodus</b>. Im exklusiven Vollbild zeichnet Windows nichts über das Spiel.</div></div>`;
        const refresh = () => { const f = body.querySelector('[data-ovprev]'); if (f) f.src = 'overlay.html' + prevHash(); f && f.contentWindow && f.contentWindow.location.reload(); };
        body.querySelectorAll('[data-c]').forEach((c) => c.addEventListener('change', () => { setOpt(c.dataset.c, c.checked); pushOverlayConfig(); refresh(); }));
        body.querySelectorAll('[data-pos]').forEach((b) => b.addEventListener('click', () => { setOpt('overlayPos', b.dataset.pos); pushOverlayConfig(); drawOverlay(); }));
        body.querySelectorAll('[data-size]').forEach((b) => b.addEventListener('click', () => { setOpt('overlaySize', b.dataset.size); pushOverlayConfig(); drawOverlay(); }));
        body.querySelectorAll('[data-style]').forEach((b) => b.addEventListener('click', () => { setOpt('overlayStyle', b.dataset.style); pushOverlayConfig(); drawOverlay(); }));
        const op = body.querySelector('[data-op]');
        op.addEventListener('input', () => { setOpt('overlayOpacity', Number(op.value)); pushOverlayConfig(); });
        op.addEventListener('change', refresh);
      }

      function drawNotify() {
        const opts = (obj, cur, key) => Object.entries(obj).map(([k, v]) => `<button type="button" class="${k === cur ? 'active' : ''}" data-${key}="${k}">${esc(v.label)}</button>`).join('');
        body.innerHTML = `<h2>Sounds</h2>
          <div class="field"><span>Nachrichtensound</span><div class="seg snd">${opts(MSG_SOUNDS, settings.msgSound, 'ms')}</div></div>
          <div class="field"><span>Klingelton für Anrufe</span><div class="seg snd">${opts(RINGTONES, settings.ringtone, 'rt')}</div></div>
          <p class="muted small">Tippe auf einen Sound, um ihn zu hören und auszuwählen.</p>
          <h2 style="margin-top:26px">Benachrichtigungen</h2>
          <label class="switch-row"><input type="checkbox" data-c="notify" ${settings.notify ? 'checked' : ''}><span>Desktop-Benachrichtigungen</span></label>
          <label class="switch-row"><input type="checkbox" data-c="sounds" ${settings.sounds ? 'checked' : ''}><span>Sounds an</span></label>
          <p class="muted small">Im Status „Bitte nicht stören“ gibt es keine Sounds und keine Benachrichtigungen.</p>`;
        body.querySelectorAll('[data-ms]').forEach((b) => b.addEventListener('click', () => { setOpt('msgSound', b.dataset.ms); sfx('msg', true); drawNotify(); }));
        body.querySelectorAll('[data-rt]').forEach((b) => b.addEventListener('click', () => { setOpt('ringtone', b.dataset.rt); sfx('ring', true); drawNotify(); }));
        body.querySelectorAll('[data-c]').forEach((c) => c.addEventListener('change', () => setOpt(c.dataset.c, c.checked)));
      }

      async function drawGames() {
        const a = me.activity;
        setTimeout(() => { const sp = body.querySelector('[data-spot]'); if (sp) sp.addEventListener('change', async () => { settings.spotify = sp.checked; save('settings', settings); const d = await window.api.spotifyEnable(sp.checked); spotifyState = d || spotifyState; setListening(sp.checked ? spotifyState.track : null); broadcastProfile(); drawGames(); }); }, 0);
        body.innerHTML = `<h2>Spiele & Aktivität</h2>
          <p class="muted">Zynk erkennt automatisch, was du gerade spielst, und zeigt es deinen Freunden auf deinem Profil.</p>
          <label class="switch-row"><input type="checkbox" data-c="showActivity" ${settings.showActivity ? 'checked' : ''}><span>Aktivität anzeigen („Spielt gerade“, Spotify)</span></label>
          <div class="sp-connect ${settings.spotify !== false ? 'on' : ''}">${SPOTIFY_SVG(34)}<div><b>Spotify mit Zynk verbinden</b><small>${settings.spotify === false ? 'Aus – deine Freunde sehen nicht, was du hörst.' : spotifyState.track ? `Verbunden · hört gerade <b>${esc(spotifyState.track.title)}</b> – ${esc(spotifyState.track.artist)}` : spotifyState.running ? 'Verbunden · gerade läuft nichts' : 'Verbunden · öffne die Spotify-App auf deinem PC'}</small></div>
            <label class="switch"><input type="checkbox" data-spot ${settings.spotify !== false ? 'checked' : ''}><i></i></label></div>
          <div class="field"><span>Gerade erkannt</span>
            ${a ? `<div class="game-card big"><div class="game-ico">${I('pad', 26)}</div><div><b>${esc(a.name)}</b><span>${sinceStr(a.since)}</span></div></div>` : '<div class="muted small">Gerade läuft kein bekanntes Spiel.</div>'}
          </div>
          <div class="field"><span>Eigene Spiele</span>
            <div class="cg-list">${settings.customGames.map((g, i) => `<div class="cg-row"><b>${esc(g.name)}</b><code>${esc(g.exe)}</code><button class="icon-btn sm danger" data-rmg="${i}" title="Entfernen">${I('x', 14)}</button></div>`).join('') || '<div class="muted small">Noch keine. Über 70 bekannte Spiele (Fortnite, Valorant, CS2, Roblox, GTA, FiveM …) werden schon automatisch erkannt.</div>'}</div>
          </div>
          <div class="field"><span>Spiel hinzufügen</span>
            <div class="row"><select data-exe><option value="">Programm wählen (muss gerade laufen) …</option></select><input data-gname maxlength="60" placeholder="Anzeigename, z. B. Minecraft"><button class="btn" data-addg>Hinzufügen</button></div>
          </div>`;
        body.querySelector('[data-c]').addEventListener('change', (e) => { setOpt('showActivity', e.target.checked); broadcastProfile(); renderAll(); });
        body.querySelectorAll('[data-rmg]').forEach((b) => b.addEventListener('click', () => {
          settings.customGames.splice(Number(b.dataset.rmg), 1); setOpt('customGames', settings.customGames); window.api.setCustomGames(settings.customGames); drawGames();
        }));
        body.querySelector('[data-addg]').addEventListener('click', () => {
          const exe = body.querySelector('[data-exe]').value;
          const name = body.querySelector('[data-gname]').value.trim();
          if (!exe || !name) return toast('Programm und Namen angeben', 'err');
          settings.customGames.push({ exe, name });
          setOpt('customGames', settings.customGames);
          window.api.setCustomGames(settings.customGames);
          toast(`${name} wird jetzt erkannt`, 'ok');
          drawGames();
        });
        try {
          const apps = await window.api.runningApps();
          const sel = body.querySelector('[data-exe]');
          if (sel && sec === 'games') sel.innerHTML += apps.map((x) => `<option value="${esc(x)}">${esc(x)}</option>`).join('');
        } catch (_) {}
      }

      function drawDesign() {
        const img = load('bgimg', null);
        setTimeout(() => body.querySelectorAll('[data-glow]').forEach((b) => b.addEventListener('click', () => { settings.uiGlow = b.dataset.glow; save('settings', settings); applyGlow(); drawDesign(); })), 0);
        body.innerHTML = `<h2>Design</h2>
          <div class="field"><span>LEUCHTFARBE</span><div class="glow-row">${Object.entries(GLOWS).map(([k, g]) => `<button type="button" class="glow-sw ${(settings.uiGlow || 'silver') === k ? 'on' : ''}" data-glow="${k}" style="--c:rgb(${g.rgb});background:radial-gradient(circle at 35% 30%, rgb(${g.rgb}), rgba(${g.rgb},.25) 70%, #0b0b0e)"><small>${g.label}</small></button>`).join('')}</div></div>
          <p class="muted" style="margin-top:28px">Wähle den Hintergrund für Zynk.</p>
          <div class="theme-grid">
            ${Object.entries(BG_THEMES).map(([k, t]) => `<button type="button" class="theme ${settings.bg === k ? 'active' : ''}" data-bg="${k}">
              <div class="theme-prev">${k === 'image' ? (img ? `<img src="${imgURL(img)}" alt="">` : I('image', 26)) : `<img src="${themePreview(k)}" alt="">`}</div>
              <span>${esc(t.label)}</span></button>`).join('')}
          </div>
          <div class="row" style="margin-top:14px">
            <button class="btn" data-up>${I('image', 16)} Eigenes Bild hochladen</button>
            ${img ? '<button class="btn ghost" data-rm>Bild entfernen</button>' : ''}
          </div>
          <p class="muted small">Auch animierte GIFs gehen (bis ca. 4 MB).</p>
          <div class="field"><span>Abdunkeln</span><input type="range" min="0" max="0.85" step="0.05" value="${settings.bgDim}" data-r="bgDim"></div>
          <div class="field"><span>Unschärfe (eigenes Bild)</span><input type="range" min="0" max="24" step="1" value="${settings.bgBlur}" data-r="bgBlur"></div>
          <label class="switch-row"><input type="checkbox" data-c="bgAnim" ${settings.bgAnim ? 'checked' : ''}><span>Animation (Sterne bewegen sich, Sternschnuppen …)</span></label>`;
        body.querySelectorAll('[data-bg]').forEach((b) => b.addEventListener('click', async () => {
          if (b.dataset.bg === 'image' && !load('bgimg', null)) return body.querySelector('[data-up]').click();
          setOpt('bg', b.dataset.bg); applyBackground(); drawDesign();
        }));
        body.querySelector('[data-up]').addEventListener('click', async () => {
          const f = await pickImageFile();
          if (!f) return;
          try {
            const data = await imageToDataURL(f, 2560, 1600, 'fit', 5600000);
            save('bgimg', data);
            setOpt('bg', 'image');
            applyBackground();
            drawDesign();
            toast('Hintergrund gesetzt', 'ok');
          } catch (_) { toast('Bild ist zu groß oder kaputt', 'err'); }
        });
        const rm = body.querySelector('[data-rm]');
        if (rm) rm.addEventListener('click', () => { save('bgimg', null); delete DB.bgimg; if (settings.bg === 'image') setOpt('bg', 'stars'); applyBackground(); drawDesign(); });
        body.querySelectorAll('[data-r]').forEach((r) => r.addEventListener('input', () => { setOpt(r.dataset.r, Number(r.value)); applyBackground(); }));
        body.querySelectorAll('[data-c]').forEach((c) => c.addEventListener('change', () => { setOpt(c.dataset.c, c.checked); applyBackground(); }));
      }

      async function drawAbout() {
        let v = '';
        try { v = await window.api.version(); } catch (_) {}
        body.innerHTML = `<div class="about">
          <div class="ob-logo">${LOGO(72)}</div>
          <h1>Zynk</h1>
          <p class="muted">Version ${esc(v)}</p>
          <button class="btn" data-act="check-update">${I('signal', 16)} Nach Updates suchen</button>
          <p class="by-big">powered by Siad &amp; Anton</p>
          <div class="info-box">${I('info', 18)}<div>Alles läuft direkt zwischen euren PCs (WebRTC). Ein öffentlicher Vermittlungsdienst (PeerJS) hilft nur beim ersten Verbindungsaufbau; Nachrichten, Sprache und Streams gehen nicht darüber. Nachrichten an Offline-Freunde werden zugestellt, sobald ihr beide wieder online seid.</div></div>
          <div class="code-card"><div><small class="muted">DEIN FREUNDESCODE</small><div class="code">${esc(me.id)}</div></div><button class="btn" data-act="copy-code">${I('copy', 16)} Kopieren</button></div>
          <div class="acct-card">${I('user', 18)}<div><small class="muted">ANGEMELDET ALS</small><b>${esc(account ? account.user : '–')}</b>${license ? `<small class="muted">Beta-Key #${license.kid}</small>` : ''}</div><button class="btn sm danger" data-act="logout">Abmelden</button></div>
          ${isOwner() ? `<p class="muted small">${I('crown', 14)} Du bist Owner dieser Zynk-Version.</p>` : `<button class="btn ghost sm own-import" data-own-import>${I('crown', 14)} Owner-Schlüssel importieren</button>`}
        </div>`;
        const imp = body.querySelector('[data-own-import]');
        if (imp) imp.addEventListener('click', async () => { if (await importOwnerKey()) { document.querySelectorAll('.modal-back').forEach((m) => m.remove()); openSettings('owner'); } });
      }
      draw();
    }
  });
}

// =====================================================================
//  Designs / Hintergründe
// =====================================================================
const STAR_PREV = 'radial-gradient(1.5px 1.5px at 20% 30%, #fff, transparent), radial-gradient(1px 1px at 70% 20%, #fff, transparent), radial-gradient(1px 1px at 40% 70%, #ddd, transparent), radial-gradient(1.5px 1.5px at 85% 65%, #fff, transparent), radial-gradient(1px 1px at 10% 80%, #bbb, transparent), radial-gradient(1px 1px at 55% 45%, #fff, transparent), radial-gradient(1px 1px at 30% 15%, #ccc, transparent), radial-gradient(1px 1px at 90% 35%, #fff, transparent)';
const BG_THEMES = {
  stars: { label: 'Sternenhimmel', prev: STAR_PREV + ', radial-gradient(circle at 50% 40%, #1a1a22, #030304 75%)' },
  galaxy: { label: 'Galaxie', prev: STAR_PREV + ', linear-gradient(150deg, transparent 35%, rgba(255,255,255,.14) 50%, transparent 65%), radial-gradient(circle at 50% 40%, #16161c, #020203 75%)' },
  rain: { label: 'Regen', prev: 'repeating-linear-gradient(100deg, transparent 0 9px, rgba(255,255,255,.12) 9px 10px), linear-gradient(#141417, #040405)' },
  smoke: { label: 'Nebel', prev: 'radial-gradient(circle at 30% 60%, rgba(200,200,210,.22), transparent 50%), radial-gradient(circle at 75% 35%, rgba(200,200,210,.15), transparent 45%), #060607' },
  grid: { label: 'Retro-Gitter', prev: 'radial-gradient(circle at 50% 58%, rgba(230,230,236,.45) 0 18%, transparent 19%), repeating-linear-gradient(0deg, rgba(255,255,255,.2) 0 1px, transparent 1px 8px) bottom/100% 45% no-repeat, #040405' },
  none: { label: 'Schlicht', prev: 'linear-gradient(135deg, #141416, #050506)' },
  image: { label: 'Eigenes Bild', prev: '' }
};
const bg = { w: 0, h: 0, dpr: 1, th: null, stars: [], shoot: [], drops: [], blobs: [], stat: null, last: 0, raf: 0, nextShoot: 0 };
const GLOWS = {
  silver: { label: 'Silber', rgb: '255, 255, 255' }, ice: { label: 'Eis', rgb: '120, 200, 255' }, blood: { label: 'Rot', rgb: '255, 70, 85' },
  toxic: { label: 'Neon', rgb: '90, 255, 140' }, gold: { label: 'Gold', rgb: '255, 200, 90' }, violet: { label: 'Violett', rgb: '170, 120, 255' }, rose: { label: 'Rosa', rgb: '255, 110, 200' }
};
function applyGlow() { const g = GLOWS[settings.uiGlow] || GLOWS.silver; document.documentElement.style.setProperty('--glow', g.rgb); }
function heroHTML() {
  const h = new Date().getHours();
  const hi = h < 5 ? 'Noch wach' : h < 11 ? 'Guten Morgen' : h < 17 ? 'Hey' : h < 22 ? 'Guten Abend' : 'Noch wach';
  const fr = Object.keys(friends);
  const online = fr.filter(isOnline).length;
  let inCall = 0, playing = 0, music = 0;
  for (const id of fr) {
    if (!isOnline(id)) continue;
    if (activityOf(id)) playing++;
    if (listeningOf(id)) music++;
    for (const [, map] of roomPresence) if (map.has(id)) { inCall++; break; }
  }
  return `<div class="hero">
    <div class="hero-top">${avatarHTML(me, 52, me.id)}<div><h2>${hi}, ${nameHTML(me)}</h2><p>${online ? `${online} ${online === 1 ? 'Freund ist' : 'Freunde sind'} gerade online` : 'Gerade ist es ruhig – lad deine Freunde ein'}</p></div></div>
    <div class="hero-stats">
      <div class="hs ${online ? 'live' : ''}"><b>${online}</b><small>online</small></div>
      <div class="hs"><b>${inCall}</b><small>im Call</small></div>
      <div class="hs"><b>${playing}</b><small>zocken gerade</small></div>
      <div class="hs"><b>${music}</b><small>hören Musik</small></div>
    </div>
    <div class="hero-acts"><button class="btn primary" data-act="tab" data-tab="add">${I('userPlus', 16)} Freund hinzufügen</button><button class="btn" data-act="new-server">${I('plus', 16)} Server erstellen</button><button class="btn" data-act="settings" data-sec="effects">${I('sparkle', 16)} Effekte</button></div>
  </div>`;
}
function applyBackground() {
  const th = BG_THEMES[settings.bg] ? settings.bg : 'stars';
  const img = th === 'image' ? load('bgimg', null) : null;
  const effective = th === 'image' && !img ? 'none' : th;
  document.body.classList.toggle('has-bg', effective !== 'none');
  const bi = $('#bg-img');
  bi.style.backgroundImage = img ? `url('${imgURL(img)}')` : '';
  bi.style.filter = settings.bgBlur ? `blur(${settings.bgBlur}px)` : '';
  $('#bg-dim').style.opacity = String(settings.bgDim);
  const canvas = $('#bg-canvas');
  canvas.style.display = effective === 'image' || effective === 'none' ? 'none' : 'block';
  cancelAnimationFrame(bg.raf);
  bg.th = effective;
  if (canvas.style.display === 'none') return;
  bg.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(innerWidth * bg.dpr);
  canvas.height = Math.round(innerHeight * bg.dpr);
  bg.w = canvas.width; bg.h = canvas.height;
  initBg(effective);
  bg.last = 0;
  bgLoop(performance.now());
}
function initBgState(S, th) {
  const { w, h, dpr } = S;
  const boost = S.boost || 1;
  const rnd = Math.random;
  S.stat = null;
  if (th === 'stars' || th === 'galaxy') {
    const n = Math.round(((w * h) / (th === 'galaxy' ? 2400 : 3400) / (dpr * dpr)) * boost);
    S.stars = Array.from({ length: n }, () => ({ x: rnd() * w, y: rnd() * h, r: (rnd() ** 3 * 1.5 + 0.35) * dpr * (S.starScale || 1), a: rnd() * 0.7 + 0.25, tw: rnd() * 6.28, ts: 0.4 + rnd() * 2.2, z: rnd() }));
    S.shoot = [];
    S.nextShoot = performance.now() + 1500;
    const off = document.createElement('canvas');
    off.width = w; off.height = h;
    const o = off.getContext('2d');
    const g = o.createRadialGradient(w * 0.5, h * 0.35, 0, w * 0.5, h * 0.5, Math.max(w, h) * 0.8);
    g.addColorStop(0, '#15151b');
    g.addColorStop(1, '#020203');
    o.fillStyle = g;
    o.fillRect(0, 0, w, h);
    if (th === 'galaxy') {
      o.save();
      o.translate(w / 2, h / 2);
      o.rotate(-0.45);
      for (let i = 0; i < 9; i++) {
        const gx = (rnd() - 0.5) * w * 1.1, gy = (rnd() - 0.5) * h * 0.12, rr = Math.max(w, h) * (0.12 + rnd() * 0.2);
        const rg = o.createRadialGradient(gx, gy, 0, gx, gy, rr);
        rg.addColorStop(0, 'rgba(210,210,222,0.11)');
        rg.addColorStop(1, 'rgba(210,210,222,0)');
        o.fillStyle = rg;
        o.beginPath();
        o.ellipse(gx, gy, rr, rr * 0.32, 0, 0, 6.29);
        o.fill();
      }
      for (let i = 0; i < 5000; i++) {
        const x = (rnd() - 0.5) * w * 1.6, y = (rnd() + rnd() + rnd() - 1.5) * h * 0.11;
        o.fillStyle = `rgba(255,255,255,${rnd() * 0.4})`;
        o.fillRect(x, y, dpr, dpr);
      }
      o.restore();
    }
    S.stat = off;
  } else if (th === 'rain') {
    S.drops = Array.from({ length: Math.round(w / (5 * dpr)) }, () => ({ x: rnd() * w * 1.1, y: rnd() * h, l: (10 + rnd() * 34) * dpr, v: 7 + rnd() * 11, a: 0.05 + rnd() * 0.22 }));
  } else if (th === 'smoke') {
    S.blobs = Array.from({ length: 10 }, () => ({ x: rnd() * w, y: rnd() * h, r: Math.max(w, h) * (0.16 + rnd() * 0.24), vx: (rnd() - 0.5) * 0.25, vy: (rnd() - 0.5) * 0.16, a: 0.035 + rnd() * 0.06 }));
  }
}
function drawBgState(S, c, now, anim) {
  const { w, h, th, dpr } = S;
  const t = now / 1000;
  if (th === 'stars' || th === 'galaxy') {
    c.drawImage(S.stat, 0, 0);
    c.fillStyle = '#fff';
    for (const s of S.stars) {
      const tw = anim ? 0.55 + 0.45 * Math.sin(t * s.ts + s.tw) : 0.85;
      if (anim) { s.x -= (0.03 + s.z * 0.09) * dpr; if (s.x < -4) s.x += w + 8; }
      c.globalAlpha = s.a * tw;
      c.beginPath();
      c.arc(s.x, s.y, s.r, 0, 6.283);
      c.fill();
      if (s.r > 1.5 * dpr) {
        c.globalAlpha = s.a * tw * 0.18;
        c.beginPath();
        c.arc(s.x, s.y, s.r * 3.2, 0, 6.283);
        c.fill();
      }
    }
    c.globalAlpha = 1;
    if (anim) {
      if (now > S.nextShoot) {
        S.shoot.push({ x: w * (0.3 + Math.random() * 0.7), y: h * Math.random() * 0.45, vx: -(10 + Math.random() * 7) * dpr, vy: (4 + Math.random() * 3) * dpr, life: 1 });
        S.nextShoot = now + 2500 + Math.random() * 6000;
      }
      for (const s of S.shoot) {
        const tx = s.x - s.vx * 14, ty = s.y - s.vy * 14;
        const g = c.createLinearGradient(s.x, s.y, tx, ty);
        g.addColorStop(0, `rgba(255,255,255,${0.95 * s.life})`);
        g.addColorStop(1, 'rgba(255,255,255,0)');
        c.strokeStyle = g;
        c.lineWidth = 1.8 * dpr;
        c.beginPath();
        c.moveTo(s.x, s.y);
        c.lineTo(tx, ty);
        c.stroke();
        s.x += s.vx; s.y += s.vy; s.life -= 0.013;
      }
      S.shoot = S.shoot.filter((s) => s.life > 0 && s.x > -300 && s.y < h + 300);
    }
  } else if (th === 'rain') {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#111114');
    g.addColorStop(1, '#030304');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#fff';
    c.lineWidth = dpr;
    for (const d of S.drops) {
      c.globalAlpha = d.a;
      c.beginPath();
      c.moveTo(d.x, d.y);
      c.lineTo(d.x - d.l * 0.18, d.y + d.l);
      c.stroke();
      if (anim) { d.y += d.v * dpr; d.x -= d.v * 0.18 * dpr; if (d.y > h) { d.y = -d.l; d.x = Math.random() * w * 1.15; } }
    }
    c.globalAlpha = 1;
  } else if (th === 'smoke') {
    c.fillStyle = '#050506';
    c.fillRect(0, 0, w, h);
    for (const b of S.blobs) {
      const g = c.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
      g.addColorStop(0, `rgba(195,195,205,${b.a})`);
      g.addColorStop(1, 'rgba(195,195,205,0)');
      c.fillStyle = g;
      c.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
      if (anim) {
        b.x += b.vx * dpr * 2; b.y += b.vy * dpr * 2;
        if (b.x < -b.r) b.x = w + b.r; if (b.x > w + b.r) b.x = -b.r;
        if (b.y < -b.r) b.y = h + b.r; if (b.y > h + b.r) b.y = -b.r;
      }
    }
  } else if (th === 'grid') {
    c.fillStyle = '#040405';
    c.fillRect(0, 0, w, h);
    const hz = h * 0.56;
    const sg = c.createLinearGradient(0, hz - h * 0.25, 0, hz);
    sg.addColorStop(0, 'rgba(240,240,245,0.55)');
    sg.addColorStop(1, 'rgba(110,110,120,0.12)');
    c.fillStyle = sg;
    c.beginPath();
    c.arc(w / 2, hz, h * 0.22, Math.PI, 0);
    c.fill();
    c.fillStyle = '#040405';
    for (let i = 0; i < 7; i++) c.fillRect(0, hz - h * 0.015 - i * i * h * 0.0055, w, h * 0.004 + i * 0.7 * dpr);
    c.strokeStyle = 'rgba(210,210,220,0.45)';
    c.lineWidth = dpr;
    const off = anim ? (t * 0.5) % 1 : 0;
    for (let i = 0; i < 26; i++) {
      const k = (i + off) / 26;
      const y = hz + (h - hz) * k * k;
      c.globalAlpha = 0.1 + 0.9 * k;
      c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke();
    }
    c.globalAlpha = 0.45;
    for (let i = -22; i <= 22; i++) { c.beginPath(); c.moveTo(w / 2 + i * w * 0.012, hz); c.lineTo(w / 2 + i * w * 0.14, h); c.stroke(); }
    c.globalAlpha = 1;
    const hg = c.createLinearGradient(0, hz - 50 * dpr, 0, hz + 50 * dpr);
    hg.addColorStop(0, 'rgba(255,255,255,0)');
    hg.addColorStop(0.5, 'rgba(255,255,255,0.1)');
    hg.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = hg;
    c.fillRect(0, hz - 50 * dpr, w, 100 * dpr);
  }
}
function initBg(th) { initBgState(bg, th); }
function drawBg(now) { drawBgState(bg, $('#bg-canvas').getContext('2d'), now, settings.bgAnim); }

// Echte Vorschaubilder der Designs (werden einmal gezeichnet und gemerkt)
const themePrevCache = {};
function themePreview(th) {
  if (themePrevCache[th]) return themePrevCache[th];
  const c = document.createElement('canvas');
  c.width = 360; c.height = 200;
  const S = { w: 360, h: 200, dpr: 1, th, boost: 3.2, starScale: 1.5 };
  const g = c.getContext('2d');
  if (th === 'none') {
    const gr = g.createLinearGradient(0, 0, 360, 200);
    gr.addColorStop(0, '#1a1a1d'); gr.addColorStop(1, '#070708');
    g.fillStyle = gr; g.fillRect(0, 0, 360, 200);
  } else {
    initBgState(S, th);
    if (th === 'rain') for (const d of S.drops) d.a = Math.min(0.7, d.a * 2.2);
    if (th === 'smoke') for (const b of S.blobs) b.a = Math.min(0.25, b.a * 2.2);
    drawBgState(S, g, 1234, false);
    if (th === 'stars' || th === 'galaxy') {
      const sg = g.createLinearGradient(250, 30, 170, 70);
      sg.addColorStop(0, 'rgba(255,255,255,.95)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
      g.strokeStyle = sg; g.lineWidth = 1.6; g.beginPath(); g.moveTo(250, 30); g.lineTo(170, 70); g.stroke();
    }
  }
  themePrevCache[th] = c.toDataURL('image/jpeg', 0.85);
  return themePrevCache[th];
}
function bgLoop(now) {
  if (bg.th === 'none' || bg.th === 'image') return;
  if (!settings.bgAnim) { drawBg(now); return; }
  if (!document.hidden && now - bg.last >= 1000 / 40) { bg.last = now; drawBg(now); }
  bg.raf = requestAnimationFrame(bgLoop);
}
let bgResizeT = null;
window.addEventListener('resize', () => { clearTimeout(bgResizeT); bgResizeT = setTimeout(applyBackground, 200); });

// =====================================================================
//  Sprachnachrichten
// =====================================================================
function voiceHTML(m) {
  const peaks = (m.voice.peaks && m.voice.peaks.length ? m.voice.peaks : new Array(40).fill(0.3));
  return `<div class="vmsg" data-vmsg="${esc(m.id)}">
    <button class="vplay" data-act="vplay" data-id="${esc(m.id)}" title="Abspielen">${I('play', 16)}</button>
    <div class="vwave" data-act="vseek" data-id="${esc(m.id)}">${peaks.map((v) => `<i style="height:${Math.round(4 + v * 22)}px"></i>`).join('')}</div>
    <span class="vdur">${durStr((m.voice.dur || 0) * 1000)}</span>
  </div>`;
}
let vAudio = null, vPlaying = null;
function stopVoicePlayback() {
  if (vAudio) { vAudio.pause(); }
  if (vPlaying) {
    const el = document.querySelector(`[data-vmsg="${CSS.escape(vPlaying)}"]`);
    if (el) { el.classList.remove('playing'); el.querySelector('.vplay').innerHTML = I('play', 16); el.querySelectorAll('.vwave i').forEach((b) => b.classList.remove('on')); }
  }
  vPlaying = null;
}
function findMsg(id) {
  const k = currentChatKey();
  return k ? chatMsgs(k).find((x) => x.id === id) : null;
}
function playVoice(id, startFrac) {
  const m = findMsg(id);
  const data = load('aud:' + id, null);
  if (!m || !data) return toast('Sprachnachricht nicht gefunden', 'err');
  if (vPlaying === id && vAudio && !vAudio.paused && startFrac == null) { stopVoicePlayback(); return; }
  stopVoicePlayback();
  if (!vAudio) {
    vAudio = new Audio();
    vAudio.addEventListener('timeupdate', () => {
      if (!vPlaying) return;
      const el = document.querySelector(`[data-vmsg="${CSS.escape(vPlaying)}"]`);
      if (!el) return;
      const d = vAudio.duration && isFinite(vAudio.duration) ? vAudio.duration : (findMsg(vPlaying) || { voice: { dur: 1 } }).voice.dur;
      const frac = Math.min(1, vAudio.currentTime / d);
      const bars = el.querySelectorAll('.vwave i');
      bars.forEach((b, i) => b.classList.toggle('on', i / bars.length < frac));
      el.querySelector('.vdur').textContent = durStr(vAudio.currentTime * 1000);
    });
    vAudio.addEventListener('ended', () => {
      const id2 = vPlaying;
      stopVoicePlayback();
      const el = id2 && document.querySelector(`[data-vmsg="${CSS.escape(id2)}"]`);
      const mm = id2 && findMsg(id2);
      if (el && mm) el.querySelector('.vdur').textContent = durStr(mm.voice.dur * 1000);
    });
  }
  vAudio.src = imgURL(data);
  if (settings.outId && vAudio.setSinkId) vAudio.setSinkId(settings.outId).catch(() => {});
  vPlaying = id;
  const el = document.querySelector(`[data-vmsg="${CSS.escape(id)}"]`);
  if (el) { el.classList.add('playing'); el.querySelector('.vplay').innerHTML = I('pause', 16); }
  const go = () => { if (startFrac != null && m.voice.dur) vAudio.currentTime = startFrac * m.voice.dur; vAudio.play().catch(() => {}); };
  if (vAudio.readyState >= 1) go(); else vAudio.addEventListener('loadedmetadata', go, { once: true });
}

// =====================================================================
//  Nachrichten bearbeiten & löschen
// =====================================================================
let editingId = null;
function sendChatOp(key, op) {
  if (key.startsWith('dm:')) {
    queue(key.slice(3), Object.assign({ t: 'mop' }, op));
  } else {
    const [, gid, cid] = key.split(':');
    const g = groups[gid];
    if (!g) return;
    for (const mid of g.members) if (mid !== me.id) queue(mid, Object.assign({ t: 'mop', g: gid, c: cid }, op));
  }
}
function startEdit(id) {
  const m = findMsg(id);
  if (!m || m.from !== me.id || !m.text) return;
  if (editingId) { editingId = null; lastMsgSig = ''; renderMessages(false); }
  const el = document.querySelector(`.msg[data-mid="${CSS.escape(id)}"] .m-text`);
  if (!el) return;
  editingId = id;
  el.innerHTML = `<textarea class="edit-box" maxlength="4000">${esc(m.text)}</textarea><div class="edit-hint"><kbd>Enter</kbd> speichern • <kbd>Esc</kbd> abbrechen</div>`;
  const ta = el.querySelector('textarea');
  autoGrow(ta);
  ta.focus();
  ta.selectionStart = ta.selectionEnd = ta.value.length;
  const done = () => { editingId = null; lastMsgSig = ''; renderMessages(false); const inp = $('#input'); if (inp) inp.focus(); };
  ta.addEventListener('input', () => autoGrow(ta));
  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); editMessage(id, ta.value); done(); }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(); }
  });
  ta.addEventListener('blur', () => setTimeout(() => { if (editingId === id && document.activeElement !== ta) done(); }, 150));
}
function editMessage(id, text) {
  const key = currentChatKey();
  if (!key) return;
  const arr = chatMsgs(key);
  const m = arr.find((x) => x.id === id);
  if (!m || m.from !== me.id) return;
  text = String(text).replace(/\s+$/, '');
  if (!text.trim()) return deleteMessage(id, true, true);
  if (text === m.text) return;
  m.text = text;
  m.edited = Date.now();
  save('chat:' + key, arr);
  chatVer[key] = (chatVer[key] || 0) + 1;
  let changed = false;
  for (const e of outbox) if (e.payload.id === id && e.payload.t !== 'mop') { e.payload.text = text; changed = true; }
  if (changed) save('outbox', outbox);
  sendChatOp(key, { op: 'edit', mid: id, text });
}
async function deleteMessage(id, forAll, skipConfirm) {
  const key = currentChatKey();
  if (!key) return;
  const m = findMsg(id);
  if (!m) return;
  const own = m.from === me.id;
  if (!skipConfirm) {
    const ok = await confirmBox(own ? 'Nachricht löschen?' : 'Nachricht für dich löschen?',
      own ? 'Die Nachricht wird bei dir und bei allen anderen gelöscht.' : 'Die Nachricht verschwindet nur bei dir.', 'Löschen');
    if (!ok) return;
  }
  const arr = chatMsgs(key);
  const i = arr.findIndex((x) => x.id === id);
  if (i < 0) return;
  arr.splice(i, 1);
  save('chat:' + key, arr);
  chatVer[key] = (chatVer[key] || 0) + 1;
  if (m.img === true) save('img:' + id, null);
  if (m.voice) save('aud:' + id, null);
  if (own && forAll) {
    const before = outbox.length;
    outbox = outbox.filter((e) => !(e.payload.id === id && e.payload.t !== 'mop'));
    if (outbox.length !== before) save('outbox', outbox);
    sendChatOp(key, { op: 'del', mid: id });
  }
  if (vPlaying === id) stopVoicePlayback();
  renderMessages(false);
}

// =====================================================================
//  Auto-Update
// =====================================================================
function onUpdateStatus(u) {
  const bar = $('#update-bar');
  if (!u || !bar) return;
  if (u.state === 'downloading') {
    bar.className = 'update-bar';
    bar.innerHTML = `<span class="ub-ico">${I('signal', 15)}</span><span>Update ${u.version ? '<b>' + esc(u.version) + '</b> ' : ''}wird geladen …</span><div class="ub-prog"><i style="width:${clamp(u.percent || 0, 0, 100)}%"></i></div><span class="ub-pct">${u.percent || 0}%</span>`;
  } else if (u.state === 'ready') {
    bar.className = 'update-bar ready';
    bar.innerHTML = `<span class="ub-ico">${LOGO(18)}</span><span><b>Zynk ${esc(u.version || '')}</b> ist bereit</span><button class="btn primary sm" data-act="install-update">Jetzt neu starten</button><span class="ub-later">oder automatisch beim nächsten Schließen</span>`;
    sfx('req', true);
  } else if (u.state === 'latest') { bar.className = 'update-bar hidden'; toast('Du hast schon die neueste Version ✅', 'ok'); }
  else if (u.state === 'checking') toast('Suche nach Updates …');
  else if (u.state === 'portable') toast('Die Portable-Version kann sich nicht selbst updaten. Nimm den Installer.', 'err');
  else if (u.state === 'dev') toast('Updates gehen nur in der installierten App');
  else if (u.state === 'error') toast('Update-Prüfung fehlgeschlagen: ' + (u.message || ''), 'err');
}

let rec = null; // { mr, stream, chunks, start, timer, an, raf, cancelled }
async function startRecording() {
  if (rec) return;
  if (!currentChatKey()) return;
  let stream;
  try { stream = await getMic(); } catch (_) { return toast('Kein Mikrofon gefunden', 'err'); }
  const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'].find((t) => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || '';
  let mr;
  try { mr = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 32000 } : undefined); }
  catch (_) { stream.getTracks().forEach((t) => t.stop()); return toast('Aufnahme wird nicht unterstützt', 'err'); }
  const ctx = ac();
  const src = ctx.createMediaStreamSource(stream);
  const an = ctx.createAnalyser();
  an.fftSize = 256;
  src.connect(an);
  rec = { mr, stream, chunks: [], start: Date.now(), an, src, cancelled: false, levels: [] };
  mr.ondataavailable = (e) => { if (e.data && e.data.size) rec && rec.chunks.push(e.data); };
  mr.onstop = finishRecording;
  mr.start(250);
  sfx('unmute', true);
  $('.composer').classList.add('hidden');
  const bar = $('#recbar');
  bar.classList.remove('hidden');
  bar.innerHTML = `<button class="icon-btn danger" data-act="rec-cancel" title="Verwerfen">${I('trash', 18)}</button>
    <span class="rec-dot"></span><span class="rec-time" id="rec-time">0:00</span>
    <canvas id="rec-wave" width="600" height="40"></canvas>
    <span class="rec-hint">max. 3 Min.</span>
    <button class="rec-send" data-act="rec-send" title="Senden">${I('send', 18)}</button>`;
  const buf = new Uint8Array(an.fftSize);
  const draw = () => {
    if (!rec) return;
    an.getByteTimeDomainData(buf);
    let sum = 0;
    for (const v of buf) { const x = (v - 128) / 128; sum += x * x; }
    const lvl = Math.min(1, Math.sqrt(sum / buf.length) * 5);
    rec.levels.push(lvl);
    if (rec.levels.length > 120) rec.levels.shift();
    const c = $('#rec-wave');
    if (c) {
      const g = c.getContext('2d');
      g.clearRect(0, 0, c.width, c.height);
      g.fillStyle = '#e8e8ec';
      rec.levels.forEach((v, i) => { const h = Math.max(3, v * 36); g.fillRect(i * 5, (40 - h) / 2, 3, h); });
    }
    const t = $('#rec-time');
    const secs = (Date.now() - rec.start) / 1000;
    if (t) t.textContent = durStr(secs * 1000);
    if (secs >= 180) { stopRecording(false); return; }
    rec.raf = requestAnimationFrame(draw);
  };
  draw();
}
function stopRecording(cancel) {
  if (!rec) return;
  rec.cancelled = !!cancel;
  cancelAnimationFrame(rec.raf);
  try { rec.mr.state !== 'inactive' ? rec.mr.stop() : finishRecording(); } catch (_) { finishRecording(); }
}
async function finishRecording() {
  const r = rec;
  rec = null;
  if (!r) return;
  r.stream.getTracks().forEach((t) => t.stop());
  try { r.src.disconnect(); } catch (_) {}
  const bar = $('#recbar');
  if (bar) { bar.classList.add('hidden'); bar.innerHTML = ''; }
  const comp = $('.composer');
  if (comp) comp.classList.remove('hidden');
  if (r.cancelled) return;
  const dur = (Date.now() - r.start) / 1000;
  if (dur < 0.6 || !r.chunks.length) return toast('Zu kurz – halte länger auf', 'err');
  const blob = new Blob(r.chunks, { type: r.mr.mimeType || 'audio/webm' });
  let peaks = [];
  try {
    const audioBuf = await ac().decodeAudioData(await blob.arrayBuffer());
    const ch = audioBuf.getChannelData(0);
    const n = 48, step = Math.floor(ch.length / n) || 1;
    for (let i = 0; i < n; i++) {
      let mx = 0;
      for (let j = i * step; j < Math.min(ch.length, (i + 1) * step); j += 16) mx = Math.max(mx, Math.abs(ch[j]));
      peaks.push(mx);
    }
    const top = Math.max(0.05, ...peaks);
    peaks = peaks.map((v) => Math.round((v / top) * 100) / 100);
  } catch (_) { peaks = r.levels.filter((_, i) => i % 3 === 0).slice(-48).map((v) => Math.round(v * 100) / 100); }
  const data = await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(blob); });
  if (data.length > 2000000) return toast('Sprachnachricht ist zu lang', 'err');
  sendVoice({ data: data.replace(/^data:audio\/webm;codecs=opus/, 'data:audio/webm'), dur: Math.round(dur * 10) / 10, peaks });
}
function sendVoice(voice) {
  const id = uid();
  const ts = Date.now();
  if (view.type === 'dm') {
    if (!friends[view.peer]) return toast('Ihr seid keine Freunde mehr');
    pushMsg('dm:' + view.peer, { id, from: me.id, text: '', voice, ts, pending: true });
    queue(view.peer, { t: 'dm', id, text: '', voice, ts });
  } else if (view.type === 'group') {
    const g = groups[view.gid];
    if (!g) return;
    pushMsg(`g:${g.id}:${view.cid}`, { id, from: me.id, text: '', voice, ts });
    for (const mid of g.members) if (mid !== me.id) queue(mid, { t: 'gmsg', g: g.id, c: view.cid, id, text: '', voice: Object.assign({}, voice), ts });
  }
  sfx('mute', true);
  renderMessages(true);
  renderSidebar();
}

// =====================================================================
//  Emojis
// =====================================================================
const EMOJIS = '😀 😂 🤣 😅 😊 😍 😘 😎 🤔 🙄 😏 😴 😭 😡 🤯 🥶 🥵 🤡 💀 👻 👀 🔥 💯 ⚡ ✨ 🎉 🎮 🕹️ 🏆 🎯 💎 👑 🖤 🤍 💔 ❤️ 👍 👎 👏 🙏 💪 🤝 ✌️ 🤞 👋 🫡 🍕 🍔 🍟 🥤 ☕ 🚀 🌙 ⭐ 🌌 🎧 🎵 📸 💸 🤑'.split(' ');
function emojiPicker(anchor) {
  if ($('.emoji-pop')) { $$('.emoji-pop').forEach((m) => m.remove()); return; }
  const pop = document.createElement('div');
  pop.className = 'emoji-pop';
  pop.innerHTML = EMOJIS.map((e) => `<button type="button">${e}</button>`).join('');
  document.body.appendChild(pop);
  const r = anchor.getBoundingClientRect();
  pop.style.left = Math.min(r.right - pop.offsetWidth, window.innerWidth - pop.offsetWidth - 10) + 'px';
  pop.style.top = (r.top - pop.offsetHeight - 10) + 'px';
  pop.addEventListener('mousedown', (e) => e.preventDefault());
  pop.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const input = $('#input');
    if (!input) return;
    const st = input.selectionStart ?? input.value.length, en = input.selectionEnd ?? input.value.length;
    input.value = input.value.slice(0, st) + b.textContent + input.value.slice(en);
    input.selectionStart = input.selectionEnd = st + b.textContent.length;
    input.focus();
    autoGrow(input);
  });
  const onKey = (e) => { if (e.key === 'Escape') { pop.remove(); document.removeEventListener('keydown', onKey, true); } };
  document.addEventListener('keydown', onKey, true);
  setTimeout(() => document.addEventListener('mousedown', function off(e) {
    if (!pop.contains(e.target) && !e.target.closest('[data-act="emoji"]')) { pop.remove(); document.removeEventListener('mousedown', off); document.removeEventListener('keydown', onKey, true); }
  }), 0);
}

// ---------- Toasts ----------
function toast(text, kind = '') {
  const el = document.createElement('div');
  el.className = 'toast ' + kind;
  el.textContent = text;
  $('#toast-root').appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 300); }, 3800);
}
function copyCode() {
  navigator.clipboard.writeText(me.id).then(() => toast('Freundescode kopiert!', 'ok'), () => toast(me.id));
}

// =====================================================================
//  Klicks & Formulare
// =====================================================================
const ACT = {
  home: () => setView({ type: 'friends', tab: view.type === 'friends' ? view.tab : 'online' }),
  tab: (el) => setView({ type: 'friends', tab: el.dataset.tab }),
  'go-add': () => setView({ type: 'friends', tab: 'add' }),
  'open-dm': (el) => { $$('.modal-back').forEach((m) => m.querySelector('[data-close]') && m.querySelector('[data-close]').click()); setView({ type: 'dm', peer: el.dataset.id }); },
  'open-group': (el) => {
    const g = groups[el.dataset.id];
    if (!g) return;
    const last = load('lastch:' + g.id, null);
    const cid = last && g.channels.some((c) => c.id === last) ? last : g.channels.find((c) => c.type === 'text').id;
    setView({ type: 'group', gid: g.id, cid });
  },
  'open-channel': (el) => {
    const ch = channelOf(view.gid, el.dataset.id);
    if (!ch) return;
    if (ch.type === 'text') save('lastch:' + view.gid, ch.id);
    setView({ type: 'group', gid: view.gid, cid: ch.id });
    if (ch.type === 'voice') joinRoom(`gv:${view.gid}:${ch.id}`);
  },
  'join-voice': (el) => joinRoom(`gv:${view.gid}:${el.dataset.id}`),
  'new-server': () => newServerModal(),
  'server-menu': (el) => serverMenu(el.dataset.id, el),
  'new-channel': (el) => newChannel(el.dataset.type),
  invite: (el) => inviteModal(el.dataset.id),
  profile: (el, e) => { if (e.target.closest('.fr-actions')) return; openProfile(el.dataset.id); },
  'status-menu': (el) => statusMenu(el),
  settings: (el) => { $$('.profile-modal').forEach((m) => m.parentElement.remove()); openSettings(el.dataset.sec || 'profile'); },
  mute: () => toggleMute(),
  deafen: () => toggleDeafen(),
  leave: () => leaveRoom(),
  share: () => openSharePicker(),
  call: (el) => { const id = el.dataset.id; $$('.profile-modal').forEach((m) => m.parentElement.remove()); setView({ type: 'dm', peer: id }); joinRoom(roomKeyDM(id)); },
  'call-share': async (el) => {
    const id = el.dataset.id;
    if (!room || room.key !== roomKeyDM(id)) await joinRoom(roomKeyDM(id));
    if (room) openSharePicker();
  },
  'goto-room': () => {
    if (!room) return;
    if (room.key.startsWith('dm:')) setView({ type: 'dm', peer: roomPeers(room.key)[0] });
    else { const [, gid, cid] = room.key.split(':'); setView({ type: 'group', gid, cid }); }
  },
  'ring-accept': () => { if (!ringing) return; const r = ringing; stopRinging(); setView({ type: 'dm', peer: r.from }); joinRoom(r.key); },
  'ring-decline': () => { if (!ringing) return; send(ringing.from, { t: 'call-decline', room: ringing.key }); stopRinging(); },
  accept: (el) => acceptFriend(el.dataset.id),
  decline: (el) => declineFriend(el.dataset.id),
  'cancel-req': (el) => cancelRequest(el.dataset.id),
  unfriend: (el) => removeFriend(el.dataset.id),
  'add-direct': (el) => { addFriend(el.dataset.id); },
  'copy-code': () => copyCode(),
  'toggle-side': () => { showSide = !showSide; save('showSide', showSide); renderMain(); },
  attach: async () => { const f = await pickImageFile(); if (f) attachImage(f); },
  'remove-attach': () => { pendingImg = null; renderAttachPreview(); },
  'attach-file': async () => { const f = await pickAnyFile(); if (f) attachFile(f); },
  'remove-file': () => { pendingFile = null; renderAttachPreview(); },
  logout: () => logout(),
  'listen-along': (el) => listenAlong(el.dataset.id),
  soundboard: (el) => soundboardPop(el),
  block: async (el) => { const ok = await confirmBox('Blockieren?', `${nameOf(el.dataset.id)} kann dir dann nichts mehr schicken, dich nicht anrufen und keine Verbindung zu dir aufbauen.`, 'Blockieren'); if (ok) { document.querySelectorAll('.modal-back').forEach((m) => m.remove()); blockUser(el.dataset.id); } },
  unblock: (el) => { unblockUser(el.dataset.id); document.querySelectorAll('.modal-back').forEach((m) => m.remove()); },
  'owner-update': () => { try { window.api.checkUpdate(); } catch (_) {} toast('Update wird gesucht …'); },
  'file-dl': (el) => startDownload(el.dataset.id, el.dataset.from),
  'file-cancel': (el) => cancelDownload(el.dataset.id),
  'file-show': (el) => { const f = gotFiles[el.dataset.id] || myFiles[el.dataset.id]; if (f) window.api.fileShow(f.path); },
  'file-open': async (el) => {
    const g = gotFiles[el.dataset.id];
    if (!g) return;
    if (!(await window.api.fileExists(g.path))) { delete gotFiles[el.dataset.id]; save('gotfiles', gotFiles); refreshFileCards(); return toast('Datei wurde verschoben oder gelöscht', 'err'); }
    if (RISKY.test(g.path)) {
      const ok = await confirmBox('Programm starten?', 'Diese Datei kann Programme auf deinem PC ausführen. Öffne sie nur, wenn du dem Absender vertraust.', 'Trotzdem öffnen');
      if (!ok) return;
    }
    window.api.fileOpen(g.path);
  },
  emoji: (el) => emojiPicker(el),
  'voice-rec': () => startRecording(),
  'rec-cancel': () => stopRecording(true),
  'rec-send': () => stopRecording(false),
  vplay: (el) => playVoice(el.dataset.id),
  vseek: (el, e) => { const r = el.getBoundingClientRect(); playVoice(el.dataset.id, clamp((e.clientX - r.left) / r.width, 0, 0.98)); },
  'check-update': () => { window.api.checkUpdate(); },
  'install-update': () => { const b = $('#update-bar'); if (b) b.innerHTML = '<span>Zynk startet neu …</span>'; window.api.installUpdate(); },
  'edit-msg': (el) => startEdit(el.dataset.id),
  'del-msg': (el) => { const m = findMsg(el.dataset.id); if (m) deleteMessage(el.dataset.id, m.from === me.id); },
  'copy-msg': (el) => { const m = findMsg(el.dataset.id); if (m && m.text) navigator.clipboard.writeText(m.text).then(() => toast('Text kopiert', 'ok')); },
  'more-msgs': () => {
    const box = $('#msgs');
    const h = box ? box.scrollHeight : 0;
    msgLimit += 200;
    renderMessages(false);
    if (box) box.scrollTop += box.scrollHeight - h;
  },
  lightbox: (el) => modal(`<img class="lightbox-img" src="${esc(el.getAttribute('src'))}" alt="">`, { cls: 'lightbox' }),
  'watch-stream': (el) => { watching.add(el.dataset.id); stageFocus = el.dataset.id; renderStage(); },
  'exit-theater': () => { stageFocus = null; renderStage(); const b = $('#msgs'); if (b) b.scrollTop = b.scrollHeight; },
  'focus-tile': (el, e) => { if (e.target.closest('.tile-full')) return; if (el.classList.contains('unwatched')) { watching.add(el.dataset.id); stageFocus = el.dataset.id; renderStage(); return; } stageFocus = stageFocus === el.dataset.id ? null : el.dataset.id; renderStage(); },
  fullscreen: (el) => {
    const tile = el.closest('.tile');
    if (document.fullscreenElement) document.exitFullscreen();
    else if (tile) tile.requestFullscreen().catch(() => {});
  }
};

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const fn = ACT[el.dataset.act];
  if (fn) { e.preventDefault(); fn(el, e); }
});
document.addEventListener('submit', (e) => {
  const f = e.target.closest('[data-form]');
  if (!f) return;
  e.preventDefault();
  if (f.dataset.form === 'send') sendChat();
  if (f.dataset.form === 'add-friend') { addFriend($('#add-input').value); $('#add-input').value = ''; }
});
document.addEventListener('dragover', (e) => { if (currentChatKey()) e.preventDefault(); });
document.addEventListener('drop', (e) => {
  if (!currentChatKey()) return;
  e.preventDefault();
  const f = e.dataTransfer.files && e.dataTransfer.files[0];
  if (f) attachFile(f);
});
window.addEventListener('focus', () => { markRead(); renderRail(); renderSidebar(); });
document.addEventListener('click', async (e) => {
  const a = e.target.closest && e.target.closest('a[href]');
  if (!a) return;
  e.preventDefault();
  const url = a.getAttribute('href') || '';
  if (!/^https?:\/\//i.test(url)) return;
  if (settings.linkWarn !== false) {
    let host = url; try { host = new URL(url).host; } catch (_) {}
    const ok = await confirmBox('Link öffnen?', `Du verlässt Zynk und öffnest ${host}. Öffne nur Links von Leuten, denen du vertraust.`, 'Öffnen');
    if (!ok) return;
  }
  window.api.openExternal(url);
}, true);

// =====================================================================
//  2.3: Verschlüsselung (für Zustellung über Freunde)
// =====================================================================
const te = (s) => new TextEncoder().encode(s);
function b64(buf) {
  const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s);
}
function unb64(s) { const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
let myKeys = null;
async function initKeys() {
  try {
    let k = load('keys', null);
    let changed = false;
    if (!k || !k.priv || !k.pub) {
      const kp = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveKey']);
      k = { priv: await crypto.subtle.exportKey('jwk', kp.privateKey), pub: b64(await crypto.subtle.exportKey('raw', kp.publicKey)) };
      changed = true;
    }
    if (!k.spriv || !k.spub) {
      const sp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
      k.spriv = await crypto.subtle.exportKey('jwk', sp.privateKey);
      k.spub = b64(await crypto.subtle.exportKey('raw', sp.publicKey));
      changed = true;
    }
    if (changed) save('keys', k);
    myKeys = {
      priv: await crypto.subtle.importKey('jwk', k.priv, { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveKey']), pub: k.pub,
      spriv: await crypto.subtle.importKey('jwk', k.spriv, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']), spub: k.spub
    };
    if (changed) broadcastProfile();
  } catch (e) { console.warn('Schlüssel', e); }
}
const sharedKeys = new Map();
async function sharedKey(id) {
  const ek = people[id] && people[id].ek;
  if (!ek || !myKeys) return null;
  const ck = id + '|' + ek;
  if (sharedKeys.has(ck)) return sharedKeys.get(ck);
  const pub = await crypto.subtle.importKey('raw', unb64(ek), { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const k = await crypto.subtle.deriveKey({ name: 'ECDH', public: pub }, myKeys.priv, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  sharedKeys.set(ck, k);
  return k;
}
async function seal(to, obj) {
  const k = await sharedKey(to);
  if (!k) return null;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: te(me.id + '>' + to) }, k, te(JSON.stringify(obj)));
  return { iv: b64(iv), ct: b64(ct) };
}
async function unseal(from, env) {
  const k = await sharedKey(from);
  if (!k) return null;
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(env.iv), additionalData: te(from + '>' + me.id) }, k, unb64(env.ct));
  return JSON.parse(new TextDecoder().decode(pt));
}

// =====================================================================
//  2.3: Nachrichten an Offline-Freunde – Zustellung über gemeinsame Freunde
// =====================================================================
let relayBox = load('relaybox', []);   // Briefe, die ich für andere aufbewahre (verschlüsselt)
let relayDone = load('relaydone', []); // Zustellbestätigungen, die ich noch an den Absender geben muss
const RELAYABLE = new Set(['dm', 'gmsg', 'mop']);
function shareGroup(id) { return Object.values(groups).some((g) => g.members.includes(id) && g.members.includes(me.id)); }
function related(id) { return !!friends[id] || shareGroup(id); }
function relayBytes() { return relayBox.reduce((n, r) => n + r.ct.length, 0); }
function saveRelay() { save('relaybox', relayBox); }
const relaying = new Set();
async function tryRelay(e) {
  if (relaying.has(e)) return;
  e.relays = e.relays || [];
  if (e.relays.length >= 3 || !people[e.to] || !people[e.to].ek) return;
  const cands = Array.from(connSets.keys()).filter((id) => id !== e.to && isConnected(id) && related(id) && !e.relays.includes(id));
  if (!cands.length) return;
  relaying.add(e);
  try {
    const env = await seal(e.to, Object.assign({}, wire(e.payload), { ack: true }));
    if (!env) return;
    for (const r of cands.slice(0, 3 - e.relays.length)) {
      if (send(r, { t: 'relay-put', to: e.to, eid: e.payload.id, iv: env.iv, ct: env.ct })) e.relays.push(r);
    }
    save('outbox', outbox);
    if (e.payload.t === 'dm') markRelayed('dm:' + e.to, e.payload.id, e.relays);
  } catch (err) { console.warn('Weiterleitung', err); }
  finally { relaying.delete(e); }
}
function markRelayed(key, id, via) {
  const arr = DB['chat:' + key];
  if (!arr) return;
  const m = arr.find((x) => x.id === id);
  if (!m || !m.pending) return;
  m.via = via.slice(0, 3);
  save('chat:' + key, arr);
  chatVer[key] = (chatVer[key] || 0) + 1;
  if (currentChatKey() === key) renderMessages(false);
}
function onRelayPut(from, m) {
  const X = m.to;
  if (typeof X !== 'string' || !/^zynk-[a-z0-9]{6,24}$/.test(X) || X === me.id || X === from) return;
  if (!related(from) || !related(X)) return;
  if (typeof m.ct !== 'string' || typeof m.iv !== 'string' || m.ct.length > 3200000 || m.iv.length > 40) return;
  const eid = str(m.eid, 40);
  if (!relayBox.some((r) => r.eid === eid && r.to === X)) {
    const cutoff = Date.now() - 14 * 864e5;
    relayBox = relayBox.filter((r) => r.ts > cutoff);
    while (relayBox.length && (relayBox.length >= 400 || relayBytes() + m.ct.length > 60e6)) relayBox.shift();
    relayBox.push({ to: X, from, eid, iv: m.iv, ct: m.ct, ts: Date.now() });
    saveRelay();
  }
  if (isConnected(X)) deliverRelayed(X); else connectTo(X);
}
function deliverRelayed(X) {
  for (const r of relayBox) if (r.to === X) send(X, { t: 'relayed', from: r.from, eid: r.eid, iv: r.iv, ct: r.ct });
}
async function onRelayed(via, m) {
  const origin = m.from;
  if (typeof origin !== 'string' || origin === me.id || !related(origin)) return;
  let p = null;
  try { p = await unseal(origin, m); } catch (_) { p = null; }
  if (!p || typeof p !== 'object' || !RELAYABLE.has(p.t) || p.id !== m.eid) return;
  p.ack = false;
  handle(origin, p, true);
  send(via, { t: 'relay-ack', eid: m.eid, from: origin });
  if (isConnected(origin)) send(origin, { t: 'ack', id: p.id });
}
function onRelayAck(X, m) {
  const before = relayBox.length;
  const hit = relayBox.filter((r) => r.to === X && r.eid === m.eid);
  relayBox = relayBox.filter((r) => !(r.to === X && r.eid === m.eid));
  if (relayBox.length !== before) saveRelay();
  for (const r of hit) {
    if (isConnected(r.from)) send(r.from, { t: 'relay-done', to: X, eid: r.eid });
    else { relayDone.push({ origin: r.from, to: X, eid: r.eid, ts: Date.now() }); save('relaydone', relayDone); }
  }
}
function flushRelayDone(id) {
  const mine = relayDone.filter((d) => d.origin === id);
  if (!mine.length) return;
  for (const d of mine) send(id, { t: 'relay-done', to: d.to, eid: d.eid });
  relayDone = relayDone.filter((d) => d.origin !== id && d.ts > Date.now() - 30 * 864e5);
  save('relaydone', relayDone);
}
function onRelayDone(via, m) {
  const e = outbox.find((x) => x.to === m.to && x.payload.id === m.eid);
  if (!e || !(e.relays || []).includes(via)) return;
  onAck(m.to, m.eid);
}

// =====================================================================
//  2.3: Dateien verschicken (direkt PC zu PC, auch große .exe)
// =====================================================================
let myFiles = load('myfiles', {});   // fid -> { path, name, size, ts }
let gotFiles = load('gotfiles', {}); // fid -> { path }
let pendingFile = null;              // { path, name, size }
const transfers = new Map();         // fid -> { state, got, size, speed, err, conn }
const uploads = new Map();           // fid -> Map(peer -> { sent, size })
const MAX_FILE = 4 * 1024 ** 3;
const RISKY = /\.(exe|msi|bat|cmd|com|scr|ps1|vbs|js|jar|reg|lnk|hta|pif|cpl)$/i;
function fmtSize(n) {
  n = Number(n) || 0;
  if (n < 1024) return n + ' B';
  if (n < 1024 ** 2) return (n / 1024).toFixed(n < 10240 ? 1 : 0) + ' KB';
  if (n < 1024 ** 3) return (n / 1024 ** 2).toFixed(n < 10 * 1024 ** 2 ? 1 : 0) + ' MB';
  return (n / 1024 ** 3).toFixed(2) + ' GB';
}
function cleanFile(f) {
  if (!f || typeof f !== 'object' || typeof f.fid !== 'string' || !/^[a-z0-9]{6,40}$/.test(f.fid)) return null;
  const size = Number(f.size);
  if (!(size >= 0 && size <= MAX_FILE)) return null;
  const name = str(f.name, 150).replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').trim() || 'Datei';
  return { fid: f.fid, name, size };
}
function fileExt(name) { const m = /\.([a-z0-9]{1,6})$/i.exec(name || ''); return m ? m[1].toUpperCase() : 'DATEI'; }
async function pickAnyFile() {
  return new Promise((res) => {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.onchange = () => res(inp.files && inp.files[0]);
    inp.click();
  });
}
async function attachFile(file) {
  if (!file) return;
  if (file.type && file.type.startsWith('image/') && file.size < 15e6) return attachImage(file);
  const p = window.api.filePath ? window.api.filePath(file) : '';
  if (!p) return toast('Datei konnte nicht gelesen werden', 'err');
  if (file.size > MAX_FILE) return toast('Maximal 4 GB pro Datei', 'err');
  pendingFile = { path: p, name: file.name, size: file.size };
  renderAttachPreview();
  const i = $('#input'); if (i) i.focus();
}
function fileCardHTML(m) {
  const f = m.file;
  const own = m.from === me.id;
  const t = transfers.get(f.fid);
  const got = gotFiles[f.fid];
  const risky = RISKY.test(f.name);
  let status = '', actions = '', pct = null;
  if (own) {
    const up = uploads.get(f.fid);
    const active = up ? Array.from(up.values()).filter((x) => x.sent < x.size) : [];
    if (active.length) { pct = Math.round(100 * active[0].sent / Math.max(1, active[0].size)); status = `Wird gesendet … ${pct}%`; }
    else status = myFiles[f.fid] ? 'Bereit · lädt direkt von deinem PC' : 'Nicht mehr verfügbar';
    actions = myFiles[f.fid] ? `<button class="icon-btn sm" data-act="file-show" data-id="${esc(f.fid)}" title="Im Ordner zeigen">${I('folder', 16)}</button>` : '';
  } else if (t && (t.state === 'connecting' || t.state === 'receiving')) {
    pct = t.size ? Math.round(100 * t.got / t.size) : 0;
    status = t.state === 'connecting' ? 'Verbinde …' : `${pct}% · ${fmtSize(t.got)} von ${fmtSize(t.size)}${t.speed ? ' · ' + fmtSize(t.speed) + '/s' : ''}`;
    actions = `<button class="icon-btn sm danger" data-act="file-cancel" data-id="${esc(f.fid)}" title="Abbrechen">${I('x', 16)}</button>`;
  } else if (got) {
    status = 'Gespeichert in Downloads › Zynk';
    actions = `<button class="btn sm" data-act="file-open" data-id="${esc(f.fid)}">Öffnen</button><button class="icon-btn sm" data-act="file-show" data-id="${esc(f.fid)}" title="Im Ordner zeigen">${I('folder', 16)}</button>`;
  } else {
    const on = isConnected(m.from);
    status = t && t.state === 'error' ? `Fehlgeschlagen: ${esc(t.err || 'Verbindung weg')}` : on ? 'Bereit zum Herunterladen' : `Wartet, bis ${esc(nameOf(m.from))} online ist`;
    actions = `<button class="btn sm primary" data-act="file-dl" data-id="${esc(f.fid)}" data-from="${esc(m.from)}" ${on ? '' : 'disabled'}>${I('download', 15)} Herunterladen</button>`;
  }
  return `<div class="fcard ${risky ? 'risky' : ''}" data-fcard="${esc(f.fid)}">
    <div class="f-ico"><span>${esc(fileExt(f.name))}</span></div>
    <div class="f-info"><b title="${esc(f.name)}">${esc(f.name)}</b><small>${fmtSize(f.size)} · <span data-fstat>${status}</span></small>
      ${pct !== null ? `<div class="f-bar"><i style="width:${pct}%"></i></div>` : ''}</div>
    <div class="f-act">${actions}</div>
  </div>`;
}
let fileRenderTimer = 0;
function refreshFileCards() {
  if (fileRenderTimer) return;
  fileRenderTimer = setTimeout(() => {
    fileRenderTimer = 0;
    const k = currentChatKey();
    if (!k) return;
    for (const el of $$('[data-fcard]')) {
      const m = chatMsgs(k).find((x) => x.file && x.file.fid === el.dataset.fcard);
      if (m) el.outerHTML = fileCardHTML(m);
    }
  }, 120);
}
function findFileMsg(fid) {
  for (const key of Object.keys(DB)) {
    if (!key.startsWith('chat:')) continue;
    const m = DB[key].find((x) => x.file && x.file.fid === fid);
    if (m) return m;
  }
  return null;
}
// Empfänger: Datei vom Absender holen
function startDownload(fid, from) {
  const m = findFileMsg(fid);
  if (!m || m.from !== from) return;
  if (!isConnected(from) || !peer || !peer.open) return toast(`${nameOf(from)} muss online sein`, 'err');
  const t = { state: 'connecting', got: 0, size: m.file.size, speed: 0, conn: null, path: null, started: false };
  transfers.set(fid, t);
  refreshFileCards();
  let c;
  try { c = peer.connect(from, { reliable: true, serialization: 'raw', metadata: { from: me.id, ft: fid } }); } catch (e) { t.state = 'error'; t.err = 'Verbindung'; return refreshFileCards(); }
  t.conn = c;
  let lastT = Date.now(), lastB = 0, finished = false;
  const fail = async (why) => {
    if (finished) return;
    finished = true;
    t.state = 'error'; t.err = why;
    if (t.started) await window.api.fileEnd(fid, false);
    try { c.close(); } catch (_) {}
    refreshFileCards();
  };
  const timeout = setTimeout(() => { if (t.state === 'connecting') fail('Keine Antwort'); }, 25000);
  c.on('data', async (d) => {
    if (typeof d === 'string') {
      let o; try { o = JSON.parse(d); } catch (_) { return; }
      if (o.t === 'meta') {
        clearTimeout(timeout);
        t.size = Number(o.size) || m.file.size;
        t.path = await window.api.fileBegin(fid, m.file.name, t.size);
        t.started = true;
        t.state = 'receiving';
        c.send(JSON.stringify({ t: 'go' }));
        refreshFileCards();
      } else if (o.t === 'end') {
        if (finished) return;
        if (t.got !== t.size) return fail('Unvollständig');
        finished = true;
        const r = await window.api.fileEnd(fid, true);
        transfers.delete(fid);
        if (r) { gotFiles[fid] = { path: r.path }; save('gotfiles', gotFiles); sfx('msg'); toast(`${m.file.name} gespeichert`, 'ok'); }
        try { c.close(); } catch (_) {}
        refreshFileCards();
      } else if (o.t === 'err') fail(o.why || 'Nicht verfügbar');
      return;
    }
    if (!t.started || finished) return;
    const u8 = d instanceof ArrayBuffer ? new Uint8Array(d) : d && d.buffer ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength) : null;
    if (!u8) return;
    window.api.fileChunk(fid, u8);
    t.got += u8.byteLength;
    const now = Date.now();
    if (now - lastT > 700) { t.speed = Math.round((t.got - lastB) * 1000 / (now - lastT)); lastT = now; lastB = t.got; refreshFileCards(); }
  });
  c.on('close', () => { if (!finished) fail('Verbindung getrennt'); });
  c.on('error', () => fail('Verbindung'));
}
function cancelDownload(fid) {
  const t = transfers.get(fid);
  if (!t) return;
  try { t.conn && t.conn.close(); } catch (_) {}
  if (t.started) window.api.fileEnd(fid, false);
  transfers.delete(fid);
  refreshFileCards();
}
// Absender: Datei an Freund ausliefern
function serveFile(c) {
  const fid = String(c.metadata.ft || '');
  const who = c.peer;
  const fail = (why) => { try { c.send(JSON.stringify({ t: 'err', why })); } catch (_) {} setTimeout(() => { try { c.close(); } catch (_) {} }, 400); };
  c.on('open', async () => {
    const f = myFiles[fid];
    if (!related(who)) return fail('Kein Zugriff');
    if (!f) return fail('Datei nicht mehr verfügbar');
    const st = await window.api.fileStat(f.path);
    if (!st) return fail('Datei wurde verschoben oder gelöscht');
    c.send(JSON.stringify({ t: 'meta', size: st.size, name: f.name }));
    c._size = st.size;
  });
  c.on('data', async (d) => {
    if (typeof d !== 'string') return;
    let o; try { o = JSON.parse(d); } catch (_) { return; }
    if (o.t !== 'go' || c._going) return;
    c._going = true;
    const f = myFiles[fid];
    const size = c._size;
    if (!uploads.has(fid)) uploads.set(fid, new Map());
    const up = { sent: 0, size };
    uploads.get(fid).set(who, up);
    const dc = () => c.dataChannel;
    const CH = 64 * 1024, RD = 1024 * 1024;
    try {
      let off = 0;
      while (off < size && c.open) {
        const buf = await window.api.fileRead(f.path, off, Math.min(RD, size - off));
        if (!buf || !buf.byteLength) throw new Error('Lesefehler');
        for (let i = 0; i < buf.byteLength && c.open; i += CH) {
          while (c.open && dc() && dc().bufferedAmount > 6 * 1024 * 1024) await new Promise((r) => setTimeout(r, 15));
          const part = buf.slice(i, Math.min(i + CH, buf.byteLength));
          c.send(part.buffer);
        }
        off += buf.byteLength;
        up.sent = off;
        refreshFileCards();
      }
      if (c.open) c.send(JSON.stringify({ t: 'end' }));
    } catch (e) { fail('Lesefehler'); }
    refreshFileCards();
  });
  c.on('close', () => { const m = uploads.get(fid); if (m) { m.delete(who); refreshFileCards(); } });
  c.on('error', () => {});
}

// =====================================================================
//  2.3: Namens-Effekte & Profil-Effekte (wie Nitro – nur gratis)
// =====================================================================
const NAME_FX = [['none', 'Normal'], ['glow', 'Leuchten'], ['rainbow', 'Regenbogen'], ['gradient', 'Verlauf'], ['wave', 'Welle'], ['neon', 'Neon'], ['fire', 'Feuer'], ['ocean', 'Ozean'], ['toxic', 'Toxic'], ['gold', 'Gold'], ['chrome', 'Chrom'], ['glitch', 'Glitch']];
const NAME_FONTS = [['', 'Standard'], ['bold', 'Fett'], ['mono', 'Code'], ['serif', 'Elegant'], ['hand', 'Handschrift'], ['impact', 'Impact']];
const PROFILE_FX = [['none', 'Keiner'], ['sparkles', 'Funkeln'], ['aurora', 'Polarlicht'], ['flames', 'Flammen'], ['snow', 'Schnee'], ['hearts', 'Herzen'], ['bubbles', 'Blasen'], ['meteors', 'Sternschnuppen']];
const RINGS = [['none', 'Kein Rahmen'], ['glow', 'Glühen'], ['rainbow', 'Regenbogen'], ['pulse', 'Puls'], ['fire', 'Feuer'], ['ice', 'Eis'], ['orbit', 'Orbit']];
const has = (list, v) => list.some((x) => x[0] === v);
function cleanNameFx(f) {
  if (!f || typeof f !== 'object') return null;
  const s = has(NAME_FX, f.s) ? f.s : 'none';
  const font = has(NAME_FONTS, f.f) ? f.f : '';
  if (s === 'none' && !font) return null;
  return { s, f: font, c1: isHex(f.c1) ? f.c1 : '#ffffff', c2: isHex(f.c2) ? f.c2 : '#7d7d86' };
}
function cleanProfileFx(f) {
  if (!f || typeof f !== 'object') return null;
  const e = has(PROFILE_FX, f.e) ? f.e : 'none';
  const r = has(RINGS, f.r) ? f.r : 'none';
  if (e === 'none' && r === 'none') return null;
  return { e, r, c: isHex(f.c) ? f.c : '#ffffff' };
}
function nameHTML(p) {
  p = p || {};
  const name = esc(p.name || '?');
  const fx = p.nameFx;
  if (!fx) return `<span class="nm">${name}</span>`;
  return `<span class="nm nfx-${fx.s}${fx.f ? ' nf-' + fx.f : ''}" style="--n1:${fx.c1};--n2:${fx.c2}" data-t="${name}">${name}</span>`;
}
function ringClass(p) {
  const r = p && p.profileFx && p.profileFx.r;
  return r && r !== 'none' ? ` ring ring-${r}` : '';
}
function rnd(seed) { let x = hashStr(String(seed)).split('').reduce((a, c) => a * 31 + c.charCodeAt(0) >>> 0, 7); return () => ((x = (x * 1103515245 + 12345) >>> 0) / 4294967296); }
function profileFxHTML(p) {
  const fx = p && p.profileFx;
  if (!fx || fx.e === 'none') return '';
  const R = rnd(fx.e + (p.id || ''));
  const n = { sparkles: 20, aurora: 3, flames: 22, snow: 34, hearts: 12, bubbles: 16, meteors: 5 }[fx.e] || 0;
  let parts = '';
  for (let i = 0; i < n; i++) {
    const x = (R() * 100).toFixed(1), y = (R() * 100).toFixed(1), d = (2 + R() * 4).toFixed(2), del = (-R() * 6).toFixed(2), s = (0.5 + R()).toFixed(2);
    parts += `<i style="--x:${x}%;--y:${y}%;--d:${d}s;--del:${del}s;--s:${s}"></i>`;
  }
  return `<div class="pfx pfx-${fx.e}" style="--pc:${fx.c}">${parts}</div>`;
}

// =====================================================================
//  2.4: Owner-Status (signierte Befehle, Owner-Panel)
// =====================================================================
const OWNER_PUB = {"kty":"EC","crv":"P-256","x":"XQLeF_xM_LHWnl24ivUO624KFNsYvcrNWQ7kckWYMrA","y":"iXYqTntFTlUzG2yeJ7XtC_-FmBBmxQ39SXmGqrM-ZrE"};
let APP_VER = '0.0.0';
let ownerVerifyKey = null, ownerPriv = null;
let ownerCmds = load('ownercmds', []);      // [{ raw, sig }]
let seenAnnounce = load('seenann', {});
let census = load('census', {});            // nur beim Owner: id -> Bericht
const censusParent = new Map();             // cid -> Peer, über den die Anfrage kam
const myCensus = new Set();
function verCmp(a, b) { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); } return 0; }
async function initOwner() {
  try { APP_VER = await window.api.version(); } catch (_) {}
  try { ownerVerifyKey = await crypto.subtle.importKey('jwk', OWNER_PUB, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']); } catch (e) { console.warn(e); }
  const k = load('ownerkey', null);
  if (k) { try { ownerPriv = await crypto.subtle.importKey('jwk', k, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']); } catch (_) { ownerPriv = null; } }
  applyOwnerState();
}
const isOwner = () => !!ownerPriv;
async function verifyCmd(o) {
  if (!ownerVerifyKey || !o || typeof o.raw !== 'string' || typeof o.sig !== 'string' || o.raw.length > 4000) return null;
  try {
    const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, ownerVerifyKey, unb64(o.sig), te(o.raw));
    if (!ok) return null;
    const c = JSON.parse(o.raw);
    return c && typeof c.id === 'string' && typeof c.type === 'string' && typeof c.ts === 'number' ? c : null;
  } catch (_) { return null; }
}
const parsedCmd = (o) => { try { return JSON.parse(o.raw); } catch (_) { return {}; } };
async function ownerSend(type, data) {
  if (!ownerPriv) { toast('Kein Owner-Schlüssel', 'err'); return null; }
  const cmd = Object.assign({ id: uid(), type, ts: Date.now() }, data);
  const raw = JSON.stringify(cmd);
  const sig = b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, ownerPriv, te(raw)));
  if (type === 'census') myCensus.add(cmd.id);
  await onOwnerMsg(null, { raw, sig });
  return cmd;
}
async function onOwnerMsg(from, o) {
  const c = await verifyCmd(o);
  if (!c) return;
  if (c.type === 'census') return onCensus(from, c, o);
  if (ownerCmds.some((x) => parsedCmd(x).id === c.id)) return;
  ownerCmds.push({ raw: o.raw, sig: o.sig });
  ownerCmds.sort((a, b) => parsedCmd(a).ts - parsedCmd(b).ts);
  if (ownerCmds.length > 300) ownerCmds = ownerCmds.slice(-300);
  save('ownercmds', ownerCmds);
  for (const id of connSets.keys()) if (id !== from) send(id, { t: 'owner', raw: o.raw, sig: o.sig });
  applyOwnerState();
}
function shareOwnerCmds(id) { for (const o of ownerCmds) send(id, { t: 'owner', raw: o.raw, sig: o.sig }); }
function ownerState() {
  const banned = {}; let minVer = '0.0.0'; const ann = [];
  for (const o of ownerCmds) {
    const c = parsedCmd(o);
    if (c.type === 'ban' && typeof c.target === 'string') banned[c.target] = { reason: str(c.reason, 200), ts: c.ts, name: str(c.name, 32) };
    if (c.type === 'unban') delete banned[c.target];
    if (c.type === 'minver' && /^\d+\.\d+\.\d+$/.test(c.version || '')) minVer = c.version;
    if (c.type === 'announce' && c.text) ann.push(c);
  }
  return { banned, minVer, ann };
}
function isBanned(id) { return !!ownerState().banned[id]; }
function applyOwnerState() {
  if (!me || !me.id) return;
  const st = ownerState();
  for (const id of Object.keys(st.banned)) {
    if (id === me.id) continue;
    const set = connSets.get(id);
    if (set) for (const c of Array.from(set)) { try { c.close(); } catch (_) {} }
  }
  let html = '';
  if (st.banned[me.id] && !isOwner()) {
    html = `<div class="olock"><div class="olock-box">${LOGO(56)}<h1>Du wurdest gesperrt</h1><p>Der Owner von Zynk hat deinen Zugang gesperrt.</p>${st.banned[me.id].reason ? `<p class="muted">Grund: ${esc(st.banned[me.id].reason)}</p>` : ''}</div></div>`;
  } else if (verCmp(APP_VER, st.minVer) < 0 && !isOwner()) {
    html = `<div class="olock"><div class="olock-box">${LOGO(56)}<h1>Update nötig</h1><p>Diese Version (${esc(APP_VER)}) wird nicht mehr unterstützt. Bitte installiere Version ${esc(st.minVer)} oder neuer.</p><button class="btn primary" data-act="owner-update">${I('download', 16)} Jetzt updaten</button></div></div>`;
    try { window.api.checkUpdate(); } catch (_) {}
  }
  let lock = $('#owner-lock');
  if (!lock && html) { lock = document.createElement('div'); lock.id = 'owner-lock'; document.body.appendChild(lock); }
  if (lock) lock.innerHTML = html;
  for (const a of st.ann) {
    if (seenAnnounce[a.id] || Date.now() - a.ts > 14 * 864e5) continue;
    seenAnnounce[a.id] = Date.now(); save('seenann', seenAnnounce);
    modal(`<div class="ann-box"><div class="ann-top">${LOGO(34)}<div><small>ANKÜNDIGUNG VOM ZYNK-TEAM</small><b>${esc(str(a.title, 80) || 'Neuigkeiten')}</b></div></div><p>${fmtText(str(a.text, 1500))}</p><div class="mfoot"><button class="btn primary" data-close>Alles klar</button></div></div>`, { cls: 'ann-modal' });
    try { sfx('msg'); } catch (_) {}
    break;
  }
  if (typeof window.__ownerRefresh === 'function') window.__ownerRefresh();
  checkLicenseRevoked();
  renderAll();
}
// ---------- Netzwerk-Scan: Anfrage läuft durchs ganze Netz, Antworten verschlüsselt zurück ----------
async function onCensus(from, c, o) {
  if (censusParent.has(c.id) || (from !== null && myCensus.has(c.id)) || Date.now() - c.ts > 10 * 60000) return;
  censusParent.set(c.id, from);
  for (const id of connSets.keys()) if (id !== from) send(id, { t: 'owner', raw: o.raw, sig: o.sig });
  if (from === null || typeof c.ek !== 'string' || !myKeys) return;
  try {
    const report = { id: me.id, name: me.name, ver: APP_VER, kid: license ? license.kid : null, status: me.status, friends: Object.keys(friends).length, groups: Object.keys(groups).length, activity: me.activity ? me.activity.name : null };
    const pub = await crypto.subtle.importKey('raw', unb64(c.ek), { name: 'ECDH', namedCurve: 'P-256' }, false, []);
    const k = await crypto.subtle.deriveKey({ name: 'ECDH', public: pub }, myKeys.priv, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, te(JSON.stringify(report)));
    send(from, { t: 'census-r', cid: c.id, ek: myKeys.pub, iv: b64(iv), ct: b64(ct) });
  } catch (_) {}
}
async function onCensusReply(from, m) {
  if (typeof m.cid !== 'string' || typeof m.ct !== 'string' || typeof m.ek !== 'string' || typeof m.iv !== 'string' || m.ct.length > 4000) return;
  if (myCensus.has(m.cid)) {
    try {
      const pub = await crypto.subtle.importKey('raw', unb64(m.ek), { name: 'ECDH', namedCurve: 'P-256' }, false, []);
      const k = await crypto.subtle.deriveKey({ name: 'ECDH', public: pub }, myKeys.priv, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
      const r = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(m.iv) }, k, unb64(m.ct))));
      if (!r || typeof r.id !== 'string' || !/^zynk-[a-z0-9]{6,24}$/.test(r.id)) return;
      census[r.id] = { id: r.id, name: str(r.name, 32), ver: str(r.ver, 12), kid: Number.isInteger(r.kid) ? r.kid : null, status: str(r.status, 12), friends: Number(r.friends) || 0, groups: Number(r.groups) || 0, activity: r.activity ? str(r.activity, 60) : null, seen: Date.now() };
      save('census', census);
      if (typeof window.__ownerRefresh === 'function') window.__ownerRefresh();
    } catch (_) {}
    return;
  }
  const parent = censusParent.get(m.cid);
  if (parent) send(parent, m);
}
async function startCensus() {
  if (!myKeys) return toast('Einen Moment, Schlüssel werden noch erstellt', 'err');
  census[me.id] = { id: me.id, name: me.name, ver: APP_VER, status: me.status, friends: Object.keys(friends).length, groups: Object.keys(groups).length, activity: me.activity ? me.activity.name : null, seen: Date.now() };
  save('census', census);
  await ownerSend('census', { ek: myKeys.pub });
}
async function importOwnerKey() {
  const f = await pickAnyFile();
  if (!f) return false;
  try {
    const j = JSON.parse(await f.text());
    const k = j.zynkOwnerKey;
    if (!k || k.x !== OWNER_PUB.x || k.y !== OWNER_PUB.y || !k.d) { toast('Das ist nicht der Zynk-Owner-Schlüssel', 'err'); return false; }
    ownerPriv = await crypto.subtle.importKey('jwk', k, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
    save('ownerkey', k);
    toast('Willkommen, Owner 👑', 'ok');
    applyOwnerState();
    return true;
  } catch (_) { toast('Datei konnte nicht gelesen werden', 'err'); return false; }
}
function ownerUsers() {
  const all = {};
  for (const [id, p] of Object.entries(people)) all[id] = { id, name: p.name, ver: p.ver || '', kid: p.kid || null, online: isConnected(id), activity: p.activity ? p.activity.name : null, friend: !!friends[id] };
  for (const [id, r] of Object.entries(census)) all[id] = Object.assign(all[id] || {}, { id, name: r.name, ver: r.ver, kid: r.kid || (all[id] && all[id].kid) || null, seen: r.seen, friends: r.friends, groups: r.groups, activity: r.activity, online: isConnected(id) || (Date.now() - r.seen < 15 * 60000) });
  all[me.id] = Object.assign(all[me.id] || {}, { id: me.id, name: me.name, ver: APP_VER, kid: license ? license.kid : null, online: true, me: true });
  return Object.values(all).sort((a, b) => (b.online - a.online) || String(a.name).localeCompare(String(b.name)));
}
function ownerPanel(body, isCur) {
  const fmtAgo = (t) => { if (!t) return '–'; const m = Math.floor((Date.now() - t) / 60000); return m < 1 ? 'gerade eben' : m < 60 ? `vor ${m} Min.` : m < 1440 ? `vor ${Math.floor(m / 60)} Std.` : `vor ${Math.floor(m / 1440)} T.`; };
  const draw = () => {
    if (!isCur()) { window.__ownerRefresh = null; return; }
    const st = ownerState();
    const users = ownerUsers();
    const onl = users.filter((u) => u.online).length;
    const q = (body.querySelector('[data-oq]') || {}).value || '';
    const list = users.filter((u) => !q || (u.name + ' ' + u.id).toLowerCase().includes(q.toLowerCase()));
    const kidCount = {};
    for (const u of users) if (u.kid) kidCount[u.kid] = (kidCount[u.kid] || 0) + 1;
    const revoked = revokedKids();
    const verCount = {};
    for (const u of users) if (u.ver) verCount[u.ver] = (verCount[u.ver] || 0) + 1;
    const sc = body.scrollTop;
    body.innerHTML = `<h2 class="own-h">${I('crown', 22)} Owner-Panel</h2>
      <p class="muted">Nur du siehst diesen Bereich. Befehle sind mit deinem Owner-Schlüssel signiert, deshalb kann sie niemand fälschen. Sie verbreiten sich von PC zu PC durchs ganze Netz.</p>
      <div class="own-stats">
        <div><b>${users.length}</b><small>Nutzer bekannt</small></div>
        <div><b>${onl}</b><small>gerade online</small></div>
        <div><b>${Object.keys(st.banned).length}</b><small>gesperrt</small></div>
        <div><b>${esc(APP_VER)}</b><small>deine Version</small></div>
      </div>
      <div class="own-sec">
        <div class="own-row"><h3>Nutzer</h3><button class="btn primary sm" data-o="scan">${I('signal', 15)} Netzwerk scannen</button></div>
        <small class="muted">Der Scan fragt alle erreichbaren Zynk-Apps (auch Freunde von Freunden) nach Name, Version und Status. Antworten kommen verschlüsselt nur bei dir an.</small>
        <input class="own-search" data-oq placeholder="Suchen nach Name oder Code" value="${esc(q)}">
        <div class="own-list">${list.map((u) => {
          const b = st.banned[u.id];
          return `<div class="own-user ${b ? 'banned' : ''}">
            <i class="sdot inline ${u.online ? 's-online' : 's-offline'}"></i>
            <div class="ou-main"><b>${esc(u.name || '?')}${u.me ? ' (du)' : ''}</b><small class="mono">${esc(u.id)}</small></div>
            <div class="ou-key ${u.kid && kidCount[u.kid] > 1 ? 'dup' : ''} ${u.kid && revoked.has(u.kid) ? 'rev' : ''}" title="${u.kid && kidCount[u.kid] > 1 ? 'Dieser Key wird von mehreren benutzt!' : 'Beta-Key-Nummer'}">${u.kid ? 'Key #' + u.kid + (kidCount[u.kid] > 1 ? ' ⚠' : '') : u.me ? 'Owner' : 'kein Key'}</div>
            ${u.kid && !u.me ? (revoked.has(u.kid) ? `<button class="btn sm" data-o="unrevoke" data-kid="${u.kid}">Key frei</button>` : `<button class="btn sm" data-o="revoke" data-kid="${u.kid}" data-name="${esc(u.name || '')}">Key sperren</button>`) : ''}
            <div class="ou-meta"><span>${u.ver ? 'v' + esc(u.ver) : '–'}</span><small>${u.online ? 'online' : 'zuletzt ' + fmtAgo(u.seen)}${u.activity ? ' · spielt ' + esc(u.activity) : ''}${u.friends != null ? ' · ' + u.friends + ' Freunde' : ''}</small></div>
            ${u.me ? '' : b ? `<button class="btn sm" data-o="unban" data-id="${esc(u.id)}">Entsperren</button>` : `<button class="btn sm danger" data-o="ban" data-id="${esc(u.id)}" data-name="${esc(u.name || '')}">Sperren</button>`}
          </div>`;
        }).join('') || '<p class="muted">Noch niemand gefunden. Drück auf „Netzwerk scannen“.</p>'}</div>
        ${Object.keys(verCount).length ? `<small class="muted">Versionen: ${Object.entries(verCount).map(([v, n]) => `v${esc(v)} × ${n}`).join(' · ')}</small>` : ''}
      </div>
      <div class="own-sec">
        <h3>Ankündigung an alle</h3>
        <input data-ot maxlength="80" placeholder="Titel, z. B. Neues Update!">
        <textarea data-ox rows="3" maxlength="1500" placeholder="Nachricht, die bei allen als Fenster aufgeht"></textarea>
        <div class="row"><button class="btn primary" data-o="announce">${I('bell', 15)} An alle senden</button></div>
      </div>
      <div class="own-sec">
        <h3>Update erzwingen</h3>
        <small class="muted">Wer eine ältere Version hat, kann Zynk erst wieder nutzen, wenn er updatet. Aktuell: ${st.minVer === '0.0.0' ? 'aus' : 'mindestens v' + esc(st.minVer)}</small>
        <div class="row"><input data-ov placeholder="z. B. ${esc(APP_VER)}" value="${esc(APP_VER)}" style="max-width:140px"><button class="btn" data-o="minver">Mindestversion setzen</button>${st.minVer !== '0.0.0' ? '<button class="btn ghost" data-o="minver-off">Aus</button>' : ''}</div>
      </div>
      <div class="own-sec">
        <h3>Verlauf</h3>
        <div class="own-log">${ownerCmds.slice().reverse().slice(0, 25).map((o) => { const c = parsedCmd(o); const t = { ban: 'Gesperrt', unban: 'Entsperrt', announce: 'Ankündigung', minver: 'Mindestversion', revoke: 'Key gesperrt', unrevoke: 'Key frei' }[c.type] || c.type; return `<div><small>${new Date(c.ts).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</small><b>${esc(t)}</b><span>${esc((c.kid ? '#' + c.kid + ' ' : '') + (c.name || c.target || c.title || c.version || ''))}</span></div>`; }).join('') || '<p class="muted">Noch keine Befehle.</p>'}</div>
      </div>`;
    body.scrollTop = sc;
  };
  window.__ownerRefresh = () => { const f = document.activeElement; if (f && body.contains(f) && (f.matches('input,textarea'))) return; draw(); };
  draw();
  body.oninput = (e) => { if (isCur() && e.target.matches('[data-oq]')) { const pos = e.target.selectionStart; draw(); const i = body.querySelector('[data-oq]'); i.focus(); i.setSelectionRange(pos, pos); } };
  body.onclick = async (e) => {
    if (!isCur()) return;
    const b = e.target.closest('[data-o]');
    if (!b) return;
    const o = b.dataset.o;
    if (o === 'scan') { await startCensus(); toast('Scan läuft – Antworten kommen in den nächsten Sekunden', 'ok'); draw(); }
    if (o === 'ban') {
      const reason = '';
      const ok = await confirmBox('Nutzer sperren?', `${b.dataset.name || b.dataset.id} kann Zynk dann nicht mehr benutzen, und alle Apps trennen die Verbindung zu ihm.`, 'Sperren');
      if (ok) { await ownerSend('ban', { target: b.dataset.id, name: b.dataset.name, reason }); toast('Gesperrt', 'ok'); }
    }
    if (o === 'unban') { await ownerSend('unban', { target: b.dataset.id }); toast('Entsperrt', 'ok'); }
    if (o === 'revoke') {
      const ok = await confirmBox(`Key #${b.dataset.kid} sperren?`, 'Jeder, der diesen Key benutzt, wird sofort aus Zynk ausgesperrt und braucht einen neuen Key.', 'Key sperren');
      if (ok) { await ownerSend('revoke', { kid: Number(b.dataset.kid), name: b.dataset.name }); toast('Key gesperrt', 'ok'); }
    }
    if (o === 'unrevoke') { await ownerSend('unrevoke', { kid: Number(b.dataset.kid) }); toast('Key wieder frei', 'ok'); }
    if (o === 'announce') {
      const title = body.querySelector('[data-ot]').value.trim(), text = body.querySelector('[data-ox]').value.trim();
      if (!text) return toast('Schreib erst eine Nachricht', 'err');
      await ownerSend('announce', { title, text });
      toast('Ankündigung verschickt', 'ok');
    }
    if (o === 'minver') {
      const v = body.querySelector('[data-ov]').value.trim();
      if (!/^\d+\.\d+\.\d+$/.test(v)) return toast('Version so schreiben: 2.4.0', 'err');
      const ok = await confirmBox('Update erzwingen?', `Alle mit einer Version unter ${v} müssen updaten, bevor sie Zynk wieder benutzen können.`, 'Erzwingen');
      if (ok) { await ownerSend('minver', { version: v }); toast('Mindestversion gesetzt', 'ok'); }
    }
    if (o === 'minver-off') { await ownerSend('minver', { version: '0.0.0' }); toast('Erzwungenes Update aus', 'ok'); }
    draw();
  };
}

// =====================================================================
//  2.5: Sicherheit – Ende-zu-Ende-Prüfung jeder Verbindung
//  Jede Person hat einen eigenen Signatur-Schlüssel. Beim Verbinden
//  unterschreibt jeder die Verschlüsselungs-Fingerabdrücke (DTLS) der
//  Verbindung. Ein Angreifer dazwischen (auch der Vermittlungsdienst)
//  fällt dadurch sofort auf.
// =====================================================================
const authState = new Map();   // peerId -> 'pending' | 'ok' | 'legacy' | 'bad'
const authQueue = new Map();   // peerId -> [msg]
let secAlerts = load('secalerts', {}); // peerId -> { ts, why }
let blocked = load('blocked', {});
const AUTH_FREE = new Set(['hello', 'profile', 'get-img', 'pimg']);
function fpOf(pc, which) {
  try {
    const d = pc && (which === 'local' ? pc.localDescription : pc.remoteDescription);
    const m = d && /a=fingerprint:\S+ ([0-9A-Fa-f:]+)/.exec(d.sdp || '');
    return m ? m[1].toUpperCase() : '';
  } catch (_) { return ''; }
}
async function signText(text) { return b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, myKeys.spriv, te(text))); }
const verifyKeys = new Map();
async function verifyText(spubB64, text, sig) {
  try {
    let k = verifyKeys.get(spubB64);
    if (!k) { k = await crypto.subtle.importKey('raw', unb64(spubB64), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']); verifyKeys.set(spubB64, k); }
    return await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, k, unb64(sig), te(text));
  } catch (_) { return false; }
}
function isVerified(id) { return authState.get(id) === 'ok'; }
function secStatus(id) {
  if (secAlerts[id]) return 'bad';
  return authState.get(id) || (people[id] && people[id].sk ? 'known' : 'unknown');
}
function authOnOpen(c) {
  if (!isConnected(c.peer) || !authState.has(c.peer) || authState.get(c.peer) === 'bad') authState.set(c.peer, 'pending');
  c._nonce = b64(crypto.getRandomValues(new Uint8Array(18)));
  try { rawSend(c, { t: 'auth-chal', n: c._nonce }); } catch (_) {}
  setTimeout(() => {
    if (!c.open || c._authed) return;
    const p = people[c.peer];
    if (p && p.sk) secFail(c, 'Keine gültige Bestätigung erhalten');
    else if (authState.get(c.peer) === 'pending') authOk(c, 'legacy');
  }, 15000);
}
async function authOnChal(c, d) {
  if (typeof d.n !== 'string' || d.n.length > 64 || !myKeys || !myKeys.spriv) return;
  const text = `zynk-auth-v1|${me.id}|${c.peer}|${d.n}|${fpOf(c.peerConnection, 'local')}|${fpOf(c.peerConnection, 'remote')}`;
  try { rawSend(c, { t: 'auth-resp', sig: await signText(text) }); } catch (_) {}
}
async function authOnResp(c, d) {
  const p = people[c.peer];
  if (!p || !p.sk || typeof d.sig !== 'string') return;
  const text = `zynk-auth-v1|${c.peer}|${me.id}|${c._nonce}|${fpOf(c.peerConnection, 'remote')}|${fpOf(c.peerConnection, 'local')}`;
  if (await verifyText(p.sk, text, d.sig)) authOk(c, 'ok');
  else secFail(c, 'Unterschrift passt nicht – jemand versucht sich als diese Person auszugeben oder hängt sich dazwischen');
}
function authOk(c, level) {
  c._authed = true;
  if (authState.get(c.peer) !== 'ok') authState.set(c.peer, level);
  const q = authQueue.get(c.peer) || [];
  authQueue.delete(c.peer);
  for (const m of q) handle(c.peer, m);
  renderAll();
  syncOverlay(true);
}
function secFail(c, why) {
  authState.set(c.peer, 'bad');
  authQueue.delete(c.peer);
  const p = people[c.peer];
  const first = !secAlerts[c.peer];
  secAlerts[c.peer] = { ts: Date.now(), why };
  save('secalerts', secAlerts);
  try { c.close(); } catch (_) {}
  if (first) {
    toast(`Sicherheitswarnung: Verbindung zu ${p ? p.name : c.peer} blockiert`, 'err');
    try { sfx('req'); } catch (_) {}
  }
  renderAll();
}
// Wird von handle() gefragt: darf diese Nachricht schon verarbeitet werden?
function authGate(from, m) {
  if (AUTH_FREE.has(m.t) || m.t === 'owner' || m.t === 'census-r') return true;
  const st = authState.get(from);
  if (st === 'ok' || st === 'legacy') return true;
  if (st === 'bad') return false;
  // Ältere Zynk-Version ohne Schlüssel: nicht warten, sondern als „verschlüsselt, ungeprüft“ zulassen
  if (people[from] && !people[from].sk && isConnected(from)) { authState.set(from, 'legacy'); return true; }
  const q = authQueue.get(from) || [];
  if (q.length < 400) q.push(m);
  authQueue.set(from, q);
  return false;
}
// Schlüssel festhalten (wie bei Signal): einmal gelernt, nie still überschrieben
function pinKeys(from, p, raw) {
  const old = people[from] || {};
  const sk = typeof raw.sk === 'string' && raw.sk.length < 200 ? raw.sk : null;
  const ek = typeof raw.ek === 'string' && raw.ek.length < 200 ? raw.ek : null;
  p.sk = old.sk || sk;
  p.ek = old.sk ? old.ek : (old.ek || ek);
  p.verified = !!old.verified && p.sk === old.sk;
  if (old.sk && sk && sk !== old.sk) {
    p.pendingKeys = { sk, ek };
    if (!secAlerts[from]) { secAlerts[from] = { ts: Date.now(), why: 'Der Sicherheitsschlüssel hat sich geändert' }; save('secalerts', secAlerts); }
  } else if (old.sk && !sk) {
    if (!secAlerts[from]) { secAlerts[from] = { ts: Date.now(), why: 'Die Gegenseite hat keinen Sicherheitsschlüssel mehr (älteres oder gefälschtes Zynk)' }; save('secalerts', secAlerts); }
  } else if (old.pendingKeys) p.pendingKeys = old.pendingKeys;
  return p;
}
function trustNewKeys(id) {
  const p = people[id];
  if (!p) return;
  if (p.pendingKeys) { p.sk = p.pendingKeys.sk; p.ek = p.pendingKeys.ek; delete p.pendingKeys; }
  else { p.sk = null; }
  p.verified = false;
  delete secAlerts[id];
  save('secalerts', secAlerts);
  authState.delete(id);
  save('people', people);
  peopleVer++;
  connectTo(id);
  renderAll();
}
// Sicherheitsnummer zum Vergleichen (wie bei Signal/WhatsApp)
async function safetyNumber(a, b) {
  const keys = [a, b].filter(Boolean).sort();
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', te('zynk-safety|' + keys.join('|'))));
  let out = '';
  for (let i = 0; i < 12; i++) out += String(((h[i * 2] << 8) | h[i * 2 + 1]) % 100000).padStart(5, '0') + (i % 4 === 3 ? '\n' : ' ');
  return out.trim();
}
// Anrufe & Streams: auch deren Verschlüsselung wird gegengeprüft
function sendCallFp(id, call, kind) {
  const pc = call && call.peerConnection;
  if (!pc) return;
  send(id, { t: 'call-fp', kind, l: fpOf(pc, 'local'), r: fpOf(pc, 'remote') });
}
function onCallFp(from, m) {
  if (typeof m.l !== 'string' || typeof m.r !== 'string') return;
  const mem = members.get(from);
  const cands = [];
  if (m.kind === 'voice' && mem && mem.voice) cands.push(mem.voice);
  if (m.kind === 'screen') { const o = screenOut.get(from); if (o) cands.push(o); const i = screenIn.get(from); if (i) cands.push(i.call); }
  if (!cands.length) return;
  const ok = cands.some((c) => { const pc = c.peerConnection; return pc && fpOf(pc, 'local') === m.r && fpOf(pc, 'remote') === m.l; });
  if (!ok) {
    for (const c of cands) { try { c.close(); } catch (_) {} }
    toast(`Sicherheitswarnung: ${nameOf(from)}s ${m.kind === 'voice' ? 'Anruf' : 'Stream'} wurde unterbrochen – die Verschlüsselung passte nicht`, 'err');
  }
}
// Blockieren
function isBlocked(id) { return !!blocked[id]; }
function blockUser(id) {
  blocked[id] = { ts: Date.now(), name: nameOf(id) };
  save('blocked', blocked);
  const set = connSets.get(id);
  if (set) for (const c of Array.from(set)) { try { c.close(); } catch (_) {} }
  if (pending[id]) { delete pending[id]; save('pending', pending); }
  renderAll();
  toast(`${nameOf(id)} blockiert`, 'ok');
}
function unblockUser(id) { delete blocked[id]; save('blocked', blocked); connectTo(id); renderAll(); }
// Flut-Schutz: zu viele Nachrichten pro Sekunde = Verbindung trennen
function floodCheck(c, isChunk) {
  const now = Date.now();
  if (!c._fw || now - c._fw > 1000) { c._fw = now; c._fc = 0; c._fk = 0; }
  if (isChunk) c._fk++; else c._fc++;
  if (c._fc > 150 || c._fk > 900) { try { c.close(); } catch (_) {} return false; }
  return true;
}
function secBadgeHTML(id) {
  const st = secStatus(id);
  if (st === 'ok') return `<span class="sec-badge ok" title="Ende-zu-Ende verschlüsselt und bestätigt">${I('lock', 12)} Ende-zu-Ende verschlüsselt</span>`;
  if (st === 'bad') return `<span class="sec-badge bad" data-act="settings" data-sec="security" title="Sicherheitswarnung">${I('shield', 12)} Sicherheitswarnung</span>`;
  if (st === 'legacy') return `<span class="sec-badge" title="Verschlüsselt, aber dein Freund hat eine ältere Zynk-Version ohne Identitätsprüfung">${I('lock', 12)} Verschlüsselt</span>`;
  return '';
}
function drawSecurity(body, isCur) {
  const myNum = myKeys && myKeys.spub ? myKeys.spub : '';
  const ids = Object.keys(friends);
  body.innerHTML = `<h2>Sicherheit & Privatsphäre</h2>
    <div class="sec-hero">${I('lock', 26)}<div><b>Ende-zu-Ende verschlüsselt</b><p>Nachrichten, Dateien, Anrufe und Streams gehen verschlüsselt direkt von PC zu PC. Jede Verbindung wird zusätzlich mit eurem persönlichen Schlüssel unterschrieben. Niemand dazwischen kann mitlesen oder sich als dein Freund ausgeben – auch kein Server.</p></div></div>
    <div class="field"><span>FREUNDE</span><div class="sec-list">${ids.map((id) => {
      const p = person(id), st = secStatus(id), al = secAlerts[id];
      const lbl = st === 'ok' ? `<span class="sec-badge ok">${I('lock', 12)} Geprüft</span>` : st === 'bad' ? `<span class="sec-badge bad">${I('shield', 12)} Warnung</span>` : st === 'legacy' ? '<span class="sec-badge">Alte Version</span>' : `<span class="sec-badge">${p.sk ? 'Schlüssel bekannt' : 'Noch nicht verbunden'}</span>`;
      return `<div class="sec-row">${avatarHTML(p, 32, id)}<div class="sec-main"><b>${nameHTML(p)}${p.verified ? ` <span class="sec-v" title="Von dir persönlich bestätigt">${I('check', 12)}</span>` : ''}</b>${al ? `<small class="sec-why">${esc(al.why)}</small>` : ''}</div>${lbl}
        ${p.sk ? `<button class="btn sm" data-sec-num="${esc(id)}">Sicherheitsnummer</button>` : ''}
        ${al ? `<button class="btn sm danger" data-sec-trust="${esc(id)}">Neuem Schlüssel vertrauen</button>` : ''}</div>`;
    }).join('') || '<p class="muted">Noch keine Freunde.</p>'}</div></div>
    <div class="field"><span>PRIVATSPHÄRE</span>
      <label class="switch-row"><input type="checkbox" data-sc="allowRequests" ${settings.allowRequests !== false ? 'checked' : ''}><span>Freundschaftsanfragen erlauben</span></label>
      <label class="switch-row"><input type="checkbox" data-sc="linkWarn" ${settings.linkWarn !== false ? 'checked' : ''}><span>Vor dem Öffnen von Links nachfragen</span></label>
    </div>
    <div class="field"><span>BLOCKIERT</span><div class="sec-list">${Object.entries(blocked).map(([id, b]) => `<div class="sec-row"><div class="sec-main"><b>${esc(b.name || id)}</b><small class="mono">${esc(id)}</small></div><button class="btn sm" data-unblock="${esc(id)}">Entblocken</button></div>`).join('') || '<p class="muted">Niemand blockiert.</p>'}</div></div>
    <div class="info-box">${I('info', 18)}<div>Heruntergeladene Dateien werden für Windows als „aus dem Internet“ markiert, damit der Virenschutz sie prüft. Programme (.exe) öffnet Zynk nur nach Nachfrage.</div></div>
    <p class="muted small">Dein Schlüssel-Fingerabdruck: <span class="mono">${esc(myNum.slice(0, 32))}…</span></p>`;
  body.onclick = async (e) => {
    if (!isCur()) return;
    const n = e.target.closest('[data-sec-num]'), t = e.target.closest('[data-sec-trust]'), u = e.target.closest('[data-unblock]');
    if (n) {
      const id = n.dataset.secNum, p = person(id);
      const num = await safetyNumber(myKeys.spub, p.sk);
      modal(`<div class="sec-num-box"><h3>Sicherheitsnummer mit ${nameHTML(p)}</h3><p class="muted">Vergleicht diese Zahlen, am besten im Call oder persönlich. Wenn bei euch beiden genau das Gleiche steht, ist niemand dazwischen.</p><pre class="sec-num">${esc(num)}</pre>
        <div class="mfoot"><button class="btn" data-close>Schließen</button><button class="btn primary" data-close data-confirm-v="${esc(id)}">${p.verified ? 'Bestätigung entfernen' : 'Stimmt überein – bestätigen'}</button></div></div>`, {
        onMount: (el) => el.querySelector('[data-confirm-v]').addEventListener('click', () => { p.verified = !p.verified; save('people', people); peopleVer++; drawSecurity(body, isCur); })
      });
    }
    if (t) {
      const ok = await confirmBox('Neuem Schlüssel vertrauen?', 'Mach das nur, wenn du sicher bist, dass dein Freund Zynk neu installiert hat. Frag ihn am besten vorher persönlich oder im Call.', 'Vertrauen');
      if (ok) { trustNewKeys(t.dataset.secTrust); drawSecurity(body, isCur); }
    }
    if (u) { unblockUser(u.dataset.unblock); drawSecurity(body, isCur); }
  };
  body.onchange = (e) => { if (!isCur()) return; const k = e.target.dataset && e.target.dataset.sc; if (k) { settings[k] = e.target.checked; save('settings', settings); } };
}

// =====================================================================
//  2.5: Soundboard – Sounds im Call, die alle hören
// =====================================================================
let _noise = null;
function noiseBuf() {
  const ctx = ac();
  if (_noise) return _noise;
  _noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = _noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return _noise;
}
function sbOsc(out, type, f, t, d, vol, f2, a = 0.005) {
  const ctx = ac(), o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g).connect(out); o.start(t); o.stop(t + d + 0.05);
  return o;
}
function sbNoise(out, t, d, vol, type = 'highpass', freq = 6000, f2, q = 0.8) {
  const ctx = ac(), s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
  if (f2) f.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + d + 0.05);
}
function sbKick(out, t, vol = 0.9, f1 = 160, f2 = 45, d = 0.35) { sbOsc(out, 'sine', f1, t, d, vol, f2, 0.002); }
const SOUNDBOARD = {
  airhorn: { label: 'Airhorn', icon: '📯', play(out, t) {
    for (const [s, d] of [[0, 0.16], [0.2, 0.16], [0.4, 0.75]]) for (const f of [415, 418, 554, 830]) {
      const ctx = ac(), o = ctx.createOscillator(), g = ctx.createGain(), bp = ctx.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 0.97, t + s); o.frequency.linearRampToValueAtTime(f, t + s + 0.05);
      bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 0.7;
      g.gain.setValueAtTime(0.0001, t + s); g.gain.exponentialRampToValueAtTime(0.09, t + s + 0.02); g.gain.setValueAtTime(0.09, t + s + d - 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + s + d);
      o.connect(bp).connect(g).connect(out); o.start(t + s); o.stop(t + s + d + 0.05);
    }
  } },
  rimshot: { label: 'Ba-dum-tss', icon: '🥁', play(out, t) {
    sbKick(out, t, 0.7, 220, 110, 0.18); sbNoise(out, t, 0.08, 0.25, 'bandpass', 2000);
    sbKick(out, t + 0.2, 0.7, 170, 85, 0.2); sbNoise(out, t + 0.2, 0.08, 0.25, 'bandpass', 1800);
    sbNoise(out, t + 0.48, 1.4, 0.35, 'highpass', 7000); sbKick(out, t + 0.48, 0.6, 120, 50, 0.3);
  } },
  trombone: { label: 'Traurig', icon: '🎺', play(out, t) {
    const notes = [[311, 0.45], [294, 0.45], [277, 0.45], [262, 1.3]];
    let s = 0;
    for (const [f, d] of notes) {
      const ctx = ac(), o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t + s);
      if (d > 1) { const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 5.5; lg.gain.value = 6; lfo.connect(lg).connect(o.frequency); lfo.start(t + s); lfo.stop(t + s + d); o.frequency.linearRampToValueAtTime(f * 0.94, t + s + d); }
      lp.type = 'lowpass'; lp.frequency.setValueAtTime(500, t + s); lp.frequency.linearRampToValueAtTime(1600, t + s + 0.12); lp.frequency.linearRampToValueAtTime(700, t + s + d);
      g.gain.setValueAtTime(0.0001, t + s); g.gain.exponentialRampToValueAtTime(0.22, t + s + 0.04); g.gain.setValueAtTime(0.22, t + s + d - 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + s + d);
      o.connect(lp).connect(g).connect(out); o.start(t + s); o.stop(t + s + d + 0.05);
      s += d + 0.04;
    }
  } },
  applause: { label: 'Applaus', icon: '👏', play(out, t) {
    for (let i = 0; i < 140; i++) { const s = Math.random() * 2.6, env = Math.min(1, s * 3) * Math.max(0, 1 - Math.max(0, s - 1.6)); sbNoise(out, t + s, 0.05, 0.22 * env + 0.01, 'bandpass', 900 + Math.random() * 2200, null, 1.2); }
  } },
  boing: { label: 'Boing', icon: '🌀', play(out, t) {
    const ctx = ac(), o = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(420, t + 0.12);
    lfo.frequency.value = 18; lg.gain.setValueAtTime(90, t); lg.gain.exponentialRampToValueAtTime(1, t + 0.9);
    lfo.connect(lg).connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.4, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);
    o.connect(g).connect(out); o.start(t); lfo.start(t); o.stop(t + 1); lfo.stop(t + 1);
  } },
  laser: { label: 'Laser', icon: '⚡', play(out, t) { for (let i = 0; i < 3; i++) sbOsc(out, 'square', 1900, t + i * 0.13, 0.22, 0.12, 180); } },
  boom: { label: 'Explosion', icon: '💥', play(out, t) { sbKick(out, t, 1, 90, 30, 1.2); sbNoise(out, t, 2.2, 0.8, 'lowpass', 2400, 120); sbNoise(out, t, 0.25, 0.4, 'highpass', 3000); } },
  coin: { label: 'Coin', icon: '🪙', play(out, t) { sbOsc(out, 'square', 988, t, 0.09, 0.1); sbOsc(out, 'square', 1319, t + 0.08, 0.5, 0.1); } },
  levelup: { label: 'Level Up', icon: '⭐', play(out, t) { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => sbOsc(out, 'square', f, t + i * 0.07, i === 5 ? 0.6 : 0.12, 0.08)); } },
  drumroll: { label: 'Trommelwirbel', icon: '🥁', play(out, t) {
    let s = 0, gap = 0.09;
    while (s < 1.8) { sbNoise(out, t + s, 0.07, 0.18 + s * 0.08, 'bandpass', 1800, null, 0.6); sbKick(out, t + s, 0.15, 200, 140, 0.06); s += gap; gap = Math.max(0.035, gap * 0.94); }
    sbNoise(out, t + 1.85, 1.8, 0.5, 'highpass', 5000); sbKick(out, t + 1.85, 0.9);
  } },
  crickets: { label: 'Grillen', icon: '🦗', play(out, t) { for (let c = 0; c < 6; c++) for (let i = 0; i < 4; i++) sbOsc(out, 'sine', 4300 + (c % 2) * 300, t + c * 0.42 + i * 0.045, 0.035, 0.06); } },
  alarm: { label: 'Alarm', icon: '🚨', play(out, t) { for (let i = 0; i < 6; i++) sbOsc(out, 'square', i % 2 ? 660 : 880, t + i * 0.22, 0.21, 0.08, null, 0.01); } },
  victory: { label: 'Sieg', icon: '🏆', play(out, t) {
    const n = [[523, 0.13], [523, 0.13], [523, 0.13], [523, 0.45], [415, 0.45], [466, 0.45], [523, 0.25], [466, 0.12], [523, 0.9]];
    let s = 0; for (const [f, d] of n) { sbOsc(out, 'triangle', f, t + s, d, 0.22, null, 0.01); sbOsc(out, 'square', f * 2, t + s, d, 0.03, null, 0.01); s += d + 0.02; }
  } },
  whoosh: { label: 'Whoosh', icon: '💨', play(out, t) { sbNoise(out, t, 0.7, 0.6, 'bandpass', 400, 5000, 2); } }
};
let sbCustom = load('sbcustom', []); // [{ id, name, data }]
const sbCache = new Map();            // id -> AudioBuffer
let sbLast = 0;
async function sbBuffer(id, data) {
  if (sbCache.has(id)) return sbCache.get(id);
  const res = await fetch(data);
  const buf = await ac().decodeAudioData(await res.arrayBuffer());
  sbCache.set(id, buf);
  return buf;
}
async function sbPlayLocal(key, data) {
  if (settings.sbOn === false || deafened) return;
  const ctx = ac(), out = ctx.createGain();
  out.gain.value = clamp(settings.sbVol == null ? 0.7 : settings.sbVol, 0, 1);
  out.connect(ctx.destination);
  const t = ctx.currentTime + 0.03;
  if (SOUNDBOARD[key]) return SOUNDBOARD[key].play(out, t);
  if (key.startsWith('c:') && typeof data === 'string') {
    try { const s = ctx.createBufferSource(); s.buffer = await sbBuffer(key, data); s.connect(out); s.start(t); s.stop(t + 7); } catch (_) {}
  }
}
function sbShow(from, label) {
  const slot = $('#stage-slot');
  if (!slot) return;
  const el = document.createElement('div');
  el.className = 'sb-float';
  el.innerHTML = `${avatarHTML(person(from), 22)}<span>${nameHTML(person(from))}</span><b>${esc(label)}</b>`;
  slot.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}
function sbSend(key) {
  if (!room) return toast('Das Soundboard geht nur im Call');
  const now = Date.now();
  if (now - sbLast < 1500) return;
  sbLast = now;
  let msg = { t: 'sb', room: room.key, key };
  let label = SOUNDBOARD[key] ? SOUNDBOARD[key].label : '';
  if (key.startsWith('c:')) {
    const c = sbCustom.find((x) => 'c:' + x.id === key);
    if (!c) return;
    msg = Object.assign(msg, { name: c.name, data: c.data, h: hashStr(c.data) });
    label = c.name;
  }
  sbPlayLocal(key, msg.data);
  sbShow(me.id, label);
  for (const id of roomPeers(room.key)) if (members.has(id)) send(id, msg);
}
const sbRecv = new Map(); // Anti-Spam pro Person
function onSoundboard(from, m) {
  if (!room || m.room !== room.key || !members.has(from) || typeof m.key !== 'string') return;
  const now = Date.now();
  if (now - (sbRecv.get(from) || 0) < 1200) return;
  sbRecv.set(from, now);
  let key = m.key, label = '';
  if (SOUNDBOARD[key]) label = SOUNDBOARD[key].label;
  else if (key.startsWith('c:') && typeof m.data === 'string' && /^data:audio\/(mpeg|mp3|ogg|wav|x-wav|webm|mp4|aac|x-m4a);/.test(m.data) && m.data.length < 700000) { key = 'c:' + from + ':' + str(m.h, 20); label = str(m.name, 24) || 'Sound'; }
  else return;
  sbPlayLocal(key, m.data);
  sbShow(from, label);
}
function soundboardPop(anchor) {
  if ($('.sb-pop')) { $$('.sb-pop').forEach((m) => m.remove()); return; }
  const pop = document.createElement('div');
  pop.className = 'sb-pop';
  const draw = () => {
    pop.innerHTML = `<div class="sb-head"><b>Soundboard</b><small>Alle im Call hören es</small></div>
      <div class="sb-grid">${Object.entries(SOUNDBOARD).map(([k, s]) => `<button type="button" class="sb-btn" data-sb="${k}"><span class="sb-ico">${s.icon}</span><span>${esc(s.label)}</span></button>`).join('')}
      ${sbCustom.map((c) => `<button type="button" class="sb-btn own" data-sb="c:${esc(c.id)}"><span class="sb-ico">♪</span><span>${esc(c.name)}</span><i data-sbdel="${esc(c.id)}" title="Löschen">×</i></button>`).join('')}
      <button type="button" class="sb-btn add" data-sbadd><span class="sb-ico">+</span><span>Eigener Sound</span></button></div>
      <div class="sb-foot"><span>Lautstärke</span><input type="range" min="0" max="1" step="0.05" value="${settings.sbVol == null ? 0.7 : settings.sbVol}" data-sbvol></div>`;
  };
  draw();
  document.body.appendChild(pop);
  const r = anchor.getBoundingClientRect();
  pop.style.left = Math.max(10, Math.min(r.left + r.width / 2 - pop.offsetWidth / 2, window.innerWidth - pop.offsetWidth - 10)) + 'px';
  pop.style.top = Math.max(10, r.top - pop.offsetHeight - 12) + 'px';
  pop.addEventListener('click', async (e) => {
    const del = e.target.closest('[data-sbdel]');
    if (del) { e.stopPropagation(); sbCustom = sbCustom.filter((x) => x.id !== del.dataset.sbdel); save('sbcustom', sbCustom); draw(); return; }
    const b = e.target.closest('[data-sb]');
    if (b) { sbSend(b.dataset.sb); b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 300); return; }
    if (e.target.closest('[data-sbadd]')) {
      const f = await pickAnyFile();
      if (!f) return;
      if (!/^audio\//.test(f.type)) return toast('Bitte eine Audiodatei (mp3, ogg, wav)', 'err');
      if (f.size > 500000) return toast('Maximal 500 KB (ca. 5 Sekunden)', 'err');
      const data = await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(f); });
      try { const buf = await ac().decodeAudioData(await (await fetch(data)).arrayBuffer()); if (buf.duration > 7) return toast('Maximal 7 Sekunden', 'err'); } catch (_) { return toast('Datei konnte nicht gelesen werden', 'err'); }
      sbCustom.push({ id: uid().replace(/[^a-z0-9]/gi, '').slice(0, 12), name: f.name.replace(/\.[^.]+$/, '').slice(0, 20), data });
      if (sbCustom.length > 24) sbCustom.shift();
      save('sbcustom', sbCustom); draw();
    }
  });
  pop.addEventListener('input', (e) => { if (e.target.matches('[data-sbvol]')) { settings.sbVol = Number(e.target.value); save('settings', settings); } });
  setTimeout(() => document.addEventListener('mousedown', function off(ev) { if (!pop.contains(ev.target) && !ev.target.closest('[data-act="soundboard"]')) { pop.remove(); document.removeEventListener('mousedown', off); } }), 0);
}

// =====================================================================
//  2.5: Spotify – zeigt, was du gerade hörst, und Freunde können mithören
// =====================================================================
const SPOTIFY_SVG = (s = 14) => `<svg class="sp-ico" width="${s}" height="${s}" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#1ed760"/><path d="M6.5 9.3c3.8-1.1 8-.8 11.2 1.1M7.2 12.4c3.1-.9 6.4-.6 9.1 1M7.8 15.3c2.5-.7 5-.5 7.1.8" stroke="#000" stroke-width="1.7" fill="none" stroke-linecap="round"/></svg>`;
let spotifyState = { running: false, track: null };
function cleanListening(l) {
  if (!l || typeof l !== 'object' || typeof l.title !== 'string' || !l.title.trim()) return null;
  return { title: l.title.slice(0, 120), artist: str(l.artist, 80), since: typeof l.since === 'number' ? Math.min(l.since, Date.now()) : Date.now() };
}
function listeningOf(id) {
  if (id === me.id) return settings.spotify !== false && settings.showActivity ? me.listening || null : null;
  if (!isOnline(id)) return null;
  return person(id).listening || null;
}
let spTimer = 0;
function setListening(t) {
  t = cleanListening(t);
  const k = (x) => (x ? x.artist + '|' + x.title : '');
  if (k(t) === k(me.listening)) return;
  me.listening = t;
  clearTimeout(spTimer);
  spTimer = setTimeout(() => { broadcastProfile(); }, 800);
  renderAll();
}
function initSpotify() {
  window.api.on('spotify', (d) => { spotifyState = d || { running: false, track: null }; setListening(spotifyState.track); });
  if (settings.spotify !== false && window.api.spotifyEnable) window.api.spotifyEnable(true).then((d) => { spotifyState = d || spotifyState; setListening(spotifyState.track); }).catch(() => {});
}
function listenAlong(id) {
  const l = id === me.id ? me.listening : person(id).listening;
  if (!l) return;
  window.api.openExternal('spotify:search:' + encodeURIComponent(`${l.title} ${l.artist}`.trim()));
  toast(`Spotify öffnet „${l.title}“`, 'ok');
}
function listeningCardHTML(id, compact) {
  const l = listeningOf(id);
  if (!l) return '';
  return `<div class="pc-sec"><small>HÖRT AUF SPOTIFY</small><div class="sp-card">
    <div class="sp-art">${SPOTIFY_SVG(26)}<div class="sp-eq"><i></i><i></i><i></i></div></div>
    <div class="sp-txt"><b title="${esc(l.title)}">${esc(l.title)}</b><span>${esc(l.artist)}</span></div>
    ${id !== me.id && !compact ? `<button class="btn sm sp-btn" data-act="listen-along" data-id="${esc(id)}">${I('play', 13)} Mithören</button>` : ''}
  </div></div>`;
}

// =====================================================================
//  2.6: Konten (Benutzername + Passwort) – ohne Server
//  Aus Benutzername + Passwort werden dein Freundescode und deine
//  Schlüssel berechnet. Auf jedem PC kommt dasselbe raus: du bist wieder du.
//  Freunde, Server und Profil liegen verschlüsselt als Backup bei deinen
//  Freunden und kommen nach dem Anmelden automatisch zurück.
// =====================================================================
let account = load('account', null);   // { user, bk, restore }
let backups = load('backups', {});     // Freund -> verschlüsseltes Backup von ihm
const B32 = 'abcdefghijkmnpqrstuvwxyz23456789';
async function sha256(...parts) {
  const len = parts.reduce((n, p) => n + p.length, 0), all = new Uint8Array(len);
  let o = 0; for (const p of parts) { all.set(p, o); o += p.length; }
  return new Uint8Array(await crypto.subtle.digest('SHA-256', all));
}
function pkcs8P256(d) {
  const hdr = new Uint8Array([0x30, 0x41, 0x02, 0x01, 0x00, 0x30, 0x13, 0x06, 0x07, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x02, 0x01, 0x06, 0x08, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x03, 0x01, 0x07, 0x04, 0x27, 0x30, 0x25, 0x02, 0x01, 0x01, 0x04, 0x20]);
  const der = new Uint8Array(hdr.length + 32); der.set(hdr); der.set(d, hdr.length); return der;
}
async function ecFromSeed(seed, alg, usages) {
  for (let i = 0; i < 8; i++) {
    const d = i ? await sha256(seed, new Uint8Array([i])) : seed;
    try {
      const k = await crypto.subtle.importKey('pkcs8', pkcs8P256(d), { name: alg, namedCurve: 'P-256' }, true, usages);
      const jwk = await crypto.subtle.exportKey('jwk', k);
      const pubKey = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y }, { name: alg, namedCurve: 'P-256' }, true, alg === 'ECDSA' ? ['verify'] : []);
      return { jwk, pub: b64(await crypto.subtle.exportKey('raw', pubKey)) };
    } catch (_) {}
  }
  throw new Error('Schlüssel konnten nicht berechnet werden');
}
const normUser = (u) => String(u || '').trim().toLowerCase();
async function deriveAccount(user, pass) {
  const u = normUser(user);
  const base = await crypto.subtle.importKey('raw', te(pass), 'PBKDF2', false, ['deriveBits']);
  const master = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: te('zynk-account-v1|' + u), iterations: 310000 }, base, 256));
  const sub = (label) => sha256(master, te('|' + label));
  const idb = await sub('id');
  const id = 'zynk-' + Array.from(idb.slice(0, 12)).map((b) => B32[b % 32]).join('');
  const ecdh = await ecFromSeed(await sub('ecdh'), 'ECDH', ['deriveKey']);
  const ecdsa = await ecFromSeed(await sub('ecdsa'), 'ECDSA', ['sign']);
  const bk = b64(await sub('backup'));
  return { id, keys: { priv: ecdh.jwk, pub: ecdh.pub, spriv: ecdsa.jwk, spub: ecdsa.pub }, bk };
}
// ---------- Anmelde-Bildschirm ----------
function showAuth() {
  return new Promise((resolve) => {
    const hasOld = !!(me && me.id);
    let mode = hasOld ? 'register' : 'login';
    const el = document.createElement('div');
    el.id = 'key-gate';
    document.body.appendChild(el);
    const draw = () => {
      el.innerHTML = `<div class="kg-bg"></div>
        <div class="kg-card auth">
          <div class="kg-logo">${LOGO(56)}</div>
          <div class="auth-tabs"><button type="button" data-m="login" class="${mode === 'login' ? 'on' : ''}">Anmelden</button><button type="button" data-m="register" class="${mode === 'register' ? 'on' : ''}">Konto erstellen</button></div>
          ${hasOld && mode === 'register' ? `<div class="auth-note">${I('info', 15)}<span>Dein jetziges Profil <b>${esc(me.name)}</b> mit Freunden und Chats wird auf das neue Konto übertragen. Deine Freunde merken das automatisch.</span></div>` : ''}
          <form data-auth>
            ${mode === 'register' && !hasOld ? '<input data-a="name" maxlength="32" placeholder="Anzeigename (wie dich andere sehen)">' : ''}
            <input data-a="user" maxlength="24" placeholder="Benutzername" autocomplete="username" spellcheck="false">
            <input data-a="pass" type="password" placeholder="Passwort" autocomplete="${mode === 'login' ? 'current-password' : 'new-password'}">
            ${mode === 'register' ? '<input data-a="pass2" type="password" placeholder="Passwort wiederholen" autocomplete="new-password">' : ''}
            <button class="btn primary" type="submit">${mode === 'login' ? 'Anmelden' : 'Konto erstellen'}</button>
          </form>
          <div class="kg-err" id="auth-err"></div>
          ${mode === 'register' ? `<div class="auth-warn">${I('shield', 15)}<span><b>Merk dir dein Passwort gut.</b> Zynk hat keinen Server, deshalb kann niemand es zurücksetzen. Mit Benutzername + Passwort kommst du auf jedem PC wieder in dein Konto.</span></div>` : `<small class="kg-foot">Neuer PC oder neu installiert? Einfach anmelden – Freunde, Server und Profil kommen von deinen Freunden zurück.</small>`}
        </div>`;
      el.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => { mode = b.dataset.m; draw(); }));
      const f = el.querySelector('[data-auth]'), err = el.querySelector('#auth-err');
      setTimeout(() => (el.querySelector('[data-a="name"]') || el.querySelector('[data-a="user"]')).focus(), 50);
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        const v = (k) => { const i = el.querySelector(`[data-a="${k}"]`); return i ? i.value : ''; };
        const user = v('user').trim(), pass = v('pass');
        if (!/^[a-zA-Z0-9_.\-äöüÄÖÜß]{3,24}$/.test(user)) return (err.textContent = 'Benutzername: 3–24 Zeichen (Buchstaben, Zahlen, _ . -)');
        if (pass.length < 8) return (err.textContent = 'Das Passwort braucht mindestens 8 Zeichen');
        if (mode === 'register' && pass !== v('pass2')) return (err.textContent = 'Die Passwörter sind nicht gleich');
        if (mode === 'register' && normUser(user) === pass.toLowerCase()) return (err.textContent = 'Passwort und Benutzername dürfen nicht gleich sein');
        const btn = f.querySelector('button'); btn.disabled = true; btn.textContent = 'Einen Moment …'; err.textContent = '';
        try {
          const acc = await deriveAccount(user, pass);
          if (mode === 'register') await finishRegister(acc, user, v('name').trim());
          else {
            if (hasOld && me.id !== acc.id) {
              const ok = await confirmBox('Anderes Konto?', `Auf diesem PC ist das Profil „${me.name}“. Wenn du dich mit einem anderen Konto anmeldest, wird es hier ersetzt.`, 'Anmelden');
              if (!ok) { btn.disabled = false; btn.textContent = 'Anmelden'; return; }
              wipeLocal();
            }
            finishLogin(acc, user);
          }
          el.querySelector('.kg-card').classList.add('ok');
          setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 450); resolve(); }, 450);
        } catch (ex) { err.textContent = 'Fehler: ' + (ex && ex.message ? ex.message : ex); btn.disabled = false; btn.textContent = mode === 'login' ? 'Anmelden' : 'Konto erstellen'; }
      });
    };
    draw();
  });
}
const LOCAL_KEEP = new Set(['settings', 'license', 'ownerkey', 'ownercmds', 'seenann', 'bgimg']);
function wipeLocal() {
  for (const k of Object.keys(DB)) if (!LOCAL_KEEP.has(k)) save(k, null);
  friends = {}; people = {}; groups = {}; outbox = []; backups = {};
  try { pending = {}; outgoing = {}; } catch (_) {}
  me = null;
}
function finishLogin(acc, user) {
  save('keys', acc.keys);
  account = { user, bk: acc.bk, restore: Date.now() };
  save('account', account);
  if (!me || me.id !== acc.id) {
    me = { id: acc.id, name: user, avatar: null, banner: null, bannerColor: '#1c1c20', accent: '#d8d8de', bio: '', customStatus: '', status: 'online', since: Date.now(), restorePending: true };
    save('me', me);
  }
}
async function finishRegister(acc, user, name) {
  if (me && me.id && me.id !== acc.id) {
    // Umzug: altes Profil unterschreibt, dass es jetzt das neue Konto ist
    const old = me.id, oldKeys = load('keys', null);
    if (oldKeys && oldKeys.spriv) {
      try {
        const k = await crypto.subtle.importKey('jwk', oldKeys.spriv, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
        const ts = Date.now();
        const sig = b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, te(`zynk-moved-v1|${old}|${acc.id}|${ts}`)));
        save('movecert', { from: old, to: acc.id, ts, sig });
      } catch (_) {}
    }
    for (const g of Object.values(groups)) {
      g.members = g.members.map((x) => (x === old ? acc.id : x));
      if (g.owner === old) g.owner = acc.id;
    }
    save('groups', groups);
    me.id = acc.id;
  } else if (!me || !me.id) {
    me = { id: acc.id, name: name || user, avatar: null, banner: null, bannerColor: '#1c1c20', accent: '#d8d8de', bio: '', customStatus: '', status: 'online', since: Date.now() };
  }
  save('me', me);
  save('keys', acc.keys);
  account = { user, bk: acc.bk, restore: Date.now() };
  save('account', account);
}
function sendMoveNotices() {
  const mc = load('movecert', null);
  if (!mc || mc.to !== me.id) return;
  for (const id of Object.keys(friends)) queue(id, Object.assign({ t: 'moved', id: 'mv-' + mc.ts + '-' + id.slice(-4) }, mc));
}
async function onMoved(N, m) {
  const O = m.from;
  if (typeof O !== 'string' || m.to !== N || O === N || !friends[O] || !people[O] || !people[O].sk) return;
  if (!(await verifyText(people[O].sk, `zynk-moved-v1|${O}|${N}|${m.ts}`, m.sig))) return;
  const name = people[O].name;
  friends[N] = friends[O]; delete friends[O];
  const np = people[N] || {};
  people[N] = Object.assign({}, people[O], np.sk ? { sk: np.sk, ek: np.ek } : {}, { id: N, verified: false });
  delete people[O];
  const oc = DB['chat:dm:' + O];
  if (oc) { DB['chat:dm:' + N] = (DB['chat:dm:' + N] || []).concat(oc); save('chat:dm:' + N, DB['chat:dm:' + N]); save('chat:dm:' + O, null); delete DB['chat:dm:' + O]; }
  for (const g of Object.values(groups)) { g.members = g.members.map((x) => (x === O ? N : x)); if (g.owner === O) g.owner = N; }
  for (const e of outbox) if (e.to === O) e.to = N;
  if (view.type === 'dm' && view.peer === O) view.peer = N;
  delete secAlerts[O]; save('secalerts', secAlerts);
  save('friends', friends); save('people', people); save('groups', groups); save('outbox', outbox);
  peopleVer++;
  renderAll();
  toast(`${name} hat jetzt ein Zynk-Konto – alles wurde übernommen`, 'ok');
}
// ---------- Verschlüsseltes Backup bei Freunden ----------
let bkAes = null, bkBlob = null, bkHash = '';
const bkSentTo = new Set();
async function bkKey() {
  if (!account || !account.bk) return null;
  if (!bkAes) bkAes = await crypto.subtle.importKey('raw', unb64(account.bk), 'AES-GCM', false, ['encrypt', 'decrypt']);
  return bkAes;
}
function backupData() {
  const pp = {};
  for (const id of Object.keys(friends)) { const p = people[id]; if (p) pp[id] = { id, name: p.name, sk: p.sk || null, ek: p.ek || null }; }
  return {
    v: 1,
    me: { name: me.name, bio: me.bio, avatar: me.avatar, bannerColor: me.bannerColor, accent: me.accent, customStatus: me.customStatus, nameFx: me.nameFx || null, profileFx: me.profileFx || null },
    friends, people: pp, groups
  };
}
async function pushBackup() {
  if (!account || !me || me.restorePending) return;
  const k = await bkKey();
  if (!k) return;
  let data = backupData();
  let json = JSON.stringify(data);
  if (json.length > 420000) { data.me.avatar = null; json = JSON.stringify(data); }
  if (json.length > 420000) return;
  const h = hashStr(json);
  if (h !== bkHash) {
    bkHash = h; bkSentTo.clear();
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: te('zynk-backup|' + me.id) }, k, te(json));
    bkBlob = { iv: b64(iv), ct: b64(ct), ts: Date.now() };
  }
  for (const id of Object.keys(friends)) {
    if (bkSentTo.has(id) || !isConnected(id)) continue;
    const st = authState.get(id);
    if (st !== 'ok' && st !== 'legacy') continue;
    if (send(id, Object.assign({ t: 'bk-put' }, bkBlob))) bkSentTo.add(id);
  }
}
setInterval(() => { pushBackup().catch(() => {}); }, 15000);
function onBackupPut(from, m) {
  if (!friends[from] || typeof m.ct !== 'string' || typeof m.iv !== 'string' || m.ct.length > 620000) return;
  backups[from] = { iv: m.iv, ct: m.ct, ts: Math.min(Number(m.ts) || Date.now(), Date.now()) };
  save('backups', backups);
}
function onBackupGet(from) { const b = backups[from]; if (b) send(from, Object.assign({ t: 'bk' }, b)); }
function wantRestore() { return !!(account && account.restore && Date.now() - account.restore < 7 * 864e5); }
async function onBackup(from, m) {
  if (!wantRestore()) return;
  const k = await bkKey();
  if (!k) return;
  let d;
  try { d = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(m.iv), additionalData: te('zynk-backup|' + me.id) }, k, unb64(m.ct)))); } catch (_) { return; }
  if (!d || d.v !== 1) return;
  let added = 0;
  for (const [id, f] of Object.entries(d.friends || {})) {
    if (id === me.id || !/^zynk-[a-z0-9]{6,24}$/.test(id)) continue;
    if (!friends[id]) { friends[id] = { since: Number(f && f.since) || Date.now() }; added++; }
    const bp = (d.people || {})[id];
    if (bp && !people[id]) people[id] = { id, name: str(bp.name, 32) || 'Freund', sk: bp.sk || null, ek: bp.ek || null, status: 'offline', since: Date.now() };
    connectTo(id);
  }
  for (const [gid, g] of Object.entries(d.groups || {})) if (!groups[gid] && g && Array.isArray(g.members)) groups[gid] = g;
  if (me.restorePending && d.me) {
    for (const key of ['name', 'bio', 'avatar', 'bannerColor', 'accent', 'customStatus', 'nameFx', 'profileFx']) if (d.me[key] != null) me[key] = d.me[key];
    delete me.restorePending;
    save('me', me);
    broadcastProfile();
  }
  save('friends', friends); save('people', people); save('groups', groups);
  peopleVer++;
  renderAll();
  if (added) toast(`Konto wiederhergestellt: ${added} ${added === 1 ? 'Freund' : 'Freunde'} sind zurück`, 'ok');
}
function logout() {
  confirmBox('Abmelden?', 'Deine Daten werden von diesem PC gelöscht. Freunde, Server und Profil holst du dir zurück, wenn du dich wieder anmeldest. Chats bleiben nur bei deinen Freunden.', 'Abmelden').then((ok) => {
    if (!ok) return;
    try { if (room) leaveRoom(true); } catch (_) {}
    try { peer && peer.destroy(); } catch (_) {}
    wipeLocal();
    save('account', null);
    setTimeout(() => location.reload(), 150);
  });
}

// =====================================================================
//  2.6: Beta-Keys – ohne gültigen Key startet Zynk nicht
// =====================================================================
const KEY_HASHES = window.ZYNK_KEY_HASHES || [];
let license = load('license', null); // { kid, h, ts }
let keyTries = 0, keyBlockUntil = 0;
function normKey(s) {
  let k = String(s || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
  if (k.startsWith('ZYNK')) k = k.slice(4);
  return k.replace(/O/g, '0').replace(/[IL]/g, '1').replace(/U/g, 'V');
}
async function keyHash(raw) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', te('zynk-key-v1|' + raw)));
  return Array.from(h.slice(0, 8)).map((b) => b.toString(16).padStart(2, '0')).join('');
}
function revokedKids() {
  const r = new Set();
  for (const o of ownerCmds) {
    const c = parsedCmd(o);
    if (c.type === 'revoke' && Number.isInteger(c.kid)) r.add(c.kid);
    if (c.type === 'unrevoke') r.delete(c.kid);
  }
  return r;
}
function licenseValid() {
  if (isOwner()) return true;
  if (!license || !Number.isInteger(license.kid)) return false;
  if (KEY_HASHES[license.kid - 1] !== license.h) return false;
  return !revokedKids().has(license.kid);
}
const DISCORD_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M20.3 4.4A19.6 19.6 0 0 0 15.4 3l-.6 1.3a18.2 18.2 0 0 0-5.6 0L8.6 3a19.5 19.5 0 0 0-4.9 1.5C.6 9.1-.3 13.6.1 18a19.8 19.8 0 0 0 6 3l1.3-2a12.8 12.8 0 0 1-2-1l.5-.4a14 14 0 0 0 12.2 0l.5.4-2 1 1.3 2a19.7 19.7 0 0 0 6-3c.5-5.1-.8-9.6-3.6-13.6zM8 15.3c-1.2 0-2.2-1.1-2.2-2.4S6.8 10.5 8 10.5s2.2 1.1 2.2 2.4-1 2.4-2.2 2.4zm8 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4z"/></svg>';
function showKeyGate(reason) {
  return new Promise((resolve) => {
    let el = $('#key-gate');
    if (!el) { el = document.createElement('div'); el.id = 'key-gate'; document.body.appendChild(el); }
    el.innerHTML = `<div class="kg-bg"></div>
      <div class="kg-card">
        <div class="kg-logo">${LOGO(64)}</div>
        <span class="kg-pill"><i></i>GESCHLOSSENE BETA</span>
        <h1>Willkommen bei Zynk</h1>
        <p>${reason ? esc(reason) : 'Zynk ist noch nicht öffentlich. Du brauchst einen Beta-Key – den bekommst du auf unserem Discord.'}</p>
        <form class="kg-form" data-kg>
          <input id="kg-input" placeholder="ZYNK-XXXX-XXXX-XXXX" autocomplete="off" spellcheck="false" maxlength="24">
          <button class="btn primary" type="submit">${I('lock', 16)} Freischalten</button>
        </form>
        <div class="kg-err" id="kg-err"></div>
        <button class="btn kg-dc" type="button" data-kg-dc>${DISCORD_SVG} Key auf Discord holen</button>
        <small class="kg-foot">powered by Siad &amp; Anton · <a href="#" data-kg-owner>Owner-Schlüssel importieren</a></small>
      </div>`;
    const inp = el.querySelector('#kg-input'), err = el.querySelector('#kg-err'), card = el.querySelector('.kg-card');
    const done = () => { card.classList.add('ok'); setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 450); resolve(); }, 550); };
    inp.addEventListener('input', () => {
      const k = normKey(inp.value).slice(0, 12);
      const f = k.length ? 'ZYNK-' + [k.slice(0, 4), k.slice(4, 8), k.slice(8, 12)].filter(Boolean).join('-') : '';
      if (inp.value !== f) inp.value = f;
      err.textContent = '';
    });
    el.querySelector('[data-kg]').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (Date.now() < keyBlockUntil) { err.textContent = `Zu viele Versuche – warte ${Math.ceil((keyBlockUntil - Date.now()) / 1000)} Sekunden`; return; }
      const raw = normKey(inp.value);
      if (raw.length !== 12) { err.textContent = 'Ein Key sieht so aus: ZYNK-XXXX-XXXX-XXXX'; return; }
      const h = await keyHash(raw);
      const idx = KEY_HASHES.indexOf(h);
      if (idx < 0) {
        if (++keyTries >= 5) { keyBlockUntil = Date.now() + 30000; keyTries = 0; }
        err.textContent = 'Dieser Key ist ungültig';
        card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
        return;
      }
      if (revokedKids().has(idx + 1)) { err.textContent = 'Dieser Key wurde gesperrt'; return; }
      license = { kid: idx + 1, h, ts: Date.now() };
      save('license', license);
      done();
    });
    el.querySelector('[data-kg-dc]').addEventListener('click', () => window.api.openExternal('https://discord.gg/nc2nRV8j4'));
    el.querySelector('[data-kg-owner]').addEventListener('click', async (e) => {
      e.preventDefault();
      if (await importOwnerKey()) done();
    });
    setTimeout(() => inp.focus(), 60);
  });
}
function checkLicenseRevoked() {
  if (isOwner() || !license) return;
  if (revokedKids().has(license.kid)) {
    license = null; save('license', null);
    try { if (room) leaveRoom(true); } catch (_) {}
    try { peer && peer.destroy(); } catch (_) {}
    showKeyGate('Dein Key wurde vom Zynk-Team gesperrt. Hol dir auf dem Discord einen neuen.').then(() => location.reload());
  }
}
async function loadOwnerKeyEarly() {
  try { ownerVerifyKey = await crypto.subtle.importKey('jwk', OWNER_PUB, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']); } catch (_) {}
  const k = load('ownerkey', null);
  if (k) { try { ownerPriv = await crypto.subtle.importKey('jwk', k, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']); } catch (_) {} }
}
// Startreihenfolge: Key prüfen → Anmelden → App starten
async function startup() {
  await loadOwnerKeyEarly();
  if (!licenseValid()) await showKeyGate();
  if (!account || !me || !me.id) await showAuth();
  boot();
  setTimeout(sendMoveNotices, 4000);
}

// =====================================================================
//  Start
// =====================================================================
let booted = false;
function boot() {
  if (booted) return;
  booted = true;
  if (!me.status) me.status = 'online';
  document.body.classList.toggle('no-fx-anim', settings.fxAnim === false);
  applyGlow();
  pushOverlayConfig();
  renderAll();
  initKeys().then(() => initOwner()).finally(() => startPeer());
  try { initSpotify(); } catch (_) {}
  setInterval(connectAll, 6000);
  setInterval(() => { renderTyping(); }, 1500);
  window.api.on('hotkey', (k) => { if (k === 'mute') toggleMute(); if (k === 'deafen') toggleDeafen(); });
  me.activity = null;
  window.api.setCustomGames(settings.customGames || []);
  window.api.on('activity', setActivity);
  window.api.on('update-status', onUpdateStatus);
  window.api.getActivity().then(setActivity).catch(() => {});
  setInterval(() => { if (view.type === 'friends' || document.querySelector('.game-card')) renderAll(); }, 60000);
  window.api.on('open-chat', (key) => {
    if (!key) return;
    if (key === 'friends') return setView({ type: 'friends', tab: 'pending' });
    if (key.startsWith('dm:')) return setView({ type: 'dm', peer: key.slice(3) });
    const [, gid, cid] = key.split(':');
    setView({ type: 'group', gid, cid });
  });
  window.addEventListener('beforeunload', () => { if (room) leaveRoom(true); });
}

try { $('.brand-logo').innerHTML = LOGO(22); } catch (_) {}
try { applyBackground(); } catch (e) { console.warn('Hintergrund', e); }
startup();
