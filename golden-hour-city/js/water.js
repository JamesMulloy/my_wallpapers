// The bay: rippled reflection of everything above the horizon, sun/moon glitter paths,
// embankment lamps, a suspension bridge with live traffic, and boats.
W.Water = (() => {
  let mirror = null, ripple = null, glints = [], lamps = [], cars = [], boats = [], bridge = null;

  function init() {
    const { w, h, hz } = W.L, wh = h - hz, u = h / 1080, rnd = W.rng(5);
    mirror = W.makeCanvas(w, wh);
    ripple = W.makeCanvas(w, wh);
    const r = ripple.getContext('2d');
    for (let i = 0; i < 2600; i++) {
      const y = Math.pow(rnd(), 1.6) * wh, d = y / wh;
      r.fillStyle = `rgba(255,255,255,${0.08 + rnd() * 0.25})`;
      r.fillRect(rnd() * w, y, (6 + rnd() * 40) * (0.3 + d * 1.8) * u, Math.max(1, d * 2.5 * u));
    }
    W.persist(ripple);
    glints = Array.from({ length: 260 }, () => ({ x: rnd() * 2 - 1, y: Math.pow(rnd(), 0.8), ph: rnd() * 7, sp: 2 + rnd() * 5 }));
    lamps = [];
    for (let x = w * 0.5; x < w; x += (34 + rnd() * 30) * u) lamps.push({ x, f: rnd() });
    const yw = hz + wh * 0.38;
    bridge = { x0: -w * 0.15, x1: w * 0.47, yw, deck: yw - wh * 0.16, t1: w * 0.07, t2: w * 0.33, top: yw - wh * 0.16 - hz * 0.3, u };
    cars = []; boats = [];
    for (let i = 0; i < 70; i++) cars.push({ x: rnd(), lane: rnd() < 0.5 ? 1 : -1, v: 0.018 + rnd() * 0.02, col: rnd(), on: rnd() });
    for (let i = 0; i < 6; i++) boats.push(newBoat(rnd, true));
  }

  function newBoat(rnd, anywhere) {
    const kind = rnd() < 0.3 ? 'ferry' : rnd() < 0.5 ? 'sail' : 'launch', dir = rnd() < 0.5 ? 1 : -1;
    const depth = 0.08 + rnd() * 0.55;
    return { kind, dir, depth, x: anywhere ? rnd() : dir > 0 ? -0.1 : 1.1, v: (kind === 'ferry' ? 0.006 : 0.009) * (0.6 + rnd() * 0.8), on: rnd() };
  }

  function drawReflection(ctx, cv, env, t) {
    const { w, h, hz } = W.L, wh = h - hz;
    const m = mirror.getContext('2d');
    m.setTransform(1, 0, 0, -1, 0, wh); // flip the band just above the horizon
    m.drawImage(cv, 0, hz - wh, w, wh, 0, 0, w, wh);
    m.setTransform(1, 0, 0, 1, 0, 0);
    const step = { high: 2, medium: 3, low: 5 }[W.S.quality];
    const chop = 1 + env.gloom * 1.5;
    for (let y = 0; y < wh; y += step) {
      const d = y / wh;
      const amp = (1.5 + d * 9) * chop * (h / 1080);
      const off = Math.sin(y * 0.11 / (0.3 + d) + t * 1.4) * amp + Math.sin(y * 0.37 - t * 2.1) * amp * 0.4;
      const sy = Math.min(wh - step, y * 0.92 + Math.sin(y * 0.05 + t) * d * 4);
      ctx.drawImage(mirror, 0, sy, w, step, off, hz + y, w, step + 0.5);
    }
    // Fresnel: mirror-like far away, darker and more see-through up close.
    const g = ctx.createLinearGradient(0, hz, 0, h);
    const deep = W.mix(W.scale(env.sky.top, 0.55), [6, 10, 20], 0.4);
    g.addColorStop(0, W.rgb(W.mix(env.sky.hor, deep, 0.5), 0.18));
    g.addColorStop(0.4, W.rgb(deep, 0.45));
    g.addColorStop(1, W.rgb(W.scale(deep, 0.6), 0.82));
    ctx.fillStyle = g; ctx.fillRect(0, hz, w, wh);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.05 + env.light * 0.1 + env.golden * 0.12;
    const sx = (t * 6) % w;
    ctx.drawImage(ripple, sx, hz); ctx.drawImage(ripple, sx - w, hz);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  function glitterPath(ctx, x, col, strength, t, wide) {
    if (strength < 0.02) return;
    const { w, h, hz } = W.L, wh = h - hz, u = h / 1080;
    ctx.globalCompositeOperation = 'lighter';
    // Soft column of light: horizontally feathered, fading toward the viewer.
    ctx.save(); ctx.translate(x, hz); ctx.scale(wide * w * 0.5, wh);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, W.rgb(col, 0.4 * strength)); g.addColorStop(0.5, W.rgb(col, 0.12 * strength)); g.addColorStop(1, W.rgb(col, 0));
    ctx.fillStyle = g; ctx.fillRect(-1, 0, 2, 1); ctx.restore();
    for (const s of glints) {
      const k = 0.5 + 0.5 * Math.sin(t * s.sp + s.ph);
      if (k < 0.55) continue;
      const y = hz + s.y * wh, spread = (0.004 + s.y * wide * 0.5) * w;
      const gx = x + s.x * spread + Math.sin(t * 0.7 + s.ph) * 3;
      const len = (3 + s.y * 22) * u * k;
      ctx.fillStyle = W.rgb(col, strength * (k - 0.5) * 1.8);
      ctx.fillRect(gx - len / 2, y, len, Math.max(1, s.y * 2.2 * u));
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function drawShore(ctx, env, t) {
    const { w, hz, h } = W.L, u = h / 1080;
    ctx.fillStyle = W.rgb(W.mix([8, 10, 18], W.scale(env.sky.hor, 0.35), env.light * 0.6));
    ctx.fillRect(0, hz - 1, w, 3 * u);
    if (env.night < 0.15) return;
    ctx.globalCompositeOperation = 'lighter';
    for (const l of lamps) {
      const a = env.night * (l.f < 0.03 ? 0.4 + 0.6 * (Math.sin(t * 13 + l.x) > 0) : 1); // the odd flickery bulb
      ctx.fillStyle = `rgba(255,180,90,${a})`; ctx.fillRect(l.x - u, hz - 2 * u, 2.5 * u, 2 * u);
      const g = ctx.createLinearGradient(0, hz, 0, hz + 60 * u);
      g.addColorStop(0, `rgba(255,170,80,${0.35 * a})`); g.addColorStop(1, 'rgba(255,170,80,0)');
      ctx.fillStyle = g; ctx.fillRect(l.x - 1.5 * u + Math.sin(t * 2 + l.x) * u, hz, 3 * u, 60 * u);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function bridgeShape(ctx, b, env, t, refl) {
    const { u } = b, col = W.mix([10, 12, 20], W.mix([95, 85, 90], env.sky.low, 0.3), env.light);
    ctx.fillStyle = W.rgb(col); ctx.strokeStyle = W.rgb(col);
    const dh = 7 * u;
    ctx.fillRect(b.x0, b.deck, b.x1 - b.x0, dh);
    ctx.beginPath(); ctx.moveTo(b.x1, b.deck); ctx.lineTo(b.x1 + 60 * u, b.yw - 6 * u); ctx.lineTo(b.x1 + 60 * u, b.yw - 2 * u); ctx.lineTo(b.x1, b.deck + dh); ctx.fill();
    for (const tx of [b.t1, b.t2]) {
      ctx.fillRect(tx - 7 * u, b.top, 4 * u, b.yw - b.top); ctx.fillRect(tx + 3 * u, b.top, 4 * u, b.yw - b.top);
      for (let k = 0; k < 3; k++) ctx.fillRect(tx - 7 * u, b.top + (b.deck - b.top) * (0.04 + k * 0.38), 14 * u, 3 * u);
      ctx.fillRect(tx - 9 * u, b.deck + dh, 18 * u, b.yw - b.deck - dh);
    }
    ctx.lineWidth = 1.6 * u;
    const cable = (x0, y0, x1, y1, sag) => x => { const s = (x - x0) / (x1 - x0); return y0 + (y1 - y0) * s + sag * 4 * s * (1 - s); };
    const spans = [
      [b.x0 - 20 * u, b.deck - 4 * u, b.t1, b.top, (b.deck - b.top) * 0.18],
      [b.t1, b.top, b.t2, b.top, (b.deck - b.top) * 0.85],
      [b.t2, b.top, b.x1, b.deck - 4 * u, (b.deck - b.top) * 0.18]
    ];
    const pts = [];
    ctx.beginPath();
    for (const [x0, y0, x1, y1, sag] of spans) {
      const f = cable(x0, y0, x1, y1, sag);
      ctx.moveTo(x0, y0);
      for (let x = x0; x <= x1; x += 6 * u) ctx.lineTo(x, f(x));
      for (let x = x0 + 14 * u; x < x1 - 4 * u; x += 14 * u) { const y = f(x); if (b.deck - y > 3 * u) { ctx.moveTo(x, y); ctx.lineTo(x, b.deck); } pts.push([x, y]); }
    }
    ctx.lineWidth = 1 * u; ctx.stroke();
    if (env.night < 0.1) return;
    // Necklace lights, tower beacons, deck lamps.
    const a = env.night * (refl ? 0.5 : 1);
    ctx.globalCompositeOperation = 'lighter';
    const xmas = W.S.seasonal && env.season.xmas;
    pts.forEach(([x, y], i) => {
      ctx.fillStyle = xmas ? ['rgba(255,70,70,', 'rgba(80,255,120,', 'rgba(255,220,120,'][i % 3] + a + ')' : `rgba(255,245,215,${a * (0.75 + 0.25 * Math.sin(t * 1.5 + i * 0.4))})`;
      ctx.beginPath(); ctx.arc(x, y, 2.4 * u, 0, 7); ctx.fill();
    });
    for (let x = b.x0; x < b.x1; x += 40 * u) { ctx.fillStyle = `rgba(255,190,110,${a * 0.9})`; ctx.fillRect(x, b.deck - 5 * u, 2 * u, 2 * u); }
    if ((t * 0.75) % 1 < 0.5) for (const tx of [b.t1, b.t2]) { ctx.fillStyle = `rgba(255,40,30,${a})`; ctx.beginPath(); ctx.arc(tx, b.top - 2 * u, 2.6 * u, 0, 7); ctx.fill(); }
    ctx.globalCompositeOperation = 'source-over';
  }

  function drawCars(ctx, b, env, dt, refl) {
    const n = Math.round(cars.length * W.S.traffic / 100), u = b.u, len = b.x1 - b.x0;
    const rush = (env.h > 7 && env.h < 9.5) || (env.h > 16.5 && env.h < 19) ? 1 : env.h > 1 && env.h < 5 ? 0.25 : 0.7;
    for (let i = 0; i < n; i++) {
      const c = cars[i];
      if (!refl) c.x = (c.x + c.lane * c.v * dt * (1.3 - rush * 0.5) + 1) % 1;
      if (c.on > rush) continue;
      const x = b.x0 + c.x * len, y = b.deck - (c.lane > 0 ? 3 : 1.5) * u;
      if (env.night > 0.25) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(255,250,225,${env.night})`; ctx.fillRect(x + c.lane * 3 * u, y, 2 * u, 1.4 * u);
        ctx.fillStyle = `rgba(255,30,30,${env.night * 0.9})`; ctx.fillRect(x - c.lane * 3 * u, y, 1.6 * u, 1.4 * u);
        ctx.fillStyle = `rgba(255,240,200,${env.night * 0.18})`; ctx.fillRect(x + c.lane * 5 * u - (c.lane < 0 ? 14 * u : 0), y - u * 0.5, 14 * u, 2.4 * u);
        ctx.globalCompositeOperation = 'source-over';
      } else {
        ctx.fillStyle = `hsl(${c.col * 360},${30 + c.col * 40}%,${35 + env.light * 25}%)`; ctx.fillRect(x - 3 * u, y - 0.5 * u, 6 * u, 2.5 * u);
      }
    }
  }

  function drawBoat(ctx, bt, env, t) {
    const { w, h, hz } = W.L, wh = h - hz, u = h / 1080;
    const y = hz + wh * bt.depth, s = (0.35 + bt.depth * 1.6) * u, x = bt.x * w, d = bt.dir;
    const col = W.rgb(W.mix([12, 14, 22], W.mix([200, 200, 205], env.sky.low, 0.25), env.light));
    const bob = Math.sin(t * 1.3 + bt.on * 9) * s * 0.8;
    // Wake
    ctx.strokeStyle = `rgba(255,255,255,${0.12 + env.light * 0.15})`; ctx.lineWidth = s * 0.8;
    ctx.beginPath(); ctx.moveTo(x - d * 10 * s, y + 2 * s); ctx.lineTo(x - d * 70 * s, y + 6 * s); ctx.moveTo(x - d * 10 * s, y + 2 * s); ctx.lineTo(x - d * 60 * s, y - 1 * s); ctx.stroke();
    ctx.save(); ctx.translate(x, y + bob); ctx.scale(d * s, s);
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(-22, -4); ctx.lineTo(24, -4); ctx.lineTo(18, 2); ctx.lineTo(-20, 2); ctx.fill();
    const lit = env.night > 0.25;
    if (bt.kind === 'ferry') {
      ctx.fillRect(-18, -11, 32, 7); ctx.fillRect(-10, -16, 16, 5);
      if (lit) { ctx.fillStyle = `rgba(255,220,150,${env.night})`; for (let i = -16; i < 12; i += 4) ctx.fillRect(i, -9, 2.2, 2.5); }
    } else if (bt.kind === 'sail') {
      ctx.fillRect(-1, -34, 1.2, 30);
      ctx.fillStyle = W.rgb(W.mix([30, 30, 40], [245, 240, 230], env.light), 0.95);
      ctx.beginPath(); ctx.moveTo(1, -33); ctx.lineTo(16, -6); ctx.lineTo(1, -6); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-1.5, -30); ctx.lineTo(-14, -6); ctx.lineTo(-1.5, -6); ctx.fill();
    } else { ctx.fillRect(-6, -9, 14, 5); if (lit) { ctx.fillStyle = `rgba(255,210,140,${env.night})`; ctx.fillRect(-4, -8, 9, 2); } }
    if (lit) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(255,255,255,${env.night})`; ctx.fillRect(-1, bt.kind === 'sail' ? -36 : -18, 2.5, 2.5);
      ctx.fillStyle = `rgba(${d > 0 ? '60,255,110' : '255,50,50'},${env.night})`; ctx.fillRect(18, -5, 2.5, 2.5);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
    if (lit) { // light streak reflection
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createLinearGradient(0, y, 0, y + 40 * s);
      g.addColorStop(0, `rgba(255,210,150,${0.25 * env.night})`); g.addColorStop(1, 'rgba(255,210,150,0)');
      ctx.fillStyle = g; ctx.fillRect(x - 10 * s, y + 3 * s, 20 * s, 40 * s);
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  function draw(ctx, cv, env, t, dt) {
    const { w, h } = W.L;
    drawReflection(ctx, cv, env, t);
    const sunStr = env.sunVisible ? (0.25 + env.golden * 0.9) * (1 - env.gloom) * W.smooth(-0.02, 0.05, env.sun.e) : 0;
    glitterPath(ctx, env.sunX, W.mix(env.sunColor, [255, 255, 255], 0.2), sunStr, t, 0.05 + env.golden * 0.08);
    if (env.moonVisible) glitterPath(ctx, env.moonX, [210, 220, 255], env.moonLight * 0.6, t, 0.04);
    drawShore(ctx, env, t);
    const n = Math.ceil(boats.length * W.S.traffic / 100);
    const sorted = boats.slice(0, n).sort((a, b) => a.depth - b.depth);
    for (const bt of sorted) {
      bt.x += bt.dir * bt.v * dt;
      if (bt.x > 1.15 || bt.x < -0.15) Object.assign(bt, newBoat(Math.random, false));
      if (bt.depth < 0.38) drawBoat(ctx, bt, env, t);
    }
    // Bridge reflection, then bridge, then nearer boats; all in front of the skyline, so they shift most.
    const b = bridge, shift = -W.parX(w * 0.06);
    ctx.save(); ctx.translate(shift, 0);
    ctx.save(); ctx.globalAlpha = 0.28; ctx.translate(0, b.yw * 2); ctx.scale(1, -1);
    bridgeShape(ctx, b, env, t, true); drawCars(ctx, b, env, dt, true); ctx.restore();
    ctx.globalAlpha = 1;
    bridgeShape(ctx, b, env, t, false); drawCars(ctx, b, env, dt, false);
    for (const bt of sorted) if (bt.depth >= 0.38) drawBoat(ctx, bt, env, t);
    ctx.restore();
  }

  return { init, draw };
})();
