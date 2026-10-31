// Seeded 2D value noise with fractal (fBm) and ridged variants, used to texture terrain, forest and clouds.
W.Noise = seed => {
  const rnd = W.rng(seed), P = new Uint8Array(512), G = new Float32Array(256);
  for (let i = 0; i < 256; i++) { P[i] = i; G[i] = rnd(); }
  for (let i = 255; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [P[i], P[j]] = [P[j], P[i]]; }
  for (let i = 0; i < 256; i++) P[i + 256] = P[i];
  const n2 = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const X = xi & 255, Y = yi & 255;
    const a = G[P[P[X] + Y]], b = G[P[P[X + 1] + Y]], c = G[P[P[X] + Y + 1]], d = G[P[P[X + 1] + Y + 1]];
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  const fbm = (x, y, oct = 5) => {
    let s = 0, amp = 0.5, f = 1, norm = 0;
    for (let i = 0; i < oct; i++) { s += amp * n2(x * f, y * f); norm += amp; amp *= 0.5; f *= 2.03; }
    return s / norm;
  };
  // Sharp crests where the noise crosses its midpoint: rock ridges, cloud billows.
  const ridged = (x, y, oct = 5) => {
    let s = 0, amp = 0.5, f = 1, norm = 0;
    for (let i = 0; i < oct; i++) { const n = 1 - Math.abs(n2(x * f, y * f) * 2 - 1); s += amp * n * n; norm += amp; amp *= 0.5; f *= 2.03; }
    return s / norm;
  };
  return { n2, fbm, ridged };
};

// A strip of cloud or smoke, tileable in x so it can drift and wrap. Built per pixel at 1/s resolution:
// density comes from how far a pixel is inside the mass (o.edge, in px) plus fBm noise for billows, and light
// from comparing the density with a sample taken toward the light (above or below), so surfaces that face it
// are bright and the folds behind them are shaded. o.color(lit, depth01, X, Y) returns [r, g, b].
W.cloudStrip = async (gen, o) => {
  const { w, h, s = 3 } = o, sw = Math.ceil(w / s), sh = Math.ceil(h / s);
  const N = W.Noise(o.seed), small = W.makeCanvas(sw, sh), sc = small.getContext('2d'), img = sc.createImageData(sw, sh), px = img.data;
  const fx = o.fx, fy = o.fy, contrast = o.contrast, soft = o.soft, lstep = o.ldir * o.lstep;
  for (let y = 0; y < sh; y++) {
    const Y = y * s;
    for (let x = 0; x < sw; x++) {
      const X = x * s, u = X / w;
      const edge = o.edge(X, Y);
      if (edge < -soft * contrast * 0.6) continue;
      const v = N.fbm(X * fx, Y * fy, 5) * (1 - u) + N.fbm((X - w) * fx, Y * fy, 5) * u;
      const dens = edge / soft + (v - 0.5) * contrast;
      if (dens <= 0) continue;
      const vl = N.fbm(X * fx, (Y + lstep) * fy, 4) * (1 - u) + N.fbm((X - w) * fx, (Y + lstep) * fy, 4) * u;
      const lit = W.clamp(0.55 + (v - vl) * o.lk, 0, 1);
      const c = o.color(lit, W.clamp(edge / o.depth, 0, 1), X, Y), i = (y * sw + x) * 4;
      px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = 255 * W.smooth(0, o.feather || 0.5, dens);
    }
    if (y % 6 === 0) await W.step(gen);
  }
  sc.putImageData(img, 0, 0);
  const c = W.makeCanvas(w, h), m = c.getContext('2d');
  m.imageSmoothingQuality = 'high'; m.drawImage(small, 0, 0, w, h);
  return c;
};

// Rock built per pixel at 1/s resolution: solid below o.top(X) (canvas px) and wherever o.mask (a canvas the
// same size, any opaque shape) is painted. A ridged-noise height field gives the surface; its normal, from
// finite differences, is handed to o.shade(nx, ny, nz, depth, X, Y, masked) which returns [r, g, b]. If
// o.emit(...) is given, it returns 0..1 glow for a second canvas (cracks, windows) that can pulse separately.
W.rockLayer = async (gen, o) => {
  const { w, h, s = 2 } = o, sw = Math.ceil(w / s), sh = Math.ceil(h / s), N = W.Noise(o.seed);
  const small = W.makeCanvas(sw, sh), sc = small.getContext('2d'), img = sc.createImageData(sw, sh), px = img.data;
  let eimg = null, ep = null;
  if (o.emit) { eimg = sc.createImageData(sw, sh); ep = eimg.data; }
  let mask = null;
  if (o.mask) { // read the shape back from a throwaway canvas, never from one that is displayed
    const m = W.makeCanvas(sw, sh).getContext('2d', { willReadFrequently: true });
    m.drawImage(o.mask, 0, 0, sw, sh); mask = m.getImageData(0, 0, sw, sh).data;
  }
  const tops = new Float32Array(sw);
  for (let x = 0; x < sw; x++) tops[x] = o.top ? o.top(x * s) : 1e9;
  const fx = o.fx, fy = o.fy, e = 1.5 * s, bump = o.bump;
  for (let y = 0; y < sh; y++) {
    const Y = y * s;
    for (let x = 0; x < sw; x++) {
      const i = (y * sw + x) * 4, inside = Y >= tops[x], ma = mask ? mask[i + 3] : 0;
      if (!inside && ma < 8) continue;
      const X = x * s, f0 = N.ridged(X * fx, Y * fy, 5);
      const gx = (N.ridged((X + e) * fx, Y * fy, 5) - f0) * bump, gy = (N.ridged(X * fx, (Y + e) * fy, 5) - f0) * bump;
      const il = 1 / Math.sqrt(gx * gx + gy * gy + 1), nx = -gx * il, ny = -gy * il, nz = il;
      const depth = inside ? Y - tops[x] : 40;
      const c = o.shade(nx, ny, nz, depth, X, Y, !inside, f0);
      px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
      px[i + 3] = inside ? 255 * W.clamp((Y - tops[x]) / s + 0.5, 0, 1) : ma;
      if (ep) { const g = o.emit(nx, ny, depth, X, Y, f0, !inside); if (g > 0.003) { ep[i] = 255; ep[i + 1] = 90 + 150 * g; ep[i + 2] = 30 + 90 * g * g; ep[i + 3] = 255 * Math.min(1, g) * (px[i + 3] / 255); } }
    }
    if (y % 4 === 0) await W.step(gen);
  }
  sc.putImageData(img, 0, 0);
  const out = W.makeCanvas(w, h), oc = out.getContext('2d');
  oc.imageSmoothingQuality = 'high'; oc.drawImage(small, 0, 0, w, h);
  let glow = null;
  if (ep) {
    sc.putImageData(eimg, 0, 0);
    glow = W.makeCanvas(w, h); const gc = glow.getContext('2d');
    gc.imageSmoothingQuality = 'high'; gc.filter = `blur(${s * 0.6}px)`; gc.drawImage(small, 0, 0, w, h);
  }
  return { c: out, glow };
};
