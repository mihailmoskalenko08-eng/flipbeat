// Local media only. SoundCloud plays in its own cross-origin iframe.
(() => {
  const bands = [60, 180, 500, 1500, 4000, 12000];
  const presets = {
    flat: ["Ровно", [0, 0, 0, 0, 0, 0]],
    bass: ["Бас +", [6, 4, 0, -1, 0, 1]],
    vocal: ["Вокал", [-3, -2, 1, 4, 3, 0]],
    rock: ["Рок", [4, 2, -2, 0, 3, 4]],
    hiphop: ["Хип-хоп", [5, 3, -1, 1, 2, 1]],
    electro: ["Электро", [5, 1, -2, 0, 3, 5]],
    soft: ["Мягкий", [2, 2, 1, 0, -2, -4]],
    acoustic: ["Акустика", [1, 0, 2, 3, 1, 2]],
    custom: ["Свой", bands.map(() => 0)],
  };
  let enabled = false,
    preset = "flat";
  try {
    const saved = JSON.parse(localStorage.getItem("fb-eq"));
    if (saved && Object.hasOwn(presets, saved.preset)) {
      preset = saved.preset;
      enabled = saved.enabled === true;
      if (
        Array.isArray(saved.custom) &&
        saved.custom.length === bands.length &&
        saved.custom.every((v) => Number.isInteger(v) && Math.abs(v) <= 12)
      )
        presets.custom[1] = saved.custom;
    }
  } catch {}
  $("settings").title = "Настройки";
  panel.querySelector("h2").textContent = "Настройки";
  const open = document.createElement("button");
  open.id = "openEq";
  open.dataset.i = "audio-lines";
  icon(open, open.dataset.i);
  open.innerHTML = 'Эквалайзер<small></small><span aria-hidden="true">›</span>';
  panel.querySelector("section").after(open);
  const eq = document.createElement("dialog");
  eq.id = "eq";
  eq.setAttribute("aria-labelledby", "eqTitle");
  eq.innerHTML = `
    <section>
      <button id="eqBack" data-i="arrow-left" aria-label="Назад к настройкам"></button>
      <h2 id="eqTitle">Эквалайзер</h2>
      <button id="eqClose" data-i="x" aria-label="Закрыть"></button>
    </section>
    <section class="eqState">
      <strong id="eqState"></strong>
      <button id="eqToggle" role="switch" aria-label="Эквалайзер"></button>
    </section>
    <div id="presets" role="group" aria-label="Пресеты"></div>
    <section class="eqScale"><span>Усиление, дБ</span>
      <button id="eqReset" data-i="rotate-ccw">Сбросить</button>
    </section>
    <div id="bands"></div>
    <p id="eqNote" role="status"></p>`;
  document.body.append(eq);
  eq.querySelectorAll("[data-i]").forEach((b) => icon(b, b.dataset.i));
  open.onclick = () => {
    panel.close();
    eq.showModal();
  };
  $("eqBack").onclick = () => {
    eq.close();
    panel.showModal();
  };
  $("eqClose").onclick = () => eq.close();

  const { sheet, option, line, info } = desk;
  panel.classList.add("settingsPanel");
  const bg = $("bg");
  bg.add(new Option("Живой · светлый", "motion"));
  bg.add(new Option("Живой · мягкий", "soft"));
  if (["yes", "motion", "soft"].includes(localStorage["fb-motion"])) {
    bg.value = localStorage["fb-motion"] === "soft" ? "soft" : "motion";
    bg.onchange();
  }
  // Pair each sticker with neighbouring hues, avoiding harsh red/blue pairs.
  const companions = [
    [6, 4],
    [4, 6],
    [3, 5],
    [2, 4],
    [3, 6],
    [2, 7],
    [0, 1],
    [5, 0],
  ];
  const hues = palette.map((hex) =>
    [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)),
  );
  function livePalette(rgb) {
    const back = $("back");
    const prior = back.querySelector(".cloud:last-child");
    if (!["motion", "soft"].includes(body.dataset.bg)) {
      back.querySelectorAll(".cloud").forEach((el) => el.remove());
      return;
    }
    let index = palette.indexOf(tracks[current]?.color);
    if (rgb && Math.max(...rgb) - Math.min(...rgb) > 18) {
      // Compare colour direction independently of brightness.
      const normal = (v) => {
        const d = v.map((x) => x - Math.min(...v));
        return d.map((x) => x / Math.hypot(...d));
      };
      const target = normal(rgb);
      const scores = hues.map((v) =>
        normal(v).reduce((sum, x, i) => sum + x * target[i], 0),
      );
      index = scores.indexOf(Math.max(...scores));
    }
    if (index < 0) index = 0;
    if (prior?.dataset.tint === palette[index]) return;
    const cloud = document.createElement("div");
    cloud.className = "cloud";
    cloud.dataset.tint = palette[index];
    const [second, third] = companions[index];
    cloud.style.setProperty("--mist", palette[index]);
    cloud.style.setProperty("--glow", palette[second]);
    cloud.style.setProperty("--bloom", palette[third]);
    back.append(cloud);

    if (!reduced.matches)
      for (const a of cloud.getAnimations({ subtree: true }))
        if (a.animationName) a.startTime = 0;
    if (!prior) return;
    for (const old of back.querySelectorAll(".cloud"))
      if (old !== cloud && old !== prior) old.remove();
    if (reduced.matches) {
      prior.remove();
      return;
    }
    cloud.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 680,
      easing: "ease-in-out",
    }).onfinish = () => prior.remove();
  }
  desk.livePalette = livePalette;
  livePalette();
  bg.addEventListener("change", () => {
    localStorage["fb-motion"] = bg.value;
    if (art.naturalWidth) tint();
    else livePalette();
  });
  function setting(id, title, name, handler) {
    const b = document.createElement("button");
    b.id = id;
    b.className = "setting";
    b.dataset.i = name;
    icon(b, name);
    b.textContent = title;
    const state = document.createElement("small");
    b.append(state);
    panel.querySelector("p").before(b);
    b.onclick = handler;
    return state;
  }
  let normalize = localStorage["fb-normalize"] === "true",
    cross = localStorage["fb-cross"] === "true";
  function toggle(b, value) {
    b.textContent = value ? "Вкл." : "Выкл.";
    b.parentNode.setAttribute("aria-pressed", String(value));
  }
  const normState = setting(
    "normalize",
    "Нормализация громкости",
    "audio-waveform",
    () => {
      normalize = !normalize;
      localStorage["fb-normalize"] = normalize;
      toggle(normState, normalize);
      wake();
      if (!normalize) normalGain(1);
    },
  );
  const crossState = setting("cross", "Crossfade · 4 с", "blend", () => {
    cross = !cross;
    localStorage["fb-cross"] = cross;
    toggle(crossState, cross);
    wake();
    failedAt = -1;
    if (!cross) stopMix();
  });
  toggle(normState, normalize);
  toggle(crossState, cross);
  let deadline = Number(localStorage["fb-sleep"]) || 0;
  const timer = setting("sleep", "Таймер сна", "moon", () => {
    panel.close();
    sheet("Таймер сна");
    for (const minutes of [5, 15, 30, 45, 60, 90]) {
      option(minutes + " мин", () => setSleep(minutes));
    }
    option("Выключить", () => setSleep(0));
  });
  function setSleep(minutes) {
    deadline = minutes ? Date.now() + minutes * 60000 : 0;
    localStorage["fb-sleep"] = deadline;
    info.close();
    sleepDue();
  }
  function sleepDue() {
    const left = Math.ceil((deadline - Date.now()) / 1000);
    const text = left > 0 ? time(left) : "Выкл.";
    if (timer.textContent !== text) timer.textContent = text;
    if (!deadline || left > 0) return false;
    desk.sleepRevision = revision;
    deadline = 0;
    localStorage.removeItem("fb-sleep");
    stopMix();
    audio.pause();
    $("stream").close();
    return true;
  }
  desk.sleepDue = sleepDue;
  setInterval(sleepDue, 1000);
  document.addEventListener("visibilitychange", sleepDue);
  const stats = JSON.parse(localStorage["fb-stats"] || "{}");
  let stamp = 0,
    position = 0,
    playingId,
    dirty = false;
  function saveStats() {
    if (dirty) {
      localStorage["fb-stats"] = JSON.stringify(stats);
      dirty = false;
    }
  }
  setInterval(saveStats, 10000);
  addEventListener("pagehide", saveStats);
  document.addEventListener("visibilitychange", saveStats);
  function trackTime() {
    const now = performance.now(),
      p = audio.currentTime,
      id = tracks[current]?.id;
    const d = p - position;
    if (
      id &&
      id === playingId &&
      d > 0 &&
      d <= (now - stamp) / 1000 + 0.3 &&
      !audio.seeking
    ) {
      stats[id] = (stats[id] || 0) + d;
      dirty = true;
    }
    playingId = id;
    stamp = now;
    position = p;
  }
  const durationText = (n) =>
    Math.floor(n / 60) + " мин " + Math.floor(n % 60) + " с";
  const profile = document.createElement("div");
  profile.hidden = true;
  profile.setAttribute("role", "region");
  profile.id = "home";
  profile.setAttribute("aria-label", "Мой профиль");
  profile.innerHTML = `
    <section class="homeBar"><b>Flipbeat</b><button id="homeClose" data-i="arrow-left">К плееру</button><button id="homeSettings" aria-label="Настройки" data-i="sliders-horizontal"></button></section>
    <div id="homeBody">
    <section class="identity">
      <img id="avatar" alt="" src="icon.png">
      <b id="nick"></b><button id="editProfile" data-i="pencil" aria-label="Изменить профиль"></button>
    </section>
    <form id="profileForm" hidden>
      <input id="nickname" placeholder="Твой ник" aria-label="Ник" maxlength="28" autocomplete="off">
      <input id="photo" type="file" accept="image/*" hidden>
      <section><button id="pickPhoto" type="button">Выбрать фото</button><button id="removePhoto" type="button">Убрать фото</button></section>
      <section><button type="button" id="cancelProfile">Отмена</button><button id="saveProfile">Сохранить</button></section>
      <p>Ник и фото хранятся только на этом устройстве.</p>
    </form>
    <div id="summary">
      <div class="huge"><div id="listened"></div>в <em>музыке</em></div>
      <div id="podium"></div>
      <section class="rankTitle"><h2>Мой топ-3</h2><small id="distinct"></small></section>
      <div id="ranked"></div>
      <details id="artists"><summary><small>Чаще всего слушаю</small><b id="favoriteArtist"></b></summary><div id="topArtists"></div></details>
      <div id="mascotStage" aria-hidden="true"><div id="mascot"></div></div>
    </div></div>
    <section id="mini">
      <button id="miniTrack" class="miniSong" aria-description="Свайп влево — следующий трек, вправо — предыдущий"><img alt="" draggable="false"><span><b></b><small></small></span><i aria-hidden="true"><i></i><i></i><i></i><i></i></i></button>
    </section>`;
  body.append(profile);
  profile.querySelectorAll("[data-i]").forEach((b) => icon(b, b.dataset.i));
  const profileButton = document.createElement("button");
  profileButton.id = "profile";
  profileButton.dataset.i = "user-round";
  profileButton.title = "Профиль";
  profileButton.setAttribute("aria-label", "Профиль");
  profileButton.setAttribute("aria-controls", "home");
  profileButton.onclick = home;
  $("settings").before(profileButton);
  const portrait = new Image();
  portrait.alt = "";
  profileButton.append(portrait);
  icon(profileButton, "user-round");
  let person = JSON.parse(localStorage["fb-profile"] || "{}"),
    draft;
  function identity() {
    $("nick").textContent = person.name || "Слушатель";
    $("avatar").src = person.photo || "icon.png";
    portrait.hidden = !person.photo;
    if (person.photo) portrait.src = person.photo;
    profileButton.classList.toggle("hasPhoto", !!person.photo);
  }
  identity();
  function editing(on) {
    $("profileForm").hidden = !on;
    $("editProfile").hidden = $("summary").hidden = on;
    $("nickname").value = person.name || "";
    draft = person.photo;
    $("photo").value = "";
    identity();
  }
  $("editProfile").onclick = () => {
    editing(true);
    $("nickname").focus();
  };
  $("cancelProfile").onclick = () => editing(false);
  $("pickPhoto").onclick = () => {
    $("photo").value = "";
    $("photo").click();
  };
  $("removePhoto").onclick = () => {
    draft = null;
    $("avatar").src = "icon.png";
  };
  $("photo").onchange = async () => {
    const file = $("photo").files[0];
    if (!file) return;
    $("saveProfile").disabled = true;
    try {
      const img = await createImageBitmap(file);
      const d = Math.min(img.width, img.height),
        c = document.createElement("canvas");
      c.width = c.height = 240;
      c.getContext("2d").drawImage(
        img,
        (img.width - d) / 2,
        (img.height - d) / 2,
        d,
        d,
        0,
        0,
        240,
        240,
      );
      img.close();
      draft = c.toDataURL("image/jpeg", 0.86);
      $("avatar").src = draft;
    } catch {
      alert("Не удалось открыть фото. Выбери другое изображение.");
    } finally {
      $("saveProfile").disabled = false;
    }
  };
  $("profileForm").onsubmit = (e) => {
    e.preventDefault();
    const updated = { name: $("nickname").value.trim(), photo: draft };
    try {
      localStorage["fb-profile"] = JSON.stringify(updated);
    } catch {
      return alert("Не хватает места для сохранения профиля.");
    }
    person = updated;
    editing(false);
  };
  function closeHome() {
    settleMini();
    profile.hidden = true;
    document.querySelector("header").inert = $("layout").inert = false;
    library(false);
  }
  $("homeClose").onclick = closeHome;
  $("homeSettings").onclick = () => panel.showModal();
  desk.profileVisible = () => !profile.hidden;
  const mini = $("miniTrack");
  let drag = null,
    ignoreClick = false;
  function settleMini() {
    mini.style.transform = "";
    mini.removeAttribute("data-dragging");
    drag = null;
  }
  mini.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0 || drag) return;
    ignoreClick = false;
    $("mini")
      .querySelectorAll("[inert]")
      .forEach((el) => el.remove());
    mini.getAnimations().forEach((a) => a.cancel());
    mini.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp };
  };
  mini.onpointermove = (e) => {
    if (e.pointerId !== drag?.id) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > 8) ignoreClick = true;
    if (!drag.axis && ignoreClick)
      drag.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
    if (drag.axis === "x") {
      mini.dataset.dragging = "true";
      mini.style.transform =
        "translateX(" + Math.max(-82, Math.min(82, dx * 0.55)) + "px)";
    }
  };
  mini.onpointerup = (e) => {
    if (e.pointerId !== drag?.id) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y,
      dt = e.timeStamp - drag.t;
    const swipe =
      drag.axis !== "y" &&
      Math.abs(dx) > Math.abs(dy) * 1.2 &&
      Math.abs(dx) > (dt < 250 ? 27 : 46);
    ignoreClick = ignoreClick || Math.hypot(dx, dy) > 8;
    if (!swipe || tracks.length < 2) return settleMini();
    const direction = dx < 0 ? 1 : -1;
    const from = mini.style.transform || "translateX(0px)";
    settleMini();
    if (!reduced.matches) {
      const outgoing = mini.cloneNode(true);
      outgoing.removeAttribute("id");
      outgoing.inert = true;
      outgoing.setAttribute("aria-hidden", "true");
      mini.after(outgoing);
      const timing = { duration: 305, easing: "cubic-bezier(.22,.6,.32,1)" };
      const exit = animateSwipe(
        outgoing,
        [
          { transform: from },
          { transform: "translateX(" + -direction * 100 + "%)" },
        ],
        { ...timing, fill: "forwards" },
      );
      exit.onfinish = exit.oncancel = () => outgoing.remove();
      desk.miniFlight = animateSwipe(
        mini,
        [
          { transform: "translateX(" + direction * 100 + "%) " + from },
          { transform: "translateX(0%) translateX(0px)" },
        ],
        timing,
      );
    }
    step(direction);
    paintMini();
  };
  mini.onlostpointercapture = mini.onpointercancel = (e) => {
    if (e.pointerId === drag?.id) {
      ignoreClick = true;
      settleMini();
    }
  };
  mini.onclick = (e) => {
    if (ignoreClick && (e.detail || e.pointerType === "touch")) {
      ignoreClick = false;
      return;
    }
    $("play").click();
  };
  mini.onkeydown = (e) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      e.stopPropagation();
      step(e.key === "ArrowLeft" ? -1 : 1);
      paintMini();
    }
  };
  const mascot = $("mascot");
  // Reuse the exact cover character without its checkerboard backdrop.
  desk.sticker().then((svg) => {
    const content = svg
      .slice(svg.indexOf('<path fill="#fbb416"'))
      .replace("#fbb416", "currentColor");
    const face =
      '<svg viewBox="150 116 202 206" xmlns="http://www.w3.org/2000/svg">' +
      content;
    for (let depth = -6; depth <= 6; depth++) {
      const layer = document.createElement("div");
      layer.innerHTML = face;
      const side = Math.abs(depth) < 6;
      if (side) {
        layer.querySelector("g").remove();
        layer.querySelector("path").setAttribute("stroke", "currentColor");
        layer.className = "edge";
      }
      layer.style.transform =
        "translateZ(" +
        depth +
        "px)" +
        (depth === -6 ? " rotateY(180deg)" : "");
      mascot.append(layer);
    }
  });
  function colorMascot() {
    const options = palette.filter((c) => c !== localStorage["fb-mascot"]);
    const color = options[Math.floor(Math.random() * options.length)];
    $("mascotStage").style.color = color;
    localStorage["fb-mascot"] = color;
  }
  profile.onkeydown = (e) => {
    if (e.key === "Escape") closeHome();
    if (e.key === " " && e.target.tagName === "BUTTON") e.stopPropagation();
  };
  let miniSong, miniPaused;
  function paintMini() {
    if (profile.hidden) return;
    const t = tracks[current];
    $("mini").hidden = !t;
    if (!t) return;
    if (t !== miniSong) {
      miniSong = t;
      const btn = $("miniTrack");
      btn.querySelector("b").textContent = t.title;
      btn.querySelector("small").textContent = t.artist;
      const img = btn.querySelector("img");
      // Use the already prepared player image. Do not show the sticker for a
      // real cover just because its separate library thumbnail is still cold.
      if (!desk.hasArtwork(t.id)) img.src = t.sticker;
      else if (art.src && art.src !== t.sticker) img.src = art.src;
      else {
        img.removeAttribute("src");
        const image = new Image();
        image.onload = () => {
          if (miniSong === t) img.src = image.src;
        };
        desk
          .cover(t.id, true)
          .then((url) => {
            if (url && miniSong === t) image.src = url;
          })
          .catch(() => {
            if (miniSong === t) img.src = t.sticker;
          });
      }
    }
    if (miniPaused !== audio.paused) {
      miniPaused = audio.paused;
      mini.dataset.paused = String(miniPaused);
    }
    mini.setAttribute(
      "aria-label",
      (audio.paused ? "Продолжить" : "Пауза") +
        " · " +
        t.title +
        " · " +
        t.artist,
    );
    $("mini").style.setProperty(
      "--amount",
      ((audio.currentTime / audio.duration) * 100 || 0) + "%",
    );
  }
  function span(n) {
    return n < 3600
      ? durationText(n)
      : Math.floor(n / 3600) + " ч " + (Math.floor(n / 60) % 60) + " мин";
  }
  function trackWord(n) {
    return n % 100 >= 11 && n % 100 <= 14
      ? "треков"
      : n % 10 === 1
        ? "трек"
        : n % 10 >= 2 && n % 10 <= 4
          ? "трека"
          : "треков";
  }
  function home() {
    panel.close();
    editing(false);
    saveStats();
    const songs = tracks
      .filter((t) => stats[t.id] > 0)
      .sort((a, b) => stats[b.id] - stats[a.id]);
    const artists = new Map();
    for (const t of songs)
      artists.set(t.artist, (artists.get(t.artist) || 0) + stats[t.id]);
    const seconds = songs.reduce((s, t) => s + stats[t.id], 0);
    $("listened").textContent = span(seconds);
    $("distinct").textContent =
      songs.length + " " + trackWord(songs.length) + " за всё время";
    const cards = $("podium"),
      list = $("ranked");
    cards.replaceChildren();
    list.replaceChildren();
    cards.dataset.count = Math.min(songs.length, 3);
    if (!songs.length) {
      const empty = document.createElement("button");
      empty.innerHTML = '<img src="icon.png" alt="">Открыть библиотеку';
      empty.onclick = () => {
        closeHome();
        library(true);
      };
      cards.append(empty);
      list.textContent =
        "Здесь появятся треки, которые ты слушаешь дольше всего.";
    }
    songs.slice(0, 3).forEach((t, i) => {
      const card = document.createElement("button"),
        row = document.createElement("button");
      const img = new Image();
      img.src = t.sticker;
      img.alt = "";
      card.append(img);
      card.setAttribute("aria-label", "Включить " + t.title + " · " + t.artist);
      desk
        .cover(t.id)
        .then((url) => {
          if (url) img.src = url;
        })
        .catch(() => {});
      row.innerHTML =
        '<i></i><span><b></b><small></small></span><span data-i="play"></span>';
      icon(row.lastChild, "play");
      row.firstChild.textContent = "0" + (i + 1);
      row.querySelector("b").textContent = t.title;
      row.querySelector("small").textContent = t.artist;
      row.title = span(stats[t.id]);
      row.onclick = card.onclick = () => {
        closeHome();
        if (!desk.selected(t)) $("allSongs").click();
        if (t === tracks[current]) resume();
        else choose(tracks.indexOf(t), true);
      };
      cards.append(card);
      list.append(row);
    });
    const best = [...artists].sort((a, b) => b[1] - a[1]).slice(0, 5);
    $("artists").hidden = !best.length;
    $("artists").open = false;
    $("favoriteArtist").textContent = best.length
      ? best[0][0] + " · " + span(best[0][1])
      : "";
    $("topArtists").replaceChildren();
    best.slice(1).forEach(([artist, n]) => {
      const row = document.createElement("section");
      row.innerHTML = "<b></b><small></small>";
      row.firstChild.textContent = artist;
      row.lastChild.textContent = span(n);
      $("topArtists").append(row);
    });
    document.querySelector("header").inert = $("layout").inert = true;
    colorMascot();
    profile.hidden = false;
    $("homeBody").scrollTop = 0;
    miniSong = null;
    paintMini();
  }
  // Two reusable media elements, independent fade envelopes, one shared EQ.
  let spare = new Audio(),
    bus,
    level,
    meter,
    samples,
    tailTimer,
    incoming,
    failedAt = -1;
  spare.setAttribute("playsinline", "");
  const envelopes = new Map();
  function attach(player, ctx, input) {
    const gain = ctx.createGain();
    ctx.createMediaElementSource(player).connect(gain).connect(input);
    envelopes.set(player, gain.gain);
  }
  function normalGain(value) {
    if (level)
      level.gain.setTargetAtTime(
        value,
        context.currentTime,
        value < level.gain.value ? 0.08 : 0.7,
      );
  }
  let energy = 0,
    lastSample = 0;
  function analyze() {
    if (!context || audio.paused || !normalize) return;
    const now = performance.now();
    if (now - lastSample < 160) return;
    lastSample = now;
    meter.getFloatTimeDomainData(samples);
    let sum = 0;
    for (const n of samples) sum += n * n;
    const rms = Math.sqrt(sum / samples.length);

    if (!normalize || rms < 0.006) return;
    energy = energy ? 0.88 * energy + 0.12 * rms * rms : rms * rms;
    normalGain(Math.max(0.2, Math.min(2.5, 0.105 / Math.sqrt(energy))));
  }
  function envelope(player, value, seconds = 0) {
    const g = envelopes.get(player);
    if (!g) return;
    const now = context.currentTime;
    g.cancelScheduledValues(now);
    if (seconds) {
      g.setValueAtTime(value === 1 ? 0 : 1, now);
      g.linearRampToValueAtTime(value, now + seconds);
    } else g.setValueAtTime(value, now);
  }
  function retire() {
    clearTimeout(tailTimer);
    tailTimer = null;
    spare.pause();
    envelope(spare, 0);
    if (spare.src) {
      URL.revokeObjectURL(spare.src);
      spare.removeAttribute("src");
      spare.load();
    }
  }
  function stopMix() {
    incoming = null;
    if (tailTimer || spare.src) retire();
    envelope(audio, 1);
  }
  desk.cancelMix = stopMix;
  function listen(player) {
    player.addEventListener("pause", () => {
      if (player === audio) stopMix();
    });
    player.addEventListener("seeking", () => {
      if (player === audio) {
        playingId = null;
        stopMix();
      }
    });
    player.addEventListener("seeked", () => {
      if (player === audio) desk.updatePosition();
    });
    player.addEventListener("play", wake);
    player.addEventListener("play", paintMini);
    player.addEventListener("pause", paintMini);
  }
  listen(audio);
  listen(spare);
  $("shuffle").addEventListener("click", stopMix);
  $("repeat").addEventListener("click", stopMix);
  // timeupdate cadence varies with the browser and rendering load.
  setInterval(() => {
    if (cross && !audio.paused && !document.hidden) void mix();
  }, 150);

  async function mix() {
    const left = audio.duration - audio.currentTime;
    if (
      !cross ||
      !context ||
      incoming?.starting ||
      tailTimer ||
      audio.loop ||
      audio.paused ||
      scrub ||
      gesture ||
      audio.seeking ||
      failedAt === revision ||
      !(left <= 12 && left > 0.25) ||
      audio.duration < 6
    )
      return;
    // Read and buffer the next source well before the fade point. The second
    // player stays paused until it is time to overlap the two songs.
    const next = incoming?.next || tracks[targetIndex(1)];
    if (!next || next === tracks[current]) return;
    const job = incoming || { next };
    if (incoming?.loading) return;
    try {
      if (!incoming) {
        incoming = job;
        job.loading = true;
        const url = await desk.source(next.id);
        if (incoming !== job) {
          URL.revokeObjectURL(url);
          return;
        }
        envelope(spare, 0);
        spare.preload = "auto";
        spare.src = url;
        spare.volume = audio.volume;
        spare.muted = audio.muted;
        spare.load();
        job.loading = false;
      }
      if (audio.duration - audio.currentTime > 4 || gesture || scrub) return;
      if (!desk.selected(next) || (!shuffle && next !== tracks[targetIndex(1)]))
        return stopMix();
      job.starting = true;
      await spare.play();
      if (incoming !== job) return;
      if (gesture || audio.loop || audio.paused || !desk.selected(next))
        return stopMix();
      job.ready = true;
      choose(tracks.indexOf(next), true, 1);
    } catch {
      if (incoming === job) {
        failedAt = revision;
        crossState.textContent = "Недоступно";
        stopMix();
      }
    }
  }
  desk.beforeTrack = (t) => {
    toggle(crossState, cross);
    playingId = null;
    if (incoming?.ready && incoming.next === t) return;
    stopMix();
    energy = 0;
    normalGain(1);
  };
  desk.promote = (t) => {
    if (!incoming?.ready || incoming.next !== t) return false;
    incoming = null;
    const seconds = Math.max(
      0.1,
      Math.min(4, audio.duration - audio.currentTime),
    );
    audio.onended =
      audio.ontimeupdate =
      audio.onpause =
      audio.onplay =
      audio.onloadedmetadata =
      audio.onvolumechange =
        null;
    [audio, spare] = [spare, audio];
    envelope(spare, 0, seconds);
    envelope(audio, 1, seconds);
    tailTimer = setTimeout(retire, seconds * 1000 + 80);
    bindAudio();
    audio.onplay();
    audio.ontimeupdate();
    return true;
  };
  desk.tick = () => {
    paintMini();
    if (!sleepDue()) {
      trackTime();
      analyze();
      void mix();
    }
  };

  // Attach only after an explicit user action. One source per media element,
  // shared across every track change. Zero gain in dB bypasses each filter.
  let context, filters, headroom;
  const gains = () => presets[preset][1];
  function updateAudio() {
    if (!context) return;
    const values = enabled ? gains() : presets.flat[1];
    const now = context.currentTime;
    filters.forEach((filter, i) =>
      filter.gain.setTargetAtTime(values[i], now, 0.015),
    );
    // Reserve headroom for boosted bands, without raising quiet presets.
    headroom.gain.setTargetAtTime(
      10 ** (-Math.max(0, ...values) / 20),
      now,
      0.015,
    );
  }
  function wake() {
    if (!enabled && !context && !normalize && !cross) return;
    try {
      if (!context) {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const volume = ctx.createGain();
        const nodes = bands.map((frequency, i) => {
          const node = ctx.createBiquadFilter();
          node.type =
            i === 0
              ? "lowshelf"
              : i === bands.length - 1
                ? "highshelf"
                : "peaking";
          node.frequency.value = frequency;
          node.Q.value = 1;
          return node;
        });
        nodes
          .reduce((input, filter) => input.connect(filter), volume)
          .connect(ctx.destination);
        const source = audio.currentSrc;
        bus = ctx.createGain();
        level = ctx.createGain();
        meter = ctx.createAnalyser();
        meter.fftSize = 2048;
        samples = new Float32Array(meter.fftSize);
        bus.connect(meter).connect(level).connect(volume);
        attach(spare, ctx, bus);
        attach(audio, ctx, bus);
        context = ctx;
        filters = nodes;
        headroom = volume;
        updateAudio();
        // WebKit may retain decoded frames in the old output queue when
        // attaching Web Audio mid-song. Refill it at the same playhead.
        if (!audio.paused && audio.currentTime > 0)
          requestAnimationFrame(() => {
            if (!audio.paused && audio.currentSrc === source && !audio.seeking)
              audio.currentTime += 0.001;
          });
      }
      if (context.state !== "running")
        context.resume().catch(() => {
          $("eqNote").textContent =
            "Нажми воспроизведение ещё раз, чтобы вернуть звук.";
        });
    } catch {
      enabled = false;
      render();
      $("eqNote").textContent = "Этот браузер не поддерживает эквалайзер.";
    }
  }
  desk.wakeAudio = wake;
  // Unlock a restored setting before the async IndexedDB lookup on iOS.
  document.addEventListener("click", wake, true);
  document.addEventListener("touchend", wake, { passive: true, capture: true });

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && !audio.paused) wake();
  });
  function apply(key, on = true) {
    preset = key;
    enabled = on;
    render();
    wake();
    updateAudio();
  }
  const buttons = Object.entries(presets).map(([key, [name]]) => {
    const b = document.createElement("button");
    b.textContent = name;
    b.dataset.preset = key;
    b.onclick = () => apply(key);
    $("presets").append(b);
    return b;
  });
  const controls = bands.map((hz, i) => {
    const label = document.createElement("label");
    const text = hz < 1000 ? hz : String(hz / 1000).replace(".", ",") + "к";
    label.innerHTML = `<span></span><div><input type="range" aria-label="${hz} Гц" min="-12" max="12" step="1"></div>${text}`;
    const slider = label.querySelector("input");
    slider.oninput = () => {
      presets.custom[1] = gains().slice();
      presets.custom[1][i] = Number(slider.value);
      apply("custom");
    };
    $("bands").append(label);
    return slider;
  });
  $("eqToggle").onclick = () => apply(preset, !enabled);
  $("eqReset").onclick = () => apply("flat", enabled);
  function render() {
    $("eqToggle").setAttribute("aria-checked", String(enabled));
    $("eqState").textContent = enabled ? "Включён" : "Выключен";
    open.querySelector("small").textContent = enabled
      ? presets[preset][0]
      : "Выкл.";
    $("eqNote").textContent =
      "Для треков из библиотеки. Ручные настройки сохраняются в пресете «Свой».";
    for (const b of buttons)
      b.setAttribute("aria-pressed", String(b.dataset.preset === preset));
    controls.forEach((slider, i) => {
      const v = gains()[i];
      slider.value = v;
      slider.setAttribute("aria-valuetext", v + " дБ");
      slider.closest("label").querySelector("span").textContent =
        (v > 0 ? "+" : "") + v;
      slider.style.setProperty("--lo", Math.min(50, 50 + (v * 50) / 12) + "%");
      slider.style.setProperty("--hi", Math.max(50, 50 + (v * 50) / 12) + "%");
    });
    localStorage.setItem(
      "fb-eq",
      JSON.stringify({ enabled, preset, custom: presets.custom[1] }),
    );
  }
  render();
  sleepDue();
})();
