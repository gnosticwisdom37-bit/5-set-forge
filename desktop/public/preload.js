// Minimal preload — exposes the seed loader and auto-update API to the renderer.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("forge", {
  getSeed: () => ipcRenderer.invoke("forge:get-seed"),

  // Auto-update
  checkForUpdates: () => ipcRenderer.invoke("forge:check-updates"),
  installUpdate: () => ipcRenderer.invoke("forge:install-update"),
  onUpdate: (callback) => {
    const listener = (_e, payload) => callback(payload);
    ipcRenderer.on("forge:update", listener);
    return () => ipcRenderer.removeListener("forge:update", listener);
  },
});
