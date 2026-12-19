// The survey sheet: the shared pen drawing of the head (W.Head.draw) inked as a vintage aerospace engineering
// drawing, one phosphor tint on near-black stock, with detail views, instruments and a title block drafted
// around it. The layout follows the free space the head leaves: a figure column on the left when there is room,
// one instrument column on narrower screens, and strips above and below the head when W.Head.out.compact.
// Two canvases are cached (the sheet and the head alone) and reused across tint changes; each frame adds the
// heartbeat glow, scan sweep, eye reticle, ECG, disc, signal pulses, the readout (re-lettered once a second)
// and the cursor crosshair.
W.Blueprint = (() => {
  const TINTS = { amber: [255, 168, 60], cyan: [90, 210, 255], green: [120, 255, 150], red: [255, 90, 70], white: [230, 236, 245] };
  const PAPER = '#0a0a0b', PANEL = 'rgba(8,8,9,0.93)';
  const MONO = 'Consolas, "Cascadia Mono", "Courier New", monospace';
  const SANS = 'Bahnschrift, "DIN Alternate", "Segoe UI", system-ui, sans-serif';
  // Detail views cropped from the drawing, in head units. rmin keeps detail A's circle outside the eye reticle.
  const DETAILS = [
    { u: 963, v: 548, rmin: 61, tag: 'A', name: 'OPTIC UNIT 01', ang: -2.2 },
    { u: 548, v: 523, rmin: 62, tag: 'B', name: 'AUDITORY DRIVE HUB', ang: -2.4 },
    { u: 832, v: 196, rmin: 62, tag: 'C', name: 'CRANIAL PLATE 7', ang: -2.9 }
  ];
  const RATIOS = [[2, '2 : 1'], [1.5, '3 : 2'], [1.25, '5 : 4'], [1, '1 : 1']];
  // Leaders: the point (head units), an optional lane in the instrument column, then fallback elbows [u, v, dir].
  const CALLOUTS = [
    { at: H => H.eyePx, r0: 70, lane: 0, text: ['OPTIC UNIT 01', 'LIVE'], cand: [[1200, 330, 1]] },
    { at: H => H.at(452, 402), text: ['AUDITORY DRIVE', 'A-3'], cand: [[372, 300, -1]] },
    { at: H => H.anchors.jaw, lane: 1, text: ['MANDIBLE GRILLE', ''], cand: [[1190, 905, 1]] },
    { at: H => H.anchors.neck, text: ['ROOT INTRUSION', '63%'], cand: [[200, 805, -1], [640, 948, 1]] }
  ];
  // Rough silhouette (head units) that lettering keeps off.
  const SILHOUETTE = [[460, 170, 1100, 480], [560, 128, 960, 170], [392, 330, 1162, 870], [205, 585, 720, 930]];

  let L = null, U = 1, staticKey = '', sheet = null, head = null, readC = null, readKey = '', mctx = null;
  let traces = [], pulses = [], ecg = null, ecgX = 0, ecgAcc = 0, ecgSynth = null, ecgSynthAt = -9;

  const tint = () => TINTS[W.S.tint] || TINTS.amber;
  const col = (a, k = 1) => { const c = tint(); return `rgba(${c[0] * k | 0},${c[1] * k | 0},${c[2] * k | 0},${a})`; };
  const hot = a => W.rgb(W.mix(tint(), [255, 250, 235], 0.55), a);
  const ink = a => col(a);
  const font = (px, o = {}) => `${o.wt || (o.mono ? 400 : 500)} ${(px * U).toFixed(1)}px ${o.mono ? MONO : SANS}`;
  const crisp = v => Math.round(v) + 0.5;
  const R = (x, y, w, h) => ({ x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) });
  const hit = (a, list) => list.some(b => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h);
  const grow = (r, m) => ({ x: r.x - m, y: r.y - m, w: r.w + 2 * m, h: r.h + 2 * m });

  // Lettering with optional tracking (em). Returns the advance width.
  function text(x, s, tx, ty, px, o = {}) {
    x.font = font(px, o);
    x.letterSpacing = o.ls ? `${(o.ls * px * U).toFixed(2)}px` : '0px';
    x.textAlign = o.align || 'left'; x.textBaseline = o.base || 'alphabetic';
    x.fillStyle = o.hot ? hot(o.a == null ? 1 : o.a) : col(o.a == null ? 0.85 : o.a);
    x.fillText(s, tx, ty);
    const w = x.measureText(s).width;
    x.letterSpacing = '0px';
    return w;
  }
  function measure(s, px, o = {}) {
    if (!mctx) mctx = W.makeCanvas(1, 1).getContext('2d');
    mctx.font = font(px, o); mctx.letterSpacing = o.ls ? `${(o.ls * px * U).toFixed(2)}px` : '0px';
    return mctx.measureText(s).width;
  }
  // Grow a canvas in place, so tint changes never add canvases to W.persist's list.
  const fit = (c, w, h) => { if (!c) return W.makeCanvas(w, h); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } return c; };
  const fresh = c => { const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.filter = 'none'; x.setLineDash([]); x.clearRect(0, 0, c.width, c.height); return x; };

  // ---- layout -------------------------------------------------------------------------------------------
  function readSize(hdr) {
    const S = W.S, clock = S.showclock && S.clockpos === 'blueprint', k = W.clamp(S.clocksize, 25, 300) / 100;
    const ip = 12 * U, rowH = 17 * U, labelW = 88 * U;
    const dataW = labelW + Math.max(measure('0000Y 000D 00:00:00', 12, { mono: true }), measure('CLEAR  RH 100%  42 KLX', 12, { mono: true }));
    const dataH = 4 * rowH;
    const info = { clock, k, ip, rowH, labelW, dataW, dataH, clockW: 0, clockH: 0 };
    if (clock) {
      const timeW = measure(S.use24h ? '00:00' : '12:00', 50 * k, { wt: 300 }) + 7 * U + measure(S.use24h ? ':00' : 'PM :00', 14 * k, { mono: true });
      info.clockW = Math.max(timeW, measure('WED 00 SEP 0000  ·  SUNSET 12:00 PM', 11, { mono: true }));
      info.timeH = 50 * k * U * 0.74;
      info.clockH = info.timeH + 26 * U;
    }
    info.row = clock ? { w: ip * 3 + info.clockW + dataW + 1, h: hdr + ip * 2 + Math.max(info.clockH, dataH) } : { w: ip * 2 + dataW, h: hdr + ip * 2 + dataH };
    return info;
  }

  function plan(w, h) {
    const H = W.Head.out;
    U = Math.min(h / 1080, w / 1200);
    const o = Math.round(12 * U), zs = Math.round(15 * U), inner = o + zs, pad = inner + Math.round(16 * U), g = Math.round(18 * U);
    const hdr = Math.round(24 * U), cap = Math.round(36 * U);
    const hd = { x0: H.at(205, 0)[0], x1: H.at(1162, 0)[0], y0: H.at(0, 122)[1], y1: H.at(0, 930)[1] };
    const ro = readSize(hdr), right = w - pad, bottom = h - pad;
    const titleH = Math.round(W.clamp(0.15 * h, 118 * U, 168 * U));
    const P = { w, h, o, zs, inner, pad, g, hdr, cap, hd, ro, figs: [], lanes: [], mode: 'compact' };
    P.read = R(pad, bottom - ro.row.h, ro.row.w, ro.row.h);

    if (!H.compact) {
      const rx0 = Math.round(Math.max(hd.x1 + g, right - 780 * U)), rw = right - rx0;
      const tw = Math.min(rw, 540 * U, right - (P.read.x + P.read.w + g));
      if (tw >= 250 * U) P.title = R(right - tw, bottom - titleH, tw, titleH);
      const floor = P.title ? P.title.y - g : bottom;
      const colW = hd.x0 - g - pad, figBot = P.read.y - g;
      const f = Math.min(colW, (figBot - pad - 3 * cap - 2 * g) / 3, 240 * U);
      let y = pad;
      if (f >= 110 * U) {
        P.mode = 'wide';
        for (let i = 0; i < 3; i++) P.figs.push(R(pad, pad + i * (f + cap + g), f, f));
        P.ecg = R(rx0, y, rw, W.clamp(0.2 * h, 150 * U, 250 * U));
      } else {
        P.mode = 'side';
        P.ecg = R(rx0, y, rw, W.clamp(0.17 * h, 110 * U, 200 * U));
      }
      y = P.ecg.y + P.ecg.h + g; P.lanes[0] = { x: rx0, y: y + 12 * U }; y += 34 * U;
      if (P.mode === 'side') {
        const f2 = Math.min((rw - 2 * g) / 3, 0.17 * h);
        if (f2 >= 70 * U && floor - (y + f2 + cap + g) >= 110 * U) {
          for (let i = 0; i < 3; i++) P.figs.push(R(rx0 + i * (f2 + g), y, f2, f2));
          y += f2 + cap + g;
        }
      }
      let mh = Math.min(0.31 * h, rw * 0.45, floor - y - 40 * U);
      const lane = mh >= 110 * U;
      if (!lane) mh = Math.min(0.31 * h, rw * 0.45, floor - y);
      if (mh >= 90 * U) {
        P.disc = R(rx0, y, mh, mh);
        if (rw - mh - g >= 130 * U) P.trace = R(rx0 + mh + g, y, rw - mh - g, mh);
        y += mh + g;
        if (lane) P.lanes[1] = { x: rx0, y: y + 12 * U };
      }
    } else {
      const fw = w - 2 * pad, tH = hd.y0 - g - pad, bTop = hd.y1 + g, bH = bottom - bTop;
      // Above the head: the ECG and the detail figures.
      if (tH >= 280 * U) {
        const eh = Math.min(tH * 0.4, 220 * U), f = Math.min((fw - 2 * g) / 3, tH - eh - g - cap);
        P.ecg = R(pad, pad, fw, eh);
        const x0 = pad + (fw - (3 * f + 2 * g)) / 2;
        if (f >= 64 * U) for (let i = 0; i < 3; i++) P.figs.push(R(x0 + i * (f + g), pad + eh + g, f, f));
      } else if (tH >= 70 * U) {
        const f = tH - cap, ew = Math.max(300 * U, fw * 0.42);
        const nf = f >= 64 * U ? W.clamp(Math.floor((fw - ew + g) / (f + g)), 0, 3) : 0;
        for (let i = 0; i < nf; i++) P.figs.push(R(pad + i * (f + g), pad, f, f));
        const ex = pad + nf * (f + g);
        P.ecg = R(ex, pad, right - ex, tH);
      }
      // Beside the head when it leaves a column free, else below: the disc and the signal map.
      const th = Math.min(titleH, Math.max(bH, 110 * U)), sx = Math.round(hd.x1 + g), sw = right - sx;
      const sTop = P.ecg ? P.ecg.y + P.ecg.h + g : pad, sBot = Math.min(bottom - Math.max(P.read.h, th) - g, hd.y1);
      if (sw >= 220 * U && sBot - sTop >= sw + 130 * U) {
        P.disc = R(sx, sTop, sw, sw);
        P.trace = R(sx, sTop + sw + g, sw, Math.min(sBot - sTop - sw - g, sw * 1.2));
        const tw = Math.min(540 * U, fw - P.read.w - g);
        if (tw >= 250 * U) P.title = R(right - tw, bottom - th, tw, th);
      } else if (bH >= 250 * U) {
        const r1 = bH - Math.max(P.read.h, th) - g;
        P.disc = R(pad, bTop, r1, r1);
        if (fw - r1 - g >= 140 * U) P.trace = R(pad + r1 + g, bTop, fw - r1 - g, r1);
        const tw = Math.min(540 * U, fw - P.read.w - g);
        if (tw >= 250 * U) P.title = R(right - tw, bottom - th, tw, th);
      } else {
        let x = P.read.x + P.read.w + g;
        const tw = Math.min(460 * U, right - x);
        let end = right;
        if (tw >= 250 * U) { P.title = R(right - tw, bottom - th, tw, th); end = P.title.x - g; }
        const d = Math.max(bH, 80 * U);
        if (end - x >= d) { P.disc = R(x, bottom - d, d, d); x += d + g; }
        if (end - x >= 150 * U) P.trace = R(x, bottom - d, end - x, d);
      }
    }
    // Detail crops: the largest standard enlargement whose crop still covers the part.
    const s = H.scale;
    P.details = P.figs.map((r, i) => {
      const d = DETAILS[i], m0 = r.w / (2 * d.rmin * s);
      const pick = RATIOS.find(([m]) => m <= m0);
      const mag = pick ? pick[0] : m0, rad = r.w / (2 * mag * s);
      return { ...d, r, rad, label: pick ? pick[1] : `1 : ${(1 / m0).toFixed(1)}` };
    });
    if (P.ecg) {
      const a = { x: P.ecg.x + 1, y: P.ecg.y + hdr, w: P.ecg.w - 2, h: P.ecg.h - hdr - 1 };
      const cal = Math.round(34 * U), gut = P.ecg.w >= 420 * U ? Math.round(124 * U) : 0;
      P.ecgT = R(a.x + cal, a.y + 6 * U, a.w - cal - gut, a.h - 12 * U);
      P.ecgCal = R(a.x, a.y, cal, a.h); P.ecgGut = gut ? R(a.x + a.w - gut, a.y, gut, a.h) : null;
    }
    P.panels = [P.ecg, P.disc, P.trace, P.read, P.title, ...P.figs.map(r => ({ x: r.x, y: r.y, w: r.w, h: r.h + cap }))].filter(Boolean);
    return P;
  }

  // ---- static layers ------------------------------------------------------------------------------------
  // Branching orthogonal traces down from the grade line: a root system drawn as circuitry.
  function buildTraces() {
    traces = []; pulses = [];
    const r = L.trace;
    if (!r) return;
    const rnd = W.rng(W.S.seed * 29 + 1), a = traceArea(r), cx = a.x + a.w * 0.5;
    const grow = (x, y, dir, depth, len) => {
      const pts = [[x, y]];
      for (let i = 0; i < len; i++) {
        const st = (12 + rnd() * 24) * U;
        if (rnd() < 0.5) x += dir * st; else y += st * 0.8;
        x = W.clamp(x, a.x, a.x + a.w); y = Math.min(y, a.y + a.h);
        pts.push([Math.round(x) + 0.5, Math.round(y) + 0.5]);
        if (depth < 3 && rnd() < 0.3) grow(x, y, rnd() < 0.5 ? -1 : 1, depth + 1, 3 + (rnd() * 4 | 0));
      }
      traces.push(pts);
    };
    for (let k = 0; k < 5; k++) grow(cx + (rnd() - 0.5) * a.w * 0.4, a.y, rnd() < 0.5 ? -1 : 1, 0, 9);
    for (const t of traces) { let len = 0; t.len = [0]; for (let i = 1; i < t.length; i++) { len += Math.hypot(t[i][0] - t[i - 1][0], t[i][1] - t[i - 1][1]); t.len.push(len); } t.total = len; }
    traces = traces.filter(t => t.total > 0);
  }
  const content = r => ({ x: r.x, y: r.y + L.hdr, w: r.w, h: r.h - L.hdr });
  const traceArea = r => { const c = content(r), sx = 34 * U; return { x: c.x + sx + 8 * U, y: c.y + 14 * U, w: c.w - sx - 16 * U, h: c.h - 22 * U, sx: c.x + sx }; };
  const discGeom = r => { const c = content(r); return { cx: c.x + c.w / 2, cy: c.y + c.h / 2, R: Math.min(c.w, c.h) / 2 - 7 * U }; };

  // The head alone, cut away wherever a panel sits so the per-frame glow never lands on one.
  function buildHead() {
    const H = W.Head.out, [x0, y0] = H.at(180, 92), [x1, y1] = H.at(1190, 958);
    const bx = Math.floor(x0), by = Math.floor(y0);
    head = fit(head, Math.ceil(x1) - bx, Math.ceil(y1) - by);
    const x = fresh(head);
    x.translate(H.x - bx, H.y - by); x.scale(H.scale, H.scale);
    W.Head.draw(x, ink);
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'destination-out'; x.fillStyle = '#000';
    for (const r of L.panels) x.fillRect(r.x - bx, r.y - by, r.w, r.h);
    const i0 = L.inner + 1, hw = head.width, hh = head.height;
    x.fillRect(0, 0, i0 - bx, hh); x.fillRect(L.w - i0 - bx, 0, hw, hh); x.fillRect(0, 0, hw, i0 - by); x.fillRect(0, L.h - i0 - by, hw, hh);
    x.globalCompositeOperation = 'source-over';
    L.hb = { x: bx, y: by };
    W.persist(head);
  }

  function buildSheet() {
    const { w, h } = L;
    sheet = fit(sheet, w, h);
    const x = fresh(sheet);
    paper(x, w, h);
    border(x, w, h);
    // The hero: a soft phosphor bloom under the inked lines.
    x.save(); x.filter = `blur(${(5 * U).toFixed(1)}px)`; x.globalCompositeOperation = 'lighter'; x.globalAlpha = 0.5;
    x.drawImage(head, L.hb.x, L.hb.y); x.restore();
    x.drawImage(head, L.hb.x, L.hb.y);
    centerlines(x);
    const blockers = [...L.panels.map(r => grow(r, 8 * U))];
    if (W.S.labels) { dimension(x, blockers); detailTags(x); callouts(x, blockers); }
    if (L.ecg) panelECG(x, L.ecg);
    if (L.disc) panelDisc(x, L.disc);
    if (L.trace) panelTrace(x, L.trace);
    panel(x, L.read, 'UNIT STATUS', L.ro.clock ? 'LOCAL TIME' : '');
    if (L.title) titleBlock(x, L.title);
    L.details.forEach(d => figure(x, d));
    W.persist(sheet);
  }

  function paper(x, w, h) {
    x.fillStyle = PAPER; x.fillRect(0, 0, w, h);
    const hd = L.hd, cx = (hd.x0 + hd.x1) / 2, cy = (hd.y0 + hd.y1) / 2;
    const sheen = x.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.62);
    sheen.addColorStop(0, col(0.075)); sheen.addColorStop(0.45, col(0.03)); sheen.addColorStop(1, col(0));
    x.fillStyle = sheen; x.fillRect(0, 0, w, h);
    const lift = x.createLinearGradient(0, 0, w * 0.5, h * 0.6);
    lift.addColorStop(0, col(0.025)); lift.addColorStop(1, col(0));
    x.fillStyle = lift; x.fillRect(0, 0, w, h);
    // Stock grain: a small tile of tinted specks.
    const tile = W.makeCanvas(128, 128), tc = tile.getContext('2d'), img = tc.createImageData(128, 128), rnd = W.rng(91), c = tint();
    for (let i = 0; i < img.data.length; i += 4) { img.data[i] = c[0]; img.data[i + 1] = c[1]; img.data[i + 2] = c[2]; img.data[i + 3] = rnd() ** 4 * 34; }
    tc.putImageData(img, 0, 0);
    x.fillStyle = x.createPattern(tile, 'repeat'); x.fillRect(0, 0, w, h);
    // Drafting grid inside the frame.
    const i0 = L.inner, fine = 16 * U;
    x.lineWidth = 1;
    for (const [step, a] of [[fine, 0.028], [fine * 5, 0.062]]) {
      x.strokeStyle = col(a); x.beginPath();
      for (let gx = i0 + step; gx < w - i0; gx += step) { x.moveTo(crisp(gx), i0); x.lineTo(crisp(gx), h - i0); }
      for (let gy = i0 + step; gy < h - i0; gy += step) { x.moveTo(i0, crisp(gy)); x.lineTo(w - i0, crisp(gy)); }
      x.stroke();
    }
  }

  // Sheet frame: thin trim line, heavy border, zone references between them, registration and centring marks.
  function border(x, w, h) {
    const { o, inner } = L, iw = w - 2 * inner, ih = h - 2 * inner;
    x.strokeStyle = col(0.32); x.lineWidth = 1; x.strokeRect(crisp(o), crisp(o), Math.round(w - 2 * o) - 1, Math.round(h - 2 * o) - 1);
    x.strokeStyle = col(0.75); x.lineWidth = Math.max(1.5, 2 * U); x.strokeRect(inner, inner, iw, ih);
    const nx = Math.max(4, Math.round(iw / (260 * U))), ny = Math.max(3, Math.round(ih / (260 * U)));
    L.zones = { nx, ny, zw: iw / nx, zh: ih / ny };
    x.strokeStyle = col(0.4); x.lineWidth = 1; x.beginPath();
    for (let i = 1; i < nx; i++) { const gx = crisp(inner + i * iw / nx); x.moveTo(gx, o); x.lineTo(gx, inner); x.moveTo(gx, h - inner); x.lineTo(gx, h - o); }
    for (let j = 1; j < ny; j++) { const gy = crisp(inner + j * ih / ny); x.moveTo(o, gy); x.lineTo(inner, gy); x.moveTo(w - inner, gy); x.lineTo(w - o, gy); }
    x.stroke();
    const mid = (o + inner) / 2;
    for (let i = 0; i < nx; i++) {
      const gx = inner + (i + 0.5) * iw / nx, n = String(i + 1);
      text(x, n, gx, mid, 9.5, { mono: true, a: 0.5, align: 'center', base: 'middle' });
      text(x, n, gx, h - mid, 9.5, { mono: true, a: 0.5, align: 'center', base: 'middle' });
    }
    for (let j = 0; j < ny; j++) {
      const gy = inner + (j + 0.5) * ih / ny, n = String.fromCharCode(65 + j);
      text(x, n, mid, gy, 9.5, { mono: true, a: 0.5, align: 'center', base: 'middle' });
      text(x, n, w - mid, gy, 9.5, { mono: true, a: 0.5, align: 'center', base: 'middle' });
    }
    // Registration targets in the corners, centring arrows at mid-edges.
    x.strokeStyle = col(0.7); x.lineWidth = 1;
    for (const [cx, cy] of [[mid, mid], [w - mid, mid], [mid, h - mid], [w - mid, h - mid]]) {
      const r = L.zs * 0.3;
      x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2);
      x.moveTo(cx - r * 1.7, cy); x.lineTo(cx + r * 1.7, cy); x.moveTo(cx, cy - r * 1.7); x.lineTo(cx, cy + r * 1.7); x.stroke();
    }
    x.fillStyle = col(0.8);
    const tri = (px, py, dx, dy) => { const s = 5 * U; x.beginPath(); x.moveTo(px + dx * s * 1.4, py + dy * s * 1.4); x.lineTo(px - dy * s, py - dx * s); x.lineTo(px + dy * s, py + dx * s); x.fill(); };
    tri(w / 2, o, 0, 1); tri(w / 2, h - o, 0, -1); tri(o, h / 2, 1, 0); tri(w - o, h / 2, -1, 0);
  }

  function chain(x, x0, y0, x1, y1) {
    x.setLineDash([18 * U, 4 * U, 3 * U, 4 * U]); x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke(); x.setLineDash([]);
  }
  function centerlines(x) {
    const H = W.Head.out;
    x.strokeStyle = col(0.34); x.lineWidth = 1;
    for (const [u, v, a, b] of [[963, 548, 100, 104], [1109, 539, 56, 84], [539, 524, 190, 196]]) {
      const [cx, cy] = H.at(u, v), s = H.scale;
      chain(x, cx - a * s, crisp(cy), cx + a * s, crisp(cy)); chain(x, crisp(cx), cy - b * s, crisp(cx), cy + b * s);
    }
  }

  function arrow(x, px, py, dx, dy, len = 9 * U, wid = 2.6 * U) {
    x.beginPath(); x.moveTo(px, py); x.lineTo(px - dx * len - dy * wid, py - dy * len + dx * wid); x.lineTo(px - dx * len + dy * wid, py - dy * len - dx * wid); x.closePath(); x.fill();
  }

  // One overall dimension across the head, with the figure set into a break in the line.
  function dimension(x, blockers) {
    const H = W.Head.out, s = H.scale, [x0, y] = H.at(392, 70), [x1] = H.at(1157, 70);
    const box = { x: x0 - 4 * U, y: y - 10 * U, w: x1 - x0 + 8 * U, h: 20 * U };
    if (box.y < L.inner + 4 * U || hit(box, blockers)) return;
    blockers.push(box);
    const yy = crisp(y), gap = 5 * U, label = '7 650';
    x.strokeStyle = col(0.38); x.lineWidth = 1; x.beginPath();
    x.moveTo(crisp(x0), yy - 6 * U); x.lineTo(crisp(x0), H.at(0, 352)[1]);
    x.moveTo(crisp(x1), yy - 6 * U); x.lineTo(crisp(x1), H.at(0, 418)[1]);
    x.stroke();
    const tw = measure(label, 12, { mono: true }) + 2 * gap, cx = (x0 + x1) / 2;
    x.strokeStyle = col(0.62); x.beginPath(); x.moveTo(x0, yy); x.lineTo(cx - tw / 2, yy); x.moveTo(cx + tw / 2, yy); x.lineTo(x1, yy); x.stroke();
    x.fillStyle = col(0.8); arrow(x, x0, yy, -1, 0); arrow(x, x1, yy, 1, 0);
    text(x, label, cx, yy, 12, { mono: true, a: 0.85, align: 'center', base: 'middle' });
    text(x, 'OVERALL  ·  MM', x1, yy - 9 * U, 9.5, { mono: true, a: 0.42, align: 'right' });
  }

  function detailTags(x) {
    const H = W.Head.out, s = H.scale;
    for (const d of L.details) {
      const [cx, cy] = H.at(d.u, d.v), r = d.rad * s, br = 9.5 * U;
      x.strokeStyle = col(0.62); x.lineWidth = 1; x.setLineDash([7 * U, 4 * U]);
      x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.stroke(); x.setLineDash([]);
      const ca = Math.cos(d.ang), sa = Math.sin(d.ang), bx = cx + ca * (r + 16 * U), by = cy + sa * (r + 16 * U);
      x.strokeStyle = col(0.7); x.beginPath(); x.moveTo(cx + ca * r, cy + sa * r); x.lineTo(bx - ca * br, by - sa * br); x.stroke();
      x.fillStyle = PAPER; x.beginPath(); x.arc(bx, by, br, 0, Math.PI * 2); x.fill(); x.stroke();
      text(x, d.tag, bx, by + 0.5 * U, 11, { wt: 600, a: 0.95, align: 'center', base: 'middle' });
    }
  }

  function callouts(x, blockers) {
    const H = W.Head.out, s = H.scale, sh = 20 * U;
    const bounds = { x: L.pad - 6 * U, y: L.pad - 6 * U, w: L.w - 2 * L.pad + 12 * U, h: L.h - 2 * L.pad + 12 * U };
    const sil = SILHOUETTE.map(([u0, v0, u1, v1]) => { const [a, b] = H.at(u0, v0), [c, d] = H.at(u1, v1); return { x: a, y: b, w: c - a, h: d - b }; });
    for (const c of CALLOUTS) {
      const [ax, ay] = c.at(H), [main, sub] = c.text;
      const tw = measure(main, 12, { ls: 0.08 }) + (sub ? 8 * U + measure(sub, 10.5, { mono: true }) : 0);
      const cands = [];
      if (c.lane != null && L.lanes[c.lane]) cands.push([L.lanes[c.lane].x + 4 * U, L.lanes[c.lane].y, 1]);
      for (const [u, v, dir] of c.cand) { const [ex, ey] = H.at(u, v); cands.push([ex, ey, dir]); }
      for (const [ex, ey, dir] of cands) {
        const tx = ex + dir * (sh + 6 * U), box = { x: dir > 0 ? Math.min(ex, tx) : tx - tw, y: ey - 10 * U, w: Math.abs(tx - ex) + tw, h: 20 * U };
        const inside = box.x >= bounds.x && box.y >= bounds.y && box.x + box.w <= bounds.x + bounds.w && box.y + box.h <= bounds.y + bounds.h;
        if (!inside || hit(box, blockers) || hit(box, sil)) continue;
        blockers.push(box);
        let sx = ax, sy = ay;
        const dx = ex - ax, dy = ey - ay, dl = Math.hypot(dx, dy) || 1;
        if (c.r0) { sx += dx / dl * c.r0 * s; sy += dy / dl * c.r0 * s; }
        x.strokeStyle = col(0.6); x.lineWidth = 1; x.beginPath(); x.moveTo(sx, sy); x.lineTo(ex, crisp(ey)); x.lineTo(ex + dir * sh, crisp(ey)); x.stroke();
        x.fillStyle = col(0.9);
        if (c.r0) arrow(x, sx, sy, -dx / dl, -dy / dl);
        else { x.beginPath(); x.arc(sx, sy, 2.6 * U, 0, Math.PI * 2); x.fill(); }
        let px = dir > 0 ? tx : tx - tw;
        px += text(x, main, px, ey, 12, { ls: 0.08, a: 0.92, base: 'middle' });
        if (sub) text(x, sub, px + 8 * U, ey, 10.5, { mono: true, a: 0.5, base: 'middle' });
        break;
      }
    }
  }

  // Panel: dark field, hairline frame, bright corner brackets, a header rule with the title and channel note.
  function panel(x, r, title, note, fill = true) {
    if (fill) { x.fillStyle = PANEL; x.fillRect(r.x, r.y, r.w, r.h); }
    x.strokeStyle = col(0.42); x.lineWidth = 1; x.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
    const c = 9 * U; x.strokeStyle = col(0.95); x.lineWidth = Math.max(1, 1.5 * U); x.beginPath();
    for (const [cx, cy, sx, sy] of [[r.x, r.y, 1, 1], [r.x + r.w, r.y, -1, 1], [r.x, r.y + r.h, 1, -1], [r.x + r.w, r.y + r.h, -1, -1]]) { x.moveTo(cx + sx * c, cy); x.lineTo(cx, cy); x.lineTo(cx, cy + sy * c); }
    x.stroke(); x.lineWidth = 1;
    if (!title) return;
    const hy = r.y + L.hdr / 2;
    x.strokeStyle = col(0.22); x.beginPath(); x.moveTo(r.x + 1, crisp(r.y + L.hdr)); x.lineTo(r.x + r.w - 1, crisp(r.y + L.hdr)); x.stroke();
    x.fillStyle = col(0.9); x.fillRect(Math.round(r.x + 9 * U), Math.round(hy - 2.5 * U), Math.round(5 * U), Math.round(5 * U));
    if (Array.isArray(title)) title = title.find(t => measure(t, 11, { wt: 600, ls: 0.12 }) <= r.w - 30 * U) || title[title.length - 1];
    const tw = text(x, title, r.x + 20 * U, hy + 0.5 * U, 11, { wt: 600, ls: 0.12, a: 0.88, base: 'middle' });
    if (note && measure(note, 10, { mono: true }) < r.w - tw - 44 * U) text(x, note, r.x + r.w - 9 * U, hy + 0.5 * U, 10, { mono: true, a: 0.45, align: 'right', base: 'middle' });
  }

  function panelECG(x, r) {
    panel(x, r, ['CORE OSCILLATION', 'CORE OSC.'], 'CH-01  ·  25 MM/S  ·  10 MM/MV');
    const t = L.ecgT, a = { x: r.x + 1, y: r.y + L.hdr + 1, w: r.w - 2, h: r.h - L.hdr - 2 }, step = 6 * U;
    x.save(); x.beginPath(); x.rect(a.x, a.y, a.w, a.h); x.clip();
    for (const [st, al] of [[step, 0.045], [step * 5, 0.1]]) {
      x.strokeStyle = col(al); x.beginPath();
      for (let gx = t.x; gx < a.x + a.w; gx += st) { x.moveTo(crisp(gx), a.y); x.lineTo(crisp(gx), a.y + a.h); }
      for (let gy = ecgMid() - Math.floor((ecgMid() - a.y) / st) * st; gy < a.y + a.h; gy += st) { x.moveTo(t.x, crisp(gy)); x.lineTo(a.x + a.w, crisp(gy)); }
      x.stroke();
    }
    x.restore();
    // Calibration pulse: 1 mV for 200 ms, as a recorder prints at the start of a strip.
    const c = L.ecgCal, mid = crisp(ecgMid()), amp = ecgAmp();
    x.strokeStyle = col(0.75); x.lineWidth = Math.max(1, 1.2 * U); x.beginPath();
    x.moveTo(c.x + 6 * U, mid); x.lineTo(c.x + 11 * U, mid); x.lineTo(c.x + 11 * U, mid - amp); x.lineTo(c.x + 23 * U, mid - amp); x.lineTo(c.x + 23 * U, mid); x.lineTo(c.x + 28 * U, mid); x.stroke();
    text(x, '1mV', c.x + 17 * U, mid + 13 * U, 8.5, { mono: true, a: 0.45, align: 'center' });
    x.strokeStyle = col(0.25); x.lineWidth = 1; x.beginPath(); x.moveTo(crisp(t.x - 1), a.y); x.lineTo(crisp(t.x - 1), a.y + a.h);
    if (L.ecgGut) { x.moveTo(crisp(L.ecgGut.x), a.y); x.lineTo(crisp(L.ecgGut.x), a.y + a.h); }
    x.stroke();
    if (L.ecgGut) { const g = L.ecgGut; x.fillStyle = PANEL; x.fillRect(g.x + 1, g.y + 1, g.w - 1, g.h - 2); }
  }
  const ecgMid = () => L.ecgT.y + L.ecgT.h * 0.64;
  const ecgAmp = () => L.ecgT.h * 0.4;

  function panelDisc(x, r) {
    panel(x, r, ['AUDITORY DISC', 'DISC A-3'], 'A-3');
    const { cx, cy, R: rr } = discGeom(r);
    x.strokeStyle = col(0.3); x.lineWidth = 1;
    chain(x, cx - rr - 4 * U, crisp(cy), cx + rr + 4 * U, crisp(cy)); chain(x, crisp(cx), cy - rr - 4 * U, crisp(cx), cy + rr + 4 * U);
    x.strokeStyle = col(0.7); x.beginPath(); x.arc(cx, cy, rr, 0, Math.PI * 2); x.stroke();
    x.strokeStyle = col(0.3); x.beginPath(); x.arc(cx, cy, rr * 0.86, 0, Math.PI * 2); x.moveTo(cx + rr * 0.24, cy); x.arc(cx, cy, rr * 0.24, 0, Math.PI * 2); x.stroke();
    x.strokeStyle = col(0.6); x.beginPath();
    for (let i = 0; i < 72; i++) {
      const a = i / 72 * Math.PI * 2, l = i % 6 ? 4 * U : 8 * U;
      x.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); x.lineTo(cx + Math.cos(a) * (rr - l), cy + Math.sin(a) * (rr - l));
    }
    x.stroke();
    if (rr > 60 * U) for (const [deg, lab] of [[0, '090'], [90, '180'], [180, '270'], [270, '000']]) {
      const a = deg * Math.PI / 180, q = rr - 17 * U;
      text(x, lab, cx + Math.cos(a) * q, cy + Math.sin(a) * q, 8.5, { mono: true, a: 0.5, align: 'center', base: 'middle' });
    }
  }

  function panelTrace(x, r) {
    panel(x, r, ['ROOT INTRUSION MAP', 'ROOT MAP'], 'DEPTH  M');
    const a = traceArea(r), c = content(r);
    // Grade line and depth scale.
    x.strokeStyle = col(0.4); x.lineWidth = 1; x.setLineDash([5 * U, 4 * U]);
    x.beginPath(); x.moveTo(a.sx, crisp(a.y)); x.lineTo(c.x + c.w - 8 * U, crisp(a.y)); x.stroke(); x.setLineDash([]);
    x.beginPath(); x.moveTo(crisp(a.sx), a.y); x.lineTo(crisp(a.sx), a.y + a.h);
    for (let i = 0; i <= 8; i++) { const yy = crisp(a.y + a.h * i / 8), l = i % 2 ? 3 * U : 6 * U; x.moveTo(a.sx, yy); x.lineTo(a.sx - l, yy); }
    x.stroke();
    for (let i = 0; i <= 4; i++) text(x, i ? `-${i * 2}` : '0', a.sx - 9 * U, a.y + a.h * i / 4, 9, { mono: true, a: 0.5, align: 'right', base: 'middle' });
    x.strokeStyle = col(0.5); x.lineWidth = Math.max(1, 1.2 * U); x.lineJoin = 'miter';
    for (const t of traces) { x.beginPath(); t.forEach(([px, py], i) => i ? x.lineTo(px, py) : x.moveTo(px, py)); x.stroke(); }
    x.fillStyle = col(0.9);
    for (const t of traces) { const [ex, ey] = t[t.length - 1], q = 2 * U; x.fillRect(ex - q, ey - q, q * 2, q * 2); }
  }

  // Title block: identity, unit number, and the drawing register with a first-angle projection symbol.
  function titleBlock(x, r) {
    x.fillStyle = PANEL; x.fillRect(r.x, r.y, r.w, r.h);
    x.strokeStyle = col(0.8); x.lineWidth = Math.max(1.5, 1.6 * U); x.strokeRect(r.x, r.y, r.w, r.h);
    const top = Math.round(r.h * 0.6), uw = Math.round(Math.min(r.w * 0.26, 130 * U)), lx = r.x + 10 * U;
    x.strokeStyle = col(0.45); x.lineWidth = 1; x.beginPath();
    x.moveTo(r.x, crisp(r.y + top)); x.lineTo(r.x + r.w, crisp(r.y + top));
    x.moveTo(crisp(r.x + r.w - uw), r.y); x.lineTo(crisp(r.x + r.w - uw), r.y + top);
    x.stroke();
    const tb = (label, value, cx, cw, size = 13, o = {}) => {
      text(x, label, cx + 8 * U, r.y + top + 13 * U, 8.5, { mono: true, a: 0.45 });
      text(x, value, cx + 8 * U, r.y + r.h - 9 * U, size, { wt: 500, ls: 0.06, a: 0.88, ...o });
    };
    text(x, 'TITLE', lx, r.y + 14 * U, 8.5, { mono: true, a: 0.45 });
    const nameSize = Math.min(34, (top / U) * 0.36, ((r.w - uw) / U - 24) / 6.4);
    text(x, 'SENTINEL', lx, r.y + top * 0.64, nameSize, { wt: 600, ls: 0.26, a: 0.96 });
    text(x, 'CLASS IV CRANIAL ASSEMBLY  ·  DORMANT', lx, r.y + top - 9 * U, Math.min(10, nameSize * 0.42), { ls: 0.12, a: 0.6 });
    const ux = r.x + r.w - uw + 8 * U;
    text(x, 'UNIT', ux, r.y + 14 * U, 8.5, { mono: true, a: 0.45 });
    text(x, '07', r.x + r.w - 10 * U, r.y + top - 8 * U, Math.min(48, (top / U) * 0.62), { wt: 300, a: 0.98, align: 'right' });
    const proj = r.w >= 400 * U, cells = proj ? [0.31, 0.2, 0.2, 0.11, 0.18] : [0.36, 0.24, 0.24, 0.16];
    const vals = [['DWG NO', 'KX-1147-03'], ['SCALE', '1 : 40'], ['SHEET', '3 OF 9'], ['REV', 'D']];
    let cx = r.x;
    x.beginPath();
    cells.forEach((f, i) => { if (i) { x.moveTo(crisp(cx), r.y + top); x.lineTo(crisp(cx), r.y + r.h); } cx += r.w * f; });
    x.stroke();
    cx = r.x;
    vals.forEach(([k, v], i) => { tb(k, v, cx, r.w * cells[i], i === 0 ? 12 : 13, i === 0 ? { mono: true, ls: 0 } : {}); cx += r.w * cells[i]; });
    if (proj) {
      // First-angle projection: the truncated cone in elevation, then its end view.
      const pw = r.w * cells[4], py = r.y + top + (r.h - top) / 2, s = Math.min((r.h - top) * 0.28, pw * 0.14);
      const ex = cx + pw * 0.3, vx = cx + pw * 0.72;
      x.strokeStyle = col(0.8); x.beginPath();
      x.moveTo(ex - s, py - s * 0.55); x.lineTo(ex + s, py - s); x.lineTo(ex + s, py + s); x.lineTo(ex - s, py + s * 0.55); x.closePath();
      x.moveTo(vx + s, py); x.arc(vx, py, s, 0, Math.PI * 2); x.moveTo(vx + s * 0.55, py); x.arc(vx, py, s * 0.55, 0, Math.PI * 2); x.stroke();
      x.strokeStyle = col(0.35); chain(x, ex - s * 1.5, crisp(py), vx + s * 1.5, crisp(py)); chain(x, crisp(vx), py - s * 1.4, crisp(vx), py + s * 1.4);
    }
    const c = 9 * U; x.strokeStyle = col(1); x.lineWidth = Math.max(1, 1.5 * U); x.beginPath();
    for (const [qx, qy, sx, sy] of [[r.x, r.y, 1, 1], [r.x + r.w, r.y, -1, 1], [r.x, r.y + r.h, 1, -1], [r.x + r.w, r.y + r.h, -1, -1]]) { x.moveTo(qx + sx * c, qy); x.lineTo(qx, qy); x.lineTo(qx, qy + sy * c); }
    x.stroke(); x.lineWidth = 1;
  }

  // A detail view: the same drawing, enlarged about the part, with its caption beneath.
  function figure(x, d) {
    const r = d.r, m = r.w / (2 * d.rad);
    x.fillStyle = PANEL; x.fillRect(r.x, r.y, r.w, r.h);
    x.save(); x.beginPath(); x.rect(r.x + 1, r.y + 1, r.w - 2, r.h - 2); x.clip();
    x.strokeStyle = col(0.04); x.beginPath();
    for (let q = 10 * U; q < r.w; q += 10 * U) { x.moveTo(crisp(r.x + q), r.y); x.lineTo(crisp(r.x + q), r.y + r.h); x.moveTo(r.x, crisp(r.y + q)); x.lineTo(r.x + r.w, crisp(r.y + q)); }
    x.stroke();
    x.translate(r.x + r.w / 2 - d.u * m, r.y + r.h / 2 - d.v * m); x.scale(m, m);
    W.Head.draw(x, ink);
    x.restore();
    x.strokeStyle = col(0.3); x.lineWidth = 1;
    chain(x, r.x + 4 * U, crisp(r.y + r.h / 2), r.x + r.w - 4 * U, crisp(r.y + r.h / 2)); chain(x, crisp(r.x + r.w / 2), r.y + 4 * U, crisp(r.x + r.w / 2), r.y + r.h - 4 * U);
    panel(x, r, '', '', false);
    const y1 = r.y + r.h + 15 * U, y2 = y1 + 14 * U;
    const head = `DETAIL ${d.tag}`, hw = measure(head, 11.5, { wt: 600, ls: 0.14 }), sw = measure(d.label, 10, { mono: true });
    text(x, head, r.x, y1, 11.5, { wt: 600, ls: 0.14, a: 0.92 });
    if (hw + sw + 10 * U <= r.w) text(x, d.label, r.x + r.w, y1, 10, { mono: true, a: 0.55, align: 'right' });
    let name = d.name;
    while (name.length > 4 && measure(name, 10, { ls: 0.08 }) > r.w) name = name.slice(0, -1);
    text(x, name, r.x, y2, 10, { ls: 0.08, a: 0.55 });
  }

  // ---- ECG ------------------------------------------------------------------------------------------------
  // ECG sample s seconds after a beat, with beats every per seconds: QRS spike and T wave after it, and the
  // P wave of the next beat ahead of it.
  const ecgShape = (s, per) => {
    const g = (c, w, a) => a * Math.exp(-(((s - c) / w) ** 2));
    return g(0.06, 0.022, -0.12) + g(0.1, 0.024, 1) + g(0.15, 0.028, -0.3) + g(0.42, 0.08, 0.26) + (per > 0.6 ? g(per - 0.1, 0.045, 0.11) : 0);
  };
  // A strip that's already running: synthesize the last few seconds at the current rate, in step with W.Pulse.
  function prefill(n) {
    ecg = new Float32Array(n); ecgX = 0; ecgAcc = 0;
    const Pu = W.Pulse, per = 60 / W.clamp(Pu.bpm || W.S.bpm, 20, 200), speed = n / 4;
    const last = -(Pu.sinceBeat < per ? Pu.sinceBeat : Pu.phase * per);
    for (let i = 0; i < n; i++) {
      const tt = (i - n + 1) / speed, b = tt >= last ? last : last - per * Math.ceil((last - tt) / per);
      ecg[i] = ecgShape(tt - b, per) + (Math.random() - 0.5) * 0.02;
    }
    ecgSynth = last;
  }

  function drawECG(ctx, t, dt) {
    const e = L.ecgT, Pu = W.Pulse, n = ecg.length, speed = n / 4;
    // The prefilled strip already runs up to now: start recording from the next frame.
    if (ecgSynth != null) { ecgSynthAt = t + ecgSynth; ecgSynth = null; } else ecgAcc = Math.min(ecgAcc + speed * dt, n);
    const lastBeat = Math.max(Pu.beats.length ? Pu.beats[Pu.beats.length - 1] : -9, ecgSynthAt), per = 60 / Math.max(20, Pu.bpm);
    while (ecgAcc >= 1) {
      ecgAcc -= 1;
      const tt = t - ecgAcc / speed;
      const audio = W.S.audioreact ? W.audio.level : 0;
      ecg[ecgX] = ecgShape(tt - lastBeat, per) * (1 + Pu.wake * 0.6) + (Math.random() - 0.5) * 0.02 + audio * 0.15 * Math.sin(tt * 40);
      ecgX = (ecgX + 1) % n;
    }
    const mid = ecgMid(), amp = ecgAmp(), x0 = e.x;
    ctx.save(); ctx.beginPath(); ctx.rect(e.x, e.y - 4 * U, e.w, e.h + 8 * U); ctx.clip();
    ctx.lineJoin = 'round';
    const path = new Path2D();
    for (let i = 0; i < n; i++) { const y = mid - ecg[(ecgX + i) % n] * amp; if (i) path.lineTo(x0 + i, y); else path.moveTo(x0, y); }
    for (const [lw, a] of [[5 * U, 0.14], [1.5 * U, 1]]) {
      const fade = ctx.createLinearGradient(e.x, 0, e.x + e.w * 0.35, 0);
      fade.addColorStop(0, col(0)); fade.addColorStop(1, a < 1 ? col(a) : hot(0.95));
      ctx.strokeStyle = fade; ctx.lineWidth = lw; ctx.stroke(path);
    }
    const hy = mid - ecg[(ecgX + n - 1) % n] * amp, hx = e.x + n - 1;
    ctx.globalCompositeOperation = 'lighter';
    const gl = ctx.createRadialGradient(hx, hy, 0, hx, hy, 10 * U);
    gl.addColorStop(0, col(0.6)); gl.addColorStop(1, col(0));
    ctx.fillStyle = gl; ctx.fillRect(hx - 10 * U, hy - 10 * U, 20 * U, 20 * U);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = hot(1); ctx.beginPath(); ctx.arc(hx, hy, 2.4 * U, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    const bpm = `${Math.round(Pu.bpm)}`, state = Pu.wake > 0.2 ? '▲ STIRRING' : 'DORMANT';
    if (L.ecgGut) {
      const g = L.ecgGut, gx = g.x + 14 * U;
      text(ctx, 'RATE', gx, g.y + 18 * U, 8.5, { mono: true, a: 0.45 });
      text(ctx, bpm, gx, g.y + 18 * U + Math.min(44, g.h / U * 0.42) * U, Math.min(46, g.h / U * 0.44), { wt: 300, hot: true, a: 0.95 });
      text(ctx, 'BPM', gx, g.y + g.h - 26 * U, 10, { mono: true, a: 0.6 });
      text(ctx, state, gx, g.y + g.h - 11 * U, 10, { mono: true, a: Pu.wake > 0.2 ? 0.95 : 0.5 });
    } else {
      text(ctx, `${bpm} BPM  ${state}`, e.x + e.w - 4 * U, e.y + 4 * U, 10.5, { mono: true, a: 0.8, align: 'right', base: 'top' });
    }
  }

  // ---- per-frame instruments --------------------------------------------------------------------------
  function drawDisc(ctx, t) {
    const { cx, cy, R: rr } = discGeom(L.disc), A = W.audio, r = rr * 0.86;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(t * 0.15);
    ctx.strokeStyle = col(0.75); ctx.lineWidth = 1; ctx.beginPath();
    for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2, l = i % 4 ? 0.05 : 0.12; ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); ctx.lineTo(Math.cos(a) * r * (1 - l), Math.sin(a) * r * (1 - l)); }
    ctx.stroke();
    ctx.rotate(-t * 0.55); ctx.lineWidth = 2.6 * U; ctx.strokeStyle = col(0.9);
    ctx.beginPath(); for (let i = 0; i < 3; i++) { ctx.moveTo(Math.cos(i * 2.09) * r * 0.66, Math.sin(i * 2.09) * r * 0.66); ctx.arc(0, 0, r * 0.66, i * 2.09, i * 2.09 + 0.85); } ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = hot(0.85); ctx.lineWidth = 1.4 * U; ctx.beginPath();
    for (let i = 0; i < 48; i++) {
      const a = i / 48 * Math.PI * 2 - Math.PI / 2, v = W.S.audioreact ? A.bins[i] : 0, r0 = rr * 0.28;
      const l = rr * 0.24 * Math.max(v, 0.15 + 0.1 * Math.sin(t * 2 + i * 0.7));
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); ctx.lineTo(cx + Math.cos(a) * (r0 + l), cy + Math.sin(a) * (r0 + l));
    }
    ctx.stroke();
    ctx.fillStyle = hot(1); ctx.beginPath(); ctx.arc(cx, cy, 2.6 * U, 0, Math.PI * 2); ctx.fill();
  }

  function drawPulses(ctx, dt) {
    if (!traces.length) return;
    const Pu = W.Pulse;
    if (Pu.sinceBeat === 0 || (pulses.length < 3 && Math.random() < dt * 0.5)) {
      for (let i = 0; i < 3 && pulses.length < 24; i++) pulses.push({ tr: traces[(Math.random() * traces.length) | 0], d: 0, v: (60 + Math.random() * 90) * U });
    }
    for (let i = pulses.length - 1; i >= 0; i--) {
      const p = pulses[i], tr = p.tr; p.d += p.v * dt;
      if (p.d >= tr.total) { pulses.splice(i, 1); continue; }
      let k = 1; while (k < tr.length - 1 && tr.len[k] < p.d) k++;
      const f = (p.d - tr.len[k - 1]) / Math.max(1e-3, tr.len[k] - tr.len[k - 1]);
      const x = tr[k - 1][0] + (tr[k][0] - tr[k - 1][0]) * f, y = tr[k - 1][1] + (tr[k][1] - tr[k - 1][1]) * f;
      ctx.fillStyle = col(0.22); ctx.beginPath(); ctx.arc(x, y, 6 * U, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = hot(1); ctx.fillRect(x - 1.5 * U, y - 1.5 * U, 3 * U, 3 * U);
    }
  }

  const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'], MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const pad = (n, k = 2) => String(n).padStart(k, '0');
  const hm = hr => { hr = ((hr % 24) + 24) % 24; const h = Math.floor(hr), m = Math.floor((hr - h) * 60); return W.S.use24h ? `${pad(h)}:${pad(m)}` : `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`; };

  // The readout is lettered into its own canvas only when a shown value changes (about once a second).
  function drawReadout(ctx, env) {
    const r = L.read, ro = L.ro, d = env.date, now = Date.now();
    const bx = r.x + 1, by = r.y + L.hdr + 1, bw = r.w - 2, bh = r.h - L.hdr - 2;
    const key = [d.getHours(), d.getMinutes(), d.getSeconds(), Math.floor(now / 1000), env.weather, W.Pulse.wake > 0.2].join('|');
    if (key !== readKey || !readC) {
      readKey = key;
      readC = fit(readC, Math.max(1, Math.round(bw)), Math.max(1, Math.round(bh)));
      const x = fresh(readC), ip = ro.ip;
      let dx = ip;
      if (ro.clock) {
        const k = ro.k, hh = d.getHours(), time = W.S.use24h ? `${pad(hh)}:${pad(d.getMinutes())}` : `${hh % 12 || 12}:${pad(d.getMinutes())}`;
        const ty = ip + ro.timeH;
        const tw = text(x, time, ip, ty, 50 * k, { wt: 300, hot: true, a: 0.96 });
        text(x, `${W.S.use24h ? '' : (hh < 12 ? 'AM ' : 'PM ')}:${pad(d.getSeconds())}`, ip + tw + 7 * U, ty, 14 * k, { mono: true, a: 0.6 });
        const night = env.h < env.st.rise || env.h >= env.st.set;
        text(x, `${DAYS[d.getDay()]} ${pad(d.getDate())} ${MON[d.getMonth()]} ${d.getFullYear()}  ·  ${night ? 'SUNRISE' : 'SUNSET'} ${hm(night ? env.st.rise : env.st.set)}`, ip, ty + 20 * U, 11, { mono: true, a: 0.72 });
        dx = ip * 2 + ro.clockW;
        x.strokeStyle = col(0.22); x.lineWidth = 1; x.beginPath(); x.moveTo(crisp(dx), ip * 0.5); x.lineTo(crisp(dx), bh - ip * 0.5); x.stroke();
        dx += ip;
      }
      // Dormancy counter: running since a fixed date centuries ago.
      const since = (now - Date.UTC(1714, 2, 9, 4, 0, 0)) / 1000, yrs = Math.floor(since / 31557600), rem = since - yrs * 31557600;
      const dd = Math.floor(rem / 86400), h2 = Math.floor(rem % 86400 / 3600), m2 = Math.floor(rem % 3600 / 60), s2 = Math.floor(rem % 60);
      const hum = { clear: 86, mist: 97, rain: 100 }[env.weather] - Math.round(env.light * 8);
      const lines = [
        ['DORMANT', `${yrs}Y ${pad(dd, 3)}D ${pad(h2)}:${pad(m2)}:${pad(s2)}`],
        ['MOSS COVER', `${(71 + (W.S.seed % 17) + Math.sin(d / 8.64e7) * 0.4).toFixed(1)}%`],
        ['AMBIENT', `${{ clear: 'CLEAR', mist: 'MIST', rain: 'RAIN' }[env.weather]}  RH ${hum}%  ${Math.round(env.light * 42)} KLX`],
        ['OPTIC', W.Pulse.wake > 0.2 ? 'TRACKING' : 'IDLE  // LOW POWER']
      ];
      const y0 = ro.clock ? Math.max(ip, ip + (ro.clockH - ro.dataH) / 2) : ip;
      lines.forEach(([kk, v], i) => {
        const yy = y0 + i * ro.rowH + ro.rowH * 0.7;
        text(x, kk, dx, yy, 10, { mono: true, a: 0.45 });
        text(x, v, dx + ro.labelW, yy, 12, { mono: true, a: 0.88 });
      });
    }
    ctx.drawImage(readC, bx, by);
  }

  // The eye, in the same place and gaze as on the jungle screen, under a targeting reticle.
  function drawEye(ctx, s, t) {
    const H = W.Head.out, [ex, ey, er] = W.eyeAt ? W.eyeAt({ x: s.x }) : [H.eyePx[0], H.eyePx[1], H.eyeR];
    const Pu = W.Pulse, g = Pu.glow;
    ctx.globalCompositeOperation = 'lighter';
    const halo = ctx.createRadialGradient(ex, ey, 0, ex, ey, er * 5);
    halo.addColorStop(0, col(0.6 * Math.min(1, g))); halo.addColorStop(0.22, col(0.16 * g)); halo.addColorStop(1, col(0));
    ctx.fillStyle = halo; ctx.fillRect(ex - er * 5, ey - er * 5, er * 10, er * 10);
    const core = ctx.createRadialGradient(ex, ey, 0, ex, ey, er * 0.75);
    core.addColorStop(0, hot(Math.min(1, 0.7 * g))); core.addColorStop(1, col(0));
    ctx.fillStyle = core; ctx.fillRect(ex - er, ey - er, er * 2, er * 2);
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = col(0.85); ctx.lineWidth = Math.max(1, 1.2 * U);
    ctx.save(); ctx.translate(ex, ey); ctx.rotate(t * 0.6);
    ctx.beginPath(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.25; ctx.moveTo(Math.cos(a) * er * 2, Math.sin(a) * er * 2); ctx.arc(0, 0, er * 2, a, a + 1.0); } ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = col(0.7); ctx.beginPath();
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, c = Math.cos(a), sn = Math.sin(a); ctx.moveTo(ex + c * er * 2.08, ey + sn * er * 2.08); ctx.lineTo(ex + c * er * 2.3, ey + sn * er * 2.3); }
    ctx.stroke();
    if (Pu.wake > 0.05) {
      // Stirring: a lock box closes in on the eye.
      const k = 3.4 - Pu.wake * 0.8, q = er * k, c = er * 0.7;
      ctx.globalAlpha = Math.min(1, Pu.wake * 2); ctx.strokeStyle = hot(0.9); ctx.beginPath();
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ctx.moveTo(ex + sx * q, ey + sy * (q - c)); ctx.lineTo(ex + sx * q, ey + sy * q); ctx.lineTo(ex + sx * (q - c), ey + sy * q); }
      ctx.stroke();
      text(ctx, 'LOCK', ex + q, ey - q - 5 * U, 9.5, { mono: true, a: 0.9, align: 'right' });
      ctx.globalAlpha = 1;
    }
  }

  function drawFigures(ctx, t) {
    const vk = (t * 0.25) % 1, g = W.Pulse.glow;
    for (const d of L.details) {
      const r = d.r;
      ctx.fillStyle = col(0.16); ctx.fillRect(r.x + 1, Math.round(r.y + 1 + (r.h - 2) * vk), r.w - 2, Math.max(1, 1.5 * U));
      if (d.tag !== 'A') continue;
      const m = r.w / (2 * d.rad), cx = r.x + r.w / 2, cy = r.y + r.h / 2, rr = 30 * m;
      ctx.save(); ctx.beginPath(); ctx.rect(r.x + 1, r.y + 1, r.w - 2, r.h - 2); ctx.clip();
      ctx.globalCompositeOperation = 'lighter';
      const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, rr);
      halo.addColorStop(0, col(0.45 * Math.min(1, g))); halo.addColorStop(1, col(0));
      ctx.fillStyle = halo; ctx.fillRect(cx - rr, cy - rr, rr * 2, rr * 2);
      ctx.restore();
    }
  }

  function crosshair(ctx, s, ox, w, h) {
    const mx = W.mouse.x - s.x - ox, my = W.mouse.y, since = performance.now() - W.mouse.at;
    if (since >= 4000 || mx < 0 || mx > L.w || my < 0) return;
    const Z = L.zones, zx = W.clamp(Math.floor((mx - L.inner) / Z.zw), 0, Z.nx - 1), zy = W.clamp(Math.floor((my - L.inner) / Z.zh), 0, Z.ny - 1);
    ctx.globalAlpha = W.smooth(4000, 2500, since);
    ctx.strokeStyle = col(0.42); ctx.lineWidth = 1; ctx.beginPath();
    ctx.moveTo(crisp(mx), 0); ctx.lineTo(crisp(mx), h); ctx.moveTo(-ox, crisp(my)); ctx.lineTo(w - ox, crisp(my)); ctx.stroke();
    const q = 8 * U; ctx.strokeStyle = hot(0.95); ctx.strokeRect(crisp(mx - q), crisp(my - q), Math.round(q * 2), Math.round(q * 2));
    text(ctx, `ZONE ${String.fromCharCode(65 + zy)}${zx + 1}   X ${(mx / L.w * 100).toFixed(1)}  Y ${(my / L.h * 100).toFixed(1)}`, mx + 13 * U, my + 12 * U, 10, { mono: true, a: 0.92, base: 'top' });
    ctx.globalAlpha = 1;
  }

  // ---- lifecycle ------------------------------------------------------------------------------------------
  function ensureStatic() {
    const S = W.S, H = W.Head.out;
    const k = [S.tint, W.L.bw, W.L.h, S.labels, S.showclock && S.clockpos === 'blueprint', S.clocksize, S.use24h, S.seed, H.x, H.y, H.scale].join('|');
    if (k === staticKey && sheet) return;
    staticKey = k;
    L = plan(W.L.bw, W.L.h);
    buildTraces();
    buildHead();
    buildSheet();
    readKey = '';
    if (L.ecg) { const n = Math.max(2, Math.round(L.ecgT.w)); if (!ecg || ecg.length !== n) prefill(n); }
  }

  // A rebuild cleared W.persist's list, so start from new canvases.
  function init() { staticKey = ''; sheet = head = readC = null; ecg = null; pulses = []; }
  function relayout() { staticKey = ''; }

  function draw(ctx, cv, env, t, dt, s) {
    const w = s.w, h = W.L.h, Pu = W.Pulse;
    ensureStatic();
    const ox = Math.floor((w - W.L.bw) / 2);
    if (w > W.L.bw) { ctx.fillStyle = PAPER; ctx.fillRect(0, 0, w, h); }
    ctx.drawImage(sheet, ox, 0);
    ctx.save(); ctx.translate(ox, 0);
    // Heartbeat: the head's lines brighten on each beat and when it stirs.
    const hb = L.hb, lift = Math.min(0.55, 0.16 * Pu.beat + 0.3 * Pu.wake);
    ctx.globalCompositeOperation = 'lighter';
    if (lift > 0.01) { ctx.globalAlpha = lift; ctx.drawImage(head, hb.x, hb.y); }
    // Scan sweep: the lines flare as the beam passes.
    if (W.S.scanline) {
      const k = (t % 9) / 9, bx = (k * 1.3 - 0.15) * L.w, band = 90 * U;
      const x0 = Math.max(hb.x, bx - band), x1 = Math.min(hb.x + head.width, bx);
      if (x1 > x0) { ctx.globalAlpha = 0.75; ctx.drawImage(head, x0 - hb.x, 0, x1 - x0, head.height, x0, hb.y, x1 - x0, head.height); }
      ctx.globalAlpha = 1;
      if (bx > 0 && bx < L.w) {
        const trail = ctx.createLinearGradient(bx - band, 0, bx, 0);
        trail.addColorStop(0, col(0)); trail.addColorStop(1, col(0.035));
        ctx.fillStyle = trail; ctx.fillRect(bx - band, L.inner, band, h - 2 * L.inner);
        ctx.fillStyle = col(0.32); ctx.fillRect(bx, L.inner, Math.max(1, 1.2 * U), h - 2 * L.inner);
      }
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    drawEye(ctx, s, t);
    if (L.ecg) drawECG(ctx, t, dt);
    if (L.disc) drawDisc(ctx, t);
    drawPulses(ctx, dt);
    drawReadout(ctx, env);
    drawFigures(ctx, t);
    crosshair(ctx, s, ox, w, h);
    ctx.restore();
  }

  return { init, draw, relayout };
})();
