const { app, BrowserWindow, Menu, shell, dialog, ipcMain, Notification } = require('electron');
const path = require('path');
const fs = require('fs');
const { autoUpdater } = require('electron-updater');

// ── Auto-updater config ───────────────────────────────────────────────────────
autoUpdater.autoDownload = true;          // download silently in background
autoUpdater.autoInstallOnAppQuit = true;  // install when user closes the app

// Disable auto-updater if GitHub publish config is not set up yet
const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf8'));
const publishOwner = pkg?.build?.publish?.owner;
const updaterEnabled = publishOwner && publishOwner !== 'YOUR_GITHUB_USERNAME';

autoUpdater.on('update-available', (info) => {
  if (mainWindow) {
    mainWindow.webContents.send('update-status', {
      status: 'downloading',
      version: info.version
    });
  }
});

autoUpdater.on('update-downloaded', (info) => {
  if (mainWindow) {
    mainWindow.webContents.send('update-status', {
      status: 'ready',
      version: info.version
    });
  }
  dialog.showMessageBox(mainWindow, {
    type: 'info',
    title: 'Update Ready',
    message: `SGG Schedule v${info.version} is ready to install.`,
    detail: 'The update will be installed when you close the app, or you can restart now.',
    buttons: ['Restart Now', 'Later'],
    defaultId: 0
  }).then(({ response }) => {
    if (response === 0) autoUpdater.quitAndInstall();
  });
});

autoUpdater.on('error', (err) => {
  console.log('Auto-updater error:', err.message);
  // Silent fail — don't bother the user if update check fails
});

// Keep a global reference to prevent garbage collection
let mainWindow;
let splashWindow;

// ── App settings ─────────────────────────────────────────────────────────────
const APP_TITLE = 'SGG Production Schedule';
const MIN_WIDTH  = 1200;
const MIN_HEIGHT = 700;

// ── Single instance lock ──────────────────────────────────────────────────────
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

// ── Create splash screen ──────────────────────────────────────────────────────
function createSplash() {
  splashWindow = new BrowserWindow({
    width: 480,
    height: 300,
    frame: false,
    alwaysOnTop: true,
    transparent: true,
    skipTaskbar: true,
    resizable: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      // No sandbox so loadFile works for the inline splash
    }
  });

  // Write a temp splash HTML file to avoid data: URI CSP block in Electron 20+
  const splashHtml = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  * { margin:0; padding:0; box-sizing:border-box; }
  html, body {
    width:480px; height:300px; overflow:hidden;
    font-family: -apple-system, 'Segoe UI', sans-serif;
    background: transparent;
  }
  .card {
    width:100%; height:100%;
    background: #16304a;
    border-radius: 14px;
    display: flex; flex-direction: column;
    align-items: center; justify-content: center;
    box-shadow: 0 20px 60px rgba(0,0,0,0.5);
  }
  .logo { font-size: 56px; margin-bottom: 16px; }
  .name { font-size: 22px; font-weight: 800; color: #fff; letter-spacing: -0.5px; }
  .sub  { font-size: 13px; color: rgba(255,255,255,0.5); margin-top: 6px; text-transform: uppercase; letter-spacing: .1em; }
  .bar-wrap { margin-top: 28px; width: 240px; height: 4px; background: rgba(255,255,255,.12); border-radius: 100px; overflow:hidden; }
  .bar { height: 100%; width: 0%; background: #d96a2c; border-radius:100px; animation: load 1.4s ease-in-out forwards; }
  @keyframes load { 0%{width:0%} 60%{width:70%} 100%{width:100%} }
</style>
</head>
<body>
  <div class="card">
    <div class="logo">&#127981;</div>
    <div class="name">SGG Production Schedule</div>
    <div class="sub">Manufacturing &middot; Loading &middot; Fabbys</div>
    <div class="bar-wrap"><div class="bar"></div></div>
  </div>
</body>
</html>`;

  const tmpSplash = path.join(app.getPath('temp'), 'sgg-splash.html');
  fs.writeFileSync(tmpSplash, splashHtml, 'utf8');
  splashWindow.loadFile(tmpSplash);

  splashWindow.on('closed', () => {
    // Clean up temp file
    try { fs.unlinkSync(tmpSplash); } catch (_) {}
  });
}

// ── Create main window ────────────────────────────────────────────────────────
function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: MIN_WIDTH,
    minHeight: MIN_HEIGHT,
    show: false,  // shown after splash
    title: APP_TITLE,
    backgroundColor: '#16304a',
    icon: path.join(__dirname, 'assets', 'icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      // Allow localStorage and other storage APIs
      partition: 'persist:sgg-main'
    },
    titleBarStyle: 'default',
    autoHideMenuBar: false,
  });

  // Load the app
  mainWindow.loadFile(path.join(__dirname, 'src', 'index.html'));

  // Show window after loading, hide splash
  mainWindow.once('ready-to-show', () => {
    setTimeout(() => {
      if (splashWindow && !splashWindow.isDestroyed()) splashWindow.close();
      mainWindow.show();
      mainWindow.focus();
      // Check for updates 5 seconds after launch (silent, background)
      // Only if GitHub publish is properly configured
      if (app.isPackaged && updaterEnabled) {
        setTimeout(() => autoUpdater.checkForUpdates(), 5000);
      }
    }, 1400);
  });

  // Handle external links (Monday.com etc) in system browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    const appUrl = `file://${path.join(__dirname, 'src', 'index.html')}`;
    if (url !== appUrl && (url.startsWith('http://') || url.startsWith('https://'))) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });

  mainWindow.on('closed', () => { mainWindow = null; });

  // DevTools shortcut (F12)
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.key === 'F12') {
      mainWindow.webContents.toggleDevTools();
    }
    // Ctrl+R to reload
    if (input.control && input.key === 'r') {
      mainWindow.reload();
    }
  });
}

// ── Application menu ──────────────────────────────────────────────────────────
function buildMenu() {
  const template = [
    {
      label: '&File',
      submenu: [
        {
          label: '&Reload',
          accelerator: 'Ctrl+R',
          click: () => { if (mainWindow) mainWindow.reload(); }
        },
        {
          label: 'Toggle &Developer Tools',
          accelerator: 'F12',
          click: () => { if (mainWindow) mainWindow.webContents.toggleDevTools(); }
        },
        { type: 'separator' },
        {
          label: 'E&xit',
          accelerator: 'Alt+F4',
          click: () => app.quit()
        }
      ]
    },
    {
      label: '&View',
      submenu: [
        {
          label: 'Zoom &In',
          accelerator: 'Ctrl+=',
          click: () => {
            if (mainWindow) {
              const z = mainWindow.webContents.getZoomFactor();
              mainWindow.webContents.setZoomFactor(Math.min(z + 0.1, 3.0));
            }
          }
        },
        {
          label: 'Zoom &Out',
          accelerator: 'Ctrl+-',
          click: () => {
            if (mainWindow) {
              const z = mainWindow.webContents.getZoomFactor();
              mainWindow.webContents.setZoomFactor(Math.max(z - 0.1, 0.3));
            }
          }
        },
        {
          label: 'Reset &Zoom',
          accelerator: 'Ctrl+0',
          click: () => { if (mainWindow) mainWindow.webContents.setZoomFactor(1.0); }
        },
        { type: 'separator' },
        {
          label: '&Full Screen',
          accelerator: 'F11',
          click: () => {
            if (mainWindow) mainWindow.setFullScreen(!mainWindow.isFullScreen());
          }
        }
      ]
    },
    {
      label: '&Window',
      submenu: [
        {
          label: '&Maximise',
          click: () => { if (mainWindow) mainWindow.maximize(); }
        },
        {
          label: 'M&inimise',
          accelerator: 'Ctrl+M',
          click: () => { if (mainWindow) mainWindow.minimize(); }
        }
      ]
    },
    {
      label: '&Help',
      submenu: [
        {
          label: '&About SGG Schedule',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'About SGG Production Schedule',
              message: 'SGG Production Schedule',
              detail: `Version ${pkg.version}\n\nSGG Manufacturing\nProduction Schedule · Loading Lists · Fabbys Job Tracker\n\nBuilt with Electron ${process.versions.electron}\nChromium ${process.versions.chrome}`,
              buttons: ['OK'],
              icon: path.join(__dirname, 'assets', 'icon.ico')
            });
          }
        },
        {
          label: 'Open &Monday.com',
          click: () => shell.openExternal('https://sgg-manufacturing.monday.com')
        }
      ]
    }
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

// ── IPC Handlers ──────────────────────────────────────────────────────────────

// Install update now (called from renderer)
ipcMain.handle('install-update', () => {
  autoUpdater.quitAndInstall();
});

// Save file dialog (for CSV exports, downloads)
ipcMain.handle('save-file', async (event, { filename, data, mimeType }) => {
  const { filePath, canceled } = await dialog.showSaveDialog(mainWindow, {
    title: 'Save File',
    defaultPath: path.join(app.getPath('downloads'), filename),
    filters: mimeType && mimeType.includes('csv')
      ? [{ name: 'CSV Files', extensions: ['csv'] }]
      : [{ name: 'All Files', extensions: ['*'] }]
  });
  if (canceled || !filePath) return { success: false };
  try {
    fs.writeFileSync(filePath, data, 'utf8');
    shell.showItemInFolder(filePath);
    return { success: true, filePath };
  } catch (e) {
    return { success: false, error: e.message };
  }
});

// Open file dialog (for importing Excel/CSV)
ipcMain.handle('open-file', async (event, { filters }) => {
  const { filePaths, canceled } = await dialog.showOpenDialog(mainWindow, {
    title: 'Open File',
    properties: ['openFile'],
    filters: filters || [{ name: 'All Files', extensions: ['*'] }]
  });
  if (canceled || !filePaths.length) return null;
  try {
    const data = fs.readFileSync(filePaths[0]);
    return { path: filePaths[0], data: data.toString('base64') };
  } catch(e) {
    return null;
  }
});

// Show native notification
// NOTE: Notification is imported at the top of the file (not via dynamic require)
ipcMain.handle('notify', (event, { title, body }) => {
  if (Notification.isSupported()) {
    new Notification({ title, body, icon: path.join(__dirname, 'assets', 'icon.ico') }).show();
  }
});

// ── App lifecycle ─────────────────────────────────────────────────────────────
app.whenReady().then(() => {
  createSplash();
  createMainWindow();
  buildMenu();
});

app.on('window-all-closed', () => {
  app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
});

// Security: prevent new window creation except via shell
app.on('web-contents-created', (event, contents) => {
  contents.on('will-attach-webview', (event) => event.preventDefault());
});
