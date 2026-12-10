// Zynk – Hauptprozess (Fenster, Overlay, Bildschirmaufnahme, Speicher)
// powered by Siad & Anton
const {
  app, BrowserWindow, ipcMain, desktopCapturer, session, globalShortcut,
  screen, Notification, shell, Menu, nativeImage
} = require('electron');
const path = require('path');
const fs = require('fs');
const { execFile } = require('child_process');
let autoUpdater = null;
try { ({ autoUpdater } = require('electron-updater')); } catch (_) { autoUpdater = null; }

// ---------- Sicherheit: nur die eigenen Zynk-Seiten dürfen mit dem Hauptprozess reden ----------
const APP_SRC = path.join(__dirname, 'src').replace(/\\/g, '/').toLowerCase();
function trustedSender(e) {
  try {
    const u = new URL(e.senderFrame ? e.senderFrame.url : '');
    if (u.protocol !== 'file:') return false;
    const p = decodeURIComponent(u.pathname).replace(/\\/g, '/').toLowerCase().replace(/^\/(?=[a-z]:)/, '');
    return p.startsWith(APP_SRC + '/');
  } catch (_) { return false; }
}
{
  const h = ipcMain.handle.bind(ipcMain), o = ipcMain.on.bind(ipcMain);
  ipcMain.handle = (ch, fn) => h(ch, (e, ...a) => { if (!trustedSender(e)) throw new Error('Zugriff verweigert'); return fn(e, ...a); });
  ipcMain.on = (ch, fn) => o(ch, (e, ...a) => { if (!trustedSender(e)) { e.returnValue = null; return; } return fn(e, ...a); });
}
app.on('web-contents-created', (_e, wc) => {
  wc.on('will-attach-webview', (ev) => ev.preventDefault());
  wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  wc.on('will-navigate', (ev, url) => { if (!url.startsWith('file://')) ev.preventDefault(); });
});

// Streams sollen auch im Hintergrund / minimiert flüssig weiterlaufen
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
app.commandLine.appendSwitch('force_high_performance_gpu');

app.setAppUserModelId('com.siadanton.zynk');

// Nur eine Instanz (sonst kollidiert die Freundes-ID)
if (!app.requestSingleInstanceLock()) {
  app.quit();
}

const ICON = path.join(__dirname, 'build', 'icon.png');
let win = null;
let overlay = null;
let overlayEnabled = true;
let overlayCfg = { enabled: true, position: 'top-left', toasts: true, opacity: 1, size: 'm' };
let pickedSource = { id: null, audio: false };

// ---------- Speicher (JSON-Dateien im Benutzerordner) ----------
const dataDir = () => path.join(app.getPath('userData'), 'data');
function fileFor(key) {
  return path.join(dataDir(), encodeURIComponent(key) + '.json');
}
ipcMain.on('store-load-all', (e) => {
  const out = {};
  try {
    fs.mkdirSync(dataDir(), { recursive: true });
    for (const f of fs.readdirSync(dataDir())) {
      if (!f.endsWith('.json')) continue;
      try {
        out[decodeURIComponent(f.slice(0, -5))] = JSON.parse(fs.readFileSync(path.join(dataDir(), f), 'utf8'));
      } catch (_) { /* kaputte Datei ignorieren */ }
    }
  } catch (_) {}
  e.returnValue = out;
});
const writeQueue = new Map();
ipcMain.on('store-save', (_e, key, value) => {
  writeQueue.set(key, value);
  setImmediate(flushWrites);
});
let flushing = false;
async function flushWrites() {
  if (flushing) return;
  flushing = true;
  try {
    await fs.promises.mkdir(dataDir(), { recursive: true });
    while (writeQueue.size) {
      const [key, value] = writeQueue.entries().next().value;
      writeQueue.delete(key);
      const file = fileFor(key);
      if (value === null || value === undefined) {
        await fs.promises.rm(file, { force: true });
      } else {
        const tmp = file + '.tmp';
        await fs.promises.writeFile(tmp, JSON.stringify(value));
        await fs.promises.rename(tmp, file);
      }
    }
  } catch (err) {
    console.error('Speichern fehlgeschlagen', err);
  } finally {
    flushing = false;
    if (writeQueue.size) setImmediate(flushWrites);
  }
}

// ---------- Hauptfenster ----------
function createWindow() {
  win = new BrowserWindow({
    width: 1320,
    height: 840,
    minWidth: 960,
    minHeight: 620,
    show: false,
    backgroundColor: '#050506',
    title: 'Zynk',
    icon: ICON,
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#00000000', symbolColor: '#d6d6dc', height: 36 },
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      webviewTag: false,
      backgroundThrottling: false,
      spellcheck: false
    }
  });
  win.loadFile(path.join(__dirname, 'src', 'index.html'));
  win.once('ready-to-show', () => win.show());

  // Links im Chat im normalen Browser öffnen
  // Links öffnet nur die Oberfläche selbst (nach Nachfrage) über open-external
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file://')) e.preventDefault(); });
  win.on('focus', () => win.flashFrame(false));
  win.on('closed', () => {
    win = null;
    if (overlay && !overlay.isDestroyed()) overlay.destroy();
    app.quit();
  });
}

// ---------- Overlay ----------
function createOverlay() {
  const d = screen.getPrimaryDisplay();
  overlay = new BrowserWindow({
    x: d.bounds.x,
    y: d.bounds.y,
    width: d.bounds.width,
    height: d.bounds.height,
    transparent: true,
    frame: false,
    resizable: false,
    movable: false,
    focusable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: true,
    show: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      webviewTag: false,
      backgroundThrottling: false
    }
  });
  overlay.setAlwaysOnTop(true, 'screen-saver');
  overlay.setIgnoreMouseEvents(true);
  overlay.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  overlay.loadFile(path.join(__dirname, 'src', 'overlay.html'));
  overlay.webContents.once('did-finish-load', () => {
    sendOverlay('overlay-config', overlayCfg);
    if (overlayEnabled && overlayCfg.enabled) overlay.showInactive();
  });
}
function sendOverlay(ch, data) {
  if (overlay && !overlay.isDestroyed()) overlay.webContents.send(ch, data);
}
function setOverlayVisible(v) {
  overlayEnabled = v;
  if (!overlay || overlay.isDestroyed()) return;
  if (v && overlayCfg.enabled) {
    overlay.showInactive();
    overlay.setAlwaysOnTop(true, 'screen-saver');
  } else {
    overlay.hide();
  }
  if (win) win.webContents.send('overlay-visible', v && overlayCfg.enabled);
}

ipcMain.on('overlay-update', (_e, data) => sendOverlay('overlay-update', data));
ipcMain.on('overlay-stats', (_e, data) => sendOverlay('overlay-stats', data));
ipcMain.on('overlay-levels', (_e, data) => { if (overlay && !overlay.isDestroyed() && overlay.isVisible()) sendOverlay('overlay-levels', data); });
ipcMain.on('overlay-toast', (_e, data) => { if (overlayCfg.toasts) sendOverlay('overlay-toast', data); });
ipcMain.on('overlay-config', (_e, cfg) => {
  overlayCfg = Object.assign(overlayCfg, cfg || {});
  sendOverlay('overlay-config', overlayCfg);
  setOverlayVisible(overlayEnabled);
});

// ---------- Bildschirmübertragung ----------
ipcMain.handle('get-sources', async () => {
  const sources = await desktopCapturer.getSources({
    types: ['screen', 'window'],
    thumbnailSize: { width: 400, height: 225 },
    fetchWindowIcons: true
  });
  return sources
    .filter((s) => s.name !== 'Zynk Overlay')
    .map((s) => ({
      id: s.id,
      name: s.name,
      isScreen: s.id.startsWith('screen:'),
      thumb: s.thumbnail && !s.thumbnail.isEmpty() ? s.thumbnail.toDataURL() : null,
      icon: s.appIcon && !s.appIcon.isEmpty() ? s.appIcon.toDataURL() : null
    }));
});
ipcMain.handle('pick-source', (_e, id, audio) => {
  pickedSource = { id, audio: !!audio };
  return true;
});

// ---------- Benachrichtigungen ----------
ipcMain.on('notify', (_e, n) => {
  if (!Notification.isSupported()) return;
  let icon;
  try { if (n.icon) icon = nativeImage.createFromDataURL(n.icon); } catch (_) {}
  const note = new Notification({ title: n.title, body: n.body, silent: true, icon: icon || ICON });
  note.on('click', () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
    win.webContents.send('open-chat', n.target);
  });
  note.show();
});
ipcMain.on('flash', () => { if (win && !win.isFocused()) win.flashFrame(true); });
// ---------- Dateien verschicken (Empfang wird direkt auf die Platte geschrieben) ----------
const fileWrites = new Map();
const readFds = new Map(); // Pfad -> { fd, t }
function safeName(n) {
  n = String(n || 'Datei').replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').replace(/^\.+/, '').trim().slice(0, 150);
  return n || 'Datei';
}
function zynkDownloads() {
  const dir = path.join(app.getPath('downloads'), 'Zynk');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}
ipcMain.handle('file-stat', (_e, p) => {
  try { const st = fs.statSync(String(p)); return st.isFile() ? { size: st.size, mtime: st.mtimeMs } : null; } catch (_) { return null; }
});
ipcMain.handle('file-exists', (_e, p) => { try { return fs.statSync(String(p)).isFile(); } catch (_) { return false; } });
ipcMain.handle('file-read', (_e, p, offset, len) => {
  p = String(p);
  let r = readFds.get(p);
  if (!r) { r = { fd: fs.openSync(p, 'r') }; readFds.set(p, r); }
  r.t = Date.now();
  len = Math.max(0, Math.min(Number(len) || 0, 4 * 1024 * 1024));
  const b = Buffer.allocUnsafe(len);
  const n = fs.readSync(r.fd, b, 0, len, Number(offset) || 0);
  return new Uint8Array(b.buffer, b.byteOffset, n);
});
setInterval(() => { const now = Date.now(); for (const [p, r] of readFds) if (now - r.t > 60000) { try { fs.closeSync(r.fd); } catch (_) {} readFds.delete(p); } }, 30000);
ipcMain.handle('file-begin', (_e, fid, name, size) => {
  const dir = zynkDownloads();
  const base = safeName(name);
  const ext = path.extname(base), stem = base.slice(0, base.length - ext.length);
  let final = path.join(dir, base), i = 1;
  while (fs.existsSync(final) || fs.existsSync(final + '.zynkpart')) final = path.join(dir, `${stem} (${i++})${ext}`);
  const part = final + '.zynkpart';
  const fd = fs.openSync(part, 'w');
  fileWrites.set(String(fid), { fd, part, final, bytes: 0 });
  return final;
});
ipcMain.on('file-chunk', (_e, fid, data) => {
  const w = fileWrites.get(String(fid));
  if (!w || !data) return;
  const b = Buffer.from(data.buffer ? new Uint8Array(data.buffer, data.byteOffset || 0, data.byteLength) : data);
  fs.writeSync(w.fd, b);
  w.bytes += b.length;
});
ipcMain.handle('file-end', (_e, fid, ok) => {
  const w = fileWrites.get(String(fid));
  if (!w) return null;
  fileWrites.delete(String(fid));
  try { fs.closeSync(w.fd); } catch (_) {}
  if (!ok) { try { fs.unlinkSync(w.part); } catch (_) {} return null; }
  fs.renameSync(w.part, w.final);
  // Für Windows als „aus dem Internet“ markieren, damit SmartScreen/Virenschutz die Datei prüfen
  if (process.platform === 'win32') { try { fs.writeFileSync(w.final + ':Zone.Identifier', '[ZoneTransfer]\r\nZoneId=3\r\nHostUrl=about:internet\r\n'); } catch (_) {} }
  return { path: w.final, bytes: w.bytes };
});
ipcMain.on('file-open', (_e, p) => { p = String(p); if (fs.existsSync(p)) shell.openPath(p); });
ipcMain.on('file-show', (_e, p) => { p = String(p); if (fs.existsSync(p)) shell.showItemInFolder(p); else shell.openPath(zynkDownloads()); });

ipcMain.on('open-external', (_e, url) => {
  url = String(url || '');
  if (/^https?:\/\//i.test(url) || /^spotify:(search|track):[^\s"'<>]{1,200}$/i.test(url)) shell.openExternal(url);
});
ipcMain.handle('app-version', () => app.getVersion());

// ---------- „Spielt gerade“: laufende Spiele erkennen ----------
const GAMES = {
  'fortniteclient-win64-shipping.exe': 'Fortnite', 'valorant-win64-shipping.exe': 'VALORANT', 'cs2.exe': 'Counter-Strike 2',
  'csgo.exe': 'CS:GO', 'robloxplayerbeta.exe': 'Roblox', 'gta5.exe': 'GTA V', 'gta5_enhanced.exe': 'GTA V', 'playgtav.exe': 'GTA V',
  'fivem.exe': 'FiveM', 'fivem_gtaprocess.exe': 'FiveM', 'fivem_b3095_gtaprocess.exe': 'FiveM', 'r5apex.exe': 'Apex Legends',
  'r5apex_dx12.exe': 'Apex Legends', 'league of legends.exe': 'League of Legends', 'minecraft.windows.exe': 'Minecraft',
  'rocketleague.exe': 'Rocket League', 'cod.exe': 'Call of Duty', 'modernwarfare.exe': 'Call of Duty', 'blackops6.exe': 'Call of Duty: Black Ops 6',
  'overwatch.exe': 'Overwatch 2', 'rainbowsix.exe': 'Rainbow Six Siege', 'rainbowsix_be.exe': 'Rainbow Six Siege', 'rainbowsix_vulkan.exe': 'Rainbow Six Siege',
  'eldenring.exe': 'Elden Ring', 'fc25.exe': 'EA SPORTS FC 25', 'fc26.exe': 'EA SPORTS FC 26', 'dota2.exe': 'Dota 2', 'tslgame.exe': 'PUBG',
  'destiny2.exe': 'Destiny 2', 'cyberpunk2077.exe': 'Cyberpunk 2077', 'rdr2.exe': 'Red Dead Redemption 2', 'eurotrucks2.exe': 'Euro Truck Simulator 2',
  'discovery.exe': 'THE FINALS', 'deadlock.exe': 'Deadlock', 'marvel-win64-shipping.exe': 'Marvel Rivals', 'forzahorizon5.exe': 'Forza Horizon 5',
  'helldivers2.exe': 'Helldivers 2', 'palworld-win64-shipping.exe': 'Palworld', 'lethal company.exe': 'Lethal Company', 'among us.exe': 'Among Us',
  'osu!.exe': 'osu!', 'aimlab_tb.exe': 'Aim Lab', 'fallguys_client_game.exe': 'Fall Guys', 'brawlhalla.exe': 'Brawlhalla',
  'bf2042.exe': 'Battlefield 2042', 'bf6.exe': 'Battlefield 6', 'rustclient.exe': 'Rust', 'valheim.exe': 'Valheim', 'terraria.exe': 'Terraria',
  'stardew valley.exe': 'Stardew Valley', 'geometrydash.exe': 'Geometry Dash', 'fragpunk.exe': 'FragPunk', 'deltaforce-win64-shipping.exe': 'Delta Force',
  'escapefromtarkov.exe': 'Escape from Tarkov', 'arc raiders.exe': 'ARC Raiders', 'pioneergame.exe': 'ARC Raiders', 'hogwartslegacy.exe': 'Hogwarts Legacy',
  'sonsoftheforest.exe': 'Sons of the Forest', 'phasmophobia.exe': 'Phasmophobia', 'r6-siege.exe': 'Rainbow Six Siege', 'nba2k25.exe': 'NBA 2K25',
  'nba2k26.exe': 'NBA 2K26', 'f1_25.exe': 'F1 25', 'dbd.exe': 'Dead by Daylight', 'deadbydaylight-win64-shipping.exe': 'Dead by Daylight',
  'warframe.x64.exe': 'Warframe', 'pathofexile.exe': 'Path of Exile', 'pathofexile2.exe': 'Path of Exile 2', 'smite2.exe': 'SMITE 2',
  'beamng.drive.exe': 'BeamNG.drive', 'assettocorsa.exe': 'Assetto Corsa', 'acs.exe': 'Assetto Corsa', 'theforest.exe': 'The Forest'
};
let customGames = {};
let currentGame = null;
ipcMain.on('custom-games', (_e, list) => {
  customGames = {};
  if (Array.isArray(list)) for (const g of list) if (g && g.exe && g.name) customGames[String(g.exe).toLowerCase()] = String(g.name).slice(0, 60);
  scanGames();
});
function scanGames() {
  if (process.platform !== 'win32') return;
  execFile('tasklist', ['/fo', 'csv', '/nh'], { windowsHide: true, maxBuffer: 8 * 1024 * 1024 }, (err, out) => {
    if (err || !out) return;
    let found = null;
    for (const line of out.split(/\r?\n/)) {
      const m = /^"([^"]+)"/.exec(line);
      if (!m) continue;
      const exe = m[1].toLowerCase();
      const name = customGames[exe] || GAMES[exe];
      if (name) { found = name; break; }
    }
    const prev = currentGame && currentGame.name;
    if (found !== prev) {
      currentGame = found ? { name: found, since: Date.now() } : null;
      if (win && !win.isDestroyed()) win.webContents.send('activity', currentGame);
    }
  });
}
ipcMain.handle('get-activity', () => currentGame);

// ---------- Spotify: liest aus dem Fenstertitel der Spotify-App, was gerade läuft ----------
let spotifyOn = false, nowPlaying = null, spotifyRunning = false;
const SPOTIFY_IDLE = /^(spotify( premium| free)?|n\/a|angleHiddenWindow|gdi\+ window.*|default ime|msctfime ui|chrome legacy window)$/i;
function scanSpotify() {
  if (!spotifyOn || process.platform !== 'win32') return;
  execFile('tasklist', ['/v', '/fo', 'csv', '/nh', '/fi', 'imagename eq Spotify.exe'], { windowsHide: true, maxBuffer: 2 * 1024 * 1024 }, (err, out) => {
    if (err || !out) return;
    let track = null, running = false;
    for (const line of out.split(/\r?\n/)) {
      const cols = line.match(/"([^"]*)"/g);
      if (!cols || cols.length < 9) continue;
      running = true;
      const title = cols[cols.length - 1].slice(1, -1).trim();
      if (!title || SPOTIFY_IDLE.test(title)) continue;
      const i = title.indexOf(' - ');
      if (i > 0) { track = { artist: title.slice(0, i).trim().slice(0, 80), title: title.slice(i + 3).trim().slice(0, 120) }; break; }
    }
    spotifyRunning = running;
    const key = track ? track.artist + '|' + track.title : '';
    const prev = nowPlaying ? nowPlaying.artist + '|' + nowPlaying.title : '';
    if (key !== prev) {
      nowPlaying = track ? Object.assign(track, { since: Date.now() }) : null;
      if (win && !win.isDestroyed()) win.webContents.send('spotify', { running, track: nowPlaying });
    }
  });
}
setInterval(scanSpotify, 5000);
ipcMain.handle('spotify-enable', (_e, on) => { spotifyOn = !!on; if (!spotifyOn) nowPlaying = null; else scanSpotify(); return { running: spotifyRunning, track: nowPlaying }; });
ipcMain.handle('spotify-state', () => ({ running: spotifyRunning, track: nowPlaying }));

// ---------- Auto-Update (über GitHub Releases) ----------
const isPortable = !!process.env.PORTABLE_EXECUTABLE_DIR;
function sendUpdate(s) { if (win && !win.isDestroyed()) win.webContents.send('update-status', s); }
let manualCheck = false;
function setupUpdater() {
  if (!autoUpdater || !app.isPackaged || isPortable) return;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('update-available', (i) => sendUpdate({ state: 'downloading', version: i.version, percent: 0 }));
  autoUpdater.on('update-not-available', () => { if (manualCheck) sendUpdate({ state: 'latest' }); manualCheck = false; });
  autoUpdater.on('download-progress', (p) => sendUpdate({ state: 'downloading', percent: Math.round(p.percent || 0) }));
  autoUpdater.on('update-downloaded', (i) => sendUpdate({ state: 'ready', version: i.version }));
  autoUpdater.on('error', (e) => { if (manualCheck) sendUpdate({ state: 'error', message: String((e && e.message) || e).slice(0, 160) }); manualCheck = false; });
  const check = () => autoUpdater.checkForUpdates().catch(() => {});
  setTimeout(check, 6000);
  setInterval(check, 20 * 60 * 1000);
}
ipcMain.on('update-check', () => {
  if (!autoUpdater || !app.isPackaged) return sendUpdate({ state: 'dev' });
  if (isPortable) return sendUpdate({ state: 'portable' });
  manualCheck = true;
  sendUpdate({ state: 'checking' });
  autoUpdater.checkForUpdates().catch((e) => { sendUpdate({ state: 'error', message: String((e && e.message) || e).slice(0, 160) }); manualCheck = false; });
});
ipcMain.on('update-install', () => {
  if (!autoUpdater) return;
  setImmediate(() => { try { autoUpdater.quitAndInstall(true, true); } catch (_) {} });
});
ipcMain.handle('running-apps', () => new Promise((resolve) => {
  if (process.platform !== 'win32') return resolve([]);
  execFile('tasklist', ['/fo', 'csv', '/nh'], { windowsHide: true, maxBuffer: 8 * 1024 * 1024 }, (err, out) => {
    if (err || !out) return resolve([]);
    const set = new Set();
    for (const line of out.split(/\r?\n/)) { const m = /^"([^"]+\.exe)"/i.exec(line); if (m) set.add(m[1]); }
    resolve(Array.from(set).sort((a, b) => a.localeCompare(b)));
  });
}));

// ---------- Start ----------
app.on('second-instance', () => {
  if (win) {
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  }
});

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  const ses = session.defaultSession;
  const allowed = ['media', 'notifications', 'display-capture', 'clipboard-sanitized-write', 'fullscreen', 'speaker-selection'];
  ses.setPermissionRequestHandler((_wc, perm, cb) => cb(allowed.includes(perm)));
  ses.setPermissionCheckHandler((_wc, perm) => allowed.includes(perm));

  // getDisplayMedia() im Fenster -> hier wird die gewählte Quelle geliefert
  ses.setDisplayMediaRequestHandler(async (_req, cb) => {
    try {
      const sources = await desktopCapturer.getSources({ types: ['screen', 'window'] });
      const src = sources.find((s) => s.id === pickedSource.id) || sources.find((s) => s.id.startsWith('screen:'));
      if (!src) return cb({});
      const res = { video: src };
      if (pickedSource.audio && process.platform === 'win32') res.audio = 'loopback';
      cb(res);
    } catch (err) {
      console.error(err);
      cb({});
    }
  });

  createWindow();
  createOverlay();
  setTimeout(scanGames, 4000);
  setupUpdater();
  setInterval(scanGames, 15000);

  globalShortcut.register('CommandOrControl+Shift+O', () => setOverlayVisible(!overlayEnabled));
  globalShortcut.register('CommandOrControl+Shift+M', () => win && win.webContents.send('hotkey', 'mute'));
  globalShortcut.register('CommandOrControl+Shift+D', () => win && win.webContents.send('hotkey', 'deafen'));

  screen.on('display-metrics-changed', () => {
    if (!overlay || overlay.isDestroyed()) return;
    const d = screen.getPrimaryDisplay();
    overlay.setBounds(d.bounds);
  });
});

app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', () => app.quit());
