// Standalone HTTPS build. No LAN, Google credentials or remote library.
(() => {
  const el = (id) => document.getElementById(id);
  const body = document.body;
  body.classList.add("mobile", "offline");
  el("search").placeholder = "Поиск";
  el("files").textContent = "Файлы";
  el("artist").textContent = "Добавь музыку из «Файлов»";
  document.querySelector("dialog p").textContent =
    "Смахни обложку, чтобы переключить трек.";
  el("clear").hidden = true;
  el("phone").hidden = true;
  el("exportFolder").hidden = true;
  el("refresh").hidden = true;
  el("files").title = "Добавить музыку с устройства или из Google Drive";
  function button(id, title, icon, parent) {
    const b = document.createElement("button");
    b.id = id;
    b.title = title;
    b.setAttribute("aria-label", title);
    if (icon) b.dataset.i = icon;
    parent.append(b);
    return b;
  }
  const actions = document.querySelector(".sources");
  const all = button("allSongs", "Все треки", "", actions);
  all.textContent = "Все";
  const fav = button("liked", "Избранное", "heart", actions);
  fav.textContent = "Избранное";
  const playlists = button("playlists", "Плейлисты", "list-music", actions);
  playlists.textContent = "Плейлисты";
  document.querySelector(".foot").append(el("cloud"));
  const help = button(
    "how",
    "Установка и Google Drive",
    "circle-help",
    document.querySelector(".foot"),
  );
  const menu = button("songMenu", "Действия с треком", "ellipsis", el("info"));
  const heart = button("heart", "В избранное", "heart", el("info"));
  const info = document.createElement("dialog");
  info.className = "sheet";
  body.append(info);
  function sheet(title) {
    info.replaceChildren();
    const heading = document.createElement("section");
    const h = document.createElement("h2");
    h.textContent = title;
    heading.append(h);
    const close = button("sheetClose", "Закрыть", "x", heading);
    icon(close, "x");
    close.onclick = () => info.close();
    info.append(heading);
    if (!info.open) info.showModal();
  }
  function line(text) {
    const p = document.createElement("p");
    p.textContent = text;
    info.append(p);
  }
  function option(title, fn, ico) {
    const b = document.createElement("button");
    if (ico) {
      b.dataset.i = ico;
      icon(b, ico);
    }
    b.textContent = title;
    b.onclick = fn;
    info.append(b);
    return b;
  }
  const notice = el("notice");
  function status(text) {
    notice.textContent = text;
    notice.hidden = !text;
  }
  const installed =
    window.navigator.standalone ||
    matchMedia("(display-mode: standalone)").matches;
  const ios =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (ios && !installed) {
    document.querySelector("h1").textContent = "Установи Flipbeat";
    el("artist").textContent = "Поделиться → На экран Домой";
  }
  let ready = false;
  let db,
    onTrack,
    selection = "all",
    lastMessage = "";
  const records = new Map();
  let groups = JSON.parse(localStorage.getItem("fb-groups") || "[]");
  const likes = new Set(JSON.parse(localStorage.getItem("fb-likes") || "[]"));
  function saveLists() {
    localStorage.setItem("fb-groups", JSON.stringify(groups));
    localStorage.setItem("fb-likes", JSON.stringify([...likes]));
  }
  function summary() {
    const size = [...records.values()].reduce((n, t) => n + t.size, 0);
    const total =
      size >= 1e9
        ? (size / 1e9).toFixed(1) + " ГБ"
        : Math.ceil(size / 1e6) + " МБ";
    if (!records.size && ios && !installed)
      return status(
        "Сначала добавь Flipbeat на экран «Домой» через меню «Поделиться». Открой с иконки и добавь музыку.",
      );
    status(
      lastMessage ||
        (!ready
          ? "Подготовка к офлайн-работе…"
          : records.size
            ? "На устройстве · " + total + "  ·  Доступно офлайн"
            : "Офлайн-плеер готов. Выбери музыку на устройстве или в Google Drive."),
    );
  }
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker
      .register("./sw.js", { scope: "./", updateViaCache: "none" })
      .then(async (reg) => {
        const installing = reg.installing;
        installing?.addEventListener("statechange", () => {
          if (installing.state === "redundant" && !ready)
            status(
              "Не удалось сохранить плеер. Открой с интернетом и обнови страницу.",
            );
        });
        await navigator.serviceWorker.ready;
        ready = true;
        summary();
      })
      .catch(() =>
        status(
          "Не удалось сохранить плеер для работы офлайн. Проверь подключение и обнови страницу.",
        ),
      );
  } else lastMessage = "Офлайн-запуск недоступен в этом браузере.";
  function availability() {
    el("cloud").disabled = !navigator.onLine;
    el("cloud").title = navigator.onLine ? "SoundCloud" : "Нужен интернет";
  }
  addEventListener("online", availability);
  addEventListener("offline", availability);
  availability();
  help.onclick = () => {
    sheet("Музыка офлайн");
    line(
      "В Safari нажми «Поделиться» → «На экран Домой». Открой Flipbeat с иконки перед первым импортом. Вкладка и установленный плеер могут хранить разные библиотеки.",
    );
    line(
      "На ПК выгрузи музыку в папку Google Drive и дождись синхронизации. На iPhone установи Google Drive, войди в тот же аккаунт и включи его в «Файлах» → «Обзор» → «…» → «Изменить».",
    );
    line(
      "Нажми «Файлы». Если iPhone покажет меню, выбери «Выбрать файлы». Отметь треки и дождись импорта. Для новых песен повтори выбор. Совпадающие файлы пропускаются.",
    );
    line(
      "Музыка хранится на устройстве. Сохрани оригиналы на случай удаления веб-приложения, очистки данных или нехватки памяти. SoundCloud требует интернет.",
    );
    option(
      "Добавить музыку",
      () => {
        info.close();
        el("files").click();
      },
      "plus",
    );
  };
  function selected(t) {
    if (selection === "all") return true;
    if (selection === "likes") return likes.has(t.id);
    return groups.find((g) => g.id === selection)?.ids.includes(t.id) ?? false;
  }
  function change(id) {
    selection = id;
    all.classList.toggle("selected", id === "all");
    fav.classList.toggle("selected", id === "likes");
    const g = groups.find((g) => g.id === id);
    playlists.classList.toggle("selected", !!g);
    playlists.textContent = g?.name || "Плейлисты";
    el("search").value = "";
    el("search").oninput();
  }
  all.onclick = () => change("all");
  fav.onclick = () => change("likes");
  function newGroup(t) {
    const name = prompt("Название плейлиста")?.trim();
    if (!name) return;
    const g = { name, id: crypto.randomUUID(), ids: t ? [t.id] : [] };
    groups.push(g);
    saveLists();
    info.close();
    if (!t) {
      change("all");
      status("Добавляй треки через «…» в плеере.");
    }
  }
  playlists.onclick = () => {
    sheet("Плейлисты");
    option("Создать плейлист", () => newGroup(), "plus");
    for (const g of groups)
      option(
        g.name + " · " + g.ids.length,
        () => {
          change(g.id);
          info.close();
        },
        "list-music",
      );
    const active = groups.find((g) => g.id === selection);
    if (active)
      option(
        "Удалить этот плейлист",
        () => {
          if (
            !confirm(
              "Удалить «" + active.name + "»? Треки останутся на устройстве.",
            )
          )
            return;
          groups = groups.filter((g) => g !== active);
          saveLists();
          change("all");
          info.close();
        },
        "trash-2",
      );
  };
  function updateHeart(t) {
    menu.hidden = heart.hidden = !t;
    el("add").hidden = !!t;
    heart.setAttribute("aria-pressed", String(!!t && likes.has(t.id)));
    heart.setAttribute(
      "aria-label",
      t && likes.has(t.id) ? "Убрать из избранного" : "В избранное",
    );
  }
  updateHeart(null);
  heart.onclick = () => {
    const t = tracks[current];
    if (!t) return;
    if (likes.has(t.id)) likes.delete(t.id);
    else likes.add(t.id);
    saveLists();
    updateHeart(t);
    el("search").oninput();
  };
  menu.onclick = () => {
    const t = tracks[current];
    if (!t) return;
    sheet(t.title);
    option("Редактировать теги", () => editTrack(t), "pencil");
    option("В новый плейлист", () => newGroup(t), "plus");
    for (const g of groups) {
      const added = g.ids.includes(t.id);
      option(
        (added ? "Убрать из «" : "Добавить в «") + g.name + "»",
        () => {
          if (added) g.ids = g.ids.filter((id) => id !== t.id);
          else g.ids.push(t.id);
          saveLists();
          el("search").oninput();
          info.close();
        },
        added ? "check" : "plus",
      );
    }
    option(
      "Удалить с устройства",
      async () => {
        if (
          busy ||
          !confirm(
            "Удалить локальную копию «" + t.title + "»? Оригинал сохранится.",
          )
        )
          return;
        try {
          await write("delete", t.id);
        } catch {
          alert("Не удалось удалить трек");
          return;
        }
        likes.delete(t.id);
        for (const g of groups) g.ids = g.ids.filter((id) => id !== t.id);
        saveLists();
        localStorage.removeItem("sticker-" + t.id);
        info.close();
        location.reload();
      },
      "trash-2",
    ).className = "danger";
  };
  // Keep the catalog lightweight. Audio is read one track at a time.
  const stores = ["tracks", "audio", "covers"];
  function open() {
    return new Promise((resolve, reject) => {
      const r = indexedDB.open("flipbeat-library", 1);
      r.onupgradeneeded = () => {
        for (const name of stores) r.result.createObjectStore(name);
      };
      r.onsuccess = () => {
        db = r.result;
        db.onversionchange = () => db.close();
        resolve();
      };
      r.onerror = () => reject(r.error);
    });
  }
  function write(method, item, bytes, picture) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(stores, "readwrite");
      if (method === "delete") {
        for (const store of stores) tx.objectStore(store).delete(item);
      } else {
        tx.objectStore("tracks").add(item, item.id);
        tx.objectStore("audio").add(bytes, item.id);
        if (picture) tx.objectStore("covers").add(picture, item.id);
      }
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
    });
  }
  let pendingAudio;
  function read(store, id, playback = false) {
    return new Promise((resolve, reject) => {
      // A second swipe supersedes any unfinished audio read. Keep artwork
      // requests and imports independent, and release the large result promptly.
      if (playback && pendingAudio?.readyState === "pending")
        pendingAudio.transaction.abort();
      const r = db.transaction(store).objectStore(store).get(id);
      if (playback) pendingAudio = r;
      r.onsuccess = r.onerror = () => {
        if (pendingAudio === r) pendingAudio = null;
        if (r.error) reject(r.error);
        else resolve(r.result);
      };
    });
  }
  let reader,
    waiting,
    token = 0,
    ahead;
  function readFile(id) {
    const type = records.get(id).type;
    if (reader === undefined) {
      try {
        reader = new Worker("./reader.js");
        reader.onmessage = ({ data }) => {
          if (data.token === token) {
            waiting?.(data.file);
            waiting = null;
          }
        };
        reader.onerror = () => {
          reader?.terminate();
          reader = null;
          waiting?.();
          waiting = null;
        };
      } catch {
        reader = null;
      }
    }
    if (!reader)
      return read("audio", id, true).then(
        (bytes) => bytes && new Blob([bytes], { type }),
      );
    waiting?.();
    return new Promise((resolve) => {
      waiting = resolve;
      reader.postMessage({ id, type, token: ++token });
    });
  }
  function preload(t) {
    if (
      !t ||
      t === tracks[current] ||
      t.id === ahead?.id ||
      waiting ||
      pendingAudio ||
      records.get(t.id).size > 64 * 1024 * 1024 ||
      document.hidden
    )
      return;
    ahead = { id: t.id, file: readFile(t.id) };
  }
  async function source(id) {
    const cached = ahead?.id === id ? ahead.file : null;
    ahead = null;
    const request = cached || readFile(id);
    const n = token;
    let file = await request;
    if (!file && n === token) {
      const bytes = await read("audio", id, true);
      if (bytes) file = new Blob([bytes], { type: records.get(id).type });
    }
    if (!file) throw Error("Missing audio");
    return URL.createObjectURL(file);
  }
  async function preview(file, size) {
    let bitmap;
    try {
      bitmap = await createImageBitmap(file);
      const ratio = size / Math.max(bitmap.width, bitmap.height);
      if (ratio >= 1) return file;
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
      canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
      canvas
        .getContext("2d")
        .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      return await new Promise((resolve) =>
        canvas.toBlob((b) => resolve(b || file), "image/jpeg", 0.91),
      );
    } catch {
      return file;
    } finally {
      bitmap?.close();
    }
  }
  async function cover(id, small = false) {
    const record = records.get(id);
    if (!record?.pictureType) return;
    const key = small ? "thumb" : "url";
    if (!record[key])
      record[key] = read("covers", id).then(async (bytes) => {
        const file = new Blob([bytes], { type: record.pictureType });
        return URL.createObjectURL(await preview(file, small ? 240 : 1080));
      });
    return record[key];
  }
  function add(record) {
    const { id, artist, title, duration, album, genre, created } = record;
    if (records.has(id)) return;
    records.set(id, record);
    onTrack({ id, artist, title, duration, album, genre, created, src: "" });
  }
  function libraryTags(common) {
    return {
      album: common.album?.trim() || "",
      genre: common.genres?.find((g) => g.trim())?.trim() || "",
    };
  }

  // Older libraries only saved artist and title. Update just the catalog,
  // never the audio, cached object URLs, artwork, or a deleted record.
  async function editTrack(t) {
    sheet("Теги трека");
    const fields = {};
    for (const [key, title] of Object.entries({
      title: "Название",
      artist: "Исполнитель",
      album: "Альбом",
      genre: "Жанр",
    })) {
      const l = document.createElement("label");
      l.textContent = title;
      const input = (fields[key] = document.createElement("input"));
      input.value = t[key] || "";
      input.maxLength = 240;
      l.append(input);
      info.append(l);
    }
    const picker = document.createElement("input");
    picker.type = "file";
    picker.accept = "image/*";
    picker.hidden = true;
    info.append(picker);
    const pick = option("Выбрать обложку", () => picker.click(), "plus");
    picker.onchange = () =>
      (pick.textContent = picker.files[0]?.name || "Выбрать обложку");
    line("Изменения сохраняются только в Flipbeat.");
    const save = option(
      "Сохранить",
      async () => {
        const tags = Object.fromEntries(
          Object.entries(fields).map(([k, v]) => [k, v.value.trim()]),
        );
        if (!tags.title || !tags.artist)
          return alert("Заполни название и исполнителя");
        save.disabled = true;
        try {
          const img = picker.files[0];
          let picture;
          if (img) {
            const check = await createImageBitmap(img);
            check.close();
            const file = await preview(img, 1080);
            tags.pictureType = file.type;
            picture = new Uint8Array(await file.arrayBuffer());
          }
          await saveTags(t.id, tags, picture);
          Object.assign(t, tags);
          const record = records.get(t.id);
          Object.assign(record, tags);
          t.row.querySelector("b").textContent = t.title;
          t.row.title = t.title + " · " + t.artist;
          if (img) {
            for (const key of ["url", "thumb"]) {
              record[key]?.then((url) => URL.revokeObjectURL(url));
              delete record[key];
            }
            prepared.delete(t);
            t.row.querySelector("img").src = await cover(t.id, true);
          }
          if (tracks[current] === t) {
            document.querySelector("h1").textContent = t.title;
            el("artist").textContent = t.artist;
            if (img) switchCard(t, 0, "x", null);
            else media(t, art.src);
          }
          reorder();
          el("search").oninput();
          info.close();
        } catch {
          save.disabled = false;
          alert("Не удалось сохранить. Проверь обложку и свободное место.");
        }
      },
      "check",
    );
    save.className = "saveTags";
  }
  function saveTags(id, tags, picture) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(
        picture ? ["tracks", "covers"] : ["tracks"],
        "readwrite",
      );
      const store = tx.objectStore("tracks");
      const request = store.get(id);
      request.onsuccess = () => {
        if (request.result) {
          store.put({ ...request.result, ...tags }, id);
          if (picture) tx.objectStore("covers").put(picture, id);
        }
      };
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
    });
  }
  let scanning = false;
  const needsTags = () => sortKey === "album" || sortKey === "genre";
  async function scanTags() {
    if (scanning || !needsTags()) return;
    const missing = tracks.filter((t) => t.genre === undefined);
    if (!missing.length) return;
    scanning = true;
    let failed = 0;
    try {
      const { parseBlob } = await import("./tags.js");
      for (const [i, track] of missing.entries()) {
        if (!needsTags()) break;
        // Yield between reads and give imports and playback priority.
        do {
          await new Promise((r) => setTimeout(r, busy || gesture ? 150 : 35));
        } while (busy || gesture || pendingAudio || waiting || document.hidden);
        if (!needsTags()) break;
        status("Читаю теги · " + (i + 1) + " из " + missing.length);
        try {
          const { id } = track;
          const bytes = await read("audio", id);
          if (!bytes) throw Error("Missing audio");
          const file = new Blob([bytes], { type: records.get(id).type });
          const { common } = await parseBlob(file, { skipCovers: true });
          const tags = libraryTags(common);
          if (track.genre !== undefined) continue;
          await saveTags(id, tags);
          Object.assign(track, tags);
        } catch {
          failed++;
        }
      }
    } catch {
      failed = missing.length;
    } finally {
      scanning = false;
      if (needsTags()) {
        while (gesture) await new Promise((r) => setTimeout(r, 100));
        reorder();
      }
      if (failed && needsTags())
        status("Не удалось прочитать теги · " + failed);
      else summary();
    }
  }
  const sortFields = new Map([
    ["created", "Дата добавления"],
    ["title", "Название"],
    ["artist", "Исполнитель"],
    ["genre", "Жанр"],
    ["album", "Альбом"],
    ["duration", "Длительность"],
  ]);
  const collator = new Intl.Collator("ru", {
    numeric: true,
    sensitivity: "base",
  });
  const sortButton = button(
    "sort",
    "Сортировка",
    "arrow-down-up",
    document.querySelector(".views"),
  );
  sortButton.parentElement.prepend(sortButton);
  let sortKey = localStorage.getItem("fb-sort");
  if (!sortFields.has(sortKey)) sortKey = "created";
  let descending = localStorage.getItem("fb-desc") === "true";
  function reorder() {
    const active = tracks[current];
    const compare = collator.compare;
    const sign = descending ? -1 : 1;
    tracks.sort((a, b) => {
      const left = a[sortKey],
        right = b[sortKey];
      // Keep missing fields at the end in both directions.
      if (!!left !== !!right) return left ? -1 : 1;
      const delta = !left
        ? 0
        : typeof left === "number"
          ? left - right
          : compare(left, right);
      return (
        sign * delta || compare(a.artist, b.artist) || compare(a.title, b.title)
      );
    });
    current = tracks.indexOf(active);
    const rows = document.createDocumentFragment();
    for (const t of tracks) {
      const tag =
        sortKey === "genre"
          ? t.genre || "Без жанра"
          : sortKey === "album"
            ? t.album || "Без альбома"
            : "";
      t.row.querySelector("small").textContent = tag
        ? tag + " · " + t.artist
        : t.artist;
      rows.append(t.row);
    }
    el("list").append(rows);
    warmNeighbours();
  }
  function directions() {
    if (sortKey === "created") return ["Сначала старые", "Сначала новые"];
    if (sortKey === "duration") return ["Сначала короче", "Сначала длиннее"];
    return ["От А до Я", "От Я до А"];
  }
  function sortLibrary() {
    const label =
      "Сортировка · " +
      sortFields.get(sortKey) +
      " · " +
      directions()[+descending];
    sortButton.title = label;
    sortButton.setAttribute("aria-label", label);
    sortButton.classList.toggle("sorted", sortKey !== "created" || descending);
    reorder();
    void scanTags();
  }
  function setSort(key, reverse) {
    sortKey = localStorage["fb-sort"] = key;
    descending = reverse;
    localStorage["fb-desc"] = String(reverse);
    sortLibrary();
    el("list").scrollTop = 0;
  }
  sortButton.onclick = () => {
    sheet("Сортировка");
    const order = document.createElement("section");
    order.className = "order";
    info.append(order);
    directions().forEach((name, i) => {
      const b = button("direction" + i, name, "", order);
      b.textContent = name;
      b.setAttribute("aria-pressed", String(descending === !!i));
      b.onclick = () => {
        setSort(sortKey, !!i);
        info.close();
      };
    });
    for (const [key, name] of sortFields) {
      const b = option(
        name,
        () => {
          setSort(key, descending);
          info.close();
        },
        key === sortKey ? "check" : "",
      );
      b.setAttribute("aria-pressed", String(key === sortKey));
    }
  };
  function restore() {
    return new Promise((resolve, reject) => {
      const tx = db.transaction("tracks");
      const request = tx.objectStore("tracks").openCursor();
      const saved = [];
      request.onsuccess = () => {
        const cur = request.result;
        if (cur) {
          saved.push(cur.value);
          cur.continue();
        }
      };
      tx.oncomplete = () => {
        try {
          const previous = localStorage.getItem("fb-last");
          saved.sort((a, b) => a.created - b.created);
          for (const record of saved) add(record);
          const index = tracks.findIndex((t) => t.id === previous);
          if (index > 0) choose(index, false);
          resolve();
        } catch (e) {
          reject(e);
        }
      };
      tx.onabort = () => reject(tx.error);
    });
  }
  const extensions = {
    mp3: "audio/mpeg",
    m4a: "audio/mp4",
    aac: "audio/aac",
    wav: "audio/wav",
    ogg: "audio/ogg",
    flac: "audio/flac",
    opus: "audio/ogg",
    webm: "audio/webm",
    aif: "audio/aiff",
    aiff: "audio/aiff",
  };
  async function importFiles(files) {
    navigator.storage?.persist?.().catch(() => {});
    library(true);
    change("all");
    const tags = await import("./tags.js").catch(() => null);
    let added = 0,
      skipped = 0,
      errors = 0,
      quota = false;
    for (const [i, f] of files.entries()) {
      status("Сохраняю на устройстве · " + (i + 1) + " из " + files.length);
      try {
        const ext = f.name.split(".").pop().toLowerCase();
        const type = Object.hasOwn(extensions, ext)
          ? extensions[ext]
          : f.type === "audio/x-flac"
            ? "audio/flac"
            : f.type;
        // A provider can supply a blank MIME type, and Safari's codec hint
        // isn't authoritative. Give native FLAC playback a chance.
        if (
          !type.startsWith("audio/") ||
          (type !== "audio/flac" &&
            !document.createElement("audio").canPlayType(type))
        ) {
          errors++;
          continue;
        }
        const bytes = await f.arrayBuffer();
        if (!bytes.byteLength) {
          errors++;
          continue;
        }
        const hash = await crypto.subtle.digest("SHA-256", bytes);
        const id = Array.from(new Uint8Array(hash), (v) =>
          v.toString(16).padStart(2, "0"),
        ).join("");
        if (records.has(id)) {
          skipped++;
          continue;
        }
        const file = new Blob([bytes], { type });
        let picture;
        const item = {
          id,
          type,
          size: file.size,
          title: f.name.replace(/\.[^.]+$/, ""),
          artist: "Неизвестный исполнитель",
          created: Date.now(),
        };
        try {
          if (tags) {
            const { common, format } = await tags.parseBlob(file);
            item.title = common.title || item.title;
            item.artist = common.artist || item.artist;
            item.duration = format.duration;
            Object.assign(item, libraryTags(common));
            const pic = tags.selectCover(common.picture || []);
            if (pic) {
              picture = new Uint8Array(pic.data);
              item.pictureType = pic.format;
            }
          }
        } catch {}
        await write("add", item, bytes, picture);
        add(item);
        added++;
      } catch (e) {
        if (e.name === "QuotaExceededError") {
          quota = true;
          break;
        }
        if (e.name === "ConstraintError") skipped++;
        else errors++;
      }
    }
    lastMessage =
      "Добавлено · " +
      added +
      (skipped ? "   Повторов · " + skipped : "") +
      (errors ? "   Не прочитано · " + errors : "") +
      (quota ? "   Закончилось место" : "");
    summary();
    setTimeout(() => {
      lastMessage = "";
      summary();
    }, 7000);
  }
  function media(t, src) {
    if (!("mediaSession" in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: t.title,
        album: t.album || "Flipbeat",
        artist: t.artist,
        artwork: [
          {
            src:
              src === t.sticker ? new URL("icon.png", location.href).href : src,
          },
        ],
      });
    } catch {}
  }
  function updatePosition() {
    if (!navigator.mediaSession?.setPositionState) return;
    const { duration, currentTime, playbackRate } = audio;
    try {
      if (Number.isFinite(duration) && duration > 0)
        navigator.mediaSession.setPositionState({
          duration,
          playbackRate,
          position: Math.max(0, Math.min(duration, currentTime)),
        });
      else navigator.mediaSession.setPositionState();
    } catch {}
  }
  function session(playing) {
    if (!("mediaSession" in navigator)) return;
    const t = tracks[current];
    if (playing && t) media(t, art.src);
    updatePosition();
    try {
      navigator.mediaSession.playbackState = playing ? "playing" : "paused";
    } catch {}
  }
  function setupMedia() {
    try {
      if (navigator.audioSession) navigator.audioSession.type = "playback";
    } catch {}
    document.addEventListener("visibilitychange", () => {
      if (!audio.paused) session(true);
    });
    if (!("mediaSession" in navigator)) return;
    for (const [key, fn] of Object.entries({
      play: () => {
        desk.wakeAudio?.();
        resume();
      },
      pause: () => audio.pause(),
      previoustrack: () => step(-1),
      nexttrack: () => step(1),
      seekto: (e) => {
        commitSeek(e.seekTime);
      },
    })) {
      try {
        navigator.mediaSession.setActionHandler(key, fn);
      } catch {}
    }
  }
  window.desk = {
    sheet,
    option,
    line,
    info,
    mobile: true,
    command: () => {},
    selected,
    media,
    session,
    updatePosition,
    playing(t) {
      updateHeart(t);
      localStorage.setItem("fb-last", t.id);
    },
    listen(fn) {
      onTrack = fn;
    },
    sticker: () => fetch("./art.svg").then((r) => r.text()),
    hasArtwork: (id) => !!records.get(id)?.pictureType,
    cover,
    source,
    preload,
    async load(mode, files) {
      if (mode === "files") {
        await importFiles(files);
        sortLibrary();
        return;
      }
      if (mode) return;
      change("all");
      setupMedia();
      try {
        await open();
        await restore();
        sortLibrary();
        summary();
      } catch {
        lastMessage =
          "Не удалось открыть хранилище. Проверь свободное место и разрешения сайта.";
        status(lastMessage);
      }
    },
  };
})();
