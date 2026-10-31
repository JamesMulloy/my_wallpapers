// Heaven, the canonical left side of the border: a luminous sky around the Light, a pale golden citadel on a
// sea of clouds, floating islands that pour falling light, doves and drifting motes of gold.
// Everything is in screen coordinates; the realm is drawn clipped to x < W.L.hw (border + rift strip).
W.Heaven = (() => {
  // Cloud banks, back to front. y is the bank's base line as a fraction of height.
  const BANKS = [
    { y: 0.64, amp: 0.05, scale: 170, soft: 26, speed: 2.2, par: 4, haze: 0.45 },
    { y: 0.78, amp: 0.06, scale: 270, soft: 40, speed: 4.5, par: 9, haze: 0.15 },
    { y: 0.93, amp: 0.07, scale: 400, soft: 58, speed: 8, par: 18, haze: 0 }
  ];
  let L, sc, lx, ly, sky, raysA, raysB, raysR, citadel, citTop, banks = [], islands = [], streak, moteSpr, starSpr, mistSpr;
  let tips = [], doves = [], motes = [];

  async function init(gen) {
    L = W.L; sc = L.sc; lx = L.bx * 0.42; ly = L.h * 0.27;
    const rnd = W.rng(W.S.seed + 7);
    bakeSky(rnd); await W.step(gen);
    raysR = Math.ceil(L.h * 0.65);
    raysA = makeRays(rnd, 30, 0.55); await W.step(gen);
    raysB = makeRays(rnd, 18, 0.4); await W.step(gen);
    bakeCitadel(rnd); await W.step(gen);
    banks = [];
    for (let i = 0; i < BANKS.length; i++) banks.push(await bakeBank(gen, BANKS[i], BANKS[i + 1], rnd));
    islands = [
      await makeIsland(gen, rnd, 1, L.bx * 0.17, L.h * 0.33, L.h * 0.71),
      await makeIsland(gen, rnd, 0.55, L.bx * 0.7, L.h * 0.17, L.h * 0.575)
    ];
    streak = makeStreak(rnd);
    moteSpr = W.glowSprite(7 * sc, [[0, 'rgba(255,255,240,1)'], [0.3, 'rgba(255,236,170,0.65)'], [1, 'rgba(255,220,140,0)']]);
    mistSpr = W.glowSprite(90 * sc, [[0, 'rgba(255,255,250,0.9)'], [0.5, 'rgba(255,250,235,0.35)'], [1, 'rgba(255,245,225,0)']]);
    starSpr = makeStar(14 * sc);
    const n = Math.round(6 * W.clamp(W.S.life, 0, 200) / 100);
    doves = [];
    for (let i = 0; i < n; i++) doves.push(newDove(rnd, true));
    motes = [];
    const nm = Math.round(80 * W.clamp(W.S.particles, 0, 300) / 100);
    for (let i = 0; i < nm; i++) motes.push({ x: rnd() * L.hw, y: rnd() * L.h, vy: -(5 + rnd() * 14) * sc, sw: 6 + rnd() * 14, f: 0.2 + rnd() * 0.5, ph: rnd() * 6.3, s: 0.4 + rnd() * 0.9 });
  }

  function bakeSky(rnd) {
    const w = L.hw, h = L.h;
    sky = W.makeCanvas(w, h);
    const c = sky.getContext('2d');
    let g = c.createLinearGradient(0, 0, 0, h);
    [[0, '#5a84c2'], [0.26, '#8fb0dc'], [0.48, '#d2cbd4'], [0.62, '#ecc9a4'], [0.8, '#f2d2a8'], [1, '#f1dcc0']].forEach(([k, v]) => g.addColorStop(k, v));
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    g = c.createRadialGradient(lx, ly, 0, lx, ly, h * 0.95);
    g.addColorStop(0, 'rgba(255,248,230,0.8)'); g.addColorStop(0.06, 'rgba(255,236,196,0.45)'); g.addColorStop(0.22, 'rgba(255,220,170,0.16)');
    g.addColorStop(0.6, 'rgba(255,220,180,0.08)'); g.addColorStop(1, 'rgba(255,220,180,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    // High wisps, painted small and blurred, then scaled up.
    const q = W.makeCanvas(w / 4, h / 4), qc = q.getContext('2d');
    qc.filter = `blur(${Math.max(2, 4 * sc)}px)`; qc.fillStyle = '#ffffff';
    for (let i = 0; i < 18; i++) {
      const x = rnd() * w / 4, y = h / 4 * (0.04 + rnd() * 0.42), rw = (50 + rnd() * 130) * sc, rh = (1.5 + rnd() * 4) * sc;
      qc.globalAlpha = 0.25 + rnd() * 0.35; qc.beginPath(); qc.ellipse(x, y, rw, rh, (rnd() - 0.5) * 0.12, 0, Math.PI * 2); qc.fill();
    }
    c.drawImage(q, 0, 0, w, h);
    W.persist(sky);
  }

  // Soft light wedges around a center, half resolution (drawn at 2x).
  function makeRays(rnd, n, alpha) {
    const R = raysR, c = W.makeCanvas(R * 2, R * 2), m = c.getContext('2d');
    m.translate(R, R); m.globalCompositeOperation = 'lighter';
    const g = m.createRadialGradient(0, 0, 0, 0, 0, R);
    g.addColorStop(0, `rgba(255,246,215,${alpha})`); g.addColorStop(0.45, `rgba(255,240,200,${alpha * 0.4})`); g.addColorStop(1, 'rgba(255,240,200,0)');
    m.fillStyle = g;
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, wd = 0.008 + rnd() * 0.045;
      m.globalAlpha = 0.3 + rnd() * 0.7; m.beginPath(); m.moveTo(0, 0); m.arc(0, 0, R, a - wd, a + wd); m.closePath(); m.fill();
    }
    W.persist(c);
    return c;
  }

  function makeStar(r) {
    const s = Math.ceil(r), c = W.makeCanvas(s * 2, s * 2), m = c.getContext('2d');
    m.translate(s, s); m.fillStyle = '#fffbe8';
    for (const rot of [0, Math.PI / 2]) {
      m.save(); m.rotate(rot); m.beginPath(); m.moveTo(-s, 0); m.quadraticCurveTo(0, -s * 0.07, s, 0); m.quadraticCurveTo(0, s * 0.07, -s, 0); m.fill(); m.restore();
    }
    const g = m.createRadialGradient(0, 0, 0, 0, 0, s * 0.45);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,240,190,0)');
    m.fillStyle = g; m.fillRect(-s, -s, s * 2, s * 2);
    return c;
  }

  // The citadel: far spires and domes in haze, then the great gate, towers and gilded domes, backlit by the Light.
  function bakeCitadel(rnd) {
    const w = L.hw, h = L.h, base = h * 0.665, top = Math.floor(h * 0.12);
    citTop = top; tips = [];
    citadel = W.makeCanvas(w, base - top + 4);
    const c = citadel.getContext('2d');
    c.translate(0, -top);
    const span = Math.min(L.bx * 0.4, lx + L.bx * 0.15);
    const body = (y0, y1, far) => {
      const g = c.createLinearGradient(0, y0, 0, y1);
      g.addColorStop(0, far ? '#fbf3e6' : '#fffaf0'); g.addColorStop(0.3, far ? '#ece0cf' : '#eee2cf'); g.addColorStop(1, far ? '#e2d4c2' : '#d9c8b0');
      return g;
    };
    const spire = (x, hw, hgt, far) => {
      const yTop = base - hgt, shaft = base - hgt * 0.72;
      c.fillStyle = body(yTop, base, far);
      c.beginPath(); c.moveTo(x - hw, base); c.lineTo(x - hw, shaft); c.lineTo(x - hw * 1.35, shaft); c.lineTo(x, yTop); c.lineTo(x + hw * 1.35, shaft);
      c.lineTo(x + hw, shaft); c.lineTo(x + hw, base); c.closePath(); c.fill();
      if (!far) windows(x, hw, shaft, base);
      tips.push([x, yTop]);
    };
    const dome = (x, r, hgt, far) => {
      const drumTop = base - hgt;
      c.fillStyle = body(drumTop - r * 1.6, base, far);
      c.fillRect(x - r * 0.9, drumTop, r * 1.8, hgt);
      const g = c.createRadialGradient(x - r * 0.3, drumTop - r * 0.7, r * 0.05, x, drumTop, r);
      g.addColorStop(0, far ? '#f6eee0' : '#fbf3e2'); g.addColorStop(0.45, far ? '#e2d6c0' : '#dcc6a0'); g.addColorStop(1, far ? '#cfc2ae' : '#b09372');
      c.fillStyle = g; c.beginPath(); c.arc(x, drumTop, r, Math.PI, 0); c.fill();
      c.fillStyle = body(drumTop - r * 1.7, drumTop, far);
      c.fillRect(x - r * 0.12, drumTop - r * 1.25, r * 0.24, r * 0.3);
      c.beginPath(); c.moveTo(x - r * 0.1, drumTop - r * 1.25); c.lineTo(x, drumTop - r * 1.75); c.lineTo(x + r * 0.1, drumTop - r * 1.25); c.fill();
      if (!far) windows(x, r * 0.8, drumTop + 6 * sc, base);
      tips.push([x, drumTop - r * 1.75]);
    };
    const windows = (x, hw, y0, y1) => {
      c.fillStyle = 'rgba(255,246,226,0.7)';
      const ww = Math.max(2, hw * 0.28), wh = ww * 2.4;
      for (let y = y0 + wh; y < y1 - wh * 1.5; y += wh * 2.2) {
        c.beginPath(); c.moveTo(x - ww / 2, y + wh); c.lineTo(x - ww / 2, y + ww / 2); c.arc(x, y + ww / 2, ww / 2, Math.PI, 0); c.lineTo(x + ww / 2, y + wh); c.fill();
      }
    };

    // Far layer, faded into the haze.
    for (let i = 0; i < 34; i++) {
      const x = lx + (rnd() * 2 - 1) * span * 1.15, falloff = 1 - 0.6 * Math.abs(x - lx) / (span * 1.15);
      if (rnd() < 0.62) spire(x, (5 + rnd() * 7) * sc, (90 + rnd() * 230) * sc * falloff, true);
      else dome(x, (16 + rnd() * 26) * sc, (40 + rnd() * 110) * sc * falloff, true);
    }
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = 'rgba(253,240,222,0.55)'; c.fillRect(0, top, w, base - top + 4);
    c.globalCompositeOperation = 'source-over';
    // Colonnade wall along the base.
    const wl = lx - span * 0.95, wr = lx + span * 0.95, wtop = base - 46 * sc;
    c.fillStyle = body(wtop, base, false); c.fillRect(wl, wtop, wr - wl, base - wtop);
    c.fillStyle = 'rgba(205,170,110,0.35)';
    for (let x = wl + 8 * sc; x < wr; x += 16 * sc) c.fillRect(x, wtop + 8 * sc, 3 * sc, base - wtop - 8 * sc);
    c.fillStyle = '#fff6df'; c.fillRect(wl, wtop, wr - wl, 4 * sc);
    // Near towers and domes, mirrored loosely around the gate.
    for (let i = 0; i < 9; i++) {
      const side = i % 2 ? 1 : -1, d = (0.18 + rnd() * 0.8) * span, x = lx + side * d, falloff = 1 - 0.55 * d / span;
      if (rnd() < 0.5) dome(x, (26 + rnd() * 30) * sc, (70 + rnd() * 90) * sc * falloff, false);
      else spire(x, (9 + rnd() * 8) * sc, (180 + rnd() * 200) * sc * falloff, false);
    }
    // The great gate: twin towers and a tall arch full of light.
    const gw = 66 * sc, gh = 250 * sc, aw = 60 * sc, ah = 190 * sc;
    for (const s of [-1, 1]) spire(lx + s * (aw + gw * 0.35), gw * 0.35, gh + 120 * sc, false);
    c.fillStyle = body(base - ah - 60 * sc, base, false);
    c.fillRect(lx - aw - 4 * sc, base - ah - 40 * sc, (aw + 4 * sc) * 2, ah + 40 * sc);
    dome(lx, aw * 0.9, ah + 40 * sc, false);
    const ag = c.createRadialGradient(lx, base - ah * 0.45, 0, lx, base - ah * 0.45, ah);
    ag.addColorStop(0, '#ffffff'); ag.addColorStop(0.6, '#fffaf0'); ag.addColorStop(1, '#fff1d0');
    c.fillStyle = ag; c.beginPath(); c.moveTo(lx - aw * 0.7, base); c.lineTo(lx - aw * 0.7, base - ah + aw * 0.7); c.arc(lx, base - ah + aw * 0.7, aw * 0.7, Math.PI, 0); c.lineTo(lx + aw * 0.7, base); c.fill();
    // Push the whole city back into the glare: haze, then a touch of softening.
    c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(252,242,228,0.35)'; c.fillRect(0, top, w, base - top + 4);
    c.globalCompositeOperation = 'source-over';
    const soft = W.makeCanvas(citadel.width, citadel.height), so = soft.getContext('2d');
    so.filter = `blur(${0.8 * sc}px)`; so.drawImage(citadel, 0, 0);
    citadel = soft;
    W.persist(citadel);
  }

  // A sea of cloud tops lit from above, tileable so it can drift and wrap.
  const LIT = [244, 238, 230], MIDC = [220, 216, 224], SHADE = [178, 182, 198], DEEP = [204, 202, 216], HAZE = [236, 228, 224];
  async function bakeBank(gen, def, next, rnd) {
    const m = Math.ceil(def.par * sc + 4), cw = Math.ceil(L.hw + 2 * m), base = def.y * L.h;
    const top = Math.floor(base - def.amp * L.h - def.soft * 2.2 * sc);
    const bottom = next ? Math.ceil(next.y * L.h - next.amp * L.h * 0.3) : L.h;
    const ks = [1, 2, 3, 5, 8].map(k => [k, rnd() * 6.28, 1 / Math.sqrt(k)]);
    const prof = x => { let s = 0, n = 0; for (const [k, p, a] of ks) { s += a * Math.sin(x / cw * 6.2831853 * k + p); n += a; } return s / n; };
    const c = await W.cloudStrip(gen, {
      w: cw, h: bottom - top, s: 2, seed: (rnd() * 1e6) | 0,
      fx: 1 / (def.scale * sc), fy: 1 / (def.scale * 0.55 * sc), contrast: 3, soft: def.soft * sc, ldir: -1, lstep: 22 * sc, lk: 7,
      depth: 220 * sc, feather: 0.35,
      edge: (X, Y) => Y + top - (base - (prof(X) * 0.5 + 0.5) * def.amp * L.h),
      color: (lit, dep) => {
        let c = lit < 0.5 ? W.mix(SHADE, MIDC, lit * 2) : W.mix(MIDC, LIT, lit * 2 - 1);
        c = W.mix(c, DEEP, dep * 0.45);
        return def.haze ? W.mix(c, HAZE, def.haze) : c;
      }
    });
    W.persist(c);
    return { c, def, m, cw, top };
  }

  // A floating island of pale rock with a grassy crown, lit from the side that faces the Light.
  async function makeIsland(gen, rnd, k, x, y, fallTo) {
    const iw = 380 * sc * k, top = 34 * sc * k, dep = 250 * sc * k, pad = 12 * sc;
    const cw = Math.ceil(iw + pad * 2), ch = Math.ceil(top + dep + pad);
    const mask = W.makeCanvas(cw, ch), mc = mask.getContext('2d');
    mc.translate(pad, 0);
    const tipU = 0.42 + rnd() * 0.16, under = [];
    for (let i = 0; i <= 34; i++) {
      const u = i / 34, s = u < tipU ? u / tipU : (1 - u) / (1 - tipU);
      under.push([u * iw, top + dep * Math.pow(s, 0.9) * (0.82 + rnd() * 0.22) * (0.15 + 0.85 * s)]);
    }
    mc.beginPath(); mc.moveTo(0, top);
    for (let i = 0; i <= 24; i++) { const u = i / 24; mc.lineTo(u * iw, top - Math.pow(Math.sin(Math.PI * u), 0.5) * 22 * sc * k * (0.75 + rnd() * 0.5)); }
    for (let i = under.length - 1; i >= 0; i--) mc.lineTo(under[i][0], under[i][1]);
    mc.closePath(); mc.fill();
    const Ld = x < lx ? [0.5, -0.55, 0.67] : [-0.5, -0.55, 0.67], grass = top + 5 * sc * k;
    const { c } = await W.rockLayer(gen, {
      w: cw, h: ch, s: 1, seed: (rnd() * 1e6) | 0, fx: 1 / (60 * sc * k), fy: 1 / (38 * sc * k), bump: 20, mask,
      shade: (nx, ny, nz, depth, X, Y, masked, f0) => {
        const d = Math.max(0, nx * Ld[0] + ny * Ld[1] + nz * Ld[2]), v = Y / ch;
        const lightK = (0.42 + 0.8 * d) * (1 - 0.5 * v);
        let col = Y < grass ? W.mix([150, 172, 118], [196, 210, 160], f0) : W.mix([196, 178, 152], [226, 212, 190], f0);
        col = [col[0] * lightK + 34 * (1 - d), col[1] * lightK + 32 * (1 - d), col[2] * lightK + 48 * (1 - d)];
        return W.mix(col, HAZE, 0.22 + 0.1 * k);
      }
    });
    const m = c.getContext('2d');
    // Roots trailing from the underside.
    m.strokeStyle = 'rgba(120,104,88,0.45)'; m.lineWidth = 1 * sc;
    for (let i = 0; i < 12; i++) {
      const [px, py] = under[3 + Math.floor(rnd() * (under.length - 6))], len = (20 + rnd() * 70) * sc * k, X = px + pad;
      m.beginPath(); m.moveTo(X, py - 3); m.quadraticCurveTo(X + (rnd() - 0.5) * 20 * sc, py + len * 0.6, X + (rnd() - 0.5) * 14 * sc, py + len); m.stroke();
    }
    W.persist(c);
    return { c, k, x: x - iw / 2 - pad, y: y - top, lipX: iw * 0.86 + pad, lipY: top - 6 * sc * k, fallTo, ph: rnd() * 6.28, par: 10 * k };
  }

  function makeStreak(rnd) {
    const c = W.makeCanvas(24, 256), m = c.getContext('2d');
    for (let i = 0; i < 70; i++) {
      const x = rnd() * 24, y = rnd() * 256, len = 20 + rnd() * 90;
      m.globalAlpha = 0.15 + rnd() * 0.5; m.fillStyle = '#ffffff';
      for (const oy of [-256, 0, 256]) m.fillRect(x, y + oy, 0.8 + rnd() * 1.6, len);
    }
    return c;
  }

  function newDove(rnd, anywhere) {
    const dir = rnd() < 0.5 ? 1 : -1;
    return {
      x: anywhere ? rnd() * (L.bx - 300 * sc) : dir > 0 ? -40 * sc : L.bx - 300 * sc,
      y0: L.h * (0.15 + rnd() * 0.4), y: 0, vx: dir * (45 + rnd() * 35) * sc, tv: 0, size: (16 + rnd() * 10) * sc,
      flap: 7 + rnd() * 3, ph: rnd() * 6.28, bob: rnd() * 6.28
    };
  }

  function drawDove(ctx, d, t) {
    const s = d.size, glide = Math.sin(t * 0.35 + d.bob) > 0.45;
    const f = glide ? 0.25 + Math.sin(t * 2 + d.ph) * 0.05 : Math.sin(t * d.flap + d.ph);
    ctx.save(); ctx.translate(d.x, d.y); ctx.scale(d.vx >= 0 ? 1 : -1, 1);
    const wing = (k, col) => {
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0.22 * s, -0.04 * s);
      ctx.quadraticCurveTo(0.02 * s, -f * 0.95 * s * k, -0.5 * s, -f * 1.15 * s * k - 0.05 * s);
      ctx.quadraticCurveTo(-0.22 * s, -f * 0.4 * s * k, -0.28 * s, 0.02 * s); ctx.closePath(); ctx.fill();
    };
    wing(0.75, '#ddd6df');
    ctx.fillStyle = '#fdfcfa';
    ctx.beginPath(); ctx.ellipse(0, 0, 0.42 * s, 0.15 * s, -0.05, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0.42 * s, -0.09 * s, 0.11 * s, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-0.36 * s, 0); ctx.lineTo(-0.72 * s, -0.12 * s); ctx.lineTo(-0.7 * s, 0.1 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d9a35a'; ctx.beginPath(); ctx.moveTo(0.52 * s, -0.1 * s); ctx.lineTo(0.62 * s, -0.06 * s); ctx.lineTo(0.51 * s, -0.04 * s); ctx.fill();
    wing(1, '#ffffff');
    ctx.restore();
  }

  function drawIsland(ctx, I, t) {
    const bob = Math.sin(t * 0.22 + I.ph) * 7 * sc, x = I.x - W.parX(I.par * sc), y = I.y + bob;
    // Falling light from the lip, scrolling down, widening a little toward the clouds.
    const fx = x + I.lipX, fy = y + I.lipY, len = I.fallTo - fy, ww = 26 * sc * I.k;
    if (len > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createLinearGradient(0, fy, 0, I.fallTo);
      g.addColorStop(0, 'rgba(255,250,230,0.3)'); g.addColorStop(0.6, 'rgba(255,245,220,0.14)'); g.addColorStop(1, 'rgba(255,245,220,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(fx - ww * 0.5, fy); ctx.lineTo(fx + ww * 0.5, fy); ctx.lineTo(fx + ww * 1.8, I.fallTo); ctx.lineTo(fx - ww * 1.8, I.fallTo); ctx.fill();
      ctx.clip();
      const seg = 256 * sc * I.k, off = (t * 150 * sc) % seg;
      ctx.globalAlpha = 0.35;
      for (let yy = fy - seg + off; yy < I.fallTo; yy += seg) ctx.drawImage(streak, fx - ww * 1.4, yy, ww * 2.8, seg);
      ctx.restore();
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.22;
      const ms = mistSpr.width * I.k * (1 + 0.06 * Math.sin(t * 1.3 + I.ph));
      ctx.drawImage(mistSpr, fx - ms / 2, I.fallTo - ms * 0.45, ms, ms * 0.7);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    ctx.drawImage(I.c, x, y);
  }

  function drawBank(ctx, B, t) {
    const off = (t * B.def.speed * sc) % B.cw, x = off - B.m - W.parX(B.def.par * sc);
    ctx.drawImage(B.c, x - B.cw, B.top); ctx.drawImage(B.c, x, B.top);
  }

  function draw(ctx, env, t, dt) {
    const h = L.h, push = W.surge && W.surge.dir < 0 ? W.surge.k : 0, au = W.S.audioreact ? W.audio.level : 0;
    ctx.drawImage(sky, 0, 0);
    // The Light: core, slow expanding halo rings.
    ctx.globalCompositeOperation = 'lighter';
    const pulse = 1 + 0.04 * Math.sin(t * 0.7) + push * 0.35 + au * 0.4, cr = 120 * sc * pulse;
    const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, cr);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.12, 'rgba(255,252,238,0.9)'); g.addColorStop(0.35, 'rgba(255,232,190,0.25)'); g.addColorStop(1, 'rgba(255,225,170,0)');
    ctx.fillStyle = g; ctx.fillRect(lx - cr, ly - cr, cr * 2, cr * 2);
    ctx.strokeStyle = '#fff1cc'; ctx.lineWidth = 2.5 * sc;
    for (let i = 0; i < 3; i++) {
      const p = (t / 15 + i / 3) % 1;
      ctx.globalAlpha = (1 - p) * (1 - p) * 0.22 * (1 + push);
      ctx.beginPath(); ctx.arc(lx, ly, (70 + p * 560) * sc, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';

    ctx.drawImage(citadel, -W.parX(4 * sc), citTop);
    // Twinkles on spire tips.
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < tips.length; i++) {
      const tw = Math.pow(Math.max(0, Math.sin(t * 0.9 + i * 2.39)), 6);
      if (tw < 0.03) continue;
      const s = starSpr.width * (0.5 + tw * 0.6);
      ctx.globalAlpha = tw; ctx.drawImage(starSpr, tips[i][0] - W.parX(4 * sc) - s / 2, tips[i][1] - s / 2, s, s);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';

    drawBank(ctx, banks[0], t);
    // God rays over the far city and clouds.
    ctx.globalCompositeOperation = 'lighter';
    const rk = 1 + push * 0.8 + au * 0.6;
    ctx.save(); ctx.translate(lx, ly);
    ctx.rotate(t * 0.011); ctx.globalAlpha = Math.min(1, 0.12 * rk); ctx.drawImage(raysA, -raysR * 2, -raysR * 2, raysR * 4, raysR * 4);
    ctx.rotate(-t * 0.028); ctx.globalAlpha = Math.min(1, 0.09 * rk); ctx.drawImage(raysB, -raysR * 2, -raysR * 2, raysR * 4, raysR * 4);
    ctx.restore();
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';

    drawIsland(ctx, islands[1], t);
    drawBank(ctx, banks[1], t);
    drawIsland(ctx, islands[0], t);
    drawBank(ctx, banks[2], t);
    // Warm light pooling on the clouds under the Light.
    ctx.globalCompositeOperation = 'lighter';
    const pg = ctx.createRadialGradient(lx, h * 0.72, 0, lx, h * 0.72, h * 0.6);
    pg.addColorStop(0, `rgba(255,190,110,${0.08 + push * 0.1})`); pg.addColorStop(1, 'rgba(255,214,140,0)');
    ctx.fillStyle = pg; ctx.fillRect(lx - h * 0.6, h * 0.12, h * 1.2, h * 0.88);
    ctx.globalCompositeOperation = 'source-over';

    // Doves: glide and flap, turn back before the fire.
    const right = L.bx - 280 * sc;
    for (const d of doves) {
      if (d.x > right && d.vx > 0) d.tv = -Math.abs(d.vx);
      else if (d.x < 30 * sc && d.vx < 0) d.tv = Math.abs(d.vx);
      if (d.tv) { d.vx += (d.tv - d.vx) * Math.min(1, dt * 1.2); if (Math.abs(d.vx - d.tv) < 2) d.tv = 0; }
      if (Math.abs(d.vx) < 15 * sc) d.vx = (d.tv || 1) > 0 ? 15 * sc : -15 * sc;
      d.x += d.vx * dt; d.y = d.y0 + Math.sin(t * 0.3 + d.bob) * 40 * sc;
      drawDove(ctx, d, t);
    }

    // Motes of gold dust.
    ctx.globalCompositeOperation = 'lighter';
    for (const m of motes) {
      m.y += m.vy * dt; if (m.y < -10) { m.y = h + 10; m.x = Math.random() * L.hw; }
      const x = m.x + Math.sin(t * m.f + m.ph) * m.sw * sc, s = moteSpr.width * m.s;
      ctx.globalAlpha = 0.35 + 0.45 * Math.max(0, Math.sin(t * m.f * 3 + m.ph * 2));
      ctx.drawImage(moteSpr, x - s / 2, m.y - s / 2, s, s);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  return { init, draw, lightPos: () => [lx, ly] };
})();
