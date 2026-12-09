// Zynk – Hauptprozess (Fenster, Overlay, Bildschirmaufnahme, Speicher)
// powered by Siad & Anton
const {
  app, BrowserWindow, ipcMain, desktopCapturer, session, globalShortcut,
  screen, Notification, shell, Menu, nativeImage
} = require('electron');
const path = require('path');
const fs = require('fs');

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
      backgroundThrottling: false,
      spellcheck: false
    }
  });
  win.loadFile(path.join(__dirname, 'src', 'index.html'));
  win.once('ready-to-show', () => win.show());

  // Links im Chat im normalen Browser öffnen
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file://')) {
      e.preventDefault();
      if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    }
  });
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
ipcMain.on('open-external', (_e, url) => { if (/^https?:\/\//i.test(url)) shell.openExternal(url); });
ipcMain.handle('app-version', () => app.getVersion());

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
