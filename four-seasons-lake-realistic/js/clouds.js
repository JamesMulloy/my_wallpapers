// Drifting clouds whose undersides catch the low sun (and city glow at night), plus an overcast deck.
W.Clouds = (() => {
  let clouds = [], recolorIn = 0, lastKey = '';

  // Each cloud is a noise-built sprite: grey levels hold its self-shading (lit tops, darker billow
  // undersides), alpha holds its coverage. Recoloring multiplies that by the current sky light.
  function makeShape(rnd, cw, ch, streak) {
    const pad = 24, top = ch * 0.8, W2 = Math.ceil(cw + pad * 2), H2 = Math.ceil(ch + top + pad * 2), s = 2;
    const sw = Math.ceil(W2 / s), sh = Math.ceil(H2 / s), N = W.Noise((rnd() * 1e6) | 0);
    const small = W.makeCanvas(sw, sh), sc = small.getContext('2d'), img = sc.createImageData(sw, sh), px = img.data;
    const cx = W2 / 2, base = pad + top + ch * (streak ? 0.55 : 1), f = 1 / Math.max(60, ch);
    for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
      const X = x * s, Y = y * s, ex = (X - cx) / (cw / 2);
      let shape, ey;
      if (streak) { ey = (Y - base) / (ch * 0.45); shape = 1 - (ex * ex + ey * ey); }
      else { ey = (Y - base) / (ch * 1.7); shape = ey <= 0 ? 1 - (ex * ex + ey * ey * 1.2) : 1 - ex * ex - ey * 14; }
      if (shape < -0.6) continue;
      const billow = streak ? N.fbm(X * f * 0.6, Y * f * 3, 4) : N.fbm(X * f * 1.3, Y * f * 1.3, 4);
      const density = shape * 1.15 + (billow - 0.5) * (streak ? 1.4 : 0.9) - 0.15;
      if (density <= 0) continue;
      const shadow = (N.fbm(X * f * 1.3 - 0.08, Y * f * 1.3 - 0.12, 4) - billow) * -1.4;
      const lit = W.clamp(0.78 + 0.3 * W.clamp(-ey * 1.3, 0, 1) + shadow, 0.6, 1.12);
      const i = (y * sw + x) * 4;
      px[i] = px[i + 1] = px[i + 2] = Math.min(255, lit * 222);
      px[i + 3] = 255 * W.smooth(0, streak ? 0.5 : 0.4, density);
    }
    sc.putImageData(img, 0, 0);
    const c = W.makeCanvas(W2, H2), m = c.getContext('2d');
    m.imageSmoothingQuality = 'high'; m.filter = 'blur(2px)'; m.drawImage(small, 0, 0, W2, H2); m.filter = 'none';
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
      ctx.drawImage(c.col, c.x - W.parX(w * W.lerp(0.004, 0.0015, c.depth)), c.y - c.col.height);
    }
    ctx.globalAlpha = 1;
  }

  return { init, draw };
})();
