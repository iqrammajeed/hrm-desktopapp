const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("electronAPI", {
  saveToken: (token) => ipcRenderer.invoke("auth:saveToken", token),
  getToken: () => ipcRenderer.invoke("auth:getToken"),
  clearToken: () => ipcRenderer.invoke("auth:clearToken"),
  navigate: (pageFile) => ipcRenderer.invoke("app:navigate", pageFile),
  getVersion: () => ipcRenderer.invoke("app:getVersion"),
  installUpdate: () => ipcRenderer.invoke("app:installUpdate"),
  onUpdateStatus: (callback) => ipcRenderer.on("update:status", (_event, data) => callback(data))
});
