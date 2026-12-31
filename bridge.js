const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("desk", {
  phone: (action, address) => ipcRenderer.invoke("phone", action, address),
  load: (mode) => ipcRenderer.invoke("load", mode),
  sticker: () => ipcRenderer.invoke("sticker"),
  cover: (id, thumbnail = false) =>
    ipcRenderer.invoke("cover", Number(id), thumbnail),
  command: (key) => ipcRenderer.invoke("window", key),
  listen: (fn) => ipcRenderer.on("track", (_, track) => fn(track)),
});
