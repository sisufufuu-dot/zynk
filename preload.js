// Sichere Brücke zwischen Oberfläche und Hauptprozess
const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('api', {
  loadAll: () => ipcRenderer.sendSync('store-load-all'),
  save: (key, value) => ipcRenderer.send('store-save', key, value),

  getSources: () => ipcRenderer.invoke('get-sources'),
  pickSource: (id, audio) => ipcRenderer.invoke('pick-source', id, audio),

  overlayUpdate: (data) => ipcRenderer.send('overlay-update', data),
  overlayToast: (data) => ipcRenderer.send('overlay-toast', data),
  overlayStats: (data) => ipcRenderer.send('overlay-stats', data),
  overlayLevels: (data) => ipcRenderer.send('overlay-levels', data),
  overlayConfig: (cfg) => ipcRenderer.send('overlay-config', cfg),

  notify: (n) => ipcRenderer.send('notify', n),
  flash: () => ipcRenderer.send('flash'),
  openExternal: (url) => ipcRenderer.send('open-external', url),
  version: () => ipcRenderer.invoke('app-version'),
  getActivity: () => ipcRenderer.invoke('get-activity'),
  runningApps: () => ipcRenderer.invoke('running-apps'),
  setCustomGames: (list) => ipcRenderer.send('custom-games', list),
  checkUpdate: () => ipcRenderer.send('update-check'),
  installUpdate: () => ipcRenderer.send('update-install'),

  // Dateien verschicken
  filePath: (file) => { try { return webUtils.getPathForFile(file) || ''; } catch (_) { return ''; } },
  fileStat: (p) => ipcRenderer.invoke('file-stat', p),
  fileRead: (p, offset, len) => ipcRenderer.invoke('file-read', p, offset, len),
  fileBegin: (fid, name, size) => ipcRenderer.invoke('file-begin', fid, name, size),
  fileChunk: (fid, data) => ipcRenderer.send('file-chunk', fid, data),
  fileEnd: (fid, ok) => ipcRenderer.invoke('file-end', fid, ok),
  fileOpen: (p) => ipcRenderer.send('file-open', p),
  fileShow: (p) => ipcRenderer.send('file-show', p),
  fileExists: (p) => ipcRenderer.invoke('file-exists', p),
  spotifyEnable: (on) => ipcRenderer.invoke('spotify-enable', on),
  spotifyState: () => ipcRenderer.invoke('spotify-state'),

  on: (channel, fn) => {
    const ok = ['hotkey', 'open-chat', 'overlay-visible', 'overlay-update', 'overlay-toast', 'overlay-config', 'overlay-stats', 'overlay-levels', 'activity', 'update-status', 'spotify'];
    if (!ok.includes(channel)) return;
    ipcRenderer.on(channel, (_e, data) => fn(data));
  }
});
