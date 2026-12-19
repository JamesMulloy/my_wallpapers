// Relief renderer for the armor. The same paths that define the survey sheet
// describe a casting in three channels: height, reflectance and part number.
// Work in a crop around the casting, just once when its resolution changes.
W.Material = (() => {
  const parts = Object.freeze({
    neck: 0, shell: 1, visor: 2, drive: 3, bridge: 4, cheek: 5, temple: 6,
    lens: 7, grille: 8, shellPaint: 10, visorPaint: 11, stencil: 12
  });
  const sat = a => Math.max(0, Math.min(1, a));
  const smooth = (a, b, v) => {
    const k = sat((v - a) / (b - a));
    return k * k * (3 - 2 * k);
  };

  // Separable running mean. A small radius rounds machined edges; larger
  // radii model the loss of skylight in recesses and under projecting plates.
  function blur(src, w, h, r, work) {
    const out = new Float32Array(src.length);
    const k = 1 / (2 * r + 1);
    for (let y = 0; y < h; y++) {
      let sum = 0, row = y * w;
      for (let x = -r; x < w; x++) {
        if (x + r < w) sum += src[row + x + r];
        if (x > r) sum -= src[row + x - r - 1];
        if (x >= 0) work[row + x] = sum * k;
      }
    }
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let y = -r; y < h; y++) {
        if (y + r < h) sum += work[(y + r) * w + x];
        if (y > r) sum -= work[(y - r - 1) * w + x];
        if (y >= 0) out[y * w + x] = sum * k;
      }
    }
    return out;
  }

  const left = 160, top = 94, width = 1040, height = 850;
  function cast(c, geometry) {
    const s = W.clamp(c.getTransform().a * 1.3, 1, 2);
    const w = Math.ceil(s * width), h = Math.ceil(s * height);
    const cv = W.makeCanvas(w, h), x = cv.getContext('2d', { willReadFrequently: true });
    x.setTransform(s, 0, 0, s, -left*s, -top*s);
    geometry(x);
    const img = x.getImageData(0, 0, w, h), data = img.data;
    const relief = new Float32Array(w*h), damage = new Float32Array(w*h);
    const seep = new Float32Array(w*h);
    const rnd = W.rng(775), n = W.Noise(261).n2;
    // Worn corners have broken profiles. Keep fasteners and engraved cuts
    // recognizable while chipping the edges of the larger plates.
    const mask = data.slice();
    for (let i = 0; i < w*h; i++) {
      const p = i*4;
      if (!mask[p+3]) continue;
      const u = left + (i%w)/s, v = top + Math.floor(i/w)/s;
      const coarse = n(u*.038,v*.037), fine = n(u*.58,v*.58), med = n(u*.16,v*.16);
      const pit = sat((coarse*.36 + med*.38 + fine*.26 - .55)*4.2);
      const shift = (pit*2.8 + .45)*s;
      const j = p + 4*(Math.round((med+fine-1)*shift) + Math.round((n(u*.25,v*.3)+rnd()-1)*shift)*w);
      data[p] = mask[j]; data[p+1] = mask[j+1]; data[p+2] = mask[j+2]; data[p+3] = mask[j+3];
      damage[i] = pit;
      relief[i] = data[p] - 7*pit*pit + (fine-.5)*1.6 + (med-.5)*1.2 + rnd()*.95;
      // Rain washes iron oxides down from exposed cuts in the casting.
      const above = i-w, depth = data[p];
      const wet = Math.max(0, (mask[4*above]-depth-27)/92);
      seep[i] = Math.max(wet, seep[above]*(1-(.009+.025*fine)/s));
    }
    const rad = k => Math.max(1, Math.round(k*s));
    const work = new Float32Array(w*h);
    const round = blur(relief,w,h,rad(1.5),work), near = blur(round,w,h,rad(4.5),work);
    const far = blur(near,w,h,rad(21),work);
    const dl = rad(3), du = w*dl, shadow = rad(9) - w*rad(14);

    for (let i = 0; i < w*h; i++) {
      const p = i*4;
      if (!data[p+3]) continue;
      const u = left + (i%w)/s, v = top + Math.floor(i/w)/s;
      const part = Math.round(data[p+2]/20), z = round[i], pit = damage[i];
      const d = n(u*.019,v*.023), f = n(u*.26,v*.29), grain = rnd()-.5;
      const fleck = (f-.5)*.45 + (n(u*.075,v*.09)-.5)*.68 + grain*.29;
      // Water runs downhill from recesses. Gravity follows the camera's
      // vertical, independent of the angles of the panels it crosses.
      const runX = u+.026*v + 3*n(u*.04,v*.018);
      const rain = n(runX*.42,v*.018)*.32 + n(runX*.114,v*.009)*.48 + n(runX*.031,v*.006)*.2;
      const runoff = sat(seep[i]*(.45+rain+fleck));
      const streak = smooth(.52,.81,rain + .11*fleck) + .8*runoff;
      const joint = sat((near[i]-z)/35), cavity = sat((far[i]-z)/63);
      const lip = sat((z-near[i])/35);
      const under = sat((near[i+shadow]-z-6)/105);
      const occlusion = (1-.58*joint)*(1-.49*cavity)*(1-.52*under);
      let nx = 0, ny = 0, nz = 1, metal = .25, sky = 1, bounce = 0;
      let base = data[p+1], oxide = 0;
      // Incident light comes through the high gap to the right. Each
      // casting has its own underlying normal beneath the fine relief.
      if (part === parts.shell || part === parts.shellPaint) {
        nx = (u-750)/366; ny = (v-468)/338;
        nz = Math.sqrt(Math.max(.028,1-nx*nx-ny*ny));
        sky = 1 - .24*smooth(250,430,v);
        if (part === parts.shellPaint) oxide = smooth(.22,.61, rain*.4+d*.6+fleck-.55*pit)*.78;
      } else if (part === parts.visor || part === parts.visorPaint) {
        const ridge = u<878 ? 464+(u-878)*.59 : u<948 ? 464-(u-878)*.286 : 444-(u-948)*.095;
        const bevel = smooth(-2,3,v-ridge);
        nx = u<880 ? -.68 : u>1077 ? .8 : .3;
        ny = -.9+.97*bevel; nz = .36+.43*bevel;
        metal = .48;
        if (part === parts.visorPaint) oxide = smooth(.22,.6, rain*.4+d*.6+fleck-.55*pit)*.78;
      } else if (part === parts.drive || part === parts.stencil) {
        const a = (u-545-.065*(v-523))/.87, b = v-523+.06*a, r = Math.hypot(a,b);
        const curve = r>155 ? .9 : r>117 ? .22 : .32;
        nx = -.35+a/164*curve; ny = -.1+b/164*curve;
        metal = .68;
        sky = .89 + .16*smooth(100,164,r);
        bounce = .07 + .057*Math.sin(r*.069) - .08*b/165;
        if (part === parts.stencil) base = 116 + 118*smooth(.21,.55,.68-d*.14+fleck*.84-.32*streak-.58*pit);
      } else if (part === parts.bridge) {
        const right = smooth(1064,1078,u-(v-600)*.16);
        nx = -.5+right*1.25; ny = -.15;
        sky = .33+.59*smooth(516,656,v);
      } else if (part === parts.cheek) {
        nx = .12+.72*smooth(862,896,u+(v-696)*.17); ny = -.19;
        sky = .57+.32*smooth(590,735,v);
        bounce = .11*smooth(656,760,v);
      } else if (part === parts.temple) {
        nx = -.52+.48*smooth(692,855,u); ny = -.14;
        sky = .82;
        bounce = .06+.065*smooth(603,765,v);
      } else if (part === parts.lens || part === parts.grille) {
        metal = .92; sky = part === parts.lens ? .43 : .59;
        nx = .16; ny = .1;
      } else {
        nx = -.2; sky = .73; metal = .76;
      }
      const edgeX = (round[i-1]-round[i+1])*.054*s + (near[i-dl]-near[i+dl])*.012;
      const edgeY = (round[i-w]-round[i+w])*.054*s + (near[i-du]-near[i+du])*.012;
      nx += edgeX + .035*s*(relief[i-1]-relief[i+1]);
      ny += edgeY + .035*s*(relief[i-w]-relief[i+w]);
      const inv = 1/Math.hypot(nx,ny,nz);
      nx *= inv; ny *= inv; nz *= inv;
      const light = sat(.64*nx - .74*ny + .13*nz);
      const half = sat(.46*nx - .52*ny + .719*nz);
      const gloss = Math.pow(half,24+metal*18);
      const patch = n(u*.005+8,v*.007)*.48 + n(u*.012,v*.014)*.3 + d*.16 + fleck*.12;
      const canopy = .16 + .84*smooth(.32,.57,patch + (u-850)*.00067 - (v-300)*.00035);
      const key = light*canopy*sky*(1-.8*under);
      const ambient = (.34-.11*ny+.035*nx+.04*nz+bounce)*sky;
      const damp = smooth(675,817,v+48*(d-.5)+fleck*22);
      const wear = .92 + (d-.5)*.16 + fleck*.34 + grain*.1 - pit*.18 - streak*.2 - damp*.31;
      const rust = smooth(.55,.85,.3*d+.47*rain+.15*pit+.13*joint+.18*cavity+.31*fleck+.31*runoff);
      const verdigris = smooth(.62,.85, .6*n(u*.018+1,v*.016)+.26*d+.27*fleck+.22*pit);
      const reflect = (.45+metal)*gloss*(.25+.75*canopy)*(1-.6*pit);
      const polish = lip*light*(20+metal*31) + reflect*93;
      const a = base*wear*occlusion;
      const direct = a*key*.88, fill = a*ambient;
      const brown = Math.min(1,oxide+.9*rust);
      const r = (direct*1.12+fill*.88)*(1-.14*brown-.33*verdigris);
      const g = (direct*1.04+fill*1.06)*(1-.55*brown-.15*verdigris);
      const b = (direct*.86+fill*1.1)*(1-.65*brown-.54*verdigris);
      // Backlighting is strongest where an exposed edge meets the clearing.
      const exposed = 1 - mask[p+4*(dl-du)+3]/255;
      const rim = smooth(732,1080,u) * (exposed * (.55+.35*f) + sat((z-far[i])/116)*.33);
      const mist = 4 + 5*damp + 7*smooth(924,1190,u);
      data[p]   = mist + r + polish + rust*21 + rim*104;
      data[p+1] = mist*1.45 + g + polish*.96 + rust*6 + rim*92;
      data[p+2] = mist*1.58 + b + polish*.85 + rim*67;
    }
    x.putImageData(img,0,0);
    c.drawImage(cv,left,top,w/s,h/s);
  }
  return { cast, parts };
})();
