// Drifting clouds whose undersides catch the low sun (and city glow at night), plus an overcast deck.
W.Clouds = (() => {
  let clouds = [], recolorIn = 0, lastKey = '';

  // Each cloud is a noise-built sprite: grey levels hold its self-shading (lit tops, darker billow
  // undersides), alpha holds its coverage. Recoloring multiplies that by the current sky light.
  // Cumulus are a cluster of overlapping puffs, domain-warped and eroded by fine noise so the outline
  // is lumpy and wispy; the underside is flattish but ragged and fades out instead of ending on a line.
  // Streaks are stretched, broken-up bands. Every sprite fades to zero well inside its canvas, so no
  // rectangle edge can ever show.
  function makeShape(rnd, cw, ch, streak) {
    const pad = Math.max(32, cw * 0.1), s = 2;
    const up = streak ? ch * 1.2 : ch * 1.25, down = streak ? ch * 1.2 : ch * 0.35;
    const W2 = Math.ceil(cw + pad * 2), H2 = Math.ceil(up + down + pad * 2);
    const sw = Math.ceil(W2 / s), sh = Math.ceil(H2 / s), N = W.Noise((rnd() * 1e6) | 0);
    const small = W.makeCanvas(sw, sh), sc = small.getContext('2d'), img = sc.createImageData(sw, sh), px = img.data;
    const cx = W2 / 2, base = pad + up, f = 1 / Math.max(60, ch);

    // Puffs grow as a connected cluster: a loose row along the base, then billows budding off the
    // upper rim of existing ones (bigger near the middle), which gives a cauliflower outline.
    const puffs = [];
    if (!streak) {
      const lean = (rnd() - 0.5) * 0.6, half = cw / 2;
      const prof = x => Math.pow(W.clamp(1 - Math.abs((x - cx) / half - lean * 0.5) * 0.95, 0.05, 1), 0.9);
      const add = (x, y, r) => puffs.push({ x, y, r, r2: r * r, sy: 1 + rnd() * 0.3 });
      const nb = Math.max(3, Math.round(cw / (ch * 0.45)));
      for (let i = 0; i < nb; i++) {
        const x = cx + ((i + 0.5) / nb * 2 - 1 + (rnd() - 0.5) * 0.25) * half * 0.85;
        const r = ch * (0.18 + 0.2 * prof(x) * (0.6 + rnd() * 0.4));
        add(x, base - r * 0.5, r);
      }
      const nk = Math.min(40, Math.round(nb * 2.6));
      for (let i = 0; i < nk; i++) {
        const p = puffs[(rnd() * puffs.length) | 0];
        const a = -Math.PI / 2 + (rnd() - 0.5) * 2.4; // mostly upward
        const x = p.x + Math.cos(a) * p.r * (0.55 + rnd() * 0.3);
        const y = p.y + Math.sin(a) * p.r * (0.55 + rnd() * 0.3);
        const r = p.r * (0.5 + rnd() * 0.45) * W.lerp(0.75, 1.15, prof(x));
        if (y - r < base - ch * 1.25 || Math.abs(x - cx) + r * 0.6 > half) continue;
        add(x, Math.min(y, base - r * 0.35), r);
      }
    }
    const field = (x, y) => {
      let m = 0, sum = 0;
      for (const p of puffs) {
        const dx = x - p.x, dy = (y - p.y) * p.sy, v = 1 - (dx * dx + dy * dy) / p.r2;
        if (v > 0) { if (v > m) m = v; sum += v; }
      }
      return m + Math.min(0.3, sum * 0.08);
    };

    for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
      const X = x * s, Y = y * s;
      // Edge guard: zero at the canvas border, full strength a little inside it.
      const edge = Math.min(X, W2 - X, Y, H2 - Y);
      if (edge <= 2) continue;
      const guard = W.smooth(2, pad * 0.7, edge);
      const wx = X + (N.fbm(X * f * 0.7, Y * f * 0.7, 3) - 0.5) * ch * (streak ? 0.9 : 0.55);
      const wy = Y + (N.fbm(X * f * 0.7 + 31.7, Y * f * 0.7 + 11.3, 3) - 0.5) * ch * (streak ? 0.35 : 0.45);
      const detail = N.fbm(wx * f * 2.1, wy * f * 2.1, 5);
      const fine = N.fbm(wx * f * 6.5 + 3.3, wy * f * 6.5, 3);
      let density, lit;
      if (streak) {
        const ex = (wx - cx) / (cw / 2), ey = (wy - base) / (ch * 0.6);
        const shape = 1 - (ex * ex + ey * ey);
        if (shape < -0.7) continue;
        const band = N.fbm(wx * f * 0.45, wy * f * 2.6, 5);
        const breakup = W.smooth(0.3, 0.62, N.fbm(wx * f * 0.22 + 7.1, wy * f * 0.9, 3));
        density = (shape * 1.1 + (band - 0.5) * 1.6 + (detail - 0.5) * 0.5 - 0.15) * (0.35 + 0.65 * breakup);
        if (density <= 0) continue;
        lit = W.clamp(0.9 + (band - 0.5) * 0.5 - W.clamp(ey, 0, 1) * 0.18, 0.65, 1.1);
      } else {
        const d = field(wx, wy);
        if (d <= 0 && Y > base) continue;
        // Ragged, softly faded underside.
        const under = W.smooth(base + ch * (0.1 + 0.18 * (detail - 0.3)), base - ch * 0.2, wy);
        density = d * 1.55 * under + (detail - 0.5) * 0.9 + (fine - 0.5) * 0.3 - 0.06;
        if (density <= 0) continue;
        // Self-shadow: denser cloud above this point means it sits in shade.
        const above = field(wx, wy - ch * 0.16);
        const hgt = W.clamp((base - wy) / (ch * 1.1), 0, 1);
        const lump = N.ridged(wx * f * 3.2, wy * f * 3.2, 3);
        lit = W.clamp(0.68 + 0.3 * hgt + (d - above) * 0.5 + (lump - 0.45) * 0.3 + (fine - 0.5) * 0.15 - (1 - under) * 0.12, 0.55, 1.12);
      }
      const i = (y * sw + x) * 4;
      px[i] = px[i + 1] = px[i + 2] = Math.min(255, lit * 222);
      px[i + 3] = 255 * guard * W.smooth(0, streak ? 0.55 : 0.6, density);
    }
    sc.putImageData(img, 0, 0);
    const c = W.makeCanvas(W2, H2), m = c.getContext('2d');
    m.imageSmoothingQuality = 'high'; m.filter = 'blur(1.5px)'; m.drawImage(small, 0, 0, W2, H2); m.filter = 'none';
    c.baseOff = H2 - base; // canvas bottom sits this far below the cloud base
    return c;
  }

  async function init(gen) {
    const { w, hz } = W.L, rnd = W.rng(W.S.seed + 11);
    clouds = [];
    const n = W.S.quality === 'low' ? 12 : 20;
    for (let i = 0; i < n; i++) {
      const streak = i % 4 === 0;
      const depth = rnd(); // 0 near/high, 1 far/low
      const sc = W.lerp(1.2, 0.45, depth) * (w / 1920);
      const cw = (streak ? 700 + rnd() * 600 : 260 + rnd() * 420) * sc;
      const ch = cw * (streak ? 0.09 : 0.32 + rnd() * 0.12);
      clouds.push({
        shape: makeShape(rnd, cw, ch, streak), col: null,
        x: rnd() * (w + cw) - cw, y: hz * (streak ? W.lerp(0.45, 0.85, depth) : W.lerp(0.08, 0.7, depth)),
        speed: W.lerp(9, 2.5, depth) * (w / 1920) * (rnd() < 0.15 ? -1 : 1),
        rank: rnd(), depth, streak
      });
      await W.step(gen); // each noise sprite takes a few ms
    }
    clouds.sort((a, b) => b.depth - a.depth);
    for (const c of clouds) { c.col = W.makeCanvas(c.shape.width, c.shape.height); W.persist(c.shape); }
    recolorIn = 0; lastKey = '';
  }

  function recolor(env) {
    const light = env.light, g = env.golden, n = env.night;
    const day = W.mix(env.sky.mid, [255, 255, 255], 0.75);
    let top = W.mix(W.scale(env.sky.mid, 1.15), day, light);
    let bottom = W.mix(W.scale(env.sky.low, 0.75), W.scale(day, 0.82), light);
    const warm = W.mix(env.sunColor, [255, 120, 150], 0.35);
    bottom = W.mix(bottom, warm, g * 0.85);
    top = W.mix(top, W.mix(env.sunColor, [255, 210, 220], 0.5), g * 0.4);
    bottom = W.mix(bottom, [95, 62, 58], n * 0.55); // sodium city glow from below
    top = W.mix(top, [32, 36, 58], n * 0.7);
    const gl = Math.min(1, env.gloom * 1.5);
    top = W.mix(top, W.scale([150, 155, 165], 0.3 + light * 0.6), gl * 0.7);
    bottom = W.mix(bottom, W.scale([95, 100, 110], 0.3 + light * 0.5), gl * 0.7);
    for (const c of clouds) {
      const m = c.col.getContext('2d'), H = c.col.height;
      m.globalCompositeOperation = 'copy'; m.drawImage(c.shape, 0, 0);
      m.globalCompositeOperation = 'multiply';
      const gr = m.createLinearGradient(0, 0, 0, H);
      const up = k => W.scale(k, 1.15);
      gr.addColorStop(0, W.rgb(up(top))); gr.addColorStop(0.55, W.rgb(up(W.mix(top, bottom, 0.5)))); gr.addColorStop(1, W.rgb(up(bottom)));
      m.fillStyle = gr; m.fillRect(0, 0, c.col.width, H);
      m.globalCompositeOperation = 'destination-in'; m.drawImage(c.shape, 0, 0);
      m.globalCompositeOperation = 'source-over';
    }
  }

  function draw(ctx, env, t, dt) {
    const { w, hz } = W.L;
    // Recolor only when the light has visibly changed, not on a fixed timer.
    const key = [env.sun.e, env.light, env.golden, env.night, env.gloom].map(v => Math.round(v * 80)).join('|');
    if ((recolorIn -= dt) <= 0 && key !== lastKey) { recolor(env); lastKey = key; recolorIn = 0.5; }
    if (env.gloom > 0.05) { // overcast deck
      const g = ctx.createLinearGradient(0, 0, 0, hz * 0.8);
      const c = W.scale([120, 125, 138], 0.25 + env.light * 0.7);
      g.addColorStop(0, W.rgb(c, env.gloom * 0.95)); g.addColorStop(1, W.rgb(c, 0));
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, hz);
    }
    const shown = env.cloudiness;
    const speedK = W.S.timemode === 'fast' ? Math.min(W.S.timespeed / 4, 25) : 1;
    for (const c of clouds) {
      c.x += c.speed * dt * speedK;
      const cw = c.col.width;
      if (c.speed > 0 && c.x > w) c.x = -cw;
      if (c.speed < 0 && c.x < -cw) c.x = w;
      const vis = W.smooth(c.rank, c.rank + 0.12, shown * 1.1);
      if (vis <= 0.01) continue;
      ctx.globalAlpha = vis * (c.streak ? 0.85 : 0.95) * W.lerp(1, 0.75, c.depth);
      ctx.drawImage(c.col, c.x - W.parX(w * W.lerp(0.004, 0.0015, c.depth)), c.y - c.col.height + c.shape.baseOff);
    }
    ctx.globalAlpha = 1;
  }

  return { init, draw };
})();
