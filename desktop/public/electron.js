// Electron main process — minimal shell that loads the React build.
// Adds auto-update support via electron-updater (GitHub Releases).
const { app, BrowserWindow, Menu, shell, ipcMain } = require("electron");
const path = require("path");
const fs = require("fs");
const { autoUpdater } = require("electron-updater");

const isDev = process.env.ELECTRON_IS_DEV === "1";
const DEV_URL = "http://localhost:3001";

let mainWindow = null;

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 360,
    minHeight: 600,
    backgroundColor: "#16101c",
    autoHideMenuBar: true,
    title: "5-Set Forge",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  if (isDev) {
    win.loadURL(DEV_URL);
    win.webContents.openDevTools({ mode: "detach" });
  } else {
    // In production electron.js lives at build/electron.js (copied from public/)
    // and index.html lives at build/index.html — both inside the asar at app/build/.
    win.loadFile(path.join(__dirname, "index.html"));
  }

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });

  mainWindow = win;
  setupAutoUpdate(win);
}

// ---------- Auto-update -----------------------------------------------------
function send(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload);
  }
}

function setupAutoUpdate(win) {
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowDowngrade = false;

  autoUpdater.on("checking-for-update", () => send("forge:update", { state: "checking" }));
  autoUpdater.on("update-available", (info) =>
    send("forge:update", { state: "available", version: info?.version })
  );
  autoUpdater.on("update-not-available", () => send("forge:update", { state: "none" }));
  autoUpdater.on("error", (err) =>
    send("forge:update", { state: "error", message: err ? String(err.message || err) : "Unknown error" })
  );
  autoUpdater.on("download-progress", (p) =>
    send("forge:update", { state: "downloading", percent: Math.round(p.percent || 0) })
  );
  autoUpdater.on("update-downloaded", (info) =>
    send("forge:update", { state: "ready", version: info?.version })
  );

  // Skip the automatic check in dev — autoUpdater requires a packaged build.
  if (!isDev) {
    win.webContents.once("did-finish-load", () => {
      setTimeout(() => {
        autoUpdater.checkForUpdates().catch(() => {
          send("forge:update", { state: "error", message: "Update check failed (offline?)" });
        });
      }, 5000);
    });
  }
}

ipcMain.handle("forge:check-updates", async () => {
  if (isDev) return { state: "dev", message: "Auto-update is disabled in dev mode." };
  try {
    const r = await autoUpdater.checkForUpdates();
    return { state: "ok", version: r?.updateInfo?.version };
  } catch (e) {
    return { state: "error", message: String(e?.message || e) };
  }
});

ipcMain.handle("forge:install-update", () => {
  autoUpdater.quitAndInstall();
});

// Bundled seed JSON for the renderer's first run.
ipcMain.handle("forge:get-seed", async () => {
  const candidates = [
    // Production: bundled by electron-builder under resources/seed/
    path.join(process.resourcesPath || "", "seed", "data.json"),
    // Dev mode (electron public/electron.js): __dirname = <repo>/public, seed/ lives one level up.
    path.join(__dirname, "..", "seed", "data.json"),
    // Fallback for any other launch shape.
    path.join(process.cwd(), "seed", "data.json"),
  ];
  for (const p of candidates) {
    try {
      const txt = fs.readFileSync(p, "utf8");
      return JSON.parse(txt);
    } catch (_e) {
      // try next candidate
    }
  }
  return null;
});

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
