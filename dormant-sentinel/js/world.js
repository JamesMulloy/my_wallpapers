// The 3D scene's layout, shared by the offline baker (bake.html) and the wallpaper. The baker raymarches it into
// the images in baked/; the wallpaper uses the same cameras to place the eye, the callouts and the cursor
// tracking on top of those images. Change anything here and the images must be baked again.
W.World3D = (() => {
  const BAKE_SEED = 42;
  const TAN_BASE = Math.tan(0.36), REF_ASPECT = 16 / 9;
  // Two baked framings. "wide" covers screens from about 1.4:1 to 2.39:1 by cropping its sides; "narrow" covers
  // portrait-ish screens (a split on one monitor) by cropping its top and bottom.
  const VARIANTS = { wide: { w: 3440, h: 1440 }, narrow: { w: 1080, h: 1440 } };

  const v3 = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  };
  // Row-major 3x3 helpers.
  const mmul = (A, B) => A.map(r => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
  const mvec = (A, v) => A.map(r => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
  const Ry = a => [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]];
  const Rz = a => [[Math.cos(a), -Math.sin(a), 0], [Math.sin(a), Math.cos(a), 0], [0, 0, 1]];
  const Rx = a => [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]];

  let cached = null;
  function build() {
    if (cached) return cached;
    const rnd = W.rng(BAKE_SEED * 7 + 3);
    const headP = [0, 1.12, 0];
    // Facing +x, nodding forward, leaning a little toward the camera side.
    const headM = mmul(mmul(Ry(0.08), Rz(-0.2)), Rx(0.1));
    const toWorld = q => v3.add(headP, mvec(headM, q));
    // Camera on the +z side, swung toward the face so both the ear disc and the face show.
    const az = 0.72, el = 0.03, D = 4.6, target = [0.3, 1.02, 0];
    const pos = v3.add(target, [Math.sin(az) * Math.cos(el) * D, Math.sin(el) * D, Math.cos(az) * Math.cos(el) * D]);
    const f = v3.norm(v3.sub(target, pos)), r = v3.norm(v3.cross(f, [0, 1, 0])), u = v3.cross(r, f);
    // The head sits left of center by a fixed amount in screen heights, so cropping either variant around its
    // center gives the same composition as rendering that screen shape directly.
    const wideA = VARIANTS.wide.w / VARIANTS.wide.h, narrowA = VARIANTS.narrow.w / VARIANTS.narrow.h;
    const cams = {
      wide: { pos, f, r, u, tanY: TAN_BASE, aspect: wideA, shift: [-0.12 * REF_ASPECT / wideA, 0.02] },
      // Narrow screens keep the horizontal view of a 1.45:1 screen and see more above and below.
      narrow: { pos, f, r, u, tanY: TAN_BASE * 1.45 / narrowA, aspect: narrowA, shift: [-0.12, 0.02] }
    };
    // Sun from high up behind and to the right: rim light on the dome, the face half lit.
    const sunDir = v3.norm(v3.add(v3.add(v3.mul(r, 0.55), [0, 1.0, 0]), v3.mul(f, 0.5)));
    const eyeW = toWorld([0.92, -0.07, 0.29]), eyeW2 = toWorld([0.92, -0.07, -0.29]);

    // Far scenery placed relative to the camera: karst pillars fading into the mist, big trunks on the left.
    const at = (side, depth) => v3.add(v3.add(pos, v3.mul(f, depth)), v3.mul(r, side));
    const spread = TAN_BASE * REF_ASPECT;
    const pillars = [];
    const PL = [[0.28, 34, 3.2, 30], [0.42, 48, 4.5, 44], [0.16, 60, 5.0, 52], [0.58, 70, 6.5, 62], [0.75, 42, 3.0, 24],
      [0.05, 80, 7.0, 60], [0.9, 95, 9.0, 70], [-0.3, 70, 6, 46], [0.33, 120, 10, 90], [-0.55, 100, 9, 64]];
    for (const [s, dpt, rad, hgt] of PL) {
      const j = (rnd() - 0.5) * 0.08, p = at((s + j) * dpt * spread, dpt * (0.9 + rnd() * 0.2));
      pillars.push([p[0], p[2], rad * (0.85 + rnd() * 0.3), hgt * (0.85 + rnd() * 0.3)]);
    }
    const trees = [];
    const TR = [[-0.98, 13, 0.9, 0.02], [-0.7, 19, 0.6, -0.03], [-0.42, 28, 0.55, 0.01], [1.05, 16, 0.7, -0.02], [0.82, 26, 0.5, 0.0]];
    for (const [s, dpt, rad, lean] of TR) { const p = at(s * dpt * spread, dpt); trees.push([p[0], p[2], rad * (0.8 + rnd() * 0.4), lean]); }
    // Stream: from the misty distance behind on the right, past the chin, toward the bottom of the screen.
    const stream = [at(5.5, 26), at(3.4, 16), at(2.5, 10.5), at(1.2, 7.2), at(-0.3, 4.6), at(-1.8, 1.5)].map(p => [p[0], p[2]]);
    // Boulders around the base and along the stream.
    const rocks = [];
    const RK = [[1.9, 8.2, 0.42], [2.9, 9.4, 0.35], [-2.6, 6.0, 0.55], [-3.6, 7.4, 0.7], [1.6, 5.4, 0.3], [0.4, 5.0, 0.22],
      [3.2, 6.4, 0.5], [-1.4, 4.4, 0.35], [2.2, 12, 0.6], [-4.4, 5.0, 0.9], [3.9, 4.0, 0.75], [0.0, 9.8, 0.4]];
    for (const [s, dpt, rad] of RK) { const p = at(s + (rnd() - 0.5) * 0.4, dpt + (rnd() - 0.5) * 0.6); rocks.push([p[0], 0.12 + rad * 0.1, p[2], rad * (0.8 + rnd() * 0.4)]); }
    const vineChunks = buildVines(rnd, toWorld);

    // Head-only orthographic views for the blueprint's side panels.
    const viewCam = kind => {
      const c = toWorld([0.1, -0.25, 0]);
      let vf, up = [0, 1, 0];
      if (kind === 'front') vf = v3.mul(mvec(headM, [1, 0, 0]), -1);
      else if (kind === 'side') vf = v3.mul(mvec(headM, [0, 0, 1]), -1);
      else { vf = [0, -1, 0]; up = mvec(headM, [1, 0, 0]); }
      vf = v3.norm(vf);
      const vr = v3.norm(v3.cross(vf, up)), vu = v3.cross(vr, vf);
      return { pos: v3.sub(c, v3.mul(vf, 6)), f: vf, r: vr, u: vu, tanY: 0.5, aspect: 1, ortho: 1.55, shift: [0, 0] };
    };

    cached = { headP, headM, toWorld, cams, sunDir, eyeW, eyeW2, pillars, trees, stream, rocks, vineChunks, viewCam,
      seedOff: (BAKE_SEED % 97) * 1.37, v3 };
    return cached;
  }

  // Vines draped over the cranium (on an ellipsoid just above it), then hanging straight down to the ground;
  // roots crawling out from the base along the ground. Returned as chunks of up to 4 segments, each with a
  // tight bounding sphere, so the shader can skip almost all of them for any given point.
  function buildVines(rnd, toWorld) {
    const groups = [];
    const C = [-0.12, 0.14, 0], R = [1.08, 1.0, 0.92];
    const onDome = (th, ph, lift) => {
      const dir = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)];
      return toWorld([C[0] + dir[0] * R[0] * lift, C[1] + dir[1] * R[1] * lift, C[2] + dir[2] * R[2] * lift]);
    };
    for (let v = 0; v < 10; v++) {
      // Azimuths: mostly the back and the camera side; keep clear of the face.
      const ph = Math.PI * (0.55 + rnd() * 1.25) + (v % 2 ? 0 : Math.PI * 0.25);
      if (Math.cos(ph) > 0.45) continue;
      const pts = [], rad = 0.022 + rnd() * 0.035;
      let th = 0.08 + rnd() * 0.3, phi = ph;
      for (let i = 0; i < 9; i++) { pts.push([...onDome(th, phi, 1.02 + rad), rad]); th += 0.2 + rnd() * 0.05; phi += (rnd() - 0.5) * 0.18; }
      // Hang down from the last point with a little sway.
      const p = pts[pts.length - 1], drop = p[1] - 0.05;
      for (let i = 1; i <= 4 && drop > 0.1; i++) {
        const k = i / 4;
        pts.push([p[0] + Math.sin(k * 3 + v) * 0.08 + k * 0.1, p[1] - drop * k, p[2] + Math.cos(k * 2 + v) * 0.08, rad * (1 + k * 0.4)]);
      }
      groups.push(pts);
    }
    // Roots: from the base of the neck out across the ground, half buried.
    const base = toWorld([-0.35, -1.25, 0]);
    for (let k = 0; k < 9; k++) {
      let ang = (k / 9) * Math.PI * 2 + rnd() * 0.5, rad = 0.07 + rnd() * 0.08;
      let p = [base[0] + Math.cos(ang) * 0.5, 0.1, base[2] + Math.sin(ang) * 0.5];
      const pts = [];
      for (let i = 0; i < 10; i++) {
        pts.push([p[0], p[1], p[2], rad]);
        ang += (rnd() - 0.5) * 0.6; rad *= 0.87;
        const step = 0.35 + rnd() * 0.25;
        p = [p[0] + Math.cos(ang) * step, 0.05 + Math.sin(i * 1.7 + k) * 0.06 - i * 0.012, p[2] + Math.sin(ang) * step];
      }
      groups.push(pts);
    }
    // A few thick roots climbing up the side of the jaw and the neck.
    for (let k = 0; k < 4; k++) {
      const ph = Math.PI * (0.35 + k * 0.22), pts = [], rad = 0.06 + rnd() * 0.05;
      for (let i = 0; i < 7; i++) {
        const q = [-0.3 + Math.cos(ph) * 0.62 + i * 0.03, -1.6 + i * 0.22, Math.sin(ph) * 0.7 * (1 + i * 0.03)];
        const w = toWorld(q); pts.push([w[0], w[1], w[2], rad * (1 - i * 0.09)]);
      }
      groups.push(pts);
    }
    const chunks = [];
    for (const g of groups) for (let s0 = 0; s0 < g.length - 1; s0 += 4) {
      const pts = g.slice(s0, Math.min(g.length, s0 + 5));
      const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
      for (const p of pts) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i] - p[3]); hi[i] = Math.max(hi[i], p[i] + p[3]); }
      const c = v3.mul(v3.add(lo, hi), 0.5), rr = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2 + 0.05;
      chunks.push({ bound: [c[0], c[1], c[2], rr], pts, off: s0 });
    }
    return chunks.slice(0, 96);
  }

  // World point -> pixel in a w x h image taken with camera `cam`.
  function project(cam, p, w, h) {
    const d = v3.sub(p, cam.pos), z = v3.dot(d, cam.f);
    const x = v3.dot(d, cam.r) / z / (cam.tanY * cam.aspect) + cam.shift[0];
    const y = v3.dot(d, cam.u) / z / cam.tanY + cam.shift[1];
    return [(x + 1) / 2 * w, (1 - (y + 1) / 2) * h, z];
  }

  // Which baked variant serves a screen of aspect a, and which part of it (image pixels) fills the screen.
  function pick(a) {
    const kind = a < 1.4 ? 'narrow' : 'wide', V = VARIANTS[kind], va = V.w / V.h;
    const crop = a <= va ? { w: V.h * a, h: V.h } : { w: V.w, h: V.w / a };
    crop.x = (V.w - crop.w) / 2; crop.y = (V.h - crop.h) / 2;
    return { kind, V, crop };
  }

  return { build, project, pick, VARIANTS, VIEWS: ['side', 'front', 'top'] };
})();
