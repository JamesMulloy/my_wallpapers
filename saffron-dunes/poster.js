// Each poster is self-contained. Paint the illustration once, then animate a transparent layer above it.
function poster(settings, compose) {
  const base = document.getElementById('print'), art = base.getContext('2d', { alpha: false });
  const layers = [];
  let seed = 0;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const tile = document.createElement('canvas');
  tile.width = tile.height = 251;
  const ink = tile.getContext('2d'), specks = ink.createImageData(251, 251);
  for (let i = 0; i < specks.data.length; i += 4) {
    specks.data[i] = specks.data[i+1] = specks.data[i+2] = random() * 255;
    specks.data[i+3] = 255;
  }
  ink.putImageData(specks, 0, 0);
  tile.addEventListener('contextrestored', () => {
    ink.putImageData(specks, 0, 0);
    rebuild();
  });

  for (const [key, value] of new URLSearchParams(location.search)) {
    if (!Object.hasOwn(settings, key)) continue;
    if (typeof settings[key] === 'boolean') settings[key] = value === 'true' || value === '1';
    else if (Number.isFinite(+value)) settings[key] = +value;
  }

  let draw, id = 0, timer, paused = false, fps = 30, t = 0, last = 0, next = 0, dirty = true;
  function schedule() {
    if (!id && !document.hidden && (dirty || (!paused && settings.speed && (settings.caravan || settings.wind)))) id = requestAnimationFrame(frame);
  }
  function rebuild() {
    // Allow two 1440p displays at native resolution within a single 4K frame's pixel budget.
    const limit = innerWidth >= 2.8 * innerHeight
      ? Math.min(8192 / innerWidth, Math.sqrt(3840 * 2160 / (innerWidth * innerHeight)))
      : 4320 / Math.max(innerWidth, innerHeight);
    const scale = Math.min(devicePixelRatio || 1, limit);
    base.width = Math.max(1, Math.round(innerWidth * scale));
    base.height = Math.max(1, Math.round(innerHeight * scale));
    const unit = base.height / 1000;
    art.setTransform(unit, 0, 0, unit, 0, 0);
    layers.length = 0;
    function layer(id, left, top, right, bottom) {
      const c = document.getElementById(id);
      const x = Math.max(0, Math.floor(left * unit)), y = Math.max(0, Math.floor(top * unit));
      c.width = Math.min(base.width, Math.ceil(right * unit)) - x;
      c.height = Math.min(base.height, Math.ceil(bottom * unit)) - y;
      c.style.left = 100 * x / base.width + '%';
      c.style.top = 100 * y / base.height + '%';
      c.style.width = 100 * c.width / base.width + '%';
      c.style.height = 100 * c.height / base.height + '%';
      const ctx = c.getContext('2d');
      ctx.setTransform(unit, 0, 0, unit, -x, -y);
      layers.push(ctx);
      return ctx;
    }
    seed = 42;
    draw = compose(art, layer, base.width / unit, random, settings);
    // Bake the paper grain into the still image so it costs no blending on animation frames.
    art.save();
    art.resetTransform();
    art.fillStyle = art.createPattern(tile, 'repeat');
    art.globalCompositeOperation = 'soft-light';
    art.globalAlpha = .09;
    art.fillRect(0, 0, base.width, base.height);
    art.restore();
    dirty = true;
    schedule();
  }
  function frame(now) {
    id = 0;
    const step = 1000 / fps;
    if (dirty || now >= next - step * .25) {
      if (last && !paused) t += Math.min(100, now - last) * settings.speed / 100000;
      last = now;
      next = Math.max(next + step, now + .5 * step);
      if (dirty) next = now + step;
      for (const ctx of layers) ctx.clearRect(0, 0, base.width * 1000 / base.height, 1000);
      draw(t);
      dirty = false;
    }
    schedule();
  }
  window.wallpaperPropertyListener = {
    applyUserProperties(props) {
      const speed = settings.speed;
      for (const key in settings) {
        if (!props[key] || props[key].value === settings[key]) continue;
        settings[key] = props[key].value;
        dirty = true;
      }
      if (!speed && settings.speed) last = next = 0;
      schedule();
    },
    applyGeneralProperties(props) {
      if (props.fps > 0) { fps = props.fps; next = 0; }
    },
    setPaused(value) {
      paused = value;
      last = next = 0;
      if (paused && !dirty && id) { cancelAnimationFrame(id); id = 0; }
      schedule();
    }
  };
  addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(rebuild, 140); });
  for (const canvas of document.querySelectorAll('canvas')) canvas.addEventListener('contextrestored', rebuild);
  document.addEventListener('visibilitychange', () => { last = next = 0; schedule(); });
  rebuild();
}
