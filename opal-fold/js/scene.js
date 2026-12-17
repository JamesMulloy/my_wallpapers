window.W = (() => {
  const S = { palette: 'pearl', speed: 75, sheen: 75, quality: 'medium' };
  // Sky, fold shadow, reflected light, cool, warm, rim and core.
  const colors = {
    pearl: ['#bed5f6', '#6355ac', '#a99eef', '#9ae9f3', '#ffb9cc', '#fff3d7', '#634fb1'],
    rose:  ['#ffdabf', '#a04e83', '#e494ba', '#f6bad7', '#ffb782', '#ffffda', '#882f66'],
    sea:   ['#9de7dd', '#276ca7', '#7cb7de', '#6ff1ec', '#d3f8c8', '#ffffca', '#1b577e']
  };
  const { sin, cos, PI } = Math;
  let scale, palette, width, height, panorama, pair;
  const cloth = [];
  function init(c, w, h, wide, stacked) {
    panorama = wide;
    pair = stacked;
    if (pair) h /= 2;
    scale = Math.max(Math.min(w, h) / 900, Math.max(w, h) / (wide ? 3800 : 2450));
    palette = colors[S.palette] || colors.pearl;
    width = w;
    height = h;
    const layerW = Math.max(w, h) / scale + 340;
    const layerH = Math.min(w, h) / scale + 310;
    const left = 800 - layerW / 2, top = 450 - layerH / 2;
    while (cloth.length) cloth.pop().image.close();
    // Bake the expensive gradients once. ImageBitmaps are immutable, so
    // discarding an offscreen canvas never erases a fold in the animation.
    const density = Math.min(scale, S.quality === "high" ? 1.5 : S.quality === "low" ? .55 : .9);
    const cols = Math.ceil(layerW * density), rows = Math.ceil(layerH * density);
    const source = new OffscreenCanvas(cols, rows);
    const brush = source.getContext("2d", { willReadFrequently: true });
    let x = 0, y = 0;
    brush.setTransform(density, 0, 0, density, -left * density, -top * density);
    bake(brush, () => {
      const image = source.transferToImageBitmap();
      cloth.push({ image, x: layerW * (x / cols - .5), y: layerH * (y / rows - .5),
        w: layerW * image.width / cols, h: layerH * image.height / rows });
      if (cloth.length === 2) {
        const crop = distance => Math.max(0, Math.floor((distance * density - 2) / 8) * 8);
        if (!panorama) x = crop(580 - left);
        y = crop((panorama ? 320 : 480) - top);
        source.width = cols - x;
        source.height = rows - y;
        brush.setTransform(density, 0, 0, density, -left * density - x, -top * density - y);
      }
    });
  }

  function bake(c, saveLayer) {
    const [sky, dark, lilac, ice, peach, gold, core] = palette;
    const light = S.sheen / 100;
    function paint(g, stops) {
      for (let i = 0; i < stops.length; i += 2) g.addColorStop(stops[i], stops[i+1]);
      c.fillStyle = g;
      c.fillRect(-1400, -700, 4400, 2300);
    }
    function wash(x, y, rx, ry, angle, color, opacity) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.scale(rx, ry);
      c.globalAlpha = opacity;
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, color);
      g.addColorStop(1, color + '00');
      c.fillStyle = g;
      c.fillRect(-1, -1, 2, 2);
      c.restore();
    }
    // The radial gradient's two offset circles concentrate the highlights
    // along one edge and let them fan out across the face of each curl.
    function curl(x, y, rx, ry, angle, offset, shade, face, glint) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.scale(rx, ry);
      const g = c.createRadialGradient(offset, .28, .03, 0, 0, 1);
      g.addColorStop(0, dark);
      g.addColorStop(.24, shade);
      g.addColorStop(.51, face);
      g.addColorStop(.76, '#f8f7ff');
      g.addColorStop(.91, glint);
      g.addColorStop(.976, face);
      g.addColorStop(.995, '#ffffff');
      g.addColorStop(1, gold);
      c.beginPath();
      c.arc(0, 0, 1, 0, PI * 2);
      c.fillStyle = g;
      c.fill();
      c.clip();
      wash(-.42, -.41, .95, .56, -.3, '#ffffff', light);
      wash(.63, .32, .55, 1, .4, shade, .72);
      wash(.7, -.62, .3, .65, .95, gold, light);
      c.restore();
    }

    paint(c.createLinearGradient(320, 0, 1160, 900), [0, sky, .24, '#fff8f5', .55, peach, .86, lilac, 1, ice]);
    wash(360, 120, 600, 350, -.7, gold, .95);
    wash(1030, 230, 820, 255, -.61, dark, .62);
    // Give the left display its own highlights while keeping the fabric
    // continuous across both screens. All extra folds share the same bake.
    if (panorama) {
      curl(-450, 500, 1030, 408, .64, .27, dark, sky, ice);
      curl(-484, 615, 980, 316, .77, -.32, lilac, peach, gold);
    }
    curl(750, 740, 1120, 585, -.56, -.40, core, lilac, ice);
    curl(900, 706, 985, 422, -.69, -.43, dark, peach, gold);
    curl(1020, 610, 962, 314, -.79, -.32, lilac, sky, ice);
    saveLayer();

    // The satin turns back over the rear curls, pinching to a narrow crest.
    c.save();
    c.beginPath();
    c.moveTo(-1400, 238);
    c.bezierCurveTo(-1210, 96, -1030, 13, -800, 30);
    c.bezierCurveTo(295, 110, 440, 1060, 970, 500);
    c.bezierCurveTo(1146, 313, 1470, -286, 2400, -108);
    c.lineTo(3000, 6);
    c.lineTo(3000, 1650);
    c.lineTo(-1400, 1650);
    c.closePath();
    c.shadowColor = core;
    c.shadowBlur = 52;
    c.shadowOffsetY = -8;
    c.fillStyle = gold;
    c.fill();
    c.shadowColor = "transparent";
    c.clip();
    paint(c.createLinearGradient(330, 290, 1230, 820), [
      0, gold, .14, '#fff4f3', .27, peach, .46, lilac, .58, dark, .75, ice, .9, '#ffffff', 1, peach
    ]);
    wash(795, 750, 520, 145, -.55, core, .98);
    wash(970, 529, 610, 105, -.79, '#ffffff', light);
    wash(1445, 260, 625, 200, -.41, gold, .93);
    wash(460, 595, 430, 62, .37, '#ffffff', light);
    if (panorama) {
      wash(-238, 515, 810, 525, .35, lilac, .98);
      wash(-520, 240, 730, 250, .35, ice, .89);
      wash(2190, 140, 788, 472, -.46, sky, .95);
    }
    c.restore();
    saveLayer();

    curl(1400, 968, 850, 368, -.38, .25, dark, lilac, peach);
    curl(1640, 1020, 1020, 345, -.21, .43, lilac, ice, sky);
    if (panorama) {
      curl(-630, 865, 1230, 388, .33, -.3, core, sky, peach);
      curl(-825, 937, 1130, 342, .14, -.22, dark, lilac, ice);
    }
    saveLayer();
  }

  function draw(c, t) {
    if (!pair) return drawPanel(c, t, 1);
    // A stacked pair reflects the same silk across the horizontal join.
    for (const direction of [1, -1]) {
      c.save();
      c.resetTransform();
      c.beginPath();
      c.rect(0, direction === 1 ? 0 : height, width, height);
      c.clip();
      drawPanel(c, t, direction);
      c.restore();
    }
  }

  function drawPanel(c, t, direction) {
    const phase = t * .12;
    for (let i = 0; i < cloth.length; ++i) {
      const wave = phase * (1 - i * .13) + i * 2;
      c.setTransform(scale, 0, 0, direction * scale, width / 2, direction === 1 ? height / 2 : 1.5 * height);
      if (height > width) c.rotate(-PI / 2);
      c.translate(sin(wave) * 56, cos(wave) * 36);
      c.rotate(.055 * sin(wave * .72));
      const { image, x, y, w, h } = cloth[i];
      c.drawImage(image, x, y, w, h);
    }
  }
  return { S, init, draw };
})();
