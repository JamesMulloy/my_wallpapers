// The jungle screen. Three paintings are cached at build time, all inked in the head's 1920 x 1080 design
// coordinates (W.Head.out maps them onto the screen): the valley behind (W.Valley), the head and its overgrowth
// cut off at the waterline (W.Head, W.Growth.reclaim), and the framing foreground (W.Growth.frame). Each frame
// moves them apart with parallax, breaks the head's mirror image into rippling bands on the stream, adds mist,
// light shafts and wildlife, grades the picture for the time of day, then draws what glows above the grade.
W.Jungle = (() => {
  const WATER = 813;                          // design y of the waterline under the head
  const VALLEY_DEPTH = 12, FRONT_DEPTH = 30;  // parallax travel at 100% strength, in 1080p pixels
  const SHAFT_SRC = [1400, 0];                // design point the light shafts fan out from
  const FOG = [200, 212, 200];                // daylight mist; the grade colors it for the hour
  // Outlines from js/head.js that are inked over the optics: the visor lip and the nose bridge.
  const outside = d => { const p = new Path2D(); p.rect(-1e4, -1e4, 3e4, 3e4); p.addPath(new Path2D(d)); return p; };
  const OUT_VISOR = outside('M785 400L884 385 1026 375 1099 391 1157 435 1146 482 1063 503 934 508 868 536 824 500Z');
  const OUT_NOSE = outside('M1023 472L1088 459 1097 561 1118 661 1098 727 1042 752 984 681 1028 586Z');
  // Machined steps down the optic bore, outermost first, in design units. The emitter sits behind the last one.
  const BORE = [44, 39.5, 35.5, 31.5, 28, 25, 22, 19.5];
  // Stable 0..1 value per integer, for per-band and per-segment variation that must not flicker between frames.
  const hash = i => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

  // Lily rafts on the stream, in design units: pads [x, y, radius], drawn back to front; `shade` is how far the
  // bank's shadow dims them, and `lily` puts one flower on the raft. The water in front of the grille stays open.
  const RAFTS = [
    { shade: [0.8, 0.3], pads: [[270, 800, 9], [250, 801, 11], [290, 803, 12], [234, 805, 13], [316, 805, 10], [258, 810, 14],
      [283, 812, 13], [305, 812, 11], [330, 815, 10], [245, 817, 12], [272, 821, 15], [298, 824, 13], [322, 826, 11],
      [344, 830, 10], [336, 840, 12], [361, 841, 9], [379, 847, 10], [400, 851, 8], [420, 856, 6]],
      lily: [289, 818, 1.25, 'ivory'] },
    { shade: [0.45, 0.2], pads: [[716, 813, 8], [684, 815, 11], [701, 818, 14], [689, 825, 9], [710, 827, 7]] },
    { shade: [0.1, 0], pads: [[1126, 833, 5], [1093, 835, 11], [1111, 840, 8], [1100, 847, 6]], lily: [1095, 832, 1, 'coral'] }
  ];

  let valley = null, head = null, front = null, fgLit = null, spill = null, fog = null, shafts = null, fogTmp = null;
  let wl = 0, refl = null, contact = [], spillAt = [0, 0], shore = null, flySprite = null;
  const gaze = { at: -1, gen: -1, cur: [0, 0] };
  let ripples = [], rings = [], glints = [];
  let motes = [], leaves = [], flies = [], rain = [], flock = null, nextFlock = 8;
  let gradeKey = '', regradeWait = 0, N = null;

  // ---- build ------------------------------------------------------------------------------------------
  // A cache canvas inked in design coordinates; padX extends it past both screen edges for parallax.
  function paint(cw, ch, padX, ink) {
    const H = W.Head.out, S = H.scale, c = W.makeCanvas(cw, ch), x = c.getContext('2d');
    const ox = H.x + padX, oy = H.y;
    x.setTransform(S, 0, 0, S, ox, oy);
    ink(x, { left: -ox / S, top: -oy / S, right: (c.width - ox) / S, bottom: (c.height - oy) / S });
    x.setTransform(1, 0, 0, 1, 0, 0);
    W.persist(c);
    return c;
  }

  // Where the painted head meets the water, read once from a quarter-size copy: the layer's horizontal extent
  // and the runs along the waterline that touch it.
  function survey(bw) {
    const q = 4, sw = Math.ceil(bw / q), sh = Math.max(1, Math.ceil(wl / q));
    const x = W.makeCanvas(sw, sh).getContext('2d', { willReadFrequently: true });
    x.drawImage(head, 0, 0, bw, wl, 0, 0, sw, sh);
    const d = x.getImageData(0, 0, sw, sh).data;
    let x0 = sw, x1 = -1;
    for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) if (d[(j * sw + i) * 4 + 3] > 12) { if (i < x0) x0 = i; if (i > x1) x1 = i; }
    const runs = [], row = (sh - 1) * sw;
    let start = -1;
    for (let i = 0; i <= sw; i++) {
      const on = i < sw && d[(row + i) * 4 + 3] > 80;
      if (on && start < 0) start = i;
      if (!on && start >= 0) {
        const last = runs[runs.length - 1];
        if (last && start - last[1] < 4) last[1] = i; else runs.push([start, i]);
        start = -1;
      }
    }
    return { x0: x0 * q, x1: (x1 + 1) * q, runs: runs.filter(r => r[1] - r[0] >= 2).map(r => [r[0] * q, r[1] * q]) };
  }

  // The head's mirror image goes into the same canvas below the waterline, already darkened toward deep jade,
  // faded with depth and shadowed where the castings enter the water. Frames only slice it into bands.
  function bakeReflection(bw, h, S, ext) {
    const hx = head.getContext('2d');
    // Wet, shaded base just above the water, wicked up unevenly so the waterline never reads as a ruled edge.
    hx.globalCompositeOperation = 'source-atop';
    const wr = W.rng(4417);
    for (let x0 = 0; x0 < bw;) {
      const sw = (5 + wr() * 26) * S, hh = (10 + wr() ** 1.5 * 30) * S, a = 0.14 + wr() * 0.22;
      const wet = hx.createLinearGradient(0, wl - hh, 0, wl);
      wet.addColorStop(0, 'rgba(6,26,22,0)'); wet.addColorStop(0.7, `rgba(6,26,22,${a * 0.55})`); wet.addColorStop(1, `rgba(6,26,22,${a})`);
      hx.fillStyle = wet; hx.fillRect(x0, wl - hh, sw + 1, hh);
      x0 += sw;
    }
    hx.globalCompositeOperation = 'source-over';
    const rh = Math.min(h - wl, wl);
    if (rh < 2 || ext.x1 <= ext.x0) return null;
    const c = W.makeCanvas(bw, rh), x = c.getContext('2d');
    x.setTransform(1, 0, 0, -1, 0, wl); x.drawImage(head, 0, 0); x.setTransform(1, 0, 0, 1, 0, 0);
    const fade = Math.min(rh, 300 * S);
    x.globalCompositeOperation = 'source-atop';
    let g = x.createLinearGradient(0, 0, 0, fade);
    g.addColorStop(0, 'rgba(18,60,50,0.12)'); g.addColorStop(0.12, 'rgba(16,56,48,0.32)'); g.addColorStop(0.35, 'rgba(14,52,44,0.5)'); g.addColorStop(1, 'rgba(6,34,30,0.86)');
    x.fillStyle = g; x.fillRect(0, 0, bw, rh);
    x.globalCompositeOperation = 'destination-out';
    g = x.createLinearGradient(0, 0, 0, fade);
    g.addColorStop(0, 'rgba(0,0,0,0.03)'); g.addColorStop(0.45, 'rgba(0,0,0,0.5)'); g.addColorStop(1, 'rgba(0,0,0,1)');
    x.fillStyle = g; x.fillRect(0, 0, bw, rh);
    x.globalCompositeOperation = 'source-over';
    // Soft shadow pools where the castings enter the water, at uneven spacing, size and depth.
    const cr = W.rng(9127);
    for (const [a, b] of contact) {
      for (let cx = a + cr() * 20 * S; cx <= b; cx += (14 + cr() * 40) * S) {
        x.save(); x.translate(cx, 0); x.scale((18 + cr() * 34) * S, (8 + cr() * 22) * S);
        const r = x.createRadialGradient(0, 0, 0, 0, 0, 1), a0 = 0.08 + cr() * 0.2;
        r.addColorStop(0, `rgba(3,16,14,${a0})`); r.addColorStop(1, 'rgba(3,16,14,0)');
        x.fillStyle = r; x.fillRect(-1, 0, 2, 1); x.restore();
      }
    }
    hx.drawImage(c, 0, wl);
    const m = 24 * S, x0 = Math.max(0, Math.floor(ext.x0 - m)), x1 = Math.min(bw, Math.ceil(ext.x1 + m));
    return { y: wl, h: rh, x0, w: x1 - x0 };
  }

  // Warm light the eye throws on the visor underside, the cheek and the nose flank, masked to the head.
  function bakeSpill(S) {
    const H = W.Head.out, u0 = 710, v0 = 330, u1 = 1210;
    const px0 = Math.max(0, Math.floor(H.x + u0 * S)), py0 = Math.max(0, Math.floor(H.y + v0 * S));
    const c = W.makeCanvas((u1 - u0) * S, Math.max(1, wl - py0)), x = c.getContext('2d');
    x.setTransform(S, 0, 0, S, H.x - px0, H.y - py0);
    const lobe = (u, v, rx, ry, col, a) => {
      x.save(); x.translate(u, v); x.scale(rx, ry);
      const g = x.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`);
      x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore();
    };
    lobe(963, 548, 189, 171, '255,117,37', 0.26);
    lobe(965, 502, 115, 13, '255,160,70', 0.82);
    lobe(915, 621, 80, 37, '255,133,47', 0.43);
    lobe(1036, 570, 23, 72, '255,132,53', 0.39);
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'destination-in';
    x.drawImage(head, px0, py0, c.width, c.height, 0, 0, c.width, c.height);
    x.globalCompositeOperation = 'source-over';
    W.persist(c); spill = c; spillAt = [px0, py0];
  }

  // The shoreline, cached as one strip laid over the head and its reflection: water lapping up the bank and the
  // castings in uneven tongues, a few wet stone lips, broken light where the water meets them, and the lily rafts.
  function bakeShore(S) {
    const H = W.Head.out, rnd = W.rng(5813), toU = px => (px - H.x) / S;
    const runs = contact.map(([a, b]) => [toU(a), toU(b)]);
    let u0 = 200, u1 = 1145;
    for (const [a, b] of runs) { u0 = Math.min(u0, a); u1 = Math.max(u1, b); }
    const v0 = WATER - 24, v1 = WATER + 52;
    const px0 = Math.max(0, Math.floor(H.x + u0 * S) - 2), px1 = Math.min(W.L.bw, Math.ceil(H.x + u1 * S) + 2);
    const py0 = Math.max(0, Math.floor(H.y + v0 * S)), py1 = Math.min(W.L.bh, Math.ceil(H.y + v1 * S));
    if (px1 <= px0 || py1 <= py0) { shore = null; return; }
    const c = W.makeCanvas(px1 - px0, py1 - py0), x = c.getContext('2d');
    x.setTransform(S, 0, 0, S, H.x - px0, H.y - py0);
    x.lineJoin = 'round'; x.lineCap = 'round';

    for (const [a, b] of runs) {
      if (b - a < 6) continue;
      // Height of the water above the straight cut: rounded tongues, denser and deeper along the bank, with a
      // few stone lips (negative) stepping out over the water.
      const bumps = [];
      for (let u = a + rnd() * 12; u < b;) {
        const bank = u < 600, lip = bank && rnd() < 0.28;
        bumps.push({ c: u, w: (bank ? 5 : 7) + rnd() * (bank ? 12 : 18), h: lip ? -(1.2 + rnd() * 2) : (bank ? 2.2 + rnd() * 5 : 1.4 + rnd() * 3) });
        u += bank ? 13 + rnd() * 26 : 20 + rnd() * 52;
      }
      const ph = rnd() * 9, pts = [];
      for (let u = a; u <= b + 0.01; u += 1.5) {
        let h = 0.45 * Math.sin(u * 0.19 + ph) + 0.3 * Math.sin(u * 0.07 + ph * 2);
        for (const k of bumps) { const t = (u - k.c) / k.w; if (t > -1 && t < 1) h += k.h * (1 - t * t) ** 1.5; }
        pts.push([u, h * W.smooth(a, a + 8, u) * W.smooth(b, b - 8, u)]);
      }
      const band = sign => {
        const p = new Path2D(); p.moveTo(a, WATER);
        for (const [u, h] of pts) p.lineTo(u, WATER - (sign > 0 ? Math.max(0, h) : Math.min(0, h)));
        p.lineTo(b, WATER); p.closePath(); return p;
      };
      // Tongues: the top rows of the reflection stretched up the bank, over a dark water base.
      x.save(); x.clip(band(1));
      x.fillStyle = '#16302d'; x.fillRect(a, WATER - 12, b - a, 13);
      x.drawImage(head, H.x + a * S, wl + 1, (b - a) * S, 3 * S, a, WATER - 10, b - a, 10.6);
      x.restore();
      x.fillStyle = '#10262a'; x.fill(band(-1));
      // Ink only where the edge leaves the cut line, so the straight run never reads as a ruled stroke.
      x.strokeStyle = 'rgba(16,40,40,0.3)'; x.lineWidth = 0.8;
      let on = false;
      x.beginPath();
      for (const [u, h] of pts) {
        if (Math.abs(h) > 0.4) { on ? x.lineTo(u, WATER - h) : x.moveTo(u, WATER - h); on = true; } else on = false;
      }
      x.stroke();
      // Pale meniscus under parts of the tongues.
      x.strokeStyle = 'rgba(214,238,222,0.22)'; x.lineWidth = 0.7;
      x.beginPath(); on = false;
      for (const [u, h] of pts) {
        const lit = h > 1.1 && Math.sin(u * 0.31 + ph) + Math.sin(u * 0.083 + ph * 3) > 0.4;
        if (lit) { on ? x.lineTo(u, WATER - h + 1.3) : x.moveTo(u, WATER - h + 1.3); on = true; } else on = false;
      }
      x.stroke();
      // Short broken accents along the waterline, uneven in length, spacing and strength.
      for (let u = a + rnd() * 10; u < b - 2;) {
        const len = 1.5 + rnd() ** 2.5 * 16, v = WATER + 1 + rnd() ** 1.5 * 5;
        x.fillStyle = `rgba(214,236,224,${0.05 + rnd() ** 2 * 0.26})`;
        x.fillRect(u, v, Math.min(len, b - u), 0.6 + rnd() * 0.5);
        u += len + 10 + rnd() ** 0.7 * 60;
      }
    }

    for (const raft of RAFTS) {
      const [s0, s1] = raft.shade, n = Math.max(1, raft.pads.length - 1);
      raft.pads.forEach(([px, py, r], i) => lilyPad(x, px, py, r, s0 + (s1 - s0) * i / n, rnd));
      if (raft.lily) waterLily(x, ...raft.lily);
    }
    x.setTransform(1, 0, 0, 1, 0, 0);
    W.persist(c);
    shore = { c, x: px0, y: py0 };
  }

  // One pad floating in perspective: shadow and a bronzed underside lip on the water, a notched leaf in broken
  // olive and ochre with faint veins, a soft dark edge and a cool wet sheen where the far edge reflects the sky.
  function lilyPad(x, cx, cy, r, shade, rnd) {
    const q = 0.27 + (cy - 798) * 0.003, tilt = (rnd() - 0.5) * 0.14, notch = rnd() * Math.PI * 2, nw = 0.09 + rnd() * 0.09, wob = rnd() * 6;
    const ct = Math.cos(tilt), st = Math.sin(tilt);
    const at = (f, k) => {
      const rr = r * k * (1 + 0.035 * Math.sin(3 * f + wob) + 0.02 * Math.sin(7 * f + wob * 2)), px = Math.cos(f) * rr, py = Math.sin(f) * rr * q;
      return [cx + px * ct - py * st, cy + px * st + py * ct];
    };
    const outline = (dx, dy, k = 1) => {
      const p = new Path2D(), [ox, oy] = at(notch, 0.07);
      p.moveTo(ox + dx, oy + dy);
      for (let i = 0; i <= 34; i++) { const [px, py] = at(notch + nw + (Math.PI * 2 - 2 * nw) * i / 34, k); p.lineTo(px + dx, py + dy); }
      p.closePath(); return p;
    };
    // Each pad ages differently: most stay a deep olive, some yellow toward ochre, a few bronze at the edges.
    const age = rnd() < 0.3 ? 0.4 + rnd() * 0.6 : rnd() * 0.3, bronze = rnd() < 0.35;
    const leaf = W.mix(W.mix([66, 84, 44], [104, 96, 50], age), [26, 40, 30], shade);
    x.fillStyle = `rgba(4,22,20,${0.32 + 0.1 * shade})`; x.fill(outline(-2.2, 2.4, 1.08));
    x.fillStyle = 'rgba(40,58,30,0.16)'; x.fill(outline(0, 3.2));
    x.fillStyle = W.rgb(W.mix(bronze ? [70, 44, 30] : [38, 50, 28], [18, 28, 22], shade)); x.fill(outline(0, 1.3));
    const top = outline(0, 0), g = x.createLinearGradient(cx, cy - r * q, cx, cy + r * q);
    g.addColorStop(0, W.rgb(W.mix(leaf, [150, 160, 128], 0.22 * (1 - shade))));
    g.addColorStop(0.5, W.rgb(leaf));
    g.addColorStop(1, W.rgb(W.scale(leaf, 0.74)));
    x.fillStyle = g; x.fill(top);
    // Broken color: soft dabs of shadow, ochre and pale bloom laid over the leaf, clipped to it.
    x.save(); x.clip(top);
    for (let i = 0, n = 4 + (r / 3 | 0); i < n; i++) {
      const [dx, dy] = at(rnd() * Math.PI * 2, rnd() * 0.9), rr = r * (0.12 + rnd() * 0.28), kind = rnd();
      x.fillStyle = kind < 0.45 ? `rgba(20,34,22,${0.1 + rnd() * 0.14})` : kind < 0.8 ? `rgba(128,110,52,${0.08 + rnd() * 0.12})` : `rgba(160,176,140,${0.06 + rnd() * 0.08})`;
      x.beginPath(); x.ellipse(dx, dy, rr, rr * q * (0.8 + rnd() * 0.5), tilt, 0, Math.PI * 2); x.fill();
    }
    if (bronze) { x.strokeStyle = 'rgba(112,58,34,0.35)'; x.lineWidth = r * 0.12; x.stroke(top); }
    x.restore();
    x.strokeStyle = `rgba(26,44,28,${0.26 - 0.1 * shade})`; x.lineWidth = 0.45;
    x.beginPath();
    for (let i = 1; i < 6; i++) {
      const f = notch + (i / 6) * Math.PI * 2, [ox, oy] = at(notch, 0.07), [ex, ey] = at(f, 0.78 + rnd() * 0.1);
      x.moveTo(ox, oy); x.lineTo(ex, ey);
    }
    x.stroke();
    x.strokeStyle = 'rgba(12,28,24,0.5)'; x.lineWidth = 0.7; x.stroke(top);
    // Wet far rim catching the sky, broken where the leaf curls, strongest toward the canopy gap.
    x.strokeStyle = `rgba(196,206,176,${0.12 + 0.3 * (1 - shade)})`; x.lineWidth = 0.75;
    x.beginPath();
    let on = false;
    for (let i = 0; i <= 30; i++) {
      const f = -Math.PI + Math.PI * i / 30, d = Math.abs(((f - notch) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI);
      if (d < nw + 0.12 || i < 6 || Math.sin(f * 5 + wob) < -0.3) { on = false; continue; }
      const [px, py] = at(f, 0.9);
      on ? x.lineTo(px, py) : x.moveTo(px, py); on = true;
    }
    x.stroke();
  }

  // A small water lily standing on its pad: a ring of open, cupped petals in muted ivory or dusty rose, shaded
  // toward the base, a raised inner cup and an ochre heart.
  function waterLily(x, fx, fy, s, kind) {
    const [back, front, tip] = kind === 'coral' ? [[150, 98, 88], [206, 160, 146], [222, 186, 172]] : [[168, 164, 140], [226, 220, 200], [238, 234, 220]];
    x.fillStyle = 'rgba(8,26,20,0.3)'; x.beginPath(); x.ellipse(fx - 1, fy + 1.4 * s, 7 * s, 2 * s, 0, 0, Math.PI * 2); x.fill();
    const petals = [];
    for (let i = 0; i < 9; i++) petals.push({ a: i / 9 * Math.PI * 2 + 0.2 + hash(i) * 0.25, len: (6.4 + hash(i + 9) * 1.6) * s, wid: 1.8 * s, lift: 1.6 * s });
    for (let i = 0; i < 6; i++) petals.push({ a: i / 6 * Math.PI * 2 + 0.6, len: 4.2 * s, wid: 1.4 * s, lift: 4.6 * s, inner: true });
    petals.sort((p, o) => (p.inner - o.inner) || Math.sin(p.a) - Math.sin(o.a));
    x.lineWidth = 0.35; x.strokeStyle = 'rgba(60,54,40,0.3)';
    for (const p of petals) {
      const bx = fx, by = fy - 0.6 * s, tx = fx + Math.cos(p.a) * p.len, ty = fy + Math.sin(p.a) * p.len * 0.34 - p.lift;
      const dx = tx - bx, dy = ty - by, l = Math.hypot(dx, dy) || 1, nx = -dy / l * p.wid, ny = dx / l * p.wid;
      const mx = bx + dx * 0.5, my = by + dy * 0.5, path = new Path2D();
      path.moveTo(bx, by); path.quadraticCurveTo(mx + nx, my + ny, tx, ty); path.quadraticCurveTo(mx - nx, my - ny, bx, by);
      const g = x.createLinearGradient(bx, by, tx, ty), far = Math.sin(p.a) < 0 && !p.inner;
      g.addColorStop(0, W.rgb(W.scale(far ? back : front, 0.7)));
      g.addColorStop(0.45, W.rgb(far ? back : front)); g.addColorStop(1, W.rgb(far ? W.mix(back, tip, 0.5) : tip));
      x.fillStyle = g; x.fill(path); x.stroke(path);
    }
    x.fillStyle = 'rgba(60,44,20,0.5)'; x.beginPath(); x.ellipse(fx, fy - 2.4 * s, 2 * s, 1.1 * s, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#b89440'; x.beginPath(); x.ellipse(fx, fy - 2.7 * s, 1.4 * s, 0.7 * s, 0, 0, Math.PI * 2); x.fill();
  }

  async function makeFog(gen) {
    // A tileable strip of soft noise: alpha only, tinted when drawn.
    const fw = 512, fh = 128, c = W.makeCanvas(fw, fh), x = c.getContext('2d'), img = x.createImageData(fw, fh);
    for (let j = 0; j < fh; j++) {
      for (let i = 0; i < fw; i++) {
        const u = i / fw * 6, v = j / fh * 1.5, k = i / fw, n = N.fbm(u, v, 5) * (1 - k) + N.fbm(u - 6, v, 5) * k;
        const edge = Math.sin(Math.PI * j / fh), o = (j * fw + i) * 4;
        img.data[o] = img.data[o + 1] = img.data[o + 2] = 255; img.data[o + 3] = W.clamp((n - 0.38) * 2.4, 0, 1) * edge * edge * 255;
      }
      if (j % 16 === 15) await W.step(gen);
    }
    x.putImageData(img, 0, 0); W.persist(c);
    return c;
  }

  function makeShafts(bw, h, rnd) {
    const H = W.Head.out, c = W.makeCanvas(bw / 2, h / 2), x = c.getContext('2d'), ch = c.height;
    const ox = (H.x + SHAFT_SRC[0] * H.scale) / 2, oy = (H.y + SHAFT_SRC[1] * H.scale) / 2 - ch * 0.08;
    x.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 14; i++) {
      const ang = Math.PI * (0.58 + rnd() * 0.2), len = ch * (1.1 + rnd() * 0.5), wid = 0.012 + rnd() * 0.035, a = 0.05 + rnd() * 0.1;
      const g = x.createLinearGradient(ox, oy, ox + Math.cos(ang) * len, oy + Math.sin(ang) * len);
      g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.6, `rgba(255,255,255,${a * 0.5})`); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.beginPath(); x.moveTo(ox, oy);
      x.lineTo(ox + Math.cos(ang - wid) * len, oy + Math.sin(ang - wid) * len);
      x.lineTo(ox + Math.cos(ang + wid) * len, oy + Math.sin(ang + wid) * len); x.fill();
    }
    x.filter = 'blur(6px)'; x.globalCompositeOperation = 'copy'; x.drawImage(c, 0, 0); x.filter = 'none';
    W.persist(c); return c;
  }

  async function init(gen) {
    const { bw, bh: h, sc } = W.L, H = W.Head.out, S = H.scale, rnd = W.rng(W.S.seed * 13 + 5), R = () => rnd();
    N = W.Noise(W.S.seed + 11);
    const vPad = Math.ceil(VALLEY_DEPTH * 2 * sc) + 2, fPad = Math.ceil(FRONT_DEPTH * 2 * sc) + 2;
    valley = { pad: vPad, c: paint(bw + vPad * 2, h, vPad, (x, b) => W.Valley.draw(x, b)) };
    await W.step(gen);
    wl = Math.round(H.y + WATER * S);
    head = paint(bw, h, 0, (x, b) => {
      x.save(); x.beginPath(); x.rect(b.left, b.top, b.right - b.left, (wl - H.y) / S - b.top); x.clip();
      W.Head.draw(x); W.Growth.reclaim(x);
      x.restore();
    });
    await W.step(gen);
    front = { pad: fPad, c: paint(bw + fPad * 2, h, fPad, (x, b) => W.Growth.frame(x, b)) };
    fgLit = W.makeCanvas(front.c.width, front.c.height);
    await W.step(gen);
    const ext = survey(bw);
    contact = ext.runs;
    refl = bakeReflection(bw, h, S, ext);
    W.persist(head);
    bakeShore(S);
    bakeSpill(S);
    await W.step(gen);
    fog = await makeFog(gen);
    shafts = makeShafts(bw, h, rnd);
    await W.step(gen);

    // Water life, placed along the contact line.
    const c0 = contact.length ? contact[0][0] : H.x + 400 * S, c1 = contact.length ? contact[contact.length - 1][1] : H.x + 1100 * S;
    const spanX = Math.max(0, c0 - 90 * S), spanW = Math.min(bw, c1 + 90 * S) - spanX;
    if (refl) Object.assign(refl, { cx0: spanX, cw: Math.max(1, spanW) });
    // Each sky glint is a short run of broken, tapered dashes rather than one bar.
    ripples = Array.from({ length: 64 }, () => ({
      u: R(), v: R() ** 1.5, len: 0.4 + R() * 1.2, sp: (R() - 0.5) * 9, tw: 0.2 + R() * 0.8, ph: R() * 6, wob: R() * 6,
      segs: Array.from({ length: 1 + (R() * 4 | 0) }, () => [R(), 0.2 + R() * 0.6, 0.35 + R() * 0.65])
    }));
    rings = [];
    for (const [a, b] of contact) {
      const ring = x => ({ x, per: 4 + R() * 5, ph: R() * 10, size: 0.45 + R() * 0.7, dash: [(6 + R() * 22) * S, (3 + R() * 10) * S] });
      for (const x of [a + 3 * S, b - 3 * S]) rings.push(ring(x));
      for (let x = a + 140 * S; x < b - 100 * S; x += (150 + R() * 140) * S) rings.push(ring(x));
    }
    rings = rings.slice(0, 18);
    const total = contact.reduce((n, [a, b]) => n + b - a, 0);
    glints = total ? Array.from({ length: 18 }, () => {
      let u = R() * total, x = 0;
      for (const [a, b] of contact) { if (u <= b - a) { x = a + u; break; } u -= b - a; }
      return { x, d: 1 + R() ** 2 * 9, s: 0.6 + R() * 0.8, sp: 0.5 + R() * 1.4, ph: R() * 20 };
    }) : [];

    // Dust: mostly fine specks, with a few large out-of-focus ones close to the lens.
    motes = Array.from({ length: 90 }, () => {
      const near = R() < 0.12;
      return { x: R() * bw, y: R() * h, vx: (R() - 0.5) * 6, vy: (R() - 0.3) * 4, s: near ? 2.4 + R() * 2.2 : 0.5 + R() * 1.1, near, ph: R() * 6 };
    });
    // Leaves show a darker upper face and a paler, duller underside as they turn over.
    const LEAF = [[[62, 70, 36], [110, 112, 76]], [[80, 70, 34], [124, 112, 72]], [[54, 62, 38], [98, 106, 80]], [[92, 72, 40], [132, 112, 76]]];
    leaves = Array.from({ length: 14 }, () => {
      const [top, under] = LEAF[R() * LEAF.length | 0], z = R();
      return { x: R() * bw, y: R() * h, vy: 10 + z * 22, s: 2.5 + z * 5, z, ph: R() * 6, spin: 0.6 + R() * 1.6, ang: R() * 6, top, under };
    });
    flies = Array.from({ length: 45 }, () => ({ x: R() * bw, y: h * (0.45 + R() * 0.5), ph: R() * 20, sp: 0.2 + R() * 0.5, r: 0.5 + R() * 0.9, b: 0.4 + R() * 0.6 }));
    rain = Array.from({ length: 420 }, () => ({ x: R() * bw, y: R() * h, z: 0.3 + R() * 0.7 }));
    // A firefly's glow, from a pinpoint of cold light to a faint yellow-green bloom.
    flySprite = W.makeCanvas(48, 48);
    const fx = flySprite.getContext('2d'), fg = fx.createRadialGradient(24, 24, 0, 24, 24, 24);
    for (const [o, c] of [[0, 'rgba(250,255,214,1)'], [0.06, 'rgba(230,246,160,0.85)'], [0.16, 'rgba(196,226,112,0.3)'], [0.4, 'rgba(160,200,90,0.07)'], [1, 'rgba(140,180,80,0)']]) fg.addColorStop(o, c);
    fx.fillStyle = fg; fx.fillRect(0, 0, 48, 48); W.persist(flySprite);
    gaze.gen = -1;
    const G = gradeFor(W.computeEnv());
    regrade(G); gradeKey = keyOf(G); regradeWait = 0;
  }

  // ---- time-of-day grade -------------------------------------------------------------------------------
  // Clear daylight keeps the painted colors. A multiply and a screen lift move them toward gold at sunset, blue
  // at dusk and a luminous blue-green at night, where the lift keeps the shadows readable.
  function gradeFor(env) {
    const e = env.sun.e, gold = env.golden, night = env.night, gloom = env.gloom;
    const day = W.smooth(-0.12, 0.3, e), blue = W.smooth(0.05, -0.1, e) * W.smooth(-0.35, -0.12, e);
    const moon = env.moon.up ? Math.max(0, env.moon.e) * (1 - Math.abs(env.phase - 0.5) * 1.6) : 0;
    let mul = W.mix([1, 1, 1], [0.88, 0.92, 0.94], gloom * (1 - night));
    mul = W.mix(mul, [1, 0.78, 0.52], gold * 0.75);
    mul = W.mix(mul, [0.5, 0.57, 0.82], blue * 0.65);
    // Night keeps its shadows deep and blue-violet rather than lifting them to a flat teal.
    mul = W.mix(mul, [0.22 + moon * 0.05, 0.335 + moon * 0.07, 0.4 + moon * 0.09], night);
    const lift = W.mix(W.scale([40, 18, 0], gold * (1 - gloom)), [15, 22, 33], night);
    return { mul, lift, gold, night, moon, gloom, day };
  }
  const keyOf = G => [...G.mul.map(v => Math.round(v * 80)), ...G.lift.map(Math.round)].join('|');
  const graded = (c, G) => c.map((v, i) => 255 - (255 - v * G.mul[i]) * (255 - G.lift[i]) / 255);

  function drawGrade(ctx, x0, w, h, G) {
    const H = W.Head.out, S = H.scale, m = G.mul, l = G.lift;
    if (m[0] + m[1] + m[2] < 2.995) { ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = W.rgb(W.scale(m, 255)); ctx.fillRect(x0, 0, w, h); }
    if (l[0] + l[1] + l[2] > 1.5) { ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = W.rgb(l); ctx.fillRect(x0, 0, w, h); }
    ctx.globalCompositeOperation = 'screen';
    const glow = (u, v, r, col, a) => {
      const x = H.x + u * S, y = H.y + v * S, g = ctx.createRadialGradient(x, y, 0, x, y, r * S);
      g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(0.45, `rgba(${col},${a * 0.3})`); g.addColorStop(1, `rgba(${col},0)`);
      const l = Math.max(x0, x - r * S), tp = Math.max(0, y - r * S);
      ctx.fillStyle = g; ctx.fillRect(l, tp, Math.min(x0 + w, x + r * S) - l, Math.min(h, y + r * S) - tp);
    };
    // Low sun through the canopy gap; soft moonlit sky at night.
    if (G.gold > 0.02) glow(SHAFT_SRC[0], SHAFT_SRC[1], 1100, '255,168,84', 0.3 * G.gold * (1 - G.gloom));
    if (G.night > 0.02) {
      glow(1480, 40, 950, '128,170,196', (0.12 + 0.16 * G.moon) * G.night);
      glow(1400, 140, 460, '176,198,228', (0.1 + 0.08 * G.moon) * G.night);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // The foreground is drawn above the glowing eye, so it gets its own graded copy, refreshed as the light moves.
  function regrade(G) {
    const f = fgLit.getContext('2d'), fw = fgLit.width, fh = fgLit.height, k = 1 - 0.25 * G.night;
    f.globalCompositeOperation = 'copy'; f.drawImage(front.c, 0, 0);
    // The backlit leaves have translucent edges. Tint them in place so
    // subpixel fern tips and out-of-focus silhouettes retain their alpha.
    const shade = 1 - k * (G.mul[0] + G.mul[1] + G.mul[2]) / 3;
    if (shade > .001) {
      f.globalCompositeOperation = 'source-atop';
      f.fillStyle = W.rgb(W.mix([53,29,12], [7,15,25], G.night), shade);
      f.fillRect(0, 0, fw, fh);
    }
    f.globalCompositeOperation = 'source-over'; W.persist(fgLit);
  }

  // ---- per frame ---------------------------------------------------------------------------------------
  function drawWater(ctx, t, G) {
    if (!refl) return;
    const S = W.Head.out.scale, R = refl, lum = 0.35 + 0.65 * G.day * (1 - G.gloom * 0.5);
    // Broken mirror: bands of the baked reflection, sheared sideways by three travelling waves plus a per-band
    // wobble, so the bands never line up into a regular ladder. Deeper bands are taller, swing further and break
    // up more; band heights vary so the slicing has no fixed rhythm.
    for (let d = 0, i = 0; d < R.h; i++) {
      const k = d / R.h, j = hash(i), u = d / S;
      const bh = Math.min(R.h - d, Math.max(1, Math.round((1.2 + k * 5.5) * (0.55 + 0.9 * j) * S))), amp = (0.5 + k * 7.5) * S;
      const dx = amp * (0.6 * Math.sin(u * 0.13 - t * 1.6) + 0.45 * Math.sin(u * 0.051 + t * 0.83 + 1.7)
        + 0.3 * W.smooth(0.05, 0.4, k) * Math.sin(u * 0.29 - t * 2.3 + j * 6.28) + 0.35 * (hash(i + 97) - 0.5) * Math.sin(t * (0.4 + j) + i));
      const br = 0.5 + 0.5 * Math.sin(i * 2.39 + t * 0.9 + Math.sin(i * 0.71 - t * 0.5) * 2);
      // The lower part of a band thins out as it breaks, easing in and out instead of dropping rows.
      const thin = bh > 2 ? W.smooth(0.55, 0.95, br) * W.smooth(0.1, 0.25, k) : 0, tail = thin > 0.001 ? Math.round(bh * 0.35) : 0;
      const sy = W.clamp(R.y + d + Math.round(Math.sin(t * 1.3 + i * 0.9) * k * 1.5 * S), R.y, R.y + R.h - bh);
      const a = 1 - k * 0.6 * br * br;
      ctx.globalAlpha = a;
      ctx.drawImage(head, R.x0, sy, R.w, bh - tail, R.x0 + dx, R.y + d, R.w, bh - tail);
      if (tail) {
        ctx.globalAlpha = a * (1 - 0.38 * thin);
        ctx.drawImage(head, R.x0, sy + bh - tail, R.w, tail, R.x0 + dx, R.y + d + bh - tail, R.w, tail);
      }
      d += bh;
    }
    ctx.globalCompositeOperation = 'lighter';
    // Sky caught on the moving water: short broken dashes, each brighter at its middle so it tapers, drifting at
    // its own pace and length. Larger and softer nearer the viewer.
    ctx.fillStyle = 'rgb(186,220,206)';
    for (const r of ripples) {
      const a = Math.max(0, Math.sin(t * r.tw + r.ph));
      if (a < 0.05) continue;
      const len = (8 + r.v * 46) * S * r.len, x = R.cx0 + ((r.u * R.cw + t * r.sp * S) % R.cw + R.cw) % R.cw;
      const y = R.y + r.v * R.h + Math.sin(t * 0.7 + r.wob) * r.v * 1.5 * S, th = Math.max(1, (0.5 + r.v * 1.1) * S);
      const base = 0.13 * lum * a * a * (1 - r.v * 0.5);
      for (const [o, l, s] of r.segs) {
        const sl = len * l * (0.7 + 0.3 * Math.sin(t * 1.1 + r.wob + o * 9)), sx = x + (o - 0.5) * len;
        ctx.globalAlpha = base * s * 0.45; ctx.fillRect(sx - sl / 2, y, sl, th);
        ctx.globalAlpha = base * s * 0.55; ctx.fillRect(sx - sl * 0.22, y, sl * 0.44, th);
      }
    }
    // Rings spreading from where the head enters the water, broken by the surface rather than drawn whole.
    ctx.strokeStyle = 'rgb(204,232,220)'; ctx.lineWidth = Math.max(1, 0.9 * S);
    for (const r of rings) {
      const k = ((t + r.ph) / r.per) % 1, rad = (6 + k * 70) * S * r.size;
      ctx.globalAlpha = 0.15 * lum * (1 - k) * (1 - k) * Math.min(1, k * 6);
      ctx.setLineDash(r.dash);
      ctx.beginPath(); ctx.ellipse(r.x, R.y + 1.5 * S, rad, rad * 0.17, 0, 0, Math.PI); ctx.stroke();
    }
    ctx.setLineDash([]);
    // Tiny glints that flash and vanish.
    ctx.fillStyle = 'rgb(248,244,226)';
    for (const g of glints) {
      const f = Math.max(0, Math.sin(t * g.sp + g.ph)) ** 10;
      if (f < 0.03) continue;
      const l = (2 + 4 * f) * S * g.s;
      ctx.globalAlpha = f * (0.2 + 0.45 * lum);
      ctx.fillRect(g.x - l / 2, R.y + g.d * S, l, Math.max(1, 0.7 * S));
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  // Cursor-following gaze in screen-local pixels, shared with the blueprint so both eyes look the same way. The
  // target is the cursor's position on whichever screen it is over; the offset eases once per animation frame
  // however many screens ask, and starts centred after each rebuild.
  function eyeAt() {
    const H = W.Head.out, [ex, ey] = H.eyePx, r = H.eyeR, m = W.mouse;
    const now = document.timeline ? document.timeline.currentTime : performance.now();
    if (gaze.gen !== W.buildGen) { gaze.gen = W.buildGen; gaze.cur = [0, 0]; gaze.at = now; }
    if (now !== gaze.at) {
      const dt = W.clamp((now - gaze.at) / 1000, 0, 0.1);
      gaze.at = now;
      let dx = 0, dy = 0;
      const s = W.L.screens.find(s => m.x >= s.x && m.x < s.x + s.w);
      if (W.S.eyefollow && s && performance.now() - m.at < 20000) {
        const mx = m.x - s.x - (s.w - W.L.bw) / 2 - ex, my = m.y - ey, d = Math.hypot(mx, my) || 1, k = Math.min(1, d / (W.L.bh * 0.4));
        dx = mx / d * r * 0.32 * k; dy = my / d * r * 0.25 * k;
      }
      const e = 1 - Math.exp(-dt * 5);
      gaze.cur[0] += (dx - gaze.cur[0]) * e; gaze.cur[1] += (dy - gaze.cur[1]) * e;
    }
    return [ex + gaze.cur[0], ey + gaze.cur[1], r];
  }
  W.eyeAt = eyeAt;

  // One optic in design units, matching the head's foreshortened rings: a blackened bore of machined baffle steps
  // that slide with the gaze (deeper steps further, so the bore reads as deep), and at its back a small tungsten
  // emitter behind amber glass. `heat` follows the heartbeat; `dim` scales the whole unit.
  function optic(ctx, cx, cy, aspect, size, gx, gy, heat, dim) {
    const disk = (x0, y0, r, f) => { ctx.fillStyle = f; ctx.beginPath(); ctx.arc(x0, y0, r, 0, Math.PI * 2); ctx.fill(); };
    const radial = (x0, y0, r, stops) => { const g = ctx.createRadialGradient(x0, y0, 0, x0, y0, r); for (const [o, c] of stops) g.addColorStop(o, c); return g; };
    ctx.save(); ctx.translate(cx, cy); ctx.transform(aspect, -0.055, 0.055, 1, 0, 0); ctx.scale(size, size);
    let lx = gx / (aspect * size), ly = gy / size;
    const m = Math.hypot(lx, ly);
    if (m > 6) { lx *= 6 / m; ly *= 6 / m; }
    // The emitter never quite goes out; the heartbeat swells it and its halation from that floor.
    const I = W.clamp(heat, 0, 1.4) * dim, E = W.clamp(0.45 + 0.6 * heat, 0, 1.15) * dim, n = BORE.length;
    disk(0, 0, 47, '#0b0a09');
    ctx.strokeStyle = '#050404'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 0, 46.2, 0, Math.PI * 2); ctx.stroke();
    // Each step face picks up a little more of the lamp the deeper it sits. Its inner lip catches a thin warm
    // line, strongest on the lower wall the brow does not shade.
    BORE.forEach((r, i) => {
      const k = (i + 1) / n, ox = lx * k, oy = ly * k, warm = I * k * k * k;
      disk(ox, oy, r, W.rgb(W.mix(W.mix([14, 12, 11], [5, 5, 5], k), [58, 30, 14], Math.min(0.5, warm * 0.32))));
      ctx.lineWidth = 0.7;
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.beginPath(); ctx.arc(ox, oy, r, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = `rgba(222,138,64,${Math.min(0.5, 0.02 + 0.4 * warm)})`;
      ctx.beginPath(); ctx.arc(ox, oy, r - 0.6, 0.12 * Math.PI, 0.88 * Math.PI); ctx.stroke();
      ctx.strokeStyle = `rgba(150,140,128,${0.05 * (1 - k)})`;
      ctx.beginPath(); ctx.arc(ox, oy, r - 0.6, 1.1 * Math.PI, 1.6 * Math.PI); ctx.stroke();
    });
    // Brow occlusion: the upper half of the bore falls into shadow.
    const occ = ctx.createLinearGradient(0, -47, 0, 10);
    occ.addColorStop(0, 'rgba(0,0,0,0.55)'); occ.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = occ; ctx.fillRect(-47, -47, 94, 57);
    // Emitter at the back of the bore: a dark seat, amber glass, a tungsten core and a tight halation.
    const a = W.clamp(E, 0, 1), h = W.clamp(I, 0, 1), cr = (7 + 3 * W.clamp((heat - 0.4) / 0.7, 0, 1)) * 1.35;
    disk(lx, ly, 18, '#030202');
    disk(lx, ly, 15.5, radial(lx, ly, 15.5, [[0, `rgba(255,196,120,${a})`], [0.45, `rgba(226,120,42,${0.85 * a})`], [0.8, `rgba(130,50,14,${0.5 * a})`], [1, 'rgba(50,18,6,0)']]));
    ctx.globalCompositeOperation = 'lighter';
    disk(lx, ly, 26, radial(lx, ly, 26, [[0, `rgba(255,150,64,${0.3 * h})`], [0.35, `rgba(255,120,40,${0.1 * h})`], [1, 'rgba(255,110,30,0)']]));
    const c = a ** 1.6;
    disk(lx, ly, cr, radial(lx, ly, cr, [[0, `rgba(255,251,240,${c})`], [0.5, `rgba(255,238,206,${0.9 * c})`], [0.75, `rgba(255,196,120,${0.35 * c})`], [1, 'rgba(255,170,90,0)']]));
    // Warm light the lamp throws back onto the inside of the housing lip.
    ctx.strokeStyle = `rgba(255,150,72,${0.14 * h})`; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(0, 0, 44.8, 0.08 * Math.PI, 0.92 * Math.PI); ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
  }

  function drawEyes(ctx, s, glow, env, t) {
    const H = W.Head.out, S = H.scale, [x, y] = eyeAt(), gx = (x - H.eyePx[0]) / S, gy = (y - H.eyePx[1]) / S;
    const heat = W.clamp((glow - 0.1) / 0.9, 0.35, 1.3);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = W.clamp(glow * (0.12 + 0.26 * env.night), 0, 0.6);
    ctx.drawImage(spill, spillAt[0], spillAt[1]);
    ctx.globalAlpha = 1;
    ctx.transform(S, 0, 0, S, H.x, H.y);
    // Warm bounce on the metal rims around each socket; the far unit barely registers.
    for (const [u, v, r, k] of [[963, 552, 80, 1], [1109, 541, 42, 0.1]]) {
      const g = ctx.createRadialGradient(u, v, 30 * k, u, v, r);
      g.addColorStop(0, `rgba(255,150,64,${0.15 * heat * k})`); g.addColorStop(0.5, `rgba(255,120,40,${0.045 * heat * k})`); g.addColorStop(1, 'rgba(255,110,30,0)');
      ctx.fillStyle = g; ctx.fillRect(u - r, v - r, r * 2, r * 2);
    }
    ctx.globalCompositeOperation = 'source-over';
    // Even-odd, so each outline subtracts from the surrounding rect whichever way it winds.
    ctx.clip(OUT_VISOR, 'evenodd');
    optic(ctx, 963, 548, 0.87, 1, gx, gy, heat, 1);
    ctx.clip(OUT_NOSE, 'evenodd');
    optic(ctx, 1109, 539, 0.47, 0.77, gx * 0.6, gy * 0.6, heat, 0.12);
    ctx.restore();
    // Scattering in the humid air sits in front of both glass and metal.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const r = S * (56 + 36 * heat);
    const flare = ctx.createRadialGradient(x, y, 0, x, y, r);
    flare.addColorStop(0, 'rgba(255,141,50,.63)');
    flare.addColorStop(.21, 'rgba(255,98,25,.22)');
    flare.addColorStop(.54, 'rgba(244,88,22,.048)');
    flare.addColorStop(1, 'rgba(233,94,25,0)');
    ctx.globalAlpha = Math.min(1, .2 + heat*.72);
    ctx.fillStyle = flare; ctx.fillRect(x-r,y-r,2*r,2*r);
    // Only a few moving facets of the rippled pool catch the recessed lamp.
    const mirrorY = 2 * wl - y;
    if (refl && mirrorY - 58 * S < W.L.h) {
      ctx.fillStyle = '#ff8e36';
      for (let i = 0; i < 32; i++) {
        const d = 106 * hash(i + 332) - 53;
        const phase = t * (0.7 + hash(i + 784)) + i * 2.47;
        const shine = Math.max(0, Math.sin(phase)) ** 3;
        const len = (4 + 17 * hash(i + 674)) * S;
        const dx = (hash(i + 913) - 0.5) * 25 + 6 * Math.cos(phase);
        ctx.globalAlpha = (0.09 + env.night * 0.2) * heat * shine * (1 - Math.abs(d) / 54);
        ctx.fillRect(x + dx * S - len / 2, mirrorY + (d + 3 * Math.sin(phase)) * S, len, 1.4 * S);
      }
    }
    ctx.restore();
  }

  function draw(ctx, cv, env, t, dt, s) {
    const H = W.Head.out, S = H.scale, w = s.w, h = W.L.h, sc = W.L.sc, bw = W.L.bw, ox = (w - bw) / 2;
    const G = gradeFor(env), k = keyOf(G);
    regradeWait -= dt;
    if (k !== gradeKey && regradeWait <= 0) { gradeKey = k; regradeWait = 0.4; regrade(G); }
    ctx.save(); ctx.translate(ox, 0);
    ctx.drawImage(valley.c, -valley.pad + W.parX(VALLEY_DEPTH * sc), 0);
    const mist = { clear: 0.35, mist: 0.75, rain: 0.6 }[env.weather] * (env.morning ? 1.25 : 1);
    drawFogTinted(ctx, -ox, w, H.y + 330 * S, 360 * S, mist * 0.5, 9 * sc, t, FOG);
    if (W.S.shafts && G.day > 0.05) {
      const a = G.day * (1 - env.gloom * 0.9) * (0.55 + 0.15 * Math.sin(t * 0.3)) * (env.weather === 'clear' ? 1 : 0.7);
      ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = Math.min(1, a);
      ctx.drawImage(shafts, W.parX(VALLEY_DEPTH * sc) * 0.5, 0, bw, h);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    ctx.drawImage(head, 0, 0, bw, wl, 0, 0, bw, wl);
    drawWater(ctx, t, G);
    if (shore) ctx.drawImage(shore.c, shore.x, shore.y);
    drawFogTinted(ctx, -ox, w, H.y + 700 * S, 260 * S, mist * 0.3, -14 * sc, t + 50, FOG);
    drawLife(ctx, env, t, dt, bw, h, sc, G);
    drawGrade(ctx, -ox, w, h, G);
    drawEyes(ctx, s, W.Pulse.glow * (0.75 + env.night * 0.5), env, t);
    drawFlies(ctx, env, t, sc);
    ctx.drawImage(fgLit, -front.pad - W.parX(FRONT_DEPTH * sc), 0);
    if (env.weather === 'rain') drawRain(ctx, bw, h, sc, dt, G);
    ctx.restore();
  }

  // Fog strips tinted with the fog color: the white noise strip is drawn into a small scratch canvas, colored
  // there with source-atop, then stretched onto the scene.
  function drawFogTinted(ctx, x0, w, y0, hh, alpha, speed, t, col) {
    if (alpha < 0.01) return;
    if (!fogTmp) fogTmp = W.makeCanvas(1024, 128);
    const f = fogTmp.getContext('2d');
    f.globalCompositeOperation = 'copy';
    const off = ((t * speed / w * 512) % 512 + 512) % 512;
    f.drawImage(fog, -off, 0); f.globalCompositeOperation = 'source-over'; f.drawImage(fog, 512 - off, 0); f.drawImage(fog, 1024 - off, 0);
    f.globalCompositeOperation = 'source-atop'; f.fillStyle = W.rgb(col); f.fillRect(0, 0, 1024, 128);
    ctx.globalAlpha = W.clamp(alpha, 0, 1); ctx.drawImage(fogTmp, 0, 0, 512, 128, x0, y0, w, hh); ctx.globalAlpha = 1;
  }

  function drawLife(ctx, env, t, dt, w, h, sc, G) {
    const S = W.S, H = W.Head.out, amt = W.clamp(S.particles, 0, 200) / 100;
    // Dust motes, only really visible where the light shafts catch them; a few large soft ones drift close by.
    const nm = Math.round(motes.length * Math.min(1, amt));
    if (G.day > 0.05 && nm) {
      const sx = H.x + SHAFT_SRC[0] * H.scale, sy = H.y + SHAFT_SRC[1] * H.scale;
      ctx.fillStyle = '#ece4cc';
      for (let i = 0; i < nm; i++) {
        const m = motes[i];
        m.x += (m.vx + Math.sin(t * 0.5 + m.ph) * 4) * dt * sc; m.y += (m.vy + Math.cos(t * 0.4 + m.ph) * 3) * dt * sc;
        if (m.x < 0) m.x += w; if (m.x > w) m.x -= w; if (m.y < 0) m.y += h; if (m.y > h) m.y -= h;
        const a = Math.atan2(m.y - sy, m.x - sx), inShaft = W.smooth(1.6, 1.85, a) * W.smooth(2.6, 2.35, a);
        const al = G.day * (0.025 + 0.42 * inShaft) * (0.55 + 0.45 * Math.sin(t * 1.3 + m.ph)) * (m.near ? 0.3 : 1);
        if (al < 0.008) continue;
        ctx.globalAlpha = al;
        const r = m.s * sc * 0.5;
        if (r < 0.8) ctx.fillRect(m.x - r, m.y - r, r * 2, r * 2);
        else { ctx.beginPath(); ctx.arc(m.x, m.y, r, 0, Math.PI * 2); ctx.fill(); }
      }
      ctx.globalAlpha = 1;
    }
    // Falling leaves: they rock and turn over as they drift, showing a paler underside, and slow when flat.
    const nl = Math.min(leaves.length, Math.round(leaves.length * Math.min(1.5, amt)));
    for (let i = 0; i < nl; i++) {
      const f = leaves[i], flip = Math.cos(t * f.spin + f.ph), rock = Math.sin(t * f.spin * 0.7 + f.ph * 2);
      f.y += f.vy * (0.55 + 0.45 * Math.abs(flip)) * dt * sc; f.x += (rock * 18 + 6) * dt * sc;
      if (f.y > h + 20) { f.y = -20; f.x = Math.random() * w; }
      const L = f.s * sc, Wd = L * 0.38;
      ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.ang + rock * 0.8); ctx.scale(1, Math.max(0.1, Math.abs(flip)));
      ctx.fillStyle = W.rgb(flip > 0 ? f.top : f.under); ctx.globalAlpha = (0.5 + 0.35 * G.day) * (0.6 + 0.4 * f.z);
      ctx.beginPath(); ctx.moveTo(-L, 0); ctx.quadraticCurveTo(-L * 0.1, -Wd * 1.25, L, 0); ctx.quadraticCurveTo(-L * 0.1, Wd * 1.25, -L, 0); ctx.fill();
      if (L > 4) { ctx.strokeStyle = 'rgba(30,30,18,0.3)'; ctx.lineWidth = 0.5 * sc; ctx.beginPath(); ctx.moveTo(-L * 1.15, 0); ctx.lineTo(L * 0.85, 0); ctx.stroke(); }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    // Birds cross the bright gap by day; on Halloween nights, bats circle instead.
    if (S.wildlife) {
      nextFlock -= dt;
      const bats = env.night > 0.6 && env.season.halloween;
      if (!flock && nextFlock <= 0 && (G.day > 0.3 || bats)) {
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

  // Fireflies at dusk and night (not in heavy rain), drawn above the grade so they stay bright.
  function drawFlies(ctx, env, t, sc) {
    if (!W.S.fireflies || env.night <= 0.2 || env.weather === 'rain') return;
    const amt = W.clamp(W.S.particles, 0, 200) / 100, nf = Math.min(flies.length, Math.round(flies.length * Math.min(1.5, amt)));
    // Slow swells with long dark gaps, each insect at its own brightness and size by distance.
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < nf; i++) {
      const f = flies[i], blink = Math.max(0, Math.sin(t * f.sp * 2 + f.ph)) ** 8;
      if (blink < 0.02) continue;
      const x = f.x + (Math.sin(t * 0.21 * f.sp + f.ph) * 50 + Math.sin(t * 0.53 * f.sp + f.ph * 3) * 12) * sc;
      const y = f.y + (Math.sin(t * 0.33 * f.sp + f.ph * 2) * 22 + Math.sin(t * 0.71 * f.sp + f.ph) * 6) * sc, d = 13 * sc * f.r;
      ctx.globalAlpha = blink * env.night * f.b * 0.85;
      ctx.drawImage(flySprite, x - d, y - d, d * 2, d * 2);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  function drawRain(ctx, w, h, sc, dt, G) {
    // Three depths of streak: far rain is short, fine and faint; near rain is longer, softer and wider.
    ctx.strokeStyle = W.rgb(graded(W.mix(FOG, [255, 255, 255], 0.3), G));
    const n = Math.min(rain.length, Math.round(rain.length * Math.min(1.5, W.S.particles / 100)));
    for (const [z0, z1, lw, al] of [[0, 0.55, 0.6, 0.1], [0.55, 0.82, 0.9, 0.13], [0.82, 1.01, 1.4, 0.09]]) {
      ctx.lineWidth = lw * sc;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const r = rain[i];
        if (r.z < z0 || r.z >= z1) continue;
        const sp = (900 + r.z * 900) * sc;
        r.y += sp * dt; r.x -= sp * 0.08 * dt;
        if (r.y > h) { r.y -= h + 40; r.x = Math.random() * w * 1.1; }
        const len = (8 + r.z * r.z * 26) * sc, lean = 0.06 + 0.04 * hash(i);
        ctx.moveTo(r.x, r.y); ctx.lineTo(r.x + len * lean, r.y - len);
      }
      ctx.globalAlpha = al + G.day * al * 0.6; ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  return { init, draw };
})();
