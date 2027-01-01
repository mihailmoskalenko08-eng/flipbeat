const $ = (id) => document.getElementById(id),
  body = document.body,
  panel = document.querySelector("dialog"),
  seek = $("seek"),
  vol = $("volume");
let audio = document.querySelector("audio");
let art = $("art");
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
  else warmNeighbours();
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
for (const key of ["minimize", "full", "close"])
  $(key).onclick = () => desk.command(key);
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
      .cover(img.dataset.id, true)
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
  $("exportFolder").disabled = busy || !tracks.length;
  $("clear").disabled =
    busy ||
    !tracks.length ||
    (desk.mobile && !tracks.some((t) => t.src.startsWith("blob:")));
  $("empty").hidden = !!visible || busy;
  $("empty").textContent = tracks.length
    ? "Ничего не найдено"
    : desk.mobile
      ? "Добавь музыку из «Файлов»"
      : "Добавь файлы или выбери папку с музыкой";
}
function match(t) {
  t.row.hidden =
    (desk.selected && !desk.selected(t)) ||
    !(t.title + " " + t.artist)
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
  const row = document.createElement("button");
  row.innerHTML =
    '<img alt="" draggable="false"/><span><b></b><small></small></span><small></small>';
  const img = row.querySelector("img");
  img.src = t.sticker;
  img.dataset.id = t.id;
  row.querySelector("b").textContent = t.title;
  row.querySelector("small").textContent = t.artist;
  row.lastChild.textContent = t.duration ? time(t.duration) : "–:––";
  row.title = t.title + " · " + t.artist;
  row.onclick = () => {
    library(false);
    const i = tracks.indexOf(t);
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
const pendingImports = [];
async function load(mode, files) {
  if (busy) {
    if (files?.length) pendingImports.push(files);
    return;
  }
  if (mode && mode !== "clear") {
    $("search").value = "";
    $("search").oninput();
  }
  busy = true;
  try {
    count();
    await desk.load(mode, files);
  } catch {
    alert("Ошибка чтения библиотеки");
  } finally {
    busy = false;
    count();
    warmNeighbours();
    if (pendingImports.length) void load("files", pendingImports.shift());
  }
}
if (desk.mobile) {
  // iOS may dismiss the picker without firing change or cancel. Opening it
  // must never acquire the library lock or wait for a dismissal event.
  const picker = document.createElement("input");
  picker.type = "file";
  picker.multiple = true;
  // Leave accept unset: iOS Files can grey out FLAC from Google Drive
  // when the provider describes it as a generic document. Filter after selection.
  picker.hidden = true;
  body.append(picker);
  picker.onchange = () => {
    const files = Array.from(picker.files);
    if (files.length) void load("files", files);
  };
  $("files").onclick = $("add").onclick = () => {
    picker.value = "";
    picker.click();
  };
} else {
  $("files").onclick = $("add").onclick = () => load("files");
}
$("folder").onclick = () => load("folder");
$("clear").onclick = async () => {
  if (
    busy ||
    !tracks.length ||
    !confirm(
      desk.mobile
        ? "Убрать файлы iPhone из этого окна? На ПК ничего не изменится."
        : "Очистить библиотеку? Файлы останутся на компьютере.",
    )
  )
    return;
  if (desk.mobile) {
    const playing = tracks[current];
    for (const t of tracks) {
      if (!t.src.startsWith("blob:")) continue;
      const img = t.row.querySelector("img");
      thumbnails.unobserve(img);
      pending.delete(img);
      t.row.remove();
      URL.revokeObjectURL(t.src);
    }
    tracks = tracks.filter((t) => !t.src.startsWith("blob:"));
    current = tracks.indexOf(playing);
    if (current < 0) {
      revision++;
      audio.removeAttribute("src");
      audio.load();
      if (tracks.length) choose(0, false);
      else {
        art.onload = tint;
        art.onerror = null;
        art.src = "art.svg";
        prepared.clear();
        document.querySelector("h1").textContent = "Твоя музыка";
        $("artist").textContent = "Выбери музыку в библиотеке";
      }
    }
    await load("clear");
    $("search").oninput();
    return;
  }
  await load("clear");
  for (const key of Object.keys(localStorage))
    if (key.startsWith("sticker-")) localStorage.removeItem(key);
  location.reload();
};
// Fade a new, opaque thumbnail over the visible stack. A quick skip starts
// from the current composite. Finishing a fade only retires older layers.
function fadeBackground() {
  const wash = $("wash");
  const layer = document.createElement("canvas");
  const scale = Math.min(
    1,
    (desk.source ? 32 : 384) / Math.max(art.naturalWidth, art.naturalHeight),
  );
  layer.width = Math.max(1, Math.round(art.naturalWidth * scale));
  layer.height = Math.max(1, Math.round(art.naturalHeight * scale));
  const ctx = layer.getContext("2d");
  ctx.fillStyle = "#111216";
  ctx.fillRect(0, 0, layer.width, layer.height);
  ctx.drawImage(art, 0, 0, layer.width, layer.height);
  // Blur the tiny texture once instead of filtering the phone-sized layer
  // on every frame of a swipe. Clamp the edges to avoid transparent borders.
  if (desk.source && body.dataset.bg === "blur") {
    const { width: w, height: h } = layer;
    const pixels = ctx.getImageData(0, 0, w, h);
    const data = pixels.data;
    const tmp = new Uint8ClampedArray(data.length);
    for (let pass = 0; pass < 3; pass++) {
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const i = 4 * (y * w + x);
          for (let c = 0; c < 3; c++)
            tmp[i + c] =
              (data[i + c - (x ? 4 : 0)] +
                2 * data[i + c] +
                data[i + c + (x < w - 1 ? 4 : 0)]) /
              4;
        }
      for (let i = 0; i < data.length; i += 4)
        for (let c = 0; c < 3; c++) {
          data[i + c] =
            (tmp[i + c - (i >= 4 * w ? 4 * w : 0)] +
              2 * tmp[i + c] +
              tmp[i + c + (i < data.length - 4 * w ? 4 * w : 0)]) /
            4;
        }
    }
    ctx.putImageData(pixels, 0, 0);
  }
  if (
    !wash.childElementCount ||
    body.dataset.bg !== "blur" ||
    reduced.matches
  ) {
    wash.replaceChildren(layer);
    return;
  }
  wash.append(layer);
  layer.animate([{ opacity: 0 }, { opacity: 1 }], {
    duration: 640,
    easing: "cubic-bezier(.36,0,.2,1)",
  }).onfinish = () => {
    while (layer.previousElementSibling) layer.previousElementSibling.remove();
  };
}
function tint() {
  fadeBackground();
  const t = tracks[current];
  if (t && art.src === t.sticker) {
    desk.livePalette?.();
    body.style.setProperty("--tone", t.color);
    return;
  }
  if (!art.src.startsWith("data:") && !art.src.startsWith("blob:")) {
    desk.livePalette?.();
    body.style.removeProperty("--tone");
    return;
  }
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 20;
  const ctx = canvas.getContext("2d");
  ctx.drawImage($("wash").lastElementChild, 0, 0, 20, 20);
  const data = ctx.getImageData(0, 0, 20, 20).data;
  let sums = [0, 0, 0],
    total = 0;
  for (let i = 0; i < data.length; i += 4) {
    const rgb = data.slice(i, i + 3),
      w = 10 + Math.max(...rgb) - Math.min(...rgb);
    rgb.forEach((v, j) => (sums[j] += v * w));
    total += w;
  }
  desk.livePalette?.(sums.map((v) => v / total));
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
const sleeve = $("sleeve");
const cardTempo = body.classList.contains("offline") ? 1.18 : 1;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let gesture = null,
  revision = 0;
function direction(x, y) {
  const mode = $("axis").value;
  return mode === "both" ? (Math.abs(x) > Math.abs(y) ? "x" : "y") : mode;
}
function targetIndex(d) {
  if (desk.selected) {
    const queue = tracks
      .map((t, i) => (desk.selected(t) ? i : -1))
      .filter((i) => i >= 0);
    if (!queue.length) return current;
    const k = queue.indexOf(current);
    if (k < 0) return d > 0 ? queue[0] : queue.at(-1);
    const delta =
      shuffle && queue.length > 1 && d > 0
        ? 1 + Math.floor(Math.random() * (queue.length - 1))
        : d;
    return queue[(k + delta + queue.length) % queue.length];
  }
  const n = tracks.length;
  const offset =
    shuffle && n > 1 && d > 0 ? 1 + Math.floor(Math.random() * (n - 1)) : d;
  return (current + offset + n) % n;
}
// Cache only the two adjacent decoded cards, never the audio files.
// A card leaves the cache when it goes on screen, so the same DOM node
// can be dragged, promoted to #art and finally animated off the screen.
const prepared = new Map();
let warmTimer;
function prepareCard(track) {
  const card = new Image();
  card.className = "cover";
  card.alt = "";
  card.draggable = false;
  card.decoding = "async";
  card.onerror = () => {
    if (card.src !== track.sticker) card.src = track.sticker;
  };
  desk
    .cover(track.id)
    .then((src) => {
      const url = src || track.sticker;
      if (card.src !== url && card.src && card.isConnected) {
        const full = new Image();
        full.src = url;
        full
          .decode()
          .catch(() => {})
          .then(() => {
            if (card.isConnected && !card.hasAttribute("aria-hidden"))
              card.src = url;
          });
      } else if (card.src !== url) card.src = url;
      if (!card.isConnected) card.decode().catch(() => {});
    })
    .catch(() => {
      card.src = track.sticker;
    });
  return card;
}
function warmNeighbours() {
  if (!desk.source) return;
  clearTimeout(warmTimer);
  warmTimer = setTimeout(() => {
    if (current < 0 || tracks.length < 2) return prepared.clear();
    const adjacent = new Set([tracks[targetIndex(-1)]]);
    if (!shuffle) adjacent.add(tracks[targetIndex(1)]);
    adjacent.delete(tracks[current]);
    for (const t of prepared.keys()) if (!adjacent.has(t)) prepared.delete(t);
    for (const t of adjacent)
      if (t && !prepared.has(t)) prepared.set(t, prepareCard(t));
    desk.preload?.(!shuffle && tracks[targetIndex(1)]);
  }, 160);
}
function takeCard(track) {
  const card = prepared.get(track) || prepareCard(track);
  prepared.delete(track);
  // A cold jump can use an existing library thumbnail while the cover loads.
  if (!card.src) {
    const thumb = track.row.querySelector("img");
    card.src = thumb.naturalWidth ? thumb.src : track.sticker;
  }
  return card;
}
function pose(axis, offset, size) {
  const angle = Math.max(-10, Math.min(10, (offset / size) * 11));
  return axis === "y"
    ? "translateY(" + offset + "px) rotate(" + -angle * 0.55 + "deg)"
    : "translateX(" + offset + "px) rotate(" + angle + "deg)";
}
function stopGesture(returnHome = true) {
  const g = gesture;
  if (!g) return;
  gesture = null;
  if (sleeve.hasPointerCapture(g.id)) sleeve.releasePointerCapture(g.id);
  if (g.preview) {
    const preview = g.preview;
    if (returnHome && !reduced.matches)
      preview.animate([{ opacity: 1 }, { opacity: 0 }], 170).onfinish = () =>
        preview.remove();
    else preview.remove();
  }
  if (returnHome && g.offset && !reduced.matches) {
    art.animate([{ transform: art.style.transform }, { transform: "none" }], {
      duration: 235 * cardTempo,
      easing: "cubic-bezier(.2,.8,.25,1.1)",
    });
  }
  art.style.transform = "";
  if (returnHome) warmNeighbours();
}
// A long media decode can consume an entire wall-clock animation in WebKit.
// Drive short PWA transitions by rendered frames, bounding catch-up after stalls.
function animateSwipe(element, frames, options) {
  const animation = element.animate(frames, options);
  if (!body.classList.contains("offline") || document.hidden) return animation;
  animation.pause();
  animation.currentTime = 0;
  let previous,
    elapsed = 0;
  function advance(now) {
    if (animation.playState === "idle" || animation.playState === "finished")
      return;
    elapsed += previous === undefined ? 0 : Math.min(40, now - previous);
    previous = now;
    if (
      elapsed >= options.duration ||
      !element.isConnected ||
      document.hidden
    ) {
      animation.finish();
      return;
    }
    animation.currentTime = elapsed;
    requestAnimationFrame(advance);
  }
  requestAnimationFrame(advance);
  return animation;
}
function flyOut(old, dir, axis, g) {
  // No reparenting or geometry reads at touch-up. Keep the same layer
  // under the finger and continue its existing transform past the edge.
  const rect = g?.rect || sleeve.getBoundingClientRect();
  const size = g?.size || rect.width;
  const edge =
    axis === "x"
      ? dir > 0
        ? rect.right
        : innerWidth - rect.left
      : dir > 0
        ? rect.bottom
        : innerHeight - rect.top;
  const distance = edge + size * 0.14 + 48;
  const from = g?.offset || 0;
  const speed = Math.max(0, -dir * (g?.velocity || 0));
  const remaining = Math.max(0, distance - Math.abs(from));
  const ms =
    cardTempo *
    Math.max(
      245,
      Math.min(510, remaining / (0.84 + 0.32 * Math.min(2, speed))),
    );
  const slope = Math.min(
    1.8,
    Math.max(0.5, (speed * ms) / Math.max(1, remaining)),
  );
  old.setAttribute("aria-hidden", "true");
  old.style.zIndex = "2";
  const animation = animateSwipe(
    old,
    [
      { transform: pose(axis, from, size) },
      { transform: pose(axis, -dir * distance, size) },
    ],
    {
      duration: ms,
      easing: "cubic-bezier(.32," + 0.32 * slope + ",.65,1)",
      fill: "forwards",
    },
  );
  animation.onfinish = animation.oncancel = () => old.remove();
  return animation;
}
function switchCard(t, dir, axis, swipe) {
  const old = art;
  const revealed = swipe?.preview;
  const next = revealed || takeCard(t);
  if (revealed) swipe.preview = null;
  if (!revealed) sleeve.insertBefore(next, old);
  old.getAnimations().forEach((a) => a.cancel());
  old.onload = null;
  old.removeAttribute("id");
  // Keep the dragged layer in place through the first frame of its flight.
  if (swipe && gesture === swipe) {
    gesture = null;
    if (sleeve.hasPointerCapture(swipe.id))
      sleeve.releasePointerCapture(swipe.id);
  } else stopGesture(false);
  art = next;
  art.id = "art";
  art.alt = "Обложка";
  art.style.transform = "";
  const animate =
    dir &&
    !reduced.matches &&
    !body.classList.contains("open") &&
    !document.hidden &&
    !desk.profileVisible?.();
  let flight;
  if (animate) {
    flight = flyOut(old, dir, axis, swipe);
    animateSwipe(
      art,
      [
        { transform: "scale(" + (swipe?.scale || 0.87) + ")" },
        { transform: "scale(1)" },
      ],
      {
        duration: (revealed ? 220 : 330) * cardTempo,
        easing: "cubic-bezier(.18,.72,.24,1)",
      },
    );
  } else {
    old.remove();
    if (desk.profileVisible?.()) flight = desk.miniFlight;
  }
  let painted;
  const paint = () => {
    if (art !== next || !next.naturalWidth || painted === next.src) return;
    painted = next.src;
    const finish = () => {
      if (art !== next || !next.naturalWidth || painted !== next.src) return;
      tint();
      desk.media?.(t, next.src);
    };
    // Canvas readback and media artwork decoding can block the swipe.
    if (
      flight &&
      flight.playState !== "finished" &&
      flight.playState !== "idle"
    )
      flight.finished.then(finish, finish);
    else finish();
  };
  next.onload = paint;
  if (next.complete) paint();
  // Keep speculative FLAC reads and image decoding out of the gesture.
  clearTimeout(warmTimer);
  if (
    flight &&
    flight.playState !== "idle" &&
    flight.playState !== "finished"
  ) {
    const warm = () => {
      if (art === next) warmNeighbours();
    };
    flight.finished.then(warm, warm);
  } else warmNeighbours();
  return flight;
}
// WebKit can block presentation while opening a new FLAC. Fetch its Blob
// in the worker, but hand it to the media element after the visible slide.
function waitForSlide(flight) {
  if (
    !flight ||
    document.hidden ||
    flight.playState === "finished" ||
    flight.playState === "idle"
  )
    return;
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", done);
      resolve();
    };
    const timer = setTimeout(done, 500);
    document.addEventListener("visibilitychange", done);
    flight.finished.then(done, done);
  });
}
async function choose(i, start, dir = 0, axis = direction(1, 0), swipe = null) {
  const t = tracks[i];
  if (!t) return library(true);
  cancelScrub();
  const version = ++revision;
  desk.beforeTrack?.(t);
  if (i === current) dir = 0;
  tracks[current]?.row.classList.remove("active");
  current = i;
  t.row.classList.add("active");
  document.querySelector("h1").textContent = t.title;
  $("artist").textContent = t.artist;
  desk.playing?.(t);
  seek.max = t.duration || 1;
  paintPosition(0);
  $("duration").textContent = time(t.duration);
  // Start both animations before awaiting IndexedDB, even on a slow FLAC read.
  const flight = switchCard(t, dir, axis, swipe);
  if (desk.source) {
    if (desk.promote?.(t)) return;
    audio.pause();
    try {
      const url = await desk.source(t.id);
      if (
        version === revision &&
        flight &&
        (swipe || flight === desk.miniFlight)
      )
        await waitForSlide(flight);
      if (version !== revision) {
        URL.revokeObjectURL(url);
        return;
      }
      const last = audio.src;
      audio.src = url;
      if (last.startsWith("blob:")) URL.revokeObjectURL(last);
    } catch {
      if (version !== revision) return;
      audio.removeAttribute("src");
      audio.load();
      $("artist").textContent = "Трек недоступен. Добавь файл заново.";
      start = false;
    }
  } else audio.src = t.src;
  if (start && !desk.sleepDue?.() && desk.sleepRevision !== version) resume();
}
function step(d, axis) {
  if (!tracks.length) return library(true);
  choose(targetIndex(d), true, d, axis);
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
$("shuffle").onclick = () => {
  shuffle = $("shuffle").classList.toggle("active");
  $("shuffle").setAttribute("aria-pressed", String(shuffle));
  warmNeighbours();
};
for (const id of ["repeat", "shuffle"])
  $(id).setAttribute("aria-pressed", "false");
$("repeat").onclick = () => {
  audio.loop = $("repeat").classList.toggle("active");
  $("repeat").setAttribute("aria-pressed", String(audio.loop));
};
function fill(el) {
  el.style.setProperty("--pct", (el.value / (el.max || 100)) * 100 + "%");
}
let scrub = null,
  queuedSeek = null;
function cancelScrub() {
  const id = scrub?.id;
  scrub = queuedSeek = null;
  if (id != null && seek.hasPointerCapture(id)) seek.releasePointerCapture(id);
}
function paintPosition(position) {
  seek.value = position;
  fill(seek);
  $("elapsed").textContent = time(position);
}
function commitSeek(position) {
  if (Number.isFinite(audio.duration)) {
    audio.currentTime = Math.min(position, audio.duration);
    queuedSeek = null;
  } else {
    queuedSeek = position;
    audio.preload = "auto";
    if (audio.src) audio.load();
  }
  paintPosition(position);
}
function bindAudio() {
  audio.onended = () => {
    if (!desk.sleepDue?.()) step(1);
  };
  audio.onplay = () => {
    icon($("play"), "pause");
    desk.session?.(true);
  };
  audio.onpause = () => {
    icon($("play"), "play");
    desk.session?.(false);
  };
  audio.ontimeupdate = audio.onloadedmetadata = () => {
    if (queuedSeek != null && Number.isFinite(audio.duration))
      commitSeek(queuedSeek);
    desk.tick?.();
    if (scrub || queuedSeek != null || audio.seeking) return;
    const duration = Number.isFinite(audio.duration)
      ? audio.duration
      : tracks[current]?.duration;
    if (tracks[current] && duration)
      tracks[current].row.lastChild.textContent = time(duration);
    seek.max = duration || 1;
    paintPosition(audio.currentTime);
    $("duration").textContent = time(duration);
  };
  audio.onvolumechange = () =>
    icon($("mute"), audio.muted || !audio.volume ? "volume-x" : "volume-2");
}
bindAudio();
function dragPosition(e) {
  const r = seek.getBoundingClientRect();
  return (
    Math.max(0, Math.min(1, (e.clientX - r.left - 8) / (r.width - 16))) *
    Number(seek.max)
  );
}
seek.onpointerdown = (e) => {
  if (!e.isPrimary || e.button !== 0 || current < 0) return;
  e.preventDefault();
  seek.setPointerCapture(e.pointerId);
  scrub = { id: e.pointerId };
  desk.cancelMix?.();
  paintPosition(dragPosition(e));
};
seek.onpointermove = (e) => {
  if (scrub?.id === e.pointerId) paintPosition(dragPosition(e));
};
seek.onpointerup = (e) => {
  if (scrub?.id !== e.pointerId) return;
  scrub = null;
  commitSeek(dragPosition(e));
};
seek.onpointercancel = seek.onlostpointercapture = () => {
  if (scrub) {
    scrub = null;
    paintPosition(audio.currentTime);
  }
};
seek.oninput = () => {
  if (!scrub) commitSeek(Number(seek.value));
};
vol.value = localStorage.volume || 80;
vol.oninput = () => {
  localStorage.volume = vol.value;
  audio.volume = vol.value / 100;
  audio.muted = false;
  fill(vol);
};
vol.oninput();
$("mute").onclick = () => (audio.muted = !audio.muted);
sleeve.onpointerdown = (e) => {
  if (
    e.button !== 0 ||
    !e.isPrimary ||
    gesture ||
    tracks.length < 2 ||
    current < 0
  )
    return;
  art.getAnimations().forEach((a) => a.cancel());
  sleeve.setPointerCapture(e.pointerId);
  const rect = sleeve.getBoundingClientRect();
  gesture = {
    rect,
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    size: rect.width,
    offset: 0,
    time: e.timeStamp,
    velocity: 0,
  };
};
function moveCover(e) {
  const g = gesture;
  if (!g || g.id !== e.pointerId) return;
  const dx = e.clientX - g.x,
    dy = e.clientY - g.y;
  if (!g.axis) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 5) return;
    g.axis = direction(dx, dy);
  }
  const offset = g.axis === "x" ? dx : dy;
  const dt = e.timeStamp - g.time;
  if (dt > 0) {
    if (dt > 100 || offset !== g.offset) g.velocity = (offset - g.offset) / dt;
    g.time = e.timeStamp;
  }
  g.offset = offset;
  art.style.transform = pose(g.axis, offset, g.size);
  const dir = -Math.sign(offset);
  if (!dir) return;
  if (dir !== g.dir) {
    g.dir = dir;
    g.index = targetIndex(dir);
    g.preview?.remove();
    g.preview = takeCard(tracks[g.index]);
    sleeve.insertBefore(g.preview, art);
  }
  g.scale = 0.87 + 0.12 * Math.min(1, Math.abs(offset) / g.size);
  if (g.preview) g.preview.style.transform = "scale(" + g.scale + ")";
}
sleeve.onpointermove = moveCover;
sleeve.onpointerup = (e) => {
  const g = gesture;
  if (!g || g.id !== e.pointerId) return;
  moveCover(e);
  const distance = Math.abs(g.offset);
  const flick = distance > 14 && g.velocity * Math.sign(g.offset) > 0.55;
  if (g.index !== current && (flick || distance > Math.min(105, g.size * 0.22)))
    choose(g.index, true, g.dir, g.axis, g);
  else stopGesture();
};
sleeve.onpointercancel = sleeve.onlostpointercapture = (e) => {
  if (gesture?.id === e.pointerId) stopGesture();
};
window.addEventListener("blur", () => stopGesture());
window.addEventListener("resize", () => stopGesture(false));
let last = 0;
sleeve.onwheel = (e) => {
  e.preventDefault();
  if (gesture || Date.now() - last < 450) return;
  const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
  if (delta) {
    step(Math.sign(delta), direction(e.deltaX, e.deltaY));
    last = Date.now();
  }
};
onkeydown = (e) => {
  if (document.querySelector("dialog[open]")) return;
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
if (art.complete && art.naturalWidth && !$("wash").childElementCount) tint();
desk.sticker().then((svg) => {
  for (const color of palette) {
    const url =
      "data:image/svg+xml;charset=utf-8," +
      encodeURIComponent(svg.replace("#fbb416", color));
    stickers.set(color, url);
  }
  load();
});

// Local sharing is opt-in and ends on disconnect or when the window closes.
const pair = $("pair");
let shared = null;
function renderShare({ session, addresses }) {
  shared = session;
  $("network").replaceChildren(
    ...addresses.map((n) => new Option(n.name + " · " + n.address, n.address)),
  );
  $("networkLabel").hidden = !!session || !addresses.length;
  $("copyLink").hidden = $("qr").hidden = !session;
  $("qr").src = session?.qr || "icon.png";
  $("phone").classList.toggle("active", !!session);
  $("pairToggle").textContent = session
    ? "Отключить доступ"
    : "Включить доступ";
  $("pairToggle").disabled = !session && !addresses.length;
  $("pairStatus").textContent = session
    ? "Доступ включён · " + session.address
    : addresses.length
      ? ""
      : "Подключись к домашней сети Wi-Fi или Ethernet.";
}
$("phone").onclick = async () => {
  renderShare(await desk.phone("status"));
  pair.showModal();
};
$("pairClose").onclick = () => pair.close();
$("pairToggle").onclick = async () => {
  $("pairToggle").disabled = true;
  try {
    renderShare(
      await desk.phone(shared ? "stop" : "start", $("network").value),
    );
  } catch {
    $("pairStatus").textContent =
      "Не удалось открыть порт 48652. Проверь сеть или выбери другой адаптер.";
    $("pairToggle").disabled = false;
  }
};
$("copyLink").onclick = async () => {
  if (!shared) return;
  try {
    await navigator.clipboard.writeText(shared.url);
    $("pairStatus").textContent = "Ссылка скопирована";
  } catch {
    $("pairStatus").textContent = shared.url;
  }
};

const stream = $("stream");
$("cloud").onclick = () => {
  $("linkStatus").textContent = "";
  stream.showModal();
};
$("streamClose").onclick = () => stream.close();
stream.onclose = () => $("widget").replaceChildren();
$("linkForm").onsubmit = (e) => {
  e.preventDefault();
  const value = $("link").value.trim();
  const canonical =
    /^https:\/\/(?:www\.|m\.)?soundcloud\.com\/([a-z0-9_-]+\/(?:sets\/)?[a-z0-9_-]+)\/?(?:[?#].*)?$/i.exec(
      value,
    );
  if (!canonical) {
    $("linkStatus").textContent =
      "Нужна полная ссылка soundcloud.com/автор/трек или soundcloud.com/автор/sets/плейлист.";
    return;
  }
  const url = "https://soundcloud.com/" + canonical[1];
  const widget = document.createElement("iframe");
  widget.title = "SoundCloud";
  widget.height = canonical[1].includes("/sets/") ? 350 : 166;
  widget.referrerPolicy = "no-referrer";
  widget.src =
    "https://w.soundcloud.com/player/?" +
    new URLSearchParams({
      url,
      auto_play: "false",
      show_comments: "false",
      show_user: "true",
    });
  audio.pause();
  $("linkStatus").textContent = "";
  $("widget").replaceChildren(widget);
};

if (desk.exportFiles) {
  const send = $("exportFolder"),
    note = $("notice");
  send.hidden = false;
  send.title = "Скопировать музыку в Google Drive или другую папку";
  desk.onExport((i, total) => {
    if (!busy) return;
    note.hidden = false;
    note.textContent = "Копирую треки · " + i + " / " + total;
  });
  send.onclick = async () => {
    if (busy || !tracks.length) return;
    busy = true;
    count();
    note.hidden = true;
    try {
      const r = await desk.exportFiles();
      if (!r) return;
      note.hidden = false;
      note.textContent =
        "Скопировано · " +
        r.added +
        "   Уже в папке · " +
        r.skipped +
        "   Ошибок · " +
        r.failed +
        ". Если это Google Drive, дождись окончания синхронизации.";
    } catch {
      note.hidden = false;
      note.textContent =
        "Не удалось выгрузить музыку. Проверь доступ к папке и свободное место.";
    } finally {
      busy = false;
      count();
    }
  };
}
