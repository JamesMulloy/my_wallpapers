(() => {
  'use strict';
  const canvas = document.querySelector('canvas');
  const gl = canvas.getContext('webgl2', {
    alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'default'
  });
  if (!gl) return;

  const settings = {speed: 100, light: 100, surges: true, quality: 'medium'};
  const budgets = {low: 2e6, medium: 4.2e6, high: 8.5e6};
  const count = 8400, step = 1 / 12;
  const seed = Math.floor(Math.random() * 4294967296);
  const school = createShoal(count, seed);
  let pulse = createLight(count, seed);
  const bearings = createBearings(count);
  const future = new Float32Array(4 * count);
  const before = new Float32Array(4 * count), after = new Float32Array(4 * count);
  let renderer, pending = 0, last = null, deadline = 0, fps = 60, paused = false;
  let time = 0, fraction = 0, revision = 0;

  function advance() {
    before.set(after);
    after.set(future);
    school.update(step, settings.surges ? pulse.energy : null);
    if (settings.surges) pulse.update(school.xyz, step);
    for (let i = 0, a = 0, b = 0; i < count; ++i, a += 3, b += 4) {
      future[b] = school.xyz[a];
      future[b+1] = school.xyz[a+1];
      future[b+2] = school.xyz[a+2];
      future[b+3] = pulse.energy[i];
    }
    if (++revision >= 2) bearings.update(after, future);
  }
  advance();
  advance();
  advance();

  function schedule() {
    if (renderer && !pending) pending = requestAnimationFrame(frame);
  }
  function frame(now) {
    pending = 0;
    if (!renderer) return;
    const running = !paused && !document.hidden && settings.speed > 0;
    if (running && !window.__driftwall && now < deadline - 1) return schedule();
    const period = 1000 / fps;
    deadline = (now - deadline > period ? now : deadline) + period;
    if (running && last !== null) {
      // Keep the host's low frame rates in real time, but discard sleep gaps.
      const limit = Math.max(200, period * 1.25);
      const dt = Math.max(0, Math.min(limit, now - last)) * settings.speed / 100000;
      time += dt;
      fraction += dt;
      while (fraction >= step) {
        advance();
        fraction -= step;
      }
    }
    last = running ? now : null;
    renderer.draw(before, after, fraction / step, time, settings, future, bearings.angles, revision);
    if (running) schedule();
  }
  function refresh() {
    last = null;
    deadline = 0;
    schedule();
  }
  function resize() {
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight);
    const scale = Math.min(devicePixelRatio, Math.sqrt(budgets[settings.quality] / (w*h)), 8192/w, 8192/h);
    const width = Math.max(1, Math.round(w * scale)), height = Math.max(1, Math.round(h * scale));
    if (width !== canvas.width || height !== canvas.height) {
      canvas.width = width;
      canvas.height = height;
      renderer?.resize();
    }
    refresh();
  }

  window.wallpaperPropertyListener = {
    applyUserProperties(props) {
      const quality = props.quality?.value, waves = props.surges?.value;
      if (Object.hasOwn(budgets, quality)) settings.quality = quality;
      if (waves != null) {
        const enabled = waves === true || waves === 'true' || waves === 1;
        if (!enabled && settings.surges) {
          pulse = createLight(count, seed + revision);
          for (let i=3; i<before.length; i+=4) before[i] = after[i] = future[i] = 0;
          revision++;
        }
        settings.surges = enabled;
      }
      for (const [key, lo, hi] of [['speed', 0, 160], ['light', 30, 120]]) {
        const v = Number(props[key]?.value);
        if (Number.isFinite(v)) settings[key] = Math.min(hi, Math.max(lo, v));
      }
      resize();
    },
    applyGeneralProperties(props) {
      if (props.fps > 0) fps = Math.max(1, Math.min(240, props.fps));
      refresh();
    },
    setPaused(value) {
      paused = value;
      if (!paused) refresh();
    }
  };
  function start() {
    renderer = createGlass(gl, count);
    renderer.resize();
    // Driftwall holds the RAF queue while frozen. Repaint directly if we
    // recover a lost context during a pause, keeping the simulation stopped.
    if (paused) renderer.draw(before, after, fraction / step, time, settings, future, bearings.angles, revision);
    else refresh();
  }
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    renderer = null;
    cancelAnimationFrame(pending);
    pending = 0;
  });
  canvas.addEventListener('webglcontextrestored', start);
  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', refresh);
  resize();
  start();
})();

