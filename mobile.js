// The shared web view reads only the tracks granted by the desktop session.
// Local File objects and their cover URLs stay in this browser tab.
if (!window.desk) {
  const elem = (id) => document.getElementById(id);
  document.body.classList.add("mobile");
  elem("search").placeholder = "Поиск";
  document.querySelector("dialog p").textContent =
    "Смахни обложку, чтобы переключить трек.";
  elem("refresh").hidden = false;
  elem("refresh").onclick = () => sync();
  elem("artist").textContent = "Выбери музыку в библиотеке";
  elem("clear").title = "Убрать файлы телефона";
  elem("files").textContent = "Файлы";
  const local = new Map(),
    remote = new Set();
  let onTrack;
  function status(text) {
    elem("notice").textContent = text;
    elem("notice").hidden = !text;
  }
  const key = location.hash.slice(1);
  if (key) history.replaceState(null, "", location.pathname);
  const paired = key
    ? fetch("/pair", {
        method: "POST",
        headers: { Authorization: "Bearer " + key },
      })
        .then((r) => r.ok)
        .catch(() => false)
    : Promise.resolve(true);
  async function sync() {
    await paired;
    try {
      const r = await fetch("/tracks", { cache: "no-store" });
      if (!r.ok) throw Error();
      for (const t of await r.json()) {
        if (remote.has(t.id)) continue;
        remote.add(t.id);
        onTrack({ ...t, src: "/audio/" + t.id });
      }
      counts();
    } catch {
      status(
        "Для доступа к ПК открой свежую ссылку из QR-кода. Файлы телефона доступны в этой вкладке.",
      );
    }
  }
  async function importFiles() {
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = true;
    input.accept = "audio/*,.mp3,.flac,.wav,.m4a,.ogg,.opus,.aac";
    const chosen = await new Promise((resolve) => {
      input.onchange = () => resolve(Array.from(input.files));
      input.oncancel = () => resolve([]);
      input.click();
    });
    if (!chosen.length) return;
    const tags = await import("./tags.js").catch(() => null);
    for (const file of chosen) {
      const id = "file-" + local.size;
      let title = file.name.replace(/\.[^.]+$/, ""),
        artist = "На телефоне",
        duration,
        cover;
      try {
        if (tags) {
          const { common, format } = await tags.parseBlob(file);
          title = common.title || title;
          artist = common.artist || artist;
          duration = format.duration;
          const picture = tags.selectCover(common.picture || []);
          if (picture)
            cover = URL.createObjectURL(
              new Blob([picture.data], { type: picture.format }),
            );
        }
      } catch {
        /* The audio element can still play files without readable tags. */
      }
      local.set(id, cover);
      onTrack({ id, src: URL.createObjectURL(file), title, artist, duration });
    }
    counts();
  }
  function counts() {
    status("На ПК · " + remote.size + "   /   В этой вкладке · " + local.size);
  }
  window.desk = {
    mobile: true,
    command: () => {},
    sticker: () => fetch("/art.svg").then((r) => r.text()),
    listen: (fn) => {
      onTrack = fn;
    },
    async load(mode) {
      if (mode === "clear") {
        for (const cover of local.values())
          if (cover) URL.revokeObjectURL(cover);
        local.clear();
        counts();
        return;
      }
      if (mode === "files") return importFiles();
      await sync();
    },
    async cover(id, thumb) {
      if (local.has(id)) return local.get(id);
      const r = await fetch((thumb ? "/thumb/" : "/cover/") + id);
      return r.ok ? r.json() : null;
    },
  };
}
