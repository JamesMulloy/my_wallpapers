// Drifting clouds whose undersides catch the low sun (and city glow at night), plus an overcast deck.
W.Clouds = (() => {
  let clouds = [], recolorIn = 0, lastKey = '';

  function makeShape(rnd, cw, ch, streak) {
    // Generous padding so neither the puffs nor the blur ever touch the sprite edge.
    const pad = 24, top = ch * 0.8, c = W.makeCanvas(cw + pad * 2, ch + top + pad * 2), m = c.getContext('2d');
    m.filter = 'blur(5px)';
    m.fillStyle = '#fff';
    const base = pad + top + ch;
    if (streak) {
      for (let i = 0; i < 8; i++) {
        const w = cw * (0.25 + rnd() * 0.4), hh = ch * (0.25 + rnd() * 0.35), x = pad + w / 2 + rnd() * (cw - w);
        m.globalAlpha = 0.35 + rnd() * 0.4;
        m.beginPath(); m.ellipse(x, pad + top + ch * (0.3 + rnd() * 0.5), w / 2, hh / 2, 0, 0, 7); m.fill();
      }
    } else {
      const n = 14 + (cw / 30 | 0);
      for (let i = 0; i < n; i++) {
        const u = rnd(), x = pad + cw * (0.08 + u * 0.84);
        const bump = Math.sin(u * Math.PI);
        const r = ch * (0.18 + bump * 0.45 * (0.5 + rnd() * 0.6));
        m.globalAlpha = 0.6 + rnd() * 0.4;
        m.beginPath(); m.arc(x, base - r * 0.7 - rnd() * ch * 0.15, r, 0, 7); m.fill();
      }
      m.globalCompositeOperation = 'destination-out'; // flat-ish base
      m.filter = 'blur(8px)';
      m.fillRect(0, base, c.width, pad * 2);
    }
    return c;
  }

  function init() {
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
      m.globalCompositeOperation = 'source-in';
      const gr = m.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, W.rgb(top)); gr.addColorStop(0.55, W.rgb(W.mix(top, bottom, 0.5))); gr.addColorStop(1, W.rgb(bottom));
      m.fillStyle = gr; m.fillRect(0, 0, c.col.width, H);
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
