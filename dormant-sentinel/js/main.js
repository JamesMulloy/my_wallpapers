// Boot, resize, Wallpaper Engine property + audio hooks, and the frame loop. Scene-agnostic: it builds and
// draws whatever js/scene.js puts in W.SCENE.
(() => {
  const cv = document.getElementById('c'), ctx = cv.getContext('2d');
  W.audio = { bins: new Float32Array(64), level: 0, bass: 0, lastAt: 0 };
  W.par = { x: 0, y: 0, tx: 0, ty: 0 };

  // Browser testing: index.html?timemode=custom&customhour=19.2&weather=rain ...
  for (const [k, v] of new URLSearchParams(location.search)) {
    if (!(k in W.S)) continue;
    const cur = W.S[k];
    W.S[k] = typeof cur === 'number' ? parseFloat(v) : typeof cur === 'boolean' ? v === 'true' || v === '1' : v;
  }

  // Builds are cancellable: modules initialize in steps (see W.step), and a newer build request (the seed
  // slider moved again, a resize) aborts the running one at its next step. Frames pause during a build, so the
  // previous picture stays on screen until the new one is ready.
  async function setup() {
    const gen = ++W.buildGen;
    W.building = true;
    try {
      const scale = { high: Math.min(window.devicePixelRatio || 1, 1.5), medium: 1, low: 0.75 }[W.S.quality];
      const cw = Math.round(innerWidth * scale), ch = Math.round(innerHeight * scale);
      if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
      W.L = W.layout(cw, ch);
      W.unpersistAll();
      for (const mod of W.SCENE) { if (mod.init) await mod.init(gen); await W.step(gen); }
      for (const mod of W.SCENE) if (mod.prepare) await mod.prepare(gen, W.computeEnv());
      W.HUD.reset();
      W.building = false;
    } catch (e) { if (e !== W.CANCELLED) throw e; }
  }
  // All rebuilds go through here, so a burst of requests (resizing, dragging the seed slider) rebuilds once.
  let rebuildTimer = 0;
  const rebuildSoon = ms => { W.buildGen++; clearTimeout(rebuildTimer); rebuildTimer = setTimeout(setup, ms); }; // ++ cancels a running build
  addEventListener('resize', () => rebuildSoon(200));
  // Rebuild if Chrome wiped our cached canvases: on resume after a pause, and spot-checked every few seconds.
  const verifyCanvases = all => { if (!W.building && !W.checkPersisted(all)) rebuildSoon(0); };
  addEventListener('visibilitychange', () => { if (!document.hidden) verifyCanvases(true); });
  cv.addEventListener('contextrestored', () => rebuildSoon(0));
  // Cursor in canvas pixels (for the eye and the blueprint crosshair) and as -1..1 for parallax.
  W.mouse = { x: -1, y: -1, at: 0 };
  addEventListener('pointermove', e => {
    W.par.tx = e.clientX / innerWidth * 2 - 1; W.par.ty = e.clientY / innerHeight * 2 - 1;
    W.mouse.x = e.clientX / innerWidth * cv.width; W.mouse.y = e.clientY / innerHeight * cv.height; W.mouse.at = performance.now();
  });
  // Horizontal parallax shift in pixels for something whose full-strength travel is `depthPx`.
  W.parX = depthPx => W.S.parallax ? W.par.x * W.clamp(W.S.parallaxamount, 0, 200) / 100 * depthPx : 0;

  window.wallpaperPropertyListener = {
    applyUserProperties(p) {
      let rebuild = false, relayout = false;
      for (const k in p) {
        // Wallpaper Engine pushes every property at startup and on each change; only real changes count.
        if (!(k in W.S) || W.S[k] === p[k].value) continue;
        W.S[k] = p[k].value;
        if (k === 'seed' || k === 'quality') rebuild = true;
        if (k === 'timemode' || k === 'timespeed') W.simStart = Date.now();
        if (k === 'layout' || k === 'swap') relayout = true;
      }
      // Swapping the screens only moves them. A different set of screens (or screen size) needs each one built.
      if (relayout && !rebuild && W.L) {
        const L = W.layout(cv.width, cv.height), kinds = l => l.screens.map(s => s.kind).sort().join();
        if (L.bw === W.L.bw && L.bh === W.L.bh && kinds(L) === kinds(W.L)) { W.L = L; W.relayout(); } else rebuild = true;
      }
      if (rebuild) rebuildSoon(500); else W.HUD.reset();
    },
    applyGeneralProperties(p) { if (p.fps) W.S.fps = p.fps; },
    setPaused(paused) { if (!paused) verifyCanvases(true); }
  };
  if (window.wallpaperRegisterAudioListener) {
    window.wallpaperRegisterAudioListener(arr => {
      const a = W.audio; let sum = 0;
      for (let i = 0; i < 64; i++) {
        const v = Math.min(1, Math.max(arr[i], arr[i + 64]) * 1.3);
        a.bins[i] += (v - a.bins[i]) * (v > a.bins[i] ? 0.6 : 0.2);
        sum += a.bins[i];
      }
      a.level = sum / 64; a.bass = (a.bins[0] + a.bins[1] + a.bins[2] + a.bins[3]) / 4; a.lastAt = performance.now();
    });
  }

  let lossCheckIn = 3;
  let lastT = performance.now(), lastDraw = lastT, acc = 0, t = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (W.building) { lastT = lastDraw = now; return; }
    // FPS cap that tolerates timestamp jitter: a frame arriving a little early still renders, and the
    // leftover time carries over so the average rate matches the cap without skipping a frame.
    const minDt = 1000 / Math.max(10, W.S.fps || 60);
    acc += now - lastT; lastT = now;
    if (acc < minDt * 0.75) return;
    acc = W.clamp(acc - minDt, -minDt * 0.5, minDt);
    const dt = Math.min(now - lastDraw, 100) / 1000; lastDraw = now; t += dt;
    if (performance.now() - W.audio.lastAt > 500) { W.audio.level *= 0.9; W.audio.bass *= 0.9; W.audio.bins.forEach((v, i, b) => b[i] = v * 0.9); }
    // Frame-rate independent easing; ~70 ms to cover most of the distance to the cursor.
    const ease = 1 - Math.exp(-dt * 16);
    W.par.x += (W.par.tx - W.par.x) * ease; W.par.y += (W.par.ty - W.par.y) * ease;

    if ((lossCheckIn -= dt) <= 0) { lossCheckIn = 3; verifyCanvases(false); }
    const env = W.computeEnv();
    for (const mod of W.SCENE) mod.draw(ctx, cv, env, t, dt);
    W.HUD.update(env);
  }

  setup();
  requestAnimationFrame(frame);
})();
