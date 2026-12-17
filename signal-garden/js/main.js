// Each project is self-contained so its folder can also be loaded directly.
(() => {
  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d', { alpha: false });
  const S = W.S;
  for (const [key, value] of new URLSearchParams(location.search)) {
    if (!Object.hasOwn(S, key)) continue;
    if (typeof S[key] === 'boolean') S[key] = value === 'true' || value === '1';
    else if (typeof S[key] === 'number') { if (Number.isFinite(+value)) S[key] = +value; }
    else S[key] = value;
  }

  let paused = false, dirty = true, pending = 0, fps = 30, last = 0, next = 0, t = 0;
  function request() {
    if (!pending) pending = requestAnimationFrame(frame);
  }
  function wake() {
    if (!paused) request();
  }
  function rebuild() {
    dirty = true;
    request(); // A single fresh frame is also needed on a paused monitor resize.
  }
  function frame(now) {
    pending = 0;
    const interval = 1000 / fps;
    if (!dirty && now < next - interval * 0.25) return wake();
    const dt = paused || !last ? 0 : Math.min(0.1, (now - last) / 1000);
    last = now;
    next = Math.max(next + interval, now + 0.5 * interval);
    t += dt * S.speed / 100;
    if (dirty) {
      dirty = false;
      next = now + interval;
      const limit = S.quality === 'low' ? 1280 : S.quality === 'high' ? 3840 : 2048;
      // Budget by panel on a panoramic or stacked pair of landscape displays.
      const ratio = innerWidth / innerHeight;
      const wide = ratio >= 2.8, stacked = ratio >= .82 && ratio <= .95;
      const panelW = wide ? innerWidth / 2 : innerWidth;
      const panelH = stacked ? innerHeight / 2 : innerHeight;
      const scale = Math.min(devicePixelRatio, limit / Math.max(panelW, panelH, 1));
      canvas.width = Math.max(1, Math.round(innerWidth * scale));
      canvas.height = Math.max(1, Math.round(innerHeight * scale));
      W.init(ctx, canvas.width, canvas.height, wide, stacked, wake, rebuild);
    }
    const responding = W.draw(ctx, t, dt);
    if (S.speed > 0 || responding) wake();
  }

  window.wallpaperPropertyListener = {
    applyUserProperties(props) {
      for (const key in props) {
        if (!Object.hasOwn(S, key) || S[key] === props[key].value) continue;
        S[key] = props[key].value;
        if (key === 'speed') {
          last = next = 0;
          if (S.speed > 0) wake();
        } else rebuild();
      }
    },
    applyGeneralProperties(props) {
      if (props.fps > 0) { fps = props.fps; next = 0; }
    },
    setPaused(value) {
      paused = value;
      last = next = 0;
      if (paused && !dirty) { cancelAnimationFrame(pending); pending = 0; }
      if (!paused) request();
    }
  };
  addEventListener('resize', rebuild);
  canvas.addEventListener('contextrestored', rebuild);
  request();
})();
