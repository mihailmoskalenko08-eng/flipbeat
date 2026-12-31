const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("desk", {
  load: (mode) => ipcRenderer.invoke("load", mode),
  cover: (id) => ipcRenderer.invoke("cover", id),
  command: (key) => ipcRenderer.invoke("window", key),
  listen: (fn) => ipcRenderer.on("track", (_, track) => fn(track)),
});
