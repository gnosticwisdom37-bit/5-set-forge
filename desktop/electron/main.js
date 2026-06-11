// Electron main process — minimal shell that loads the React build.
const { app, BrowserWindow, Menu, shell, ipcMain } = require("electron");
const path = require("path");
const fs = require("fs");

const isDev = process.env.ELECTRON_IS_DEV === "1";
const DEV_URL = "http://localhost:3001";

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
    win.loadFile(path.join(__dirname, "..", "build", "index.html"));
  }

  // Open external links in the default browser, not inside Electron.
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });
}

// Provide bundled seed JSON to the renderer (used the first time the app runs).
ipcMain.handle("forge:get-seed", async () => {
  // In production the seed lives in resources/seed/data.json; in dev it's in /seed/data.json.
  const candidates = [
    path.join(process.resourcesPath || "", "seed", "data.json"),
    path.join(__dirname, "..", "seed", "data.json"),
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
