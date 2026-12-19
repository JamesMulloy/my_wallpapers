(() => {
  'use strict';
  const canvas = document.querySelector('canvas');
  const gl = canvas.getContext('webgl2', {antialias:false, alpha:false, depth:false});
  if (!gl) return;

  const settings = {speed:100, light:100, chroma:100, fractures:true, quality:'medium'};
  const budgets = {low:2e6, medium:4.2e6, high:8.5e6};
  const limit = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), 8192);
  let renderer, paused = false, fps = 60, last = null, deadline = 0, pending = 0;
  let time = 0;

  function schedule() {
    if (!pending && renderer && !paused && !document.hidden && settings.speed) {
      pending = requestAnimationFrame(frame);
    }
  }
  function frame(now) {
    pending = 0;
    if (!renderer || paused || document.hidden || !settings.speed) return;
    const period = 1000 / fps;
    if (!window.__driftwall && now < deadline - 1) return schedule();
    deadline = Math.max(now - period, deadline) + period;
    if (last !== null) {
      const step = Math.min(Math.max(0, now - last), Math.max(200, period * 1.25));
      time = (time + step * settings.speed / 100000) % 24;
    }
    last = now;
    renderer.draw(time, settings);
    schedule();
  }
  function refresh() {
    last = null;
    deadline = 0;
    if (pending) cancelAnimationFrame(pending);
    pending = 0;
    if (!renderer || document.hidden) return;
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight);
    const scale = Math.min(devicePixelRatio, Math.sqrt(budgets[settings.quality] / (w*h)), limit/w, limit/h);
    const width = Math.max(1, Math.round(w*scale)), height = Math.max(1, Math.round(h*scale));
    if (width !== canvas.width || height !== canvas.height) {
      canvas.width = width;
      canvas.height = height;
      renderer.resize();
    }
    renderer.draw(time, settings);
    canvas.hidden = false;
    schedule();
  }
  window.wallpaperPropertyListener = {
    applyUserProperties(props) {
      for (const [key,min,max] of [['speed',0,160],['light',30,125],['chroma',0,130]]) {
        const v = Number(props[key]?.value);
        if (Number.isFinite(v)) settings[key] = Math.max(min, Math.min(max,v));
      }
      const quality = props.quality?.value;
      if (Object.hasOwn(budgets,quality)) settings.quality = quality;
      const cracks = props.fractures?.value;
      if (cracks != null) settings.fractures = cracks === true || cracks === 'true' || cracks === 1;
      refresh();
    },
    applyGeneralProperties(props) {
      if (props.fps > 0) fps = Math.max(1,Math.min(240,props.fps));
      refresh();
    },
    setPaused(value) {
      paused = value;
      refresh();
    }
  };
  function start() {
    renderer = createFuse(gl);
    renderer.resize();
    refresh();
  }
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    renderer = null;
    canvas.hidden = true;
    refresh();
  });
  canvas.addEventListener('webglcontextrestored',start);
  addEventListener('resize',refresh);
  document.addEventListener('visibilitychange',refresh);
  start();
})();
