// Zynk Overlay – powered by Siad & Anton
'use strict';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const root = document.getElementById('root');
const panel = document.getElementById('panel');
const toasts = document.getElementById('toasts');
const isImg = (v) => typeof v === 'string' && v.startsWith('data:image/');
const LOGO = `<svg class="logo" viewBox="0 0 64 64"><defs><linearGradient id="oz" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#cdcdd4"/><stop offset=".7" stop-color="#8c8c96"/><stop offset="1" stop-color="#ececf0"/></linearGradient><linearGradient id="or" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7a7a82"/><stop offset=".5" stop-color="#28282e"/><stop offset="1" stop-color="#96969e"/></linearGradient></defs><rect x="2.5" y="2.5" width="59" height="59" rx="16" fill="#0d0d10" stroke="url(#or)" stroke-width="2"/><path d="M17.5 15.3h30v6L29.5 33.3h12L23.5 50.3l4-12h-11v-5l17-12h-16z" fill="url(#oz)"/></svg>`;
const MIC_OFF = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z"/><path d="M19 11a7 7 0 0 1-14 0M12 18v3M3 3l18 18"/></svg>';
const HEAD_OFF = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="7" rx="1.5"/><rect x="17" y="14" width="4" height="7" rx="1.5"/><path d="M3 3l18 18"/></svg>';

let state = { room: null };
let stats = {};
let hintShown = false;
const fpsHist = [];

function av(p) {
  const inner = isImg(p.avatar) ? `<img src="${p.avatar}">` : esc(p.initials || '?');
  return `<div class="avw"><div class="ring"></div><div class="av">${inner}</div></div>`;
}
function dur(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(r).padStart(2, '0');
}
function pingBars(ms) {
  const lvl = ms == null ? 0 : ms < 60 ? 4 : ms < 110 ? 3 : ms < 200 ? 2 : 1;
  const cls = lvl <= 1 && ms != null ? 'bad' : lvl === 2 ? 'mid' : '';
  return `<span class="bars ${cls}">${[4, 6, 8, 10].map((h, i) => `<i style="height:${h}px" class="${i < lvl ? 'on' : ''}"></i>`).join('')}</span>`;
}

function render() {
  if (!state.room) { panel.classList.remove('show'); return; }
  const rows = (state.members || []).map((m, i) => `
    <div class="row" data-i="${i}">
      ${av(m)}
      <div class="info">
        <div class="name">${esc(m.name)}${m.me ? ' <span class="me-tag">(du)</span>' : ''}</div>
        <div class="eq">${'<i></i>'.repeat(7)}</div>
      </div>
      ${m.sharing ? '<span class="live">LIVE</span>' : ''}
      ${m.deaf ? HEAD_OFF : m.muted ? MIC_OFF : ''}
    </div>`).join('');
  panel.innerHTML = `
    <div class="ph">
      ${LOGO}
      <div class="ph-text">
        <div class="ph-room">${esc(state.room)}</div>
        <div class="ph-sub"><span class="dot"></span><span id="t">${dur(Date.now() - state.since)}</span><span class="ping" id="ping">${pingBars(null)}<span>– ms</span></span></div>
      </div>
    </div>
    ${rows}
    <div id="cards"></div>
    <div class="foot"><b>ZYNK</b><span>powered by Siad &amp; Anton</span></div>
    ${hintShown ? '' : '<div class="hint" id="hint">Strg+Shift+O blendet das Overlay aus</div>'}`;
  panel.classList.add('show');
  if (!hintShown) { hintShown = true; setTimeout(() => { const h = document.getElementById('hint'); if (h) h.classList.add('gone'); }, 5000); }
  renderStats();
}

function renderStats() {
  const p = document.getElementById('ping');
  if (p) p.innerHTML = `${pingBars(stats.ping)}<span>${stats.ping == null ? '–' : stats.ping} ms</span>`;
  const cards = document.getElementById('cards');
  if (!cards) return;
  let html = '';
  if (stats.live) {
    html += `<div class="card"><div class="card-h"><span class="live">LIVE</span><span>Du streamst</span></div><div class="stat">${esc(stats.live)}</div><canvas class="spark" id="spark" width="540" height="52"></canvas></div>`;
  }
  if (stats.viewing && stats.viewing.length) {
    html += `<div class="card"><div class="card-h"><span>👁 Du schaust ${stats.viewing.map(esc).join(', ')}</span></div>${stats.viewStat ? `<div class="stat">${esc(stats.viewStat)}</div>` : ''}</div>`;
  }
  cards.innerHTML = html;
  const fps = stats.live ? Number((/(\d+) FPS/.exec(stats.live) || [])[1]) : NaN;
  if (!isNaN(fps)) { fpsHist.push(fps); while (fpsHist.length > 40) fpsHist.shift(); }
  drawSpark();
}
function drawSpark() {
  const c = document.getElementById('spark');
  if (!c || fpsHist.length < 2) return;
  const g = c.getContext('2d');
  const w = c.width, h = c.height, max = Math.max(60, ...fpsHist);
  g.clearRect(0, 0, w, h);
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(255,255,255,.35)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.beginPath();
  fpsHist.forEach((v, i) => { const x = (i / 39) * w, y = h - (v / max) * (h - 4) - 2; i ? g.lineTo(x, y) : g.moveTo(x, y); });
  const lastX = ((fpsHist.length - 1) / 39) * w;
  g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.stroke();
  g.lineTo(lastX, h); g.lineTo(0, h); g.closePath(); g.fillStyle = grad; g.fill();
}

// Live-Pegel (ca. 12x pro Sekunde)
function applyLevels(d) {
  if (!d || !Array.isArray(d.lv)) return;
  d.lv.forEach((lv, i) => {
    const row = panel.querySelector(`.row[data-i="${i}"]`);
    if (!row) return;
    const sp = !!(d.sp && d.sp[i]);
    row.classList.toggle('speaking', sp);
    const a = row.querySelector('.av');
    if (a) a.style.transform = `scale(${1 + Math.min(lv, 1) * 0.09})`;
    const bars = row.querySelectorAll('.eq i');
    bars.forEach((b, k) => {
      const shape = [0.45, 0.75, 1, 0.85, 0.6, 0.9, 0.5][k];
      const v = sp ? Math.max(2, Math.min(14, (lv * 14 * shape) * (0.75 + Math.random() * 0.5))) : 2;
      b.style.height = v + 'px';
    });
  });
}

setInterval(() => {
  const t = document.getElementById('t');
  if (t && state.room) t.textContent = dur(Date.now() - state.since);
}, 1000);

window.api.on('overlay-update', (d) => { state = d || { room: null }; render(); });
window.api.on('overlay-stats', (d) => { stats = d || {}; renderStats(); });
window.api.on('overlay-levels', applyLevels);
window.api.on('overlay-config', (cfg) => {
  cfg = cfg || {};
  root.className = ['top-left', 'top-right', 'bottom-left', 'bottom-right'].includes(cfg.position) ? cfg.position : 'top-left';
  root.style.setProperty('--scale', { s: 0.85, m: 1, l: 1.2 }[cfg.size] || 1);
  root.style.setProperty('--op', Math.max(0.3, Math.min(1, Number(cfg.opacity) || 1)));
});
window.api.on('overlay-toast', (t) => {
  if (!t) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `${av({ avatar: t.avatar, initials: String(t.name || '?').slice(0, 2).toUpperCase() })}
    <div class="t-body"><div class="t-name">${esc(t.name)} ${t.where ? `<span class="t-where">in ${esc(t.where)}</span>` : ''}</div><div class="t-text">${esc(t.text)}</div></div>
    <div class="t-bar"></div>`;
  toasts.appendChild(el);
  while (toasts.children.length > 4) toasts.firstElementChild.remove();
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 350); }, 6000);
});
render();
