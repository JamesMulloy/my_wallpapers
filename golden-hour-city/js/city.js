// Procedural skyline in four parallax layers. Each layer is re-baked (colors + window states) when the light
// or the clock minute changes, spread over several frames; per-frame work is just blits plus blinking
// aviation lights, the LED tower and searchlights.
W.City = (() => {
  const DEFS = [
    { minH: 0.07, maxH: 0.30, bw: [16, 46], gap: [0, 5], haze: 0.62, win: 2.2, pm: 0.006 },
    { minH: 0.10, maxH: 0.50, bw: [36, 90], gap: [0, 14], haze: 0.40, win: 3.2, pm: 0.013 },
    { minH: 0.16, maxH: 0.70, bw: [64, 150], gap: [8, 42], haze: 0.18, win: 4.2, pm: 0.024 },
    { minH: 0.07, maxH: 0.27, bw: [90, 210], gap: [24, 110], haze: 0.04, win: 5.5, pm: 0.04 }
  ];
  const WARM = [[255, 196, 112], [255, 214, 150], [255, 232, 190], [255, 182, 98], [250, 225, 170]];
  const COOL = [[205, 225, 255], [228, 242, 255]];
  const HAL = [[255, 120, 25], [255, 140, 40], [175, 90, 255]];
  const XMAS = [[255, 60, 60], [80, 255, 120], [255, 220, 120]];
  // Facade materials: concrete, sandstone, dark glass, brick, pale limestone.
  const TONES = [[1, 1, 1], [1.25, 1.08, 0.88], [0.62, 0.68, 0.8], [1.15, 0.86, 0.76], [1.35, 1.32, 1.28]];
  let layers = [], sprites = {}, tmp = null, bakeIdx = 0, job = null;

  function sprite(col) {
    const c = W.makeCanvas(64, 64), m = c.getContext('2d');
    const g = m.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, `rgba(${col},1)`); g.addColorStop(0.12, `rgba(${col},0.8)`); g.addColorStop(0.4, `rgba(${col},0.15)`); g.addColorStop(1, `rgba(${col},0)`);
    m.fillStyle = g; m.fillRect(0, 0, 64, 64); return c;
  }

  function pathFor(c, b, base) {
    const { x, w, h } = b, top = base - h;
    c.beginPath();
    switch (b.type) {
      case 'setback':
        c.rect(x, top + h * 0.38, w, h * 0.62);
        c.rect(x + w * 0.14, top + h * 0.14, w * 0.72, h * 0.25);
        c.rect(x + w * 0.3, top, w * 0.4, h * 0.15); break;
      case 'spire':
        c.rect(x, top + h * 0.16, w, h * 0.84);
        c.moveTo(x + w * 0.2, top + h * 0.16); c.lineTo(x + w * 0.5, top); c.lineTo(x + w * 0.8, top + h * 0.16); break;
      case 'slant':
        c.moveTo(x, base); c.lineTo(x, top + (b.flip ? h * 0.12 : 0)); c.lineTo(x + w, top + (b.flip ? 0 : h * 0.12)); c.lineTo(x + w, base); break;
      case 'dome':
        c.rect(x, top + w * 0.35, w, h - w * 0.35);
        c.ellipse(x + w / 2, top + w * 0.36, w * 0.42, w * 0.36, 0, Math.PI, 0); break;
      case 'pyramid':
        c.rect(x, top + h * 0.1, w, h * 0.9);
        c.moveTo(x, top + h * 0.1); c.lineTo(x + w / 2, top); c.lineTo(x + w, top + h * 0.1); break;
      default: c.rect(x, top, w, h);
    }
    const roof = b.type === 'setback' ? top : b.type === 'spire' || b.type === 'pyramid' ? top + h * 0.1 : top;
    if (b.ant) c.rect(x + w * b.antX - b.u, roof - b.ant, b.u * 2, b.ant + 2);
    if (b.tank) { // rooftop water tower
      const tx = x + w * 0.65, tw = Math.min(w * 0.18, b.u * 14), th = tw * 1.1;
      c.rect(tx, roof - th - tw * 0.5, tw, th); c.rect(tx + 1, roof - tw * 0.5, b.u, tw * 0.5); c.rect(tx + tw - 1 - b.u, roof - tw * 0.5, b.u, tw * 0.5);
      c.moveTo(tx - 1, roof - th - tw * 0.5); c.lineTo(tx + tw / 2, roof - th - tw * 0.9); c.lineTo(tx + tw + 1, roof - th - tw * 0.5);
    }
    if (b.ac) for (let i = 0; i < b.ac; i++) c.rect(x + w * (0.08 + i * 0.18), roof - b.u * 4, b.u * 7, b.u * 4 + 1);
    if (b.crane) { // tower crane on a construction site
      const cx = x + w * 0.3, ch = h * 0.35, jib = w * 1.6;
      c.rect(cx, top - ch, b.u * 3, ch + 1);
      c.rect(cx - jib * 0.3, top - ch, jib, b.u * 2.5);
      c.rect(cx + jib * 0.55, top - ch + b.u * 2, b.u * 0.8, ch * 0.45);
      c.moveTo(cx - b.u * 2, top - ch); c.lineTo(cx + b.u * 1.5, top - ch - b.u * 10); c.lineTo(cx + b.u * 5, top - ch);
    }
  }

  function makeWindows(rnd, b, def, base, u) {
    const wins = [], cw = def.win * u * (0.85 + rnd() * 0.4), chh = cw * (1.15 + rnd() * 0.5);
    const gx = cw * (0.55 + rnd() * 0.7), gy = chh * (0.5 + rnd() * 0.5);
    const top = base - b.h * 0.9, mx = Math.max(cw * 0.6, b.w * 0.07);
    const bands = b.glass || rnd() < 0.18;
    const office = b.glass || rnd() < 0.3;
    for (let y = top + chh, row = 0; y < base - chh * 0.5; y += chh + gy, row++) {
      const floorOff = 17 + rnd() * 4.5, floorLit = rnd();
      const segs = bands ? 3 + (rnd() * 4 | 0) : 0;
      const cols = bands ? segs : Math.max(1, Math.floor((b.w - mx * 2 + gx) / (cw + gx)));
      const ww = bands ? (b.w - mx * 2) / segs : cw;
      for (let i = 0; i < cols; i++) {
        const x = bands ? b.x + mx + i * ww : b.x + mx + i * (cw + gx);
        if (b.led && x + ww > b.led.x && x < b.led.x + b.led.w && y > b.led.y - chh && y < b.led.y + b.led.h) continue;
        const pal = rnd() < (office ? 0.75 : 0.12) ? COOL : WARM;
        const c = pal[(rnd() * pal.length) | 0], br = 0.4 + rnd() * 0.5, alt = rnd();
        const late = rnd(), vacant = rnd() < (office ? 0.55 : 0.42);
        wins.push({
          x, y, w: bands ? ww - Math.max(1, u * 0.6) : cw, h: chh,
          office: office && floorLit < 0.6, off2: floorOff + (rnd() < 0.08 ? 4 : 0),
          thr: vacant ? 9 : 0.06 + rnd() * 0.85,
          off: late < 0.06 ? 99 : 20 + Math.pow(rnd(), 1.6) * 6.5,
          wake: rnd() < 0.35 ? 29.3 + rnd() * 2.5 : 99,
          col: W.rgb(c, br), hal: alt < 0.22 ? W.rgb(HAL[(alt * 100 | 0) % 3], br) : null,
          xm: alt > 0.85 ? W.rgb(XMAS[(alt * 100 | 0) % 3], br) : null,
          tv: !office && rnd() < 0.012
        });
      }
    }
    return wins;
  }

  function init() {
    const { w, hz } = W.L, u = W.L.h / 1080, rnd = W.rng(W.S.seed);
    tmp = W.makeCanvas(w * 1.2 / 4, hz / 4 + 24);
    job = null;
    sprites = { red: sprite('255,40,30'), white: sprite('255,255,255'), amber: sprite('255,170,60') };
    layers = DEFS.map((def, li) => {
      // Side margin covers up to 200% parallax strength.
      const px = def.pm * w * 2, cw = w + px * 2, H = Math.ceil(hz * def.maxH * 1.25 + 40 * u);
      const L = { def, li, px, H, buildings: [], lights: [], search: [], led: null, crown: null };
      L.canvas = W.makeCanvas(cw, H); L.ctx = L.canvas.getContext('2d');
      L.back = W.makeCanvas(cw, H); L.backCtx = L.back.getContext('2d');
      L.glow = W.makeCanvas(cw / 4, H / 4); L.glowBack = W.makeCanvas(cw / 4, H / 4);
      let x = -def.bw[1] * u * rnd();
      while (x < cw) {
        const bw = W.lerp(def.bw[0], def.bw[1], rnd()) * u * (w / 1920 / u > 1.2 ? 1.15 : 1);
        const xc = (x + bw / 2 - px) / w;
        const downtown = li === 3 ? 0.6 + rnd() * 0.4 : 0.35 + 0.65 * Math.exp(-Math.pow((xc - 0.6) / 0.2, 2)) + 0.25 * Math.exp(-Math.pow((xc - 0.2) / 0.08, 2));
        const h = hz * W.lerp(def.minH, def.maxH, Math.pow(rnd(), 1.3) * downtown) ;
        const types = li === 0 ? ['box', 'box', 'slant', 'box', 'pyramid'] : li === 3 ? ['box', 'box', 'slant', 'dome', 'box'] : ['box', 'setback', 'spire', 'slant', 'dome', 'pyramid', 'setback', 'box'];
        const b = {
          x, w: bw, h, u, type: types[(rnd() * types.length) | 0], flip: rnd() < 0.5,
          glass: li > 0 && rnd() < 0.3, tone: (rnd() - 0.5) * 0.18, mat: (rnd() * TONES.length) | 0,
          ant: (li > 0 && rnd() < 0.3) || h > hz * 0.5 ? h * (0.06 + rnd() * 0.12) : 0, antX: 0.3 + rnd() * 0.4,
          tank: li >= 2 && rnd() < 0.3, ac: li >= 1 && rnd() < 0.5 ? 1 + (rnd() * 3 | 0) : 0
        };
        if (b.type === 'spire' || b.type === 'pyramid') b.ant = 0;
        L.buildings.push(b);
        x += bw + W.lerp(def.gap[0], def.gap[1], rnd()) * u;
      }
      const tallest = [...L.buildings].sort((a, b) => b.h - a.h);
      if (li === 2) { // LED tower + floodlit crown + one crane
        const t = tallest.find(b => b.type === 'box' || b.type === 'slant') || tallest[1];
        t.type = 'box'; t.glass = false; t.ant = 0; t.tank = false;
        t.led = { x: t.x + t.w * 0.1, y: hz + 40 * u - t.h * 0.95 + (H - hz - 40 * u), w: t.w * 0.8, h: t.h * 0.62, cols: Math.max(6, Math.round(t.w / (9 * u))) };
        t.led.y = H - t.h * 0.95; t.led.rows = Math.round(t.led.h / (t.led.w / t.led.cols));
        L.led = t.led;
        const cr = tallest.find(b => b !== t && (b.type === 'setback' || b.type === 'spire')) || tallest.find(b => b !== t);
        L.crown = { x: cr.x + cr.w / 2, y: H - cr.h, w: cr.w, h: cr.h };
        const cand = L.buildings.filter(b => b !== t && b !== cr && b.h < hz * 0.4 && !b.ant);
        if (cand.length) cand[(rnd() * cand.length) | 0].crane = true;
      }
      for (const b of L.buildings) {
        b.wins = makeWindows(rnd, b, def, H, u);
        const roof = H - b.h;
        if (b.ant) L.lights.push({ x: b.x + b.w * b.antX, y: roof - b.ant, ph: 0, kind: 'red' });
        else if (b.h > hz * 0.3 && li > 0) { L.lights.push({ x: b.x + b.w * 0.08, y: roof + 2, ph: 0, kind: 'red' }); L.lights.push({ x: b.x + b.w * 0.92, y: roof + 2, ph: 0, kind: 'red' }); }
        if (b.type === 'spire' || b.type === 'pyramid') L.lights.push({ x: b.x + b.w / 2, y: roof, ph: rnd(), kind: 'white' });
        if (b.crane) L.lights.push({ x: b.x + b.w * 0.3 + b.w * 1.6 * 0.7, y: roof - b.h * 0.35, ph: 0.5, kind: 'red' });
      }
      if (li === 1) L.search = tallest.slice(0, 2).map((b, i) => ({ x: b.x + b.w / 2, y: H - b.h - b.ant, ph: i * 2.1 }));
      L.tv = L.buildings.flatMap(b => b.wins.filter(w => w.tv));
      return L;
    });
    bakeIdx = 0;
  }

  function isLit(wn, env) {
    const hh = env.h;
    if (wn.office && env.workday && hh >= 7.5 && hh < wn.off2) return true;
    if (env.night < wn.thr) return false;
    const L = hh < 12 ? hh + 24 : hh;
    return L < wn.off || (L >= wn.wake && L < 33);
  }

  // Baking is incremental: a layer is redrawn into a back buffer a few buildings per frame and swapped in
  // when complete, so no single frame pays for thousands of window rects plus a blur.
  // Per-frame bake limits. The rect cap matters more than the time cap: recording rects is cheap on the CPU,
  // but the GPU then has to draw them, and that cost lands in the same frame.
  const BAKE_BUDGET_MS = 3, BAKE_BUDGET_RECTS = 1200;

  // Changes only when something a bake depends on visibly changes (every few minutes in live mode).
  function bakeKey(env) {
    const k = v => Math.round(v * 30);
    return [k(env.sun.e), k(env.light), k(env.golden), k(env.night), k(env.gloom), Math.floor(env.h * 20), env.weather, W.S.seasonal].join('|');
  }

  function startBake(L, env) {
    const { def } = L, { w } = W.L;
    env.workday = env.date.getDay() > 0 && env.date.getDay() < 6;
    const lightB = W.smooth(-0.08, 0.3, env.sun.e) * (1 - env.gloom * 0.4); // facades go dark fast after sunset
    let base = W.mix(W.mix([9, 10, 20], env.sky.top, 0.15), W.mix([78, 86, 106], env.sky.mid, 0.2), lightB);
    base = W.scale(base, 1 - env.golden * 0.62); // backlit silhouettes at golden hour
    const sunUp = W.smooth(-0.03, 0.02, env.sun.e);
    const tg = tmp.getContext('2d');
    tg.setTransform(1, 0, 0, 1, 0, 0); tg.clearRect(0, 0, tmp.width, tmp.height); tg.setTransform(0.25, 0, 0, 0.25, 0, 0);
    L.backCtx.clearRect(0, 0, L.back.width, L.H);
    job = {
      L, env, i: 0, tg, lightB, base, s: env.season, seasonal: W.S.seasonal,
      hazeK: def.haze * (0.1 + lightB * 0.6),
      sunCol: env.sunColor, rimA: (0.12 * env.light + 0.5 * env.golden) * sunUp * (1 - env.gloom),
      sunX: env.sunX ?? w / 2,
      dayWin: env.light > 0.05 ? W.rgb(W.mix(env.sky.low, [255, 255, 255], 0.2), 0.22 * env.light) : null,
      winAlpha: 0.4 + 0.6 * env.night, glowOn: env.night > 0.2
    };
  }

  function bakeBuilding(j, b) {
    const { L, env, tg, s, seasonal, sunCol } = j, { def, H, px } = L, c = L.backCtx;
    c.save(); pathFor(c, b, H); c.clip();
    const tone = W.mix([1, 1, 1], TONES[b.mat], 0.15 + j.lightB * 0.85);
    const bc = W.mix([j.base[0] * tone[0], j.base[1] * tone[1], j.base[2] * tone[2]], env.sky.hor, j.hazeK);
    c.fillStyle = W.rgb(W.scale(bc, 1 + b.tone)); c.fillRect(b.x - b.w, 0, b.w * 3.5, H);
    const top = H - b.h;
    if (b.glass) {
      const g = c.createLinearGradient(0, top, 0, H);
      g.addColorStop(0, W.rgb(W.mix(env.sky.hor, [255, 255, 255], 0.15), 0.5 * (0.15 + env.light * 0.85)));
      g.addColorStop(1, W.rgb(env.sky.mid, 0.25 * (0.2 + env.light)));
      c.fillStyle = g; c.fillRect(b.x, top, b.w, b.h);
      if (env.golden > 0.05) { // sun glint sliding down the glass
        const gy = top + b.h * (0.15 + 0.5 * (1 - env.golden));
        const gg = c.createLinearGradient(0, gy - b.h * 0.12, 0, gy + b.h * 0.12);
        gg.addColorStop(0, W.rgb(sunCol, 0)); gg.addColorStop(0.5, W.rgb(sunCol, 0.55 * env.golden)); gg.addColorStop(1, W.rgb(sunCol, 0));
        c.fillStyle = gg; c.fillRect(b.x, gy - b.h * 0.12, b.w, b.h * 0.24);
      }
    }
    const right = j.sunX > b.x - px + b.w / 2, sw = Math.max(2, b.w * 0.14);
    if (j.rimA > 0.01) { c.fillStyle = W.rgb(sunCol, j.rimA); c.fillRect(right ? b.x + b.w - sw : b.x - 2, top - b.h, sw + 2, b.h * 2); }
    c.fillStyle = `rgba(0,0,10,${0.2 * env.light})`; c.fillRect(right ? b.x - 2 : b.x + b.w - sw, top - b.h, sw + 2, b.h * 2);
    c.globalAlpha = j.winAlpha;
    for (const wn of b.wins) {
      if (isLit(wn, env)) {
        const col = (seasonal && s.halloween && wn.hal) || (seasonal && s.xmas && wn.xm) || wn.col;
        c.fillStyle = col; c.fillRect(wn.x, wn.y, wn.w, wn.h);
        if (j.glowOn) { tg.fillStyle = col; tg.fillRect(wn.x - 2, wn.y - 2, wn.w + 4, wn.h + 4); }
      } else if (j.dayWin && def.haze < 0.6) { c.globalAlpha = 1; c.fillStyle = j.dayWin; c.fillRect(wn.x, wn.y, wn.w, wn.h); c.globalAlpha = j.winAlpha; }
    }
    c.globalAlpha = 1;
    c.restore();
  }

  function finishBake(j) {
    const { L, env } = j, { def, H } = L, c = L.backCtx;
    // Atmospheric haze pooling toward the waterline (heavier in rain).
    c.globalCompositeOperation = 'source-atop';
    const hg = c.createLinearGradient(0, 0, 0, H);
    const fog = def.haze * 0.6 + env.gloom * 0.35;
    hg.addColorStop(0, W.rgb(env.sky.hor, fog * 0.3)); hg.addColorStop(1, W.rgb(env.sky.hor, Math.min(0.9, fog)));
    c.fillStyle = hg; c.fillRect(0, 0, L.back.width, H);
    c.globalCompositeOperation = 'source-over';
    // Window glow is blurred at quarter resolution, which is far cheaper than blurring at full size.
    const gc = L.glowBack.getContext('2d');
    gc.clearRect(0, 0, L.glowBack.width, L.glowBack.height);
    if (j.glowOn) { gc.filter = `blur(${1.5 + L.li * 0.4}px)`; gc.drawImage(tmp, 0, 0); gc.filter = 'none'; }
    flushBack(L);
    [L.canvas, L.back] = [L.back, L.canvas];
    [L.ctx, L.backCtx] = [L.backCtx, L.ctx];
    [L.glow, L.glowBack] = [L.glowBack, L.glow];
  }

  // Advance the current bake until `deadline` (ms) or the rect budget runs out; returns true once the layer
  // is swapped in. The finishing pass (haze, glow blur, swap) gets a frame to itself.
  function stepBake(deadline, rectBudget) {
    const j = job, B = j.L.buildings;
    if (j.i < B.length) {
      let rects = 0;
      while (j.i < B.length && rects < rectBudget && performance.now() < deadline) {
        const b = B[j.i++];
        bakeBuilding(j, b);
        rects += b.wins.length + 8;
      }
      flushBack(j.L);
      return false;
    }
    finishBake(j); job = null;
    return true;
  }

  // Chrome defers a canvas's queued draw commands until something reads it, which would land the whole
  // bake on the frame it is swapped in. Drawing its (always empty) top-left pixel onto the main canvas each
  // slice makes the GPU run them now instead, without a CPU readback.
  let sink = null;
  function flushBack(L) {
    if (sink) sink.drawImage(L.back, 0, 0, 1, 1, 0, 0, 1, 1);
  }

  function update(env) {
    for (const L of layers) if (L.key === undefined) { // first frame: bake everything right away
      startBake(L, env); while (!stepBake(Infinity, Infinity)); L.key = bakeKey(env);
    }
    const deadline = performance.now() + BAKE_BUDGET_MS;
    if (!job) {
      const key = bakeKey(env);
      for (let n = 0; n < layers.length; n++) {
        const L = layers[bakeIdx = (bakeIdx + 1) % layers.length];
        if (L.key !== key) { startBake(L, env); L.key = key; break; }
      }
    }
    if (job) stepBake(deadline, BAKE_BUDGET_RECTS);
  }

  function drawLightDome(ctx, env) {
    const { w, hz } = W.L, a = env.night * (0.22 + env.gloom * 0.3);
    if (a < 0.01) return;
    ctx.save(); ctx.translate(w * 0.58, hz); ctx.scale(1, 0.32);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.6);
    g.addColorStop(0, `rgba(255,150,80,${a})`); g.addColorStop(0.5, `rgba(200,110,90,${a * 0.35})`); g.addColorStop(1, 'rgba(120,80,120,0)');
    ctx.fillStyle = g; ctx.fillRect(-w, -w, w * 2, w); ctx.restore();
  }

  function drawSearch(ctx, env, t, L, ox, oy) {
    if (env.night < 0.45 || !L.search.length) return;
    const bass = W.S.audioreact ? W.audio.bass : 0;
    const a = (env.night - 0.45) * (0.1 + bass * 0.25) * (1 + env.gloom);
    const len = W.L.hz * 1.3;
    ctx.globalCompositeOperation = 'lighter';
    for (const s of L.search) {
      const ang = -Math.PI / 2 + Math.sin(t * 0.23 + s.ph) * 0.55 + Math.sin(t * 0.09 + s.ph * 3) * 0.2;
      const x = s.x + ox, y = s.y + oy, wd = 0.045;
      const g = ctx.createLinearGradient(x, y, x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      g.addColorStop(0, `rgba(220,230,255,${a * 2})`); g.addColorStop(1, 'rgba(220,230,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 2, y); ctx.lineTo(x + 2, y);
      ctx.lineTo(x + Math.cos(ang + wd) * len, y + Math.sin(ang + wd) * len);
      ctx.lineTo(x + Math.cos(ang - wd) * len, y + Math.sin(ang - wd) * len); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function drawLED(ctx, env, t, d, ox, oy) {
    const a = W.smooth(0.08, 0.5, env.night);
    if (a <= 0) return;
    const { cols, rows } = d, cw = d.w / cols, ch = d.h / rows, au = W.audio;
    const audio = W.S.audioreact && au.level > 0.01;
    const s = W.S.seasonal ? env.season : {};
    const mode = audio ? 0 : 1 + (Math.floor(t / 20) % 4);
    for (let c = 0; c < cols; c++) {
      let bar = 0;
      if (mode === 0) bar = au.bins[Math.min(63, Math.floor(Math.pow(c / cols, 1.6) * 60) + 1)];
      if (mode === 4) bar = 0.35 + 0.3 * Math.sin(t * 2.1 + c * 0.9) * Math.sin(t * 0.7 + c * 0.35) + 0.2 * Math.sin(t * 5 + c * 2);
      for (let r = 0; r < rows; r++) {
        const fy = 1 - r / rows;
        let v, hue;
        if (mode === 0 || mode === 4) { v = fy < bar ? 1 : 0.06; hue = 190 + fy * 140; }
        else if (mode === 1) { v = 0.5 + 0.5 * Math.sin(c * 0.6 + t * 1.3 + Math.sin(r * 0.18 + t * 0.6) * 2.5); hue = (t * 25 + r * 5) % 360; }
        else if (mode === 2) { const k = (fy - (t * 0.18) % 1.4 + 0.2); v = Math.max(0.05, Math.exp(-k * k * 60)); hue = 30 + c * 6; }
        else { const dx = c - cols / 2, dy = (r - rows / 2) * 0.5; v = 0.5 + 0.5 * Math.sin(Math.hypot(dx, dy) * 0.9 - t * 3); hue = (200 + t * 15) % 360; }
        if (s.halloween) hue = v > 0.6 ? 28 : 275;
        else if (s.xmas) hue = (c + r + Math.floor(t * 2)) % 2 ? 0 : 130;
        ctx.fillStyle = `hsla(${hue},95%,${45 + v * 25}%,${a * (0.08 + v * 0.85)})`;
        ctx.fillRect(ox + d.x + c * cw + 0.6, oy + d.y + r * ch + 0.6, cw - 1.2, ch - 1.2);
      }
    }
  }

  function crownColor(env, t) {
    const s = W.S.seasonal ? env.season : {}, d = env.date;
    if (s.halloween) return [255, 110, 20];
    if (s.xmas) return Math.floor(t / 4) % 2 ? [255, 50, 50] : [60, 255, 110];
    if (d.getMonth() === 6 && d.getDate() === 4) return [[255, 60, 60], [255, 255, 255], [70, 110, 255]][Math.floor(t / 3) % 3];
    if (s.newyear) return [255, 215, 120];
    return [255, 236, 200];
  }

  function drawLights(ctx, env, t, L, ox, oy) {
    const a = 0.35 + 0.65 * env.night, u = W.L.h / 1080;
    for (const l of L.lights) {
      let k;
      if (l.kind === 'red') { const p = (t * 0.75 + l.ph) % 1; k = p < 0.5 ? Math.sin(p * 2 * Math.PI) : 0; }
      else { const p = (t * 0.9 + l.ph) % 1.4; k = p < 0.06 ? 1 : 0; }
      if (k <= 0.02) continue;
      const sz = (l.kind === 'red' ? 14 : 30) * u * (0.6 + L.li * 0.2);
      ctx.globalAlpha = k * a;
      ctx.drawImage(sprites[l.kind], l.x + ox - sz / 2, l.y + oy - sz / 2, sz, sz);
    }
    ctx.globalAlpha = 1;
    if (L.tv.length && env.night > 0.3) { // TV flicker
      for (const wn of L.tv) {
        if (!isLit(wn, env)) continue;
        const f = Math.sin(t * 9 + wn.x) * Math.sin(t * 4.3 + wn.y);
        ctx.fillStyle = `rgba(${120 + f * 60 | 0},${150 + f * 50 | 0},255,${0.35 + 0.3 * f})`;
        ctx.fillRect(wn.x + ox, wn.y + oy, wn.w, wn.h);
      }
    }
  }

  // Draw layer li at its parallax offset.
  function drawLayer(ctx, env, t, dt, li) {
    const L = layers[li], { hz } = W.L;
    if (li === 0) { sink = ctx; update(env); }
    const ox = -L.px - W.parX(L.px / 2), oy = hz - L.H + 1;
    if (li === 0) drawLightDome(ctx, env);
    ctx.drawImage(L.canvas, ox, oy);
    if (env.night > 0.2) {
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = env.night * 0.4;
      ctx.drawImage(L.glow, ox, oy, L.canvas.width, L.H);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    }
    if (L.led) drawLED(ctx, env, t, L.led, ox, oy);
    if (L.crown && env.night > 0.15) {
      // Floodlights washing up the crown, fading into a soft halo above it.
      const c = L.crown, col = crownColor(env, t), x = c.x + ox, y = c.y + oy, hh = c.h * 0.3, a = env.night;
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createLinearGradient(0, y + hh, 0, y - hh * 0.3);
      g.addColorStop(0, W.rgb(col, 0)); g.addColorStop(0.75, W.rgb(col, 0.32 * a)); g.addColorStop(1, W.rgb(col, 0));
      ctx.fillStyle = g; ctx.beginPath();
      ctx.moveTo(x - c.w * 0.5, y + hh); ctx.lineTo(x - c.w * 0.32, y - hh * 0.3); ctx.lineTo(x + c.w * 0.32, y - hh * 0.3); ctx.lineTo(x + c.w * 0.5, y + hh); ctx.fill();
      const r = c.w * 0.45, halo = ctx.createRadialGradient(x, y, 0, x, y, r);
      halo.addColorStop(0, W.rgb(col, 0.18 * a)); halo.addColorStop(1, W.rgb(col, 0));
      ctx.fillStyle = halo; ctx.fillRect(x - r, y - r, r * 2, r * 2);
      ctx.globalCompositeOperation = 'source-over';
    }
    drawLights(ctx, env, t, L, ox, oy);
    drawSearch(ctx, env, t, L, ox, oy);
  }

  return { init, drawLayer, count: () => layers.length, forceBake: () => layers.forEach(L => { if (L.key !== undefined) L.key = null; }) };
})();
