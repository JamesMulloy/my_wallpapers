'use strict';

(() => {
  const S = {
    layout: 'auto', bezel: 0, lanterns: 34, traveler: true, birds: true, leaves: true,
    mist: 85, speed: 100, brightness: 100, quality: 'medium'
  };
  const ranges = {bezel:[0,180], lanterns:[0,60], mist:[0,150], speed:[0,200], brightness:[30,100]};
  const choices = {layout:['auto','left','right','tour'], quality:['low','medium','high']};
  const views = document.querySelectorAll('.view');
  const canvas = document.querySelector('canvas');
  const gl = canvas.getContext('webgl2', {
    alpha: true, antialias: true, depth: false, stencil: false, powerPreference: 'low-power'
  });
  let draw, paused = false, pending = 0, last = null, clock = 0, deadline = 0, fps = 30;
  let tourRange = 0;
  const view = {x:0, y:0, width:2172, height:724, gap:0};

  function position() {
    if (S.layout === 'tour') view.x = tourRange * (.5 - .5*Math.cos(clock*.036));
    for (let i=0; i<(view.gap ? 2 : 1); i++) {
      const dx = -(view.x + i*view.gap) * innerWidth / view.width;
      const dy = -view.y * innerHeight / view.height;
      views[i].firstChild.style.transform = 'translate3d(' + dx + 'px,' + dy + 'px,0)';
    }
  }

  function resize() {
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight);
    const aspect = w/h;
    const wide = aspect >= 2.18 && S.layout === 'auto';
    const bezel = wide ? S.bezel / devicePixelRatio : 0;
    // Keep both shores on a span. A normal display shows one complete composition.
    const span = wide || S.layout === 'tour' ? 2172 : Math.min(2172, Math.max(1086, aspect*574));
    const extent = Math.min(span, 724*(w+bezel)/h);
    view.height = Math.min(724, Math.max(574, extent*h/(w+bezel)));
    view.gap = extent*bezel/(w+bezel);
    view.width = extent-view.gap;
    view.y = (724-view.height)*.5;
    tourRange = 2172-extent;
    const center = wide ? 1086 : S.layout === 'right' ? 1680 : 475;
    view.x = Math.min(tourRange, Math.max(0, center - extent/2));
    views[0].style.clipPath = bezel ? 'inset(0 50% 0 0)' : 'none';
    views[1].hidden = !bezel;
    views[1].style.clipPath = 'inset(0 0 0 50%)';
    for (const v of views) {
      v.firstChild.style.width = (2172*w/view.width) + 'px';
      v.firstChild.style.height = (724*h/view.height) + 'px';
    }
    position();
    const budget = {low: 1350000, medium: 4200000, high: 8500000}[S.quality];
    const scale = Math.min(devicePixelRatio, Math.sqrt(budget/(w*h)), 8192/w, 8192/h);
    const cw = Math.max(1, Math.round(w*scale)), ch = Math.max(1, Math.round(h*scale));
    if (canvas.width !== cw) canvas.width = cw;
    if (canvas.height !== ch) canvas.height = ch;
    document.body.style.opacity = S.brightness/100;
    redraw();
  }

  function schedule() {
    if (!pending) pending = requestAnimationFrame(frame);
  }
  function redraw() {
    deadline = 0;
    last = null;
    schedule();
  }
  function frame(now) {
    pending = 0;
    const running = !paused && S.speed > 0 && !document.hidden;
    if (running && (draw || S.layout === 'tour')) schedule();
    // The host already paces callbacks. Cap a standalone browser too.
    if (!window.__driftwall && now + 1 < deadline) return;
    const step = 1000/fps;
    deadline = !deadline || now-deadline > step ? now+step : deadline+step;
    if (running && last !== null) clock += Math.min(250, now-last)*S.speed/100000;
    last = now;
    if (S.layout === 'tour') position();
    if (draw) draw(clock, view, S);
  }

  function apply(props) {
    for (const k of Object.keys(S)) {
      const v = props[k]?.value;
      if (v == null) continue;
      if (ranges[k]) {
        const [lo,hi] = ranges[k];
        if (Number.isFinite(+v)) S[k] = Math.min(hi, Math.max(lo, Math.round(+v)));
      } else if (choices[k]) {
        if (choices[k].includes(v)) S[k] = v;
      } else S[k] = v === true || v === 'true' || v === 1;
    }
    resize();
  }
  window.wallpaperPropertyListener = {
    applyUserProperties: apply,
    applyGeneralProperties(props) {
      if (+props.fps > 0) fps = Math.min(144, +props.fps);
      redraw();
    },
    setPaused(value) {
      paused = value;
      if (paused && pending) { cancelAnimationFrame(pending); pending = 0; }
      if (!paused) redraw();
    }
  };

  function initialize() {
    if (gl) draw = createScene(createRenderer(gl));
    redraw();
  }
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    draw = null;
  });
  canvas.addEventListener('webglcontextrestored', initialize);
  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', redraw);
  apply(Object.fromEntries(Array.from(new URLSearchParams(location.search), ([k,value]) => [k,{value}])));
  initialize();
})();
