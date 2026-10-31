// Sky: gradient, sun + halo + god rays, rotating star field + Milky Way, real-phase moon, shooting stars.
W.Sky = (() => {
  let stars = [], milky = null, pole = { x: 0, y: 0 }, R = 0, meteors = [], nextMeteor = 6;
  let moonCache = { key: '', c: null };

  function init() {
    const { w, hz } = W.L, rnd = W.rng(7);
    pole = { x: w * 0.13, y: hz * 0.12 };
    R = Math.hypot(w, hz) * 1.05;
    const n = { high: 1300, medium: 850, low: 450 }[W.S.quality];
    stars = [];
    for (let i = 0; i < n; i++) {
      const big = rnd() < 0.04;
      stars.push({
        r: R * Math.sqrt(rnd()), a: rnd() * Math.PI * 2,
        s: big ? 1.3 + rnd() * 1.2 : 0.4 + rnd() * 0.8,
        b: big ? 0.9 : 0.25 + rnd() * 0.6,
        tw: rnd() * Math.PI * 2, ts: 0.6 + rnd() * 2.5,
        c: rnd() < 0.15 ? 'rgb(255,210,180)' : rnd() < 0.3 ? 'rgb(190,210,255)' : '#fff'
      });
    }
    // Milky Way band, pre-rendered horizontally; rotated around the pole each frame.
    const bw = R * 2, bh = R * 0.28;
    milky = W.makeCanvas(bw, bh);
    const m = milky.getContext('2d');
    for (let i = 0; i < 70; i++) {
      const x = rnd() * bw, y = bh / 2 + (rnd() - 0.5) * bh * 0.5, r = bh * (0.1 + rnd() * 0.3);
      const g = m.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${rnd() < 0.3 ? '255,220,200' : '190,200,255'},0.07)`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      m.fillStyle = g; m.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 3000; i++) {
      const y = bh / 2 + (rnd() + rnd() + rnd() - 1.5) * bh * 0.4;
      m.fillStyle = `rgba(255,255,255,${0.15 + rnd() * 0.5})`;
      m.fillRect(rnd() * bw, y, rnd() < 0.9 ? 1 : 1.6, 1);
    }
    for (let i = 0; i < 25; i++) { // dark dust lanes
      const x = rnd() * bw, y = bh / 2 + (rnd() - 0.5) * bh * 0.15, r = bh * (0.06 + rnd() * 0.12);
      m.globalCompositeOperation = 'destination-out';
      const g = m.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(0,0,0,0.5)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      m.fillStyle = g; m.fillRect(x - r, y - r, r * 2, r * 2);
    }
    m.globalCompositeOperation = 'source-over';
    W.persist(milky);
  }

  function bodyPos(arc, env) {
    const { w, hz } = W.L;
    return { x: w * W.lerp(0.14, 0.86, arc.t), y: hz - arc.e * hz * 0.82 };
  }

  function drawGradient(ctx, env) {
    const { w, hz } = W.L, s = env.sky;
    const g = ctx.createLinearGradient(0, 0, 0, hz);
    g.addColorStop(0, W.rgb(s.top)); g.addColorStop(0.45, W.rgb(s.mid));
    g.addColorStop(0.82, W.rgb(s.low)); g.addColorStop(1, W.rgb(s.hor));
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, hz + 2);
  }

  function drawStars(ctx, env, t) {
    const { w, hz } = W.L;
    const vis = Math.pow(env.night, 1.6) * (1 - env.cloudiness * 0.75);
    if (vis < 0.01) return;
    const rot = -(env.h / 24 + W.dayOfYear(env.date) / 365.25) * Math.PI * 2;
    ctx.save();
    ctx.globalAlpha = vis * 0.55;
    ctx.translate(pole.x, pole.y); ctx.rotate(rot + 2.2);
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(milky, -R, R * 0.3);
    ctx.restore();
    ctx.globalCompositeOperation = 'lighter';
    for (const s of stars) {
      const a = s.a + rot, x = pole.x + Math.cos(a) * s.r, y = pole.y + Math.sin(a) * s.r;
      if (x < 0 || x > w || y < 0 || y > hz) continue;
      const tw = 0.65 + 0.35 * Math.sin(t * s.ts + s.tw);
      const fade = 1 - W.smooth(0.55, 1, y / hz) * 0.85;
      // Fixed color strings + globalAlpha: no per-star string allocation, so no garbage-collection hitches.
      ctx.fillStyle = s.c; ctx.globalAlpha = s.b * tw * vis * fade;
      ctx.fillRect(x - s.s / 2, y - s.s / 2, s.s, s.s);
      if (s.s > 1.4) { ctx.globalAlpha = 0.12 * tw * vis * fade; ctx.fillRect(x - s.s * 1.5, y - 0.4, s.s * 3, 0.8); ctx.fillRect(x - 0.4, y - s.s * 1.5, 0.8, s.s * 3); }
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = `rgba(255,250,235,${vis})`; // the pole star barely moves
    ctx.beginPath(); ctx.arc(pole.x, pole.y, 1.6, 0, 7); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }

  function drawMeteors(ctx, env, t, dt) {
    const { w, hz } = W.L;
    if (W.S.shootingstars && env.night > 0.7 && env.cloudiness < 0.6) {
      nextMeteor -= dt;
      if (nextMeteor <= 0) {
        nextMeteor = 4 + Math.random() * 18;
        const a = Math.PI * (0.15 + Math.random() * 0.25) * (Math.random() < 0.5 ? 1 : -1) + (Math.random() < 0.5 ? 0 : Math.PI);
        meteors.push({ x: Math.random() * w, y: Math.random() * hz * 0.5, vx: Math.cos(a) * 900, vy: Math.abs(Math.sin(a)) * 500, life: 0, max: 0.5 + Math.random() * 0.7 });
      }
    }
    ctx.lineCap = 'round';
    meteors = meteors.filter(m => (m.life += dt) < m.max);
    for (const m of meteors) {
      const k = m.life / m.max, a = Math.sin(k * Math.PI);
      const x = m.x + m.vx * m.life, y = m.y + m.vy * m.life;
      const g = ctx.createLinearGradient(x, y, x - m.vx * 0.15, y - m.vy * 0.15);
      g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(180,200,255,0)');
      ctx.strokeStyle = g; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - m.vx * 0.15, y - m.vy * 0.15); ctx.stroke();
    }
  }

  function drawSun(ctx, env, t) {
    const { w, hz, h } = W.L, e = env.sun.e;
    const p = bodyPos(env.sun, env);
    // While below the horizon keep the afterglow pinned near where the sun went down.
    const gx = env.sun.up ? p.x : w * (env.sun.t < 0.5 ? 0.86 : 0.14);
    const gy = env.sun.up ? Math.min(p.y, hz) : hz;
    env.sunX = gx; env.sunY = gy; env.sunVisible = env.sun.up;
    const clear = 1 - env.gloom;
    const glowAmt = W.smooth(-0.22, 0.0, e) * clear;
    const sc = env.sunColor;
    if (glowAmt > 0) {
      // Wide horizon band of warm light.
      const band = ctx.createRadialGradient(gx, hz, 0, gx, hz, w * 0.75);
      band.addColorStop(0, W.rgb(sc, 0.55 * glowAmt * (0.4 + env.golden)));
      band.addColorStop(0.35, W.rgb(W.mix(sc, env.sky.low, 0.5), 0.25 * glowAmt * (0.3 + env.golden)));
      band.addColorStop(1, W.rgb(env.sky.low, 0));
      ctx.save(); ctx.translate(gx, hz); ctx.scale(1, 0.45); ctx.translate(-gx, -hz);
      ctx.fillStyle = band; ctx.fillRect(0, 0, w, hz * 2.3); ctx.restore();
      // Halo
      const r = hz * (0.35 + env.golden * 0.55);
      const halo = ctx.createRadialGradient(gx, gy, 0, gx, gy, r);
      halo.addColorStop(0, W.rgb([255, 245, 220], 0.75 * glowAmt));
      halo.addColorStop(0.12, W.rgb(sc, 0.45 * glowAmt));
      halo.addColorStop(1, W.rgb(sc, 0));
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = halo; ctx.fillRect(gx - r, gy - r, r * 2, r * 2);
      // God rays fanning up from a low sun.
      const rays = env.golden * clear * W.smooth(-0.12, 0.02, e);
      if (rays > 0.02) {
        ctx.save(); ctx.translate(gx, gy);
        const L = hz * 1.4;
        for (let i = 0; i < 16; i++) {
          const a = -Math.PI / 2 + (i - 7.5) * 0.17 + Math.sin(t * 0.05 + i * 1.7) * 0.04;
          const wid = 0.025 + 0.02 * Math.sin(i * 3.1 + t * 0.07);
          const g = ctx.createLinearGradient(0, 0, Math.cos(a) * L, Math.sin(a) * L);
          g.addColorStop(0, W.rgb(sc, 0.0)); g.addColorStop(0.15, W.rgb(sc, 0.09 * rays)); g.addColorStop(1, W.rgb(sc, 0));
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a - wid) * L, Math.sin(a - wid) * L);
          ctx.lineTo(Math.cos(a + wid) * L, Math.sin(a + wid) * L); ctx.fill();
        }
        ctx.restore();
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    if (!env.sun.up || clear < 0.35) return;
    const base = Math.min(w, h) * 0.032;
    const low = W.smooth(0.12, 0, e);
    const r = base * (1 + low * 0.3);
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, 1 - low * 0.14);
    const d = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    d.addColorStop(0, W.rgb(W.mix([255, 255, 245], sc, low * 0.5), 1));
    d.addColorStop(0.7, W.rgb(W.mix([255, 250, 230], sc, 0.3 + low * 0.6), 1));
    d.addColorStop(1, W.rgb(sc, 0.9));
    ctx.globalAlpha = W.smooth(0.35, 0.7, clear);
    ctx.fillStyle = d; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
    ctx.restore();
  }

  function moonSprite(r, phase) {
    const key = Math.round(r) + ':' + phase.toFixed(3) + ':' + (W.S.latitude < 0);
    if (moonCache.key === key) return moonCache.c;
    const s = Math.ceil(r * 2 + 4), c = W.makeCanvas(s, s), m = c.getContext('2d');
    const tex = W.makeCanvas(s, s), x = tex.getContext('2d'), rnd = W.rng(99), cx = s / 2;
    const base = x.createRadialGradient(cx - r * 0.3, cx - r * 0.3, 0, cx, cx, r);
    base.addColorStop(0, '#fffdf2'); base.addColorStop(1, '#d9d6cc');
    x.fillStyle = base; x.beginPath(); x.arc(cx, cx, r, 0, 7); x.fill();
    for (let i = 0; i < 14; i++) { // maria + craters
      const a = rnd() * 7, d = rnd() * r * 0.75, rr = r * (0.08 + rnd() * 0.25);
      x.fillStyle = `rgba(120,118,125,${0.12 + rnd() * 0.18})`;
      x.beginPath(); x.arc(cx + Math.cos(a) * d, cx + Math.sin(a) * d, rr, 0, 7); x.fill();
    }
    // Lit region: right half + terminator ellipse; mirrored when waning (or southern hemisphere).
    const ill = Math.cos(phase * Math.PI * 2);
    x.globalCompositeOperation = 'destination-in';
    x.save(); x.translate(cx, cx);
    if ((phase > 0.5) !== (W.S.latitude < 0)) x.scale(-1, 1);
    x.beginPath(); x.arc(0, 0, r + 0.5, -Math.PI / 2, Math.PI / 2, false);
    x.ellipse(0, 0, Math.abs(ill) * r, r + 0.5, 0, Math.PI / 2, -Math.PI / 2, ill > 0);
    x.fill(); x.restore();
    m.fillStyle = 'rgba(150,165,200,0.13)'; // earthshine
    m.beginPath(); m.arc(cx, cx, r, 0, 7); m.fill();
    m.drawImage(tex, 0, 0);
    moonCache = { key, c };
    return c;
  }

  function drawMoon(ctx, env) {
    const { w, h } = W.L, mo = env.moon;
    env.moonVisible = false;
    if (!mo.up || mo.e < 0.01) return;
    const p = bodyPos(mo, env), r = Math.min(w, h) * 0.024;
    const illum = (1 - Math.cos(env.phase * Math.PI * 2)) / 2;
    const clear = 1 - env.cloudiness * 0.7;
    const a = W.lerp(0.35, 1, env.night) * clear;
    env.moonX = p.x; env.moonY = p.y; env.moonVisible = env.night > 0.4 && illum > 0.15; env.moonLight = illum * env.night * clear;
    if (env.night > 0.2) {
      const hr = r * (5 + illum * 5);
      const g = ctx.createRadialGradient(p.x, p.y, r * 0.8, p.x, p.y, hr);
      g.addColorStop(0, `rgba(200,215,255,${0.13 * illum * env.night * clear})`); g.addColorStop(1, 'rgba(200,215,255,0)');
      ctx.fillStyle = g; ctx.fillRect(p.x - hr, p.y - hr, hr * 2, hr * 2);
    }
    const spr = moonSprite(r, env.phase);
    ctx.save(); ctx.globalAlpha = a;
    ctx.translate(p.x, p.y); ctx.rotate(-0.35 + mo.t * 0.7);
    ctx.drawImage(spr, -spr.width / 2, -spr.height / 2);
    ctx.restore();
  }

  function draw(ctx, env, t, dt) {
    drawGradient(ctx, env);
    drawStars(ctx, env, t);
    drawMeteors(ctx, env, t, dt);
    drawMoon(ctx, env);
    drawSun(ctx, env, t);
  }

  return { init, draw };
})();
