// Shared helpers and settings.
const W = window.W = {};

W.S = {
  flip: false, borderpos: 50, bezel: 0, firewidth: 100, turbulence: 100, sway: 100,
  surges: true, arcs: true, crossing: true, clockdrift: true,
  life: 100, particles: 100, audioreact: true, parallax: true, parallaxamount: 100,
  showclock: true, use24h: false, showdate: true, clockpos: 'tl', clocksize: 100,
  seed: 42, quality: 'high', fps: 60,
  testhour: -1 // URL testing only: fixes the clock hour (HUD and the border's day/night drift)
};

W.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
W.lerp = (a, b, t) => a + (b - a) * t;
W.smooth = (a, b, x) => { const t = W.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
W.hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
W.mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
W.scale = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
W.rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
W.rng = seed => {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
};
W.makeCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; };

// 1D midpoint displacement, normalized to 0..1 (ridgelines).
W.ridge = (rnd, n, rough) => {
  const a = new Float32Array(n + 1); a[0] = rnd(); a[n] = rnd();
  for (let step = n, amp = 1; step > 1; step >>= 1, amp *= rough) {
    const half = step >> 1;
    for (let i = half; i < n; i += step) a[i] = (a[i - half] + a[i + half]) / 2 + (rnd() - 0.5) * amp;
  }
  let lo = Infinity, hi = -Infinity; for (const v of a) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  return a.map(v => (v - lo) / (hi - lo));
};
W.sample = (arr, f) => { const i = W.clamp(f, 0, 1) * (arr.length - 1), k = i - Math.floor(i), j = Math.floor(i); return arr[j] * (1 - k) + arr[Math.min(arr.length - 1, j + 1)] * k; };

// Radial glow sprite from [stop, color] pairs.
W.glowSprite = (r, stops) => {
  r = Math.max(2, Math.ceil(r));
  const c = W.makeCanvas(r * 2, r * 2), m = c.getContext('2d'), g = m.createRadialGradient(r, r, 0, r, r, r);
  for (const [k, v] of stops) g.addColorStop(k, v);
  m.fillStyle = g; m.fillRect(0, 0, r * 2, r * 2);
  return c;
};

// Long-lived offscreen canvases get a nearly invisible marker pixel at (0,0). If Chrome drops canvas memory
// (it can, when the GPU is under pressure from a full-screen game), the marker vanishes with everything
// else on that canvas, and checkPersisted() reports false so the wallpaper can rebuild.
const persisted = [];
let probe = null, checkIdx = 0;
W.persist = c => {
  const m = c.getContext('2d');
  m.save(); m.setTransform(1, 0, 0, 1, 0, 0); m.globalCompositeOperation = 'source-over'; m.globalAlpha = 1; m.filter = 'none';
  m.fillStyle = 'rgba(255,255,255,0.02)'; m.fillRect(0, 0, 1, 1); m.restore();
  if (!persisted.includes(c)) persisted.push(c);
};
W.unpersistAll = () => { persisted.length = 0; };
W.persistedCanvases = () => persisted.slice(); // for testing recovery from the console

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

W.now = () => {
  const d = new Date();
  if (W.S.testhour >= 0) { d.setHours(0, 0, 0, 0); d.setTime(d.getTime() + W.S.testhour * 3600e3); }
  return d;
};
W.halloween = d => (d.getMonth() === 9 && d.getDate() >= 24) || (d.getMonth() === 10 && d.getDate() === 1 && d.getHours() < 6);

W.computeEnv = () => {
  const date = W.now();
  return { date, h: date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600, halloween: W.halloween(date) };
};
