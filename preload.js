const { contextBridge, ipcRenderer } = require('electron');

// Expose safe Electron APIs to the web app
contextBridge.exposeInMainWorld('electronAPI', {

  // Save a file via native dialog
  saveFile: (filename, data, mimeType) =>
    ipcRenderer.invoke('save-file', { filename, data, mimeType }),

  // Open a file via native dialog
  openFile: (filters) =>
    ipcRenderer.invoke('open-file', { filters }),

  // Show a Windows notification
  notify: (title, body) =>
    ipcRenderer.invoke('notify', { title, body }),

  // Install downloaded update immediately
  installUpdate: () =>
    ipcRenderer.invoke('install-update'),

  // Listen for update status messages from main process
  onUpdateStatus: (callback) =>
    ipcRenderer.on('update-status', (event, data) => callback(data)),

  // App info
  platform: process.platform,
  isElectron: true,

});
