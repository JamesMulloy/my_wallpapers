// The jungle screen: the baked head and scenery (W.Head) relit for the time of day, with everything that moves
// drawn in 2D around it: misty sky, drifting fog, light shafts, the glowing eye, water shimmer, ferns and
// hanging vines, motes, falling leaves, fireflies, rain, birds (bats on Halloween nights).
W.Jungle = (() => {
  const lin = c => c.map(v => Math.pow(v / 255, 2.2));
  const gam = c => c.map(v => Math.pow(W.clamp(v, 0, 1), 1 / 2.2) * 255);
  let key = '', relightWait = 0, light = null;
  let fog = null, shafts = null, fgAlb = null, fgLit = null, ripple = null, waterTmp = null;
  let motes = [], leaves = [], flies = [], rain = [], flock = null, nextFlock = 8;
  let N = null;

  // ---- light for this moment -------------------------------------------------------------------------
  function lighting(env) {
    const e = env.sun.e, g = env.gloom, day = W.smooth(-0.12, 0.3, e), gold = env.golden;
    const moon = env.moon.up ? Math.max(0, env.moon.e) * (1 - Math.abs(env.phase - 0.5) * 1.6) : 0;
    const sunL = lin(env.sunColor);
    const sun = W.mix(W.scale([0.35, 0.45, 0.7], 0.25 * moon), W.scale(sunL, 2.3), day).map(v => v * (1 - g * 0.85));
    let amb = W.mix([0.025, 0.035, 0.065], [0.62, 0.74, 0.7], day);
    amb = W.mix(amb, [0.7, 0.55, 0.45], gold * 0.5);
    amb = W.mix(amb, W.scale([0.55, 0.6, 0.62], day + 0.05), g * 0.5);
    let fogC = W.mix([0.022, 0.03, 0.055], [0.58, 0.62, 0.56], day);
    fogC = W.mix(fogC, [0.78, 0.5, 0.32], gold * 0.6);
    const blue = W.smooth(0.05, -0.1, e) * W.smooth(-0.35, -0.12, e);
    fogC = W.mix(fogC, [0.1, 0.13, 0.24], blue * 0.7);
    fogC = W.mix(fogC, W.scale([0.5, 0.52, 0.53], day * 0.9 + 0.04), g * 0.6);
    return { sun, amb, fog: fogC, day, gold, moon, fogS: gam(fogC), sunS: gam(W.scale(sunL, 0.9)) };
  }
  const lightKey = env => { const q = v => Math.round(v * 50); return [q(env.sun.e), q(env.golden), q(env.gloom), q(env.moon.up ? env.moon.e : 0), env.weather].join('|'); };

  // ---- one-time 2D art ---------------------------------------------------------------------------------
  function makeFog(w, h) {
    // A tileable strip of soft noise: alpha only, tinted when drawn.
    const fw = 512, fh = 128, c = W.makeCanvas(fw, fh), x = c.getContext('2d'), img = x.createImageData(fw, fh);
    for (let j = 0; j < fh; j++) for (let i = 0; i < fw; i++) {
      const u = i / fw * 6, v = j / fh * 1.5;
      // Tile horizontally by blending the noise with itself one period over.
      const k = i / fw, n = N.fbm(u, v, 5) * (1 - k) + N.fbm(u - 6, v, 5) * k;
      const edge = Math.sin(Math.PI * j / fh);
      const a = W.clamp((n - 0.38) * 2.4, 0, 1) * edge * edge;
      const o = (j * fw + i) * 4; img.data[o] = img.data[o + 1] = img.data[o + 2] = 255; img.data[o + 3] = a * 255;
    }
    x.putImageData(img, 0, 0); W.persist(c);
    return c;
  }

  function makeShafts(w, h, rnd) {
    const c = W.makeCanvas(w / 2, h / 2), x = c.getContext('2d'), cw = c.width, ch = c.height;
    const ox = cw * 0.86, oy = -ch * 0.15;
    x.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 14; i++) {
      const ang = Math.PI * (0.58 + rnd() * 0.2), len = ch * (1.1 + rnd() * 0.5), wid = 0.012 + rnd() * 0.035;
      const g = x.createLinearGradient(ox, oy, ox + Math.cos(ang) * len, oy + Math.sin(ang) * len);
      const a = 0.05 + rnd() * 0.1;
      g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.6, `rgba(255,255,255,${a * 0.5})`); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.beginPath(); x.moveTo(ox, oy);
      x.lineTo(ox + Math.cos(ang - wid) * len, oy + Math.sin(ang - wid) * len);
      x.lineTo(ox + Math.cos(ang + wid) * len, oy + Math.sin(ang + wid) * len); x.fill();
    }
    x.filter = 'blur(6px)'; x.globalCompositeOperation = 'copy'; x.drawImage(c, 0, 0); x.filter = 'none';
    W.persist(c); return c;
  }

  // Ferns, broad leaves, hanging vines and a canopy edge, painted once in daylight colors.
  function frond(x, rnd, bx, by, ang, len, bend, col) {
    x.strokeStyle = col; x.fillStyle = col; x.lineWidth = Math.max(1, len * 0.012);
    let px = bx, py = by, a = ang;
    const steps = 22, pts = [];
    for (let i = 0; i <= steps; i++) { pts.push([px, py, a]); a += bend / steps; px += Math.cos(a) * len / steps; py += Math.sin(a) * len / steps; }
    x.beginPath(); x.moveTo(pts[0][0], pts[0][1]); for (const p of pts) x.lineTo(p[0], p[1]); x.stroke();
    for (let i = 2; i < steps; i++) {
      const [qx, qy, qa] = pts[i], k = i / steps, ll = len * 0.17 * Math.sin(Math.PI * (0.15 + k * 0.85)) * (0.8 + rnd() * 0.3);
      for (const side of [-1, 1]) {
        const la = qa + side * (1.05 - k * 0.25) + bend * 0.05;
        x.save(); x.translate(qx, qy); x.rotate(la);
        x.fillStyle = col; x.beginPath(); x.ellipse(ll / 2, 0, ll / 2, ll * 0.13, 0.08 * side, 0, Math.PI * 2); x.fill();
        // Light catches the upper edge of some leaflets; others sit a shade darker.
        const r = rnd();
        x.fillStyle = r < 0.45 ? 'rgba(170,205,110,0.22)' : 'rgba(0,0,0,0.18)';
        x.beginPath(); x.ellipse(ll / 2, -ll * 0.04, ll * 0.45, ll * 0.06, 0.08 * side, 0, Math.PI * 2); x.fill();
        x.restore();
      }
    }
  }
  function leaf(x, cx, cy, ang, L, col, vein) {
    x.save(); x.translate(cx, cy); x.rotate(ang);
    x.fillStyle = col; x.beginPath(); x.moveTo(0, 0);
    x.bezierCurveTo(L * 0.3, -L * 0.42, L * 0.8, -L * 0.3, L, 0); x.bezierCurveTo(L * 0.8, L * 0.3, L * 0.3, L * 0.42, 0, 0); x.fill();
    x.strokeStyle = vein; x.lineWidth = Math.max(1, L * 0.02); x.beginPath(); x.moveTo(0, 0); x.lineTo(L * 0.95, 0); x.stroke();
    x.restore();
  }
  async function paintForeground(gen, w, h, rnd) {
    const pad = Math.round(40 * W.L.sc), c = W.makeCanvas(w + pad * 2, h), x = c.getContext('2d'), sc = W.L.sc;
    x.translate(pad, 0);
    const greens = ['#1d2e12', '#24391a', '#2f4a1d', '#3b5a22', '#18260f', '#45602a', '#2c4419'];
    const G = () => greens[(rnd() * greens.length) | 0];
    // Hanging vines from the canopy, with small leaves.
    for (let i = 0; i < 16; i++) {
      const vx = (i < 9 ? rnd() * 0.3 : 0.55 + rnd() * 0.45) * w, len = h * (0.15 + rnd() * 0.5), sway = (rnd() - 0.5) * 60 * sc;
      x.strokeStyle = '#2a2a18'; x.lineWidth = (1 + rnd() * 2) * sc;
      x.beginPath(); x.moveTo(vx, -5); x.quadraticCurveTo(vx + sway, len * 0.5, vx + sway * 0.4, len); x.stroke();
      for (let k = 0; k < len / (14 * sc); k++) {
        const t = k / (len / (14 * sc)), lx = vx + sway * 2 * t * (1 - t) + sway * 0.4 * t * t, ly = len * t;
        leaf(x, lx, ly, Math.PI * (0.35 + rnd() * 0.3) + (k % 2 ? 0.9 : -0.9), (6 + rnd() * 9) * sc, G(), 'rgba(0,0,0,0.25)');
      }
      await W.step(gen);
    }
    // Canopy edge across the top corners.
    for (let i = 0; i < 260; i++) {
      const side = rnd() < 0.62 ? rnd() * 0.42 : 0.7 + rnd() * 0.3, lx = side * w, ly = Math.pow(rnd(), 2.2) * h * 0.18 - 10 * sc;
      leaf(x, lx, ly, rnd() * Math.PI * 2, (18 + rnd() * 34) * sc, G(), 'rgba(0,0,0,0.3)');
    }
    await W.step(gen);
    // Ferns and broad leaves along the bottom, densest in the corners.
    for (let i = 0; i < 46; i++) {
      const u = rnd(), corner = u < 0.45 ? rnd() * 0.3 : u < 0.8 ? 0.72 + rnd() * 0.28 : 0.3 + rnd() * 0.42;
      const bx = corner * w, by = h + 20 * sc, inMid = corner > 0.3 && corner < 0.72;
      const len = (inMid ? 110 + rnd() * 90 : 180 + rnd() * 260) * sc, ang = -Math.PI / 2 + (rnd() - 0.5) * 1.6;
      frond(x, rnd, bx, by, ang, len, (rnd() - 0.5) * 1.6 + (ang > -Math.PI / 2 ? 0.7 : -0.7), G());
      if (rnd() < 0.35) leaf(x, bx, by, ang, len * 0.6, G(), 'rgba(160,190,120,0.35)');
      if (i % 6 === 0) await W.step(gen);
    }
    // Darken toward the very bottom: these are the nearest, least lit plants.
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-atop';
    const g = x.createLinearGradient(0, h * 0.6, 0, h); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.45)');
    x.fillStyle = g; x.fillRect(0, 0, c.width, h); x.globalCompositeOperation = 'source-over';
    W.persist(c);
    return { c, pad };
  }

  async function init(gen) {
    const { bw: w, bh: h } = W.L, rnd = W.rng(W.S.seed * 13 + 5);
    N = W.Noise(W.S.seed + 11);
    key = '';
    fog = makeFog(w, h); await W.step(gen);
    shafts = makeShafts(w, h, rnd); await W.step(gen);
    fgAlb = await paintForeground(gen, w, h, rnd);
    fgLit = W.makeCanvas(fgAlb.c.width, fgAlb.c.height);
    // Ripple highlights: short horizontal glints, tiled; masked to the water every frame.
    ripple = W.makeCanvas(256, 128);
    const r = ripple.getContext('2d');
    for (let i = 0; i < 240; i++) { r.fillStyle = `rgba(255,255,255,${0.15 + rnd() * 0.5})`; r.fillRect(rnd() * 256, rnd() * 128, 3 + rnd() * 14, 1); }
    W.persist(ripple);
    waterTmp = W.makeCanvas(W.Head.out.water.width, W.Head.out.water.height);
    const R = () => rnd();
    motes = Array.from({ length: 90 }, () => ({ x: R() * w, y: R() * h, vx: (R() - 0.5) * 6, vy: (R() - 0.3) * 4, s: 0.6 + R() * 1.6, ph: R() * 6 }));
    leaves = Array.from({ length: 14 }, () => ({ x: R() * w, y: R() * h, vy: 14 + R() * 22, s: 3 + R() * 5, ph: R() * 6, spin: 1 + R() * 3, c: R() < 0.5 ? '#6b5a2a' : '#4d5a24' }));
    flies = Array.from({ length: 45 }, () => ({ x: R() * w, y: h * (0.45 + R() * 0.5), ph: R() * 20, sp: 0.3 + R() * 0.6, r: 0.6 + R() }));
    rain = Array.from({ length: 420 }, () => ({ x: R() * w, y: R() * h, z: 0.3 + R() * 0.7 }));
  }

  function relight(env) {
    light = lighting(env);
    W.Head.relight(light.sun, light.amb, light.fog);
    // Foreground plants: mostly in shade, lit by the sky light, a touch of fog in daylight.
    const f = fgLit.getContext('2d'), k = gam(W.mix(W.scale(light.amb, 0.9), light.sun, 0.12));
    f.globalCompositeOperation = 'copy'; f.drawImage(fgAlb.c, 0, 0);
    f.globalCompositeOperation = 'multiply'; f.fillStyle = W.rgb(W.scale(k, 1.25)); f.fillRect(0, 0, fgLit.width, fgLit.height);
    f.globalCompositeOperation = 'destination-in'; f.drawImage(fgAlb.c, 0, 0);
    f.globalCompositeOperation = 'source-over'; W.persist(fgLit);
  }

  // ---- per frame ---------------------------------------------------------------------------------------
  function drawSky(ctx, w, h, env) {
    const L = light, top = W.scale(L.fogS, 0.82), mid = L.fogS, glow = W.mix(L.fogS, [255, 250, 235], 0.35 * L.day * (1 - env.gloom));
    const g = ctx.createLinearGradient(0, 0, 0, h * 0.62);
    g.addColorStop(0, W.rgb(top)); g.addColorStop(1, W.rgb(mid));
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    // The bright gap in the canopy, upper right, where the light comes from.
    const r = ctx.createRadialGradient(w * 0.82, h * 0.12, 0, w * 0.82, h * 0.12, w * 0.45);
    r.addColorStop(0, W.rgb(glow, 0.9)); r.addColorStop(1, W.rgb(glow, 0));
    ctx.fillStyle = r; ctx.fillRect(0, 0, w, h);
    if (env.night > 0.5 && L.moon > 0.05) {
      const m = ctx.createRadialGradient(w * 0.8, h * 0.1, 0, w * 0.8, h * 0.1, w * 0.3);
      m.addColorStop(0, `rgba(150,170,220,${0.25 * L.moon})`); m.addColorStop(1, 'rgba(150,170,220,0)');
      ctx.fillStyle = m; ctx.fillRect(0, 0, w, h);
    }
  }

  function eyeAt(s) {
    const H = W.Head.out, [ex, ey] = H.eyePx, r = H.eyeR;
    let dx = 0, dy = 0;
    if (W.S.eyefollow && performance.now() - W.mouse.at < 20000 && W.mouse.x >= 0) {
      const mx = W.mouse.x - s.x - ex, my = W.mouse.y - ey, d = Math.hypot(mx, my) || 1, k = Math.min(1, d / (W.L.bh * 0.4));
      dx = mx / d * r * 0.32 * k; dy = my / d * r * 0.25 * k;
    }
    eyeAt.cur = eyeAt.cur || [0, 0];
    eyeAt.cur[0] += (dx - eyeAt.cur[0]) * 0.08; eyeAt.cur[1] += (dy - eyeAt.cur[1]) * 0.08;
    return [ex + eyeAt.cur[0], ey + eyeAt.cur[1], r];
  }
  W.eyeAt = eyeAt;

  function drawEye(ctx, s, glow) {
    const [x, y, r] = eyeAt(s);
    ctx.globalCompositeOperation = 'lighter';
    const halo = ctx.createRadialGradient(x, y, 0, x, y, r * 6);
    halo.addColorStop(0, `rgba(255,150,40,${0.35 * glow})`); halo.addColorStop(0.3, `rgba(255,110,20,${0.12 * glow})`); halo.addColorStop(1, 'rgba(255,90,10,0)');
    ctx.fillStyle = halo; ctx.fillRect(x - r * 6, y - r * 6, r * 12, r * 12);
    const core = ctx.createRadialGradient(x, y, 0, x, y, r);
    core.addColorStop(0, `rgba(255,240,190,${Math.min(1, glow)})`); core.addColorStop(0.35, `rgba(255,170,60,${0.9 * Math.min(1, glow)})`);
    core.addColorStop(0.8, `rgba(200,80,10,${0.6 * glow})`); core.addColorStop(1, 'rgba(120,40,0,0)');
    ctx.fillStyle = core; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    // Pupil ring.
    ctx.strokeStyle = 'rgba(60,20,0,0.55)'; ctx.lineWidth = Math.max(1, r * 0.12);
    ctx.beginPath(); ctx.arc(x, y, r * 0.45, 0, Math.PI * 2); ctx.stroke();
  }

  function draw(ctx, cv, env, t, dt, s) {
    const H = W.Head.out, w = s.w, h = W.L.h, sc = W.L.sc, S = W.S;
    if (!H.ok) { W.drawLoadError(ctx, w, h, H.error); return; }
    const k = lightKey(env);
    relightWait -= dt;
    if (!light || (k !== key && relightWait <= 0) || !H.key) { key = k; relightWait = 0.5; relight(env); H.key = k; }
    const L = light, ox = (w - W.L.bw) / 2;
    drawSky(ctx, w, h, env);
    ctx.save(); ctx.translate(ox, 0);
    const bw = W.L.bw;
    // Far layer, slightly oversized so parallax never shows its edge.
    const fx = W.parX(10 * sc);
    ctx.drawImage(H.farLit, -bw * 0.01 + fx, -h * 0.01, bw * 1.02, h * 1.02);
    // Fog drifting between the pillars and the head.
    const mist = { clear: 0.35, mist: 0.75, rain: 0.6 }[env.weather] * (env.morning ? 1.25 : 1);
    ctx.save(); ctx.filter = 'none';
    drawFogTinted(ctx, bw, h * 0.32, h * 0.38, mist * 0.55, 9 * sc, t, L.fogS);
    if (S.shafts && L.day > 0.05) {
      const a = L.day * (1 - env.gloom * 0.9) * (0.55 + 0.15 * Math.sin(t * 0.3)) * (env.weather === 'clear' ? 1 : 0.7);
      ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = Math.min(1, a);
      ctx.drawImage(shafts, fx * 0.5, 0, bw, h);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
    // Near layer: the head, rocks, roots and stream.
    ctx.drawImage(H.nearLit, 0, 0, bw, h);
    // Water shimmer, masked to the stream.
    const wt = waterTmp.getContext('2d'), ww = waterTmp.width, wh = waterTmp.height;
    wt.globalCompositeOperation = 'copy';
    const rx = (t * 6) % 256;
    wt.fillStyle = wt.createPattern(ripple, 'repeat');
    wt.save(); wt.translate(-rx, (t * 2) % 128); wt.fillRect(rx, -128, ww + 256, wh + 256); wt.restore();
    wt.globalCompositeOperation = 'destination-in'; wt.drawImage(H.water, 0, 0);
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.12 + 0.3 * L.day * (1 - env.gloom * 0.6) + 0.05;
    ctx.drawImage(waterTmp, 0, 0, bw, h);
    // The eye lights its socket and cheek, then the iris itself.
    const glow = W.Pulse.glow * (0.75 + env.night * 0.5);
    ctx.globalAlpha = Math.min(1, glow * 0.9); ctx.drawImage(H.eye, 0, 0, bw, h);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    drawEye(ctx, s, glow);
    // The far eye, mostly hidden behind the nose ridge: just a dim glow.
    const [fx2, fy2] = H.eye2Px, fr = H.eyeR * 0.8;
    ctx.globalCompositeOperation = 'lighter';
    const g2 = ctx.createRadialGradient(fx2, fy2, 0, fx2, fy2, fr * 2.5);
    g2.addColorStop(0, `rgba(255,150,50,${0.5 * Math.min(1, glow)})`); g2.addColorStop(1, 'rgba(255,90,10,0)');
    ctx.fillStyle = g2; ctx.fillRect(fx2 - fr * 3, fy2 - fr * 3, fr * 6, fr * 6);
    ctx.globalCompositeOperation = 'source-over';
    // Low mist over the ground in front.
    drawFogTinted(ctx, bw, h * 0.62, h * 0.3, mist * 0.3, -14 * sc, t + 50, L.fogS);
    ctx.restore();
    drawLife(ctx, env, t, dt, w, h, sc, L, s);
    // Foreground plants and canopy.
    ctx.drawImage(fgLit, -fgAlb.pad - W.parX(26 * sc) + ox, 0);
    if (env.weather === 'rain') drawRain(ctx, w, h, sc, dt, L);
  }

  // Fog strips tinted with the fog color: the white noise strip is drawn into a small scratch canvas, colored
  // there with source-atop, then stretched onto the scene.
  let fogTmp = null;
  function drawFogTinted(ctx, w, y0, hh, alpha, speed, t, col) {
    if (alpha < 0.01) return;
    if (!fogTmp) fogTmp = W.makeCanvas(1024, 128);
    const f = fogTmp.getContext('2d');
    f.globalCompositeOperation = 'copy';
    const off = ((t * speed / w * 512) % 512 + 512) % 512;
    f.drawImage(fog, -off, 0); f.globalCompositeOperation = 'source-over'; f.drawImage(fog, 512 - off, 0); f.drawImage(fog, 1024 - off, 0);
    f.globalCompositeOperation = 'source-atop'; f.fillStyle = W.rgb(col); f.fillRect(0, 0, 1024, 128);
    ctx.globalAlpha = W.clamp(alpha, 0, 1); ctx.drawImage(fogTmp, 0, 0, 512, 128, 0, y0, w, hh); ctx.globalAlpha = 1;
  }

  function drawLife(ctx, env, t, dt, w, h, sc, L, s) {
    const S = W.S, amt = W.clamp(S.particles, 0, 200) / 100;
    // Dust motes, visible in daylight, brightest in the light shafts on the right.
    const nm = Math.round(motes.length * Math.min(1, amt));
    if (L.day > 0.05 && nm) {
      ctx.fillStyle = '#fff8e0';
      for (let i = 0; i < nm; i++) {
        const m = motes[i];
        m.x += (m.vx + Math.sin(t * 0.5 + m.ph) * 4) * dt * sc; m.y += (m.vy + Math.cos(t * 0.4 + m.ph) * 3) * dt * sc;
        if (m.x < 0) m.x += w; if (m.x > w) m.x -= w; if (m.y < 0) m.y += h; if (m.y > h) m.y -= h;
        const inShaft = W.smooth(0.25, 0.75, m.x / w) * W.smooth(0.9, 0.2, m.y / h);
        ctx.globalAlpha = L.day * (0.12 + 0.6 * inShaft) * (0.5 + 0.5 * Math.sin(t * 2 + m.ph));
        ctx.fillRect(m.x, m.y, m.s * sc, m.s * sc);
      }
      ctx.globalAlpha = 1;
    }
    // Falling leaves.
    const nl = Math.round(leaves.length * Math.min(1.5, amt));
    for (let i = 0; i < Math.min(nl, leaves.length); i++) {
      const f = leaves[i];
      f.y += f.vy * dt * sc; f.x += Math.sin(t * 1.3 + f.ph) * 22 * dt * sc;
      if (f.y > h + 20) { f.y = -20; f.x = Math.random() * w; }
      ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(t * f.spin + f.ph); ctx.scale(1, Math.abs(Math.sin(t * f.spin * 1.3 + f.ph)) + 0.15);
      ctx.fillStyle = f.c; ctx.globalAlpha = 0.6 + L.day * 0.4;
      ctx.beginPath(); ctx.ellipse(0, 0, f.s * sc, f.s * 0.45 * sc, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    ctx.globalAlpha = 1;
    // Fireflies at dusk and night (not in heavy rain).
    if (S.fireflies && env.night > 0.2 && env.weather !== 'rain') {
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#d8ff70';
      const nf = Math.round(flies.length * Math.min(1.5, amt));
      for (let i = 0; i < Math.min(nf, flies.length); i++) {
        const f = flies[i], blink = Math.max(0, Math.sin(t * f.sp * 2 + f.ph)) ** 6;
        if (blink < 0.02) continue;
        const x = f.x + Math.sin(t * 0.21 * f.sp + f.ph) * 60 * sc, y = f.y + Math.sin(t * 0.33 * f.sp + f.ph * 2) * 25 * sc;
        ctx.globalAlpha = blink * env.night * 0.25; ctx.beginPath(); ctx.arc(x, y, 7 * sc * f.r, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = blink * env.night; ctx.beginPath(); ctx.arc(x, y, 1.6 * sc * f.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    // Birds cross the bright gap by day; on Halloween nights, bats circle instead.
    if (S.wildlife) {
      nextFlock -= dt;
      const bats = env.night > 0.6 && env.season.halloween;
      if (!flock && nextFlock <= 0 && (L.day > 0.3 || bats)) {
        const n = bats ? 5 : 3 + (Math.random() * 4 | 0);
        flock = { bats, t: 0, dur: bats ? 14 : 9, y: h * (0.08 + Math.random() * 0.2), birds: Array.from({ length: n }, (_, i) => ({ dx: -i * 26 * sc + Math.random() * 10, dy: (i % 2 ? 1 : -1) * i * 9 * sc, ph: Math.random() * 6 })) };
      }
      if (flock) {
        flock.t += dt;
        const k = flock.t / flock.dur;
        ctx.strokeStyle = flock.bats ? '#0b0a0c' : 'rgba(40,40,36,0.75)'; ctx.lineWidth = 1.6 * sc;
        for (const b of flock.birds) {
          const x = flock.bats ? w * (0.5 + 0.35 * Math.sin(k * 6 + b.ph)) : w * (1.05 - k * 0.8) + b.dx;
          const y = flock.y + b.dy + (flock.bats ? Math.sin(k * 9 + b.ph) * 40 * sc : Math.sin(k * 8 + b.ph) * 6 * sc);
          const flap = Math.sin(t * (flock.bats ? 22 : 11) + b.ph) * 4 * sc, sz = (flock.bats ? 7 : 6) * sc;
          ctx.beginPath(); ctx.moveTo(x - sz, y - flap); ctx.quadraticCurveTo(x - sz * 0.4, y - flap * 0.3, x, y); ctx.quadraticCurveTo(x + sz * 0.4, y - flap * 0.3, x + sz, y - flap); ctx.stroke();
        }
        if (k >= 1) { flock = null; nextFlock = 25 + Math.random() * 50; }
      }
    }
  }

  function drawRain(ctx, w, h, sc, dt, L) {
    ctx.strokeStyle = W.rgb(W.mix(L.fogS, [255, 255, 255], 0.3)); ctx.lineWidth = 1 * sc;
    const n = Math.round(rain.length * Math.min(1.5, W.S.particles / 100));
    ctx.beginPath();
    for (let i = 0; i < Math.min(n, rain.length); i++) {
      const r = rain[i], sp = (900 + r.z * 900) * sc;
      r.y += sp * dt; r.x -= sp * 0.08 * dt;
      if (r.y > h) { r.y -= h + 40; r.x = Math.random() * w * 1.1; }
      const len = (10 + r.z * 18) * sc; ctx.moveTo(r.x, r.y); ctx.lineTo(r.x + len * 0.08, r.y - len);
    }
    ctx.globalAlpha = 0.18 + L.day * 0.12; ctx.stroke(); ctx.globalAlpha = 1;
  }

  return { init, draw, lighting };
})();
