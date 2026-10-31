// Deep space: a nebula-washed sky with parallax stars and a distant galaxy, a lit planet with rings and a moon,
// drifting rocks, and small events (comets, a passing ship, shooting stars). The star's light on the planet
// travels once around it every 24 hours, so the planet's phase tells the time. Static art is baked once; the
// lit copies of planet, ring, moon and rocks are re-composited (one per frame) when the light angle moves.
W.Space = (() => {
  const TAU = Math.PI * 2, LZ = 0.22, LXY = Math.sqrt(1 - LZ * LZ);
  const WARM = [255, 247, 232];
  const PAL = {
    cosmic: { base: [3, 4, 12], c1: [96, 34, 150], c2: [18, 104, 156], c3: [255, 128, 176] },
    ember: { base: [6, 3, 8], c1: [156, 30, 46], c2: [64, 34, 120], c3: [255, 176, 80] },
    aurora: { base: [2, 6, 12], c1: [18, 126, 112], c2: [34, 62, 156], c3: [150, 255, 205] }
  };
  const STAR_COL = [[255, 255, 255], [205, 224, 255], [255, 236, 206], [255, 208, 176], [176, 200, 255]];
  const POST_ENV = { golden: 0, night: 1, sun: { e: -1 } };
  const hh = (a, b, c) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
  const px = d => W.parX(d);
  const py = d => W.S.parallax ? W.par.y * W.clamp(W.S.parallaxamount, 0, 200) / 100 * d : 0;
  const mx = (o, a, b, t) => { o[0] = a[0] + (b[0] - a[0]) * t; o[1] = a[1] + (b[1] - a[1]) * t; o[2] = a[2] + (b[2] - a[2]) * t; return o; };

  let u = 1, pad = 0, bg, mid, bandAt, dots, heroSp, glowIce, glowEng;
  let twinkles = [], heroes = [], planet, ring, moon, rocks = [], rockPts = [], rockSp = [], rnd;
  let comet = null, ship = null, meteors = [], nextComet = 0, nextShip = 0, nextMeteor = 0, lightA = 0, lightKey = '', dirty = [];

  // ---------- sprites ----------
  function mkDot(col) {
    const c = W.makeCanvas(16, 16), x = c.getContext('2d'), g = x.createRadialGradient(8, 8, 0, 8, 8, 8);
    g.addColorStop(0, W.rgb(col, 1)); g.addColorStop(0.25, W.rgb(col, 0.8)); g.addColorStop(1, W.rgb(col, 0));
    x.fillStyle = g; x.fillRect(0, 0, 16, 16); return c;
  }
  function mkGlow(col) {
    const c = W.makeCanvas(64, 64), x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, W.rgb([255, 255, 255], 1)); g.addColorStop(0.15, W.rgb(col, 0.8)); g.addColorStop(0.5, W.rgb(col, 0.18)); g.addColorStop(1, W.rgb(col, 0));
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); return c;
  }
  function mkHero(col) {
    const c = W.makeCanvas(128, 128), x = c.getContext('2d');
    x.globalCompositeOperation = 'lighter';
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, W.rgb([255, 255, 255], 1)); g.addColorStop(0.06, W.rgb(col, 0.9)); g.addColorStop(0.25, W.rgb(col, 0.22)); g.addColorStop(1, W.rgb(col, 0));
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    x.translate(64, 64);
    for (const [ang, len, al] of [[0, 64, 0.9], [Math.PI / 2, 64, 0.9], [Math.PI / 4, 34, 0.3], [-Math.PI / 4, 34, 0.3]]) {
      x.save(); x.rotate(ang);
      const s = x.createLinearGradient(-len, 0, len, 0);
      s.addColorStop(0, W.rgb(col, 0)); s.addColorStop(0.5, W.rgb([255, 255, 255], al)); s.addColorStop(1, W.rgb(col, 0));
      x.fillStyle = s; x.fillRect(-len, -0.8, len * 2, 1.6); x.restore();
    }
    return c;
  }

  // ---------- background: nebula, far stars, galaxy ----------
  async function bakeBackground(gen) {
    const { w, h } = W.L, bw = w + pad * 2, bh = h + pad * 2;
    bg = W.makeCanvas(bw, bh);
    const c = bg.getContext('2d'), pal = PAL[W.S.nebula] || PAL.cosmic, N = W.Noise(W.S.seed * 7 + 3);
    const A = -0.42 + (rnd() - 0.5) * 0.3;
    bandAt = (x, y) => { const nx = (x - bw / 2) / bh, ny = (y - bh / 2) / bh, d = -nx * Math.sin(A) + ny * Math.cos(A); return Math.exp(-(d * d) / 0.08); };

    const sc = Math.max(3, Math.round(bw / 640)), sw = Math.ceil(bw / sc), sh = Math.ceil(bh / sc);
    const nb = W.makeCanvas(sw, sh), nc = nb.getContext('2d'), img = nc.createImageData(sw, sh), d = img.data;
    const col = [0, 0, 0];
    for (let j = 0; j < sh; j++) {
      const ny = j * sc / bh;
      for (let i = 0; i < sw; i++) {
        const nx = i * sc / bh;
        const q1 = N.fbm(nx * 2.2 + 11, ny * 2.2 + 4, 4), q2 = N.fbm(nx * 2.2 + 31, ny * 2.2 + 19, 4);
        const dens = N.fbm(nx * 2.6 + (q1 - 0.5) * 2.2, ny * 2.6 + (q2 - 0.5) * 2.2, 5);
        const band = bandAt(i * sc, j * sc);
        const mass = W.smooth(0.34, 0.8, dens) * (0.22 + 0.78 * band);
        const tint = W.smooth(0.35, 0.65, N.fbm(nx * 1.6 + 50, ny * 1.6 + 50, 3));
        const hi = N.ridged(nx * 3.4 + 7 + (q1 - 0.5) * 1.5, ny * 3.4 + 9, 4);
        const hl = hi * hi * hi * mass;
        const dust = W.smooth(0.52, 0.78, N.fbm(nx * 4 + 90, ny * 4 + 17, 4)) * band * 0.7;
        mx(col, pal.c1, pal.c2, tint);
        const k = (j * sw + i) * 4, lit = (1 - dust) * 0.62;
        for (let m = 0; m < 3; m++) d[k + m] = Math.min(255, pal.base[m] + (col[m] * mass * 0.9 + pal.c3[m] * hl * 0.6) * lit);
        d[k + 3] = 255;
      }
      if ((j & 7) === 7) await W.step(gen);
    }
    nc.putImageData(img, 0, 0);
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    c.drawImage(nb, 0, 0, bw, bh);

    // Far stars: thousands of 1px points, denser along the galactic band.
    const area = w * h / (1920 * 1080), dens = W.S.stardensity / 100, far = Math.round(5200 * area * dens);
    for (let n = 0; n < far; n++) {
      const x = rnd() * bw, y = rnd() * bh;
      if (rnd() > 0.2 + 0.8 * bandAt(x, y)) continue;
      const s = (0.4 + rnd() * rnd() * 1.1) * u;
      c.globalAlpha = 0.25 + rnd() * 0.7; const sc2 = STAR_COL[(rnd() * 5) | 0];
      c.fillStyle = W.rgb(sc2); c.fillRect(x, y, Math.max(1, s), Math.max(1, s));
    }
    c.globalAlpha = 1;
    await W.step(gen);
    drawGalaxy(c, bw * 0.86, bh * 0.2, bw * 0.075, -0.5, 0.5);
    W.persist(bg);
  }

  function drawGalaxy(c, x, y, size, rot, tilt) {
    c.save(); c.translate(x, y); c.rotate(rot); c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(0, 0, 0, 0, 0, size * 0.7);
    g.addColorStop(0, 'rgba(255,230,190,0.75)'); g.addColorStop(0.18, 'rgba(255,205,150,0.28)'); g.addColorStop(1, 'rgba(120,150,255,0)');
    c.save(); c.scale(1, tilt); c.fillStyle = g; c.fillRect(-size, -size, size * 2, size * 2); c.restore();
    for (let k = 0; k < 4200; k++) {
      const arm = k & 1, t = Math.pow(rnd(), 0.75), r = t * size;
      const th = arm * Math.PI + t * 5.4, sp = size * 0.05 * (1.1 - t * 0.5) * (rnd() + rnd() + rnd() - 1.5);
      const gx = Math.cos(th) * r + sp, gy = (Math.sin(th) * r + sp) * tilt;
      c.globalAlpha = (0.15 + rnd() * 0.55) * (1 - t * 0.5);
      c.fillStyle = t < 0.3 ? '#ffe2b0' : rnd() < 0.12 ? '#ff9ec0' : '#9cb8ff';
      c.fillRect(gx, gy, u, u);
    }
    c.restore();
  }

  // ---------- mid stars (parallax) and animated stars ----------
  function bakeStars() {
    const { w, h } = W.L, mw = w + pad * 2, mh = h + pad * 2, area = w * h / (1920 * 1080), dens = W.S.stardensity / 100;
    mid = W.makeCanvas(mw, mh);
    const c = mid.getContext('2d'); c.globalCompositeOperation = 'lighter';
    const nm = Math.round(900 * area * dens);
    for (let n = 0; n < nm; n++) {
      const x = rnd() * mw, y = rnd() * mh;
      if (rnd() > 0.3 + 0.7 * bandAt(x, y)) continue;
      const s = (1.4 + rnd() * rnd() * 2.6) * u;
      c.globalAlpha = 0.45 + rnd() * 0.55; c.drawImage(dots[(rnd() * 5) | 0], x - s, y - s, s * 2, s * 2);
    }
    c.globalAlpha = 1; W.persist(mid);
    twinkles = [];
    const nt = Math.round(240 * area * dens);
    for (let n = 0; n < nt; n++) {
      const x = rnd() * mw, y = rnd() * mh;
      if (rnd() > 0.35 + 0.65 * bandAt(x, y)) continue;
      twinkles.push({ x, y, s: (1.4 + rnd() * 2.2) * u, c: (rnd() * 5) | 0, ph: rnd() * TAU, sp: 0.6 + rnd() * 1.9, a: 0.5 + rnd() * 0.5 });
    }
    heroes = [];
    for (let n = 0; n < 9; n++) heroes.push({ x: rnd() * mw, y: rnd() * mh, s: (34 + rnd() * 50) * u, c: (rnd() * 5) | 0, ph: rnd() * TAU, sp: 0.4 + rnd() * 0.8 });
  }

  // ---------- spheres ----------
  const hash = hh;
  function craterField(lon, lat) {
    let v = 0;
    for (let s = 0; s < 3; s++) {
      const k = 6 * Math.pow(2.3, s), gx = lon * k, gy = lat * k, ix = Math.floor(gx), iy = Math.floor(gy);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const cx = ix + dx, cy = iy + dy;
        if (hash(cx, cy, s * 3 + 1) > 0.5) continue;
        const ox = cx + 0.15 + 0.7 * hash(cx, cy, s * 3 + 2), oy = cy + 0.15 + 0.7 * hash(cx, cy, s * 3 + 3);
        const d = Math.hypot(gx - ox, gy - oy) / (0.22 + 0.3 * hash(cx, cy, s * 3 + 7));
        if (d < 1) v -= (1 - d * d) * 0.5; else if (d < 1.25) v += (1 - (d - 1) / 0.25) * 0.18;
      }
    }
    return v;
  }

  // Paints a sphere's surface into an albedo canvas by sampling texel(lon, lat, out) per pixel.
  // out = [r, g, b, lightAlpha, lr, lg, lb]; lights (cities, lava) go to a second canvas.
  async function bakeSphere(gen, S, tilt, texel, wantLights) {
    const alb = W.makeCanvas(S, S), a = alb.getContext('2d'), img = a.createImageData(S, S), d = img.data;
    let lights = null, lctx = null, limg = null, ld = null;
    if (wantLights) { lights = W.makeCanvas(S, S); lctx = lights.getContext('2d'); limg = lctx.createImageData(S, S); ld = limg.data; }
    const R = S / 2, ct = Math.cos(tilt), st = Math.sin(tilt), o = new Float64Array(7);
    for (let j = 0; j < S; j++) {
      const y = (j + 0.5) / R - 1;
      for (let i = 0; i < S; i++) {
        const x = (i + 0.5) / R - 1, r2 = x * x + y * y;
        if (r2 >= 1.01) continue;
        const rr = Math.sqrt(r2), z = Math.sqrt(Math.max(0, 1 - r2));
        const xr = x * ct + y * st, yr = -x * st + y * ct;
        o[3] = 0; texel(Math.atan2(xr, z), Math.asin(W.clamp(yr, -1, 1)), o);
        const k = (j * S + i) * 4, al = W.clamp((1 - rr) * R / 1.5 + 0.5, 0, 1);
        d[k] = o[0]; d[k + 1] = o[1]; d[k + 2] = o[2]; d[k + 3] = al * 255;
        if (ld) { ld[k] = o[4]; ld[k + 1] = o[5]; ld[k + 2] = o[6]; ld[k + 3] = o[3] * al; }
      }
      if ((j & 15) === 15) await W.step(gen);
    }
    a.putImageData(img, 0, 0); W.persist(alb);
    if (lctx) { lctx.putImageData(limg, 0, 0); W.persist(lights); }
    return { alb, lights };
  }

  function planetTexel(type, N) {
    const t0 = [0, 0, 0], t1 = [0, 0, 0], t2 = [0, 0, 0];
    if (type === 'ocean') {
      const DEEP = [8, 30, 84], SHAL = [32, 118, 156], LOW = [58, 112, 62], DRY = [156, 132, 86], HIGH = [122, 108, 98], ICE = [236, 242, 248], CLOUD = [246, 249, 252];
      return (lon, lat, o) => {
        const h = N.fbm(lon * 1.15 + 2.7, lat * 1.5 + 1.3, 6), land = h > 0.52;
        if (land) {
          mx(t0, LOW, DRY, W.smooth(0.4, 0.7, N.fbm(lon * 2 + 20, lat * 3, 4)));
          mx(t0, t0, HIGH, W.smooth(0.58, 0.72, h));
        } else mx(t0, DEEP, SHAL, W.smooth(0.36, 0.52, h));
        mx(t0, t0, ICE, W.smooth(1.1, 1.22, Math.abs(lat) + (N.n2(lon * 5, lat * 5) - 0.5) * 0.25));
        const cover = W.smooth(0.5, 0.72, N.fbm(lon * 2.2 + 40, lat * 4 + 7, 5));
        mx(t0, t0, CLOUD, cover * 0.85);
        o[0] = t0[0]; o[1] = t0[1]; o[2] = t0[2];
        if (land && cover < 0.5 && Math.abs(lat) < 1.1 && N.fbm(lon * 6 + 60, lat * 6, 3) > 0.55 && N.n2(lon * 70, lat * 70) > 0.74) { o[3] = 255; o[4] = 255; o[5] = 200; o[6] = 120; }
      };
    }
    if (type === 'ember') {
      const A = [86, 46, 34], B = [196, 112, 62], PALE = [214, 164, 124], DARK = [32, 18, 18], CAP = [226, 208, 198];
      return (lon, lat, o) => {
        const h = N.fbm(lon * 1.4 + 8, lat * 1.8, 6), rid = N.ridged(lon * 3 + 11, lat * 3.6, 5);
        mx(t0, A, B, h); mx(t0, t0, PALE, W.smooth(0.62, 0.74, h) * 0.7);
        mx(t0, t0, DARK, W.smooth(0.78, 0.92, rid) * 0.85);
        mx(t0, t0, CAP, W.smooth(1.2, 1.35, Math.abs(lat)) * 0.8);
        o[0] = t0[0]; o[1] = t0[1]; o[2] = t0[2];
        const lava = W.smooth(0.9, 0.97, rid), glow = W.smooth(0.84, 0.95, rid) * 0.3;
        o[3] = (lava + glow) * 255; o[4] = 255; o[5] = 110 + lava * 60; o[6] = 40;
      };
    }
    const G = [[238, 222, 186], [214, 170, 118], [172, 112, 72], [120, 76, 54]];
    return (lon, lat, o) => {
      const warp = N.fbm(lon * 1.2 + 4, lat * 2.0, 4), turb = N.fbm(lon * 4 + 9, lat * 13, 4);
      const b = lat * 5.6 + (warp - 0.5) * 2.2 + (turb - 0.5) * 0.4;
      const v = W.smooth(0.12, 0.88, 0.5 + 0.5 * Math.sin(b * 2.6) * (0.75 + 0.25 * Math.sin(b * 1.1 + 1)));
      mx(t0, G[0], G[1], v); mx(t1, G[2], G[3], turb); mx(t0, t0, t1, W.smooth(0.45, 0.9, turb) * 0.5 * (1 - v));
      mx(t0, t0, [120, 132, 156], W.smooth(1.05, 1.45, Math.abs(lat)) * 0.6);
      const sd = Math.hypot((lon + 0.35) / 0.32, (lat - 0.38) / 0.17);
      if (sd < 1.7) {
        mx(t0, t0, [205, 92, 64], W.smooth(1.5, 0.4, sd) * 0.8);
        mx(t0, t0, [244, 226, 200], Math.max(0, 1 - Math.abs(sd - 1.25) * 5) * 0.5);
      }
      o[0] = t0[0]; o[1] = t0[1]; o[2] = t0[2];
    };
  }

  function moonTexel(N) {
    const t0 = [0, 0, 0], BASE = [158, 152, 146], MARIA = [86, 88, 96];
    return (lon, lat, o) => {
      const n = N.fbm(lon * 2.5 + 3, lat * 3, 5), maria = W.smooth(0.5, 0.62, N.fbm(lon * 1.1 + 9, lat * 1.4, 3));
      mx(t0, BASE, MARIA, maria * 0.9);
      const k = (0.75 + n * 0.5) * (1 + craterField(lon, lat) * 0.35);
      o[0] = t0[0] * k; o[1] = t0[1] * k; o[2] = t0[2] * k;
    };
  }

  // Re-lights a sphere for light angle `a` (the direction toward the star, in screen space) with composites only.
  function shadeSphere(o, a) {
    const S = o.S, R = S / 2, c = o.core.getContext('2d'), cx = Math.cos(a), cy = Math.sin(a);
    const axis = (x, y, from, to) => { const g = x.createLinearGradient(R - cx * R, R - cy * R, R + cx * R, R + cy * R); from(g); return g; };
    const bright = d => Math.max(0, d * LXY + LZ * Math.sqrt(1 - d * d));
    const col = [0, 0, 0];
    c.globalCompositeOperation = 'copy'; c.drawImage(o.alb, 0, 0, S, S);
    c.globalCompositeOperation = 'multiply';
    c.fillStyle = axis(c, 0, g => { for (let k = 0; k <= 12; k++) g.addColorStop(k / 12, W.rgb(mx(col, o.amb, WARM, Math.pow(bright(-1 + k / 6), 0.8)))); });
    c.fillRect(0, 0, S, S);
    const lg = c.createRadialGradient(R, R, R * 0.7, R, R, R);
    lg.addColorStop(0, 'rgb(255,255,255)'); lg.addColorStop(1, `rgb(${o.limb},${o.limb},${o.limb + 5})`);
    c.fillStyle = lg; c.fillRect(0, 0, S, S);
    c.globalCompositeOperation = 'destination-in'; c.drawImage(o.alb, 0, 0, S, S);
    if (o.lights || o.atmo) {
      const t = o.tmp.getContext('2d');
      if (o.lights) {
        t.globalCompositeOperation = 'copy'; t.drawImage(o.lights, 0, 0, S, S);
        t.globalCompositeOperation = 'destination-in';
        t.fillStyle = axis(t, 0, g => { for (let k = 0; k <= 12; k++) g.addColorStop(k / 12, W.rgb([0, 0, 0], W.smooth(0.22, 0, bright(-1 + k / 6)))); });
        t.fillRect(0, 0, S, S);
        c.globalCompositeOperation = 'lighter'; c.drawImage(o.tmp, 0, 0);
      }
      if (o.atmo) {
        t.globalCompositeOperation = 'copy';
        const rg = t.createRadialGradient(R, R, R * 0.8, R, R, R);
        rg.addColorStop(0, W.rgb(o.atmo, 0)); rg.addColorStop(1, W.rgb(o.atmo, 0.6));
        t.fillStyle = rg; t.fillRect(0, 0, S, S);
        t.globalCompositeOperation = 'destination-in';
        t.fillStyle = axis(t, 0, g => { for (let k = 0; k <= 12; k++) g.addColorStop(k / 12, W.rgb([0, 0, 0], 0.1 + 0.9 * W.smooth(0.0, 0.6, bright(-1 + k / 6)))); });
        t.fillRect(0, 0, S, S);
        c.globalCompositeOperation = 'source-atop'; c.drawImage(o.tmp, 0, 0);
      }
    }
    c.globalCompositeOperation = 'source-over';
    if (o.lit !== o.core) { // atmosphere halo around the disc, brighter toward the star
      const p = o.pad, l = o.lit.getContext('2d'), M = R + p;
      l.globalCompositeOperation = 'copy';
      const hg = l.createRadialGradient(M, M, R * 0.92, M, M, M);
      hg.addColorStop(0, W.rgb(o.atmo, 0.42)); hg.addColorStop(0.3, W.rgb(o.atmo, 0.12)); hg.addColorStop(1, W.rgb(o.atmo, 0));
      l.fillStyle = hg; l.fillRect(0, 0, M * 2, M * 2);
      l.globalCompositeOperation = 'destination-in';
      const ag = l.createLinearGradient(M - cx * R, M - cy * R, M + cx * R, M + cy * R);
      ag.addColorStop(0, 'rgba(0,0,0,0.12)'); ag.addColorStop(0.7, 'rgba(0,0,0,0.8)'); ag.addColorStop(1, 'rgba(0,0,0,1)');
      l.fillStyle = ag; l.fillRect(0, 0, M * 2, M * 2);
      l.globalCompositeOperation = 'source-over'; l.drawImage(o.core, p, p);
    }
  }

  function makeSphereState(S, alb, lights, amb, limb, atmo, pad) {
    const core = W.makeCanvas(S, S), o = { S, alb, lights, amb, limb, atmo, pad: pad || 0, core };
    o.lit = pad ? W.makeCanvas(S + pad * 2, S + pad * 2) : core;
    if (lights || atmo) o.tmp = W.makeCanvas(S, S);
    return o;
  }

  // ---------- rings ----------
  function paintRing(R, flat) {
    const inner = R * 1.32, outer = R * 2.18, Wd = Math.ceil(outer * 2) + 4, Hd = Math.ceil(outer * 2 * flat) + 4;
    const alb = W.makeCanvas(Wd, Hd), c = alb.getContext('2d'), cx = Wd / 2, cy = Hd / 2, n = Math.ceil((outer - inner) / 0.7);
    const gauss = (f, m, s) => Math.exp(-((f - m) * (f - m)) / (2 * s * s));
    let walk = 0.5; c.lineWidth = 1.5;
    for (let i = 0; i <= n; i++) {
      const f = i / n, r = inner + f * (outer - inner);
      walk = W.clamp(walk + (rnd() - 0.5) * 0.3, 0.15, 0.95);
      let a = (0.3 + 0.6 * walk) * (1 - 0.95 * gauss(f, 0.4, 0.025) - 0.55 * gauss(f, 0.72, 0.012)) * W.smooth(0, 0.04, f) * W.smooth(1, 0.93, f);
      a *= 0.65 + 0.5 * gauss(f, 0.62, 0.18);
      c.strokeStyle = W.rgb(W.mix([186, 164, 134], [238, 224, 192], walk), W.clamp(a, 0, 0.95));
      c.beginPath(); c.ellipse(cx, cy, r, r * flat, 0, 0, TAU); c.stroke();
    }
    W.persist(alb);
    return { alb, lit: W.makeCanvas(Wd, Hd), Wd, Hd, flat };
  }

  function lightRing(a) { // the planet's shadow falls on the ring on the side away from the star
    const r = ring, c = r.lit.getContext('2d'), R = planet.S / 2, tilt = planet.tilt;
    c.globalCompositeOperation = 'copy'; c.drawImage(r.alb, 0, 0);
    const lx = Math.cos(a - tilt), ly = Math.sin(a - tilt) / r.flat, n = Math.hypot(lx, ly) || 1;
    const sx = r.Wd / 2 - lx / n * R * 1.5, sy = r.Hd / 2 - ly / n * R * 1.5 * r.flat;
    c.globalCompositeOperation = 'source-atop';
    c.save(); c.translate(sx, sy); c.scale(1, r.flat);
    const g = c.createRadialGradient(0, 0, R * 0.75, 0, 0, R * 1.08);
    g.addColorStop(0, 'rgba(4,5,12,0.85)'); g.addColorStop(1, 'rgba(4,5,12,0)');
    c.fillStyle = g; c.fillRect(-R * 1.2, -R * 1.2, R * 2.4, R * 2.4); c.restore();
    c.globalCompositeOperation = 'source-over';
  }

  // ---------- rocks ----------
  function lightRocks(a) {
    const lx = Math.cos(a), ly = Math.sin(a);
    rockPts.forEach((rk, i) => {
      const c = rockSp[i].sharp.getContext('2d'); c.clearRect(0, 0, 64, 64);
      c.beginPath(); rk.pts.forEach((p, k) => { const x = 32 + Math.cos(p.a) * p.r * 26, y = 32 + Math.sin(p.a) * p.r * 26; k ? c.lineTo(x, y) : c.moveTo(x, y); }); c.closePath();
      const g = c.createLinearGradient(32 - lx * 26, 32 - ly * 26, 32 + lx * 26, 32 + ly * 26);
      g.addColorStop(0, '#07080e'); g.addColorStop(0.5, '#2a2a33'); g.addColorStop(1, '#cfc7ba');
      c.fillStyle = g; c.fill();
      c.globalCompositeOperation = 'source-atop';
      for (const cr of rk.craters) { c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.arc(cr.x, cr.y, cr.r, 0, TAU); c.fill(); }
      c.globalCompositeOperation = 'source-over';
      const s = rockSp[i].soft.getContext('2d'); s.clearRect(0, 0, 64, 64); s.filter = 'blur(1.8px)'; s.drawImage(rockSp[i].sharp, 0, 0); s.filter = 'none';
    });
  }

  // ---------- build ----------
  async function init(gen) {
    const { w, h } = W.L; u = h / 1080; pad = Math.ceil(w * 0.02); rnd = W.rng(W.S.seed * 31 + 5);
    dots = STAR_COL.map(mkDot); heroSp = STAR_COL.map(mkHero); glowIce = mkGlow([180, 215, 255]); glowEng = mkGlow([110, 170, 255]);
    meteors = []; comet = null; ship = null; rocks = []; lightKey = ''; dirty = [];
    nextComet = 40 + rnd() * 30; nextShip = 18 + rnd() * 10; nextMeteor = 3 + rnd() * 4;
    await bakeBackground(gen); await W.step(gen);
    bakeStars(); await W.step(gen);

    const type = W.S.planet, N = W.Noise(W.S.seed * 13 + 1), R = Math.round(h * 0.2), S = R * 2;
    const tilt = type === 'ringed' ? -0.32 : -0.18;
    const surf = await bakeSphere(gen, S, tilt, planetTexel(type, N), type !== 'ringed');
    const atmo = { ringed: [255, 226, 190], ocean: [110, 170, 255], ember: [255, 150, 90] }[type];
    planet = makeSphereState(S, surf.alb, surf.lights, type === 'ocean' ? [10, 14, 30] : [14, 14, 22], type === 'ringed' ? 190 : 150, atmo, Math.round(R * 0.22));
    planet.tilt = tilt; planet.cx = W.L.w * (type === 'ringed' ? 0.66 : 0.7); planet.cy = h * 0.6;
    ring = type === 'ringed' ? paintRing(R, 0.24) : null;
    await W.step(gen);

    const Rm = Math.round(R * 0.17), ms = await bakeSphere(gen, Rm * 2, 0, moonTexel(N), false);
    moon = makeSphereState(Rm * 2, ms.alb, null, [10, 12, 24], 120, null, 0);
    moon.phase0 = rnd() * TAU; moon.a = R * (type === 'ringed' ? 2.65 : 2.2); moon.b = R * 0.5;

    rockPts = []; rockSp = [];
    for (let i = 0; i < 6; i++) {
      const pts = [], np = 9 + ((rnd() * 4) | 0);
      for (let k = 0; k < np; k++) pts.push({ a: k / np * TAU, r: 0.62 + rnd() * 0.38 });
      const craters = []; for (let k = 0; k < 3; k++) craters.push({ x: 20 + rnd() * 24, y: 20 + rnd() * 24, r: 2 + rnd() * 4 });
      rockPts.push({ pts, craters }); rockSp.push({ sharp: W.makeCanvas(64, 64), soft: W.makeCanvas(64, 64) });
    }
    if (W.S.asteroids) {
      const n = Math.round(34 * Math.min(1.5, w / 1920));
      for (let i = 0; i < n; i++) {
        const cls = i < n * 0.55 ? 0 : i < n * 0.88 ? 1 : 2, m = 120 * u;
        rocks.push({
          cls, sp: rockSp[(rnd() * 6) | 0], flip: rnd() < 0.5, x: -m + rnd() * (w + m * 2), y: rnd() * h, m,
          size: [rnd() * 4 + 4, rnd() * 8 + 10, rnd() * 20 + 34][cls] * u * 1.4,
          vx: -(5 + rnd() * 9) * (0.7 + cls * 0.9) * u, vy: (rnd() - 0.5) * 3 * u, depth: [8, 22, 60][cls] * u * 1.5, a: [0.65, 0.85, 1][cls]
        });
      }
    }
  }

  function lightAngle(env) { return ((env.h - 6) / 24) * TAU - Math.PI; }

  function relightOne(name, a) {
    if (name === 'planet') shadeSphere(planet, a);
    else if (name === 'ring' && ring) lightRing(a);
    else if (name === 'moon') shadeSphere(moon, a);
    else if (name === 'rocks') lightRocks(a);
  }

  async function prepare(gen, env) {
    lightA = lightAngle(env); lightKey = String(Math.round(lightA / TAU * 240));
    for (const n of ['planet', 'ring', 'moon', 'rocks']) { relightOne(n, lightA); await W.step(gen); }
    dirty = [];
  }

  // ---------- events ----------
  function spawnComet() {
    const { w, h } = W.L, right = rnd() < 0.5, dur = 55 + rnd() * 25;
    comet = { x: right ? w * 1.06 : -w * 0.06, y: h * (0.08 + 0.35 * rnd()), vx: (right ? -1 : 1) * w * 1.18 / dur, vy: h * (0.2 + 0.2 * rnd()) / dur };
  }
  function spawnShip() {
    const { w, h } = W.L, dir = rnd() < 0.5 ? -1 : 1, dur = 45 + rnd() * 20;
    ship = { x: dir > 0 ? -60 * u : w + 60 * u, y: h * (0.15 + 0.55 * rnd()), vx: dir * w * 1.1 / dur, vy: (rnd() - 0.5) * 8 * u, dir, ph: rnd() * 10 };
  }
  function spawnMeteor() {
    const { w, h } = W.L, ang = Math.PI * (0.6 + rnd() * 0.25), sp = (1300 + rnd() * 700) * u, life = 0.5 + rnd() * 0.5;
    meteors.push({ x: w * (0.15 + 0.85 * rnd()), y: h * rnd() * 0.5, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, t: 0, life, len: (140 + rnd() * 160) * u });
  }

  function drawComet(ctx, dt) {
    const { w, h } = W.L, c = comet;
    c.x += c.vx * dt; c.y += c.vy * dt;
    if (c.x < -w * 0.4 || c.x > w * 1.4 || c.y > h * 1.2) { comet = null; return; }
    const tx = -Math.cos(lightA), ty = -Math.sin(lightA), len = w * 0.2, nx = -ty, ny = tx;
    ctx.globalCompositeOperation = 'lighter';
    for (const [wd, col, al, l] of [[12 * u, [255, 236, 200], 0.34, 0.8], [3.5 * u, [140, 190, 255], 0.55, 1]]) {
      const g = ctx.createLinearGradient(c.x, c.y, c.x + tx * len * l, c.y + ty * len * l);
      g.addColorStop(0, W.rgb(col, al)); g.addColorStop(1, W.rgb(col, 0));
      ctx.fillStyle = g; ctx.beginPath();
      ctx.moveTo(c.x + nx * wd * 0.4, c.y + ny * wd * 0.4);
      ctx.quadraticCurveTo(c.x + tx * len * l * 0.5 + nx * wd * 0.9 + 12 * u, c.y + ty * len * l * 0.5 + ny * wd * 0.9 + 6 * u, c.x + tx * len * l + nx * wd * 2.2, c.y + ty * len * l + ny * wd * 2.2);
      ctx.lineTo(c.x + tx * len * l - nx * wd * 2.2, c.y + ty * len * l - ny * wd * 2.2);
      ctx.quadraticCurveTo(c.x + tx * len * l * 0.5 - nx * wd * 0.9 + 12 * u, c.y + ty * len * l * 0.5 - ny * wd * 0.9 + 6 * u, c.x - nx * wd * 0.4, c.y - ny * wd * 0.4);
      ctx.fill();
    }
    const s = 34 * u; ctx.drawImage(glowIce, c.x - s, c.y - s, s * 2, s * 2);
    ctx.globalCompositeOperation = 'source-over';
  }

  function drawShip(ctx, dt, t) {
    const { w } = W.L, s = ship;
    s.x += s.vx * dt; s.y += s.vy * dt;
    if (s.x < -90 * u || s.x > w + 90 * u) { ship = null; return; }
    const k = 1.15 * u, lx = Math.cos(lightA) * s.dir, ly = Math.sin(lightA);
    ctx.save(); ctx.translate(s.x - px(10 * u), s.y); ctx.scale(s.dir * k, k);
    // engine glow (behind, additive)
    ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(glowEng, -46, -14, 36, 28);
    ctx.globalCompositeOperation = 'source-over';
    const hull = ctx.createLinearGradient(-lx * 6, -ly * 6, lx * 6, ly * 6);
    hull.addColorStop(0, '#d4dce8'); hull.addColorStop(1, '#262a38');
    ctx.fillStyle = hull;
    ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(10, -3.2); ctx.lineTo(-12, -4.2); ctx.lineTo(-20, -3); ctx.lineTo(-20, 3); ctx.lineTo(-12, 4.2); ctx.lineTo(10, 3.2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#4a5064';
    ctx.beginPath(); ctx.moveTo(-5, -4); ctx.lineTo(-13, -9.5); ctx.lineTo(-18, -9.5); ctx.lineTo(-16, -3.6); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-5, 4); ctx.lineTo(-13, 9.5); ctx.lineTo(-18, 9.5); ctx.lineTo(-16, 3.6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#12141c'; ctx.fillRect(-22, -2.4, 2.5, 4.8);
    ctx.fillStyle = 'rgba(150,215,255,0.9)'; ctx.beginPath(); ctx.ellipse(12, -1, 3.4, 1.2, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,224,150,0.85)'; for (let x = -8; x <= 4; x += 3.2) ctx.fillRect(x, 0.6, 1.1, 0.9);
    if (Math.sin((t + s.ph) * 3.2) > 0.55) { ctx.fillStyle = '#ff4a4a'; ctx.beginPath(); ctx.arc(-17.5, -9.6, 1, 0, TAU); ctx.fill(); }
    if (Math.sin((t + s.ph) * 3.2 + 2.2) > 0.55) { ctx.fillStyle = '#5cff8c'; ctx.beginPath(); ctx.arc(-17.5, 9.6, 1, 0, TAU); ctx.fill(); }
    if ((t + s.ph) % 2.4 < 0.1) { ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(glowIce, 8, -8, 16, 16); }
    ctx.restore();
  }

  function drawMeteors(ctx, dt) {
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (let i = meteors.length - 1; i >= 0; i--) {
      const m = meteors[i]; m.t += dt; m.x += m.vx * dt; m.y += m.vy * dt;
      if (m.t > m.life) { meteors.splice(i, 1); continue; }
      const f = Math.sin(Math.PI * m.t / m.life), sp = Math.hypot(m.vx, m.vy), dx = m.vx / sp * m.len, dy = m.vy / sp * m.len;
      const g = ctx.createLinearGradient(m.x, m.y, m.x - dx, m.y - dy);
      g.addColorStop(0, W.rgb([255, 255, 255], 0.9 * f)); g.addColorStop(1, W.rgb([160, 200, 255], 0));
      ctx.strokeStyle = g; ctx.lineWidth = 1.6 * u; ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(m.x - dx, m.y - dy); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // ---------- frame ----------
  function moonPos(now) {
    const ph = now / 1000 * (TAU / 1200) + moon.phase0, s = Math.sin(ph), c = Math.cos(ph), t = -0.12;
    const x = moon.a * c, y = moon.b * s;
    return { x: planet.cx + x * Math.cos(t) - y * Math.sin(t), y: planet.cy + x * Math.sin(t) + y * Math.cos(t), back: s < 0, k: 1 + 0.12 * s };
  }

  function draw(ctx, cv, env, t, dt) {
    const { w, h } = W.L, au = W.S.audioreact ? W.audio : { level: 0, bass: 0 };
    lightA = lightAngle(env);
    const key = String(Math.round(lightA / TAU * 240));
    if (key !== lightKey) { lightKey = key; dirty = ['planet', 'ring', 'moon', 'rocks']; }
    if (dirty.length) relightOne(dirty.shift(), lightA);

    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(bg, -pad - px(pad / 2) * 0.5, -pad - py(pad / 2) * 0.5);
    ctx.drawImage(mid, -pad - px(pad / 2), -pad - py(pad / 2));

    // twinkling stars and hero stars share the mid layer's parallax
    const ox = -pad - px(pad / 2), oy = -pad - py(pad / 2), amp = 0.4 + au.level * 0.5;
    ctx.globalCompositeOperation = 'lighter';
    for (const s of twinkles) {
      const a = s.a * (1 - amp + amp * (0.5 + 0.5 * Math.sin(t * s.sp + s.ph)));
      ctx.globalAlpha = a; ctx.drawImage(dots[s.c], s.x + ox - s.s, s.y + oy - s.s, s.s * 2, s.s * 2);
    }
    for (const s of heroes) {
      const k = s.s * (1 + au.bass * 0.35 + 0.08 * Math.sin(t * s.sp + s.ph));
      ctx.globalAlpha = 0.7 + 0.3 * Math.sin(t * s.sp * 1.7 + s.ph); ctx.drawImage(heroSp[s.c], s.x + ox - k, s.y + oy - k, k * 2, k * 2);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';

    if (W.S.comets && comet) drawComet(ctx, dt);

    // planet group: ring back, moon (if behind), planet, ring front, moon (if in front)
    const pcx = planet.cx - px(w * 0.01), pcy = planet.cy - py(w * 0.006);
    const mp = moonPos(Date.now()), mr = moon.S / 2 * mp.k;
    const drawMoon = () => ctx.drawImage(moon.lit, mp.x - px(w * 0.011) - mr, mp.y - py(w * 0.007) - mr, mr * 2, mr * 2);
    if (ring) { ctx.save(); ctx.translate(pcx, pcy); ctx.rotate(planet.tilt); ctx.drawImage(ring.lit, 0, 0, ring.Wd, ring.Hd / 2, -ring.Wd / 2, -ring.Hd / 2, ring.Wd, ring.Hd / 2); ctx.restore(); }
    if (mp.back) drawMoon();
    const half = planet.lit.width / 2; ctx.drawImage(planet.lit, pcx - half, pcy - half);
    if (ring) {
      ctx.save(); ctx.translate(pcx, pcy); ctx.rotate(planet.tilt);
      ctx.drawImage(ring.lit, 0, ring.Hd / 2, ring.Wd, ring.Hd / 2, -ring.Wd / 2, 0, ring.Wd, ring.Hd / 2); ctx.restore();
    }
    if (!mp.back) drawMoon();

    for (const r of rocks) {
      r.x += r.vx * dt; r.y += r.vy * dt;
      if (r.x < -r.m) r.x += w + r.m * 2; if (r.y < -r.m) r.y += h + r.m * 2; else if (r.y > h + r.m) r.y -= h + r.m * 2;
      const sp = r.cls === 2 ? r.sp.soft : r.sp.sharp, x = r.x - px(r.depth), y = r.y - py(r.depth * 0.6), s = r.size;
      ctx.globalAlpha = r.a;
      if (r.flip) { ctx.save(); ctx.translate(x, y); ctx.scale(-1, 1); ctx.drawImage(sp, -s / 2, -s / 2, s, s); ctx.restore(); }
      else ctx.drawImage(sp, x - s / 2, y - s / 2, s, s);
    }
    ctx.globalAlpha = 1;

    nextComet -= dt; nextShip -= dt; nextMeteor -= dt;
    if (W.S.comets && !comet && nextComet < 0) { spawnComet(); nextComet = 180 + rnd() * 240; }
    if (W.S.ship && !ship && nextShip < 0) { spawnShip(); nextShip = 120 + rnd() * 180; }
    if (W.S.shootingstars && (nextMeteor < 0 || (au.bass > 0.75 && nextMeteor < 6 && meteors.length < 2))) { spawnMeteor(); nextMeteor = 5 + rnd() * 12; }
    if (ship) drawShip(ctx, dt, t);
    if (meteors.length) drawMeteors(ctx, dt);
  }

  return { init, prepare, draw, spawnComet, spawnShip, spawnMeteor };
})();

// Draw order, back to front.
W.SCENE = [
  W.Space,
  { init: () => W.Post.init(), draw: (ctx, cv) => W.Post.apply(ctx, cv, { golden: 0, night: 1, sun: { e: -1 } }) }
];
