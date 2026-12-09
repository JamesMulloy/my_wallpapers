// Northern lights, modelled on the real thing: a green curtain with a brighter lower edge, faint red/purple
// glow above it, and slow folds drifting along the band. Shows on clear nights at high latitude (or always,
// per settings).
// Music drives "activity" the way solar wind drives a real display: it builds up and dies down over seconds
// instead of flickering with every bin. More activity means a brighter, taller, faster-moving curtain, a
// second curtain higher up, and the pink lower fringe of a strong storm. Beats send a surge of light
// travelling along the band, like a substorm brightening, instead of flashing it. Brightness rolls off
// softly at the top, so loud music never washes it out.
W.Aurora = (() => {
  let sprites = null, fade = 0, act = 0, bassAvg = 0, cooldown = 0, motion = 0, drift = 0;
  const surges = [];

  // A ray: vertical colour profile from `stops` [pos, r, g, b, a], soft sin^2 sides so neighbours blend.
  function makeSprite(stops) {
    const c = W.makeCanvas(32, 256), m = c.getContext('2d');
    const g = m.createLinearGradient(0, 0, 0, 256);
    for (const [p, r, gr, b, a] of stops) g.addColorStop(p, `rgba(${r},${gr},${b},${a})`);
    m.fillStyle = g; m.fillRect(0, 0, 32, 256);
    const h = m.createLinearGradient(0, 0, 32, 0);
    for (let i = 0; i <= 16; i++) h.addColorStop(i / 16, `rgba(0,0,0,${Math.pow(Math.sin(Math.PI * i / 16), 2)})`);
    m.globalCompositeOperation = 'destination-in';
    m.fillStyle = h; m.fillRect(0, 0, 32, 256);
    return c;
  }

  function init() {
    sprites = {
      // Oxygen green, brightest just above the lower edge, fading up the curtain.
      green: makeSprite([[0, 60, 255, 140, 0], [0.45, 60, 255, 140, 0.16], [0.78, 70, 255, 145, 0.5],
        [0.88, 140, 255, 185, 0.62], [0.95, 60, 240, 140, 0.18], [1, 60, 240, 140, 0]]),
      // High-altitude red fading to violet where it meets the green.
      top: makeSprite([[0, 190, 40, 90, 0], [0.12, 190, 40, 90, 0.2], [0.35, 150, 50, 170, 0.16], [0.6, 120, 60, 200, 0]]),
      // The pink-magenta lower border of an active display.
      fringe: makeSprite([[0.84, 255, 70, 170, 0], [0.93, 255, 90, 180, 0.5], [1, 255, 70, 170, 0]]),
    };
  }

  function wanted(env) {
    const mode = W.S.aurora;
    if (mode === 'never' || env.night < 0.5 || env.cloudiness > 0.6) return 0;
    if (mode === 'always') return 1;
    return Math.max(W.smooth(48, 60, Math.abs(W.S.latitude)), act > 0.08 ? 1 : 0);
  }

  // Activity from the music: quick to build (about a second), slow to fade (several seconds).
  function listen(dt) {
    const au = W.audio, on = W.S.audioreact;
    const energy = on ? W.clamp((au.level - 0.01) * 7, 0, 1) : 0;
    act += (energy - act) * Math.min(1, dt * (energy > act ? 1.2 : 0.3));
    const bass = on ? au.bass : 0;
    bassAvg += (bass - bassAvg) * Math.min(1, dt * 1.5);
    cooldown -= dt;
    if (on && cooldown <= 0 && bass > bassAvg * 1.35 + 0.06) {
      surges.push({ x: 0.15 + Math.random() * 0.7, age: 0, s: W.clamp((bass - bassAvg) * 2.5, 0.25, 1) });
      cooldown = 0.6;
      if (surges.length > 6) surges.shift();
    }
    for (const s of surges) s.age += dt;
    while (surges.length && surges[0].age > 4) surges.shift();
  }

  // Light from the surges at position f: two fronts running outward from where each started, fading out.
  function surgeAt(f) {
    let v = 0;
    for (const s of surges) {
      const d = Math.abs(f - s.x) - s.age * 0.12, life = Math.exp(-s.age / 1.4);
      v += s.s * life * Math.exp(-(d * d) / 0.004);
    }
    return v;
  }

  function curtain(ctx, w, hz, vis, f0, lift, weight, step) {
    const len0 = hz * (0.2 + act * 0.12);
    for (let x = -step; x < w + step; x += step) {
      const f = x / w, tm = motion + f0;
      const y = hz * (lift + 0.1 * Math.sin(f * 5.1 + tm * 0.07) + 0.05 * Math.sin(f * 13.7 - tm * 0.13));
      // Two folds of different wavelengths on a clock music doesn't speed up, so some bright section is always on
      // screen and loud passages don't sweep it away.
      const d = drift + f0;
      const fold = 0.6 * Math.pow(0.5 + 0.5 * Math.sin(f * 3.3 - d * 0.05), 1.5) + 0.4 * Math.pow(0.5 + 0.5 * Math.sin(f * 1.7 + d * 0.031 + 2), 1.5);
      const sheet = 0.6 + 0.4 * Math.sin(f * 8 + tm * 0.35 + Math.sin(f * 3 - tm * 0.2) * 2); // broad and shallow, so no lumps
      const raw = vis * weight * (0.45 + 0.5 * act) * (0.25 + 0.75 * sheet * fold) * (1 + surgeAt(f) * 1.2);
      const a = 1 - Math.exp(-raw * 1.25); // soft ceiling
      if (a < 0.01) continue;
      const len = len0 + hz * 0.18 * fold, top = y - len, dx = x - step * 0.2;
      ctx.globalAlpha = a; ctx.drawImage(sprites.green, dx, top, step * 2, len);
      ctx.globalAlpha = a * (0.35 + act * 0.45); ctx.drawImage(sprites.top, dx, top - len * 0.35, step * 2, len * 1.1);
      const pink = act * act * 0.8;
      if (pink > 0.02) { ctx.globalAlpha = a * pink; ctx.drawImage(sprites.fringe, dx, top, step * 2, len); }
    }
  }

  function draw(ctx, env, t, dt) {
    listen(dt);
    fade += (wanted(env) - fade) * Math.min(1, dt * 0.5);
    const vis = fade * W.smooth(0.5, 0.9, env.night) * (1 - env.cloudiness * 0.8);
    if (vis < 0.01) return;
    // The curtain's ripples move faster when the display is active, like a real breakup, but never jerk.
    motion += dt * (1 + act * 2.5);
    drift += dt;
    const { w, hz } = W.L, step = Math.max(3, w / 520);
    ctx.globalCompositeOperation = 'lighter';
    curtain(ctx, w, hz, vis, 0, 0.38, 1, step);
    const second = W.smooth(0.35, 0.8, act);
    if (second > 0.01) curtain(ctx, w, hz, vis, 37, 0.27, 0.55 * second, step);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  return { init, draw };
})();
