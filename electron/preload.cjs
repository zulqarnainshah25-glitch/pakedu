const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  saveFile: (payload) => ipcRenderer.invoke('save-file', payload),
  printDocument: (options) => ipcRenderer.invoke('print-document', options),
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),
  promptAppUpdate: (payload) => ipcRenderer.invoke('prompt-app-update', payload),
  openExternalUrl: (url) => ipcRenderer.invoke('open-external-url', url),
});
