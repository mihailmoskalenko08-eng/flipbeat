const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("desk", {
  exportFiles: () => ipcRenderer.invoke("export"),
  onExport: (fn) =>
    ipcRenderer.on("export-progress", (_, n, total) => fn(n, total)),
  phone: (action, address) => ipcRenderer.invoke("phone", action, address),
  load: (mode) => ipcRenderer.invoke("load", mode),
  sticker: () => ipcRenderer.invoke("sticker"),
  cover: (id, thumbnail = false) =>
    ipcRenderer.invoke("cover", Number(id), thumbnail),
  command: (key) => ipcRenderer.invoke("window", key),
  listen: (fn) => ipcRenderer.on("track", (_, track) => fn(track)),
});
