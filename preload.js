const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("electronAPI", {
  saveToken: (token) => ipcRenderer.invoke("auth:saveToken", token),
  getToken: () => ipcRenderer.invoke("auth:getToken"),
  clearToken: () => ipcRenderer.invoke("auth:clearToken"),
  navigate: (pageFile) => ipcRenderer.invoke("app:navigate", pageFile),
  getVersion: () => ipcRenderer.invoke("app:getVersion"),
  showNotification: (title, body) => ipcRenderer.invoke("app:notify", { title, body }),
  updateTrackingState: (state) => ipcRenderer.invoke("tracker:updateState", state),
  onTrackerWarning: (callback) => ipcRenderer.on("tracker:warning", (_event, data) => callback(data)),
  onTrackerWarningClear: (callback) => ipcRenderer.on("tracker:warningClear", () => callback()),
  onTrackerTriggerBioBreak: (callback) => ipcRenderer.on("tracker:triggerBioBreak", (_event, data) => callback(data)),
  installUpdate: () => ipcRenderer.invoke("app:installUpdate"),
  onUpdateStatus: (callback) => ipcRenderer.on("update:status", (_event, data) => callback(data))
});
