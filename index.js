const {
  app,
  BrowserWindow,
  ipcMain,
  dialog,
  nativeImage,
} = require("electron");
const fs = require("node:fs/promises"),
  path = require("node:path"),
  { pathToFileURL } = require("node:url");
app.whenReady().then(async () => {
  const { parseFile, selectCover } = await import("music-metadata");
  const sticker = await fs.readFile(path.join(__dirname, "art.svg"), "utf8");
  ipcMain.handle("sticker", () => sticker);
  const win = new BrowserWindow({
    width: 1150,
    height: 780,
    minWidth: 320,
    minHeight: 460,
    fullscreen: true,
    autoHideMenuBar: true,
    backgroundColor: "#141425",
    webPreferences: { preload: path.join(__dirname, "bridge.js") },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (e) => e.preventDefault());
  const db = path.join(app.getPath("userData"), "tracks.json");
  let paths = [];
  try {
    paths = JSON.parse(await fs.readFile(db, "utf8"));
  } catch {}
  ipcMain.handle("window", (_, cmd) => {
    if (cmd === "pin") win.setAlwaysOnTop(!win.isAlwaysOnTop());
    if (cmd === "full") win.setFullScreen(!win.isFullScreen());
    if (cmd === "escape") win.setFullScreen(false);
    if (cmd === "close") {
      win.close();
      return false;
    }
    return !win.isDestroyed() && win.isAlwaysOnTop();
  });
  const ext = ["mp3", "wav", "flac", "ogg", "opus", "m4a", "aac", "webm"];
  async function scan(dir, out) {
    for (const e of await fs
      .readdir(dir, { withFileTypes: true })
      .catch(() => [])) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) await scan(p, out);
      else if (
        e.isFile() &&
        ext.includes(path.extname(p).slice(1).toLowerCase())
      )
        out.push(p);
    }
  }
  ipcMain.handle("load", async (_, mode) => {
    if (mode === "clear") {
      paths = [];
      await fs.writeFile(db, "[]");
      return;
    }
    let files = paths;
    if (mode) {
      const folder = mode === "folder";
      const r = await dialog.showOpenDialog(win, {
        properties: [folder ? "openDirectory" : "openFile", "multiSelections"],
        filters: [{ name: "Музыка", extensions: ext }],
      });
      if (r.canceled) return;
      files = [];
      if (folder) {
        for (const dir of r.filePaths) await scan(dir, files);
      } else files = r.filePaths;
      files = [...new Set(files)].filter((p) => !paths.includes(p));
      paths = paths.concat(files);
      await fs.writeFile(db, JSON.stringify(paths));
    }
    for (const p of files) {
      if (win.isDestroyed()) break;
      try {
        await fs.access(p);
      } catch {
        continue;
      }
      const { common = {}, format = {} } = await parseFile(p, {
        skipCovers: true,
      }).catch(() => ({}));
      win.webContents.send("track", {
        id: paths.indexOf(p),
        src: pathToFileURL(p).href,
        title: common.title || path.parse(p).name,
        artist: common.artist || "Неизвестный исполнитель",
        duration: format.duration,
      });
    }
  });
  ipcMain.handle("cover", async (_, id, thumbnail) => {
    const p = paths[id];
    if (typeof p !== "string") return;
    const { common } = await parseFile(p).catch(() => ({}));
    const c = selectCover(common?.picture || []);
    if (c && thumbnail) {
      const image = nativeImage.createFromBuffer(Buffer.from(c.data));
      if (image.isEmpty()) return;
      const { width, height } = image.getSize();
      const size = Math.min(480, Math.max(width, height));
      return image
        .resize(width > height ? { width: size } : { height: size })
        .toDataURL();
    }
    if (c)
      return (
        "data:" + c.format + ";base64," + Buffer.from(c.data).toString("base64")
      );
  });
  win.loadFile("index.html");
});
