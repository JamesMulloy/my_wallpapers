// Northern lights: curtains of vertical rays along a slowly folding band. Shows on clear nights at high
// latitude (or always, per settings). With music playing it brightens, and the rays stretch with the bass and
// flicker with the spectrum.
W.Aurora = (() => {
  let sprites = [], fade = 0;

  function makeSprite(top, mid) {
    const c = W.makeCanvas(8, 256), m = c.getContext('2d');
    const g = m.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, `rgba(${top},0)`);
    g.addColorStop(0.45, `rgba(${top},0.35)`);
    g.addColorStop(0.8, `rgba(${mid},0.9)`);
    g.addColorStop(0.9, 'rgba(190,255,210,1)');
    g.addColorStop(1, `rgba(${mid},0)`);
    m.fillStyle = g; m.fillRect(0, 0, 8, 256);
    return c;
  }

  function init() {
    sprites = [makeSprite('170,60,200', '60,255,140'), makeSprite('255,70,120', '90,255,200')];
  }

  function wanted(env) {
    const mode = W.S.aurora;
    if (mode === 'never' || env.night < 0.5 || env.cloudiness > 0.6) return 0;
    if (mode === 'always') return 1;
    const music = W.S.audioreact && W.audio.level > 0.02;
    return Math.max(W.smooth(48, 60, Math.abs(W.S.latitude)), music ? 1 : 0);
  }

  function draw(ctx, env, t, dt) {
    fade += (wanted(env) - fade) * Math.min(1, dt * 0.5);
    const vis = fade * W.smooth(0.5, 0.9, env.night) * (1 - env.cloudiness * 0.8);
    if (vis < 0.01) return;
    const { w, hz } = W.L, au = W.audio, react = W.S.audioreact ? 1 : 0;
    const level = au.level * react, bass = au.bass * react;
    const step = Math.max(3, w / 520), base = 0.55 + level * 1.4;
    ctx.globalCompositeOperation = 'lighter';
    for (let x = -step; x < w + step; x += step) {
      const f = x / w;
      const y = hz * (0.38 + 0.1 * Math.sin(f * 5.1 + t * 0.07) + 0.05 * Math.sin(f * 13.7 - t * 0.13));
      const curtain = 0.5 + 0.5 * Math.sin(f * 21 + t * 0.35 + Math.sin(f * 7 - t * 0.2) * 2);
      const fold = Math.pow(0.5 + 0.5 * Math.sin(f * 3.3 - t * 0.05), 1.5);
      const bin = react ? au.bins[1 + (Math.floor(f * 40) % 40)] : 0;
      const a = vis * base * (0.15 + 0.85 * curtain * fold) * (0.8 + bin * 1.5);
      if (a < 0.01) continue;
      const len = hz * (0.22 + 0.18 * fold + bass * 0.25);
      ctx.globalAlpha = Math.min(1, a);
      ctx.drawImage(sprites[bin > 0.45 ? 1 : 0], x, y - len, step * 1.6, len);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  return { init, draw };
})();
