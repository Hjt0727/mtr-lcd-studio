const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {
  selectExportFolder: () => ipcRenderer.invoke('select-export-folder'),
  selectLogoImage: () => ipcRenderer.invoke('select-logo-image'),
  saveImageToPath: (data) => ipcRenderer.invoke('save-image-to-path', data),
  saveTextToPath: (data) => ipcRenderer.invoke('save-text-to-path', data),
  clearExportFolder: (data) => ipcRenderer.invoke('clear-export-folder', data),
  organizeExportFolder: (data) => ipcRenderer.invoke('organize-export-folder', data),
  saveProject: (data) => ipcRenderer.invoke('save-project', data),
  openProject: () => ipcRenderer.invoke('open-project')
})