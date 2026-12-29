// Sound effects made in the browser, plus the thinking music.
const Sound = (() => {
  let ctx = null, muted = store.get("nyeMuted") === "1", themeWanted = false, tune = null;
  const theme = new Audio(); theme.loop = true; theme.volume = 0.45;
  const THEMES = [{ artist: "Mount-Royal Orchestra", track: "Jeopardy Theme Song" }, { artist: "TV Theme Band", track: "Jeopardy Theme Song" }];
  const wake = () => { ctx = ctx || new AudioContext(); if (ctx.state === "suspended") ctx.resume(); };
  addEventListener("pointerdown", wake); addEventListener("keydown", wake); // browsers need a click before any sound
  function tone(freq, at = 0, len = 0.15, type = "triangle", vol = 0.25, to = freq) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len + 0.02);
  }
  const run = (notes, gap, len, type, vol) => notes.forEach((n, i) => tone(n, i * gap, len, type, vol));
  const fx = {
    join: () => run([523, 784], 0.08, 0.16),
    answer: () => tone(880, 0, 0.09, "sine", 0.2, 1320),
    board: () => run([262, 330, 392, 523, 659, 784, 1047, 1319], 0.07, 0.18, "square", 0.08),
    open: () => tone(220, 0, 0.35, "sawtooth", 0.12, 880),
    tick: () => tone(1000, 0, 0.06, "square", 0.12),
    timeup: () => run([330, 330, 330], 0.22, 0.17, "square", 0.16),
    lock: () => tone(660, 0, 0.25, "triangle", 0.25, 330),
    right: () => { run([659, 784, 1047], 0.1, 0.3); tone(1319, 0.3, 0.6); },
    nobody: () => [[311, 0], [294, 0.32], [277, 0.64]].forEach(([f, t]) => tone(f, t, 0.28, "sawtooth", 0.13)) || tone(262, 0.96, 0.9, "sawtooth", 0.13, 220),
    double: () => { for (let i = 0; i < 3; i++) run([523, 659, 784, 1047, 1319, 1568], 0.055, 0.12, "square", 0.09); [0.4, 0.75, 1.1].forEach(t => tone(500, t, 0.3, "sawtooth", 0.12, 1900)); },
    drink: () => { [2093, 2637, 3136].forEach(f => tone(f, 0, 0.9, "sine", 0.12)); [2217, 2794].forEach(f => tone(f, 0.25, 0.9, "sine", 0.1)); },
    bet: () => run([196, 196, 262, 311], 0.2, 0.4, "sawtooth", 0.12),
    win: () => { run([523, 523, 523, 698, 880, 784, 698, 1047], 0.16, 0.35, "square", 0.1); [523, 659, 784, 1047].forEach(f => tone(f, 1.35, 1.6, "triangle", 0.15)); },
  };
  // Simple backup tune if the real theme can't load.
  function hum() { let i = 0; const n = [392, 523, 440, 349, 392, 330, 294, 330]; clearInterval(tune); tune = setInterval(() => tone(n[i++ % n.length], 0, 0.4, "sine", 0.1), 500); }
  async function startTheme() {
    themeWanted = true;
    for (const t of THEMES) {
      try {
        const { url } = await Music.find(t); if (!themeWanted) return;
        theme.src = url; theme.muted = muted; await theme.play(); if (!themeWanted) theme.pause(); return;
      } catch (e) { if (!themeWanted) return; console.warn(e); }
    }
    hum();
  }
  function stopTheme() { themeWanted = false; theme.pause(); clearInterval(tune); }
  return {
    fx, startTheme, stopTheme, checkTheme: () => Promise.any(THEMES.map(t => Music.find(t))).then(() => true, () => false),
    get muted() { return muted; },
    toggle() { muted = !muted; store.set("nyeMuted", muted ? "1" : "0"); theme.muted = muted; Music.mute(muted); },
  };
})();
