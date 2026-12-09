// Boot, resize, Wallpaper Engine property + audio hooks, WebGL2 context recovery, and frame pacing.
(() => {
  const cv = document.getElementById('c');
  W.audio = {
    bins: new Float32Array(64),
    level: 0, bass: 0, mid: 0, high: 0,
    rawBass: 0, rawMid: 0, rawHigh: 0,
    lastAt: 0
  };
  const rawBins = new Float32Array(64);
  W.par = { x: 0, y: 0, tx: 0, ty: 0 };
  W.parX = depthPx => W.S.parallax ? W.par.x * W.clamp(W.S.parallaxamount, 0, 200) / 100 * depthPx : 0;
  W.parNorm = () => W.S.parallax ? W.par.x * W.clamp(W.S.parallaxamount, 0, 200) / 100 * (W.L ? W.L.parScaleX : 1) : 0;
  W.parNormY = () => W.S.parallax ? W.par.y * W.clamp(W.S.parallaxamount, 0, 200) / 100 : 0;

  // Browser testing hook: index.html?timemode=custom&customhour=23&weather=clear&season=winter
  for (const [k, v] of new URLSearchParams(location.search)) {
    if (!(k in W.S)) continue;
    const cur = W.S[k];
    W.S[k] = typeof cur === 'number' ? parseFloat(v) : typeof cur === 'boolean' ? v === 'true' || v === '1' : v;
  }

  let t = 0, ready = false;

  function renderOne(dt) {
    if (!ready || W.GL.isLost()) return;
    const env = W.computeEnv();
    if (W.Terrain.updateSeason) W.Terrain.updateSeason(env);
    W.Life.update(env, t, dt);
    W.SkyAurora.draw(env, t, dt);
    W.Compose.draw(env, t, dt);
    W.HUD.update(env);
  }
  W.renderFrame = renderOne;

  function resetAllGL() {
    ready = false;
    W.building = false;
    W.Terrain.resetGL();
    W.SkyAurora.resetGL();
    W.Life.resetGL();
    W.Compose.resetGL();
  }

  async function setup() {
    const gen = ++W.buildGen;
    W.building = true;
    let tStaged = null, sStaged = null, cStaged = null, lStaged = null;
    try {
      W.GL.init(cv);
      const quality = W.S.quality, seed = W.S.seed;
      const scale = { high: Math.min(window.devicePixelRatio || 1, 1.5), medium: 0.85, low: 0.67 }[quality] || 0.85;
      const maxCanvas = Math.max(256, Math.floor(W.GL.maxTexSize() / 1.35));
      const maxPixels = { high: 5.6e6, medium: 3.2e6, low: 1.8e6 }[quality] || 3.2e6;
      const rawW = Math.max(2, Math.round(innerWidth * scale));
      const rawH = Math.max(2, Math.round(innerHeight * scale));
      const capScale = Math.min(1, maxCanvas / rawW, maxCanvas / rawH, Math.sqrt(maxPixels / (rawW * rawH)));
      const cw = Math.max(2, capScale < 1 ? Math.floor(rawW * capScale) : rawW);
      const ch = Math.max(2, capScale < 1 ? Math.floor(rawH * capScale) : rawH);
      const aboveH = Math.max(2, Math.round(ch * 0.67));
      const hzUv = (ch - aboveH) / ch;
      const aspect = cw / ch;
      const wideT = W.smooth(1.85, 3.60, aspect);
      const focal = Math.max(W.lerp(1.25, 1.65, wideT), aspect / 2.30);
      const parScaleX = Math.min(1, 1.9 / Math.max(0.5, aspect));
      const nextL = {
        w: cw, h: ch, aboveH, waterH: ch - aboveH, hzPx: aboveH, hzUv,
        aspect, focal, parScaleX, quality, seed
      };

      const env = W.computeEnv();
      tStaged = await W.Terrain.stage(gen, env, nextL);
      await W.step(gen);
      sStaged = await W.SkyAurora.stage(nextL);
      await W.step(gen);
      cStaged = await W.Compose.stage(nextL);
      await W.step(gen);
      lStaged = W.Life.stage(nextL);

      if (gen !== W.buildGen || W.GL.isLost()) throw W.CANCELLED;

      W.L = nextL;
      if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
      W.Terrain.commit(tStaged); tStaged = null;
      W.SkyAurora.commit(sStaged); sStaged = null;
      W.Compose.commit(cStaged); cStaged = null;
      W.Life.commit(lStaged); lStaged = null;

      const fb = document.getElementById('fallback');
      if (fb) fb.style.display = 'none';
      W.HUD.reset();
      ready = true;
      W.building = false;
      // Draw immediately in the same synchronous turn as canvas resize & resource swap.
      renderOne(1 / 60);
    } catch (e) {
      if (tStaged) W.Terrain.discard(tStaged);
      if (sStaged) W.SkyAurora.discard(sStaged);
      if (cStaged) W.Compose.discard(cStaged);
      if (lStaged) W.Life.discard(lStaged);
      if (e !== W.CANCELLED) {
        if (gen === W.buildGen) W.building = false;
        console.error(e);
        if (!ready || W.GL.isLost()) {
          ready = false;
          const fb = document.getElementById('fallback');
          if (fb) {
            fb.style.display = 'flex';
            fb.textContent = 'WebGL2 wallpaper unavailable: ' + (e && e.message ? e.message : 'initialization failed');
          }
        }
      }
    }
  }

  let rebuildTimer = 0;
  const rebuildSoon = ms => {
    W.buildGen++;
    clearTimeout(rebuildTimer);
    rebuildTimer = setTimeout(setup, ms);
  };
  addEventListener('resize', () => rebuildSoon(200));
  cv.addEventListener('gllost', resetAllGL);
  cv.addEventListener('glrestored', () => { resetAllGL(); rebuildSoon(0); });
  addEventListener('visibilitychange', () => {
    if (!document.hidden && !W.building && (!ready || W.GL.isLost())) rebuildSoon(0);
  });
  addEventListener('pointermove', e => {
    W.par.tx = e.clientX / innerWidth * 2 - 1;
    W.par.ty = e.clientY / innerHeight * 2 - 1;
  });

  window.wallpaperPropertyListener = {
    applyUserProperties(p) {
      let rebuild = false;
      for (const k in p) {
        if (!(k in W.S)) continue;
        W.S[k] = p[k].value;
        if (k === 'clockpos') W.HUD.presetChanged(p[k].value);
        if (k === 'seed' || k === 'quality') rebuild = true;
        if (k === 'timemode' || k === 'timespeed') W.simStart = Date.now();
      }
      if (rebuild) rebuildSoon(500);
      else if (!ready && !W.building) rebuildSoon(0);
      else {
        W.HUD.reset();
        if (ready && !W.GL.isLost()) renderOne(1 / 60);
      }
    },
    applyGeneralProperties(p) { if (p.fps) W.S.fps = p.fps; },
    setPaused(paused) {
      if (!paused && !W.building && (!ready || W.GL.isLost())) rebuildSoon(0);
    }
  };

  function poolBand(buf, lo, hi, meanW, peakW) {
    let sum = 0, peak = 0;
    for (let i = lo; i <= hi; i++) {
      const v = buf[i];
      sum += v;
      if (v > peak) peak = v;
    }
    return meanW * (sum / (hi - lo + 1)) + peakW * peak;
  }

  function onAudio(arr) {
    if (!arr || !arr.length) return;
    const a = W.audio;
    const stereo = arr.length >= 128;
    const count = Math.min(64, arr.length);
    for (let i = 0; i < 64; i++) {
      const l = i < count && arr[i] > 0 ? arr[i] : 0;
      const r = stereo && arr[i + 64] > 0 ? arr[i + 64] : l;
      const raw = Math.min(1.6, Math.max(l, r) * 1.3);
      rawBins[i] = raw;
      const clamped = raw > 1 ? 1 : raw;
      a.bins[i] += (clamped - a.bins[i]) * (clamped > a.bins[i] ? 0.78 : 0.28);
    }
    let sum = 0;
    for (let i = 0; i <= 55; i++) sum += a.bins[i];
    a.level = sum / 56;
    a.bass = poolBand(a.bins, 0, 13, 0.55, 0.45);
    a.mid = poolBand(a.bins, 14, 35, 0.65, 0.35);
    a.high = poolBand(a.bins, 36, 55, 0.65, 0.35);
    a.rawBass = poolBand(rawBins, 0, 13, 0.55, 0.45);
    a.rawMid = poolBand(rawBins, 14, 35, 0.65, 0.35);
    a.rawHigh = poolBand(rawBins, 36, 55, 0.65, 0.35);
    a.lastAt = performance.now();
  }
  W.pushAudio = onAudio;
  if (window.wallpaperRegisterAudioListener) {
    window.wallpaperRegisterAudioListener(onAudio);
  }

  let lastT = performance.now(), lastDraw = lastT, acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (!ready || W.GL.isLost()) { lastT = lastDraw = now; return; }
    const minDt = 1000 / Math.max(10, W.S.fps || 60);
    acc += now - lastT;
    lastT = now;
    if (acc < minDt * 0.75) return;
    acc = W.clamp(acc - minDt, -minDt * 0.5, minDt);
    const dt = Math.min(now - lastDraw, 100) / 1000;
    lastDraw = now;
    t += dt;

    const a = W.audio;
    if (a.lastAt > 0 && performance.now() - a.lastAt > 350) {
      const dec = Math.exp(-dt * 6);
      a.level *= dec;
      a.bass *= dec;
      a.mid *= dec;
      a.high *= dec;
      a.rawBass *= dec;
      a.rawMid *= dec;
      a.rawHigh *= dec;
      let peak = Math.max(a.level, a.bass, a.mid, a.high, a.rawBass, a.rawMid, a.rawHigh);
      const b = a.bins;
      for (let i = 0; i < 64; i++) {
        b[i] *= dec;
        if (b[i] > peak) peak = b[i];
      }
      if (peak < 1e-4) {
        a.level = a.bass = a.mid = a.high = a.rawBass = a.rawMid = a.rawHigh = 0;
        b.fill(0);
        a.lastAt = 0;
      }
    }

    const ease = 1 - Math.exp(-dt * 16);
    W.par.x += (W.par.tx - W.par.x) * ease;
    W.par.y += (W.par.ty - W.par.y) * ease;

    renderOne(dt);
  }

  setup();
  requestAnimationFrame(frame);
})();
