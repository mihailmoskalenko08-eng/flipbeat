const $ = (id) => document.getElementById(id),
  body = document.body,
  audio = document.querySelector("audio"),
  panel = document.querySelector("dialog"),
  art = $("art"),
  seek = $("seek"),
  vol = $("volume");
function icon(el, name) {
  const solid = {
    play: '<path d="M6 4Q6 2 8 3L21 11Q22.5 12 21 13L8 21Q6 22 6 20Z"/>',
    pause:
      '<rect x="5" y="3" width="5" height="18" rx="1.3"/><rect x="14" y="3" width="5" height="18" rx="1.3"/>',
    "skip-forward":
      '<path d="M3 5Q3 3 5 4L16 11Q17 12 16 13L5 20Q3 21 3 19Z"/><rect x="18" y="4" width="3" height="16" rx="1"/>',
    "skip-back":
      '<path d="M21 5Q21 3 19 4L8 11Q7 12 8 13L19 20Q21 21 21 19Z"/><rect x="3" y="4" width="3" height="16" rx="1"/>',
  };
  if (solid[name]) {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">' +
      solid[name] +
      "</svg>";
    el.style.setProperty(
      "--icon",
      'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")',
    );
    return;
  }
  el.style.setProperty(
    "--icon",
    'url("node_modules/lucide-static/icons/' + name + '.svg")',
  );
}
document.querySelectorAll("[data-i]").forEach((el) => icon(el, el.dataset.i));
for (const id of ["bg", "style", "axis"]) {
  const el = $(id);
  const saved = localStorage.getItem(id);
  if (Array.from(el.options).some((option) => option.value === saved))
    el.value = saved;
  el.onchange = () => (body.dataset[id] = localStorage[id] = el.value);
  el.onchange();
}

function library(show) {
  body.classList.toggle("open", show);
  const button = $("library");
  button.setAttribute("aria-expanded", String(show));
  button.title = show ? "К плееру" : "Библиотека";
  button.querySelector("span").textContent = button.title;
  icon(button, show ? "arrow-left" : "library");
  if (show) tracks[current]?.row.scrollIntoView({ block: "nearest" });
}
$("library").onclick = () => library(!body.classList.contains("open"));
function view(mode) {
  $("list").classList.toggle("grid", mode === "tiles");
  for (const id of ["rows", "tiles"])
    $(id).setAttribute("aria-pressed", String(mode === id));
  localStorage.listView = mode;
  tracks[current]?.row.scrollIntoView({ block: "nearest" });
}
$("rows").onclick = () => view("rows");
$("tiles").onclick = () => view("tiles");
$("settings").onclick = () => panel.showModal();
$("done").onclick = () => panel.close();
for (const key of ["pin", "full", "close"])
  $(key).onclick = async () =>
    $("pin").classList.toggle("active", await desk.command(key));
let tracks = [],
  current = -1,
  shuffle = false,
  busy = false;
const time = (t) =>
  Number.isFinite(t)
    ? Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0")
    : "0:00";
view(localStorage.listView || "rows");
const palette = [
  "#fbb416",
  "#ff5551",
  "#408eff",
  "#a47aff",
  "#ff84b5",
  "#3bd2ad",
  "#ff803c",
  "#c3e55a",
];
const stickers = new Map();
function assignSticker(track) {
  const key = "sticker-" + track.id;
  let color = localStorage.getItem(key);
  if (!stickers.has(color)) {
    const used = new Set(
      tracks.slice(-(tracks.length % palette.length || 1)).map((t) => t.color),
    );
    const options = palette.filter((c) => !used.has(c));
    color = options[Math.floor(Math.random() * options.length)];
    localStorage.setItem(key, color);
  }
  track.color = color;
  track.sticker = stickers.get(color);
}

// Decode only visible thumbnails, with at most two file reads in flight.
const pending = new Set();
let reading = 0;
const thumbnails = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      const img = entry.target;
      if (entry.isIntersecting) pending.add(img);
      else pending.delete(img);
    }
    drain();
  },
  { root: $("list"), rootMargin: "120px" },
);
async function drain() {
  while (reading < 2 && pending.size) {
    const img = pending.values().next().value;
    pending.delete(img);
    thumbnails.unobserve(img);
    reading++;
    desk
      .cover(Number(img.dataset.id), true)
      .then((cover) => {
        if (cover) img.src = cover;
      })
      .catch(() => {})
      .finally(() => {
        reading--;
        drain();
      });
  }
}
let visible = 0;
function count() {
  $("count").textContent = busy
    ? "Загрузка… " + tracks.length
    : "Треков в библиотеке · " + tracks.length;
  $("clear").disabled = busy || !tracks.length;
  $("empty").hidden = !!visible || busy;
  $("empty").textContent = tracks.length
    ? "Ничего не найдено"
    : "Добавь файлы или выбери папку с музыкой";
}
function match(t) {
  t.row.hidden = !(t.title + " " + t.artist)
    .toLowerCase()
    .includes($("search").value.trim().toLowerCase());
  if (!t.row.hidden) visible++;
}
$("search").oninput = () => {
  visible = 0;
  tracks.forEach(match);
  count();
};
desk.listen((t) => {
  assignSticker(t);
  const row = document.createElement("button"),
    i = tracks.length;
  row.innerHTML =
    '<img alt="" draggable="false"/><span><b></b><small></small></span><small></small>';
  const img = row.querySelector("img");
  img.src = t.sticker;
  img.dataset.id = t.id;
  row.querySelector("b").textContent = t.title;
  row.querySelector("small").textContent = t.artist;
  row.lastChild.textContent = time(t.duration);
  row.title = t.title + " · " + t.artist;
  row.onclick = () => {
    library(false);
    if (i === current) {
      if (audio.paused) resume();
      return;
    }
    choose(i, true, i < current ? -1 : 1);
  };
  $("list").append(row);
  thumbnails.observe(img);
  t.row = row;
  tracks.push(t);
  match(t);
  count();
  if (current === -1) choose(0, false);
});
async function load(mode) {
  if (busy) return;
  if (mode && mode !== "clear") {
    $("search").value = "";
    $("search").oninput();
  }
  busy = true;
  count();
  try {
    await desk.load(mode);
  } catch {
    alert("Ошибка чтения библиотеки");
  }
  busy = false;
  count();
}
$("files").onclick = () => load("files");
$("folder").onclick = () => load("folder");
$("add").onclick = () => load("files");
$("clear").onclick = async () => {
  if (
    busy ||
    !tracks.length ||
    !confirm("Очистить библиотеку? Файлы останутся на компьютере.")
  )
    return;
  await load("clear");
  for (const key of Object.keys(localStorage))
    if (key.startsWith("sticker-")) localStorage.removeItem(key);
  location.reload();
};
function tint() {
  body.style.setProperty("--image", 'url("' + art.src + '")');
  const t = tracks[current];
  if (t && art.src === t.sticker) {
    body.style.setProperty("--tone", t.color);
    return;
  }
  if (!art.src.startsWith("data:")) {
    body.style.removeProperty("--tone");
    return;
  }
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 20;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(art, 0, 0, 20, 20);
  const data = ctx.getImageData(0, 0, 20, 20).data;
  let sums = [0, 0, 0],
    total = 0;
  for (let i = 0; i < data.length; i += 4) {
    const rgb = data.slice(i, i + 3),
      w = 10 + Math.max(...rgb) - Math.min(...rgb);
    rgb.forEach((v, j) => (sums[j] += v * w));
    total += w;
  }
  const scale = Math.min(2, 170 / Math.max(...sums.map((v) => v / total)));
  body.style.setProperty(
    "--tone",
    "rgb(" + sums.map((v) => Math.round((v * scale) / total)).join(",") + ")",
  );
}
art.onload = tint;
art.onerror = () => {
  const fallback = tracks[current]?.sticker;
  if (fallback && fallback !== art.src) art.src = fallback;
};
async function choose(i, start, dir = 0, axis = $("axis").value) {
  const t = tracks[i];
  if (!t) return library(true);
  tracks[current]?.row.classList.remove("active");
  current = i;
  t.row.classList.add("active");
  document.querySelector("h1").textContent = t.title;
  $("artist").textContent = t.artist;
  audio.src = t.src;
  if (start) resume();
  const cover = await desk.cover(t.id).catch(() => null);
  if (i !== current) return;
  const move = (n) =>
    "translate" + (axis === "y" ? "Y" : "X") + "(" + n * dir * 100 + "%)";
  if (dir) {
    const old = art.cloneNode();
    old.removeAttribute("id");
    old.style.cssText =
      "position:absolute;inset:0;width:100%;height:100%;object-fit:cover";
    $("sleeve").append(old);
    old.animate(
      [{ transform: move(0) }, { transform: move(-1) }],
      300,
    ).onfinish = () => old.remove();
    art.animate([{ transform: move(1) }, { transform: move(0) }], 300);
  }
  art.src = cover || t.sticker;
}
function step(d, axis) {
  const n = tracks.length;
  if (!n) return library(true);
  let offset =
    shuffle && n > 1 && d > 0 ? 1 + Math.floor(Math.random() * (n - 1)) : d;
  choose((current + offset + n) % n, true, d, axis);
}
function resume() {
  audio.play().catch((e) => {
    if (e.name !== "AbortError")
      $("artist").textContent = "Не удалось воспроизвести файл";
  });
}
$("play").onclick = () =>
  current < 0 ? library(true) : audio.paused ? resume() : audio.pause();
$("next").onclick = () => step(1);
$("prev").onclick = () => step(-1);
$("shuffle").onclick = () =>
  (shuffle = $("shuffle").classList.toggle("active"));
$("repeat").onclick = () =>
  (audio.loop = $("repeat").classList.toggle("active"));
audio.onended = () => step(1);
audio.onplay = () => icon($("play"), "pause");
audio.onpause = () => icon($("play"), "play");
function fill(el) {
  el.style.setProperty("--pct", (el.value / (el.max || 100)) * 100 + "%");
}
audio.ontimeupdate = audio.onloadedmetadata = () => {
  seek.max = Number.isFinite(audio.duration) ? audio.duration : 1;
  seek.value = audio.currentTime;
  fill(seek);
  $("duration").textContent = time(audio.duration);
  $("elapsed").textContent = time(audio.currentTime);
};
seek.oninput = () => {
  if (Number.isFinite(audio.duration)) audio.currentTime = +seek.value;
};
vol.value = localStorage.volume || 80;
vol.oninput = () => {
  localStorage.volume = vol.value;
  audio.volume = vol.value / 100;
  audio.muted = false;
  fill(vol);
};
audio.onvolumechange = () =>
  icon($("mute"), audio.muted || !audio.volume ? "volume-x" : "volume-2");
vol.oninput();
$("mute").onclick = () => (audio.muted = !audio.muted);
let origin,
  last = 0;
const sleeve = $("sleeve");
function direction(x, y) {
  const a = $("axis").value;
  return a === "both" ? (Math.abs(x) > Math.abs(y) ? "x" : "y") : a;
}
sleeve.onpointerdown = (e) => {
  origin = e;
  sleeve.setPointerCapture(e.pointerId);
};
sleeve.onpointerup = (e) => {
  if (!origin) return;
  const x = origin.clientX - e.clientX,
    y = origin.clientY - e.clientY,
    a = direction(x, y),
    delta = a === "x" ? x : y;
  origin = null;
  if (Math.abs(delta) > 34) step(Math.sign(delta), a);
};
sleeve.onwheel = (e) => {
  e.preventDefault();
  if (Date.now() - last < 450) return;
  const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
  if (delta) {
    step(Math.sign(delta), direction(e.deltaX, e.deltaY));
    last = Date.now();
  }
};
onkeydown = (e) => {
  if (panel.open) return;
  if (e.key === "Escape") {
    if (body.classList.contains("open")) library(false);
    else desk.command("escape");
  }
  if (e.key === "F11") {
    e.preventDefault();
    desk.command("full");
  }
  if (e.target.tagName === "INPUT") return;
  if (e.code === "Space") {
    e.preventDefault();
    $("play").click();
  }
  if (e.key === "ArrowRight") step(1);
  if (e.key === "ArrowLeft") step(-1);
};
desk.sticker().then((svg) => {
  for (const color of palette) {
    const url =
      "data:image/svg+xml;charset=utf-8," +
      encodeURIComponent(svg.replace("#fbb416", color));
    stickers.set(color, url);
  }
  load();
});
