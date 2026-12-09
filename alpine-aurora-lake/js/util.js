// Shared helpers, settings and the time / sun / moon / weather / 3D sky vector model.
const W = window.W = {};

W.S = {
  timemode: 'system', customhour: 22.25, timespeed: 20,
  sunmode: 'auto', latitude: 48, sunrise: 6.5, sunset: 18.5,
  weather: 'auto', fireworks: 'holidays', seasonal: true, season: 'auto',
  aurora: 'always', auroraintensity: 110, fireflies: true,
  wildlife: 60, shootingstars: true, audioreact: true, audiopulse: 100, parallax: true, parallaxamount: 100,
  showclock: true, use24h: false, infodetail: 'sun', clockpos: 'tl', clocksize: 100,
  showusage: true, usagepos: 'tr',
  seed: 42, quality: 'high', fps: 60
};

W.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
W.lerp = (a, b, t) => a + (b - a) * t;
W.smooth = (a, b, x) => { const t = W.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
W.hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
W.mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
W.scale = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
W.rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
W.makeCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; };
W.rng = seed => {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s |= 0; s = s + 0x6D2B79F5 | 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
};

// Cancellable async build stepper. Yields after ~10 ms slices so UI/settings stay responsive.
W.buildGen = 0;
W.building = false;
W.CANCELLED = new Error('build cancelled');
let sliceStart = 0;
W.step = async gen => {
  if (gen !== W.buildGen) throw W.CANCELLED;
  if (performance.now() - sliceStart < 10) return;
  await new Promise(r => setTimeout(r, 0));
  sliceStart = performance.now();
  if (gen !== W.buildGen) throw W.CANCELLED;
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
const SKY = [
  [-1.0, R('#010309', '#040713', '#091022', '#0f1832')],
  [-0.38, R('#030612', '#070e24', '#111a39', '#1c264a')],
  [-0.27, R('#060c24', '#0e183c', '#212b5a', '#393268')],
  [-0.14, R('#0f1c4b', '#27357a', '#57438b', '#9e5472')],
  [-0.05, R('#1d2d6b', '#414998', '#a85f8c', '#f58468')],
  [0.0, R('#2a3d82', '#5e5ca8', '#e37e86', '#ffa659')],
  [0.06, R('#345392', '#7d7cb9', '#f5a58b', '#ffc474')],
  [0.15, R('#3d6eb0', '#81a2d2', '#f1c9a7', '#ffe2ad')],
  [0.3, R('#3878cb', '#6fa6de', '#acd0f0', '#daecf8')],
  [1.0, R('#2361c4', '#4e93e2', '#90c2f0', '#c8e4fa')]
];
const SUNCOL = [
  [-0.08, R('#e2523d')], [0.0, R('#ff8c46')], [0.06, R('#ffb962')],
  [0.16, R('#ffe2a4')], [0.35, R('#fff8ea')], [1, R('#ffffff')]
];

W.dayOfYear = d => Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 0)) / 864e5);

W.sunTimes = date => {
  const S = W.S;
  if (S.sunmode === 'manual') return { rise: S.sunrise, set: Math.max(S.sunset, S.sunrise + 1), noon: (S.sunrise + S.sunset) / 2, polar: null };
  const N = W.dayOfYear(date);
  const decl = 23.44 * Math.PI / 180 * Math.sin(2 * Math.PI * (284 + N) / 365);
  const lat = W.clamp(S.latitude, -89.9, 89.9) * Math.PI / 180;
  const cosH = (Math.sin(-0.0145) - Math.sin(lat) * Math.sin(decl)) / (Math.cos(lat) * Math.cos(decl));
  const B = 2 * Math.PI * (N - 81) / 364;
  const eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
  const y = date.getFullYear();
  const std = Math.max(new Date(y, 0, 1).getTimezoneOffset(), new Date(y, 6, 1).getTimezoneOffset());
  const dst = date.getTimezoneOffset() < std ? 1 : 0;
  const noon = 12 + dst - eot / 60;
  if (cosH <= -1) return { rise: null, set: null, noon, polar: 'day', lat, decl };
  if (cosH >= 1) return { rise: null, set: null, noon, polar: 'night', lat, decl };
  const H = Math.acos(cosH) * 12 / Math.PI;
  if (H >= 11.99) return { rise: null, set: null, noon, polar: 'day', lat, decl };
  if (H <= 0.01) return { rise: null, set: null, noon, polar: 'night', lat, decl };
  return { rise: noon - H, set: noon + H, noon, polar: null };
};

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

W.simStart = Date.now();
W.simNow = () => {
  const S = W.S, now = new Date();
  if (S.timemode === 'custom') {
    const hMod = ((S.customhour % 24) + 24) % 24;
    const totalMs = Math.round(hMod * 3600e3) % 86400e3;
    const hh = Math.floor(totalMs / 3600e3);
    const rem1 = totalMs - hh * 3600e3;
    const mm = Math.floor(rem1 / 60e3);
    const rem2 = rem1 - mm * 60e3;
    const ss = Math.floor(rem2 / 1e3);
    const ms = rem2 - ss * 1e3;
    return new Date(now.getFullYear(), now.getMonth(), now.getDate(), hh, mm, ss, ms);
  }
  if (S.timemode === 'fast') return new Date(W.simStart + (Date.now() - W.simStart) * S.timespeed * 60);
  return now;
};

W.season = (date, h = date.getHours()) => {
  const m = date.getMonth(), d = date.getDate(), south = W.S.latitude < 0;
  return {
    halloween: (m === 9 && d >= 20) || (m === 10 && d === 1 && h < 6),
    winter: south ? (m >= 5 && m <= 7) : (m === 11 || m <= 1),
    xmas: m === 11 && d >= 1,
    newyear: (m === 0 && d === 1) || (m === 11 && d === 31)
  };
};

const SEASON_DAY = { spring: 112, summer: 196, autumn: 293, winter: 15 };
W.foliage = date => {
  let d = W.S.season !== 'auto' ? SEASON_DAY[W.S.season] : W.dayOfYear(date) + (W.S.latitude < 0 ? 182 : 0);
  d = ((d - 1) % 365 + 365) % 365 + 1;
  const ramp = (a, b) => W.smooth(a, b, d);
  const leaves = d < 200 ? ramp(80, 135) : 1 - ramp(290, 330);
  const autumn = d < 200 ? 0 : ramp(250, 295);
  const blossom = ramp(92, 105) * (1 - ramp(120, 138));
  const fresh = d < 200 ? 1 - ramp(140, 175) : 0;
  const snow = d < 200 ? 1 - ramp(60, 85) : ramp(335, 350);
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

W.fireworksLevel = (date, night, h = date.getHours() + date.getMinutes() / 60, st = null) => {
  const mode = W.S.fireworks;
  if (mode === 'never' || night < 0.6) return 0;
  const m = date.getMonth(), d = date.getDate();
  if (m === 0 && d === 1 && h < 0.75) return 1;
  if (m === 11 && d === 31 && h > 23.97) return 1;
  const nightLen = st && st.rise != null && st.set != null ? 24 - (st.set - st.rise) : 10;
  const duskDelay = Math.min(0.6, Math.max(0.15, nightLen * 0.2));
  const winStart = st && st.set != null ? Math.max(21, st.set + duskDelay) : 21;
  const winDur = Math.min(1, Math.max(0.5, nightLen - duskDelay * 2));
  const sinceWin = ((h - winStart) % 24 + 24) % 24;
  // A window that is still open after midnight belongs to the previous evening's date.
  const ev = h < winStart ? new Date(date.getFullYear(), m, d - 1, 12) : date;
  if (ev.getMonth() === 6 && ev.getDate() === 4 && sinceWin < Math.max(1.5, winDur)) return 0.85;
  const evening = sinceWin < winDur;
  if (mode === 'always' && evening) return 0.45;
  const nightWd = ev.getDay();
  if (mode === 'weekends' && (nightWd === 5 || nightWd === 6) && evening) return 0.4;
  return 0;
};

// Convert day/night arc into a 3D unit vector in camera space (+x right, +y up, +z forward).
function arcToDir3(arc, azSpan = 1.1, elMax = 0.42) {
  const az = (arc.t - 0.5) * azSpan;
  const el = arc.e * elMax;
  const ce = Math.cos(el);
  return [Math.sin(az) * ce, Math.sin(el), Math.cos(az) * ce];
}

// Reusable scratch env object to avoid allocating per-frame arrays/objects unnecessarily where static keys suffice.
W.computeEnv = () => {
  const date = W.simNow();
  const h = W.S.timemode === 'custom'
    ? ((W.S.customhour % 24) + 24) % 24
    : date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600 + date.getMilliseconds() / 3600e3;
  const st = W.sunTimes(date);
  let sun;
  if (st.polar) {
    const ha = (h - st.noon) * Math.PI / 12;
    const appSin = Math.sin(st.lat) * Math.sin(st.decl) + Math.cos(st.lat) * Math.cos(st.decl) * Math.cos(ha) + 0.0145;
    const tDay = (((h - st.noon + 12) % 24) + 24) % 24 / 24;
    sun = st.polar === 'day'
      ? { t: tDay, e: W.clamp(appSin, 0.04, 1), up: true }
      : { t: tDay, e: W.clamp(appSin, -1, -0.02), up: false };
  } else {
    sun = W.arc(h, st.rise, st.set);
  }
  const phase = W.moonPhase(date);
  const moon = st.polar ? W.arc(h - phase * 24.84, st.noon - 6, st.noon + 6) : W.arc(h - phase * 24.84, st.rise, st.set);
  const weather = W.weatherFor(date);
  const cloudiness = { clear: 0.14, cloudy: 0.55, rain: 1, snow: 0.85 }[weather];
  const gloom = { clear: 0, cloudy: 0.1, rain: 0.55, snow: 0.35 }[weather];
  const e = sun.e;
  let [top, mid, low, hor] = W.ramp(SKY, e);
  const morning = st.polar ? sun.t < 0.5 : (sun.up ? sun.t < 0.5 : sun.t > 0.5);
  // Polar sun circles the sky: phase angle 0 at solar noon, ±PI at solar midnight (continuous across the wrap).
  const polarPhi = st.polar ? (sun.t - 0.5) * Math.PI * 2 : 0;
  const morningW = st.polar ? W.smooth(0, 0.5, -Math.sin(polarPhi)) : (morning ? 1 : 0);
  if (morningW > 0) low = W.mix(low, W.hex('#e9a0b8'), 0.25 * morningW * W.smooth(0.3, 0, Math.abs(e)));
  if (gloom > 0) {
    const grey = c => { const g = (c[0] + c[1] + c[2]) / 3; return W.mix(c, [g * 0.85, g * 0.88, g * 0.95], gloom); };
    [top, mid, low, hor] = [top, mid, low, hor].map(grey);
  }
  const light = W.smooth(-0.2, 0.25, e) * (1 - gloom * 0.4);
  const night = 1 - W.smooth(-0.2, 0.04, e);
  const season = W.season(date, h);
  const foliage = W.foliage(date);
  const L = W.L;
  const aspect = L ? L.aspect : 1.778;
  const focal = L ? L.focal : 1.25;
  const hzUv = L ? L.hzUv : 0.33;
  const azSpan = W.lerp(1.10, 1.50, W.smooth(1.9, 3.55, aspect));
  const elMax = Math.min(0.42, ((1 - hzUv) / focal) * 0.84);
  const halfAz = azSpan * 0.5;
  const ice = W.smooth(0.55, 1, foliage.snow) * 0.85;
  let sunDir;
  if (st.polar) {
    // Rotate continuously through north at solar midnight instead of wrapping from frame edge to frame edge.
    // The horizontal swing is compressed near noon so the sun tracks the same span as an ordinary day.
    const hx = Math.sin(polarPhi) * Math.sin(halfAz), hz = Math.cos(polarPhi);
    const hl = Math.hypot(hx, hz) || 1;
    const el = sun.e * elMax, ce = Math.cos(el);
    sunDir = [hx / hl * ce, Math.sin(el), hz / hl * ce];
  } else sunDir = sun.up
    ? arcToDir3(sun, azSpan, elMax)
    : [(sun.t < 0.5 ? 1 : -1) * Math.sin(halfAz), Math.max(-0.35, Math.sin(e * elMax)), Math.cos(halfAz)];
  // Normalize fallback sunDir when sun is below horizon
  if (!sun.up && !st.polar) {
    const inv = 1 / Math.hypot(sunDir[0], sunDir[1], sunDir[2]);
    sunDir[0] *= inv; sunDir[1] *= inv; sunDir[2] *= inv;
  }
  const moonDir = arcToDir3(moon, azSpan, elMax);
  const illum = (1 - Math.cos(phase * Math.PI * 2)) / 2;
  const moonClear = 1 - cloudiness * 0.7;
  const moonVisible = moon.up && moon.e > 0.01 && night > 0.3 && illum > 0.12;
  const moonLight = moon.up ? illum * night * moonClear : 0;

  return {
    date, h, st, sun, moon, phase, weather, cloudiness, gloom, light, night, season, morning, morningW, foliage, ice,
    sky: { top, mid, low, hor },
    sunColor: W.ramp(SUNCOL, e)[0],
    sunDir, moonDir, moonVisible, moonLight, moonIllum: illum,
    golden: W.smooth(0.35, 0.02, e) * W.smooth(-0.16, 0.0, e) * (1 - gloom * 0.7),
    fireworks: W.fireworksLevel(date, night, h, st),
    lightning: 0,
    fwFlash: 0, fwX: 0.5, fwY: 0.65, fwColor: [1, 0.8, 0.5],
    auroraGlow: [0, 0, 0], auroraVis: 0, auroraAct: 0
  };
};
