// Small canvas-only adaptation of the Wallpaper Engine template.
(() => {
  const cv = document.getElementById('c'), ctx = cv.getContext('2d', { alpha: false });
  let seed = 0;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const layer = (w, h) => {
    const c = document.createElement('canvas');
    c.width = Math.ceil(w); c.height = Math.ceil(h);
    c.addEventListener('contextrestored', rebuildSoon);
    return c.getContext('2d');
  };
  function gradient(g, ...colors) {
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }
  function dot(g, x, y, r, color) {
    g.fillStyle = color;
    g.beginPath(); g.arc(x, y, r, 0, 2 * Math.PI); g.fill();
  }
  function halo(g, x, y, r, color) {
    dot(g, x, y, r, gradient(g.createRadialGradient(x,y,0,x,y,r), color, color.slice(0,7)+'00'));
  }

  const { settings, build } = scene({ random, layer, gradient, dot, halo });
  let fps = 30, paused = false, frameId, timer, render;
  let t = 0, last = 0, deadline = 0;
  const set = (key, value) => {
    if (typeof settings[key] === 'boolean') settings[key] = value === true || value === 'true' || value === '1';
    if (typeof settings[key] === 'number' && Number.isFinite(+value)) settings[key] = +value;
  };
  for (const [key, value] of new URLSearchParams(location.search)) set(key, value);

  function rebuild() {
    // Use one isotropic coordinate system across portrait, landscape and ultrawide displays.
    const scale = Math.min(devicePixelRatio, Math.sqrt(3700000 / Math.max(1, innerWidth * innerHeight)));
    cv.width = Math.max(1, Math.round(innerWidth * scale));
    cv.height = Math.max(1, Math.round(innerHeight * scale));
    const unit = Math.max(Math.min(cv.width, cv.height), Math.max(cv.width, cv.height) / 3) / 1000;
    ctx.setTransform(unit, 0, 0, unit, 0, 0);
    seed = 5114;
    render = build(cv.width / unit, cv.height / unit, unit);
    render(ctx, t);
  }
  function rebuildSoon() {
    clearTimeout(timer);
    timer = setTimeout(() => requestAnimationFrame(rebuild), 100);
  }
  function tick(now) {
    if (paused || !settings.speed) return;
    frameId = requestAnimationFrame(tick);
    const period = 1000 / fps;
    if (now < deadline - period * .25) return;
    deadline = Math.max(deadline + period, now + period * .5);
    if (last) t += Math.min(100, now - last) * .00001 * settings.speed;
    last = now;
    render(ctx, t);
  }
  window.wallpaperPropertyListener = {
    applyUserProperties(props) {
      const speed = settings.speed;
      let changed = false;
      for (const key in props) {
        const previous = settings[key];
        set(key, props[key].value);
        if (settings[key] !== previous) changed = true;
      }
      if (changed && (paused || !settings.speed)) render(ctx, t);
      if (!paused && !speed && settings.speed) {
        cancelAnimationFrame(frameId);
        last = deadline = 0;
        frameId = requestAnimationFrame(tick);
      }
    },
    applyGeneralProperties(props) { if (props.fps > 0) fps = props.fps; },
    setPaused(next) {
      if (paused === next) return;
      paused = next;
      cancelAnimationFrame(frameId);
      if (!paused && settings.speed) {
        last = deadline = 0;
        frameId = requestAnimationFrame(tick);
      }
    }
  };
  addEventListener('resize', rebuildSoon);
  cv.addEventListener('contextrestored', rebuildSoon);
  rebuild();
  if (settings.speed) frameId = requestAnimationFrame(tick);
})();
