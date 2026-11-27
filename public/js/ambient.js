/* =========================================================
   MÚSICA AMBIENTAL "NOCTURNO PANTHERCODE" (generada con Web Audio, sin archivos)
   · Piano de misterio: arpegio lento en Re menor armónico (Dm – B♭ – Gm – A),
     el Do# del último acorde da la tensión de suspenso.
   · Fondo grave: una nota baja sostenida por cada acorde (la pantera al acecho).
   · Destellos de código: una nota aguda con eco al empezar algunos ciclos.
   Suena desde la portada: arranca al instante con la primera interacción (el clic para
   entrar en la intro), porque los navegadores no permiten sonido antes de eso.
   Empieza encendida en cada visita; el botón #sound-btn la apaga si la persona quiere.
   ========================================================= */
(() => {
  const btn = document.getElementById("sound-btn");
  if (!btn) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) { btn.hidden = true; return; }

  const VOLUME = 0.6;
  const NOTE = 0.85;               // duración de cada nota del arpegio (segundos): lento y tranquilo
  const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

  // Cada compás: nota grave + 8 notas de arpegio (números MIDI: 62 = Re4)
  const BARS = [
    { bass: 38, notes: [62, 69, 74, 77, 76, 74, 69, 65] }, // Re menor
    { bass: 34, notes: [58, 65, 70, 74, 72, 70, 65, 62] }, // Si♭
    { bass: 31, notes: [55, 62, 67, 70, 69, 67, 62, 58] }, // Sol menor
    { bass: 33, notes: [57, 64, 69, 73, 76, 73, 69, 64] }, // La (con Do#: suspenso)
  ];
  const SPARKS = [86, 89, 93, 98];

  let ctx = null, master = null, verb = null, echo = null;
  let playing = false, timer = null, nextTime = 0, step = 0;

  const build = () => {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    // Reverberación larga (sala oscura)
    const len = Math.floor(ctx.sampleRate * 4);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    verb = ctx.createConvolver(); verb.buffer = buf;
    const wet = ctx.createGain(); wet.gain.value = 0.45;
    verb.connect(wet).connect(master);

    // Eco para los destellos de código
    echo = ctx.createDelay(1); echo.delayTime.value = NOTE * 1.5;
    const fb = ctx.createGain(); fb.gain.value = 0.4;
    const echoOut = ctx.createGain(); echoOut.gain.value = 0.5;
    echo.connect(fb).connect(echo); echo.connect(echoOut).connect(verb);
  };

  // Nota de piano: parciales con caída exponencial (graves más largos que agudos)
  const piano = (midi, t, vel) => {
    const f = hz(midi);
    const decay = 2.6 + (80 - midi) * 0.06;
    const tone = ctx.createBiquadFilter();
    tone.type = "lowpass"; tone.frequency.value = 1300; // piano suave, sin brillo
    const out = ctx.createGain();
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(vel, t + 0.04);  // ataque suave, sin golpe
    out.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    [[1, 1], [2.001, 0.42], [3.003, 0.18], [4.01, 0.08]].forEach(([mult, amp]) => {
      const o = ctx.createOscillator();
      o.type = mult === 1 ? "triangle" : "sine";
      o.frequency.value = f * mult;
      const g = ctx.createGain(); g.gain.value = amp;
      o.connect(g).connect(tone);
      o.start(t); o.stop(t + decay + 0.05);
    });
    tone.connect(out); out.connect(master); out.connect(verb);
  };

  // Fondo grave sostenido durante todo el compás
  const bass = (midi, t, dur) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.12, t + 0.6);
    g.gain.setValueAtTime(0.12, t + dur - 0.6);
    g.gain.linearRampToValueAtTime(0, t + dur + 0.4);
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 500;
    [hz(midi), hz(midi + 12) * 1.003].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = i ? "sawtooth" : "sine";
      o.frequency.value = f;
      const og = ctx.createGain(); og.gain.value = i ? 0.25 : 1;
      o.connect(og).connect(lp);
      o.start(t); o.stop(t + dur + 0.5);
    });
    lp.connect(g); g.connect(master); g.connect(verb);
  };

  // Destello de código: campana aguda con eco
  const spark = (t) => {
    const o = ctx.createOscillator(); o.type = "sine";
    o.frequency.value = hz(SPARKS[Math.floor(Math.random() * SPARKS.length)]);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.03, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
    o.connect(g); g.connect(echo); g.connect(verb);
    o.start(t); o.stop(t + 2);
  };

  // Una nota del ciclo (8 por compás)
  const playStep = (s, t) => {
    const bar = BARS[Math.floor(s / 8) % BARS.length];
    const i = s % 8;
    if (i === 0) {
      bass(bar.bass, t, NOTE * 8);
      if (s > 0 && Math.random() < 0.5) spark(t + NOTE * 4);
    }
    // acento suave en la primera nota del compás, el resto más tenue
    piano(bar.notes[i], t, (i === 0 ? 0.15 : 0.1) * (0.9 + Math.random() * 0.2));
  };

  // Programador con el reloj del audio: tiempos exactos aunque la página esté ocupada
  const tick = () => {
    while (nextTime < ctx.currentTime + 0.25) {
      playStep(step++, nextTime);
      nextTime += NOTE;
    }
  };

  const setUI = (on) => {
    btn.setAttribute("aria-pressed", String(on));
    btn.setAttribute("aria-label", on ? "Silenciar música" : "Activar música");
    btn.classList.toggle("is-on", on);
  };

  const start = () => {
    if (playing) return;
    if (!ctx) build();
    playing = true;
    setUI(true);
    const go = () => {
      if (!playing) return;
      const t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setValueAtTime(master.gain.value, t);
      master.gain.linearRampToValueAtTime(VOLUME, t + 0.03); // entra al instante
      // Despertar: acorde completo justo en el clic para que el sonido se note de inmediato
      const opening = BARS[0];
      bass(opening.bass, t, NOTE * 8);
      [opening.notes[0], opening.notes[1], opening.notes[2]].forEach((n) => piano(n, t, 0.16));
      step = 1;                       // el arpegio sigue desde la segunda nota
      nextTime = t + NOTE;
      tick();
      btn.classList.remove("is-waiting");
      timer = setInterval(tick, 80);
    };
    ctx.state === "running" ? go() : ctx.resume().then(go);
  };

  const stop = () => {
    if (!playing) return;
    playing = false;
    clearInterval(timer); timer = null;
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(0, t + 0.8);
    setTimeout(() => { if (!playing) ctx.suspend(); }, 1000);
    setUI(false);
  };

  // El sonido empieza ENCENDIDO en cada visita; solo se apaga si la persona usa el botón.
  // Los navegadores exigen una interacción antes de sonar: arranca con el primer clic o tecla.
  let enabled = true;
  setUI(true);
  const EVENTS = ["pointerdown", "keydown", "touchstart", "click"];
  const unbindFirst = () => EVENTS.forEach((ev) => removeEventListener(ev, first, true));
  function first(e) {
    if (e.target.closest && e.target.closest("#sound-btn")) return; // el botón ya lo maneja
    unbindFirst();
    if (enabled) start();
  }
  build();
  if (ctx.state === "running") start(); // si el navegador ya lo permite, suena de una vez
  else {
    EVENTS.forEach((ev) => addEventListener(ev, first, true));
    btn.classList.add("is-waiting");    // invita a tocar la pantalla para escuchar
  }

  btn.addEventListener("click", () => {
    unbindFirst();
    btn.classList.remove("is-waiting");
    enabled = !enabled;
    enabled ? start() : stop();
    setUI(enabled);
  });

  // Pausa cuando la pestaña no está visible y retoma donde iba
  document.addEventListener("visibilitychange", () => {
    if (!ctx || !playing) return;
    if (document.hidden) { clearInterval(timer); ctx.suspend(); }
    else ctx.resume().then(() => { nextTime = Math.max(nextTime, ctx.currentTime + 0.05); clearInterval(timer); timer = setInterval(tick, 80); });
  });
})();
