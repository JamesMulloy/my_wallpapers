// Moss, vines and foliage for the jungle scene, in head.js design coordinates (1920 x 1080).
// reclaim() grows over the head and the left bank and is drawn before the waterline crop at y 813.
// frame() is the nearest parallax layer: foliage composed against the edges of `bounds`, open in the middle.
W.Growth = (() => {
  const INK = '#161c18', TAU = Math.PI * 2;
  const LX = 0.55, LY = -0.835;
  const LEAF = ['#172519', '#5c693c', '#bdb77d'];
  const FERN = ['#1b291b', '#647441'];
  const STEM = '#514e30';
  const FR = [
    { base:'#101c17', lit:'#30412c', vein:'#4c553b', rim:'#928b60' },
    { base:'#0b1713', lit:'#233322', vein:'#333f2b', rim:'#777347' },
    { base:'#08100f', lit:'#16231a', vein:'#29321f', rim:'#686b47' },
  ];
  const BARK = { base:'#0c1110', rim:'#464532' };
  const GOLD = '#a09a6a';

  // ---- Curves

  // Catmull-Rom through pts, as a dense polyline.
  function spline(pts, per = 10) {
    const out = [], n = pts.length;
    for (let i = 0; i < n - 1; i++) {
      const a = pts[Math.max(i - 1, 0)], b = pts[i], d = pts[i + 1], e = pts[Math.min(i + 2, n - 1)];
      for (let j = 0; j < per; j++) {
        const t = j / per, t2 = t * t, t3 = t2 * t;
        out.push([0, 1].map(k => 0.5 * (2 * b[k] + (d[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * t2
          + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * t3)));
      }
    }
    out.push(pts[n - 1].slice());
    return out;
  }
  const quad = (out, a, b, e, n = 16) => {
    for (let i = 1; i <= n; i++) {
      const t = i / n, u = 1 - t;
      out.push([u * u * a[0] + 2 * u * t * b[0] + t * t * e[0], u * u * a[1] + 2 * u * t * b[1] + t * t * e[1]]);
    }
    return out;
  };
  // Arc-length lookup along a polyline: position and unit tangent.
  function measure(poly) {
    const d = [0];
    for (let i = 1; i < poly.length; i++) d.push(d[i - 1] + Math.hypot(poly[i][0] - poly[i - 1][0], poly[i][1] - poly[i - 1][1]));
    const len = d[d.length - 1];
    const at = s => {
      s = W.clamp(s, 0, len);
      let i = 1;
      while (i < poly.length - 1 && d[i] < s) i++;
      const t = (s - d[i - 1]) / ((d[i] - d[i - 1]) || 1), p = poly[i - 1], q = poly[i];
      const a = poly[Math.max(i - 2, 0)], b = poly[Math.min(i + 1, poly.length - 1)];
      const tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1;
      return { x: p[0] + (q[0] - p[0]) * t, y: p[1] + (q[1] - p[1]) * t, tx: tx / l, ty: ty / l };
    };
    return { len, at };
  }
  const polyPath = (pts, p = new Path2D()) => {
    p.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
    return p;
  };
  const facing = (x, y) => x * LX + y * LY;
  // Turn a direction toward the ground by `droop`.
  const sag = (a, droop) => Math.atan2(Math.sin(a) + droop, Math.cos(a));
  const offset = k => new DOMMatrix([1, 0, 0, 1, -LX * k, -LY * k]);

  // ---- Moss

  // A lumpy lobe. Points run in one angular direction, so many of them fill as a single union.
  function blob(x, y, rx, ry, rot, rnd, lump = 0.22) {
    const n = 7 + (rnd() * 4 | 0), a0 = rnd() * TAU, r = [];
    for (let i = 0; i < n; i++) r.push([a0 + (i + (rnd() - 0.5) * 0.5) / n * TAU, 1 - lump + rnd() * lump * 2]);
    return { x, y, rx, ry, rot, r };
  }
  function blobPath(p, b, k = 1) {
    const ca = Math.cos(b.rot), sa = Math.sin(b.rot), n = b.r.length;
    const pts = b.r.map(([a, m]) => {
      const u = Math.cos(a) * b.rx * m * k, v = Math.sin(a) * b.ry * m * k;
      return [b.x + u * ca - v * sa, b.y + u * sa + v * ca];
    });
    const mid = i => [(pts[i % n][0] + pts[(i + 1) % n][0]) / 2, (pts[i % n][1] + pts[(i + 1) % n][1]) / 2];
    let m = mid(n - 1);
    p.moveTo(m[0], m[1]);
    for (let i = 0; i < n; i++) { m = mid(i); p.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1]); }
    p.closePath();
    return p;
  }

  // Lobes along a polyline: an outer row riding over the edge, ragged inner rows and gravity drips.
  // Outward is the left-hand normal of the direction of travel. o.knots: [[arc length, radius]].
  function drift(poly, rnd, o) {
    const m = measure(poly), out = [], k = o.knots, nz = W.Noise(o.seed || 5);
    const prof = s => {
      let r = k[k.length - 1][1];
      if (s <= k[0][0]) r = k[0][1];
      else for (let i = 1; i < k.length; i++) if (s <= k[i][0]) { r = k[i - 1][1] + (k[i][1] - k[i - 1][1]) * (s - k[i - 1][0]) / (k[i][0] - k[i - 1][0]); break; }
      return r * (0.7 + 0.6 * nz.n2(s * 0.035, 1.5));
    };
    for (let s = 0; s < m.len;) {
      const R = prof(s), p = m.at(s), nx = p.ty, ny = -p.tx, rot = Math.atan2(p.ty, p.tx);
      if (R > 1.5 && !(o.gaps || []).some(([a, b]) => s > a && s < b)) {
        const peak = rnd() < 0.16, r = R * (0.7 + rnd() * 0.5) * (peak ? 1.3 : 1), lift = r * ((o.lift ?? 0.1) + rnd() * 0.32 + (peak ? 0.35 : 0));
        out.push({ b: blob(p.x + nx * lift, p.y + ny * lift, r * (1.25 + rnd() * 0.5), r * (0.72 + rnd() * 0.2), rot, rnd), nx, ny });
        for (let row = 1; row <= (o.rows ?? 2); row++) {
          if (rnd() < 0.1 + row * 0.17) continue;
          const rr = r * (0.9 - row * 0.13), d = r * (0.35 + row * 0.55 + rnd() * 0.3), j = (rnd() - 0.5) * r;
          out.push({ b: blob(p.x - nx * d + p.tx * j, p.y - ny * d + p.ty * j, rr * (1.2 + rnd() * 0.4), rr * 0.82, rot + (rnd() - 0.5) * 0.6, rnd), nx, ny, inner: true });
        }
      }
      s += Math.max(2.5, R * (0.45 + rnd() * 0.4));
    }
    for (const [s, len, dx, dy] of o.drips || []) {
      const p = m.at(s), nx = p.ty, ny = -p.tx, R = prof(s);
      let x = p.x - nx * R * 0.8, y = p.y - ny * R * 0.8, r = R * 0.62;
      for (let t = 0; t < len && r > 1.6;) {
        out.push({ b: blob(x, y, r * 1.05, r * 0.88, Math.atan2(dy, dx), rnd), nx, ny, inner: true });
        const st = r * (0.8 + rnd() * 0.45);
        t += st; x += dx * st + (rnd() - 0.5) * r * 0.7; y += dy * st; r *= 0.85 + rnd() * 0.1;
      }
    }
    return out;
  }

  // Accumulate ridges of different lengths and thicknesses in a height field.
  // Disturb both the slope and the silhouette with the same noise so its scale
  // is independent of the monitor resolution. Only the occupied region is shaded.
  function relief(c, buds, rock = false) {
    if (!buds.length) return;
    const t = c.getTransform(), s = W.clamp(t.a, 1.15, 2);
    const minX = Math.floor(Math.max(-t.e / t.a - 3, Math.min(...buds.map(b => b.x - Math.max(b.rx,b.ry))) - 24));
    const minY = Math.floor(Math.max(-t.f / t.d - 3, Math.min(...buds.map(b => b.y - Math.max(b.rx,b.ry))) - 24));
    const maxX = Math.min((c.canvas.width - t.e) / t.a + 3, Math.max(...buds.map(b => b.x + Math.max(b.rx,b.ry))) + 24);
    const maxY = Math.min(817, Math.max(...buds.map(b => b.y + Math.max(b.rx,b.ry))) + 24);
    const w = Math.ceil((maxX-minX)*s), h = Math.ceil((maxY-minY)*s);
    if (w<2 || h<2) return;
    const sheet = W.makeCanvas(w,h), ctx = sheet.getContext('2d'), pixels = ctx.createImageData(w,h), dst = pixels.data;
    const depth = new Float32Array(w*h).fill(-30), normal = new Float32Array(w*h);
    const { n2 } = W.Noise(rock ? 83 : 232), rnd = W.rng(239);
    for (const {x, y, rx, ry, rot} of buds) {
      const r = Math.min(rx,ry), margin = rock ? 22 : Math.min(10, r+1);
      const ca = Math.cos(rot), sa = Math.sin(rot);
      const u = Math.abs(ca*rx)+Math.abs(sa*ry)+margin, v = Math.abs(sa*rx)+Math.abs(ca*ry)+margin;
      const i0 = Math.max(0,Math.floor((x-u-minX)*s)), i1 = Math.min(w,(x+u-minX)*s);
      const j0 = Math.max(0,Math.floor((y-v-minY)*s)), j1 = Math.min(h,(y+v-minY)*s);
      for (let j=j0;j<j1;j++) {
        const dy = j/s+minY-y;
        for (let i=i0;i<i1;i++) {
          const dx = i/s+minX-x, a=(dx*ca+dy*sa)/rx, b=(dy*ca-dx*sa)/ry;
          const d = rock ? (1-Math.sqrt(Math.sqrt(a**4+b**4)))*r : (1-Math.sqrt(a*a+b*b))*r;
          const k=j*w+i;
          if (d > depth[k]) depth[k]=d;
        }
      }
    }
    // Mineral fissures and soft cushions use different spatial frequencies.
    for (let j=0,k=0;j<h;j++) for (let i=0;i<w;i++,k++) {
      if (depth[k]<-16) continue;
      const x=minX+i/s, y=minY+j/s;
      const n=n2(x*.051,y*.046)-.5, m=n2(x*.146,y*.17)-.5, f=n2(x*.57,y*.66)-.5;
      if (rock) {
        const cut = Math.abs(n2((x-y*.32+10*n)*.027,y*.013)-.5);
        const ledge = n2(x*.012,(y+x*.31+18*m)*.049)-.5;
        const plane = n2(x*.022,y*.022)-.5;
        depth[k]+=19*plane+10*n+5*m+2*f;
        normal[k]=depth[k]*.65 + 20*ledge+14*plane + n*10 + m*4 + f*1.4 - Math.max(0,1-cut*15)*9;
      } else {
        const shag = (rnd()-.5)*3;
        depth[k]+=n*10+m*6+f*5+shag;
        normal[k]=Math.sqrt(Math.max(0,depth[k]+1))*3.8 + 6*n+3.2*m+1.65*f+.23*shag;
      }
    }
    const clamp = x => x < 0 ? 0 : x > 1 ? 1 : x;
    const q=Math.ceil(s*2), r=Math.ceil(s*9);
    for(let j=1;j<h-1;j++) for(let i=1;i<w-1;i++) {
      const k=j*w+i, z=depth[k];
      if(z<0) continue;
      const x=minX+i/s,y=minY+j/s;
      const gx=(normal[k+1]-normal[k-1])*s*.5, gy=(normal[k+w]-normal[k-w])*s*.5;
      const sun=clamp((gy*.79-gx*.56+.32)/Math.sqrt(1+gx*gx+gy*gy));
      const slope = j>q && i+q<w ? (depth[k]-depth[k-q*w+q])/(q/s) : .5;
      const exposure = j>r && i+r<w ? clamp(.62+(z-depth[k-r*w+r])*.075) : 1;
      const cloud = n2(x*.017,y*.022), pores = n2(x*.4,y*.4);
      const grain = rnd()-.5;
      let R,G,B;
      if(rock) {
        const wet=clamp((813-y)*.029);
        const v=clamp(.15 + .75*sun + .12*slope)*(.25+.75*exposure)*(.45+.55*wet)*(.55+.48*cloud+.24*pores+.27*grain);
        const moss=clamp(.34+1.5*(n2(x*.052,y*.05)-.5)+.4*(pores-.5)+.6*slope-z*.014);
        const glint = sun**8*(1-wet*.85)*50;
        R=11+v*(106-21*moss)+glint; G=20+v*(99+6*moss)+glint; B=21+v*(92-44*moss)+glint;
      } else {
        const sky = clamp(.42+.4*slope), light = (.09+sky*.21+sun*.72+sun**6*.3)*(.31+.69*exposure);
        const caustic = .44+.57*cloud+.34*pores+.52*grain;
        // Under the overhanging boughs only stray pools of sun reach the face.
        const open = W.smooth(375,690,x) * W.smooth(550,160,y);
        const v = light*caustic*(.47+.37*open+.21*n2(x*.038,y*.025));
        const lime = clamp(n2(x*.18,y*.17)+.8*(pores-.5));
        R=10+v*(143+49*lime); G=18+v*(162+35*lime); B=16+v*(76+54*lime);
      }
      const o=k*4;
      dst[o]=R;dst[o+1]=G;dst[o+2]=B;dst[o+3]=255*clamp(z*s);
    }
    ctx.putImageData(pixels,0,0);
    c.drawImage(sheet,minX,minY,w/s,h/s);
    // Seed stalks and soft rosettes break up the backlit fringe.
    if (rock) return;
    const blades=[new Path2D(),new Path2D(),new Path2D()];
    for (let j=3;j<h-1;j++) for(let i=1;i<w-1;i++){
      const k=j*w+i;
      if (depth[k]<0 || depth[k-w*3]>0 || rnd()>.37) continue;
      const x=minX+i/s,y=minY+j/s, l=1+rnd()**3*(4+15*n2(x*.09,y*.17));
      const u=(rnd()-.32)*l, path=blades[(rnd()*2+dst[k*4+1]/182)|0] || blades[2];
      path.moveTo(x-.5,y+1); path.quadraticCurveTo(x,y-l*.68,x+u,y-l);
      path.quadraticCurveTo(x+.25,y-l*.6,x+.4,y+1);
    }
    blades.forEach((p,i)=>{c.fillStyle=['#233121ce','#597044bb','#c8d180a0'][i];c.fill(p);});
  }

  // ---- Epiphytes on the shell and bank
  function smallLeaf(c, x, y, a, len, wid, rnd, pal = LEAF) {
    const asym = (rnd() - 0.5) * 0.35, tip = (rnd() - 0.5) * 0.35 * len;
    const up = `M0 0C${len * 0.22} ${-wid * 1.1} ${len * 0.7} ${-wid * (0.9 + asym)} ${len} ${tip}`;
    const dn = `C${len * 0.7} ${wid * (0.9 - asym)} ${len * 0.22} ${wid * 1.1} 0 0`;
    const lf = Math.sin(a) * LX - Math.cos(a) * LY, litUp = lf > 0;
    c.save(); c.translate(x, y); c.rotate(a);
    const full = new Path2D(up + dn + 'Z');
    c.fillStyle = pal[0]; c.fill(full);
    c.fillStyle = pal[1];
    c.fill(new Path2D(litUp ? `${up}Q${len * 0.5} ${tip * 0.3} 0 0Z` : `M0 0Q${len * 0.5} ${tip * 0.3} ${len} ${tip}${dn}Z`));
    if (pal[2] && Math.abs(lf) > 0.45 && rnd() < 0.6) {
      const s = litUp ? -1 : 1;
      c.strokeStyle = pal[2]; c.lineWidth = .5;
      c.beginPath(); c.moveTo(len * 0.3, s * wid * 0.72); c.quadraticCurveTo(len * 0.62, s * wid * 0.78, len * 0.86, tip * 0.8 + s * wid * 0.25); c.stroke();
    }
    c.strokeStyle = '#6c793755';
    c.lineWidth = 0.8; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(len * 0.5, tip * 0.3, len * 0.85, tip * 0.8); c.stroke();
    c.restore();
  }

  // Curling rachis: points and their directions.
  function rachis(x, y, a, len, curl, n = 24) {
    const pts = [[x, y]], angs = [a];
    for (let i = 1; i <= n; i++) {
      const ang = a + curl * Math.pow(i / n, 1.5);
      x += Math.cos(ang) * len / n; y += Math.sin(ang) * len / n;
      pts.push([x, y]); angs.push(ang);
    }
    return { pts, angs, n };
  }
  const litSide = ang => facing(Math.cos(ang - 1), Math.sin(ang - 1)) > facing(Math.cos(ang + 1), Math.sin(ang + 1)) ? 0 : 1;

  // A fern frond with paired pinnae, lighter on the side that faces the sun.
  function fern(c, x, y, a, len, curl, rnd, o = {}) {
    const R = rachis(x, y, a, len, curl), sides = [new Path2D(), new Path2D()], pairs = 9 + (len / 7 | 0);
    const lit = litSide(R.angs[R.n >> 1]);
    for (let k = 0; k < pairs; k++) {
      const t = 0.1 + 0.88 * k / pairs, i = Math.min(R.n - 1, t * R.n | 0), f = t * R.n - i;
      const bx = R.pts[i][0] + (R.pts[i + 1][0] - R.pts[i][0]) * f, by = R.pts[i][1] + (R.pts[i + 1][1] - R.pts[i][1]) * f;
      const pl = len * (o.pw || 0.24) * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.12)), 0.7) * (1 - 0.5 * t) * (0.88 + rnd() * 0.24);
      [-1, 1].forEach((sd, j) => {
        const pa = sag(R.angs[i] + sd * (1.0 - 0.3 * t + (rnd() - 0.5) * 0.15), 0.25);
        const ex = bx + Math.cos(pa) * pl, ey = by + Math.sin(pa) * pl, w = pl * 0.24, nx = -Math.sin(pa) * w, ny = Math.cos(pa) * w;
        const mx = (bx + ex) / 2, my = (by + ey) / 2;
        sides[j].moveTo(bx, by);
        sides[j].quadraticCurveTo(mx + nx, my + ny, ex, ey);
        sides[j].quadraticCurveTo(mx - nx * 0.6, my - ny * 0.6, bx, by);
      });
    }
    const stem = polyPath(R.pts), pal = o.pal || FERN;
    c.fillStyle = pal[0]; c.fill(sides[1 - lit]);
    const grad=c.createLinearGradient(x,y,...R.pts[R.n]);
    grad.addColorStop(0,pal[0]);grad.addColorStop(.68,pal[1]);grad.addColorStop(1,'#9e9d65');
    c.fillStyle = grad; c.fill(sides[lit]);
    c.strokeStyle = pal[0]; c.lineWidth = 1.2; c.stroke(stem);
  }
  function tuft(c, x, y, a, spread, n, len, rnd, o = {}) {
    for (let i = 0; i < n; i++) {
      // Outer fronds arch over and droop, inner ones stand.
      const t = n > 1 ? i / (n - 1) - 0.5 : 0, aa = a + t * spread + (rnd() - 0.5) * 0.2;
      fern(c, x + (rnd() - 0.5) * 6, y, aa, len * (1 - Math.abs(t) * 0.45) * (0.85 + rnd() * 0.3),
        Math.sign(t || 1) * (0.5 + Math.abs(t) * 1.6), rnd, o);
    }
  }

  function sapling(c, x, y, a, h, rnd, shadow) {
    const bend = (rnd() - 0.5) * 0.5, ex = x + Math.cos(a) * h, ey = y + Math.sin(a) * h;
    const cx = (x + ex) / 2 - Math.sin(a) * bend * h, cy = (y + ey) / 2 + Math.cos(a) * bend * h;
    const stem = new Path2D(`M${x} ${y}Q${cx} ${cy} ${ex} ${ey}`);
    if (shadow) { shadow.addPath(stem, offset(6)); return; }

    c.strokeStyle = STEM; c.lineWidth = 1; c.stroke(stem);
    const ta = Math.atan2(ey - cy, ex - cx);
    for (const [t, sd] of [[0.55, -1], [0.72, 1], [0.9, -1], [1, 1]]) {
      const u = 1 - t, px = u * u * x + 2 * u * t * cx + t * t * ex, py = u * u * y + 2 * u * t * cy + t * t * ey;
      const l = h * (0.24 + t * 0.12) * (0.85 + rnd() * 0.3);
      smallLeaf(c, px, py, sag(ta + sd * (0.75 + rnd() * 0.4), 0.4), l, l * 0.42, rnd);
    }
    smallLeaf(c, ex, ey, ta + (rnd() - 0.5) * 0.3, h * 0.17, h * 0.05, rnd);
  }

  // A creeping vine: rooted stem, rootlets gripping the metal on its shaded side, alternate leaves.
  function creeper(c, pts, rnd, shadow, o = {}) {
    const poly = spline(pts, 2), m = measure(poly), path = polyPath(poly), w = o.w || 3;
    if (shadow) { shadow.addPath(path, offset(6)); return; }
    c.strokeStyle = INK; c.lineWidth = 0.9;
    for (let s = 6; s < m.len - 4; s += 12 + rnd() * 14) {
      const p = m.at(s);
      let nx = p.ty, ny = -p.tx;
      if (facing(nx, ny) > 0) { nx = -nx; ny = -ny; }
      for (let k = 0, n = 1 + (rnd() * 2 | 0); k < n; k++) {
        const a = Math.atan2(ny, nx) + (rnd() - 0.5) * 1.2, l = w * 0.4 + 1.5 + rnd() * 2.5, x0 = p.x + nx * w * 0.4, y0 = p.y + ny * w * 0.4;
        c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 + Math.cos(a) * l, y0 + Math.sin(a) * l); c.stroke();
      }
    }
    c.strokeStyle = INK; c.lineWidth = w + .8; c.stroke(path);
    c.strokeStyle = '#353321'; c.lineWidth = w; c.stroke(path);
    c.save(); c.translate(LX * w * 0.3, LY * w * 0.3);
    c.strokeStyle = '#8d865962'; c.lineWidth = w * 0.19; c.stroke(path);
    c.restore();
    let sd = rnd() < 0.5 ? -1 : 1;
    for (let s = 8 + rnd() * 6; s < m.len - 6; s += (o.gap || 16) + rnd() * 14) {
      const p = m.at(s), ta = Math.atan2(p.ty, p.tx), l = (o.leaf || 11) * (0.65 + rnd() * 0.6);
      const a = ta + sd * (0.85 + rnd() * 0.6);
      c.strokeStyle = INK; c.lineWidth = 1.3;
      c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x + Math.cos(a) * 3, p.y + Math.sin(a) * 3); c.stroke();
      smallLeaf(c, p.x + Math.cos(a) * 2.5, p.y + Math.sin(a) * 2.5, a, l, l * 0.48, rnd);
      if (rnd() < 0.25) sd = -sd; // leaves sometimes pair up on one side
      sd = -sd;
    }
    // A tendril curl at the growing tip.
    const e = m.at(m.len), ta = Math.atan2(e.ty, e.tx);
    c.strokeStyle = INK; c.lineWidth = 1.2; c.beginPath(); c.moveTo(e.x, e.y);
    for (let i = 1; i <= 14; i++) {
      const t = i / 14, a = ta + t * 5.2, r = 6 * (1 - t * 0.7);
      c.lineTo(e.x + Math.cos(ta) * 4 + Math.cos(a - Math.PI / 2) * r, e.y + Math.sin(ta) * 4 + Math.sin(a - Math.PI / 2) * r);
    }
    c.stroke();
  }

  // Pale crust on the metal where water collects, and the little tendrils
  // extending from under the overhangs, each drying to a fine brown point.
  function epiphytes(c, buds) {
    const rnd=W.rng(994), n=W.Noise(403).n2;
    c.save(); c.globalCompositeOperation='source-atop';
    const patches=[new Path2D(),new Path2D(),new Path2D()];
    for (const b of buds) {
      const spread=1.5*b.rx;
      for(let i=0;i<spread*3;i++) {
        const u=b.x+(rnd()-.5)*spread*2, v=b.y+(rnd()-.26)*spread*1.7;
        const k=n(u*.12,v*.13);
        if(k<.39 || (u-545)**2+(v-523)**2<74**2)continue;
        patches[Math.floor(rnd()*3)].rect(u,v,.5+2*k*rnd(),.5+rnd()*2.5);
      }
    }
    patches.forEach((p,i)=>{c.fillStyle=['#292c1e94','#82866a99','#b3b59283'][i]; c.fill(p);});
    c.restore();
  }
  function runners(c, x, y, h, count, w, rnd) {
    for (let i=0;i<count;i++) {
      let px=x+(rnd()-.5)*w, py=y;
      const len=h*(.35+.65*rnd()), driftX=(rnd()-.5)*.17;
      const phase=rnd()*8, thick=rnd()**3*2.8+.45;
      const sprouted=rnd()<.38, segments=Math.ceil(len/4);
      for(let j=0;j<segments;j++) {
        const t=j/segments, dx=(rnd()-.5)*2+Math.sin(t*8+phase)*.9+driftX*4;
        const r=thick*(1-t*.91);
        const tx=px+dx, ty=py+len/segments;
        c.strokeStyle='#15180ed6'; c.lineWidth=r;
        c.beginPath();c.moveTo(px,py);c.lineTo(tx,ty);c.stroke();
        if(r>1.1) {
          c.strokeStyle='#a297628c';c.lineWidth=r*.24;
          c.beginPath();c.moveTo(px+r*.32,py);c.lineTo(tx+r*.32,ty);c.stroke();
        }
        if(sprouted&&rnd()<.64) {
          const a=rnd()<.5? .24+rnd() : 1.99+rnd();
          const l=(3+rnd()*8)*(1-t*.62);
          smallLeaf(c,px,py,a,l,l*.38,rnd);
        }
        px=tx;py=ty;
      }
    }
  }
  function reclaim(c) {
    const rnd = W.rng(813);
    c.save();
    c.lineJoin = 'round'; c.lineCap = 'round';

    // The crown edge of the shell, continued down the back of the drive housing.
    const crownLine = spline([[441, 654], [420, 604], [406, 544], [399, 480]], 8);
    quad(crownLine, [399, 480], [390, 368], [462, 270]);
    quad(crownLine, [462, 270], [528, 177], [650, 156]);
    crownLine.push([668, 149], [690, 136], [712, 129], [750, 128], [786, 135]);
    const crown = drift(crownLine, rnd, {
      seed: 11, rows: 3,
      knots: [[0, 4], [60, 10], [170, 15], [280, 22], [370, 33], [450, 32], [505, 20], [560, 20], [615, 30], [660, 19], [705, 11], [745, 3]],
      gaps: [[522, 546], [703, 716]],
      drips: [[150, 44, 0.25, 1], [240, 60, 0.3, 1], [318, 84, 0.2, 1]],
    });
    // A smaller cushion caught in the step of the right-hand plate.
    const step = drift(spline([[916, 176], [944, 189], [966, 204], [992, 219]]), rnd, { seed: 12, knots: [[0, 4], [30, 13], [58, 11], [84, 3]], rows: 2, lift: 0 });
    const head = crown.concat(step);
    for (const [i, p] of [
      [[499,240],[570,217],[620,215],[679,211],[735,225]],
      [[747,260],[738,292],[773,323],[801,346]],
      [[774,395],[838,388],[879,379],[922,382]],
      [[493,369],[547,356],[600,368]],
      [[889,186],[926,198],[952,224]]
    ].entries()) {
      const path=spline(p), len=measure(path).len;
      head.push(...drift(path,rnd,{seed:77+i,knots:[[0,2],[len*.25,7],[len*.58,5],[len,1]],rows:1}));
    }
    const vines = [
      [[[456, 280], [434, 316], [421, 360], [411, 402], [402, 452], [398, 504], [404, 558], [420, 604], [446, 640], [464, 680], [470, 726], [454, 770], [436, 822]], { w: 3.4, leaf: 12 }],
      [[[707, 150], [717, 192], [711, 238], [727, 282], [758, 316], [787, 352], [794, 402], [808, 448], [821, 500], [812, 552], [801, 604], [812, 660], [837, 712], [852, 766], [873, 822]], { w: 3, leaf: 11, gap: 18 }],
      [[[506, 236], [521, 268], [512, 302], [530, 334], [526, 362]], { w: 2, leaf: 8, gap: 14 }],
      [[[972, 212], [988, 240], [984, 270], [1000, 296]], { w: 1.8, leaf: 7, gap: 13 }],
    ];
    const saplings = [[560, 186, -1.45, 62, 1], [742, 130, -1.75, 40, 2]];

    // Cast shadows fall only on what is already drawn: the head.
    const shadow = new Path2D(), lines = new Path2D();
    for (const q of head) shadow.addPath(blobPath(new Path2D(), q.b), offset(10));
    for (const [pts, o] of vines) creeper(c, pts, rnd, lines, o);
    for (const [x, y, a, h, s] of saplings) sapling(c, x, y, a, h, W.rng(s), lines);
    c.save();
    c.globalCompositeOperation = 'source-atop';
    c.filter='blur('+Math.max(1,c.getTransform().a*6)+'px)';
    c.fillStyle = 'rgba(4,10,5,0.8)'; c.fill(shadow);
    c.filter='blur(2px)';
    c.strokeStyle = 'rgba(5,10,6,0.5)'; c.lineWidth = 4; c.stroke(lines);
    c.restore();

    const buds=head.map(q=>q.b);
    epiphytes(c,buds);
    for (const [x,y,l,n,w] of [[385,375,266,16,38],[438,300,145,10,44],[617,195,95,6,33],[493,205,162,6,40],[702,151,117,8,28],[851,390,63,6,36],[957,208,71,4,20]]) runners(c,x,y,l,n,w,rnd);
    relief(c,buds);
    // Stolon clumps cling to the damp creases and drape over the metal below.
    const tendrils=W.rng(1357);
    for (const [x,y,l,n,w] of [[364,437,211,10,24],[429,343,99,8,17],[463,311,95,6,23],
      [554,208,143,11,35],[669,211,53,6,22],[731,307,124,4,16],[793,397,124,9,22],
      [918,219,49,6,13],[394,576,133,8,21],[520,354,59,4,13]]) {
      runners(c,x,y,l,n,w,tendrils);
    }
    for (const [pts,o] of vines) {
      const ramble=spline(pts,12).map(([x,y])=>[x+(rnd()-.5)*3,y+(rnd()-.5)*2]);
      creeper(c,ramble,rnd,null,{...o,gap:5,leaf:o.leaf*.82});
    }
    for (const [x, y, a, h, s] of saplings) sapling(c, x, y, a, h, W.rng(s));
    tuft(c, 474, 250, -2.0, 1.9, 5, 48, rnd);
    tuft(c, 410, 350, -2.5, 1.5, 4, 38, rnd, { pal: ['#183a33', '#3e6c3c'] });
    tuft(c, 652, 146, -1.75, 1.6, 4, 34, rnd);
    tuft(c, 962, 190, -1.3, 1.2, 3, 24, rnd);
    tuft(c, 596, 143, -2.1, 2.7, 9, 75, rnd);
    tuft(c, 705, 129, -1.1, 2.1, 9, 57, rnd);
    tuft(c, 805, 391, -1.6, 2, 6, 28, rnd);

    // The bank: stones over the cable bundle, stepping down into the water.
    for (const group of [
      [[-332,838,208,111,-.14]],
      [[2,783,180,151,.04],[123,764,77,91,-.48],[-42,702,109,82,-.18]],
      [[247,791,84,74,-.2],[300,829,60,96,-.36],[151,817,36,31,.1]],
      [[385,823,62,45,.1],[206,813,43,34,.16],[267,819,26,25,.3]]
    ]) relief(c,group.map(([x,y,rx,ry,rot])=>({x,y,rx,ry,rot})),true);
    const bank = [
      ...drift(spline([[-500, 792], [-430, 750], [-330, 724], [-230, 714], [-160, 722]]), rnd,
        { seed: 25, rows: 2, knots: [[0, 4], [60, 10], [170, 13], [260, 9], [350, 4]], gaps: [[120, 150]] }),
      ...drift(spline([[-152, 702], [-104, 652], [-20, 628], [44, 626]]), rnd,
        { seed: 21, rows: 2, knots: [[0, 9], [60, 16], [150, 15], [210, 8], [236, 2]], drips: [[40, 34, 0.1, 1]] }),
      ...drift(spline([[168, 770], [198, 733], [240, 720]]), rnd, { seed: 22, rows: 1, knots: [[0, 3], [30, 8], [60, 7], [84, 2]] }),
      ...drift(spline([[352, 786], [368, 778], [412, 776], [438, 796]]), rnd, { seed: 23, rows: 1, knots: [[0, 3], [30, 8], [70, 6], [92, 2]] }),
    ];
    for(const p of [[[10,630],[74,625],[135,655],[184,696],[191,740]],[[216,722],[258,710],[305,725],[330,737]]]) {
      bank.push(...drift(spline(p),rnd,{seed:57,knots:[[0,8],[64,15],[101,12],[185,3]],drips:[[70,39,.16,1]]}));
    }
    relief(c,bank.map(q=>q.b));
    tuft(c, -300, 724, -1.7, 2.4, 6, 90, rnd);
    tuft(c, 30, 640, -1.95, 2.7, 7, 112, rnd, { pw: 0.22 });
    tuft(c, 120, 662, -1.3, 2.2, 5, 76, rnd);
    tuft(c, 248, 716, -1.2, 2.3, 6, 84, rnd);
    tuft(c, 394, 778, -1.0, 1.8, 4, 48, rnd);
    sapling(c, 302, 724, -1.35, 56, W.rng(3));
    for (const [x,y] of [[-50,623],[90,637],[153,681],[210,728],[315,740]]) {
      for (let i=0;i<7;i++) tuft(c,x+(rnd()-.5)*32,y+rnd()*10,-1.3+rnd()*.3,2.8,4,25+rnd()*45,rnd);
    }
    c.restore();
  }
  // ---- Frame foliage, soft and close to the lens

  // Broad leaf along +x from its base. Width profile, tip, heart-shaped base and tears vary per leaf;
  // tears run in from the edge toward the base, along the veins.
  function bigLeaf(c, x, y, a, len, wid, o, rnd) {
    wid *= 0.5 + 0.39*rnd();
    len *= .72+rnd()*.26;
    const pal = FR[o.tone ?? 1], N = 30, bend = o.bend ?? (rnd() - 0.5) * 0.3, asym = (rnd() - 0.5) * 0.25;
    const p = o.p ?? 0.75 + rnd() * 0.6, q = 0.6 + rnd() * 0.3;
    const mid = t => bend * len * t * t;
    const hw = (t, sd) => wid * Math.pow(Math.sin(Math.PI * Math.pow(W.clamp(t, 0, 1), p)), q) * (1 + asym * sd)
      * (o.heart ? 1 : Math.pow(Math.min(1, t / 0.16), 0.7));
    const cuts = { '-1': [], '1': [] };
    for (let k = 0; k < (o.torn || 0); k++) cuts[rnd() < 0.5 ? -1 : 1].push(0.2 + rnd() * 0.7);
    const edge = sd => {
      const cs = cuts[sd].sort((u, v) => u - v), out = [];
      if (o.heart) out.push([-len * 0.07, sd * wid * 0.45], [-len * 0.02, sd * wid * 0.75]);
      let ci = 0;
      for (let i = 1; i < N; i++) {
        const t = i / N;
        while (ci < cs.length && cs[ci] < t) {
          const u = cs[ci++], d = 0.06 + rnd() * 0.06, deep = 0.04 + rnd() * 0.24, g = 0.026 + rnd() * 0.03;
          out.push([len * u, sd * hw(u, sd) + mid(u)], [len * (u - d), sd * hw(u - d, sd) * deep + mid(u - d), true],
            [len * (u + g), sd * hw(u + g, sd) * 0.96 + mid(u + g)]);
        }
        out.push([len * t, sd * hw(t, sd)*(.91+.14*rnd()) + mid(t)]);
      }
      return out;
    };
    const up = edge(-1), dn = edge(1), tip = [len, mid(1)];
    const rib = [];
    for (let i = N - 1; i > 0; i--) rib.push([len * i / N, mid(i / N)]);
    const litUp = Math.sin(a) * LX - Math.cos(a) * LY > 0, lit = litUp ? up : dn;
    c.save(); c.translate(x, y); c.rotate(a);
    if (o.stem) {
      c.strokeStyle = pal.base; c.lineWidth = Math.max(1.5, wid * 0.09);
      c.beginPath(); c.moveTo(-o.stem, (rnd() - 0.5) * o.stem * 0.2); c.lineTo(1, 0); c.stroke();
    }
    const contour=polyPath([[0,0], ...up, tip, ...dn.slice().reverse()]);
    const g=c.createLinearGradient(0,0,len,mid(1));
    g.addColorStop(0,pal.base);g.addColorStop(.5,pal.lit);g.addColorStop(1,pal.vein);
    c.fillStyle=g;c.fill(contour);
    c.fillStyle='#020a09a0';c.fill(polyPath([[0,0], ...(litUp?dn:up),tip,...rib]));
    c.strokeStyle=pal.rim+'9a';c.lineWidth=Math.max(.6,wid*.022);
    c.stroke(polyPath([[0,0], ...rib.slice().reverse()]));
    if(len>32){
      for(const sd of [-1,1]) {
        for(let t=.04;t<.93;t+=.035+rnd()*.02) {
          const b=t+(1-t)*.21, dx=b*len, dy=mid(b)+hw(b,sd)*sd*(.71+.23*rnd());
          c.strokeStyle=rnd()<.5 ? '#b9b78227' : '#0d0f0970'; c.lineWidth=.3+rnd()*wid*.027;
          c.beginPath(); c.moveTo(t*len,mid(t)); c.quadraticCurveTo(dx*.3+t*len*.7,dy*.66+mid(t)*.34,dx,dy); c.stroke();
        }
      }
    }
    if (o.rim) {
      // Rim light along the sunward edge, broken at each tear.
      const rim = (f0, f1) => {
        const p = new Path2D();
        let run = [];
        lit.forEach((pt, i) => {
          if (i < lit.length * f0 || i > lit.length * f1 || pt[2]) { if (run.length > 1) polyPath(run, p); run = []; } else run.push(pt);
        });
        if (run.length > 1) polyPath(run, p);
        return p;
      };
      c.strokeStyle = pal.rim; c.lineWidth = 0.8; c.stroke(rim(0.15, 0.88));
      if (o.gold) { c.strokeStyle = GOLD; c.lineWidth = .65; c.stroke(rim(0.34, 0.64)); }
    }
    c.restore();
  }

  // Pinna with lobed edges, along +x from (x, y) after rotating by a.
  function pinna(p, x, y, a, l, w, curl) {
    const N = l > 24 ? 9 : 4, ca = Math.cos(a), sa = Math.sin(a);
    const P = (u, v) => [x + ca * u - sa * v, y + sa * u + ca * v], bow = t => curl * l * t * t;
    const half = t => w * Math.pow(1 - t * 0.95, 0.8);
    p.moveTo(x, y);
    for (let i = 1; i <= N; i++) {
      const t0 = (i - 1) / N, t = i / N, q = P(l * (t + t0) / 2, -half((t + t0) / 2) * 1.05 + bow((t + t0) / 2)), e = P(l * t, -half(t) * 0.72 + bow(t));
      p.quadraticCurveTo(q[0], q[1], e[0], e[1]);
    }
    const tip = P(l, bow(1));
    p.lineTo(tip[0], tip[1]);
    for (let i = N; i >= 1; i--) {
      const t0 = (i - 1) / N, t = i / N, q = P(l * (t + t0) / 2, half((t + t0) / 2) * 1.05 + bow((t + t0) / 2)), e = P(l * t0, half(t0) * 0.72 + bow(t0));
      p.quadraticCurveTo(q[0], q[1], e[0], e[1]);
    }
    p.closePath();
  }
  function bigFern(c, x, y, a, len, curl, tone, rnd, rim = false) {
    const pal = FR[tone], R = rachis(x, y, a, len, curl, 40), sides = [new Path2D(), new Path2D()];
    const lit = litSide(R.angs[R.n >> 1]), pairs = 28 + (rnd() * 6 | 0), tips = [];
    for (let k = 0; k < pairs; k++) {
      const t = 0.07 + 0.9 * k / pairs, i = Math.min(R.n - 1, t * R.n | 0);
      const f=t*R.n-i, [bx,by] = R.pts[i].map((v,j)=>v+(R.pts[i+1][j]-v)*f);
      const pl = len * 0.21 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)), 0.6) * (1 - 0.55 * t) * (0.9 + rnd() * 0.2);
      [-1, 1].forEach((sd, j) => {
        const v = 0.5+0.5*Math.sin(15*k+sd*6.27+a*17);
        const pa = sag(R.angs[i] + sd * (0.84 - 0.35*t + (v-.5)*.23) + (rnd()-.5)*.31, .45);
        const blade = pl*(.46+.55*v);
        const shift=sd*(v-.72)*len*.016;
        pinna(sides[j], bx+Math.cos(R.angs[i])*shift, by+Math.sin(R.angs[i])*shift, pa, blade, blade*(.085+rnd()*.065), sd*(.38-v*.19));
        if (j === lit && t > 0.25 && t < 0.8) tips.push([bx, by, pa, blade]);
      });
    }
    c.lineWidth = Math.max(1.5, len * 0.009); c.strokeStyle = pal.base; c.stroke(polyPath(R.pts));
    c.fillStyle = pal.base; c.fill(sides[1 - lit]);
    const from=c.createLinearGradient(x,y,...R.pts[R.n]);
    from.addColorStop(0,pal.base);from.addColorStop(.58,pal.lit);from.addColorStop(1,pal.vein);
    c.fillStyle=from; c.fill(sides[lit]);
    if (!rim) return;
    c.strokeStyle = pal.rim; c.lineWidth = 1.3;
    for (const [bx, by, pa, pl] of tips) {
      if (rnd() < 0.4) continue;
      const nx = -Math.sin(pa), ny = Math.cos(pa), s = facing(nx, ny) > 0 ? 1 : -1, w = pl * 0.09;
      c.beginPath(); c.moveTo(bx + Math.cos(pa) * pl * 0.3 + nx * s * w, by + Math.sin(pa) * pl * 0.3 + ny * s * w);
      c.lineTo(bx + Math.cos(pa) * pl * 0.85 + nx * s * w * 0.4, by + Math.sin(pa) * pl * 0.85 + ny * s * w * 0.4); c.stroke();
    }
  }

  // A tapering limb with grooves and rim light. Returns samples for hanging things off it.
  function limb(c, pts, w0, w1, rnd, nz, mossy) {
    const m = measure(spline(pts, 14)), N = Math.max(8, Math.ceil(m.len / 5)), A = [], B = [], S = [];
    for (let i = 0; i <= N; i++) {
      const s = i / N * m.len, p = m.at(s), u = i / N;
      const w = (w1 + (w0 - w1) * Math.pow(1 - u, 1.5)) * (0.7 + 0.15*rnd() + 0.4 * nz.fbm(s * 0.018 + pts[0][1] * 0.03, 3.7, 3)) / 2;
      A.push([p.x + p.ty * w, p.y - p.tx * w]); B.push([p.x - p.ty * w, p.y + p.tx * w]); S.push({ ...p, w, s });
    }
    const body = polyPath([...A, ...B.slice().reverse()]);
    body.closePath();
    c.fillStyle = BARK.base; c.fill(body);
    c.save(); c.clip(body);

    for (let k = 0; k < 18 + m.len / 20; k++) {
      const f = (rnd() - 0.5) * 1.3, i0 = rnd() * N * 0.85 | 0, i1 = Math.min(N, i0 + 6 + (rnd() * N * 0.35 | 0)), g = [];
      for (let i = i0; i <= i1; i++) g.push([S[i].x + S[i].ty * S[i].w * f, S[i].y - S[i].tx * S[i].w * f]);
      c.lineWidth=.4+rnd()*2; c.strokeStyle=rnd()<.4 ? '#000000aa' : '#473b2b6b'; if (g.length > 1) c.stroke(polyPath(g));
    }
    c.restore();
    c.strokeStyle = BARK.rim; c.lineWidth = 1.6;
    for (const [E, sg] of [[A, 1], [B, -1]]) {
      let run = [];
      const flush = () => { if (run.length > 2) c.stroke(polyPath(run)); run = []; };
      for (let i = 0; i <= N; i++) {
        if (facing(S[i].ty * sg, -S[i].tx * sg) > 0.3) run.push(E[i]); else flush();
      }
      flush();
    }
    if (mossy) {
      const up = A.reduce((t, p, i) => t + p[1] - S[i].y, 0) < 0 ? A : B;
      const edge = up[0][0] < up[up.length - 1][0] ? up : up.slice().reverse();
      const lobes = [];
      for (const [f0, f1, r] of mossy) {
        const seg = edge.slice(edge.length * f0 | 0, edge.length * f1 | 0);
        if (seg.length < 3) continue;
        const l = measure(seg).len;
        lobes.push(...drift(seg, rnd, { seed: 31, knots: [[0, 2], [l * 0.3, r], [l * 0.7, r * 0.8], [l, 2]], rows: 1, lift: -0.1 }));
      }
      for(const {b} of lobes) {
        for(let k=0;k<b.rx*2;k++) {
          const dx=(rnd()-.5)*b.rx*2,dy=(rnd()-.6)*b.ry*1.8;
          c.fillStyle=dy<-b.ry*.63 ? '#65713992' : '#192714';
          c.beginPath();c.ellipse(b.x+dx,b.y+dy,1+rnd()*3,.7+rnd()*2,rnd()*2,0,TAU);c.fill();
        }
      }
    }
    return S;
  }
  const attach = (S, x) => S.find(p => p.x >= x) || S[S.length - 1];
  const attachRev = (S, x) => S.find(p => p.x <= x) || S[S.length - 1];

  // Leaves along a short twig, alternating and drooping.
  function spray(c, x, y, a, len, n, rnd, o) {
    const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len + len * 0.2;
    const cx = (x + ex) / 2 - Math.sin(a) * len * 0.15, cy = (y + ey) / 2 - len * 0.05;
    c.strokeStyle = FR[o.tone].base; c.lineWidth = 2.6;
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(cx, cy, ex, ey); c.stroke();
    let sd = rnd() < 0.5 ? -1 : 1;
    for (let k = 0; k <= n; k++) {
      const t = k === n ? 1 : 0.2 + 0.75 * k / n, u = 1 - t;
      const px = u * u * x + 2 * u * t * cx + t * t * ex, py = u * u * y + 2 * u * t * cy + t * t * ey;
      const base = Math.atan2(ey - cy, ex - cx), la = k === n ? base : sag(base + sd * (0.6 + rnd() * 0.6), o.droop ?? 0.8);
      const l = o.leaf * (0.7 + 0.4 * (1 - t)) * (0.8 + rnd() * 0.4);
      bigLeaf(c, px, py, la, l, l * (o.wide || 0.3 + rnd() * 0.14), { tone: o.tone, stem: 5, rim: o.rim && rnd() < 0.4, veins: o.tone === 2 && l > 50 }, rnd);
      sd = -sd;
    }
  }

  // A liana hanging from a limb, leaves bunched irregularly, ending in a curl.
  function hangVine(c, x, y, len, rnd, tone, o = {}) {
    const sway = (rnd() - 0.5) * 68;
    const pts = [[x, y], [x + sway * 0.35 + (rnd() - 0.5) * 16, y + len * 0.34], [x + sway * 0.75 + (rnd() - 0.5) * 16, y + len * 0.68], [x + sway, y + len]];
    const poly = spline(pts,14).map(([u,v],i)=>[u+Math.sin(i*.63)*3+(rnd()-.5)*3,v]), m = measure(poly), pal = FR[tone];
    c.strokeStyle = pal.base;
    for (let k = 0; k < 3; k++) {
      c.lineWidth = 3 - k * 0.8;
      c.stroke(polyPath(poly.slice(poly.length * k / 3 | 0, (poly.length * (k + 1) / 3 | 0) + 1)));
    }
    let sd = rnd() < 0.5 ? -1 : 1;
    for (let s = 10 + rnd() * 20; s < m.len - 4;) {
      const p = m.at(s), t = s / m.len, l = (o.leaf || 24) * (1 - t * 0.4) * (0.55 + rnd() * 0.7);
      const a = Math.PI / 2 + sd * (0.12 + rnd() * 0.55), st = 5 + rnd() * 7, pa = Math.PI / 2 + sd * (0.9 + rnd() * 0.5);
      c.lineWidth = 1.4; c.beginPath(); c.moveTo(p.x, p.y); c.quadraticCurveTo(p.x + Math.cos(pa) * st, p.y + Math.sin(pa) * st, p.x + Math.cos(pa) * st + Math.cos(a) * 2, p.y + Math.sin(pa) * st + Math.sin(a) * 2); c.stroke();
      bigLeaf(c, p.x + Math.cos(pa) * st, p.y + Math.sin(pa) * st, a, l, l * (0.29 + rnd() * 0.12),
        { tone, bend: -sd * 0.25, heart: rnd() < 0.5, p: 0.65 + rnd() * 0.3, rim: rnd() < 0.15 }, rnd);
      sd = -sd;
      s += rnd() < 0.35 ? 2 + rnd() * 5 : 8 + rnd() * 23; // bunched nodes, then bare stretches
    }
    const e = m.at(m.len);
    c.strokeStyle = pal.base; c.lineWidth = 1.1; c.beginPath(); c.moveTo(e.x, e.y);
    for (let i = 1; i <= 12; i++) { const t = i / 12, a = t * 5, r = 7 * (1 - t * 0.7); c.lineTo(e.x + Math.sin(a) * r * sd, e.y + 6 + (1 - Math.cos(a)) * r * 0.6); }
    c.stroke();
    return m;
  }

  function branches(c, bounds) {
    const { left: L, top: T, right: R, bottom: B } = bounds;
    const seed = W.S.seed | 0, rnd = W.rng(seed * 7919 + 211), nz = W.Noise(seed + 61);
    const j = (v, k) => v + (rnd() - 0.5) * 2 * k;
    c.save();
    c.lineJoin = 'round'; c.lineCap = 'round';

    // Bottom corners, far layer.
    bigFern(c, j(L + 40, 20), B + 40, j(-1.22, 0.08), j(470, 30), 0.8, 0, rnd);
    bigFern(c, L - 40, B - 150, j(-0.5, 0.08), j(380, 25), 0.9, 0, rnd);
    bigFern(c, j(R - 40, 20), B + 40, j(-1.95, 0.08), j(480, 30), -0.78, 0, rnd);
    bigFern(c, R + 40, B - 170, j(-2.62, 0.08), j(380, 25), -0.85, 0, rnd);
    bigLeaf(c, R - 170, B + 70, j(-2.0, 0.06), j(380, 20), 86, { tone: 0, stem: 50, torn: 3 }, rnd);
    bigLeaf(c, L + 170, B + 70, j(-1.02, 0.06), j(300, 20), 66, { tone: 0, stem: 50, torn: 3 }, rnd);
    bigLeaf(c, R + 20, B - 260, j(-2.75, 0.06), j(260, 20), 62, { tone: 0, stem: 30 }, rnd);

    // Top right: a lighter limb from the edge, vines hanging clear of the gorge.
    const tr = limb(c, [[R + 90, T + j(230, 20)], [R - 80, T + j(146, 12)], [R - 280, T + j(74, 10)], [R - 500, T + j(28, 8)], [R - 720, T - 46]],
      66, 7, rnd, nz, [[0.08, 0.32, 10], [0.44, 0.62, 7]]);
    for (const [x, l] of [[R - 112, 320], [R - 200, 520], [R - 292, 230], [R - 396, 380]]) {
      const p = attachRev(tr, x), y = p.y + p.w * 0.3;
      // In a narrow crop a long vine can swing across the far optic at full parallax.
      const limit = p.x < 1280 ? 455 - y : Infinity;
      hangVine(c, p.x, y, Math.min(limit, j(l, l * 0.15)), rnd, 1);
      runners(c,p.x,p.y,Math.min(limit-50,l*.69),5,24,rnd);
    }
    for (const [f, a, n, l, tone] of [[0.12, 2.3, 5, 62, 1], [0.3, 2.0, 4, 54, 2], [0.5, 2.5, 4, 46, 1], [0.68, 2.9, 3, 40, 2], [0.86, -2.6, 3, 36, 1]]) {
      const p = tr[tr.length * f | 0];
      spray(c, p.x, p.y, j(a, 0.15), j(l * 1.3, 8), n, rnd, { tone, leaf: l, rim: tone === 2 });
    }
    for (const [f, a] of [[0.05, -2.0], [0.22, -1.7], [0.4, -1.95]]) {
      const p = tr[tr.length * f | 0];
      spray(c, p.x, p.y - p.w * 0.4, j(a, 0.2), j(60, 10), 3, rnd, { tone: 2, leaf: 48, droop: 0.2, rim: true });
    }

    // Top left: the heavy limb sweeping in from the corner, a second limb above, lianas off the edge.
    const main = [[L - 90, T + j(380, 25)], [L + 60, T + j(270, 18)], [L + 240, T + j(164, 12)], [470, T + j(86, 6)], [700, T + j(46, 6)], [930, T - 30]];
    const S0 = measure(spline(main, 14));
    // Far foliage behind the limbs fills the corner.
    for (const [x, y, a, l, n] of [[L + 10, T + 30, 0.5, 74, 5], [L + 200, T + 60, 0.9, 64, 4], [L + 120, T + 6, 0.2, 84, 5], [L + 330, T + 10, 0.6, 70, 4]]) {
      spray(c, x, y, j(a, 0.15), j(l * 1.4, 10), n, rnd, { tone: 0, leaf: l, droop: 0.5 });
    }
    for (const [x, l, tone] of [[L + 36, 470, 1], [L + 112, 720, 2], [L + 186, 330, 1], [L + 262, 580, 2], [L + 338, 260, 1]]) {
      let s = 0;
      while (s < S0.len && S0.at(s).x < x) s += 4;
      const p = S0.at(s);
      hangVine(c, p.x, p.y + 10, j(l, l * 0.15), rnd, tone, { leaf: 34 });
    }
    // A loose festoon under the canopy, kept above the crown.
    {
      const x0 = 520, x1 = 880, sagY = T + 100;
      const pts = spline([[x0, T + 72], [(x0 * 2 + x1) / 3, sagY - 4], [(x0 + x1 * 2) / 3, sagY - 14], [x1, T + 16]], 12), m = measure(pts);
      c.strokeStyle = FR[1].base; c.lineWidth = 2; c.stroke(polyPath(pts));
      let sd = 1;
      for (let s = 14; s < m.len - 10; s += 18 + rnd() * 30, sd = -sd) {
        const p = m.at(s), l = 15 + rnd() * 9, a = Math.PI / 2 + sd * (0.5 + rnd() * 0.6);
        if (p.y + l > 120) continue;
        bigLeaf(c, p.x, p.y, a, l, l * 0.45, { tone: 1, stem: 3, heart: true }, rnd);
      }
    }
    const up = limb(c, [[L - 70, T + j(70, 10)], [L + 150, T + j(46, 8)], [L + 370, T + j(14, 6)], [L + 560, T - 50]], 46, 6, rnd, nz, [[0.1, 0.42, 8]]);
    const S = limb(c, main, 104, 9, rnd, nz, [[0.04, 0.26, 16], [0.3, 0.46, 12], [0.55, 0.66, 8]]);
    // A twig dropping from the main limb toward the left edge, and an epiphytic fern on its back.
    const k = attach(S, L + 150);
    limb(c, [[k.x, k.y], [k.x - 30, k.y + 70], [k.x - 40, k.y + 130]], 18, 3, rnd, nz);
    spray(c, k.x - 40, k.y + 126, 1.9, 50, 3, rnd, { tone: 2, leaf: 48, rim: true });
    const ep = attach(S, L + 230);
    bigFern(c, ep.x, ep.y - ep.w * 0.3, -0.35, 170, 1.5, 2, rnd, true);
    bigFern(c, ep.x - 6, ep.y - ep.w * 0.3, -1.2, 130, 1.9, 1, rnd);
    for(const tree of [S,tr]) {
      for(let i=0;i<tree.length*.83;i+=1+rnd()*4) {
        const p=tree[i|0], n=4+(rnd()*5|0);
        spray(c,p.x,p.y,rnd()*3,30+rnd()*62,n,rnd,{tone:rnd()*3|0,leaf:12+rnd()*42,droop:.25,rim:rnd()>.6});
        if(rnd()<.21) runners(c,p.x,p.y,65+rnd()*87,4,10,rnd);
      }
    }
    for (const [x, a, l, n, tone, droop] of [[L + 20, -0.9, 80, 5, 2, 0.3], [L + 90, -1.3, 70, 4, 2, 0.2], [L + 330, 0.5, 54, 4, 2, 0.9],
      [560, 0.25, 40, 3, 2, 0.5], [640, -0.5, 46, 3, 1, 0.3], [790, -0.3, 40, 4, 2, 0.4]]) {
      const p = attach(S, x);
      spray(c, p.x, p.y - p.w * 0.2, j(a, 0.12), j(l * 1.2, 8), n, rnd, { tone, leaf: l, droop, rim: tone === 2 && p.x < 400 });
    }
    for (const [x, a] of [[L + 60, -0.4], [L + 300, -0.2]]) {
      const p = attach(up, x);
      spray(c, p.x, p.y, j(a, 0.2), 76, 4, rnd, { tone: 2, leaf: 56, droop: 0.5 });
    }

    // Ground rosettes and arching ferns at different depths.
    for(const side of [-1,1]){
      const center=side<0?L:R;
      for(let i=0;i<7;i++){
        const d=i*47+rnd()*60, px=center-side*d, py=B+8+rnd()*58;
        const l=(1-d/650)*(320+rnd()*159);
        for(let k=0;k<3;k++) bigFern(c,px,py,-1.56-side*j(.3,.61),l*(.64+rnd()*.39),-side*j(.74,.71),i%3,rnd,rnd()<.48);
        for(let k=0;k<5;k++) bigLeaf(c,px,py,-1.5-side*j(.23,1.12),l*(.61+rnd()*.44),l*(.08+rnd()*.12),
          {tone:i<3?1:2,stem:50,torn:rnd()*3|0,bend:-side*j(.26,.24),rim:rnd()<.54},rnd);
      }
    }
    c.restore();
  }
  function frame(c,bounds) {
    // The foreground sits just outside the machine's focal plane. Blur once
    // into the parallax layer and leave the far canopy and the shell sharp.
    const layer=W.makeCanvas(c.canvas.width,c.canvas.height), x=layer.getContext('2d');
    const t=c.getTransform();
    x.setTransform(t); branches(x,bounds);
    c.save(); c.setTransform(1,0,0,1,0,0);
    c.filter='blur('+Math.max(.7,1.47*t.a)+'px)';
    c.drawImage(layer,0,0);
    c.restore();
  }

  return { reclaim, frame };
})();
