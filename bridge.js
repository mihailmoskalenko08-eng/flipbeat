const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("desk", {
  load: (mode) => ipcRenderer.invoke("load", mode),
  sticker: () => ipcRenderer.invoke("sticker"),
  cover: (id, thumbnail = false) => ipcRenderer.invoke("cover", id, thumbnail),
  command: (key) => ipcRenderer.invoke("window", key),
  listen: (fn) => ipcRenderer.on("track", (_, track) => fn(track)),
});
