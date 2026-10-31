// The lake: rippled reflection of everything above the horizon, sun/moon glitter paths, a drifting canoe,
// ducks, jumping fish, summer lily pads and winter ice along the shore.
W.Water = (() => {
  let mirror = null, ripple = null, glints = [], pads = [], rings = [], canoe = null, ducks = [];
  let nextFish = 5, nextCanoe = 20, nextDucks = 12;

  function init() {
    const { w, h, hz } = W.L, wh = h - hz, u = h / 1080, rnd = W.rng(5);
    mirror = W.makeCanvas(w / 2, wh / 2); // half resolution: ripples blur real reflections anyway
    ripple = W.makeCanvas(w, wh);
    const r = ripple.getContext('2d');
    for (let i = 0; i < 2600; i++) {
      const y = Math.pow(rnd(), 1.6) * wh, d = y / wh;
      r.fillStyle = `rgba(255,255,255,${0.08 + rnd() * 0.25})`;
      r.fillRect(rnd() * w, y, (6 + rnd() * 40) * (0.3 + d * 1.8) * u, Math.max(1, d * 2.5 * u));
    }
    W.persist(ripple);
    glints = Array.from({ length: 260 }, () => ({ x: rnd() * 2 - 1, y: Math.pow(rnd(), 0.8), ph: rnd() * 7, sp: 2 + rnd() * 5 }));
    pads = Array.from({ length: 34 }, () => {
      const left = rnd() < 0.5, d = 0.55 + rnd() * 0.4;
      return { x: left ? rnd() * 0.32 : 0.62 + rnd() * 0.36, d, r: (6 + rnd() * 10) * (0.4 + d) * u, a: rnd() * 6, flower: rnd() < 0.15 };
    });
    rings = []; ducks = []; canoe = null;
  }

  function drawReflection(ctx, cv, env, t) {
    const { w, h, hz } = W.L, wh = h - hz;
    const m = mirror.getContext('2d');
    m.setTransform(1, 0, 0, -1, 0, mirror.height); // flip the band just above the horizon
    m.drawImage(cv, 0, hz - wh, w, wh, 0, 0, mirror.width, mirror.height);
    m.setTransform(1, 0, 0, 1, 0, 0);
    const step = { high: 2, medium: 3, low: 5 }[W.S.quality];
    const chop = (1 + env.gloom * 1.5) * (1 - env.ice * 0.8);
    for (let y = 0; y < wh; y += step) {
      const d = y / wh;
      const amp = (1.2 + d * 8) * chop * (h / 1080);
      const off = Math.sin(y * 0.11 / (0.3 + d) + t * 1.2) * amp + Math.sin(y * 0.37 - t * 1.9) * amp * 0.4;
      const sy = Math.min(wh - step, y * 0.92 + Math.sin(y * 0.05 + t) * d * 4);
      ctx.drawImage(mirror, 0, sy / 2, mirror.width, step / 2, off, hz + y, w, step + 0.5);
    }
    const g = ctx.createLinearGradient(0, hz, 0, h);
    const deep = W.mix(W.mix(W.scale(env.sky.top, 0.5), [8, 22, 26], 0.45), [6, 10, 18], env.night * 0.5);
    g.addColorStop(0, W.rgb(W.mix(env.sky.hor, deep, 0.5), 0.15));
    g.addColorStop(0.45, W.rgb(deep, 0.4));
    g.addColorStop(1, W.rgb(W.scale(deep, 0.6), 0.8));
    ctx.fillStyle = g; ctx.fillRect(0, hz, w, wh);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = (0.05 + env.light * 0.1 + env.golden * 0.12) * (1 - env.ice);
    const sx = (t * 4) % w;
    ctx.drawImage(ripple, sx, hz); ctx.drawImage(ripple, sx - w, hz);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  function glitterPath(ctx, x, col, strength, t, wide) {
    if (strength < 0.02) return;
    const { w, h, hz } = W.L, wh = h - hz, u = h / 1080;
    ctx.globalCompositeOperation = 'lighter';
    ctx.save(); ctx.translate(x, hz); ctx.scale(wide * w * 0.5, wh);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, W.rgb(col, 0.4 * strength)); g.addColorStop(0.5, W.rgb(col, 0.12 * strength)); g.addColorStop(1, W.rgb(col, 0));
    ctx.fillStyle = g; ctx.fillRect(-1, 0, 2, 1); ctx.restore();
    for (const s of glints) {
      const k = 0.5 + 0.5 * Math.sin(t * s.sp + s.ph);
      if (k < 0.55) continue;
      const y = hz + s.y * wh, spread = (0.004 + s.y * wide * 0.5) * w;
      const len = (3 + s.y * 22) * u * k;
      ctx.fillStyle = W.rgb(col, strength * (k - 0.5) * 1.8);
      ctx.fillRect(x + s.x * spread + Math.sin(t * 0.7 + s.ph) * 3 - len / 2, y, len, Math.max(1, s.y * 2.2 * u));
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // Winter: the lake freezes from the shores inward.
  function drawIce(ctx, env) {
    if (env.ice < 0.02) return;
    const { w, h, hz } = W.L;
    const top = W.mix([215, 228, 240], env.sky.hor, 0.35), lit = W.scale(top, 0.25 + env.light * 0.75);
    const g = ctx.createLinearGradient(0, hz, 0, h);
    g.addColorStop(0, W.rgb(lit, 0.25 * env.ice)); g.addColorStop(1, W.rgb(lit, 0.7 * env.ice));
    ctx.fillStyle = g; ctx.fillRect(0, hz, w, h - hz);
    ctx.strokeStyle = W.rgb([255, 255, 255], 0.18 * env.ice * (0.3 + env.light)); ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 18; i++) { const x = (i * 0.137 % 1) * w, y = hz + (0.3 + (i * 0.311 % 0.7)) * (h - hz); ctx.moveTo(x, y); ctx.lineTo(x + ((i % 3) - 1) * 60, y + 8 + (i % 4) * 5); ctx.lineTo(x + ((i % 5) - 2) * 50, y + 20); }
    ctx.stroke();
  }

  function drawPads(ctx, env) {
    const f = env.foliage, amt = f.leaves * (1 - f.autumn * 0.7) * (1 - env.ice);
    if (amt < 0.05) return;
    const { w, h, hz } = W.L, u = h / 1080;
    const col = W.scale(W.mix([60, 120, 50], [120, 110, 50], f.autumn), 0.2 + env.light * 0.8);
    for (let i = 0; i < pads.length; i++) {
      const p = pads[i];
      if (i / pads.length > amt) continue;
      const x = p.x * w, y = hz + p.d * (h - hz), r = p.r;
      ctx.fillStyle = W.rgb(col, 0.9);
      ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.32, 0, p.a, p.a + Math.PI * 1.85); ctx.lineTo(x, y); ctx.fill();
      if (p.flower && f.fresh < 0.6) { ctx.fillStyle = W.rgb(W.scale([250, 220, 235], 0.3 + env.light * 0.7)); ctx.beginPath(); ctx.ellipse(x + r * 0.2, y - 2 * u, 4 * u, 3 * u, 0, 0, 7); ctx.fill(); }
    }
  }

  function drawFish(ctx, env, dt) {
    const { w, h, hz } = W.L, u = h / 1080;
    if (env.ice < 0.3 && W.S.wildlife > 0 && (nextFish -= dt) <= 0) {
      nextFish = (4 + Math.random() * 14) * 60 / Math.max(10, W.S.wildlife);
      rings.push({ x: Math.random() * w, y: hz + (0.08 + Math.random() * 0.6) * (h - hz), life: 0, jump: true });
    }
    const col = W.mix([200, 210, 220], [255, 255, 255], env.light);
    rings = rings.filter(r => (r.life += dt) < 3);
    for (const r of rings) {
      const d = (r.y - hz) / (h - hz), s = (0.4 + d * 1.6) * u;
      if (r.jump && r.life < 0.5) { // the fish itself, arcing out of the water
        const k = r.life / 0.5, fy = r.y - Math.sin(k * Math.PI) * 18 * s;
        ctx.fillStyle = W.rgb(W.scale([150, 160, 170], 0.3 + env.light * 0.7));
        ctx.save(); ctx.translate(r.x + k * 14 * s, fy); ctx.rotate(-0.9 + k * 1.8);
        ctx.beginPath(); ctx.ellipse(0, 0, 6 * s, 2 * s, 0, 0, 7); ctx.fill(); ctx.restore();
      }
      for (let k = 0; k < 3; k++) {
        const age = r.life - 0.35 - k * 0.3; if (age <= 0) continue;
        ctx.strokeStyle = W.rgb(col, 0.3 * Math.max(0, 1 - age / 2.2)); ctx.lineWidth = u;
        ctx.beginPath(); ctx.ellipse(r.x + 14 * s, r.y, (4 + age * 22) * s, (1.2 + age * 6) * s, 0, 0, 7); ctx.stroke();
      }
    }
  }

  function drawCanoe(ctx, env, t, dt) {
    const { w, h, hz } = W.L, u = h / 1080;
    if (!canoe && env.ice < 0.2 && env.gloom < 0.4 && W.S.wildlife > 0 && (nextCanoe -= dt) <= 0) {
      const dir = Math.random() < 0.5 ? 1 : -1;
      canoe = { x: dir > 0 ? -0.08 : 1.08, dir, d: 0.15 + Math.random() * 0.3, v: 0.004 + Math.random() * 0.003 };
    }
    if (!canoe) return;
    canoe.x += canoe.dir * canoe.v * dt;
    if (canoe.x < -0.12 || canoe.x > 1.12) { canoe = null; nextCanoe = (60 + Math.random() * 120) * 60 / Math.max(10, W.S.wildlife); return; }
    const c = canoe, y = hz + c.d * (h - hz), s = (0.5 + c.d * 1.6) * u, x = c.x * w;
    const col = W.rgb(W.mix([20, 16, 18], [150, 60, 40], env.light * (1 - env.golden * 0.5)));
    ctx.strokeStyle = `rgba(255,255,255,${0.1 + env.light * 0.12})`; ctx.lineWidth = s;
    ctx.beginPath(); ctx.moveTo(x - c.dir * 22 * s, y + 2 * s); ctx.lineTo(x - c.dir * 80 * s, y + 6 * s); ctx.moveTo(x - c.dir * 22 * s, y + 2 * s); ctx.lineTo(x - c.dir * 70 * s, y - s); ctx.stroke();
    ctx.save(); ctx.translate(x, y + Math.sin(t * 1.4) * s); ctx.scale(c.dir * s, s);
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(-26, -3); ctx.quadraticCurveTo(0, 5, 26, -3); ctx.lineTo(24, -5); ctx.quadraticCurveTo(0, 0, -24, -5); ctx.fill();
    ctx.fillStyle = W.rgb(W.mix([15, 15, 18], [60, 70, 90], env.light));
    for (const px of [-10, 9]) { ctx.beginPath(); ctx.ellipse(px, -9, 2.6, 4.5, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(px, -15, 2.2, 0, 7); ctx.fill(); }
    const stroke = Math.sin(t * 1.8);
    ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(9, -10); ctx.lineTo(9 - stroke * 10, 4); ctx.stroke();
    if (env.night > 0.3) { // lantern on the bow
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(20, -8, 0, 20, -8, 16);
      g.addColorStop(0, `rgba(255,190,100,${env.night})`); g.addColorStop(1, 'rgba(255,190,100,0)');
      ctx.fillStyle = g; ctx.fillRect(4, -24, 32, 32);
    }
    ctx.restore(); ctx.globalCompositeOperation = 'source-over';
    if (env.night > 0.3) {
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createLinearGradient(0, y, 0, y + 50 * s);
      g.addColorStop(0, `rgba(255,190,100,${0.3 * env.night})`); g.addColorStop(1, 'rgba(255,190,100,0)');
      ctx.fillStyle = g; ctx.fillRect(x + c.dir * 20 * s - 4 * s, y + 3 * s, 8 * s, 50 * s);
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  function drawDucks(ctx, env, t, dt) {
    const { w, h, hz } = W.L, u = h / 1080, f = env.foliage;
    if (!ducks.length && f.leaves > 0.4 && env.ice < 0.1 && env.light > 0.2 && W.S.wildlife > 0 && (nextDucks -= dt) <= 0) {
      const dir = Math.random() < 0.5 ? 1 : -1, d = 0.25 + Math.random() * 0.4, n = 2 + (Math.random() * 5 | 0);
      for (let i = 0; i < n; i++) ducks.push({ x: (dir > 0 ? -0.03 : 1.03) - dir * i * 0.012, d: d + (Math.random() - 0.5) * 0.04, dir, ph: Math.random() * 7 });
    }
    if (!ducks.length) return;
    ducks.forEach(k => { k.x += k.dir * 0.0035 * dt; });
    if (ducks.every(k => k.x < -0.05 || k.x > 1.05)) { ducks = []; nextDucks = (40 + Math.random() * 80) * 60 / Math.max(10, W.S.wildlife); return; }
    for (const k of ducks) {
      const y = hz + k.d * (h - hz), s = (0.4 + k.d * 1.4) * u, x = k.x * w + Math.sin(t + k.ph) * 2 * s;
      ctx.strokeStyle = `rgba(255,255,255,${0.12 + env.light * 0.1})`; ctx.lineWidth = s * 0.8;
      ctx.beginPath(); ctx.moveTo(x - k.dir * 4 * s, y + s); ctx.lineTo(x - k.dir * 26 * s, y + 4 * s); ctx.moveTo(x - k.dir * 4 * s, y + s); ctx.lineTo(x - k.dir * 24 * s, y - 2 * s); ctx.stroke();
      ctx.fillStyle = W.rgb(W.scale([90, 70, 50], 0.25 + env.light * 0.75));
      ctx.beginPath(); ctx.ellipse(x, y - 2 * s, 7 * s, 3 * s, 0, 0, 7); ctx.fill();
      ctx.fillStyle = W.rgb(W.scale([40, 90, 60], 0.25 + env.light * 0.75));
      ctx.beginPath(); ctx.arc(x + k.dir * 6 * s, y - 6 * s, 2.4 * s, 0, 7); ctx.fill();
    }
  }

  function draw(ctx, cv, env, t, dt) {
    env.ice = W.smooth(0.55, 1, env.foliage.snow) * 0.85;
    drawReflection(ctx, cv, env, t);
    const glare = 1 - env.ice * 0.6;
    const sunStr = env.sunVisible ? (0.25 + env.golden * 0.9) * (1 - env.gloom) * W.smooth(-0.02, 0.05, env.sun.e) * glare : 0;
    glitterPath(ctx, env.sunX, W.mix(env.sunColor, [255, 255, 255], 0.2), sunStr, t, 0.05 + env.golden * 0.08);
    if (env.moonVisible) glitterPath(ctx, env.moonX, [210, 220, 255], env.moonLight * 0.6 * glare, t, 0.04);
    drawIce(ctx, env);
    drawPads(ctx, env);
    drawFish(ctx, env, dt);
    drawDucks(ctx, env, t, dt);
    drawCanoe(ctx, env, t, dt);
  }

  return { init, draw };
})();
