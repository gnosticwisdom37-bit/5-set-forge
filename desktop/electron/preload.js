// Minimal preload — exposes only the seed loader to the renderer.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("forge", {
  getSeed: () => ipcRenderer.invoke("forge:get-seed"),
});
