const { app, BrowserWindow, ipcMain, safeStorage, Notification, screen, powerMonitor } = require("electron");
const { autoUpdater } = require("electron-updater");
const path = require("path");
const fs = require("fs");
const { loadTrackerConfig } = require("./shared/trackerConfig");
const { MouseIdleTracker } = require("./tracker/mouseTracker");

const trackerConfig = loadTrackerConfig(process.env, console);
let trackingState = {
  isLoggedIn: false,
  hasCheckedIn: false,
  hasCheckedOut: false,
  onBioBreak: false,
  onBreakOne: false,
  onBreakTwo: false,
  inMeeting: false
};
let mouseTracker = null;

function initMouseTracker() {
  if (mouseTracker) return;
  mouseTracker = new MouseIdleTracker({
    config: trackerConfig,
    getCursorPos: () => screen.getCursorScreenPoint(),
    getState: () => trackingState,
    applyAutoBioBreak: async (payload) => {
      mainWindow?.webContents.send("tracker:triggerBioBreak", payload);
      return { status: "created" };
    },
    onWarning: ({ remainingSec }) => {
      mainWindow?.webContents.send("tracker:warning", { remainingSec });
    },
    onWarningClear: () => {
      mainWindow?.webContents.send("tracker:warningClear");
    },
    onApplied: () => {
      if (Notification.isSupported()) {
        new Notification({
          title: "Voctrum — Bio Break Started",
          body: "Bio break started automatically: no mouse activity.",
          icon: path.join(__dirname, "assets/app_logo.png"),
          silent: false,
          urgency: "critical"
        }).show();
      }
    },
    logger: console
  });
  mouseTracker.start();

  ["suspend", "resume", "lock-screen", "unlock-screen"].forEach((evt) => {
    powerMonitor.on(evt, () => mouseTracker?.resetIdleTimer(evt));
  });
}

const TOKEN_FILE = path.join(app.getPath("userData"), "auth-token.enc");
let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 640,
    icon: path.join(__dirname, "assets/app_logo.png"),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  mainWindow.loadFile(path.join(__dirname, "renderer/pages/login.html"));

  mainWindow.once("ready-to-show", () => {
    mainWindow.show();
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

// --- IPC Handlers ---

ipcMain.handle("auth:saveToken", (_event, token) => {
  if (!token || typeof token !== "string") return false;
  if (safeStorage.isEncryptionAvailable()) {
    const encrypted = safeStorage.encryptString(token);
    fs.writeFileSync(TOKEN_FILE, encrypted);
  } else {
    fs.writeFileSync(TOKEN_FILE, Buffer.from(token, "utf8"));
  }
  return true;
});

ipcMain.handle("auth:getToken", () => {
  if (!fs.existsSync(TOKEN_FILE)) return null;
  try {
    const data = fs.readFileSync(TOKEN_FILE);
    if (safeStorage.isEncryptionAvailable()) {
      return safeStorage.decryptString(data);
    }
    return data.toString("utf8");
  } catch {
    return null;
  }
});

ipcMain.handle("auth:clearToken", () => {
  if (fs.existsSync(TOKEN_FILE)) {
    fs.unlinkSync(TOKEN_FILE);
  }
  return true;
});

ipcMain.handle("app:navigate", (_event, pageFile) => {
  if (!mainWindow || typeof pageFile !== "string") return false;
  const safePage = path.basename(pageFile);
  const targetPath = path.join(__dirname, "renderer/pages", safePage);
  if (fs.existsSync(targetPath)) {
    mainWindow.loadFile(targetPath);
    return true;
  }
  return false;
});

ipcMain.handle("app:getVersion", () => app.getVersion());

ipcMain.handle("tracker:updateState", (_event, nextState) => {
  if (nextState && typeof nextState === "object") {
    trackingState = { ...trackingState, ...nextState };
    mouseTracker?.syncEligibility();
  }
  return mouseTracker?.syncEligibility?.() || { eligible: false, reason: "not-started" };
});

ipcMain.handle("app:notify", (_event, { title, body } = {}) => {
  if (!Notification.isSupported()) return false;
  const note = new Notification({
    title: title || "Voctrum — Modern HRM",
    body: body || "",
    icon: path.join(__dirname, "assets/app_logo.png"),
    silent: false,
    urgency: "critical"
  });
  note.show();
  return true;
});

let isInstallingUpdate = false;

ipcMain.handle("app:installUpdate", () => {
  if (isInstallingUpdate) return;
  isInstallingUpdate = true;
  setImmediate(() => {
    autoUpdater.quitAndInstall(false, true);
  });
});

// --- Auto Updater ---

function setupAutoUpdater() {
  if (!app.isPackaged) return;

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = false;

  autoUpdater.on("update-available", (info) => {
    mainWindow?.webContents.send("update:status", { status: "available", version: info.version });
  });

  autoUpdater.on("download-progress", (progress) => {
    mainWindow?.webContents.send("update:status", {
      status: "downloading",
      percent: Math.round(progress.percent || 0)
    });
  });

  autoUpdater.on("update-downloaded", (info) => {
    mainWindow?.webContents.send("update:status", { status: "downloaded", version: info.version });
  });

  autoUpdater.on("error", (err) => {
    mainWindow?.webContents.send("update:status", { status: "error", message: err?.message || "Update error" });
  });

  autoUpdater.checkForUpdates();
}

// --- App Lifecycle ---

app.setAppUserModelId("com.voctrum.desktop");

app.whenReady().then(() => {
  createWindow();
  initMouseTracker();
  setupAutoUpdater();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
