// A stack of ink washes. Distant trees merge into the ridge, nearby ones have individual boughs.
const palettes = {
  morning: ['#49838b','#f5deaa','#fffde1','#ffda92','#d2ece0','#8caba0','#619291','#39777b','#225761','#113946','#061f2c'],
  ember: ['#925466','#ffa96b','#fff5b7','#ffc466','#ffd7aa','#cb815f','#a55343','#793442','#502841','#321c35','#170f26'],
  night: ['#0b163e','#5281ab','#e1ffff','#b3deff','#9ad8fa','#416493','#284a7b','#193363','#10214c','#0a1632','#050b1c']
};

function fir(g, random, x, y, height, detailed) {
  const lean = (random() - .5) * .09;
  const spread = .09 + random() * .105;
  const top = y - height;
  g.beginPath();
  g.moveTo(x + lean * height, top);
  g.lineTo(x - height * .013, y + 1);
  g.lineTo(x + height * .013, y + 1);
  const count = detailed ? 46 : 12;
  for (let i = 0; i < count; ++i) {
    const depth = (i + random()) / count * .91;
    const cx = x + (1 - depth) * lean * height, cy = top + depth * height;
    const reach = (i % 2 ? 1 : -1) * height * spread * (.08 + depth) ** .77 * (.5 + random() * .68);
    const drop = height * (.045 + random() * .105);
    g.moveTo(cx, cy);
    if (detailed) {
      for (let j = 1; j <= 12; ++j) {
        const f = j / 12, v = cy + drop * (1 - (1 - f) ** 2);
        g.lineTo(cx + f * reach, v - random() * height * .03);
        g.lineTo(cx + f * reach, v);
      }
      for (let j = 12; j >= 0; --j) {
        const f = j / 12;
        g.lineTo(cx + f * reach, cy + drop * (1.05 + random() * .42) - (1 - f) ** 2 * drop * .45);
      }
    } else {
      g.lineTo(cx + reach, cy + drop);
      g.lineTo(cx, cy + height * .15);
    }
    g.closePath();
  }
  g.fill();
}

// Make a seamless strip of fog by cross-fading two samples a tile apart.
function vapor(noise, color) {
  const tile = W.makeCanvas(512, 128), g = tile.getContext('2d');
  const img = g.createImageData(512, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 512; x++) {
    const u = x / 512, v = y / 128;
    const f = (1 - u) * noise(u * 5, v * 3) + u * noise(u * 5 - 5, v * 3);
    img.data[4 * (y * 512 + x) + 3] = Math.max(0, f - .24) * 350 * Math.sin(Math.PI * v) ** 2;
  }
  g.putImageData(img, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, 512, 128);
  W.persist(tile);
  return tile;
}

W.start({ palette: 'morning', speed: 100, birds: true, mist: true, motes: true }, async (w, h, gen, S) => {
  const random = W.rng(72), { fbm } = W.Noise(241);
  const [zenith, horizon, sun, warmth, fog, ...ink] = palettes[S.palette] || palettes.morning;
  const sky = W.makeCanvas(w, h), g = sky.getContext('2d');
  const wide = w / h >= 2.8;
  const sx = w * (wide ? .72 : .63), sy = h * .245, r = Math.min(w * .107, h * .077);
  g.fillStyle = W.gradient(g.createLinearGradient(0, 0, 0, h * .7), zenith, horizon, fog);
  g.fillRect(0, 0, w, h);
  g.fillStyle = W.gradient(g.createRadialGradient(sx, sy, 0, sx, sy, h * .58), sun, warmth + '73', warmth + '00');
  g.fillRect(0, 0, w, h);
  // Fine flecks give the smooth gradients a printed surface.
  for (let i = 0; i < w * h / 20; ++i) {
    g.fillStyle = i % 2 ? '#ffffff12' : '#1226320d';
    g.fillRect(random() * w, random() * h * .7, 1, 1);
  }
  await W.step(gen);
  const fogBank = vapor(fbm, fog);
  const near = W.makeCanvas(w, Math.ceil(h * .65));
  const base = h - near.height;
  // Two overlapping valleys let the flock and sun each occupy their own display.
  const slopes = wide ? [
    [.32,.42,.47,.41,.31,.42,.46,.38,.29], [.39,.36,.54,.44,.38,.41,.52,.49,.42],
    [.47,.55,.6,.52,.39,.46,.61,.52,.39], [.46,.6,.69,.64,.51,.62,.69,.72,.62],
    [.79,.75,.78,.65,.55,.7,.82,.65,.55], [.7,.88,1.01,.89,.73,.87,.99,.89,.78]
  ] : [
    [.32,.46,.39,.47,.35], [.43,.34,.52,.49,.42], [.47,.55,.6,.52,.39],
    [.46,.6,.69,.72,.62], [.79,.75,.78,.65,.55], [.7,.88,1.01,.89,.78]
  ];
  for (let i = 0; i < slopes.length; ++i) {
    const knots = slopes[i], ctx = i < 4 ? g : near.getContext('2d');
    ctx.save();
    if (i >= 4) ctx.translate(0, -base);
    const crest = x => {
      const end = knots.length - 1;
      const u = Math.min(end - .0001, Math.max(0, end * x / w)), k = Math.floor(u);
      return h * (knots[k] + (knots[k + 1] - knots[k]) * (u - k) +
        (fbm(7 * x / h, i * 13.42, 7) - .5) * (i < 2 ? .23 : .11));
    };
    const height = h * [.009,.016,.033,.068,.125,.27][i];
    ctx.fillStyle = ink[i];
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; ++x) ctx.lineTo(x, crest(x));
    ctx.lineTo(w, h);
    ctx.fill();
    for (let x = -height * .2; x < w + height * .2; x += Math.max(1, height * (.065 + .16 * random()))) {
      const size = height * (.3 + random() ** 2 * .93);
      fir(ctx, random, x, crest(x) + size * .19, size, size > 68);
    }
    if (i < 4) {
      const y = h * (.35 + i * .085);
      ctx.fillStyle = W.gradient(ctx.createLinearGradient(0, y - .12 * h, 0, y + .19 * h),
        fog + '00', fog + '33', fog + 'b5');
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = W.gradient(ctx.createRadialGradient(sx, sy, 0, sx, sy, h * .5), warmth + '42', warmth + '00');
      ctx.fillRect(0, 0, w, h);
    }
    if (i === 5) {
      // Frame the mouth of the valley.
      for (const [x, size] of [[.032,.53],[.09,.37],[.137,.46],[.185,.29],[.91,.32],[.974,.56]]) {
        fir(ctx, random, x * w, h * 1.03, h * size, true);
      }
    }
    ctx.restore();
    await W.step(gen);
  }
  g.fillStyle = W.gradient(g.createRadialGradient(sx, sy, r, sx, sy, 2.3 * r), sun + '7a', sun + '00');
  g.fillRect(0, 0, w, h);
  g.beginPath();
  g.arc(sx, sy, r, 0, 2 * Math.PI);
  g.fillStyle = sun;
  g.fill();
  const bottom = Math.min(h, Math.ceil(h * .838) + 2);
  const forest = W.makeCanvas(w, bottom - base);
  forest.getContext('2d').drawImage(near, 0, 0);
  if (bottom < h) g.drawImage(near, 0, bottom-base, w, h-bottom, 0, bottom, w, h-bottom);
  near.width = 1;
  W.persist(sky);
  W.persist(forest);
  const motes = Array.from({ length: wide ? 150 : 88 }, () => [random(), random(), random() * 6, .3 + random()]);
  const glow = W.makeCanvas(48, 48), light = glow.getContext('2d');
  light.fillStyle = W.gradient(light.createRadialGradient(24,24,0,24,24,24), sun, warmth + '58', warmth + '14', warmth + '00');
  light.fillRect(0,0,48,48);
  W.persist(glow);

  const start = Math.max(0, Math.floor(h * .284) - 2);
  let first = true, flockLeft = 0, flockRight = 0, flockTop = 0;
  return (ctx, t) => {
    if (first) {
      ctx.drawImage(sky, 0, 0);
      first = false;
    } else {
      ctx.drawImage(sky, 0, start, w, h-start, 0, start, w, h-start);
      if (flockRight > flockLeft && flockTop < start) {
        const dx = flockRight-flockLeft, dy = start-flockTop;
        ctx.drawImage(sky, flockLeft, flockTop, dx, dy, flockLeft, flockTop, dx, dy);
      }
    }
    flockLeft = w; flockRight = 0; flockTop = start;
    if (S.mist) {
      const span = Math.max(w, h * 1.5);
      for (let j = 0; j < 3; j++) {
        const x = ((t * (.009 + j * .003) + j * .33) % 1 - 1) * span;
        const y = h * (.3 + j * .116 + .016 * Math.sin(.17 * t + j));
        ctx.globalAlpha = .32 + j * .19;
        ctx.drawImage(fogBank, x, y, span + 1, h * .29);
        ctx.drawImage(fogBank, x + span, y, span + 1, h * .29);
      }
      ctx.globalAlpha = 1;
    }
    if (S.birds) {
      ctx.strokeStyle = ink[4];
      for (let i = 0; i < 9; ++i) {
        const phase = t * .072 + i * .017;
        const x = w * (wide ? .28 + Math.sin(phase) * .11 - i * .009 : .53 + Math.sin(phase) * .284 - i * .019);
        const y = h * (.203 + .089 * Math.cos(phase) + Math.sin(i * 43 + .43 * t) * .024 + i * .006);
        const b = h * (.004 + .003 * (1 + Math.cos(i * 28)));
        const flap = b * (.31 + .53 * Math.sin(5 * t + i * 5));
        const margin = Math.ceil(b * 1.1) + 2;
        flockLeft = Math.min(flockLeft, Math.floor(x) - margin);
        flockRight = Math.max(flockRight, Math.ceil(x) + margin);
        flockTop = Math.min(flockTop, Math.floor(y) - margin);
        ctx.beginPath();
        ctx.moveTo(x - b, y - flap);
        ctx.quadraticCurveTo(x - b * .4, y - .51 * b, x, y);
        ctx.quadraticCurveTo(x + b * .4, y - .51 * b, x + b, y - flap);
        ctx.lineWidth = Math.max(.8, b * .145);
        ctx.stroke();
      }
    }
    ctx.drawImage(forest, 0, base);
    if (S.motes) {
      ctx.fillStyle = sun;
      for (const [u,v,p,size] of motes) {
        const x = w * u + h * .028 * Math.sin(.24 * t + p);
        const y = h * (.63 + .4 * v + .031 * Math.sin(.31 * t + p * 3));
        const d = h * .018 * size;
        if (x + d/2 < 0 || x - d/2 > w || y - d/2 > h) continue;
        ctx.globalAlpha = (.5 + .5 * Math.cos(t * size + p)) ** 2 * .82;
        ctx.drawImage(glow, x - d/2, y - d/2, d, d);
        ctx.fillRect(x, y, Math.max(1, d / 10), Math.max(1, d / 10));
      }
      ctx.globalAlpha = 1;
    }
  };
});
