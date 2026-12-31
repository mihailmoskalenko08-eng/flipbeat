const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const fs = require("node:fs");
const { randomBytes } = require("node:crypto");
const { pipeline } = require("node:stream/promises");
const QR = require("qrcode-generator");

const mediaTypes = {
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".aac": "audio/aac",
  ".ogg": "audio/ogg",
  ".opus": "audio/ogg",
  ".wav": "audio/wav",
  ".flac": "audio/flac",
  ".webm": "audio/webm",
};
const privateIP = (ip) =>
  /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);
function addresses() {
  return Object.entries(os.networkInterfaces()).flatMap(([name, entries]) =>
    entries
      .filter((e) => !e.internal && e.family === "IPv4" && privateIP(e.address))
      .map((e) => ({ name, address: e.address })),
  );
}
const webFiles = new Set([
  "index.html",
  "app.js",
  "mobile.js",
  "tags.js",
  "style.css",
  "art.svg",
  "icon.png",
  "touch.png",
  "manifest.webmanifest",
  "node_modules/@fontsource/manrope/600.css",
  "node_modules/@fontsource/manrope/800.css",
]);
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json",
  ".woff2": "font/woff2",
};
const isPublic = (name) =>
  webFiles.has(name) ||
  /^node_modules\/(lucide-static\/icons\/[a-z0-9-]+\.svg|@fontsource\/manrope\/files\/manrope-[a-z-]+-(600|800)-normal\.woff2)$/.test(
    name,
  );
async function streamTrack(req, res, file) {
  const stat = await fs.promises.lstat(file);
  const type = mediaTypes[path.extname(file).toLowerCase()];
  if (!stat.isFile() || !type || !stat.size) return res.writeHead(404).end();
  const size = stat.size;
  let start = 0,
    end = size - 1;
  const range = req.headers.range;
  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range);
    const invalid = () =>
      res.writeHead(416, { "Content-Range": "bytes */" + size }).end();
    if (!m || (!m[1] && !m[2])) return invalid();
    if (m[1]) {
      start = Number(m[1]);
      if (m[2]) end = Math.min(end, Number(m[2]));
    } else start = Math.max(0, size - Number(m[2]));
    if (start > end) return invalid();
    res.setHeader("Content-Range", "bytes " + start + "-" + end + "/" + size);
  }
  res.writeHead(range ? 206 : 200, {
    "Content-Type": type,
    "Accept-Ranges": "bytes",
    "Content-Length": end - start + 1,
  });
  if (req.method === "HEAD") return res.end();
  await pipeline(fs.createReadStream(file, { start, end }), res);
}
function createShare({ catalog, cover }) {
  let active;
  function stop() {
    if (!active) return;
    const { server } = active;
    active = null;
    server.close();
    server.closeAllConnections();
  }
  function status() {
    return { addresses: addresses(), session: active?.info };
  }
  async function start(address) {
    if (!addresses().some((n) => n.address === address))
      throw Error("No private network");
    if (active) return status();
    const key = randomBytes(24).toString("hex");
    const host = address + ":48652";
    async function handle(req, res) {
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Referrer-Policy", "no-referrer");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("X-Frame-Options", "DENY");
      const deny = () => res.writeHead(403).end();
      if (req.headers.host !== host || !privateIP(req.socket.remoteAddress))
        return deny();
      if (req.headers.origin && req.headers.origin !== "http://" + host)
        return deny();
      if (!req.url.startsWith("/")) return deny();
      const name = req.url.slice(1).split("?")[0] || "index.html";
      if (req.method === "POST" && name === "pair") {
        if (req.headers.authorization !== "Bearer " + key) return deny();
        res.setHeader(
          "Set-Cookie",
          "fb_session=" + key + "; HttpOnly; SameSite=Strict; Path=/",
        );
        return res.writeHead(204).end();
      }
      if (!["GET", "HEAD"].includes(req.method)) return deny();
      if (isPublic(name)) {
        const data = await fs.promises.readFile(path.join(__dirname, name));
        return res
          .writeHead(200, { "Content-Type": types[path.extname(name)] })
          .end(data);
      }
      if (!req.headers.cookie?.split(/;\s*/).includes("fb_session=" + key))
        return deny();
      if (name === "tracks") {
        const tracks = Array.from(catalog.values(), (t) => ({
          id: t.id,
          title: t.title,
          artist: t.artist,
          duration: t.duration,
        }));
        return res
          .writeHead(200, { "Content-Type": "application/json" })
          .end(JSON.stringify(tracks));
      }
      // IDs only. No network request may supply a path on the computer.
      const match = /^(audio|cover|thumb)\/(\d+)$/.exec(name);
      const track = match && catalog.get(Number(match[2]));
      if (!track) return res.writeHead(404).end();
      if (match[1] === "audio") return streamTrack(req, res, track.file);
      const image = await cover(track.id, match[1] === "thumb");
      return res
        .writeHead(200, { "Content-Type": "application/json" })
        .end(JSON.stringify(image || null));
    }
    const server = http.createServer((req, res) =>
      handle(req, res).catch(() => {
        if (!res.headersSent) res.writeHead(404);
        res.end();
      }),
    );
    await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(48652, address, resolve);
    });
    const url = "http://" + host + "/#" + key;
    const qr = QR(0, "M");
    qr.addData(url);
    qr.make();
    active = { server, info: { address, url, qr: qr.createDataURL(5, 20) } };
    return status();
  }
  return { start, stop, status };
}
module.exports = { createShare };
