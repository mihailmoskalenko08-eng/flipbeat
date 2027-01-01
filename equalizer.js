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
    if (!enabled && !context) return;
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
        ctx.createMediaElementSource(audio).connect(volume);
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
  // Unlock a restored setting before the async IndexedDB lookup on iOS.
  document.addEventListener("click", wake, true);
  document.addEventListener("touchend", wake, { passive: true, capture: true });
  audio.addEventListener("play", wake);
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
})();
