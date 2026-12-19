// Restrained finishing, done per screen so nothing bleeds across the seam between them: a soft bloom from the
// brightest highlights only, a gentle vignette, and a static paper grain that also dithers smooth gradients.
// The time-of-day grade is part of the jungle (W.Jungle), beneath the glowing eye.
W.Post = (() => {
  let fx = [], paper = null, paperPat = null;

  function vignette(sw, h, kind) {
    const c = W.makeCanvas(sw / 4, h / 4), x = c.getContext('2d'), cw = c.width, ch = c.height;
    const g = x.createRadialGradient(cw / 2, ch * 0.46, Math.min(cw, ch) * 0.42, cw / 2, ch * 0.46, Math.hypot(cw, ch) * 0.6);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${kind === 'jungle' ? 0.34 : 0.26})`);
    x.fillStyle = g; x.fillRect(0, 0, cw, ch);
    W.persist(c); return c;
  }

  // A seamless 256 px sheet: two octaves of wrapping value noise for the paper's tooth, per-pixel grain, and
  // faint fibers drawn at every wrap offset.
  function paperTile() {
    const n = 256, c = W.makeCanvas(n, n), x = c.getContext('2d'), img = x.createImageData(n, n), rnd = W.rng(17);
    const lattice = g => {
      const v = Array.from({ length: g * g }, rnd), s = k => k * k * (3 - 2 * k), at = (i, j) => v[(j % g) * g + (i % g)];
      return (px, py) => {
        const u = px / n * g, w = py / n * g, i = Math.floor(u), j = Math.floor(w), fu = s(u - i), fw = s(w - j);
        const a = at(i, j), b = at(i + 1, j), c2 = at(i, j + 1), d = at(i + 1, j + 1);
        return a + (b - a) * fu + (c2 - a) * fw + (a - b - c2 + d) * fu * fw;
      };
    };
    const coarse = lattice(8), fine = lattice(32);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const v = 128 + (coarse(i, j) - 0.5) * 26 + (fine(i, j) - 0.5) * 18 + (rnd() + rnd() - 1) * 30, o = (j * n + i) * 4;
      img.data[o] = img.data[o + 1] = img.data[o + 2] = v; img.data[o + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    for (let k = 0; k < 140; k++) {
      const fx0 = rnd() * n, fy0 = rnd() * n, a = rnd() * Math.PI, l = 6 + rnd() * 22, bend = (rnd() - 0.5) * 8;
      const ca = Math.cos(a), sa = Math.sin(a);
      x.strokeStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'; x.lineWidth = 0.6 + rnd() * 0.6;
      for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) {
        const px = fx0 + dx, py = fy0 + dy;
        x.beginPath(); x.moveTo(px, py);
        x.quadraticCurveTo(px + ca * l / 2 - sa * bend, py + sa * l / 2 + ca * bend, px + ca * l, py + sa * l); x.stroke();
      }
    }
    W.persist(c); return c;
  }

  function init() {
    const { h } = W.L;
    fx = W.L.screens.map(s => ({ small: W.makeCanvas(s.w / 8, h / 8), blur: W.makeCanvas(s.w / 8, h / 8), vign: vignette(s.w, h, s.kind) }));
    paper = paperTile(); paperPat = null;
  }

  function apply(ctx, cv, env) {
    const { h, screens } = W.L;
    if (!paperPat) paperPat = ctx.createPattern(paper, 'repeat');
    screens.forEach((s, i) => {
      const F = fx[i], jungle = s.kind === 'jungle';
      const sm = F.small.getContext('2d'), bl = F.blur.getContext('2d');
      // Bloom: this screen shrunk 8x and raised to the 4th power, so only highlights survive, then blurred.
      sm.globalCompositeOperation = 'copy'; sm.drawImage(cv, s.x, 0, s.w, h, 0, 0, F.small.width, F.small.height);
      sm.globalCompositeOperation = 'multiply'; sm.drawImage(F.small, 0, 0); sm.drawImage(F.small, 0, 0);
      bl.globalCompositeOperation = 'copy'; bl.filter = 'blur(3px)'; bl.drawImage(F.small, 0, 0); bl.filter = 'none';
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = jungle ? 0.1 + 0.16 * env.night + 0.06 * env.golden : 0.16;
      ctx.drawImage(F.blur, s.x, 0, s.w, h);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.drawImage(F.vign, s.x, 0, s.w, h);
      // Paper grain, anchored to the canvas so it stays still.
      ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = jungle ? 0.07 : 0.04;
      ctx.fillStyle = paperPat; ctx.fillRect(s.x, 0, s.w, h);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    });
  }

  return { init, apply };
})();
