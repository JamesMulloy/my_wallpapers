// Shared helpers, settings and the time / sun / moon / weather model.
const W = window.W = {};

W.S = {
  timemode: 'system', customhour: 18.75, timespeed: 20,
  sunmode: 'auto', latitude: 40, sunrise: 6.5, sunset: 18.5,
  weather: 'clear', fireworks: 'never', seasonal: true, season: 'auto',
  planet: 'ringed', nebula: 'cosmic', stardensity: 100, asteroids: true, comets: true, ship: true, shootingstars: true, audioreact: true, parallax: true, parallaxamount: 100,
  showclock: true, use24h: false, infodetail: 'off', clockpos: 'tl', clocksize: 100,
  seed: 42, quality: 'high', fps: 60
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


// Piecewise-linear ramp over [key, [colors...]] stops.
W.ramp = (stops, x) => {
  if (x <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    if (x <= stops[i][0]) {
      const [k0, c0] = stops[i - 1], [k1, c1] = stops[i];
      const t = (x - k0) / (k1 - k0);
      return c0.map((c, j) => W.mix(c, c1[j], t));
    }
  }
  return stops[stops.length - 1][1];
};
const R = (...h) => h.map(W.hex);

// Sky colors by sun elevation: [zenith, mid, low, horizon].
// Elevation e is sin-shaped: ~-0.14 civil dusk, ~-0.27 nautical, ~-0.38 astronomical.
const SKY = [
  [-1.0, R('#02030a', '#050815', '#0a0f24', '#0e1530')],
  [-0.38, R('#03050f', '#070c1f', '#0f1736', '#1a2248')],
  [-0.27, R('#060a20', '#0d1535', '#1e2552', '#33295c')],
  [-0.14, R('#0e1945', '#232f70', '#4d3d84', '#93506f')],
  [-0.05, R('#1c2a64', '#3d448f', '#a05c8c', '#f2806a')],
  [0.0, R('#28397a', '#5a58a0', '#df7a86', '#ffa257')],
  [0.06, R('#33508c', '#7a78b4', '#f3a28a', '#ffc070')],
  [0.15, R('#3d6aaa', '#7c9ccc', '#efc6a4', '#ffe0a8')],
  [0.3, R('#3a78c8', '#6ea4dc', '#a8cdee', '#d8ebf8')],
  [1.0, R('#2563c4', '#4f92e0', '#8fc0ef', '#c6e3fa')]
];
const SUNCOL = [
  [-0.08, R('#e0503c')], [0.0, R('#ff8a45')], [0.06, R('#ffb760')],
  [0.16, R('#ffe0a0')], [0.35, R('#fff8e8')], [1, R('#ffffff')]
];

W.dayOfYear = d => Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5);

// Sunrise / sunset in local clock hours.
W.sunTimes = date => {
  const S = W.S;
  if (S.sunmode === 'manual') return { rise: S.sunrise, set: Math.max(S.sunset, S.sunrise + 1), noon: (S.sunrise + S.sunset) / 2 };
  const N = W.dayOfYear(date);
  const decl = 23.44 * Math.PI / 180 * Math.sin(2 * Math.PI * (284 + N) / 365);
  const lat = S.latitude * Math.PI / 180;
  const cosH = (Math.sin(-0.0145) - Math.sin(lat) * Math.sin(decl)) / (Math.cos(lat) * Math.cos(decl));
  const H = W.clamp(Math.acos(W.clamp(cosH, -1, 1)) * 12 / Math.PI, 0.5, 11.5);
  const B = 2 * Math.PI * (N - 81) / 364;
  const eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
  const y = date.getFullYear();
  const std = Math.max(new Date(y, 0, 1).getTimezoneOffset(), new Date(y, 6, 1).getTimezoneOffset());
  const dst = date.getTimezoneOffset() < std ? 1 : 0;
  const noon = 12 + dst - eot / 60;
  return { rise: noon - H, set: noon + H, noon };
};

// Position along the day/night arc: t in 0..1 across the visible (or hidden) half, e = elevation.
W.arc = (h, rise, set) => {
  const dayLen = set - rise;
  const since = ((h - rise) % 24 + 24) % 24;
  if (since <= dayLen) { const t = since / dayLen; return { t, e: Math.sin(Math.PI * t), up: true }; }
  const t = (since - dayLen) / (24 - dayLen);
  return { t, e: -Math.sin(Math.PI * t), up: false };
};

W.moonPhase = date => {
  const jd = date.getTime() / 864e5 + 2440587.5;
  const p = ((jd - 2451550.1) / 29.530588853) % 1;
  return p < 0 ? p + 1 : p;
};
W.phaseName = p => ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'][Math.round(p * 8) % 8];

// Simulated clock.
W.simStart = Date.now();
W.simNow = () => {
  const S = W.S, now = new Date();
  if (S.timemode === 'custom') {
    const d = new Date(now); d.setHours(0, 0, 0, 0);
    return new Date(d.getTime() + S.customhour * 3600e3);
  }
  if (S.timemode === 'fast') return new Date(W.simStart + (Date.now() - W.simStart) * S.timespeed * 60);
  return now;
};

W.season = date => {
  const m = date.getMonth(), d = date.getDate(), south = W.S.latitude < 0;
  return {
    halloween: (m === 9 && d >= 20) || (m === 10 && d === 1 && date.getHours() < 6),
    winter: south ? (m >= 5 && m <= 7) : (m === 11 || m <= 1),
    xmas: m === 11 && d >= 1,
    newyear: (m === 0 && d === 1) || (m === 11 && d === 31)
  };
};

// Where the year is for plants, as smooth 0..1 amounts so trees change gradually day to day.
// Day numbers are northern-hemisphere; the southern hemisphere is shifted half a year.
const SEASON_DAY = { spring: 112, summer: 196, autumn: 293, winter: 15 };
W.foliage = date => {
  let d = W.S.season !== 'auto' ? SEASON_DAY[W.S.season] : W.dayOfYear(date) + (W.S.latitude < 0 ? 182 : 0);
  d = ((d - 1) % 365 + 365) % 365 + 1;
  const ramp = (a, b) => W.smooth(a, b, d);
  // Leaves bud from late March, are full by mid May, turn from mid September and fall by late November.
  const leaves = d < 200 ? ramp(80, 135) : 1 - ramp(290, 330);
  const autumn = d < 200 ? 0 : ramp(250, 295);
  const blossom = ramp(92, 105) * (1 - ramp(120, 138));
  const fresh = d < 200 ? 1 - ramp(140, 175) : 0;           // pale spring green fading to deep summer green
  const snow = d < 200 ? 1 - ramp(60, 85) : ramp(335, 350); // snow on the ground through winter
  const name = d >= 80 && d < 172 ? 'Spring' : d >= 172 && d < 266 ? 'Summer' : d >= 266 && d < 355 ? 'Autumn' : 'Winter';
  const fallingLeaves = autumn * (1 - ramp(325, 335)) * W.smooth(0.2, 0.6, leaves);
  return { d, name, leaves, autumn, blossom, fresh, snow, fallingLeaves, key: [leaves, autumn, blossom, fresh, snow].map(v => Math.round(v * 20)).join('|') };
};

W.weatherFor = date => {
  const S = W.S;
  if (S.weather !== 'auto') return S.weather;
  const r = W.rng(date.getFullYear() * 1000 + W.dayOfYear(date))();
  const winter = W.foliage(date).name === 'Winter';
  if (winter && r < 0.16) return 'snow';
  if (r < (winter ? 0.26 : 0.13)) return 'rain';
  if (r < 0.45) return 'cloudy';
  return 'clear';
};

W.fireworksLevel = (date, night) => {
  const mode = W.S.fireworks;
  if (mode === 'never' || night < 0.6) return 0;
  const m = date.getMonth(), d = date.getDate(), h = date.getHours() + date.getMinutes() / 60;
  if (m === 0 && d === 1 && h < 0.75) return 1;
  if (m === 11 && d === 31 && h > 23.97) return 1;
  if (m === 6 && d === 4 && h >= 21 && h < 22.5) return 0.85;
  const evening = h >= 21 && h < 22;
  if (mode === 'always' && evening) return 0.45;
  const wd = date.getDay();
  if (mode === 'weekends' && (wd === 5 || wd === 6) && evening) return 0.4;
  return 0;
};

// Everything the renderers need for one frame.
W.computeEnv = () => {
  const date = W.simNow();
  const h = date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600 + date.getMilliseconds() / 3600e3;
  const st = W.sunTimes(date);
  const sun = W.arc(h, st.rise, st.set);
  const phase = W.moonPhase(date);
  const moon = W.arc(h - phase * 24.84, st.rise, st.set);
  const weather = W.weatherFor(date);
  const cloudiness = { clear: 0.12, cloudy: 0.55, rain: 1, snow: 0.85 }[weather];
  const gloom = { clear: 0, cloudy: 0.1, rain: 0.55, snow: 0.35 }[weather];
  const e = sun.e;
  let [top, mid, low, hor] = W.ramp(SKY, e);
  const morning = sun.up ? sun.t < 0.5 : sun.t > 0.5;
  if (morning) { low = W.mix(low, W.hex('#e9a0b8'), 0.25 * W.smooth(0.3, 0, Math.abs(e))); }
  if (gloom > 0) {
    const grey = c => { const g = (c[0] + c[1] + c[2]) / 3; return W.mix(c, [g * 0.85, g * 0.88, g * 0.95], gloom); };
    [top, mid, low, hor] = [top, mid, low, hor].map(grey);
  }
  const light = W.smooth(-0.2, 0.25, e) * (1 - gloom * 0.4);
  const night = 1 - W.smooth(-0.2, 0.04, e);
  const season = W.season(date);
  return {
    date, h, st, sun, moon, phase, weather, cloudiness, gloom, light, night, season, morning, foliage: W.foliage(date),
    sky: { top, mid, low, hor },
    sunColor: W.ramp(SUNCOL, e)[0],
    golden: W.smooth(0.35, 0.02, e) * W.smooth(-0.16, 0.0, e) * (1 - gloom * 0.7),
    fireworks: W.fireworksLevel(date, night),
    lightning: 0
  };
};
