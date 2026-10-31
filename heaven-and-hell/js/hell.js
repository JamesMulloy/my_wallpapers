// Hell, the canonical right side of the border: a smoke ceiling lit from below, jagged black ranges, an
// erupting volcano, a fortress with burning windows, a lava sea flowing toward the border, ash and bats.
// Canvases are in local coordinates starting at W.L.x0 (the left edge of the rift strip).
W.Hell = (() => {
  const SMOKE = [
    { y1: 0.2, amp: 0.08, scale: 260, soft: 60, contrast: 3, speed: 2.5, par: 3 },
    { y1: 0.3, amp: 0.1, scale: 200, soft: 50, contrast: 4.2, speed: -5.5, par: 7 }
  ];
  let L, sc, x0, hw, vx, vy, fx, sky, smoke = [], far, mid, fg, cracks, lava, lavaTop, pm;
  let windows = [], bats = [], ash = [], plume = [], bombs = [], bubbles = [], bolt = null, flash = 0;
  let nextBolt = 7, nextErupt = 14, nextBubble = 0, nextPuff = 0, smokeSpr, bombSpr, glowSpr;

  async function init(gen) {
    L = W.L; sc = L.sc; x0 = L.x0; hw = L.w - x0; pm = Math.ceil(22 * sc);
    const side = L.w - L.bx;
    vx = L.bx + side * 0.52; vy = L.h * 0.43; fx = L.bx + side * 0.83;
    const rnd = W.rng(W.S.seed + 666);
    bakeSky(); await W.step(gen);
    smoke = [];
    for (const def of SMOKE) smoke.push(await bakeSmoke(gen, def, rnd));
    await bakeFar(gen, rnd);
    await bakeMid(gen, rnd);
    await bakeLava(gen, rnd);
    await bakeFg(gen, rnd);
    smokeSpr = W.glowSprite(40 * sc, [[0, 'rgba(48,30,28,0.9)'], [0.55, 'rgba(36,22,22,0.45)'], [1, 'rgba(30,18,18,0)']]);
    bombSpr = W.glowSprite(6 * sc, [[0, 'rgba(255,245,200,1)'], [0.35, 'rgba(255,150,50,0.8)'], [1, 'rgba(255,60,0,0)']]);
    glowSpr = W.glowSprite(64, [[0, 'rgba(255,170,80,1)'], [0.3, 'rgba(255,90,20,0.5)'], [1, 'rgba(255,40,0,0)']]);
    const env = W.computeEnv(), life = W.clamp(W.S.life, 0, 200) / 100;
    bats = [];
    for (let i = 0, n = Math.round((env.halloween ? 11 : 6) * life); i < n; i++) bats.push(newBat(rnd));
    ash = [];
    for (let i = 0, n = Math.round(70 * W.clamp(W.S.particles, 0, 300) / 100); i < n; i++) ash.push({ x: x0 + rnd() * hw, y: rnd() * L.h, vy: (12 + rnd() * 22) * sc, sw: 10 + rnd() * 20, f: 0.3 + rnd() * 0.6, ph: rnd() * 6.3, s: (1 + rnd() * 2.2) * sc });
    plume = []; bombs = []; bubbles = []; bolt = null;
  }

  function bakeSky() {
    sky = W.makeCanvas(hw, L.h);
    const c = sky.getContext('2d'), h = L.h;
    let g = c.createLinearGradient(0, 0, 0, h);
    [[0, '#050103'], [0.22, '#140305'], [0.42, '#30080a'], [0.6, '#621408'], [0.76, '#a3300c'], [0.88, '#de5518'], [1, '#ff8a2a']].forEach(([k, v]) => g.addColorStop(k, v));
    c.fillStyle = g; c.fillRect(0, 0, hw, h);
    g = c.createRadialGradient(vx - x0, vy, 0, vx - x0, vy, h * 0.6);
    g.addColorStop(0, 'rgba(255,110,30,0.55)'); g.addColorStop(0.4, 'rgba(200,50,15,0.2)'); g.addColorStop(1, 'rgba(160,30,10,0)');
    c.fillStyle = g; c.fillRect(0, 0, hw, h);
    W.persist(sky);
  }

  // A ceiling of smoke lit from the fires below, tileable so it can drift and wrap.
  async function bakeSmoke(gen, def, rnd) {
    const m = Math.ceil(def.par * sc + 4), cw = Math.ceil(hw + 2 * m), h = L.h, y1 = def.y1 * h, ch = Math.ceil(y1 + def.amp * h + 40 * sc);
    const ks = [1, 2, 3, 5, 7].map(k => [k, rnd() * 6.28, 1 / Math.sqrt(k)]);
    const prof = x => { let s = 0, n = 0; for (const [k, p, a] of ks) { s += a * Math.sin(x / cw * 6.2831853 * k + p); n += a; } return s / n; };
    const c = await W.cloudStrip(gen, {
      w: cw, h: ch, s: 3, seed: (rnd() * 1e6) | 0,
      fx: 1 / (def.scale * sc), fy: 1 / (def.scale * 0.55 * sc), contrast: def.contrast, soft: def.soft * sc, ldir: 1, lstep: 14 * sc, lk: 6,
      depth: 260 * sc, feather: 0.6,
      edge: (X, Y) => y1 + (prof(X) * 0.5 + 0.5) * def.amp * h - Y,
      color: (lit, dep, X, Y) => {
        const glow = Math.pow(lit, 1.4) * (1 - dep * 0.85) * (0.35 + 0.65 * W.smooth(0, ch, Y));
        return W.mix([15, 4, 5], W.mix([110, 24, 12], [255, 128, 44], lit), glow);
      }
    });
    W.persist(c);
    return { c, def, m, cw };
  }

  // Basalt lit from below by the lava: faces turned down and toward the viewer glow orange, more so near the
  // bottom of each layer; the tops catch a rim of the bright sky behind; distance adds red haze.
  function lavaShade(baseY, haze, hazeCol, flatMask) {
    return (nx, ny, nz, depth, X, Y, masked) => {
      if (masked && flatMask) { nx *= 0.25; ny = ny * 0.25 + 0.12; nz = 1; }
      const below = Math.pow(W.smooth(baseY - 0.4 * L.h, baseY, Y), 1.5);
      const dL = Math.max(0, nx * 0.1 + ny * 0.72 + nz * 0.6);
      const rim = masked ? 0 : Math.max(0, -ny - 0.2) * W.smooth(16 * sc, 0, depth);
      const r = 0.3 + dL * below * 3.4 + rim * 2.6, g = 0.12 + dL * below * 1.3 + rim * 1.0, b = 0.1 + dL * below * 0.45 + rim * 0.4;
      const c = [36 * r, 26 * g, 24 * b];
      return haze ? W.mix(c, hazeCol, haze * (1 - 0.4 * below)) : c;
    };
  }

  async function bakeFar(gen, rnd) {
    const h = L.h, cw = hw + pm * 2, base = h * 0.78, bottom = h * 0.93, top = Math.floor(h * 0.3), N = 640, r = W.ridge(rnd, 512, 0.62), ys = new Float32Array(N + 1);
    const cr = 50 * sc;
    for (let i = 0; i <= N; i++) {
      const X = x0 - pm + i / N * cw, dx = X - vx, adx = Math.abs(dx);
      const y = base - (0.04 + 0.27 * W.sample(r, i / N)) * h;
      const cone = adx < cr ? vy + 14 * sc * (1 - (dx / cr) * (dx / cr)) : vy + (adx - cr) * (0.55 + 0.1 * W.sample(r, 1 - i / N));
      ys[i] = Math.min(y, cone) + (rnd() - 0.5) * 3 * sc - top;
    }
    const { c } = await W.rockLayer(gen, {
      w: cw, h: Math.ceil(bottom - top), s: 2, seed: (rnd() * 1e6) | 0, fx: 1 / (95 * sc), fy: 1 / (230 * sc), bump: 30,
      top: X => W.sample(ys, X / cw), shade: lavaShade(base - top, 0.42, [150, 40, 16])
    });
    far = c; far.top = top;
    const m = far.getContext('2d');
    // Lava streams winding down from the crater, softened so they read as glow, not lines.
    const st = W.makeCanvas(cw, far.height), sm = st.getContext('2d');
    sm.lineCap = 'round'; sm.lineJoin = 'round';
    for (let k = 0; k < 7; k++) {
      let x = vx - x0 + pm + (rnd() - 0.5) * cr * 1.6, y = vy - top + 6 * sc;
      const dir = x > vx - x0 + pm ? 1 : -1, end = y + (0.06 + rnd() * 0.18) * h, pts = [[x, y]];
      while (y < end) { y += 5 * sc; x += dir * 5 * sc / 0.6 * (0.55 + rnd() * 0.5) + (rnd() - 0.5) * 6 * sc; pts.push([x, y]); }
      for (const [wid, col] of [[5, '#ff5a14'], [1.6, '#ffc060']]) {
        sm.strokeStyle = col; sm.lineWidth = wid * sc;
        for (let i = 1; i < pts.length; i++) {
          sm.globalAlpha = Math.pow(1 - i / pts.length, 1.3);
          sm.beginPath(); sm.moveTo(pts[i - 1][0], pts[i - 1][1]); sm.lineTo(pts[i][0], pts[i][1]); sm.stroke();
        }
      }
    }
    m.save(); m.globalCompositeOperation = 'source-atop';
    m.filter = `blur(${1.2 * sc}px)`; m.drawImage(st, 0, 0);
    m.filter = `blur(${7 * sc}px)`; m.globalAlpha = 0.8; m.drawImage(st, 0, 0);
    m.restore();
    W.persist(far);
  }

  async function bakeMid(gen, rnd) {
    const h = L.h, cw = hw + pm * 2, base = h * 0.905, top = Math.floor(h * 0.36), N = 960, r = W.ridge(rnd, 512, 0.66), r2 = W.ridge(rnd, 256, 0.7), ys = new Float32Array(N + 1);
    const spikes = [];
    for (let i = 0; i < 9; i++) spikes.push([x0 + rnd() * hw, (0.06 + rnd() * 0.13) * h, (8 + rnd() * 16) * sc]);
    const crag = h * 0.64;
    for (let i = 0; i <= N; i++) {
      const X = x0 - pm + i / N * cw;
      let y = base - (0.04 + 0.17 * W.sample(r, i / N)) * h;
      for (const [sx, sh, sw] of spikes) {
        const d = X - sx, wd = sw * (d < 0 ? 2.2 : 3.6); // leaning needles: one side steeper
        if (Math.abs(d) < wd) y = Math.min(y, base - 0.08 * h - sh * Math.pow(1 - Math.abs(d) / wd, 1.8));
      }
      const dfx = Math.abs(X - fx);
      y = Math.min(y, crag + (W.sample(r2, i / N) - 0.5) * 26 * sc + Math.max(0, dfx - 150 * sc) * (1.2 + W.sample(r2, 1 - i / N)));
      ys[i] = y + (rnd() - 0.5) * 4 * sc - top;
    }
    // Fortress on the crag, drawn as a shape mask and then built from the same stone as the rock.
    const mask = W.makeCanvas(cw, base - top), c = mask.getContext('2d');
    c.translate(0, -top);
    windows = [];
    const X = fx - x0 + pm, b = crag + 6 * sc, s = sc;
    c.fillStyle = '#000';
    const tower = (cx, w, hgt, roof) => {
      c.fillRect(cx - w / 2, b - hgt, w, hgt);
      c.fillRect(cx - w * 0.62, b - hgt, w * 1.24, 7 * s);
      for (let k = -1; k <= 1; k += 2) c.fillRect(cx + k * w * 0.5 - (k > 0 ? 0 : 5 * s), b - hgt * 0.55, 5 * s, hgt * 0.55);
      c.beginPath(); c.moveTo(cx - w * 0.62, b - hgt); c.lineTo(cx - w * 0.1, b - hgt - roof * 0.9); c.lineTo(cx, b - hgt - roof);
      c.lineTo(cx + w * 0.08, b - hgt - roof * 0.92); c.lineTo(cx + w * 0.62, b - hgt); c.closePath(); c.fill();
      for (let wy = b - hgt + 22 * s; wy < b - 30 * s; wy += 38 * s) if (rnd() < 0.7) windows.push([cx - 2 * s - pm, wy, 4 * s, 11 * s, rnd() * 6.3, 0.6 + rnd() * 2]);
    };
    c.fillRect(X - 95 * s, b - 150 * s, 190 * s, 150 * s);
    for (let x = X - 95 * s; x < X + 95 * s; x += 13 * s) c.fillRect(x, b - 159 * s, 7 * s, 10 * s);
    tower(X, 46 * s, 300 * s, 120 * s);
    tower(X - 118 * s, 40 * s, 210 * s, 80 * s); tower(X + 118 * s, 40 * s, 230 * s, 84 * s);
    tower(X - 178 * s, 30 * s, 140 * s, 60 * s); tower(X + 182 * s, 32 * s, 150 * s, 64 * s);
    c.fillRect(X - 185 * s, b - 80 * s, 370 * s, 80 * s);
    for (let x = X - 185 * s; x < X + 185 * s; x += 11 * s) c.fillRect(x, b - 87 * s, 6 * s, 8 * s);
    for (let i = 0; i < 6; i++) windows.push([X - 80 * s + i * 30 * s - pm, b - 120 * s, 5 * s, 13 * s, rnd() * 6.3, 0.6 + rnd() * 2]);
    windows.push([X - 9 * s - pm, b - 32 * s, 18 * s, 32 * s, 0, 0.4, true]); // the gate
    const { c: rock } = await W.rockLayer(gen, {
      w: cw, h: Math.ceil(base - top), s: 2, seed: (rnd() * 1e6) | 0, fx: 1 / (75 * sc), fy: 1 / (170 * sc), bump: 32,
      top: X2 => W.sample(ys, X2 / cw), mask, shade: lavaShade(base - top, 0.1, [80, 18, 8], true)
    });
    mid = rock; mid.top = top;
    // Smoke haze across the fortress's upper half.
    const m = mid.getContext('2d');
    m.globalCompositeOperation = 'source-atop';
    const hz = m.createLinearGradient(0, 0, 0, crag - top);
    hz.addColorStop(0, 'rgba(70,16,10,0.55)'); hz.addColorStop(1, 'rgba(70,16,10,0)');
    m.fillStyle = hz; m.fillRect(0, 0, cw, crag - top);
    m.globalCompositeOperation = 'source-over';
    W.persist(mid);
  }

  // Lava texture: glowing cracks between dark crust, tileable in x, cells growing toward the viewer.
  async function bakeLava(gen, rnd) {
    const h = L.h; lavaTop = Math.round(h * 0.885);
    const P = Math.ceil(hw + pm * 2), lh = h - lavaTop, s = 2, sw = Math.ceil(P / s), sh = Math.ceil(lh / s);
    const N = W.Noise((rnd() * 1e6) | 0), small = W.makeCanvas(sw, sh), sc2 = small.getContext('2d'), img = sc2.createImageData(sw, sh), px = img.data;
    const ramp = [[0, [12, 3, 2]], [0.25, [42, 8, 3]], [0.45, [130, 26, 6]], [0.65, [240, 85, 14]], [0.84, [255, 175, 60]], [1, [255, 236, 160]]];
    const col = v => { for (let i = 1; i < ramp.length; i++) if (v <= ramp[i][0]) return W.mix(ramp[i - 1][1], ramp[i][1], (v - ramp[i - 1][0]) / (ramp[i][0] - ramp[i - 1][0])); return ramp[ramp.length - 1][1]; };
    for (let y = 0; y < sh; y++) {
      const yr = y / sh, persp = 0.3 + yr * 1.4, fy = (y * s) * 0.04 / persp;
      for (let x = 0; x < sw; x++) {
        const X = x * s, u = X / P;
        // Winding veins along two noise isolines (domain-warped so they meander), plus pools of open melt.
        const f = xx => {
          const fx2 = xx * 0.012 / persp, wv = N.fbm(fx2 * 0.5, fy * 0.5 + 3, 3) * 1.6;
          const v1 = N.fbm(fx2 + wv, fy + wv, 5), v2 = N.fbm(fx2 * 1.7 + 11 - wv, fy * 1.7 + wv, 4);
          const vein = Math.max(1 - Math.abs(v1 - 0.5) * 24, 1 - Math.abs(v2 - 0.5) * 30, 0);
          return Math.max(vein * (0.55 + 0.45 * vein), W.smooth(0.7, 0.8, N.fbm(fx2 * 0.4 + 5, fy * 0.4, 3)) * 0.75, 0.22 * N.fbm(fx2 * 3, fy * 3, 2));
        };
        const v = f(X) * (1 - u) + f(X - P) * u;
        const heat = W.clamp(v * 1.05, 0, 1);
        const c = col(heat), i = (y * sw + x) * 4;
        px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = 255;
      }
      if (y % 8 === 0) await W.step(gen);
    }
    sc2.putImageData(img, 0, 0);
    lava = W.makeCanvas(P, lh);
    const lc = lava.getContext('2d');
    lc.imageSmoothingQuality = 'high'; lc.drawImage(small, 0, 0, P, lh);
    // Far edge of the lava sea glows brightest where it meets the dark shore.
    const g = lc.createLinearGradient(0, 0, 0, lh * 0.35);
    g.addColorStop(0, 'rgba(255,190,80,0.55)'); g.addColorStop(1, 'rgba(255,120,30,0)');
    lc.globalCompositeOperation = 'lighter'; lc.fillStyle = g; lc.fillRect(0, 0, P, lh * 0.35);
    W.persist(lava);
  }

  // Black crags standing in the lava, with glowing cracks on a separate layer that pulses.
  async function bakeFg(gen, rnd) {
    const h = L.h, top = Math.floor(h * 0.74), ch = h - top, cw = hw + pm * 2;
    const mask = W.makeCanvas(cw, ch), c = mask.getContext('2d');
    const rocks = [];
    for (let i = 0; i < 5; i++) rocks.push([L.bx + (0.3 + rnd() * 0.68) * (L.w - L.bx) - x0 + pm, (40 + rnd() * 110) * sc, (0.05 + rnd() * 0.13) * h]);
    rocks.push([cw - pm - 40 * sc, 280 * sc, 0.24 * h]);
    c.fillStyle = '#000';
    for (const [X, rw, rh] of rocks) {
      c.beginPath(); c.moveTo(X - rw / 2, ch + 4);
      for (let i = 0, n = 22; i <= n; i++) {
        const u = i / n, prof = Math.pow(Math.sin(Math.PI * u), 0.7);
        c.lineTo(X - rw / 2 + u * rw + (rnd() - 0.5) * rw * 0.05, ch + 4 - rh * prof * (0.75 + rnd() * 0.3));
      }
      c.closePath(); c.fill();
    }
    const { c: rock, glow } = await W.rockLayer(gen, {
      w: cw, h: ch, s: 1, seed: (rnd() * 1e6) | 0, fx: 1 / (60 * sc), fy: 1 / (50 * sc), bump: 26, mask,
      shade: (nx, ny, nz, depth, X, Y) => {
        const below = Math.pow(W.smooth(ch * 0.2, ch, Y), 1.6), dL = Math.max(0, nx * 0.1 + ny * 0.7 + nz * 0.6);
        const up = Math.max(0, -ny * 0.6 + nz * 0.3);
        return [28 * (0.25 + dL * below * 4 + up * 0.5), 20 * (0.12 + dL * below * 1.5 + up * 0.2), 18 * (0.1 + dL * below * 0.5 + up * 0.15)];
      },
      emit: (nx, ny, depth, X, Y, f0) => W.smooth(0.9, 0.985, f0) * (0.25 + 0.75 * W.smooth(ch * 0.3, ch, Y))
    });
    fg = rock; cracks = glow; fg.top = top;
    W.persist(fg); W.persist(cracks);
  }

  function newBat(rnd) {
    return { x: L.bx + (0.2 + rnd() * 0.75) * (L.w - L.bx), y: L.h * (0.12 + rnd() * 0.45), a: rnd() * 6.28, sp: (70 + rnd() * 60) * sc, size: (11 + rnd() * 9) * sc, flap: 16 + rnd() * 6, ph: rnd() * 6.28, wob: rnd() * 6.28 };
  }

  function drawBat(ctx, b, t) {
    const s = b.size, f = Math.sin(t * b.flap + b.ph), dir = Math.cos(b.a) >= 0 ? 1 : -1;
    ctx.save(); ctx.translate(b.x, b.y); ctx.scale(dir, 1);
    ctx.beginPath();
    for (const k of [-1, 1]) {
      const ty = -f * s * 0.6 - s * 0.05;
      ctx.moveTo(0, -0.05 * s);
      ctx.quadraticCurveTo(k * s * 0.5, ty - s * 0.25, k * s, ty);
      ctx.quadraticCurveTo(k * s * 0.85, ty * 0.5 + s * 0.05, k * s * 0.68, ty * 0.55 + s * 0.12);
      ctx.quadraticCurveTo(k * s * 0.55, ty * 0.3 + s * 0.05, k * s * 0.38, ty * 0.3 + s * 0.15);
      ctx.quadraticCurveTo(k * s * 0.25, ty * 0.1 + s * 0.05, k * s * 0.1, s * 0.12);
      ctx.closePath();
    }
    ctx.ellipse(0, 0.04 * s, 0.1 * s, 0.2 * s, 0, 0, Math.PI * 2);
    ctx.moveTo(-0.07 * s, -0.12 * s); ctx.lineTo(-0.05 * s, -0.26 * s); ctx.lineTo(0, -0.14 * s); ctx.lineTo(0.05 * s, -0.26 * s); ctx.lineTo(0.07 * s, -0.12 * s);
    ctx.fill();
    ctx.restore();
  }

  function makeBolt() {
    const x = L.bx + (0.3 + Math.random() * 0.65) * (L.w - L.bx), y0 = L.h * (0.12 + Math.random() * 0.12);
    const pts = [[x, y0]], branches = [];
    let px = x, py = y0;
    const end = L.h * (0.45 + Math.random() * 0.15);
    while (py < end) {
      py += (10 + Math.random() * 18) * sc; px += (Math.random() - 0.5) * 34 * sc; pts.push([px, py]);
      if (Math.random() < 0.12) {
        const br = [[px, py]]; let bx2 = px, by2 = py, dir = Math.random() < 0.5 ? -1 : 1;
        for (let i = 0; i < 6; i++) { bx2 += dir * (8 + Math.random() * 16) * sc; by2 += (8 + Math.random() * 14) * sc; br.push([bx2, by2]); }
        branches.push(br);
      }
    }
    return { paths: [pts, ...branches], age: 0, life: 0.35 + Math.random() * 0.25, x };
  }

  function strokePaths(ctx, paths) {
    ctx.beginPath();
    for (const p of paths) { ctx.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) ctx.lineTo(p[i][0], p[i][1]); }
    ctx.stroke();
  }

  function tile(ctx, c, off, y, alpha) {
    const P = c.width, x = ((off % P) + P) % P;
    ctx.globalAlpha = alpha;
    ctx.drawImage(c, x0 - x, y); ctx.drawImage(c, x0 - x + P, y);
    ctx.globalAlpha = 1;
  }

  function draw(ctx, env, t, dt) {
    const h = L.h, attack = W.surge && W.surge.dir > 0 ? W.surge.k : 0, au = W.S.audioreact ? W.audio.bass : 0;
    ctx.drawImage(sky, x0, 0);

    // Smoke ceiling: two layers drifting against each other.
    for (const S of smoke) {
      const off = (t * S.def.speed * sc) % S.cw, x = x0 + off - S.m - W.parX(S.def.par * sc);
      ctx.drawImage(S.c, x - S.cw, 0); ctx.drawImage(S.c, x, 0); ctx.drawImage(S.c, x + S.cw, 0);
    }
    // Lightning in the smoke.
    if ((nextBolt -= dt) <= 0) { bolt = makeBolt(); flash = 1; nextBolt = 5 + Math.random() * 12; }
    if (bolt || flash > 0.01) {
      ctx.globalCompositeOperation = 'lighter';
      if (flash > 0.01) {
        const fxp = bolt ? bolt.x : vx, g = ctx.createRadialGradient(fxp, h * 0.2, 0, fxp, h * 0.2, h * 0.7);
        g.addColorStop(0, `rgba(255,120,90,${0.35 * flash})`); g.addColorStop(1, 'rgba(255,80,60,0)');
        ctx.fillStyle = g; ctx.fillRect(x0, 0, hw, h * 0.75);
        flash *= Math.exp(-dt * 7);
      }
      if (bolt) {
        bolt.age += dt;
        const a = (1 - bolt.age / bolt.life) * (Math.random() < 0.25 ? 0.4 : 1);
        ctx.lineJoin = 'round';
        ctx.strokeStyle = `rgba(255,90,60,${0.25 * a})`; ctx.lineWidth = 9 * sc; strokePaths(ctx, bolt.paths);
        ctx.strokeStyle = `rgba(255,220,200,${0.9 * a})`; ctx.lineWidth = 2 * sc; strokePaths(ctx, bolt.paths);
        if (bolt.age > bolt.life) bolt = null;
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    // Far range and the volcano.
    ctx.drawImage(far, x0 - pm - W.parX(5 * sc), far.top);
    if ((nextErupt -= dt) <= 0) {
      nextErupt = 18 + Math.random() * 30;
      for (let i = 0; i < 34; i++) bombs.push({ x: vx, y: vy, vx: (Math.random() - 0.5) * 300 * sc, vy: -(160 + Math.random() * 300) * sc, life: 0 });
      flash = Math.max(flash, 0.5);
    }
    const crater = 0.65 + 0.25 * Math.sin(t * 1.7) + 0.15 * Math.sin(t * 4.3) + attack * 0.5 + au * 0.5 + Math.min(1, bombs.length / 20);
    const cxp = vx - W.parX(5 * sc);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = W.clamp(crater * 0.55, 0, 1);
    ctx.drawImage(glowSpr, cxp - 150 * sc, vy - 110 * sc, 300 * sc, 180 * sc);
    ctx.globalAlpha = 1;
    // Lava bombs.
    for (let i = bombs.length - 1; i >= 0; i--) {
      const b = bombs[i]; b.life += dt; b.vy += 260 * sc * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.y > vy + 260 * sc) { bombs.splice(i, 1); continue; }
      const s = bombSpr.width;
      ctx.globalAlpha = Math.min(1, 2.5 - b.life * 0.6);
      ctx.drawImage(bombSpr, b.x - s / 2, b.y - s / 2);
      ctx.drawImage(bombSpr, b.x - b.vx * 0.04 - s / 4, b.y - b.vy * 0.04 - s / 4, s / 2, s / 2);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    // Smoke plume from the crater, drifting away from the border.
    if ((nextPuff -= dt) <= 0) { nextPuff = 0.35; plume.push({ x: cxp + (Math.random() - 0.5) * 30 * sc, y: vy, vx: (6 + Math.random() * 10) * sc, vy: -(22 + Math.random() * 16) * sc, age: 0, life: 14 + Math.random() * 6 }); }
    for (let i = plume.length - 1; i >= 0; i--) {
      const p = plume[i]; p.age += dt; p.x += p.vx * dt * (1 + p.age * 0.15); p.y += p.vy * dt;
      if (p.age > p.life) { plume.splice(i, 1); continue; }
      const u = p.age / p.life, s = (30 + u * 260) * sc;
      ctx.globalAlpha = Math.sin(Math.PI * Math.min(1, u * 1.4 + 0.08)) * 0.55;
      ctx.drawImage(smokeSpr, p.x - s / 2, p.y - s / 2, s, s);
    }
    ctx.globalAlpha = 1;

    // Mid range with the fortress; its windows flicker like fire.
    const mx = x0 - pm - W.parX(10 * sc);
    ctx.drawImage(mid, mx, mid.top);
    ctx.globalCompositeOperation = 'lighter';
    for (const [wx, wy, ww, wh, ph, sp, gate] of windows) {
      const f = 0.55 + 0.3 * Math.sin(t * sp * 3 + ph) + 0.15 * Math.sin(t * sp * 7.3 + ph * 2);
      ctx.fillStyle = gate ? '#ff5a12' : '#ff7a24'; ctx.globalAlpha = W.clamp(f, 0, 1);
      ctx.fillRect(mx + pm + wx, wy, ww, wh);
      if (gate) { ctx.globalAlpha = 0.5 * f; ctx.drawImage(glowSpr, mx + pm + wx - ww, wy - wh * 0.6, ww * 3, wh * 2); }
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';

    // Lava sea, flowing toward the border, with a second pass for the shimmer of moving crust.
    const flow = t * 12 * sc + W.parX(14 * sc);
    tile(ctx, lava, flow, lavaTop, 1);
    ctx.globalCompositeOperation = 'lighter';
    tile(ctx, lava, flow * 1.6 + 400 * sc, lavaTop, 0.1 + 0.06 * Math.sin(t * 0.8) + attack * 0.2);
    const gl = ctx.createLinearGradient(0, lavaTop - h * 0.12, 0, lavaTop + 4);
    gl.addColorStop(0, 'rgba(255,90,24,0)'); gl.addColorStop(1, `rgba(255,110,30,${0.22 + 0.08 * Math.sin(t * 1.1) + attack * 0.2 + au * 0.25})`);
    ctx.fillStyle = gl; ctx.fillRect(x0, lavaTop - h * 0.12, hw, h * 0.12 + 4);
    if ((nextBubble -= dt) <= 0) { nextBubble = 0.12 + Math.random() * 0.3; bubbles.push({ x: x0 + Math.random() * hw, y: lavaTop + Math.pow(Math.random(), 0.7) * (h - lavaTop), age: 0 }); }
    ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 1.5 * sc;
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i]; b.age += dt; if (b.age > 0.7) { bubbles.splice(i, 1); continue; }
      const k = (b.y - lavaTop) / (h - lavaTop) + 0.3;
      ctx.globalAlpha = 1 - b.age / 0.7; ctx.beginPath(); ctx.ellipse(b.x, b.y, (2 + b.age * 18) * sc * k, (1 + b.age * 6) * sc * k, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';

    // Foreground crags and their pulsing cracks.
    const gx = x0 - pm - W.parX(20 * sc);
    ctx.drawImage(fg, gx, fg.top);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = W.clamp(0.55 + 0.35 * Math.sin(t * 0.9) + au * 0.4, 0, 1);
    ctx.drawImage(cracks, gx, fg.top);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';

    // Bats: erratic flight, kept over hell.
    ctx.fillStyle = '#0b0204';
    const minX = L.bx + 220 * sc;
    for (const b of bats) {
      b.a += (Math.sin(t * 1.3 + b.wob) * 1.6 + Math.sin(t * 3.1 + b.wob * 2) * 0.8) * dt;
      if (b.x < minX) b.a = W.lerp(b.a, 0, dt * 2);
      if (b.x > L.w - 30 * sc) b.a = W.lerp(b.a, Math.PI, dt * 2);
      if (b.y < h * 0.1) b.a = W.lerp(b.a, Math.PI / 2, dt * 2);
      if (b.y > h * 0.62) b.a = W.lerp(b.a, -Math.PI / 2, dt * 2);
      b.x += Math.cos(b.a) * b.sp * dt; b.y += Math.sin(b.a) * b.sp * dt;
      drawBat(ctx, b, t);
    }
    // Ash drifting down.
    ctx.fillStyle = '#9a8582'; ctx.globalAlpha = 0.55;
    ctx.beginPath();
    for (const a of ash) {
      a.y += a.vy * dt; if (a.y > h) { a.y = -5; a.x = x0 + Math.random() * hw; }
      const x = a.x + Math.sin(t * a.f + a.ph) * a.sw * sc;
      ctx.rect(x, a.y, a.s, a.s * 0.7);
    }
    ctx.fill(); ctx.globalAlpha = 1;
  }

  return { init, draw, lavaTop: () => lavaTop };
})();
