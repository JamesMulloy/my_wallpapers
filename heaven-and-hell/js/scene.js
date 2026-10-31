// Layout and draw order. The scene is always drawn the same way round: heaven left of the border, hell right
// of it. "Swap sides" mirrors the finished canvas with a CSS transform, which costs nothing per frame, and
// mirrors the border position so it stays where the user put it.
W.layout = (w, h) => {
  const S = W.S, sc = h / 1080, p = W.clamp(S.borderpos, 20, 80) / 100;
  const bx = Math.round((S.flip ? 1 - p : p) * w);
  const turb = W.clamp(S.turbulence, 0, 200) / 100, fire = W.clamp(S.firewidth, 25, 250) / 100, sway = W.clamp(S.sway, 0, 200) / 100;
  const amp = 100 * sway * sc, surgeMax = 130 * sc, drift = 70 * sc;
  // The strip must hold the seam's widest swing plus the farthest flame tongue or cloud billow.
  const reach = Math.max(240 * turb + 150, 170 * turb + 220 * fire + 40) * sc;
  const R = Math.max(40, Math.round(Math.min(amp + surgeMax + drift + reach + 20 * sc, bx - 2, w - bx - 2)));
  return { w, h, sc, bx, R, x0: bx - R, hw: bx + R, turb, fire, amp, surgeMax, drift };
};

// The canvas can be wider than the screen (monitor gap); only its first W.L.vw pixels are shown, so size it
// in CSS by that ratio and mirror around the visible center.
W.applyFlip = () => {
  const cv = document.getElementById('c'), vw = W.L ? W.L.vw : cv.width;
  cv.style.width = `${cv.width / vw * 100}vw`;
  cv.style.transformOrigin = `${50 * vw / cv.width}% 50%`;
  cv.style.transform = W.S.flip ? 'scaleX(-1)' : '';
};

W.World = {
  async init(gen) {
    await W.Heaven.init(gen);
    await W.Hell.init(gen);
    W.Rift.init();
  },
  draw(ctx, cv, env, t, dt) {
    const L = W.L;
    W.Rift.update(env, t, dt);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, L.hw, L.h); ctx.clip();
    W.Heaven.draw(ctx, env, t, dt);
    ctx.restore();
    W.Rift.capture(cv, false);
    ctx.save(); ctx.beginPath(); ctx.rect(L.x0, 0, L.w - L.x0, L.h); ctx.clip();
    W.Hell.draw(ctx, env, t, dt);
    ctx.restore();
    W.Rift.capture(cv, true);
    W.Rift.composite(ctx, env, t);
    W.Rift.overlay(ctx, env, t, dt);
    // Cut out the strip behind the bezels: the right screen shows the picture from past the gap.
    if (L.gap) { const half = Math.round(L.vw / 2); ctx.drawImage(cv, half + L.gap, 0, L.vw - half, L.h, half, 0, L.vw - half, L.h); }
  }
};

// Draw order, back to front. Each entry: { init?(gen), prepare?(gen, env), draw(ctx, cv, env, t, dt) }.
W.SCENE = [
  W.World,
  { init: () => W.Post.init(), draw: (ctx, cv, env) => W.Post.apply(ctx, cv, env) }
];
