// Things that move: bird flocks (migrating geese in spring and autumn, bats around Halloween), planes,
// fireworks, rain + lightning, snow, and the seasonal particles: falling leaves, blossom petals, fireflies.
W.Life = (() => {
  let flocks = [], planes = [], rockets = [], sparks = [], drops = [], flakes = [], ripples = [], bits = [], flies = [];
  let nextFlock = 3, nextPlane = 8, nextRocket = 0, nextBolt = 8, bolt = null, flash = 0;

  function init() {
    const { w, h } = W.L, rnd = W.rng(3), q = { high: 1, medium: 0.7, low: 0.4 }[W.S.quality];
    drops = Array.from({ length: 450 * q | 0 }, () => ({ x: rnd() * w, y: rnd() * h, v: 0.8 + rnd() * 0.6, l: 0.6 + rnd() * 0.8 }));
    flakes = Array.from({ length: 380 * q | 0 }, () => ({ x: rnd() * w, y: rnd() * h, r: 0.6 + Math.pow(rnd(), 3) * 3.2, ph: rnd() * 7, v: 0.5 + rnd() }));
    flocks = []; planes = []; rockets = []; sparks = []; ripples = []; bits = [];
    flies = Array.from({ length: 70 * q | 0 }, () => ({ x: rnd() * w, y: h * (0.6 + rnd() * 0.38), ph: rnd() * 7, per: 2 + rnd() * 4, vx: 0, vy: 0 }));
  }

  // ---- birds / bats ----
  function spawnFlock(env) {
    const { w, hz } = W.L, bats = W.S.seasonal && env.season.halloween && env.night > 0.25;
    const f = env.foliage, migrating = !bats && (f.autumn > 0.3 || (f.fresh > 0.4 && f.leaves < 0.9));
    const dir = migrating ? (f.autumn > 0.3 ? -1 : 1) : Math.random() < 0.5 ? 1 : -1;
    const n = bats ? 6 + (Math.random() * 10 | 0) : migrating ? 9 + (Math.random() * 14 | 0) : 3 + (Math.random() * 6 | 0);
    const s = 0.6 + Math.random() * 0.9, y = hz * (0.2 + Math.random() * 0.45);
    const birds = [];
    for (let i = 0; i < n; i++) {
      const k = Math.ceil(i / 2) * (i % 2 ? 1 : -1); // V formation
      birds.push({ dx: -Math.abs(k) * 16 * s * dir + (bats ? (Math.random() - 0.5) * 60 : 0), dy: k * 9 * s + (bats ? (Math.random() - 0.5) * 50 : 0), ph: Math.random() * 7 });
    }
    flocks.push({ x: dir > 0 ? -150 : w + 150, y, dir, s, birds, bats, v: (bats ? 70 : 45) * s * (w / 1920) });
  }

  function drawFlocks(ctx, env, t, dt) {
    const { w } = W.L, u = W.L.h / 1080;
    const active = env.golden > 0.15 || (env.light > 0.5 && env.gloom < 0.5) || (W.S.seasonal && env.season.halloween && env.night > 0.25);
    if (active && W.S.wildlife > 0 && (nextFlock -= dt) <= 0) { spawnFlock(env); nextFlock = (12 + Math.random() * 25) * 60 / Math.max(10, W.S.wildlife); }
    const col = W.rgb(W.mix([20, 18, 28], W.scale(env.sky.mid, 0.35), env.light * 0.5));
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1.5 * u; ctx.lineCap = 'round';
    flocks = flocks.filter(f => f.dir > 0 ? f.x < w + 300 : f.x > -300);
    for (const f of flocks) {
      f.x += f.dir * f.v * dt; f.y += Math.sin(t * 0.4 + f.s) * 4 * dt;
      for (const b of f.birds) {
        const x = f.x + b.dx + (f.bats ? Math.sin(t * 3 + b.ph) * 14 : 0), y = f.y + b.dy + Math.sin(t * (f.bats ? 7 : 1.5) + b.ph) * (f.bats ? 8 : 3);
        const flap = Math.sin(t * (f.bats ? 22 : 9) + b.ph), sw = 7 * f.s * u, wy = flap * 4 * f.s * u;
        ctx.beginPath();
        if (f.bats) { ctx.moveTo(x - sw, y - wy); ctx.lineTo(x - sw * 0.5, y + 1.5 * u); ctx.lineTo(x, y - u); ctx.lineTo(x + sw * 0.5, y + 1.5 * u); ctx.lineTo(x + sw, y - wy); ctx.lineTo(x, y + 2 * u); ctx.fill(); }
        else { ctx.moveTo(x - sw, y - wy); ctx.quadraticCurveTo(x - sw * 0.4, y - wy * 0.3 - 2 * u, x, y); ctx.quadraticCurveTo(x + sw * 0.4, y - wy * 0.3 - 2 * u, x + sw, y - wy); ctx.stroke(); }
      }
    }
  }

  // ---- planes ----
  function drawPlanes(ctx, env, t, dt) {
    const { w, hz } = W.L, u = W.L.h / 1080;
    if ((nextPlane -= dt) <= 0) {
      nextPlane = 25 + Math.random() * 45;
      const dir = Math.random() < 0.5 ? 1 : -1;
      planes.push({ x: dir > 0 ? -40 : w + 40, y: hz * (0.08 + Math.random() * 0.35), dir, v: (30 + Math.random() * 25) * (w / 1920), climb: (Math.random() - 0.5) * 6, trail: [] });
    }
    planes = planes.filter(p => p.dir > 0 ? p.x < w + 400 : p.x > -400);
    for (const p of planes) {
      p.x += p.dir * p.v * dt; p.y += p.climb * dt;
      if (env.light > 0.25 && env.gloom < 0.6) { // contrail, lit warm at golden hour
        p.trail.push([p.x, p.y]); if (p.trail.length > 260) p.trail.shift();
        const tc = W.mix([255, 255, 255], env.sunColor, env.golden * 0.8);
        ctx.lineWidth = 1.6 * u;
        for (let i = 1; i < p.trail.length; i += 2) {
          const k = i / p.trail.length;
          ctx.strokeStyle = W.rgb(tc, 0.45 * k * env.light);
          ctx.beginPath(); ctx.moveTo(p.trail[i - 1][0], p.trail[i - 1][1] + (1 - k) * 2); ctx.lineTo(p.trail[i][0], p.trail[i][1]); ctx.stroke();
        }
        ctx.fillStyle = `rgba(230,232,240,${env.light})`; ctx.fillRect(p.x - 4 * u, p.y - 0.8 * u, 8 * u, 1.8 * u);
      }
      if (env.night > 0.2) {
        ctx.globalCompositeOperation = 'lighter';
        const blink = (t * 1.1) % 1 < 0.08;
        ctx.fillStyle = `rgba(255,60,60,${env.night})`; ctx.fillRect(p.x - p.dir * 4 * u, p.y, 1.8 * u, 1.8 * u);
        ctx.fillStyle = `rgba(80,255,120,${env.night})`; ctx.fillRect(p.x + p.dir * 4 * u, p.y, 1.8 * u, 1.8 * u);
        if (blink) { ctx.fillStyle = `rgba(255,255,255,${env.night})`; ctx.beginPath(); ctx.arc(p.x, p.y, 3 * u, 0, 7); ctx.fill(); }
        ctx.globalCompositeOperation = 'source-over';
      }
    }
  }

  // ---- fireworks ----
  function drawFireworks(ctx, env, t, dt) {
    const { w, hz } = W.L, u = W.L.h / 1080;
    if (env.fireworks > 0 && (nextRocket -= dt) <= 0) {
      nextRocket = (0.25 + Math.random() * 1.6) / env.fireworks;
      const x = w * (0.25 + Math.random() * 0.6);
      rockets.push({ x, y: hz, vx: (Math.random() - 0.5) * 30, vy: -(hz * (0.75 + Math.random() * 0.35)), hue: Math.random() * 360, kind: ['peony', 'ring', 'willow', 'crackle', 'peony'][Math.random() * 5 | 0] });
    }
    ctx.globalCompositeOperation = 'lighter';
    rockets = rockets.filter(r => {
      r.vy += hz * 0.9 * dt; r.x += r.vx * dt; r.y += r.vy * dt;
      ctx.fillStyle = 'rgba(255,220,170,0.9)'; ctx.fillRect(r.x - u, r.y, 2 * u, 5 * u);
      if (r.vy < -hz * 0.08) return true;
      const n = r.kind === 'ring' ? 60 : 110, sp = hz * (0.22 + Math.random() * 0.12);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, m = r.kind === 'ring' ? 1 : Math.cbrt(Math.random());
        const hue = r.kind === 'willow' ? 40 : (r.hue + (Math.random() < 0.2 ? 180 : 0)) % 360;
        sparks.push({ x: r.x, y: r.y, px: r.x, py: r.y, vx: Math.cos(a) * sp * m, vy: Math.sin(a) * sp * m * (r.kind === 'ring' ? 0.45 : 1), life: 0, max: r.kind === 'willow' ? 3.2 : 1.6 + Math.random(), hue, kind: r.kind });
      }
      flash = Math.max(flash, 0.5); env.fwX = r.x; env.fwY = r.y; env.fwHue = r.hue;
      return false;
    });
    sparks = sparks.filter(s => (s.life += dt) < s.max);
    for (const s of sparks) {
      const drag = s.kind === 'willow' ? 2.2 : 1.4;
      s.vx *= Math.exp(-drag * dt); s.vy = s.vy * Math.exp(-drag * dt) + hz * (s.kind === 'willow' ? 0.12 : 0.18) * dt;
      s.px = s.x; s.py = s.y; s.x += s.vx * dt; s.y += s.vy * dt;
      const k = 1 - s.life / s.max;
      let a = k * k;
      if (s.kind === 'crackle' && s.life > s.max * 0.5) a *= Math.random() < 0.5 ? 1.5 : 0;
      ctx.strokeStyle = `hsla(${s.hue},100%,${s.kind === 'willow' ? 60 : 65}%,${a})`;
      ctx.lineWidth = 2.2 * u; ctx.beginPath(); ctx.moveTo(s.px - (s.x - s.px) * 2, s.py - (s.y - s.py) * 2); ctx.lineTo(s.x, s.y); ctx.stroke();
      ctx.fillStyle = `hsla(${s.hue},100%,85%,${a})`; ctx.fillRect(s.x - 1.2 * u, s.y - 1.2 * u, 2.4 * u, 2.4 * u);
    }
    if (flash > 0.01 && env.fwX !== undefined) { // bursts light up the sky
      const r = hz * 0.6, g = ctx.createRadialGradient(env.fwX, env.fwY, 0, env.fwX, env.fwY, r);
      g.addColorStop(0, `hsla(${env.fwHue},90%,60%,${flash * 0.18})`); g.addColorStop(1, 'hsla(0,0%,0%,0)');
      ctx.fillStyle = g; ctx.fillRect(env.fwX - r, env.fwY - r, r * 2, r * 2);
      flash *= Math.exp(-3 * dt);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // ---- lightning ----
  function makeBolt() {
    const { w, hz } = W.L, pts = [];
    let x = w * (0.1 + Math.random() * 0.8), y = 0;
    while (y < hz) { pts.push([x, y]); y += hz * (0.03 + Math.random() * 0.05); x += (Math.random() - 0.5) * hz * 0.08; }
    pts.push([x, hz]);
    return { pts, life: 0 };
  }

  function drawSky(ctx, env, t, dt) {
    drawPlanes(ctx, env, t, dt);
    drawFireworks(ctx, env, t, dt);
    if (env.weather === 'rain' && (nextBolt -= dt) <= 0) { nextBolt = 5 + Math.random() * 22; bolt = makeBolt(); }
    if (bolt) {
      bolt.life += dt;
      const on = bolt.life < 0.08 || (bolt.life > 0.14 && bolt.life < 0.22);
      if (on) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(220,230,255,0.9)'; ctx.lineWidth = 2.2 * W.L.h / 1080; ctx.shadowColor = '#aac'; ctx.shadowBlur = 18;
        ctx.beginPath(); bolt.pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
        ctx.shadowBlur = 0; ctx.globalCompositeOperation = 'source-over';
        env.lightning = 1;
      }
      if (bolt.life > 0.3) bolt = null;
    }
  }

  // ---- seasonal particles ----
  function drawSeasonal(ctx, env, t, dt) {
    const { w, h } = W.L, u = h / 1080, f = env.foliage, q = { high: 1, medium: 0.7, low: 0.4 }[W.S.quality];
    const wind = 18 * u * (1 + env.gloom * 2);
    // Falling leaves in autumn, blossom petals in spring.
    const leafRate = f.fallingLeaves * 9 * q, petalRate = W.smooth(0.2, 0.8, f.blossom) * 7 * q;
    if (Math.random() < leafRate * dt) bits.push({ kind: 'leaf', x: Math.random() * w * 1.1 - w * 0.05, y: -20, col: [[200, 60, 30], [225, 125, 35], [235, 190, 55], [170, 100, 45]][Math.random() * 4 | 0] });
    if (Math.random() < petalRate * dt) bits.push({ kind: 'petal', x: Math.random() * w, y: -10, col: Math.random() < 0.6 ? [250, 195, 215] : [255, 248, 245] });
    const lit = 0.18 + env.light * 0.82;
    bits = bits.filter(b => b.y < h + 20);
    for (const b of bits) {
      b.ph = b.ph ?? Math.random() * 7; b.s = b.s ?? (b.kind === 'leaf' ? 0.6 + Math.random() * 0.9 : 0.5 + Math.random() * 0.6);
      b.x += (wind + Math.sin(t * 1.3 + b.ph) * 30 * u) * dt;
      b.y += (b.kind === 'leaf' ? 42 : 26) * u * b.s * dt * (1 + 0.5 * Math.sin(t * 2 + b.ph));
      const flip = Math.cos(t * 3 + b.ph), sz = (b.kind === 'leaf' ? 7 : 4) * u * b.s;
      ctx.fillStyle = W.rgb(W.scale(b.col, lit * (0.75 + 0.25 * Math.abs(flip))));
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(t * 1.5 + b.ph); ctx.scale(1, Math.max(0.15, Math.abs(flip)));
      ctx.beginPath(); ctx.ellipse(0, 0, sz, sz * (b.kind === 'leaf' ? 0.55 : 0.7), 0, 0, 7); ctx.fill(); ctx.restore();
    }
    // Fireflies over the shore on warm summer nights; with music they pulse and swarm to the beat.
    const summer = f.leaves > 0.85 && f.autumn < 0.25 && f.fresh < 0.7;
    const on = W.S.fireflies && summer && env.night > 0.4 && env.weather !== 'rain' ? W.smooth(0.4, 0.8, env.night) : 0;
    if (on > 0) {
      const beat = W.S.audioreact ? W.audio.bass : 0;
      ctx.globalCompositeOperation = 'lighter';
      for (const fl of flies) {
        fl.vx += (Math.random() - 0.5) * 30 * u * dt; fl.vy += (Math.random() - 0.5) * 30 * u * dt;
        fl.vx *= 0.97; fl.vy *= 0.97; fl.x += fl.vx * dt; fl.y += fl.vy * dt;
        if (fl.y < h * 0.6 || fl.y > h * 0.99) fl.vy *= -1;
        if (fl.x < 0) fl.x += w; if (fl.x > w) fl.x -= w;
        const p = ((t + fl.ph) % fl.per) / fl.per;
        const glow = Math.min(1, (p < 0.25 ? Math.sin(p / 0.25 * Math.PI) : 0) + beat * 1.2) * on;
        if (glow < 0.03) continue;
        const r = (6 + beat * 6) * u;
        const g = ctx.createRadialGradient(fl.x, fl.y, 0, fl.x, fl.y, r);
        g.addColorStop(0, `rgba(230,255,120,${glow})`); g.addColorStop(0.3, `rgba(190,255,80,${glow * 0.4})`); g.addColorStop(1, 'rgba(160,255,60,0)');
        ctx.fillStyle = g; ctx.fillRect(fl.x - r, fl.y - r, r * 2, r * 2);
      }
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  function drawFront(ctx, env, t, dt) {
    drawSeasonal(ctx, env, t, dt);
    const { w, h, hz } = W.L, u = h / 1080;
    if (env.weather === 'rain') {
      const wind = 0.18, len = 26 * u, light = W.mix([150, 160, 180], [220, 225, 235], env.light);
      ctx.strokeStyle = W.rgb(light, 0.22 + env.night * 0.08); ctx.lineWidth = 1 * u;
      ctx.beginPath();
      for (const d of drops) {
        d.y += d.v * h * 1.4 * dt; d.x += d.v * h * 1.4 * wind * dt;
        if (d.y > h) { d.y = -len; d.x = Math.random() * w * 1.1 - w * 0.1; }
        ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - wind * len * d.l, d.y - len * d.l);
      }
      ctx.stroke();
      if (Math.random() < 0.9) ripples.push({ x: Math.random() * w, y: hz + Math.pow(Math.random(), 0.7) * (h - hz), r: 0, life: 0 });
      ctx.lineWidth = 1 * u;
      ripples = ripples.filter(r => (r.life += dt) < 0.7);
      for (const r of ripples) {
        const d = (r.y - hz) / (h - hz), rad = (2 + r.life * 22) * (0.3 + d * 1.5) * u;
        ctx.strokeStyle = W.rgb(light, 0.25 * (1 - r.life / 0.7));
        ctx.beginPath(); ctx.ellipse(r.x, r.y, rad, rad * 0.25, 0, 0, 7); ctx.stroke();
      }
    }
    if (env.weather === 'snow') {
      ctx.fillStyle = W.rgb(W.mix([180, 190, 215], [255, 255, 255], env.light), 0.85);
      for (const f of flakes) {
        f.y += (18 + f.r * 14) * f.v * u * dt; f.x += Math.sin(t * 0.8 + f.ph) * 12 * u * dt + 6 * u * dt;
        if (f.y > h) { f.y = -5; f.x = Math.random() * w; }
        if (f.x > w) f.x = 0;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r * u, 0, 7); ctx.fill();
      }
    }
    if (env.lightning > 0) { flash = Math.max(flash, 0); ctx.fillStyle = 'rgba(200,210,255,0.22)'; ctx.fillRect(0, 0, w, h); }
  }

  return { init, drawSky, drawFlocks, drawFront, stats: () => ({ rockets: rockets.length, sparks: sparks.length, flocks: flocks.length, planes: planes.length }) };
})();
