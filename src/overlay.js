// PenisCrunsher Overlay – powered by xu
'use strict';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const panel = document.getElementById('panel');
const toasts = document.getElementById('toasts');
const MIC_OFF = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z"/><path d="M19 11a7 7 0 0 1-14 0M12 18v3M3 3l18 18"/></svg>';
const HEAD_OFF = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="7" rx="1.5"/><rect x="17" y="14" width="4" height="7" rx="1.5"/><path d="M3 3l18 18"/></svg>';
const isImg = (v) => typeof v === 'string' && v.startsWith('data:image/');

let state = { room: null };

function av(p, size) {
  const inner = isImg(p.avatar) ? `<img src="${esc(p.avatar)}">` : esc(p.initials || '?');
  return `<div class="av" style="background:${esc(p.accent || '#8b5cf6')}${size ? `;width:${size}px;height:${size}px` : ''}">${inner}</div>`;
}
function dur(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(r).padStart(2, '0');
}

function render() {
  if (!state.room) { panel.classList.remove('show'); return; }
  const rows = (state.members || []).map((m) => `
    <div class="row ${m.speaking ? 'speaking' : ''}">
      ${av(m)}
      <div class="name">${esc(m.name)}${m.me ? ' <span class="me-tag">(du)</span>' : ''}</div>
      ${m.sharing ? '<span class="live">LIVE</span>' : ''}
      ${m.deaf ? HEAD_OFF : m.muted ? MIC_OFF : ''}
    </div>`).join('');
  panel.innerHTML = `
    <div class="ph">
      <div class="logo">PC</div>
      <div class="ph-text"><div class="ph-room">${esc(state.room)}</div><div class="ph-time" id="t">${dur(Date.now() - state.since)}</div></div>
      <div class="sig"><i style="height:4px"></i><i style="height:7px"></i><i style="height:10px"></i><i style="height:12px"></i></div>
    </div>
    ${rows}
    ${state.live ? `<div class="stream"><span class="live">LIVE</span><b>${esc(state.live)}</b></div>` : ''}
    ${state.viewing && state.viewing.length ? `<div class="watch">👁 Du schaust: ${state.viewing.map(esc).join(', ')}</div>` : ''}
    <div class="by">PenisCrunsher • powered by <b>xu</b></div>`;
  panel.classList.add('show');
}

setInterval(() => {
  const t = document.getElementById('t');
  if (t && state.room) t.textContent = dur(Date.now() - state.since);
}, 1000);

window.api.on('overlay-update', (d) => { state = d || { room: null }; render(); });
window.api.on('overlay-config', (cfg) => {
  document.body.className = ['top-left', 'top-right', 'bottom-left', 'bottom-right'].includes(cfg && cfg.position) ? cfg.position : 'top-left';
});
window.api.on('overlay-toast', (t) => {
  if (!t) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.style.setProperty('--ac', t.accent || '#ff3d7f');
  el.innerHTML = `${av({ avatar: t.avatar, accent: t.accent, initials: String(t.name || '?').slice(0, 2).toUpperCase() }, 36)}
    <div class="t-body"><div class="t-name">${esc(t.name)} ${t.where ? `<span class="t-where">in ${esc(t.where)}</span>` : ''}</div><div class="t-text">${esc(t.text)}</div></div>`;
  toasts.appendChild(el);
  while (toasts.children.length > 4) toasts.firstElementChild.remove();
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 350); }, 6000);
});
render();
