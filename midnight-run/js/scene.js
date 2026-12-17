// Palette order: sky, haze, three bands of sunlight, road markings, terrain light.
const themes = {
  sunset: ['#0b0724','#431653','#ed4274','#fff79c','#ff8238','#ff186f','#64edff','#ff3ba7','#84258f'],
  ice: ['#040e28','#193776','#289dd0','#edfff3','#4bffec','#57baff','#f0e7ff','#18caff','#364fbd'],
  lava: ['#140820','#701832','#ff542c','#fffc9c','#ffb42b','#ff321a','#ffc334','#ff3440','#ab2839']
};
const tau = Math.PI * 2;
function polygon(ctx, color, ...points) {
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i+1]);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

// A jagged height field, folded down toward the road in a series of triangular facets.
function mountains(g, rnd, w, h, y, layer, glow, neon, wide) {
  const count = Math.max(26, Math.ceil(46 * w / h));
  const cols = [];
  for (let i = 0; i <= count; i++) {
    const x = (i - .5 + rnd()) / count;
    // On a span, leave one pass for the skyline and another for the highway.
    const side = wide ? 3.5 * Math.min(Math.abs(x - .265), Math.abs(x - .735)) : Math.abs(x - .5) * 2;
    const height = Math.max(0, side - .06 - layer * .15) ** .64 *
      (.24 + .072 * Math.cos(x * 23 + layer * 7) + .06 * Math.sin(x * 45 + layer) + rnd() * .075);
    cols.push({ x: i === 0 ? 0 : i === count ? w : w * x, y: y - height * h * (1 - layer * .17) });
  }
  const darks = ['#42133c','#230f38','#0d0926'];
  for (let row = 1; row <= 5; row++) {
    const next = cols.map(({x, y: top}, i) => ({
      x: i === 0 || i === count ? x : x + (rnd() - .5) * w / count,
      y: top + (y - top) * (row === 5 ? 1 : .12 + rnd() * .32)
    }));
    for (let i = 1; i <= count; ++i) {
      const a = cols[i-1], b = cols[i], c = next[i], d = next[i-1];
      polygon(g, darks[layer], a.x,a.y,b.x,b.y,c.x,c.y,d.x,d.y);
      g.globalAlpha = (.08 + rnd() * .55) * (1 - row / 6);
      polygon(g, glow, a.x,a.y,b.x,b.y,c.x,c.y);
      g.globalAlpha = .16 + (row === 1 ? .45 : .04);
      g.strokeStyle = neon;
      g.lineWidth = (row === 1 ? .0013 : .00062) * h;
      g.beginPath();
      g.moveTo(a.x,a.y);
      g.lineTo(b.x,b.y);
      g.lineTo(c.x,c.y);
      g.lineTo(a.x,a.y);
      g.stroke();
      g.globalAlpha = 1;
    }
    cols.splice(0, cols.length, ...next);
  }
}

W.start({ palette: 'sunset', speed: 100, stars: true, pylons: true, grid: true }, async (w,h,gen,S) => {
  const [night,haze,heat,top,mid,bottom,cold,hot,glow] = themes[S.palette] || themes.sunset;
  const base = W.makeCanvas(w,h), g = base.getContext('2d');
  const wide = w / h >= 2.8, stacked = w / h >= .82 && w / h <= .95;
  const rnd = W.rng(442), x = w * (wide ? .735 : .5), y = h * .625;
  const sx = wide ? w * .265 : x, sy = h * (stacked ? .29 : .38);
  const radius = Math.min(h * (stacked ? .175 : .234), w * .31);
  const scale = Math.min(h, w * 1.2);
  const road = Math.min(scale * .635, w * .46);
  const stars = [];
  g.fillStyle = W.gradient(g.createLinearGradient(0,0,0,y), night, haze, heat);
  g.fillRect(0,0,w,h);
  g.fillStyle = W.gradient(g.createRadialGradient(sx,sy,radius * .75,sx,sy,h * .61), mid + 'd8', heat + '59', heat + '00');
  g.fillRect(0,0,w,y);
  for (let i = 0; i < w * h / 1600; ++i) {
    const u = rnd() * w, v = rnd() * y;
    if (Math.hypot(u - sx, v - sy) < radius * 1.06 || v > y * .65) continue;
    const size = (.25 + rnd() ** 6) * h / 900;
    g.fillStyle = i % 2 ? '#fff9ed' : '#a9dcff';
    g.globalAlpha = (.2 + .7 * rnd()) * (1 - v / y);
    g.fillRect(u, v, size, size);
    if (size > h / 830 && i % 3 === 0) stars.push([u,v,size,rnd() * tau]);
  }
  g.globalAlpha = 1;
  // Sunset cut into successively narrower bars. Clip the stripes to a true circle.
  g.save();
  g.beginPath();
  g.arc(sx,sy,radius,0,tau);
  g.clip();
  g.fillStyle = W.gradient(g.createLinearGradient(sx, sy - radius, sx, sy + radius), top, mid, bottom);
  g.fillRect(sx - radius, sy - radius, 2 * radius, radius * .82);
  for (let i = 0; i < 13; i++) {
    g.fillRect(sx - radius, sy + radius * (-.18 + .094 * i + .0025 * (i + 1)), radius * 2, radius * (.09 - .0051 * i));
  }
  g.restore();
  for (let i = 0; i < 85; ++i) {
    const u = rnd() * w, v = y * (.4 + rnd() * .54), len = rnd() ** 3 * .35 * w;
    g.fillStyle = W.gradient(g.createLinearGradient(u,v,u + len,v), heat + '00', mid + '41', heat + '00');
    g.fillRect(u,v,len,1 + rnd() ** 3 * h * .006);
  }
  // City at the vanishing point.
  for (let i = 0; i < 170; ++i) {
    const u = wide ? (i % 2 ? sx : x) + (rnd() - .5) * h * .68 : x + (rnd() - .5) * w * .53;
    const size = scale * (.009 + rnd() * .014), height = scale * (.009 + rnd() ** 3 * (wide && i % 2 ? .156 : .076));
    g.fillStyle = i < 90 ? haze : night;
    g.fillRect(u,y - height,size,height + 1);
    if (i % 4 === 0) g.fillRect(u + size * .5,y - height * 1.19,1,height);
    g.fillStyle = i % 3 ? hot : cold;
    for (let j = 1; j < height / 5; ++j) if (rnd() < .32) g.fillRect(u + 2, y - height + 5 * j, size * rnd() * .7, 1);
  }
  for (let i = 0; i < 3; ++i) {
    mountains(g,rnd,w,h,y,i,glow,i ? hot : mid,wide);
    await W.step(gen);
  }
  g.fillStyle = W.gradient(g.createLinearGradient(0,y - h * .075,0,y), heat + '00', heat + '48', mid + 'c9');
  g.fillRect(0,y - h * .075,w,h * .075);
  g.fillStyle = W.gradient(g.createLinearGradient(0,y,0,h), haze, night, '#060418');
  g.fillRect(0,y,w,h-y);
  g.save();
  polygon(g, '#090621', x,y,x + road,h,x - road,h);
  g.clip();
  g.fillStyle = W.gradient(g.createLinearGradient(0,y,0,h), heat + 'aa', haze + '72', night + '00');
  g.fillRect(0,y,w,h-y);
  // Dry-brush reflections on the asphalt, baked with the road.
  for (let i = 0; i < 17500; i++) {
    const z = rnd(), u = rnd() * 2 - 1;
    g.globalAlpha = rnd() * (.028 + .13 * Math.abs(u) ** 6 + .09 * (1 - z) ** 4);
    g.fillStyle = i % 4 === 0 ? cold : i % 2 ? hot : mid;
    g.fillRect(x + u * z * road, y + z * (h-y), z * scale * rnd() * .04, 1 + z);
  }
  g.restore();
  for (const side of [-1,1]) {
    for (const [k, width, color] of [[1,.035,hot+'44'],[1,.007,hot],[.96,.003,'#ffeaea'],[.86,.012,cold],[.83,.002,cold]]) {
      polygon(g,color,x,y,x + side * (k - width) * road,h,x + side * (k + width) * road,h);
    }
  }
  const flare = W.makeCanvas(128,128), f = flare.getContext('2d');
  f.fillStyle = W.gradient(f.createRadialGradient(64,64,0,64,64,64), '#fff',hot + 'aa',hot + '33',hot + '00');
  f.fillRect(0,0,128,128);
  W.persist(flare);
  // Fade the tightly spaced lines into the haze before they merge into a solid band.
  const gridInk = W.gradient(g.createLinearGradient(0, y, 0, y + h * .13),
    hot + '00', hot + '55', hot);

  const horizon = Math.max(0, Math.floor(y - Math.max(2, h * .002)));
  const roadPixels = W.makeCanvas(w,h-horizon);
  W.persist(roadPixels);
  roadPixels.getContext('2d').drawImage(base,0,-horizon);
  const tile = Math.ceil(h / 900 * 5) + 3;
  const sparkles = W.makeCanvas(tile * 2, 2 * tile * stars.length);
  W.persist(sparkles);
  const sky = sparkles.getContext('2d');
  for (let i = 0; i < stars.length; ++i) {
    const [u,v] = stars[i];
    sky.drawImage(base,Math.floor(u)-tile,Math.floor(v)-tile,2*tile,2*tile,0,i*2*tile,2*tile,2*tile);
  }
  const rays = new Path2D();
  for (const side of [-1,1]) {
    for (let j = 1; j < 38; ++j) {
      rays.moveTo(x,y);
      rays.lineTo(x + side * (road + scale * j * .205),h);
    }
  }
  let first = true, lit = false;
  return (ctx,t) => {
    if (first) {
      ctx.drawImage(base,0,0);
      base.width = 1;
      first = false;
    } else {
      ctx.drawImage(roadPixels,0,horizon);
      if (lit) for (let i = 0; i < stars.length; ++i) {
        const [u,v] = stars[i];
        ctx.drawImage(sparkles,0,i*2*tile,2*tile,2*tile,Math.floor(u)-tile,Math.floor(v)-tile,2*tile,2*tile);
      }
    }
    lit = S.stars;
    if (S.stars) {
      ctx.fillStyle = '#fff9ed';
      for (const [u,v,size,p] of stars) {
        ctx.globalAlpha = .45 + .4 * Math.sin(p + t * 1.5);
        ctx.fillRect(u - size * 2, v, size * 5, 1);
        ctx.fillRect(u, v - size * 3, 1, size * 7);
      }
      ctx.globalAlpha = 1;
    }
    if (S.grid) {
      ctx.strokeStyle = gridInk;
      ctx.globalAlpha = .53;
      ctx.lineWidth = Math.max(1, h * .0013);
      const grid = new Path2D(rays);
      for (let side = -1; side <= 1; side += 2) {
        for (let j = 1; j < 36; ++j) {
          const z = 3 / (j + 3 - (t * 1.18 % 1));
          const v = y + (h - y) * z;
          grid.moveTo(x + side * road * z,v);
          grid.lineTo(x + side * w,v);
        }
      }
      ctx.stroke(grid);
      ctx.globalAlpha = 1;
    }
    // The projected size and speed of each post increase inversely with distance.
    for (let i = 20; i >= 0; --i) {
      const z = 1.4 / (i + 1.4 - (t * .59 % 1));
      const v = y + z * (h - y), height = scale * .214 * z;
      const far = 1.4 / (i + 1.91 - (t * .59 % 1));
      const vy = y + far * (h - y);
      for (let side = -1; side <= 1; side += 2) {
        polygon(ctx, '#fff0de',x + side * .303 * road * z,v,x + side * .327 * road * z,v,
          x + side * .327 * road * far,vy,x + side * .303 * road * far,vy);
        if (!S.pylons) continue;
        const u = x + side * 1.12 * road * z;
        if (u + .48 * height < 0 || u - .48 * height > w || v - 1.37 * height > h) continue;
        ctx.fillStyle = '#09051e';
        ctx.fillRect(u - .057 * height,v - height,.114 * height,height);
        ctx.fillStyle = hot;
        ctx.fillRect(u - .033 * height,v - .98 * height,.066 * height,.84 * height);
        ctx.drawImage(flare,u - .48 * height,v - 1.37 * height,.96 * height,.96 * height);
        ctx.fillStyle = '#fff1fb';
        ctx.fillRect(u - .012 * height,v - .98 * height,.024 * height,.77 * height);
      }
    }
  };
});
