'use strict';
(() => {
  const canvas = document.querySelector('canvas');
  const query = new URLSearchParams(location.search);
  const widths = {low: 1920, balanced: 2880, full: 3840};
  const rates = [15, 24, 30, 60];
  const settings = {quality: 'full', framerate: 30, speed: 100, light: 100, chroma: 100};
  const fixed = query.has('t') && Number.isFinite(+query.get('t'));
  let time = fixed ? +query.get('t') : 4;
  let presented = time;
  let renderer, ticket = 0, previous = null, due = 0, paused = false, hostRate = Infinity;
  let initialized = false;
  const gl = canvas.getContext('webgl2', {
    alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false
  });

  function stop() {
    if (ticket) cancelAnimationFrame(ticket);
    ticket = 0;
    time = presented;
    previous = null;
    due = 0;
  }

  function schedule() {
    if (renderer && !ticket && !fixed && !paused && !document.hidden && settings.speed)
      ticket = requestAnimationFrame(tick);
  }

  function tick(now) {
    ticket = 0;
    if (previous !== null) time += Math.max(0, Math.min(250, now - previous)) * settings.speed / 100000;
    previous = now;
    // Advance on a fixed cadence so 24 and 30 fps also work on high-refresh displays.
    if (now >= due - 0.6) {
      const step = 1000 / Math.min(hostRate, settings.framerate);
      due = (due && now - due < step ? due : now) + step;
      renderer.draw(time);
      presented = time;
    }
    schedule();
  }

  function refresh() {
    if (!renderer) return;
    const dpr = window.devicePixelRatio || 1;
    const width = Math.max(32, Math.round(Math.min(innerWidth * dpr,
      innerHeight * dpr * 32 / 9, widths[settings.quality])));
    const height = Math.round(width * 9 / 32);
    if (!initialized || canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
      renderer.resize(width, height);
      initialized = true;
    }
    renderer.draw(time);
    presented = time;
    canvas.hidden = false;
    schedule();
  }

  function update(props) {
    const quality = props.quality?.value;
    const fps = Number(props.framerate?.value);
    if (Object.hasOwn(widths, quality)) settings.quality = quality;
    if (rates.includes(fps)) settings.framerate = fps;
    for (const [key, min, max] of [['speed', 0, 160], ['light', 30, 125], ['chroma', 0, 130]]) {
      const v = Number(props[key]?.value);
      if (Number.isFinite(v)) settings[key] = Math.min(max, Math.max(min, v));
    }
    document.body.style.filter = settings.light === 100 && settings.chroma === 100 ?
      'none' : 'brightness(' + settings.light + '%) saturate(' + settings.chroma + '%)';
    stop();
    refresh();
  }

  window.wallpaperPropertyListener = {
    applyUserProperties: update,
    applyGeneralProperties(props) {
      hostRate = Number(props.fps) > 0 ? Number(props.fps) : Infinity;
      due = 0;
    },
    setPaused(value) {
      paused = !!value;
      if (paused) stop();
      else schedule();
    }
  };

  function initialize() {
    try {
      renderer = createRenderer(gl);
      refresh();
    } catch (error) {
      renderer = null;
      canvas.hidden = true;
      console.error(error);
    }
  }
  if (!gl) return; // The page background is the full-resolution still.
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    stop();
    initialized = false;
    renderer = null;
    canvas.hidden = true;
  });
  canvas.addEventListener('webglcontextrestored', initialize);
  window.addEventListener('resize', refresh);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else refresh();
  });
  const options = {};
  for (const key of Object.keys(settings)) {
    if (query.has(key)) options[key] = {value: query.get(key)};
  }
  update(options);
  initialize();
})();