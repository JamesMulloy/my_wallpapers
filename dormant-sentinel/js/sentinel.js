// The stone head: where it sits on each screen, the shapes it is made of, and the shaders that paint it. The
// shapes live in the head's own units (1 = screen height on a 16:9 screen, y up, origin at the dome's center).
//
// Rendering is two passes so the shaders stay small and compile quickly: SHAPE evaluates the head's smooth
// height field once per pixel into two textures (height, coverage, part; seams, worn edges, metal, cheek side),
// then PAINT (stone and moss), WIRE (blueprint lines) and GLOW (the eye's light) read those textures for normals,
// shadows and occlusion instead of re-evaluating the shapes.
W.Sentinel = (() => {
  // Key points in head units, shared with the shaders below.
  const P = {
    eye: [0.287, -0.047], eyeR: 0.034, eye2: [0.405, -0.058],
    ear: [-0.17, -0.045], crown: [-0.04, 0.33], jaw: [0.31, -0.4], neck: [-0.2, -0.38], brow: [0.25, 0.06]
  };

  // Placement on a screen of w x h pixels: head center and pixels per head unit. Narrow screens shrink the head
  // so it still fits between x = -0.40 and 0.45.
  function place(w, h) {
    let S = h * 1.0;
    S = Math.min(S, w * 0.9 / 0.85);
    const cx = Math.max(w * 0.5, Math.min(w * 0.51, w - 0.47 * S)) + (w / h > 1.5 ? 0 : -0.03 * S);
    return { cx, cy: h * 0.47, S };
  }
  const toPx = (pl, q) => [pl.cx + q[0] * pl.S, pl.cy - q[1] * pl.S];
  // The screen rectangle the head's textures cover.
  const rect = (pl, W_, H_) => {
    const x = Math.max(0, Math.floor(pl.cx - 0.5 * pl.S)), y = Math.max(0, Math.floor(pl.cy - 0.45 * pl.S));
    return { x, y, w: Math.min(W_, Math.ceil(pl.cx + 0.52 * pl.S)) - x, h: Math.min(H_, Math.ceil(pl.cy + 0.55 * pl.S)) - y };
  };

  const COMMON = `
uniform vec3 uHead;     // head center (screen px) and screen px per head unit
uniform vec4 uRect;     // screen rectangle covered by the shape textures
vec2 rot2(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
vec2 headQ(vec2 sp) { return (sp - uHead.xy) / uHead.z * vec2(1.0, -1.0); }
vec2 texUV(vec2 q) { vec2 sp = uHead.xy + q * uHead.z * vec2(1.0, -1.0); return vec2((sp.x - uRect.x) / uRect.z, 1.0 - (sp.y - uRect.y) / uRect.w); }
const vec2 DR = vec2(0.37, 0.35);  const float DA = -0.1;
const vec2 EC = vec2(${P.ear[0]}, ${P.ear[1]}); const vec2 ER = vec2(0.135, 0.16);
const vec2 EYE = vec2(${P.eye[0]}, ${P.eye[1]});
`;
  // Reading the shape textures.
  const READ = `
uniform sampler2D uA, uB;
float decH(vec4 a) { return (a.r * 255.0 * 256.0 + a.g * 255.0) / 65535.0 * 0.5; }
float H(vec2 q) { vec2 uv = texUV(q); if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return 0.0; return decH(texture2D(uA, uv)); }
vec3 normalAt(vec2 q, float px) {
  float e = px * 1.5;
  float hl = H(q - vec2(e, 0.0)), hr = H(q + vec2(e, 0.0)), hd = H(q - vec2(0.0, e)), hu = H(q + vec2(0.0, e));
  return normalize(vec3(-(hr - hl) / (2.0 * e), -(hu - hd) / (2.0 * e), 1.0));
}
`;

  const SHAPE = COMMON + `
uniform float uOut;     // 0: height, coverage, part   1: seam, worn edge, metal, cheek side
float edgeD(vec2 q, vec2 a, vec2 b) { vec2 d = normalize(b - a); return dot(q - a, vec2(-d.y, d.x)); }
float smax(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(a, b, h) + k * h * (1.0 - h); }
// Rounded bevel: how far a surface drops within r of its outline (sd < 0 inside).
float bevel(float sd, float r) { float t = clamp(r + sd, 0.0, r); return r - sqrt(max(r * r - t * t, 0.0)); }
const vec2 FA = vec2(0.09, 0.08), FB = vec2(0.37, 0.04), FC = vec2(0.43, -0.11), FD = vec2(0.395, -0.33),
           FE = vec2(0.315, -0.46), FF = vec2(0.13, -0.475), FG = vec2(-0.01, -0.25);
void main() {
  float px = uView.z / uHead.z;
  vec2 q = headQ(screenPx());
  // Cranium: an ellipsoid dome tipped forward, fuller at the back, its outline worn.
  vec2 dq = rot2(q, DA) / DR;
  dq.x *= 1.0 + 0.08 * sstep(0.0, -0.8, dq.x) * sstep(-0.2, 0.6, dq.y);
  float de = length(dq);
  float sdD = (de - 1.0) * 0.35 + (fbm3(q * 9.0) - 0.5) * 0.012;
  float hD = 0.36 * sqrt(max(1.0 - de * de, 0.0));
  float lon = dq.x / sqrt(max(1.0 - dq.y * dq.y, 0.04));
  // Face block. The cheek faces us; right of the cheek ridge the front plate turns toward the light.
  float sF = max(max(max(edgeD(q, FA, FB), edgeD(q, FB, FC)), max(edgeD(q, FC, FD), edgeD(q, FD, FE))),
                 max(max(edgeD(q, FE, FF), edgeD(q, FF, FG)), edgeD(q, FG, FA)));
  sF = smax(sF, length(q - vec2(0.24, -0.2)) - 0.31, 0.06);
  sF += (fbm3(q * 11.0 + 4.0) - 0.5) * 0.01;
  float cheekX = 0.17 + 0.06 * (-q.y) + 0.01 * sin(q.y * 9.0);
  float hF = 0.33 + 0.09 * sqrt(max(1.0 - pow((q.y + 0.17) / 0.34, 2.0), 0.0)) - 0.75 * max(q.x - cheekX, 0.0) - 0.1 * max(cheekX - q.x, 0.0);
  float ridge = 0.012 * exp(-pow((q.x - cheekX) / 0.012, 2.0));
  hF += ridge;
  // Brow: a heavy ledge along the top of the face, rounded underneath, shading the eyes.
  float below = -edgeD(q, FA, FB);
  hF += 0.05 * sqrt(max(1.0 - pow(max(below - 0.035, 0.0) / 0.035, 2.0), 0.0)) * step(below, 0.07);
  hF -= bevel(sF, 0.03);
  // Neck and the back of the jaw: a rounded mass, half buried.
  vec2 nq = (q - vec2(-0.13, -0.36)) / vec2(0.26, 0.14); float ne = length(nq);
  float sN = (ne - 1.0) * 0.14 + (fbm3(q * 10.0 + 8.0) - 0.5) * 0.02;
  float hN = 0.06 + 0.2 * sqrt(max(1.0 - ne * ne, 0.0));
  // Ear disc on the side of the cranium, its face turned a little toward the back.
  vec2 eq = (q - EC) / ER; float ee = length(eq);
  float sE = (ee - 1.0) * 0.135;
  float hE = 0.4 - 0.12 * (q.x - EC.x);
  hE += 0.018 * sin(3.14159 * clamp((ee - 0.84) / 0.16, 0.0, 1.0));
  hE -= 0.012 * sstep(0.8, 0.84, ee) * sstep(0.84, 0.82, ee);
  hE += 0.0028 * sin(ee * 75.0) * sstep(0.32, 0.36, ee) * sstep(0.78, 0.74, ee);
  hE += 0.032 * sqrt(max(1.0 - pow(ee / 0.28, 2.0), 0.0));
  hE -= bevel(sE, 0.02);

  float h = -1.0, id = 0.0;
  if (sdD < 0.0) { h = hD; id = 1.0; }
  if (sN < 0.0 && hN > h) { h = hN; id = 5.0; }
  if (sF < 0.0 && hF > h) { h = hF; id = 2.0; }
  if (sE < 0.0 && hE > h) { h = hE; id = 4.0; }
  float sd = min(min(sdD, sF), min(sN, sE));
  float cov = sstep(px, -px, sd);
  h = max(h, 0.0);
  // Eye sockets: bowls under the brow with a dark metal rim.
  float eyeD = length((q - EYE) / vec2(0.046, 0.052));
  h -= 0.055 * max(1.0 - eyeD * eyeD, 0.0);
  float metal = sstep(1.2, 0.95, eyeD);
  vec2 e2 = (q - vec2(${P.eye2[0]}, ${P.eye2[1]})) / vec2(0.02, 0.046);
  h -= 0.03 * max(1.0 - dot(e2, e2), 0.0);
  // Panel seams: a few on the dome, the face plate split below the eye, the mouth grille.
  float seam = 0.0, sw = sqrt(max(1.0 - dq.y * dq.y, 0.0)) * DR.x;
  if (id < 1.5) {
    seam = max(seam, sstep(0.007, 0.0, abs(dq.y - 0.45) * DR.y));
    seam = max(seam, sstep(0.007, 0.0, abs(lon - 0.22) * sw) * step(dq.y, 0.45));
    seam = max(seam, sstep(0.007, 0.0, abs(lon + 0.5) * sw) * step(-0.2, dq.y));
  }
  if (id > 1.5 && id < 2.5) {
    seam = max(seam, sstep(0.005, 0.0, abs(q.y + 0.2 - 0.3 * (q.x - 0.2))) * step(cheekX, q.x));
    seam = max(seam, sstep(0.005, 0.0, abs(q.x - 0.06 - 0.12 * (q.y + 0.25))) * step(q.y, -0.05));
    float gx = abs(fract((q.x - 0.215) / 0.026) - 0.5) * 0.026;
    float inG = sstep(0.004, 0.0, max(abs(q.y + 0.35) - 0.055, max(0.215 - q.x, q.x - 0.38)));
    seam = max(seam, inG * sstep(0.0075, 0.003, gx));
  }
  h -= seam * 0.014;
  float edge = id > 1.5 && id < 2.5 ? sstep(-0.04, 0.0, sF) + ridge * 40.0 : (id > 3.5 ? sstep(0.8, 0.95, ee) : 0.0);
  float side = sstep(0.006, -0.006, q.x - cheekX);
  if (uOut < 0.5) {
    float v = clamp(h * 2.0, 0.0, 1.0) * 65535.0, hi = floor(v / 256.0);
    gl_FragColor = vec4(hi / 255.0, (v - hi * 256.0) / 255.0, cov, id / 8.0);
  } else gl_FragColor = vec4(seam, clamp(edge, 0.0, 1.0), metal, side);
}`;

  const PAINT = COMMON + READ + `
// Fine surface detail, evaluated once per pixel and bump-mapped.
float detailH(vec2 q, out float crack) {
  float d = (fbm(q * 26.0) - 0.5) * 0.007 + (noise(q * 140.0) - 0.5) * 0.0012;
  d -= sstep(0.7, 0.82, noise(q * 48.0 + 7.0)) * 0.003;
  float r = 1.0 - abs(fbm(q * 6.5 + 3.0) * 2.0 - 1.0);
  crack = sstep(0.975, 0.995, r) * sstep(0.45, 0.6, noise(q * 3.0 + 11.0));
  return d - crack * 0.006;
}
void main() {
  vec2 q = headQ(screenPx());
  float px = uView.z / uHead.z;
  vec2 uv = texUV(q);
  vec4 A = texture2D(uA, uv), B = texture2D(uB, uv);
  float cov = A.b;
  if (cov <= 0.0) { gl_FragColor = vec4(0.0); return; }
  float h = decH(A), id = A.a * 8.0, seam = B.r, edge = B.g, metal = B.b;
  vec3 nb = normalAt(q, px);
  float crack; float det = detailH(q, crack);
  vec3 n = normalize(nb + vec3(-dFdx(det), -dFdy(det), 0.0) / px * 0.9);
  // Shadows: walk toward the light over the height field.
  vec3 L = normalize(LDIR);
  vec2 ld = normalize(L.xy); float rise = L.z / length(L.xy);
  float sh = 1.0;
  for (int i = 1; i <= 14; i++) {
    float t = float(i * i) * 0.0011 + 0.003;
    sh = min(sh, sstep(-0.006, 0.01, h + t * rise - H(q + ld * t)));
  }
  float ao = 0.0;
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.785 + 0.2, r = i < 4 ? 0.022 : 0.055;
    ao += max(H(q + vec2(cos(a), sin(a)) * r) - h, 0.0) * (i < 4 ? 1.6 : 0.6);
  }
  ao = clamp(1.0 - ao * 4.0, 0.2, 1.0) * (1.0 - seam * 0.6) * (1.0 - crack * 0.5);

  // Stone: grey-beige, mottled, streaked below ledges, pale lichen, worn bright edges, grime in joints.
  float big = fbm(q * 3.5 + 1.3), mid = fbm(q * 12.0), fine = noise(q * 110.0);
  vec3 stone = mix(lin(vec3(0.42, 0.4, 0.36)), lin(vec3(0.63, 0.6, 0.54)), sstep(0.3, 0.72, big));
  stone *= 0.82 + 0.3 * mid + 0.1 * (fine - 0.5);
  float streak = noise(vec2(q.x * 80.0, q.y * 3.0));
  stone *= 1.0 - 0.3 * sstep(0.6, 0.9, streak) * sstep(0.35, -0.1, q.y);
  stone = mix(stone, lin(vec3(0.6, 0.62, 0.5)), sstep(0.68, 0.76, fbm(q * 16.0 + 9.0)) * 0.45);
  stone = mix(stone, lin(vec3(0.74, 0.71, 0.64)), edge * 0.4 * sstep(0.35, 0.7, mid));
  stone = mix(stone, lin(vec3(0.16, 0.14, 0.11)), max(seam, crack) * 0.7);
  if (id > 3.5 && id < 4.5) stone *= lin(vec3(0.9, 0.87, 0.8));
  stone = mix(stone, lin(vec3(0.18, 0.15, 0.12)), metal * 0.85);
  // Moss: clumps on the upper surfaces and in joints, olive in shade, yellow-green where the light hits.
  float clump = fbm(q * 6.0 + 2.0);
  float m = sstep(0.05, 0.45, nb.y * 0.8 + (clump - 0.5) * 1.1 + 0.4 * sstep(0.08, 0.3, q.y) - 0.1);
  m *= sstep(0.46, 0.22, q.x + (fbm(q * 4.0) - 0.5) * 0.25);
  m = max(m, seam * sstep(0.5, 0.65, fbm(q * 18.0)) * 0.8);
  m = max(m, sstep(-0.24, -0.34, q.y) * sstep(0.4, 0.6, clump));
  m = max(m, (1.0 - ao) * sstep(0.45, 0.6, clump) * 0.8);
  float fur = noise(q * 240.0) * 0.55 + noise(q * 80.0) * 0.45;
  m = sstep(0.4, 0.6, m + (fur - 0.5) * 0.45);
  vec3 moss = mix(lin(vec3(0.13, 0.17, 0.05)), lin(vec3(0.36, 0.42, 0.12)), sstep(0.3, 0.85, fbm(q * 20.0)));
  moss *= 0.65 + 0.7 * fur;
  vec3 mn = normalize(nb + vec3(noise(q * 260.0) - 0.5, noise(q * 260.0 + 5.0) - 0.5, 0.0) * 0.9);
  vec3 c = mix(light(stone, n, ao, sh, 0.0), light(moss, mn, ao, mix(sh, 1.0, 0.25), 0.6), m);
  c *= mix(0.55, 1.0, sstep(-0.45, 0.25, q.x * 0.6 + q.y));
  float spec = pow(max(dot(reflect(vec3(0.0, 0.0, -1.0), n), L), 0.0), 16.0) * (0.05 + 0.3 * uWet) * (1.0 - m) * sh;
  c += uKey * spec;
  // Rim light from the bright mist behind, on edges turned away from us.
  float rim = pow(1.0 - nb.z, 2.5) * sstep(-0.2, 0.5, nb.x + nb.y);
  c += uGlow * rim * 0.3 * mix(vec3(1.0), vec3(0.7, 0.85, 0.35), m) * ao;
  c = mix(c, uFog, 0.05 + 0.08 * uMist);
  gl_FragColor = vec4(srgb(c) * cov, cov);
}`;

  const WIRE = COMMON + READ + `
void main() {
  vec2 q = headQ(screenPx());
  float px = uView.z / uHead.z;
  vec2 uv = texUV(q);
  vec4 A = texture2D(uA, uv), B = texture2D(uB, uv);
  float cov = A.b;
  if (cov <= 0.0) { gl_FragColor = vec4(0.0); return; }
  float h = decH(A), id = A.a * 8.0, seam = B.r, edge = B.g;
  vec3 nb = normalAt(q, px);
  // Silhouette and creases: where coverage or height changes sharply between neighbors.
  vec2 o = vec2(1.0 / uRect.z, 0.0), o2 = vec2(0.0, 1.0 / uRect.w);
  float cv = abs(texture2D(uA, uv + o).b - texture2D(uA, uv - o).b) + abs(texture2D(uA, uv + o2).b - texture2D(uA, uv - o2).b);
  float jump = (abs(H(q + vec2(px, 0.0)) - H(q - vec2(px, 0.0))) + abs(H(q + vec2(0.0, px)) - H(q - vec2(0.0, px)))) / px;
  float line = max(sstep(0.2, 0.8, cv), sstep(2.5, 5.0, jump) * 0.9);
  line = max(line, seam * 0.8);
  line = max(line, sstep(0.5, 1.0, edge) * 0.35);
  // A mesh of surface lines: latitude / longitude on the dome, rings and spokes on the ear, a grid on the face.
  float grid = 0.0;
  if (id < 1.5) {
    vec2 dq = rot2(q, DA) / DR; float lon = dq.x / sqrt(max(1.0 - dq.y * dq.y, 0.04));
    float wu = px * 9.0 / (DR.x * max(sqrt(max(1.0 - dq.y * dq.y, 0.0)), 0.15)), wv = px * 8.0 / DR.y;
    grid = max(sstep(0.5 - wu * 1.2, 0.5, abs(fract(lon * 9.0) - 0.5)), sstep(0.5 - wv * 1.2, 0.5, abs(fract(dq.y * 8.0) - 0.5)));
  } else if (id > 3.5 && id < 4.5) {
    vec2 eq = (q - EC) / ER; float ee = length(eq), ang = atan(eq.y, eq.x);
    grid = max(sstep(0.5 - px * 14.0 / ER.x, 0.5, abs(fract(ee * 14.0) - 0.5)), sstep(0.5 - px * 4.0 / max(ee, 0.2), 0.5, abs(fract(ang * 3.8197) - 0.5)) * sstep(0.28, 0.33, ee));
  } else {
    vec2 fq = vec2(q.x - 0.1, q.y + 0.35 * (q.x - 0.1));
    grid = max(sstep(0.5 - px * 30.0, 0.5, abs(fract(fq.x * 30.0) - 0.5)), sstep(0.5 - px * 24.0, 0.5, abs(fract(fq.y * 24.0) - 0.5)));
  }
  line = max(line, grid * 0.55);
  line = max(line, sstep(px * 2.0, 0.0, abs(length((q - EYE) / vec2(0.046, 0.052)) - 1.0) * 0.046));
  float fill = 0.04 + 0.08 * nb.z;
  gl_FragColor = vec4(vec3(min(line + fill, 1.0)) * cov, max(line, 0.88) * cov);
}`;

  const GLOW = COMMON + READ + `
void main() {
  vec2 q = headQ(screenPx());
  float px = uView.z / uHead.z;
  vec4 A = texture2D(uA, texUV(q));
  if (A.b <= 0.0) { gl_FragColor = vec4(0.0); return; }
  vec3 nb = normalAt(q, px);
  vec2 to = EYE - q; float d = length(to);
  float lit = max(dot(nb, normalize(vec3(to, 0.025))), 0.0) / (1.0 + d * d * 700.0) * sstep(0.28, 0.0, d);
  gl_FragColor = vec4(vec3(lit), lit) * A.b;
}`;

  // Render the shape textures for a placement. Returns { rect, a, b } (GPU targets) for paint/wire/glow.
  let shape = null;
  function bakeShape(pl, sw, sh) {
    const r = rect(pl, sw, sh);
    if (shape) { W.GL.freeTarget(shape.a); W.GL.freeTarget(shape.b); }
    shape = { rect: r, a: W.GL.makeTarget(r.w, r.h), b: W.GL.makeTarget(r.w, r.h), pl };
    const u = { uHead: [pl.cx, pl.cy, pl.S], uRect: [r.x, r.y, r.w, r.h] };
    W.GL.render('head-shape', W.GLSL_LIB + SHAPE, shape.a, r, Object.assign({ uOut: 0 }, u));
    W.GL.render('head-shape', W.GLSL_LIB + SHAPE, shape.b, r, Object.assign({ uOut: 1 }, u));
    return shape;
  }
  // Paint one of the head's looks into a 2D canvas the size of the shape rectangle.
  function draw(kind, target, light, y0, y1) {
    const r = shape.rect, src = { paint: PAINT, wire: WIRE, glow: GLOW }[kind];
    W.GL.render('head-' + kind, W.GLSL_LIB + src, target, r,
      Object.assign({ uHead: [shape.pl.cx, shape.pl.cy, shape.pl.S], uRect: [r.x, r.y, r.w, r.h], uA: shape.a, uB: shape.b }, light || {}), y0, y1);
  }

  return { P, place, toPx, rect, bakeShape, draw, get shape() { return shape; } };
})();
