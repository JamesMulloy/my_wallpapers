// The blueprint screen: the same head as a glowing wireframe on a drafting grid, with panels around it.
// Static parts (grid, frames, labels, tinted wireframe) are cached and rebuilt only when the tint or layout
// changes; per frame it draws the scan sweep, the eye, the ECG trace, the rotating disc schematic, signals
// running along the root traces, the readout with the clock, callouts and the cursor crosshair.
W.Blueprint = (() => {
  const TINTS = { amber: [255, 168, 60], cyan: [90, 210, 255], green: [120, 255, 150], red: [255, 90, 70], white: [230, 236, 245] };
  let base = null, wire = null, views = [], tintKey = '', traces = [], pulses = [], ecg = null, ecgX = 0, ecgLast = 0;
  let P = null; // panel rectangles in screen pixels

  const tint = () => TINTS[W.S.tint] || TINTS.amber;
  const col = (a, k = 1) => { const c = tint(); return `rgba(${c[0] * k | 0},${c[1] * k | 0},${c[2] * k | 0},${a})`; };
  const font = (px, weight = 400) => `${weight} ${Math.round(px * W.L.sc)}px Consolas, "Cascadia Mono", "Courier New", monospace`;

  function panels(w, h) {
    const m = 0.025 * h, vs = W.Head.out.views[0].c.width;
    return {
      views: [0, 1, 2].map(i => ({ x: m * 1.4, y: h * 0.06 + i * (vs + m * 1.5), w: vs, h: vs })),
      ecg: { x: w * 0.66, y: h * 0.08, w: w * 0.31, h: h * 0.22 },
      disc: { x: w * 0.68, y: h * 0.38, w: h * 0.24, h: h * 0.24 },
      trace: { x: w * 0.68 + h * 0.27, y: h * 0.36, w: w * 0.29 - h * 0.27, h: h * 0.44 },
      read: { x: m * 1.4, y: h * 0.765, w: Math.max(w * 0.2, h * 0.36), h: h * 0.2 }
    };
  }

  // Tint a white-on-transparent canvas.
  function tinted(src) {
    const c = W.makeCanvas(src.width, src.height), x = c.getContext('2d');
    x.drawImage(src, 0, 0);
    x.globalCompositeOperation = 'multiply'; x.fillStyle = W.rgb(tint()); x.fillRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = 'destination-in'; x.drawImage(src, 0, 0);
    W.persist(c); return c;
  }

  function buildBase(w, h) {
    const sc = W.L.sc;
    base = W.makeCanvas(w, h);
    const x = base.getContext('2d');
    x.fillStyle = '#0a0907'; x.fillRect(0, 0, w, h);
    const v = x.createRadialGradient(w * 0.45, h * 0.5, 0, w * 0.45, h * 0.5, w * 0.7);
    v.addColorStop(0, col(0.05)); v.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = v; x.fillRect(0, 0, w, h);
    // Drafting grid: fine and major lines.
    const g = 24 * sc;
    x.lineWidth = 1;
    for (const [step, a] of [[g, 0.045], [g * 5, 0.09]]) {
      x.strokeStyle = col(a); x.beginPath();
      for (let gx = 0; gx < w; gx += step) { x.moveTo(Math.round(gx) + 0.5, 0); x.lineTo(Math.round(gx) + 0.5, h); }
      for (let gy = 0; gy < h; gy += step) { x.moveTo(0, Math.round(gy) + 0.5); x.lineTo(w, Math.round(gy) + 0.5); }
      x.stroke();
    }
    // Sheet border with ticks.
    const m = 0.012 * h;
    x.strokeStyle = col(0.45); x.strokeRect(m + 0.5, m + 0.5, w - m * 2, h - m * 2);
    x.strokeStyle = col(0.3); x.beginPath();
    for (let t = 0; t < w; t += g) { const L = (Math.round(t / g) % 5 ? 4 : 9) * sc; x.moveTo(t, m); x.lineTo(t, m + L); x.moveTo(t, h - m); x.lineTo(t, h - m - L); }
    for (let t = 0; t < h; t += g) { const L = (Math.round(t / g) % 5 ? 4 : 9) * sc; x.moveTo(m, t); x.lineTo(m + L, t); x.moveTo(w - m, t); x.lineTo(w - m - L, t); }
    x.stroke();
    // Panel frames and titles.
    const box = (r, title) => {
      x.fillStyle = 'rgba(8,7,5,0.85)'; x.fillRect(r.x, r.y, r.w, r.h);
      x.strokeStyle = col(0.55); x.lineWidth = 1; x.strokeRect(Math.round(r.x) + 0.5, Math.round(r.y) + 0.5, Math.round(r.w), Math.round(r.h));
      const c = 8 * sc; x.strokeStyle = col(0.95); x.lineWidth = 1.5 * sc; x.beginPath();
      for (const [cx, cy, sx, sy] of [[r.x, r.y, 1, 1], [r.x + r.w, r.y, -1, 1], [r.x, r.y + r.h, 1, -1], [r.x + r.w, r.y + r.h, -1, -1]]) { x.moveTo(cx + sx * c, cy); x.lineTo(cx, cy); x.lineTo(cx, cy + sy * c); }
      x.stroke(); x.lineWidth = 1;
      if (title) { x.fillStyle = col(0.75); x.font = font(11); x.textBaseline = 'bottom'; x.fillText(title, r.x, r.y - 4 * sc); }
    };
    ['FIG.1  LATERAL', 'FIG.2  FRONTAL', 'FIG.3  DORSAL'].forEach((tl, i) => box(P.views[i], tl));
    box(P.ecg, 'CORE OSCILLATION  //  CH-01');
    box(P.disc, 'AUDITORY DISC  A-3');
    box(P.trace, 'ROOT INTRUSION MAP');
    box(P.read, 'UNIT STATUS');
    x.textAlign = 'right'; x.textBaseline = 'bottom';
    x.fillStyle = col(0.6); x.font = font(12, 600);
    x.fillText('SENTINEL CLASS  //  CRANIAL ASSEMBLY  //  UNIT 07', w - m * 2.5, h - m * 2.2 - 16 * sc);
    x.fillStyle = col(0.35); x.font = font(10);
    x.fillText('SURVEY REF KX-1147   SCALE 1:40   SHEET 3 OF 9   REV. D', w - m * 2.5, h - m * 2.2);
    x.textAlign = 'left';
    // ECG grid.
    const e = P.ecg; x.strokeStyle = col(0.08); x.beginPath();
    for (let gx = e.x; gx < e.x + e.w; gx += 12 * sc) { x.moveTo(gx, e.y); x.lineTo(gx, e.y + e.h); }
    for (let gy = e.y; gy < e.y + e.h; gy += 12 * sc) { x.moveTo(e.x, gy); x.lineTo(e.x + e.w, gy); }
    x.stroke();
    // Panel views of the head.
    views.forEach((vc, i) => x.drawImage(vc, P.views[i].x, P.views[i].y, P.views[i].w, P.views[i].h));
    // Root traces: static paths, drawn faintly; pulses run along them per frame.
    x.strokeStyle = col(0.45); x.lineWidth = 1.2 * sc;
    for (const tr of traces) { x.beginPath(); tr.forEach(([px, py], i) => i ? x.lineTo(px, py) : x.moveTo(px, py)); x.stroke(); }
    x.fillStyle = col(0.9);
    for (const tr of traces) { const [ex, ey] = tr[tr.length - 1]; x.fillRect(ex - 2 * sc, ey - 2 * sc, 4 * sc, 4 * sc); }
    W.persist(base);
  }

  // Branching orthogonal traces: a trunk down the middle of the panel with branches stepping out, like a root
  // system drawn as circuitry.
  function buildTraces(rnd) {
    traces = [];
    const r = P.trace, sc = W.L.sc, cx = r.x + r.w * 0.5;
    const grow = (x, y, dir, depth, len) => {
      const pts = [[x, y]];
      for (let i = 0; i < len; i++) {
        const st = (14 + rnd() * 26) * sc;
        if (rnd() < 0.5) x += dir * st; else y += st * 0.8;
        x = W.clamp(x, r.x + 6 * sc, r.x + r.w - 6 * sc); y = Math.min(y, r.y + r.h - 6 * sc);
        pts.push([x, y]);
        if (depth < 3 && rnd() < 0.3) grow(x, y, rnd() < 0.5 ? -1 : 1, depth + 1, 3 + (rnd() * 4 | 0));
      }
      traces.push(pts);
    };
    for (let k = 0; k < 5; k++) grow(cx + (rnd() - 0.5) * r.w * 0.3, r.y + 8 * sc, rnd() < 0.5 ? -1 : 1, 0, 9);
    for (const t of traces) { let L = 0; t.len = [0]; for (let i = 1; i < t.length; i++) { L += Math.hypot(t[i][0] - t[i - 1][0], t[i][1] - t[i - 1][1]); t.len.push(L); } t.total = L; }
  }

  async function init(gen) {
    tintKey = '';
    const rnd = W.rng(W.S.seed * 29 + 1);
    P = panels(W.L.bw, W.L.h);
    buildTraces(rnd);
    ecg = new Float32Array(Math.ceil(P.ecg.w));
    ecgX = 0; pulses = [];
  }
  function relayout() { tintKey = ''; }

  function ensureStatic() {
    const k = [W.S.tint, W.L.bw].join('|');
    if (k === tintKey && base) return;
    tintKey = k;
    wire = tinted(W.Head.out.wire);
    views = W.Head.out.views.map(v => tinted(v.c));
    buildBase(W.L.bw, W.L.h);
  }

  // ECG sample for time s since the last beat: P wave, QRS spike, T wave.
  const ecgShape = s => {
    const g = (c, w, a) => a * Math.exp(-(((s - c) / w) ** 2));
    return g(0.0, 0.05, 0.12) + g(0.1, 0.025, -0.15) + g(0.15, 0.028, 1) + g(0.21, 0.03, -0.35) + g(0.5, 0.09, 0.25);
  };

  function drawECG(ctx, t, dt, sc) {
    const e = P.ecg, Pu = W.Pulse, n = ecg.length;
    // Advance the sweep: ~0.25 screen width per second.
    const speed = e.w / 4;
    let adv = speed * dt;
    while (adv > 0) {
      const lastBeat = Pu.beats.length ? Pu.beats[Pu.beats.length - 1] : -9;
      const tt = t - adv / speed, s = tt - lastBeat + 0.12;
      ecg[ecgX | 0] = ecgShape(s) * (1 + Pu.wake * 0.6) + (Math.random() - 0.5) * 0.02 + W.audio.level * 0.15 * Math.sin(tt * 40);
      ecgX = (ecgX + 1) % n; adv -= 1;
    }
    const mid = e.y + e.h * 0.62, amp = e.h * 0.5;
    ctx.save(); ctx.beginPath(); ctx.rect(e.x, e.y, e.w, e.h); ctx.clip();
    ctx.lineJoin = 'round';
    for (const [lw, a] of [[5 * sc, 0.12], [1.6 * sc, 0.95]]) {
      ctx.strokeStyle = col(a); ctx.lineWidth = lw; ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const j = (ecgX + i) % n, y = mid - ecg[j] * amp;
        if (i === 0) ctx.moveTo(e.x + i, y); else ctx.lineTo(e.x + i, y);
      }
      ctx.stroke();
    }
    // Fade the oldest part of the trace.
    const fade = ctx.createLinearGradient(e.x, 0, e.x + e.w * 0.3, 0);
    fade.addColorStop(0, 'rgba(8,7,5,0.95)'); fade.addColorStop(1, 'rgba(8,7,5,0)');
    ctx.fillStyle = fade; ctx.fillRect(e.x, e.y, e.w * 0.3, e.h);
    ctx.fillStyle = col(1); ctx.beginPath(); ctx.arc(e.x + e.w - 1, mid - ecg[(ecgX + n - 1) % n] * amp, 3 * sc, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = col(0.9); ctx.font = font(22, 300); ctx.textAlign = 'right'; ctx.textBaseline = 'top';
    ctx.fillText(`${Math.round(Pu.bpm)}`, e.x + e.w - 8 * sc, e.y + 8 * sc);
    ctx.font = font(10); ctx.fillStyle = col(0.55); ctx.fillText(Pu.wake > 0.2 ? 'BPM  ▲ STIRRING' : 'BPM  DORMANT', e.x + e.w - 8 * sc, e.y + 34 * sc);
    ctx.textAlign = 'left';
  }

  function drawDisc(ctx, t, sc) {
    const r = P.disc, cx = r.x + r.w / 2, cy = r.y + r.h / 2, R = r.w * 0.42, A = W.audio;
    ctx.strokeStyle = col(0.7); ctx.lineWidth = 1;
    for (let i = 1; i <= 6; i++) { ctx.globalAlpha = i % 2 ? 0.8 : 0.35; ctx.beginPath(); ctx.arc(cx, cy, R * i / 6, 0, Math.PI * 2); ctx.stroke(); }
    ctx.globalAlpha = 1;
    // Rotating tick ring and segments.
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(t * 0.15);
    ctx.beginPath();
    for (let i = 0; i < 72; i++) { const a = i / 72 * Math.PI * 2, l = i % 6 ? 0.06 : 0.14; ctx.moveTo(Math.cos(a) * R, Math.sin(a) * R); ctx.lineTo(Math.cos(a) * R * (1 - l), Math.sin(a) * R * (1 - l)); }
    ctx.stroke();
    ctx.rotate(-t * 0.4); ctx.lineWidth = 3 * sc; ctx.strokeStyle = col(0.85);
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(0, 0, R * 0.62, i * 2.09, i * 2.09 + 0.9); ctx.stroke(); }
    ctx.restore();
    // Spectrum as radial bars (or a slow idle ripple without music).
    ctx.strokeStyle = col(0.9); ctx.lineWidth = 1.5 * sc; ctx.beginPath();
    for (let i = 0; i < 48; i++) {
      const a = i / 48 * Math.PI * 2 - Math.PI / 2, v = W.S.audioreact ? A.bins[i] : 0;
      const l = R * (0.08 + 0.25 * Math.max(v, 0.15 + 0.1 * Math.sin(t * 2 + i * 0.7)));
      ctx.moveTo(cx + Math.cos(a) * R * 0.3, cy + Math.sin(a) * R * 0.3); ctx.lineTo(cx + Math.cos(a) * (R * 0.3 + l), cy + Math.sin(a) * (R * 0.3 + l));
    }
    ctx.stroke();
    ctx.fillStyle = col(1); ctx.beginPath(); ctx.arc(cx, cy, 3 * sc, 0, Math.PI * 2); ctx.fill();
  }

  function drawPulses(ctx, t, dt, sc) {
    const Pu = W.Pulse;
    if (Pu.sinceBeat === 0 || (pulses.length < 3 && Math.random() < dt * 0.5)) {
      for (let i = 0; i < 3; i++) pulses.push({ tr: traces[(Math.random() * traces.length) | 0], d: 0, v: (60 + Math.random() * 90) * sc });
    }
    ctx.fillStyle = col(1);
    for (let i = pulses.length - 1; i >= 0; i--) {
      const p = pulses[i], tr = p.tr; p.d += p.v * dt;
      if (p.d >= tr.total) { pulses.splice(i, 1); continue; }
      let k = 1; while (k < tr.length - 1 && tr.len[k] < p.d) k++;
      const f = (p.d - tr.len[k - 1]) / Math.max(1e-3, tr.len[k] - tr.len[k - 1]);
      const x = tr[k - 1][0] + (tr[k][0] - tr[k - 1][0]) * f, y = tr[k - 1][1] + (tr[k][1] - tr[k - 1][1]) * f;
      ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.arc(x, y, 6 * sc, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1; ctx.fillRect(x - 1.5 * sc, y - 1.5 * sc, 3 * sc, 3 * sc);
    }
  }

  const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'], MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const pad = (n, k = 2) => String(n).padStart(k, '0');
  const hm = hr => { hr = ((hr % 24) + 24) % 24; let h = Math.floor(hr), m = Math.floor((hr - h) * 60); if (W.S.use24h) return `${pad(h)}:${pad(m)}`; return `${h % 12 || 12}:${pad(m)}${h < 12 ? 'A' : 'P'}`; };
  function drawReadout(ctx, env, sc) {
    const r = P.read, d = env.date, x0 = r.x + 12 * sc;
    let y = r.y + 10 * sc;
    ctx.textBaseline = 'top'; ctx.textAlign = 'left';
    const clockOn = W.S.showclock && W.S.clockpos === 'blueprint';
    if (clockOn) {
      const k = W.clamp(W.S.clocksize, 25, 300) / 100;
      let hh = d.getHours(); const ap = hh < 12 ? 'AM' : 'PM';
      const time = W.S.use24h ? `${pad(hh)}:${pad(d.getMinutes())}` : `${hh % 12 || 12}:${pad(d.getMinutes())}`;
      ctx.fillStyle = col(0.95); ctx.font = font(44 * k, 300); ctx.fillText(time, x0, y);
      const tw = ctx.measureText(time).width;
      ctx.font = font(13 * k); ctx.fillStyle = col(0.6); ctx.fillText(`${W.S.use24h ? '' : ap} :${pad(d.getSeconds())}`, x0 + tw + 6 * sc, y + 26 * sc * k);
      y += 52 * sc * k;
      ctx.font = font(11); ctx.fillStyle = col(0.75);
      const night = env.h < env.st.rise || env.h >= env.st.set;
      ctx.fillText(`${DAYS[d.getDay()]} ${pad(d.getDate())} ${MON[d.getMonth()]} ${d.getFullYear()}   ${night ? 'SUNRISE' : 'SUNSET'} ${hm(night ? env.st.rise : env.st.set)}`, x0, y);
      y += 20 * sc;
    }
    // Dormancy counter: running since a fixed date centuries ago.
    const since = (Date.now() - Date.UTC(1714, 2, 9, 4, 0, 0)) / 1000, yrs = Math.floor(since / 31557600), rem = since - yrs * 31557600;
    const dd = Math.floor(rem / 86400), hh2 = Math.floor(rem % 86400 / 3600), mm2 = Math.floor(rem % 3600 / 60), ss2 = Math.floor(rem % 60);
    const hum = { clear: 86, mist: 97, rain: 100 }[env.weather] - Math.round(env.light * 8);
    const lines = [
      ['DORMANT', `${yrs}Y ${pad(dd, 3)}D ${pad(hh2)}:${pad(mm2)}:${pad(ss2)}`],
      ['MOSS COVER', `${(71 + (W.S.seed % 17) + Math.sin(env.date / 8.64e7) * 0.4).toFixed(1)}%`],
      ['AMBIENT', `${{ clear: 'CLEAR', mist: 'MIST', rain: 'RAIN' }[env.weather]}  RH ${hum}%  ${Math.round(env.light * 42)} KLX`],
      ['OPTIC', W.Pulse.wake > 0.2 ? 'TRACKING' : 'IDLE  // LOW POWER']
    ];
    ctx.font = font(10);
    for (const [k, v] of lines) {
      if (y > r.y + r.h - 14 * sc) break;
      ctx.fillStyle = col(0.45); ctx.fillText(k, x0, y); ctx.fillStyle = col(0.85); ctx.fillText(v, x0 + 92 * sc, y); y += 15 * sc;
    }
  }

  function drawCallouts(ctx, sc, w) {
    const A = W.Head.out.anchors, ox = (w - W.L.bw) / 2;
    const items = [[A.crown, 'CRANIAL PLATE 7  //  FRACTURED', 1, -0.06], [A.ear, 'AUDITORY DISC A-3', -1, 0.0], [A.eye, 'OPTIC UNIT 01  //  LIVE', 1, -0.12],
      [A.jaw, 'MANDIBLE GRILLE', 1, 0.1], [A.neck, 'ROOT INTRUSION 63%', -1, 0.1]];
    ctx.font = font(10); ctx.textBaseline = 'middle';
    for (const [p, label, dir, dy] of items) {
      const x = p[0] + ox, y = p[1], ex = x + dir * W.L.h * 0.12, ey = y + dy * W.L.h, tx = ex + dir * 30 * sc;
      ctx.strokeStyle = col(0.55); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex, ey); ctx.lineTo(tx, ey); ctx.stroke();
      ctx.fillStyle = col(0.9); ctx.beginPath(); ctx.arc(x, y, 2.5 * sc, 0, Math.PI * 2); ctx.fill();
      ctx.textAlign = dir > 0 ? 'left' : 'right'; ctx.fillStyle = col(0.8); ctx.fillText(label, tx + dir * 6 * sc, ey);
    }
    ctx.textAlign = 'left';
  }

  function draw(ctx, cv, env, t, dt, s) {
    const H = W.Head.out, w = s.w, h = W.L.h, sc = W.L.sc;
    if (!H.ok) { W.drawLoadError(ctx, w, h, H.error); return; }
    ensureStatic();
    const ox = (w - W.L.bw) / 2;
    if (ox > 0) { ctx.fillStyle = '#0a0907'; ctx.fillRect(0, 0, w, h); }
    ctx.drawImage(base, ox, 0);
    ctx.save(); ctx.translate(ox, 0);
    // The wireframe head, breathing slightly with the pulse.
    ctx.globalAlpha = 0.82 + 0.1 * W.Pulse.beat; ctx.drawImage(wire, 0, 0);
    // Scan sweep: re-add a band of the wireframe so the lines flare as the beam passes.
    if (W.S.scanline) {
      const per = 9, k = (t % per) / per, bx = (k * 1.3 - 0.15) * W.L.bw, bw = 90 * sc;
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.9;
      const x0 = Math.max(0, bx - bw), x1 = Math.min(W.L.bw, bx);
      if (x1 > x0) ctx.drawImage(wire, x0, 0, x1 - x0, h, x0, 0, x1 - x0, h);
      ctx.globalAlpha = 0.5; ctx.fillStyle = col(0.6); ctx.fillRect(bx, 0, 1.5 * sc, h);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.globalAlpha = 1;
    // The eye: same place and gaze as in the jungle, with a targeting reticle.
    const [ex, ey, er] = W.eyeAt({ x: s.x + ox });
    const g = W.Pulse.glow;
    ctx.globalCompositeOperation = 'lighter';
    const halo = ctx.createRadialGradient(ex, ey, 0, ex, ey, er * 5);
    halo.addColorStop(0, col(0.55 * Math.min(1, g))); halo.addColorStop(0.25, col(0.15 * g)); halo.addColorStop(1, col(0));
    ctx.fillStyle = halo; ctx.fillRect(ex - er * 5, ey - er * 5, er * 10, er * 10);
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = col(0.85); ctx.lineWidth = 1.2 * sc;
    ctx.save(); ctx.translate(ex, ey); ctx.rotate(t * 0.6);
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(0, 0, er * 2.2, i * Math.PI / 2 + 0.2, i * Math.PI / 2 + 1.2); ctx.stroke(); }
    ctx.restore();
    ctx.beginPath(); ctx.arc(ex, ey, er * 0.9, 0, Math.PI * 2); ctx.stroke();
    if (W.S.labels) drawCallouts(ctx, sc, W.L.bw);
    drawECG(ctx, t, dt, sc);
    drawDisc(ctx, t, sc);
    drawPulses(ctx, t, dt, sc);
    drawReadout(ctx, env, sc);
    // Scan highlight inside the small views.
    const vk = (t * 0.25) % 1;
    for (const r of P.views) { ctx.fillStyle = col(0.18); ctx.fillRect(r.x, r.y + r.h * vk, r.w, 1.5 * sc); }
    ctx.restore();
    // Crosshair on the cursor while it is moving over this screen.
    const mx = W.mouse.x - s.x, my = W.mouse.y, since = performance.now() - W.mouse.at;
    if (since < 4000 && mx >= 0 && mx <= w) {
      ctx.globalAlpha = W.smooth(4000, 2500, since);
      ctx.strokeStyle = col(0.5); ctx.lineWidth = 1; ctx.beginPath();
      ctx.moveTo(mx, 0); ctx.lineTo(mx, h); ctx.moveTo(0, my); ctx.lineTo(w, my); ctx.stroke();
      ctx.strokeStyle = col(0.95); ctx.strokeRect(mx - 8 * sc, my - 8 * sc, 16 * sc, 16 * sc);
      ctx.fillStyle = col(0.9); ctx.font = font(10); ctx.textBaseline = 'top';
      ctx.fillText(`X ${(mx / w * 100).toFixed(1)}  Y ${(my / h * 100).toFixed(1)}`, mx + 12 * sc, my + 10 * sc);
      ctx.globalAlpha = 1;
    }
  }

  return { init, draw, relayout };
})();
