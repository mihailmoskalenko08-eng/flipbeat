import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { Resvg } from "@resvg/resvg-js";
const out = "dist";
fs.rmSync(out, { recursive: true, force: true });
const read = (file) => fs.readFileSync(file, "utf8");
function put(name, data) {
  const file = path.join(out, name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, data);
}
const html = read("index.html")
  .replace('src="mobile.js"', 'src="offline.js"')
  .replace(
    'src="app.js"></script>',
    'src="app.js"></script><script src="equalizer.js"></script>',
  )
  .replace("Добавь треки с компьютера", "Добавь музыку из «Файлов»");
put("index.html", html);
put("style.css", read("style.css") + "\n" + read("web/offline.css"));
put("reader.js", read("web/reader.js"));
put("equalizer.js", read("web/equalizer.js"));
put("offline.js", read("web/offline.js"));
for (const file of ["app.js", "tags.js", "icon.png", "art.svg", "touch.png"])
  put(file, fs.readFileSync(file));
const art = read("art.svg");
const sticker = art.slice(art.indexOf('<path fill="#fbb416"'));
const manifest = JSON.parse(read("manifest.webmanifest"));
manifest.scope = "./";
manifest.id = "./";
manifest.lang = "ru";
manifest.icons = [192, 512].map((size) => {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="126 94 250 250" width="' +
    size +
    '" height="' +
    size +
    '">' +
    sticker;
  const src = "icon-" + size + ".png";
  put(src, new Resvg(svg, { background: "#24252a" }).render().asPng());
  return { src, type: "image/png", sizes: size + "x" + size };
});
put("manifest.webmanifest", JSON.stringify(manifest, null, 2));
const icons = new Set(
  [...html.matchAll(/data-i="([\w-]+)"/g)].map((m) => m[1]),
);
for (const name of [
  ...icons,
  "arrow-left",
  "volume-x",
  "heart",
  "ellipsis",
  "check",
  "trash-2",
  "list-music",
  "circle-help",
  "arrow-down-up",
  "rotate-ccw",
  "audio-lines",
  "moon",
  "user-round",
  "pencil",
  "blend",
  "audio-waveform",
]) {
  const file = "node_modules/lucide-static/icons/" + name + ".svg";
  put(file, read(file));
}
for (const weight of ["600", "800"]) {
  const prefix = "node_modules/@fontsource/manrope/";
  const css = read(prefix + weight + ".css");
  put(prefix + weight + ".css", css);
  for (const [, file] of css.matchAll(/url\(\.\/(.*?)\)/g))
    put(prefix + file, fs.readFileSync(prefix + file));
}
for (const file of [
  "lucide-static/LICENSE",
  "@fontsource/manrope/LICENSE",
  "music-metadata/LICENSE.txt",
])
  put(
    "licenses/" + file.replaceAll("/", "-") + ".txt",
    read("node_modules/" + file),
  );
if (fs.existsSync("tags.js.LEGAL.txt"))
  put("tags.js.LEGAL.txt", read("tags.js.LEGAL.txt"));
const files = fs
  .readdirSync(out, { recursive: true })
  .filter((f) => fs.statSync(path.join(out, f)).isFile())
  .map((f) => f.replaceAll("\\", "/"))
  .sort();
const hash = createHash("sha256")
  .update(read("web/worker.js"))
  .update(read("tools/pwa.mjs"));
for (const f of files)
  hash.update(f).update(fs.readFileSync(path.join(out, f)));
const revision = hash.digest("hex").slice(0, 16);
put(
  "index.html",
  html.replace(
    "</dialog>",
    '<small id="buildId">Flipbeat · ' +
      revision.slice(0, 6) +
      "</small></dialog>",
  ),
);
put(
  "sw.js",
  read("web/worker.js")
    .replace("__REVISION__", revision)
    .replace("__FILES__", JSON.stringify(files)),
);
put(".nojekyll", "");
