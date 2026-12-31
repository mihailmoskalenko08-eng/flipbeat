const $ = (id) => document.getElementById(id),
  body = document.body,
  audio = document.querySelector("audio"),
  panel = document.querySelector("dialog"),
  art = $("art"),
  seek = $("seek"),
  vol = $("volume");
function icon(el, name) {
  el.style.setProperty(
    "--icon",
    'url("node_modules/lucide-static/icons/' + name + '.svg")',
  );
}
document.querySelectorAll("[data-i]").forEach((el) => icon(el, el.dataset.i));
for (const id of ["bg", "style", "axis"]) {
  const el = $(id);
  el.value = localStorage[id] || el.value;
  el.onchange = () => (body.dataset[id] = localStorage[id] = el.value);
  el.onchange();
}
const narrow = matchMedia("(max-width:759px),(max-aspect-ratio:1/1)");
function library(show) {
  body.classList.toggle("open", show);
  $("library").classList.toggle("active", show);
}
function resize() {
  library(!narrow.matches && localStorage.library !== "off");
}
resize();
narrow.onchange = resize;
$("library").onclick = () => {
  library(!body.classList.contains("open"));
  if (!narrow.matches)
    localStorage.library = body.classList.contains("open") ? "on" : "off";
};
$("hide").onclick = $("library").onclick;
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
function count() {
  $("count").textContent = busy
    ? "Загрузка… " + tracks.length
    : "Треков в библиотеке · " + tracks.length;
}
function match(t) {
  t.row.hidden = !(t.title + " " + t.artist)
    .toLowerCase()
    .includes($("search").value.trim().toLowerCase());
}
$("search").oninput = () => tracks.forEach(match);
desk.listen((t) => {
  const row = document.createElement("button"),
    i = tracks.length;
  row.innerHTML = "<span><b></b><small></small></span><small></small>";
  row.querySelector("b").textContent = t.title;
  row.querySelector("small").textContent = t.artist;
  row.lastChild.textContent = time(t.duration);
  row.onclick = () => {
    choose(i, true, i < current ? -1 : 1);
    if (narrow.matches) library(false);
  };
  $("list").append(row);
  t.row = row;
  tracks.push(t);
  match(t);
  count();
  if (current === -1) choose(0, false);
});
async function load(mode) {
  if (busy) return;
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
$("add").onclick = () =>
  body.classList.contains("open") ? load("files") : library(true);
$("clear").onclick = async () => {
  if (
    busy ||
    !tracks.length ||
    !confirm("Очистить библиотеку? Файлы останутся на компьютере.")
  )
    return;
  await load("clear");
  location.reload();
};
function tint() {
  body.style.setProperty("--image", 'url("' + art.src + '")');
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
art.onerror = () => (art.src = "art.svg");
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
  art.src = cover || "art.svg";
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
    if (narrow.matches && body.classList.contains("open")) library(false);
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
load();
