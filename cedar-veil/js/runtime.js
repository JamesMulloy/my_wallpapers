// Each folder runs on its own. The scene builds its static layers once and returns a draw function.
const W = window.W = {};
W.rng = seed => {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
};
W.makeCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; };

// Long-lived offscreen canvases get a nearly invisible marker pixel at (0,0). If Chrome drops canvas memory
// (it can, when the GPU is under pressure from a full-screen game), the marker vanishes with everything
// else on that canvas, and checkPersisted() reports false so the wallpaper can rebuild.
const persisted = [];
let probe = null, checkIdx = 0;
W.persist = c => {
  const m = c.getContext('2d');
  m.save(); m.setTransform(1, 0, 0, 1, 0, 0); m.globalCompositeOperation = 'source-over'; m.globalAlpha = 1; m.filter = 'none';
  m.fillStyle = 'rgba(255,255,255,0.02)'; m.fillRect(0, 0, 1, 1); m.restore();
  if (!persisted.includes(c)) {
    c.addEventListener('contextrestored', W.onRestore);
    persisted.push(c);
  }
};
W.unpersistAll = () => { persisted.length = 0; };
// Rebuilds run as a series of steps. Each call to W.step yields to the event loop once the current slice has
// run ~10 ms, and throws W.CANCELLED if a newer build has been requested meanwhile (W.buildGen moved on).
W.buildGen = 0; W.building = false;
W.CANCELLED = new Error('build cancelled');
let sliceStart = 0;
W.step = async gen => {
  if (gen !== W.buildGen) throw W.CANCELLED;
  if (performance.now() - sliceStart < 10) return;
  await new Promise(r => setTimeout(r, 0));
  sliceStart = performance.now();
  if (gen !== W.buildGen) throw W.CANCELLED;
};

W.checkPersisted = all => {
  if (!persisted.length) return true;
  if (!probe) probe = W.makeCanvas(1, 1).getContext('2d', { willReadFrequently: true });
  for (const c of all ? persisted : [persisted[checkIdx++ % persisted.length]]) {
    probe.clearRect(0, 0, 1, 1); probe.drawImage(c, 0, 0, 1, 1, 0, 0, 1, 1);
    if (probe.getImageData(0, 0, 1, 1).data[3] === 0) return false;
  }
  return true;
};

W.gradient = (gradient, ...colors) => {
  colors.forEach((c, i) => gradient.addColorStop(i / (colors.length - 1), c));
  return gradient;
};

W.start = (defaults, build) => {
  const cv = document.querySelector('canvas'), ctx = cv.getContext('2d', { alpha: false });
  const S = W.S = defaults;
  let fps = 30, paused = false, pending = 0, last = 0, target = 0, time = 0, checkAt = 0;
  let render, timer;
  function schedule() {
    if (!pending) pending = requestAnimationFrame(frame);
  }
  function frame(now) {
    pending = 0;
    if (!paused && S.speed && !W.building && (S.birds || S.mist || S.motes)) schedule();
    if (!render || W.building || (!paused && now < target - 250 / fps)) return;
    target = (target && target > now - 1000 / fps ? target : now) + 1000 / fps;
    if (!paused && last) time += Math.min(now - last, 100) * S.speed / 100000;
    last = now;
    if (now >= checkAt) {
      checkAt = now + 4000;
      if (!W.checkPersisted(false)) return rebuild();
    }
    render(ctx, time);
  }
  function rebuild(delay = 0) {
    ++W.buildGen;
    W.building = true;
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const gen = ++W.buildGen;
      const scale = Math.min(devicePixelRatio, 1.5, Math.sqrt(4500000 / (innerWidth * innerHeight)));
      const w = Math.max(1, Math.round(innerWidth * scale)), h = Math.max(1, Math.round(innerHeight * scale));
      W.unpersistAll();
      try {
        const draw = await build(w, h, gen, S);
        if (gen !== W.buildGen) return;
        cv.width = w;
        cv.height = h;
        render = draw;
        W.building = false;
        last = target = 0;
        schedule();
      } catch (err) {
        if (err !== W.CANCELLED) throw err;
      }
    }, delay);
  }
  for (const [k, value] of new URLSearchParams(location.search)) {
    if (!Object.hasOwn(S, k)) continue;
    S[k] = typeof S[k] === 'number' ? Number(value) : typeof S[k] === 'boolean' ? /^(true|1)$/.test(value) : value;
  }
  window.wallpaperPropertyListener = {
    applyUserProperties(props) {
      let paletteChanged = false, changed = false;
      for (const k of Object.keys(S)) {
        if (!props[k] || S[k] === props[k].value) continue;
        if (k === 'speed' && !S.speed) last = target = 0;
        S[k] = props[k].value;
        changed = true;
        if (k === 'palette') paletteChanged = true;
      }
      if (paletteChanged) rebuild(80);
      else if (changed) {
        target = 0;
        schedule();
      }
    },
    applyGeneralProperties(props) {
      if (props.fps > 0) { fps = props.fps; target = 0; }
    },
    setPaused(value) {
      paused = value;
      last = target = 0;
      if (!paused) {
        if (!W.building && !W.checkPersisted(true)) rebuild();
        else schedule();
      }
    }
  };
  W.onRestore = () => rebuild();
  addEventListener('resize', () => rebuild(125));
  cv.addEventListener('contextrestored', () => rebuild());
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !W.building && !W.checkPersisted(true)) rebuild();
  });
  rebuild();
};
