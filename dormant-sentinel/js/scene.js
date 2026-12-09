// Layout and draw order. On a spanned pair of monitors (wider than 2.6:1) the jungle fills one screen and the
// blueprint the other; on one screen the "Show" setting picks which. Both screens are the same size, so the
// head bake (W.Head) serves both: the jungle draws its lit layers, the blueprint its wireframe.
W.layout = (w, h) => {
  const S = W.S, wide = w / h > 2.6;
  const mode = S.layout === 'auto' ? (wide ? 'split' : 'jungle') : S.layout;
  let screens;
  if (mode === 'split') {
    const half = Math.floor(w / 2);
    screens = [{ kind: 'jungle', x: 0, w: half }, { kind: 'blue', x: half, w: w - half }];
    if (S.swap) { screens[1].x = 0; screens[0].x = w - half; screens[0].w = half; screens[1].w = w - half; }
  } else screens = [{ kind: mode === 'blueprint' ? 'blue' : 'jungle', x: 0, w }];
  const bw = Math.min(...screens.map(s => s.w));
  return { w, h, bw, bh: h, sc: h / 1080, screens, jungle: screens.find(s => s.kind === 'jungle'), blue: screens.find(s => s.kind === 'blue') };
};

W.World = {
  async init(gen) {
    await W.Head.init(gen);
    if (W.Jungle) await W.Jungle.init(gen);
    if (W.Blueprint) await W.Blueprint.init(gen);
  },
  draw(ctx, cv, env, t, dt) {
    const L = W.L;
    W.Pulse.update(env, t, dt);
    for (const s of L.screens) {
      ctx.save(); ctx.beginPath(); ctx.rect(s.x, 0, s.w, L.h); ctx.clip(); ctx.translate(s.x, 0);
      if (s.kind === 'jungle') W.Jungle.draw(ctx, cv, env, t, dt, s); else W.Blueprint.draw(ctx, cv, env, t, dt, s);
      ctx.restore();
    }
  },
  // Fade in from black over the first ~0.7 s after a build (drawn after post effects).
  fade: 0
};
W.FadeIn = {
  init() { W.World.fade = 0; },
  draw(ctx, cv, env, t, dt) {
    if (W.World.fade >= 1) return;
    W.World.fade = Math.min(1, W.World.fade + dt / 0.7);
    ctx.fillStyle = '#000'; ctx.globalAlpha = 1 - W.World.fade * W.World.fade * (3 - 2 * W.World.fade);
    ctx.fillRect(0, 0, W.L.w, W.L.h); ctx.globalAlpha = 1;
  }
};

// The heartbeat both screens share: the eye on the left brightens on each beat that the ECG on the right draws.
// Music pushes the rate up and adds beats on strong bass hits.
W.Pulse = (() => {
  const P = { phase: 0, beat: 0, glow: 0.6, bpm: 42, beats: [], sinceBeat: 9, wake: 0, nextWake: 40 };
  P.update = (env, t, dt) => {
    const a = W.S.audioreact ? W.audio : { level: 0, bass: 0 };
    const target = W.clamp(W.S.bpm, 20, 140) * (1 + a.level * 0.8) * (1 + P.wake * 0.9);
    P.bpm += (target - P.bpm) * Math.min(1, dt * 1.5);
    P.phase += dt * P.bpm / 60; P.sinceBeat += dt;
    let fired = false;
    if (P.phase >= 1) { P.phase -= 1; fired = true; }
    if (a.bass > 0.55 && P.sinceBeat > 0.35) fired = true;
    if (fired) { P.sinceBeat = 0; P.beats.push(t); if (P.beats.length > 16) P.beats.shift(); }
    // Every minute or so the machine stirs: the eye flares and the heart races for a few seconds.
    P.nextWake -= dt;
    if (P.nextWake <= 0) { P.wake = 1; P.nextWake = 50 + Math.random() * 70; }
    P.wake = Math.max(0, P.wake - dt / 7);
    const s = P.sinceBeat;
    P.beat = Math.exp(-s * 7) + 0.4 * Math.exp(-Math.max(0, s - 0.18) * 9) * (s > 0.18 ? 1 : 0);
    const breathe = 0.5 + 0.5 * Math.sin(t * 0.45);
    P.glow = 0.55 + 0.12 * breathe + 0.35 * P.beat + 0.5 * P.wake + a.bass * 0.3;
  };
  return P;
})();

// Shown instead of a screen when the baked images couldn't be loaded.
W.drawLoadError = (ctx, w, h, msg) => {
  ctx.fillStyle = '#0a0907'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#d9a35a'; ctx.font = `${Math.round(16 * W.L.sc)}px Consolas, monospace`; ctx.textAlign = 'center';
  ctx.fillText(`Dormant Sentinel: ${msg || 'loading failed'}`, w / 2, h / 2);
  ctx.fillText('The baked/ folder must sit next to index.html (see README).', w / 2, h / 2 + 26 * W.L.sc);
  ctx.textAlign = 'left';
};

W.relayout = () => { W.Blueprint && W.Blueprint.relayout && W.Blueprint.relayout(); };

// Draw order, back to front. Each entry: { init?(gen), prepare?(gen, env), draw(ctx, cv, env, t, dt) }.
W.SCENE = [
  W.World,
  { init: () => W.Post.init(), draw: (ctx, cv, env) => W.Post.apply(ctx, cv, env) },
  W.FadeIn
];
