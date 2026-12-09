/* PenisCrunsher – App-Logik
 * Chat, Freunde, Server, Sprachchat und Bildschirmübertragung direkt von PC zu PC (WebRTC).
 * powered by xu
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
  const palette = ['#ff3d7f', '#8b5cf6', '#22d3ee', '#f59e0b', '#10b981', '#f43f5e', '#6366f1', '#ec4899', '#14b8a6'];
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
  signal: '<path d="M2 20h.01M7 20v-4M12 20v-8M17 20V8M22 4v16"/>'
};
const I = (name, size = 20) => `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON_PATHS[name] || ''}</svg>`;

// =====================================================================
//  Speicher
// =====================================================================
const DB = (window.api && window.api.loadAll()) || {};
const saveTimers = {};
function load(k, d) { return Object.prototype.hasOwnProperty.call(DB, k) ? DB[k] : d; }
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
  overlay: true, overlayPos: 'top-left', overlayToasts: true, threshold: 0.035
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
const SFX = {
  msg: () => tone([880, 1318], 0.14, 'sine', 0.1, 0.07),
  join: () => tone([523, 784], 0.18, 'triangle', 0.13, 0.1),
  leave: () => tone([784, 494], 0.18, 'triangle', 0.13, 0.1),
  mute: () => tone([392], 0.07, 'square', 0.04),
  unmute: () => tone([587], 0.07, 'square', 0.04),
  ring: () => tone([659, 830, 659, 830], 0.2, 'sine', 0.13, 0.22),
  req: () => tone([660, 990, 1320], 0.12, 'sine', 0.1, 0.08),
  live: () => tone([440, 660, 880], 0.1, 'sawtooth', 0.05, 0.06)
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
  peer = new PeerCtor(me.id, { debug: 1 });
  peer.on('open', () => { setNet('online'); connectAll(); renderAll(); });
  peer.on('connection', (c) => setupConn(c));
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
  try { c.send(msg); return true; } catch (e) { console.warn('Senden fehlgeschlagen', e); return false; }
}

function connectTo(id) {
  if (!peer || !peer.open || id === me.id || !/^pcx-[a-z0-9]{6,24}$/.test(id)) return;
  if (getConn(id)) return;
  const t = connecting.get(id);
  if (t && Date.now() - t < 15000) return;
  connecting.set(id, Date.now());
  try {
    const c = peer.connect(id, { reliable: true, serialization: 'json' });
    if (c) setupConn(c);
  } catch (e) { console.warn(e); }
}

function wantedPeers() {
  const s = new Set([...Object.keys(friends), ...Object.keys(outgoing), ...Object.keys(pending)]);
  for (const g of Object.values(groups)) for (const m of g.members) s.add(m);
  for (const e of outbox) s.add(e.to);
  s.delete(me.id);
  return s;
}
function connectAll() { for (const id of wantedPeers()) connectTo(id); }

function setupConn(c) {
  c.on('open', () => {
    connecting.delete(c.peer);
    if (!connSets.has(c.peer)) connSets.set(c.peer, new Set());
    const first = connSets.get(c.peer).size === 0;
    connSets.get(c.peer).add(c);
    try {
      c.send({ t: 'hello', profile: publicProfile(), request: !!outgoing[c.peer], known: !!friends[c.peer] });
      c.send({ t: 'pimg', avatar: me.avatar || null });
      c.send({ t: 'pimg', banner: me.banner || null });
    } catch (_) {}
    if (first) {
      flushOutbox(c.peer);
      syncGroupsWith(c.peer);
      if (room && roomPeers(room.key).includes(c.peer)) send(c.peer, { t: 'call-join', room: room.key, state: myCallState() });
    }
    renderAll();
  });
  c.on('data', (d) => { try { handle(c.peer, d); } catch (e) { console.error('Fehler bei Nachricht', e); } });
  c.on('close', () => {
    connecting.delete(c.peer);
    const set = connSets.get(c.peer);
    if (set) {
      set.delete(c);
      if (!Array.from(set).some((x) => x.open)) { connSets.delete(c.peer); onPeerGone(c.peer); }
    }
    renderAll();
  });
  c.on('error', () => {});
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
    status: me.status, accent: me.accent, bannerColor: me.bannerColor, since: me.since
  };
}
function cleanProfile(p, from) {
  if (!p || typeof p !== 'object') return null;
  const old = people[from] || {};
  return {
    id: from,
    name: str(p.name, 32).trim() || 'Unbekannt',
    bio: str(p.bio, 300),
    customStatus: str(p.customStatus, 80),
    status: ['online', 'idle', 'dnd', 'invisible'].includes(p.status) ? p.status : 'online',
    accent: isHex(p.accent) ? p.accent : hashColor(from),
    bannerColor: isHex(p.bannerColor) ? p.bannerColor : '#2a2140',
    since: typeof p.since === 'number' ? p.since : Date.now(),
    avatar: old.avatar || null,
    banner: old.banner || null
  };
}
function broadcastProfile() {
  for (const id of connSets.keys()) {
    send(id, { t: 'profile', profile: publicProfile() });
  }
}
function broadcastImages() {
  for (const id of connSets.keys()) {
    send(id, { t: 'pimg', avatar: me.avatar || null });
    send(id, { t: 'pimg', banner: me.banner || null });
  }
}

// ---------- Ausgangskorb (Nachrichten kommen an, sobald beide online sind) ----------
function queue(to, payload) {
  payload.ack = true;
  if (!payload.id) payload.id = uid();
  outbox.push({ to, payload, ts: Date.now() });
  save('outbox', outbox);
  if (!send(to, payload)) connectTo(to);
}
function flushOutbox(to) {
  const cutoff = Date.now() - 30 * 864e5;
  const before = outbox.length;
  outbox = outbox.filter((e) => e.ts > cutoff);
  if (outbox.length !== before) save('outbox', outbox);
  for (const e of outbox) if (e.to === to) send(to, e.payload);
}
function onAck(from, id) {
  const before = outbox.length;
  outbox = outbox.filter((e) => !(e.to === from && e.payload.id === id));
  if (outbox.length !== before) save('outbox', outbox);
  const key = 'dm:' + from;
  const arr = DB['chat:' + key];
  if (arr) {
    const m = arr.find((x) => x.id === id);
    if (m && m.pending) { m.pending = false; save('chat:' + key, arr); if (currentChatKey() === key) renderMessages(false); }
  }
}

// =====================================================================
//  Protokoll
// =====================================================================
const typing = {}; // chatKey -> { peerId: ts }

function handle(from, m) {
  if (!m || typeof m !== 'object' || typeof m.t !== 'string') return;
  switch (m.t) {
    case 'hello': {
      const p = cleanProfile(m.profile, from);
      if (!p) return;
      people[from] = p;
      save('people', people);
      if (m.request && !friends[from]) {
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
    case 'profile': {
      const p = cleanProfile(m.profile, from);
      if (!p) return;
      people[from] = p;
      save('people', people);
      renderAll();
      syncOverlay();
      break;
    }
    case 'pimg': {
      if (!people[from]) return;
      if ('avatar' in m && (m.avatar === null || isImg(m.avatar, 220000))) people[from].avatar = m.avatar;
      if ('banner' in m && (m.banner === null || isImg(m.banner, 230000))) people[from].banner = m.banner;
      save('people', people);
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

function cleanMsg(m, from) {
  const text = str(m.text, 4000);
  const img = isImg(m.img, 240000) ? m.img : null;
  if (!text.trim() && !img) return null;
  let ts = typeof m.ts === 'number' ? m.ts : Date.now();
  if (ts > Date.now() + 60000) ts = Date.now();
  return { id: str(m.id, 40) || uid(), from, text, img, ts };
}

// =====================================================================
//  Chats & Nachrichten
// =====================================================================
function chatMsgs(key) { return DB['chat:' + key] || []; }
function pushMsg(key, msg) {
  const arr = chatMsgs(key).slice();
  if (arr.some((x) => x.id === msg.id)) return false;
  arr.push(msg);
  arr.sort((a, b) => a.ts - b.ts);
  if (arr.length > 2000) arr.splice(0, arr.length - 2000);
  save('chat:' + key, arr);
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
    const body = msg.text ? msg.text.slice(0, 140) : '📷 Bild';
    sfx('msg');
    notify(where ? `${nameOf(msg.from)} (${where})` : nameOf(msg.from), body, person(msg.from).avatar, key);
    if (!document.hasFocus()) {
      window.api.overlayToast({ name: nameOf(msg.from), avatar: person(msg.from).avatar, accent: person(msg.from).accent, where, text: body });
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
function sendChat() {
  const input = $('#input');
  if (!input) return;
  const text = input.value.replace(/\s+$/, '');
  if (!text.trim() && !pendingImg) return;
  const id = uid();
  const ts = Date.now();
  const img = pendingImg;
  if (view.type === 'dm') {
    if (!friends[view.peer]) return toast('Ihr seid keine Freunde mehr');
    pushMsg('dm:' + view.peer, { id, from: me.id, text, img, ts, pending: true });
    queue(view.peer, { t: 'dm', id, text, img, ts });
  } else if (view.type === 'group') {
    const g = groups[view.gid];
    if (!g) return;
    pushMsg(`g:${g.id}:${view.cid}`, { id, from: me.id, text, img, ts });
    for (const mid of g.members) if (mid !== me.id) queue(mid, { t: 'gmsg', g: g.id, c: view.cid, id, text, img, ts });
  }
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
  if (!/^pcx-[a-z0-9]{6,24}$/.test(code)) return toast('Ungültiger Freundescode. Er sieht so aus: pcx-xxxxxxxxxx', 'err');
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
  const members = Array.isArray(g.members) ? g.members.filter((x) => typeof x === 'string' && /^pcx-[a-z0-9]{6,24}$/.test(x)).slice(0, 50) : [];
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
  call.on('stream', (s) => {
    m.stream = s;
    playAudio(id, s);
    addAnalyser(id, s);
    renderStage();
  });
  call.on('close', () => { if (m.voice === call) m.voice = null; });
  call.on('error', (e) => console.warn('Sprachverbindung', e));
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
  for (const [k, v] of videoEls) if (k !== 'local') v.muted = deafened;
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
setInterval(() => {
  let changed = false;
  const now = Date.now();
  for (const [id, a] of analysers) {
    a.an.getByteTimeDomainData(a.buf);
    let sum = 0;
    for (let i = 0; i < a.buf.length; i++) { const v = (a.buf[i] - 128) / 128; sum += v * v; }
    const rms = Math.sqrt(sum / a.buf.length);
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
    syncOverlay();
  }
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
  call.on('stream', (s) => { entry.stream = s; renderStage(); });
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
  if (vs && room) vs.textContent = durStr(Date.now() - room.since) + (screenStream ? ' • ' + (streamStats.get('local') || QUALITIES[shareQuality].label) : '');
  if (room && screenStream) syncOverlay();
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
function dropVideo(key) {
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
function syncOverlay() {
  clearTimeout(overlayTimer);
  overlayTimer = setTimeout(() => {
    if (!room) { window.api.overlayUpdate({ room: null }); return; }
    const list = [{ id: me.id, me: true, ...myCallState(), speaking: speaking.has('me') }];
    for (const [id, m] of members) list.push({ id, me: false, ...m.state, speaking: speaking.has(id) });
    window.api.overlayUpdate({
      room: roomLabel(room.key),
      since: room.since,
      members: list.map((x) => {
        const p = person(x.id);
        return { name: p.name, avatar: p.avatar || null, accent: p.accent || hashColor(x.id), initials: initials(p.name), speaking: x.speaking, muted: x.muted, deaf: x.deaf, sharing: x.sharing, me: x.me };
      }),
      live: screenStream ? (streamStats.get('local') || QUALITIES[shareQuality].label) : null,
      viewing: Array.from(screenIn.keys()).map(nameOf)
    });
  }, 30);
}
function pushOverlayConfig() {
  window.api.overlayConfig({ enabled: settings.overlay, position: settings.overlayPos, toasts: settings.overlayToasts });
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
  view = v;
  save('view', view);
  pendingImg = null;
  markRead();
  renderAll();
}
function markRead() {
  const k = currentChatKey();
  if (k && unread[k] && document.hasFocus()) { delete unread[k]; save('unread', unread); }
}

function avatarHTML(p, size = 40, statusId = null) {
  const color = (p && p.accent) || hashColor(p && p.id);
  const inner = p && p.avatar ? `<img src="${esc(p.avatar)}" alt="">` : `<span style="font-size:${Math.round(size * 0.38)}px">${esc(initials(p && p.name))}</span>`;
  let dot = '';
  if (statusId) {
    const st = statusOf(statusId);
    dot = `<i class="sdot s-${st}" title="${STATUS[st].label}"></i>`;
  }
  return `<div class="avatar" data-speak="${esc(p && p.id)}" style="width:${size}px;height:${size}px;--ac:${color}">${inner}${dot}</div>`;
}

function renderAll() {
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
      <span class="logo">PC</span>${dmUnread ? `<i class="badge">${dmUnread > 99 ? '99+' : dmUnread}</i>` : ''}
    </button>
    <div class="rail-sep"></div>
    ${gs.map((g) => {
      const u = groupUnread(g.id);
      const active = view.type === 'group' && view.gid === g.id;
      const inVoice = room && room.key.startsWith('gv:' + g.id + ':');
      return `<button class="rail-btn ${active ? 'active' : ''} ${u ? 'unread' : ''}" data-act="open-group" data-id="${g.id}" title="${esc(g.name)}">
        ${g.icon ? `<img src="${esc(g.icon)}" alt="">` : `<span>${esc(initials(g.name))}</span>`}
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
        <div class="dm-text"><b>${esc(p.name)}</b><small>${inCall ? '🔊 Im Anruf' : esc(p.customStatus || STATUS[statusOf(id)].label)}</small></div>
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
            <input id="add-input" placeholder="pcx-…" autocomplete="off" spellcheck="false" value="${esc(prev)}">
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
      <div class="fr-text"><b>${esc(p.name)}</b><small>${esc(p.customStatus || STATUS[statusOf(id)].label)}</small></div>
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
  body.innerHTML = `<div class="friends-page">${html}</div>
    <div class="code-float">${I('userPlus', 16)} Dein Code: <b>${esc(me.id)}</b> <button class="link-btn" data-act="copy-code">kopieren</button></div>`;
}

function renderChatView(force) {
  const isDM = view.type === 'dm';
  const g = isDM ? null : groups[view.gid];
  const ch = isDM ? null : channelOf(view.gid, view.cid);
  const p = isDM ? person(view.peer) : null;
  const inThisCall = isDM && room && room.key === roomKeyDM(view.peer);
  $('#main-head').innerHTML = isDM ? `
    <div class="head-title clickable" data-act="profile" data-id="${p.id}">${avatarHTML(p, 28, p.id)}<b>${esc(p.name)}</b><small class="muted">${esc(p.customStatus || '')}</small></div>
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
          <div id="attach-preview"></div>
          <form class="composer" data-form="send">
            <button type="button" class="icon-btn" data-act="attach" title="Bild senden">${I('image')}</button>
            <textarea id="input" rows="1" placeholder="${esc(placeholder)}" maxlength="4000"></textarea>
            <button type="submit" class="icon-btn send" title="Senden">${I('send')}</button>
          </form>
        </div>
        <div id="side-col" class="side-col"></div>
      </div>`;
    const input = $('#input');
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChat(); }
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
    ${avatarHTML(person(id), 32, id)}<span>${esc(nameOf(id))}</span>${g.owner === id ? `<i class="crown" title="Besitzer">${I('crown', 14)}</i>` : ''}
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
  const banner = p.banner ? `background-image:url('${esc(p.banner)}')` : `background:linear-gradient(135deg, ${esc(p.bannerColor || '#2a2140')}, ${esc(p.accent || hashColor(id))})`;
  return `<div class="pcard ${compact ? 'compact' : ''}" style="--ac:${esc(p.accent || hashColor(id))}">
    <div class="pc-banner" style="${banner}"></div>
    <div class="pc-avatar">${avatarHTML(p, compact ? 80 : 92, id)}</div>
    <div class="pc-body">
      <h3>${esc(p.name)}</h3>
      <div class="pc-status"><i class="sdot inline s-${st}"></i>${STATUS[st].label}${p.customStatus ? ' • ' + esc(p.customStatus) : ''}</div>
      ${p.bio ? `<div class="pc-sec"><small>ÜBER MICH</small><p>${fmtText(p.bio)}</p></div>` : ''}
      <div class="pc-sec"><small>DABEI SEIT</small><p>${new Date(p.since || Date.now()).toLocaleDateString('de-DE', { day: '2-digit', month: 'short', year: 'numeric' })}</p></div>
      <div class="pc-sec"><small>FREUNDESCODE</small><p class="mono">${esc(id)}</p></div>
      ${!compact && !noActions && !isMe ? `<div class="pc-actions">
        ${friends[id] ? `<button class="btn primary" data-act="open-dm" data-id="${id}">${I('chat', 16)} Nachricht</button><button class="btn" data-act="call" data-id="${id}">${I('phone', 16)} Anrufen</button>` :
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
  const msgs = chatMsgs(key);
  let html = '';
  if (view.type === 'dm') {
    const p = person(view.peer);
    html += `<div class="chat-intro">${avatarHTML(p, 80)}<h1>${esc(p.name)}</h1><p class="muted">Das ist der Anfang eures Chats. Alles läuft direkt zwischen euren PCs.</p></div>`;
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
    const body = `${m.text ? `<div class="m-text">${fmtText(m.text)}</div>` : ''}${m.img ? `<img class="m-img" src="${esc(m.img)}" data-act="lightbox" alt="">` : ''}`;
    const pend = m.pending ? `<span class="m-pending" title="Wird zugestellt, sobald ${esc(nameOf(view.peer))} online ist">${I('clock', 13)}</span>` : '';
    if (grouped) {
      html += `<div class="msg cont ${m.pending ? 'is-pending' : ''}"><span class="m-hover-time">${timeStr(m.ts)}</span><div class="m-body">${body}${pend}</div></div>`;
    } else {
      html += `<div class="msg ${m.pending ? 'is-pending' : ''}">
        <div class="m-av" data-act="profile" data-id="${esc(m.from)}">${avatarHTML(p, 42)}</div>
        <div class="m-body"><div class="m-head"><b data-act="profile" data-id="${esc(m.from)}" style="color:${esc(p.accent || hashColor(m.from))}">${esc(p.name)}</b><small>${day} um ${timeStr(m.ts)}</small>${pend}</div>${body}</div>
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
  el.innerHTML = pendingImg ? `<div class="attach"><img src="${esc(pendingImg)}" alt=""><button class="icon-btn round danger" data-act="remove-attach" title="Entfernen">${I('x', 16)}</button></div>` : '';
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
      <div class="tile-bg" ${p.banner ? `style="background-image:url('${esc(p.banner)}')"` : ''}></div>
      ${avatarHTML(p, big ? 96 : 72)}
      <div class="tile-name">${esc(p.name)}${isMe ? ' (du)' : ''} ${st.deaf ? I('headOff', 14) : st.muted ? I('micOff', 14) : ''}</div>
      ${!isMe && m ? `<input class="vol" type="range" min="0" max="1" step="0.05" value="${m.volume}" data-vol="${esc(id)}" title="Lautstärke">` : ''}
    </div>`;
  };
  const screenTile = ([key, owner]) => `
    <div class="tile screen ${stageFocus === key ? 'focus' : ''}" data-act="focus-tile" data-id="${esc(key)}">
      <div class="vid-slot" data-vid="${esc(key)}"></div>
      <div class="tile-name"><b class="live-pill">LIVE</b> ${esc(nameOf(owner))}${key === 'local' ? ' (dein Stream)' : ''}</div>
      <div class="tile-stat" data-stat="${esc(key)}">${esc(streamStats.get(key) || 'Verbinde…')}</div>
      <button class="tile-full icon-btn" data-act="fullscreen" data-id="${esc(key)}" title="Vollbild">${I('full', 16)}</button>
    </div>`;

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
      <button class="ctrl ${muted || deafened ? 'off' : ''}" data-act="mute" title="Mikro">${I(muted || deafened ? 'micOff' : 'mic', 22)}</button>
      <button class="ctrl ${deafened ? 'off' : ''}" data-act="deafen" title="Ton">${I(deafened ? 'headOff' : 'head', 22)}</button>
      <button class="ctrl ${screenStream ? 'live' : ''}" data-act="share" title="${screenStream ? 'Stream beenden' : 'Bildschirm übertragen'}">${I(screenStream ? 'screenOff' : 'screen', 22)}</button>
      <button class="ctrl hang" data-act="leave" title="Auflegen">${I('hangup', 24)}</button>
    </div>`;
  for (const [key, , stream] of screens) {
    const vs = slot.querySelector(`[data-vid="${CSS.escape(key)}"]`);
    if (vs) vs.appendChild(getVideo(key, stream, key === 'local'));
  }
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
      <div class="ob-logo">PC</div>
      <h1>Willkommen bei PenisCrunsher</h1>
      <p class="muted">Chat, Sprachchat und Streams in 1080p mit 60 FPS – direkt von PC zu PC. Kein Konto, kein Server.</p>
      <div class="ob-av" data-ob-av>${avatarHTML({ name: '?', id: 'x' }, 96)}<span>Bild wählen</span></div>
      <form data-ob-form>
        <label class="field"><span>Wie willst du heißen?</span><input data-ob-name maxlength="32" placeholder="Dein Name" required></label>
        <button class="btn primary big" type="submit">Los geht's</button>
      </form>
      <small class="by">powered by xu</small>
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
          id: 'pcx-' + rnd, name, avatar: draft.avatar, banner: null, bannerColor: '#2a1748',
          accent: hashColor(rnd), bio: '', customStatus: '', status: 'online', since: Date.now()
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
        <button data-sec="overlay">${I('layers', 16)} Overlay</button>
        <button data-sec="notify">${I('bell', 16)} Benachrichtigungen</button>
        <small>APP</small>
        <button data-sec="about">${I('info', 16)} Über</button>
        <div class="set-by">PenisCrunsher<br><b>powered by xu</b></div>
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
              <div class="field"><span>Bannerfarbe & Akzentfarbe</span><div class="row"><input type="color" data-k="bannerColor" value="${esc(draft.bannerColor || '#2a1748')}"><input type="color" data-k="accent" value="${esc(draft.accent || '#ff3d7f')}"></div></div>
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
          broadcastProfile();
          if (imgChanged) broadcastImages();
          renderAll();
          syncOverlay();
          toast('Profil gespeichert', 'ok');
        });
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
        body.innerHTML = `<h2>Overlay</h2>
          <p class="muted">Zeigt im Spiel an, wer im Sprachchat ist und wer gerade redet, dazu deinen Stream-Status und neue Nachrichten.</p>
          <label class="switch-row"><input type="checkbox" data-c="overlay" ${settings.overlay ? 'checked' : ''}><span>Overlay aktivieren</span></label>
          <label class="switch-row"><input type="checkbox" data-c="overlayToasts" ${settings.overlayToasts ? 'checked' : ''}><span>Neue Nachrichten im Overlay anzeigen</span></label>
          <div class="field"><span>Position</span><div class="pos-grid">
            ${[['top-left', 'Oben links'], ['top-right', 'Oben rechts'], ['bottom-left', 'Unten links'], ['bottom-right', 'Unten rechts']].map(([k, l]) => `<button type="button" data-pos="${k}" class="${settings.overlayPos === k ? 'active' : ''}">${l}</button>`).join('')}
          </div></div>
          <p class="muted small">Ein-/Ausblenden: <kbd>Strg</kbd>+<kbd>Shift</kbd>+<kbd>O</kbd></p>
          <div class="info-box">${I('info', 18)}<div>Das Overlay funktioniert bei Spielen im <b>Fenster-</b> oder <b>randlosen Vollbildmodus</b>. Im exklusiven Vollbild zeichnet Windows nichts über das Spiel.</div></div>`;
        body.querySelectorAll('[data-c]').forEach((c) => c.addEventListener('change', () => { setOpt(c.dataset.c, c.checked); pushOverlayConfig(); }));
        body.querySelectorAll('[data-pos]').forEach((b) => b.addEventListener('click', () => { setOpt('overlayPos', b.dataset.pos); pushOverlayConfig(); drawOverlay(); }));
      }

      function drawNotify() {
        body.innerHTML = `<h2>Benachrichtigungen</h2>
          <label class="switch-row"><input type="checkbox" data-c="notify" ${settings.notify ? 'checked' : ''}><span>Desktop-Benachrichtigungen</span></label>
          <label class="switch-row"><input type="checkbox" data-c="sounds" ${settings.sounds ? 'checked' : ''}><span>Sounds</span></label>
          <p class="muted small">Im Status „Bitte nicht stören“ gibt es keine Sounds und keine Benachrichtigungen.</p>`;
        body.querySelectorAll('[data-c]').forEach((c) => c.addEventListener('change', () => setOpt(c.dataset.c, c.checked)));
      }

      async function drawAbout() {
        let v = '';
        try { v = await window.api.version(); } catch (_) {}
        body.innerHTML = `<div class="about">
          <div class="ob-logo">PC</div>
          <h1>PenisCrunsher</h1>
          <p class="muted">Version ${esc(v)}</p>
          <p class="by-big">powered by xu</p>
          <div class="info-box">${I('info', 18)}<div>Alles läuft direkt zwischen euren PCs (WebRTC). Ein öffentlicher Vermittlungsdienst (PeerJS) hilft nur beim ersten Verbindungsaufbau; Nachrichten, Sprache und Streams gehen nicht darüber. Nachrichten an Offline-Freunde werden zugestellt, sobald ihr beide wieder online seid.</div></div>
          <div class="code-card"><div><small class="muted">DEIN FREUNDESCODE</small><div class="code">${esc(me.id)}</div></div><button class="btn" data-act="copy-code">${I('copy', 16)} Kopieren</button></div>
        </div>`;
      }
      draw();
    }
  });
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
  lightbox: (el) => modal(`<img class="lightbox-img" src="${esc(el.getAttribute('src'))}" alt="">`, { cls: 'lightbox' }),
  'focus-tile': (el, e) => { if (e.target.closest('.tile-full')) return; stageFocus = stageFocus === el.dataset.id ? null : el.dataset.id; renderStage(); },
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
  if (f) attachImage(f);
});
window.addEventListener('focus', () => { markRead(); renderRail(); renderSidebar(); });

// =====================================================================
//  Start
// =====================================================================
let booted = false;
function boot() {
  if (booted) return;
  booted = true;
  if (!me.status) me.status = 'online';
  pushOverlayConfig();
  renderAll();
  startPeer();
  setInterval(connectAll, 12000);
  setInterval(() => { renderTyping(); }, 1500);
  window.api.on('hotkey', (k) => { if (k === 'mute') toggleMute(); if (k === 'deafen') toggleDeafen(); });
  window.api.on('open-chat', (key) => {
    if (!key) return;
    if (key === 'friends') return setView({ type: 'friends', tab: 'pending' });
    if (key.startsWith('dm:')) return setView({ type: 'dm', peer: key.slice(3) });
    const [, gid, cid] = key.split(':');
    setView({ type: 'group', gid, cid });
  });
  window.addEventListener('beforeunload', () => { if (room) leaveRoom(true); });
}

if (me && me.id) boot();
else onboarding();
