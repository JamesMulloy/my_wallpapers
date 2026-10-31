// Mountains, forest and shore in parallax layers. Each layer keeps an "albedo" canvas painted in daylight
// colors for the current season (repainted only when the foliage changes, every few days), and a lit copy
// made with a few full-canvas composites (multiply by the light color, then haze) when the light changes.
W.Land = (() => {
  const DEFS = [
    { pm: 0.005, H: 0.64, haze: 0.55, backlit: 0.25 }, // far snowy peaks
    { pm: 0.012, H: 0.44, haze: 0.32, backlit: 0.5 },  // forested hills
    { pm: 0.024, H: 0.3, haze: 0.12, backlit: 0.75 },  // treeline + cabin on the far shore
    { pm: 0.05, H: 1, haze: 0, backlit: 0.85 }         // foreground bank, drawn after the water
  ];
  const AUTUMN = [[196, 52, 32], [222, 118, 32], [232, 188, 52], [205, 80, 40], [160, 98, 48], [240, 160, 40]];
  let layers = [], u = 1, folKey = '', relightIdx = 0, cabin = null, smoke = [], deer = [], nextDeer = 8;

  // 1D midpoint displacement, normalized to 0..1.
  function ridge(rnd, n, rough) {
    const a = new Float32Array(n + 1); a[0] = rnd(); a[n] = rnd();
    for (let step = n, amp = 1; step > 1; step >>= 1, amp *= rough) {
      const half = step >> 1;
      for (let i = half; i < n; i += step) a[i] = (a[i - half] + a[i + half]) / 2 + (rnd() - 0.5) * amp;
    }
    let lo = Infinity, hi = -Infinity; for (const v of a) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    return a.map(v => (v - lo) / (hi - lo));
  }
  const sample = (arr, f) => { const x = W.clamp(f, 0, 1) * (arr.length - 1), i = Math.floor(x), k = x - i; return arr[i] * (1 - k) + arr[Math.min(i + 1, arr.length - 1)] * k; };

  function newTree(rnd, kind, x, base, h) {
    return {
      kind, x, base, h, w: h * (kind === 'conifer' ? 0.38 : 0.7) * (0.8 + rnd() * 0.4), seed: (rnd() * 1e9) | 0,
      v: rnd(), turn: rnd(), drop: rnd(), bloom: kind !== 'conifer' && rnd() < 0.25,
      bloomCol: rnd() < 0.6 ? [248, 190, 210] : [250, 245, 240], autumnCol: AUTUMN[(rnd() * AUTUMN.length) | 0]
    };
  }

  function leafColor(t, fol) {
    let c = W.mix([48, 92, 40], [102, 146, 56], t.v);
    c = W.mix(c, [150, 200, 92], fol.fresh * 0.75);
    c = W.mix(c, t.autumnCol, W.smooth(t.turn * 0.45, t.turn * 0.45 + 0.55, fol.autumn));
    if (t.bloom) c = W.mix(c, t.bloomCol, fol.blossom);
    return c;
  }
  const leafAmount = (t, fol) => W.smooth(t.drop * 0.35, t.drop * 0.35 + 0.65, fol.leaves);
  const groundColor = fol => {
    let g = W.mix([86, 128, 52], [120, 168, 72], fol.fresh);
    g = W.mix(g, [138, 118, 64], fol.autumn * 0.8);
    return W.mix(g, [232, 238, 248], fol.snow);
  };

  function drawConifer(c, t, fol, simple) {
    const { x, base, h, w } = t, col = W.mix([30, 66, 44], [52, 92, 58], t.v);
    if (simple) {
      c.fillStyle = W.rgb(col); c.beginPath(); c.moveTo(x, base - h); c.lineTo(x + w / 2, base); c.lineTo(x - w / 2, base); c.fill();
      if (fol.snow > 0.2) { c.fillStyle = W.rgb([240, 244, 252], fol.snow); c.beginPath(); c.moveTo(x, base - h); c.lineTo(x + w * 0.16, base - h * 0.62); c.lineTo(x - w * 0.16, base - h * 0.62); c.fill(); }
      return;
    }
    c.fillStyle = '#3b2c22'; c.fillRect(x - w * 0.05, base - h * 0.18, w * 0.1, h * 0.18);
    const tiers = 4 + (t.v * 3 | 0);
    for (let i = 0; i < tiers; i++) {
      const k = i / tiers, ty = base - h * (0.12 + k * 0.78), tw = w * (1 - k * 0.75) / 2, th = h * (0.32 - k * 0.1);
      c.fillStyle = W.rgb(W.scale(col, 0.85 + k * 0.25));
      c.beginPath(); c.moveTo(x, ty - th); c.lineTo(x + tw, ty); c.lineTo(x - tw, ty); c.fill();
      if (fol.snow > 0.1) {
        c.fillStyle = W.rgb([242, 246, 252], fol.snow * 0.95);
        c.beginPath(); c.moveTo(x, ty - th); c.lineTo(x + tw * 0.75, ty - th * 0.25); c.lineTo(x, ty - th * 0.45); c.lineTo(x - tw * 0.75, ty - th * 0.25); c.fill();
      }
    }
  }

  function drawDeciduous(c, t, fol, depth) {
    const rnd = W.rng(t.seed), tips = [], birch = t.kind === 'birch';
    c.strokeStyle = birch ? '#ddd8cc' : '#44352a'; c.lineCap = 'round';
    const lean = (t.v - 0.5) * 0.2;
    const branch = (x, y, a, len, wd, d) => {
      const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
      c.lineWidth = Math.max(0.6, wd); c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke();
      if (d > 0) {
        if (d <= depth - 2) tips.push([x2, y2]);
        const n = 2 + (rnd() < 0.45 ? 1 : 0); for (let i = 0; i < n; i++) branch(x2, y2, a + (rnd() - 0.5) * 1.15, len * (0.6 + rnd() * 0.18), wd * 0.62, d - 1);
      } else tips.push([x2, y2]);
    };
    branch(t.x, t.base, -Math.PI / 2 + lean, t.h * 0.36, t.w * 0.07, depth);
    const lk = leafAmount(t, fol), snowy = fol.snow > 0.25 && lk < 0.3;
    if (snowy) { c.fillStyle = W.rgb([245, 248, 255], fol.snow * 0.8); for (const [x, y] of tips) c.fillRect(x - t.w * 0.03, y - 1, t.w * 0.06, 1.5 * u); }
    if (lk <= 0.02) return;
    const col = leafColor(t, fol), r0 = t.w * (depth >= 4 ? 0.1 : 0.2);
    for (const pass of [0, 1]) {
      for (const [x, y] of tips) {
        const keep = rnd(), rr = r0 * (0.7 + rnd() * 0.6), jx = (rnd() - 0.5) * r0, jy = (rnd() - 0.5) * r0;
        if (keep > lk * 1.05) continue;
        c.fillStyle = W.rgb(W.scale(col, pass ? 0.95 + rnd() * 0.3 : 0.62));
        c.beginPath(); c.arc(x + jx, y + jy + (pass ? 0 : rr * 0.35), rr * (pass ? 0.85 : 1), 0, 7); c.fill();
      }
    }
  }

  function drawTree(c, t, fol, detail) {
    if (t.kind === 'conifer') drawConifer(c, t, fol, detail === 0);
    else if (detail === 0) { // tiny distant broadleaf: a dot of color on a stick, or bare twigs
      const lk = leafAmount(t, fol);
      c.fillStyle = '#4a3c30'; c.fillRect(t.x - 0.5, t.base - t.h * 0.4, 1, t.h * 0.4);
      c.fillStyle = W.rgb(W.mix([105, 92, 84], leafColor(t, fol), lk), 0.55 + lk * 0.45);
      c.beginPath(); c.ellipse(t.x, t.base - t.h * 0.62, t.w * 0.4, t.h * 0.38, 0, 0, 7); c.fill();
    } else drawDeciduous(c, t, fol, detail);
  }

  // ---- layer generation ----
  function makeLayer(def, li) {
    const { w, h, hz } = W.L, px = def.pm * w * 2, cw = Math.ceil(w + px * 2);
    const H = li === 3 ? h : Math.ceil(hz * def.H);
    const L = { def, li, px, H, cw, trees: [], key: '' };
    L.alb = W.makeCanvas(cw, H); L.lit = W.makeCanvas(cw, H);
    return L;
  }

  function init() {
    const { w, h, hz } = W.L, rnd = W.rng(W.S.seed + 101);
    u = h / 1080;
    layers = DEFS.map(makeLayer);
    const [L0, L1, L2, L3] = layers;
    L0.ridge = ridge(rnd, 256, 0.62);
    L0.ridge2 = ridge(rnd, 256, 0.6);
    L1.ridge = ridge(rnd, 128, 0.45);
    // Hills: a carpet of tiny trees, broadleaf patches where a slow noise says so.
    const patch = ridge(rnd, 64, 0.6);
    for (let x = -10; x < L1.cw + 10; x += 2.6 * u) {
      const top = L1.H * (1 - (0.35 + 0.55 * sample(L1.ridge, x / L1.cw)));
      for (let k = 0; k < 2; k++) {
        const y = top + Math.pow(rnd(), 0.8) * (L1.H - top) + 3 * u, s = (5 + rnd() * 6) * u * (0.7 + 0.5 * (y / L1.H));
        L1.trees.push(newTree(rnd, sample(patch, x / L1.cw) > 0.55 && rnd() < 0.75 ? 'broad' : 'conifer', x + rnd() * 3 * u, y, s));
      }
    }
    L1.trees.sort((a, b) => a.base - b.base);
    // Far-shore treeline with a clearing for the cabin.
    const cabX = L2.px + w * 0.66;
    cabin = { x: cabX, y: L2.H - 2 * u, w: 46 * u, h: 26 * u };
    for (let x = -20 * u; x < L2.cw + 20 * u; x += (7 + rnd() * 14) * u) {
      if (Math.abs(x - cabX) < 50 * u) continue;
      const r = rnd(), kind = r < 0.45 ? 'conifer' : r < 0.55 ? 'birch' : 'broad';
      L2.trees.push(newTree(rnd, kind, x, L2.H - rnd() * 4 * u, L2.H * (0.3 + rnd() * 0.55)));
    }
    L2.trees.sort((a, b) => a.base - b.base || a.h - b.h);
    // Foreground: two grassy banks, a big broadleaf on the right edge, birches and a spruce on the left.
    L3.banks = [
      [[-L3.px, h], [-L3.px, h * 0.83], [w * 0.12, h * 0.86], [w * 0.27, h * 0.95], [w * 0.36, h + 2]],
      [[w * 0.6, h + 2], [w * 0.74, h * 0.91], [w * 0.88, h * 0.84], [w + L3.px, h * 0.8], [w + L3.px, h]]
    ].map(b => b.map(([x, y]) => [x + L3.px, y]));
    L3.trees.push(newTree(rnd, 'broad', w * 0.95 + L3.px, h * 0.86, h * 0.92));
    L3.trees.push(Object.assign(newTree(rnd, 'birch', w * 0.07 + L3.px, h * 0.87, h * 0.5), { w: h * 0.22 }));
    L3.trees.push(Object.assign(newTree(rnd, 'birch', w * 0.11 + L3.px, h * 0.88, h * 0.4), { w: h * 0.2 }));
    L3.trees.push(newTree(rnd, 'conifer', w * 0.02 + L3.px, h * 0.86, h * 0.42));
    L3.blades = Array.from({ length: 900 }, () => {
      const b = L3.banks[rnd() < 0.45 ? 0 : 1], i = (rnd() * (b.length - 2) | 0) + 1, k = rnd();
      const [x0, y0] = b[i], [x1, y1] = b[i + 1 < b.length ? i + 1 : i];
      return { x: W.lerp(x0, x1, k), y: W.lerp(y0, y1, k) + rnd() * 30 * u, l: (8 + rnd() * 26) * u, a: (rnd() - 0.5) * 0.6, v: rnd(), f: rnd() };
    });
    L3.reeds = Array.from({ length: 40 }, () => ({ x: (rnd() < 0.5 ? W.lerp(w * 0.22, w * 0.34, rnd()) : W.lerp(w * 0.6, w * 0.72, rnd())) + L3.px, h: (50 + rnd() * 80) * u, a: (rnd() - 0.5) * 0.15, cat: rnd() < 0.5 }));
    L3.rocks = Array.from({ length: 7 }, () => ({ x: (rnd() < 0.5 ? rnd() * w * 0.3 : w * 0.66 + rnd() * w * 0.3) + L3.px, y: h * (0.9 + rnd() * 0.1), r: (10 + rnd() * 26) * u }));
    folKey = ''; smoke = []; deer = [];
  }

  // ---- albedo painting (season dependent) ----
  function paintMountains(L, fol) {
    const c = L.alb.getContext('2d'), { cw, H } = L;
    const rangeAt = (arr, base, amp, x) => H - (base + amp * sample(arr, x / cw)) * H;
    // Back range (paler), then front range with snow caps.
    for (const [arr, base, amp, col] of [[L.ridge2, 0.42, 0.42, [128, 138, 160]], [L.ridge, 0.1, 0.78, [96, 104, 124]]]) {
      const pts = []; for (let x = 0; x <= cw; x += 6 * u) pts.push([x, rangeAt(arr, base, amp, x)]);
      c.save(); c.beginPath(); c.moveTo(0, H); pts.forEach(([x, y]) => c.lineTo(x, y)); c.lineTo(cw, H); c.closePath();
      const g = c.createLinearGradient(0, H * 0.1, 0, H);
      g.addColorStop(0, W.rgb(W.scale(col, 1.08))); g.addColorStop(1, W.rgb(W.scale(col, 0.78)));
      c.fillStyle = g; c.fill(); c.clip();
      // Snow: always on the highest peaks, reaching far lower in winter.
      const cover = 0.16 + fol.snow * 0.5, line = H * (0.42 + fol.snow * 0.38);
      c.fillStyle = 'rgba(244,247,252,0.96)'; c.beginPath();
      pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
      for (let i = pts.length - 1; i >= 0; i--) {
        const [x, y] = pts[i], depth = Math.max(0, (line - y)) * cover * (0.7 + 0.6 * Math.abs(Math.sin(x * 0.013) * Math.cos(x * 0.0071)));
        c.lineTo(x, y + depth);
      }
      c.fill();
      // Rocky shading streaks
      c.restore();
    }
  }

  function paintHills(L, fol) {
    const c = L.alb.getContext('2d'), { cw, H } = L;
    c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= cw; x += 4 * u) c.lineTo(x, H * (1 - (0.35 + 0.55 * sample(L.ridge, x / cw))) + 4 * u);
    c.lineTo(cw, H); c.closePath();
    c.fillStyle = W.rgb(W.mix(W.mix([40, 66, 46], [88, 80, 56], fol.autumn * 0.4), [205, 212, 226], fol.snow * 0.85)); c.fill();
    for (const t of L.trees) drawTree(c, t, fol, 0);
  }

  function paintTreeline(L, fol) {
    const c = L.alb.getContext('2d'), { cw, H } = L;
    c.fillStyle = W.rgb(W.scale(groundColor(fol), 0.8)); c.fillRect(0, H - 6 * u, cw, 6 * u);
    for (const t of L.trees) drawTree(c, t, fol, t.kind === 'conifer' ? 1 : 3);
    // Log cabin with a chimney; snow on the roof in winter.
    const { x, y, w, h } = cabin;
    c.fillStyle = '#6b4a34'; c.fillRect(x - w / 2, y - h, w, h);
    c.strokeStyle = 'rgba(40,25,15,0.5)'; c.lineWidth = u;
    for (let k = 1; k < 6; k++) { c.beginPath(); c.moveTo(x - w / 2, y - h * k / 6); c.lineTo(x + w / 2, y - h * k / 6); c.stroke(); }
    c.fillStyle = '#5a5552'; c.fillRect(x + w * 0.22, y - h * 1.75, w * 0.12, h * 0.6);
    c.fillStyle = W.rgb(W.mix([70, 48, 40], [240, 244, 250], fol.snow));
    c.beginPath(); c.moveTo(x - w * 0.62, y - h); c.lineTo(x, y - h * 1.7); c.lineTo(x + w * 0.62, y - h); c.fill();
    c.fillStyle = '#2a2622'; c.fillRect(x - w * 0.3, y - h * 0.62, w * 0.18, h * 0.3); c.fillRect(x + w * 0.08, y - h * 0.62, w * 0.18, h * 0.3); c.fillRect(x - w * 0.06, y - h * 0.7, w * 0.11, h * 0.7);
  }

  function paintForeground(L, fol) {
    const c = L.alb.getContext('2d'), g = groundColor(fol);
    for (const b of L.banks) {
      c.beginPath(); b.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath();
      const gr = c.createLinearGradient(0, W.L.h * 0.8, 0, W.L.h);
      gr.addColorStop(0, W.rgb(g)); gr.addColorStop(1, W.rgb(W.scale(g, 0.7)));
      c.fillStyle = gr; c.fill();
    }
    for (const r of L.rocks) {
      c.fillStyle = '#6d6a66'; c.beginPath(); c.ellipse(r.x, r.y, r.r, r.r * 0.6, 0, Math.PI, 0); c.fill();
      if (fol.snow > 0.2) { c.fillStyle = W.rgb([244, 247, 252], fol.snow); c.beginPath(); c.ellipse(r.x, r.y - r.r * 0.45, r.r * 0.8, r.r * 0.2, 0, Math.PI, 0); c.fill(); }
    }
    // Reeds and cattails at the water's edge; brown and broken in winter.
    for (const r of L.reeds) {
      const dry = W.mix([90, 130, 60], [150, 120, 70], Math.max(fol.autumn, fol.snow));
      c.strokeStyle = W.rgb(dry); c.lineWidth = 2 * u; c.beginPath(); c.moveTo(r.x, W.L.h); const tx = r.x + Math.sin(r.a) * r.h, ty = W.L.h - r.h * (1 - fol.snow * 0.4);
      c.quadraticCurveTo(r.x, (W.L.h + ty) / 2, tx, ty); c.stroke();
      if (r.cat && fol.snow < 0.6) { c.fillStyle = '#5a3a24'; c.beginPath(); c.ellipse(tx, ty + 10 * u, 3 * u, 9 * u, r.a, 0, 7); c.fill(); }
    }
    // Grass: green in summer, golden in autumn, mostly buried in winter. Spring and summer add wildflowers.
    for (const b of L.blades) {
      if (fol.snow > 0.5 && b.v > 0.35) continue;
      let col = W.mix([60, 110, 40], [130, 175, 70], b.v);
      col = W.mix(col, [175, 150, 80], fol.autumn * 0.85 + fol.snow * 0.5);
      c.strokeStyle = W.rgb(col); c.lineWidth = 1.4 * u;
      const tx = b.x + Math.sin(b.a) * b.l, ty = b.y - Math.cos(b.a) * b.l * (1 - fol.snow * 0.5);
      c.beginPath(); c.moveTo(b.x, b.y); c.quadraticCurveTo(b.x, (b.y + ty) / 2, tx, ty); c.stroke();
      const flowers = Math.max(fol.fresh, (1 - fol.autumn) * fol.leaves * 0.4) * (1 - fol.snow);
      if (b.f < flowers * 0.12) { c.fillStyle = ['#f4e04a', '#ffffff', '#b78ce8', '#f08ab0'][(b.f * 1000 | 0) % 4]; c.beginPath(); c.arc(tx, ty, 2.6 * u, 0, 7); c.fill(); }
    }
    for (const t of L.trees) drawTree(c, t, fol, t.kind === 'conifer' ? 1 : 5);
  }

  function paint(fol) {
    const fns = [paintMountains, paintHills, paintTreeline, paintForeground];
    layers.forEach((L, i) => { L.alb.getContext('2d').clearRect(0, 0, L.cw, L.H); fns[i](L, fol); W.persist(L.alb); L.key = ''; });
  }

  // ---- lighting ----
  function lightKey(env) {
    const k = v => Math.round(v * 40);
    return [k(env.sun.e), k(env.light), k(env.golden), k(env.night), k(env.gloom), k(env.moonLight || 0), env.morning, folKey].join('|');
  }

  function relight(L, env) {
    const c = L.lit.getContext('2d'), { cw, H, def } = L;
    const lightB = W.smooth(-0.1, 0.3, env.sun.e) * (1 - env.gloom * 0.35);
    const day = W.mix([255, 255, 255], W.mix(env.sunColor, [255, 190, 170], 0.3), env.golden * 0.7);
    const nite = W.scale([70, 88, 140], 0.3 + 0.35 * (env.moonLight || 0));
    let lc = W.scale(W.mix(nite, day, lightB), 1 - env.golden * 0.55 * def.backlit);
    lc = W.mix(lc, W.scale([200, 205, 215], lightB), env.gloom * 0.4);
    c.globalCompositeOperation = 'copy'; c.drawImage(L.alb, 0, 0);
    c.globalCompositeOperation = 'multiply'; c.fillStyle = W.rgb(lc); c.fillRect(0, 0, cw, H);
    c.globalCompositeOperation = 'destination-in'; c.drawImage(L.alb, 0, 0);
    c.globalCompositeOperation = 'source-atop';
    if (def.haze > 0) {
      // Distance haze, plus morning mist pooling over the water after a cool night.
      const mist = env.morning ? W.smooth(0.45, 0.02, env.sun.e) * W.smooth(-0.2, 0.0, env.sun.e) * 0.35 : 0;
      const hc = W.mix(env.sky.hor, env.sky.low, 0.3), a = def.haze * (0.3 + lightB * 0.7);
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, W.rgb(hc, a * 0.55)); g.addColorStop(0.7, W.rgb(hc, Math.min(0.92, a + mist * 0.5))); g.addColorStop(1, W.rgb(W.mix(hc, [235, 238, 245], mist), Math.min(0.95, a + mist)));
      c.fillStyle = g; c.fillRect(0, 0, cw, H);
    }
    if (env.golden > 0.05 && def.backlit < 0.8) { // warm rim of light along the tops when the sun is low
      const g = c.createLinearGradient(0, 0, 0, H * 0.5);
      g.addColorStop(0, W.rgb(env.sunColor, 0.25 * env.golden)); g.addColorStop(1, W.rgb(env.sunColor, 0));
      c.fillStyle = g; c.fillRect(0, 0, cw, H);
    }
    c.globalCompositeOperation = 'source-over';
  }

  function update(env) {
    if (env.foliage.key !== folKey) { folKey = env.foliage.key; paint(env.foliage); }
    const key = lightKey(env);
    if (layers.some(L => !L.key)) { for (const L of layers) if (!L.key) { relight(L, env); L.key = key; } return; }
    // One layer per frame so a light change never costs more than one frame's worth of compositing.
    for (let n = 0; n < layers.length; n++) {
      const L = layers[relightIdx = (relightIdx + 1) % layers.length];
      if (L.key !== key) { relight(L, env); L.key = key; break; }
    }
  }

  const offset = L => -L.px - W.parX(L.px / 2);

  // ---- per-frame life on the far shore ----
  function drawCabinLife(ctx, env, t, dt, ox, oy) {
    const { x, y, w, h } = cabin, home = env.h > 6 && env.h < 23.5 || W.season(env.date).xmas;
    if (env.night > 0.15 && home) {
      ctx.globalCompositeOperation = 'lighter';
      const flick = 0.85 + 0.15 * Math.sin(t * 7) * Math.sin(t * 3.1);
      ctx.fillStyle = `rgba(255,180,90,${env.night * flick})`;
      ctx.fillRect(ox + x - w * 0.3, oy + y - h * 0.62, w * 0.18, h * 0.3); ctx.fillRect(ox + x + w * 0.08, oy + y - h * 0.62, w * 0.18, h * 0.3);
      const r = w * 0.9, g = ctx.createRadialGradient(ox + x, oy + y - h * 0.5, 0, ox + x, oy + y - h * 0.5, r);
      g.addColorStop(0, `rgba(255,170,80,${0.3 * env.night})`); g.addColorStop(1, 'rgba(255,170,80,0)');
      ctx.fillStyle = g; ctx.fillRect(ox + x - r, oy + y - h * 0.5 - r, r * 2, r * 2);
      ctx.globalCompositeOperation = 'source-over';
    }
    // Chimney smoke whenever it's cold enough for a fire: evenings, nights and the colder half of the year.
    const fol = env.foliage, fire = home && (fol.snow > 0.1 || fol.autumn > 0.4 || env.h < 9 || env.h > 19);
    if (fire && Math.random() < dt * 4) smoke.push({ x: x + w * 0.28, y: y - h * 1.75, life: 0, max: 5 + Math.random() * 3, s: 0.6 + Math.random() * 0.5 });
    const col = W.mix([60, 62, 72], [220, 222, 228], env.light);
    smoke = smoke.filter(p => (p.life += dt) < p.max);
    for (const p of smoke) {
      const k = p.life / p.max;
      ctx.fillStyle = W.rgb(col, 0.22 * (1 - k) * Math.min(1, p.life * 2));
      ctx.beginPath(); ctx.arc(ox + p.x + p.life * 7 * u + Math.sin(p.life * 1.3 + p.s * 9) * 3 * u, oy + p.y - p.life * 12 * u, (3 + k * 14) * u * p.s, 0, 7); ctx.fill();
    }
  }

  function drawDeer(ctx, env, t, dt, L, ox, oy) {
    const dusk = env.golden > 0.08 || (env.light > 0.05 && env.light < 0.55);
    if (dusk && W.S.wildlife > 0 && (nextDeer -= dt) <= 0) {
      nextDeer = (20 + Math.random() * 40) * 60 / Math.max(10, W.S.wildlife);
      const dir = Math.random() < 0.5 ? 1 : -1, n = 1 + (Math.random() * 3 | 0);
      for (let i = 0; i < n; i++) deer.push({ x: (dir > 0 ? -30 : L.cw + 30) - dir * i * 26 * u, dir, buck: i === 0 && Math.random() < 0.5, ph: Math.random() * 7, graze: 0, next: 3 + Math.random() * 6 });
    }
    const col = W.rgb(W.mix([18, 16, 20], [92, 70, 52], env.light * (1 - env.golden * 0.6)));
    deer = deer.filter(d => d.x > -60 && d.x < L.cw + 60);
    for (const d of deer) {
      if ((d.next -= dt) <= 0) { d.graze = d.graze ? 0 : 2 + Math.random() * 3; d.next = d.graze || 4 + Math.random() * 6; }
      const moving = !d.graze;
      if (moving) d.x += d.dir * 9 * u * dt;
      const s = 0.9 * u, x = ox + d.x, y = oy + L.H - 3 * u, step = moving ? Math.sin(t * 6 + d.ph) * 2 * s : 0;
      ctx.save(); ctx.translate(x, y); ctx.scale(d.dir, 1);
      ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = 1.6 * s;
      ctx.beginPath(); ctx.ellipse(0, -14 * s, 10 * s, 4.5 * s, 0, 0, 7); ctx.fill();
      for (const [lx, sw] of [[-7, 1], [-5, -1], [6, -1], [8, 1]]) { ctx.beginPath(); ctx.moveTo(lx * s, -12 * s); ctx.lineTo(lx * s + step * sw, 0); ctx.stroke(); }
      const hx = 10 * s, hy = d.graze ? -4 * s : -26 * s;
      ctx.beginPath(); ctx.moveTo(7 * s, -16 * s); ctx.lineTo(hx, hy); ctx.lineWidth = 3 * s; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(hx + 2 * s, hy, 3.5 * s, 2 * s, 0.3, 0, 7); ctx.fill();
      if (d.buck) { ctx.lineWidth = s; ctx.beginPath(); ctx.moveTo(hx, hy - s); ctx.lineTo(hx - 2 * s, hy - 7 * s); ctx.lineTo(hx - 5 * s, hy - 9 * s); ctx.moveTo(hx - 2 * s, hy - 5 * s); ctx.lineTo(hx + 2 * s, hy - 9 * s); ctx.stroke(); }
      ctx.restore();
    }
  }

  function drawBack(ctx, env, t, dt) {
    update(env);
    const { hz } = W.L;
    for (let i = 0; i < 3; i++) {
      const L = layers[i], ox = offset(L), oy = hz - L.H + 1;
      ctx.drawImage(L.lit, ox, oy);
      if (i === 2) { drawCabinLife(ctx, env, t, dt, ox, oy); drawDeer(ctx, env, t, dt, L, ox, oy); }
    }
  }

  function drawFront(ctx, env) {
    const L = layers[3];
    ctx.drawImage(L.lit, offset(L), 0);
  }

  return { init, drawBack, drawFront };
})();
