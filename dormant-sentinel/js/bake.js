// Offline baker for Dormant Sentinel (open bake.html; not part of the wallpaper). Raymarches the scene from
// js/world.js once, at high quality, and saves what the wallpaper needs as images in baked/:
//   {variant}-near-sun.webp / -near-sky.webp   albedo x sun light, albedo x sky light (gamma encoded, x1/1.5)
//   {variant}-near-mask.png                     R coverage, G fog, B eye-glow light (sqrt encoded)
//   {variant}-near-line.png                     R water mask, G wireframe (white, premultiplied), B wireframe alpha
//   {variant}-far-sun.webp / -far-sky.webp / -far-mask.png   the same for the pillars and trunks, half size
//   view-{side,front,top}.png                   blueprint panel views, packed like -line.png
// The wallpaper relights these with a tiny shader, so it never raymarches or compiles the big shader itself.
(() => {
  const VS = `#version 300 es
in vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }`;

  const COMMON = `#version 300 es
precision highp float;
precision highp sampler3D;
uniform sampler3D uN;
uniform sampler2D uVine;  // per chunk: segment endpoints (xyz, radius), row = chunk
uniform vec4 uVB[96];     // per chunk: bounding sphere
uniform int uVineN;
uniform vec3 uHeadP;
uniform mat3 uHeadR;      // world -> head-local
uniform vec4 uPil[12];    // far pillars: x, z, radius, height
uniform int uPilN;
uniform vec4 uTree[6];    // trunks: x, z, radius, lean
uniform int uTreeN;
uniform vec4 uRock[16];   // x, y, z, radius
uniform int uRockN;
uniform vec2 uStream[6];  // stream centerline (xz)
uniform int uLayer;       // 0 far, 1 near, 2 head only (blueprint views)
uniform float uSeed;
uniform int uSkip;        // testing only: 1 vines, 2 rocks, 4 shadows, 8 AO, 16 water reflection
const float WL = -0.12;   // water level

float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return texture(uN, (i + f + 0.5) / 32.0).r; }
float fbm3(vec3 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * n3(p); p = p * 2.03 + 7.1; a *= 0.5; } return s / 0.9375; }
float fbm2(vec3 p) { return (n3(p) * 0.66 + n3(p * 2.03 + 5.3) * 0.34); }
float smin(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
float smax(float a, float b, float k) { return -smin(-a, -b, k); }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
float sdEll(vec3 p, vec3 r) { float k0 = length(p / r), k1 = length(p / (r * r)); return k0 * (k0 - 1.0) / k1; }
float sdRBox(vec3 p, vec3 b, float r) { vec3 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r; }
float sdCap(vec3 p, vec3 a, vec3 b, float ra, float rb, out float h) {
  vec3 pa = p - a, ba = b - a; h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
// Cut a shallow groove where |pl| < w, only in a skin of the given depth.
float groove(float d, float pl, float w, float depth) { return max(d, -max(abs(pl) - w, -d - depth)); }

// ---- the head, in its own frame: +x forward (the face), +y up, z sideways -------------------------------
float gMat; vec3 gLocal;
float head(vec3 q) {
  vec3 s = vec3(q.x, q.y, abs(q.z));
  // Cranium: a slightly flattened dome.
  float d = sdEll(q - vec3(-0.12, 0.14, 0.0), vec3(1.06, 0.98, 0.9));
  // Face block from the brow down to the chin, tipped so the chin juts forward, narrowing toward the front.
  vec3 f = q - vec3(0.4, -0.46, 0.0);
  f.xy = rot(-0.3) * f.xy;
  f.z *= 1.0 + 0.34 * clamp(f.x + 0.25, 0.0, 1.2);
  d = smin(d, sdRBox(f, vec3(0.4, 0.55, 0.6), 0.2), 0.2);
  // Jaw and chin.
  vec3 j = q - vec3(0.56, -1.04, 0.0);
  j.xy = rot(-0.42) * j.xy;
  j.z *= 1.0 + 0.5 * clamp(j.x + 0.2, 0.0, 1.0);
  d = smin(d, sdRBox(j, vec3(0.3, 0.2, 0.42), 0.1), 0.12);
  // A flat, slightly raked face plane.
  d = smax(d, dot(q - vec3(0.98, -0.3, 0.0), normalize(vec3(1.0, 0.12, 0.0))), 0.07);
  // Brow visor overhanging the eyes.
  vec3 b = q - vec3(0.84, 0.13, 0.0);
  b.z *= 1.0 + 0.2 * abs(b.z);
  float brow = sdRBox(b, vec3(0.17, 0.07, 0.6), 0.04);
  d = smin(d, brow, 0.05);
  // Cheek plates: a step down the side of the face.
  vec3 c = s - vec3(0.62, -0.5, 0.5);
  c.xy = rot(-0.28) * c.xy;
  d = smin(d, sdRBox(c, vec3(0.32, 0.3, 0.07), 0.05), 0.04);
  // Eye sockets.
  vec3 e = s - vec3(1.0, -0.07, 0.29);
  float sock = length(e * vec3(0.75, 1.35, 1.0)) - 0.16;
  d = smax(d, -sock, 0.025);
  // Nose ridge down the middle of the face.
  vec3 nr = q - vec3(0.98, -0.32, 0.0); nr.xy = rot(-0.1) * nr.xy;
  d = smin(d, sdRBox(nr, vec3(0.05, 0.28, 0.045), 0.03), 0.03);
  // Mouth grille: vertical slots across the lower face.
  vec3 m = q - vec3(0.98, -0.78, 0.0);
  float slotZ = abs(fract(q.z / 0.075 + 0.5) - 0.5) * 0.075;
  float slots = max(max(abs(m.y) - 0.12, abs(q.z) - 0.34), slotZ - 0.016);
  d = smax(d, -max(slots, -(d + 0.05)), 0.01);
  // Ear discs on both sides, with concentric rings and a hub.
  vec3 ed = s - vec3(-0.22, 0.02, 0.76);
  float rr = length(ed.xy);
  float disc = max(rr - 0.46, abs(ed.z) - 0.17) - 0.02;
  disc += 0.012 * smoothstep(0.55, 0.95, sin(rr * 46.0)) * step(0.14, rr);
  float hub = max(rr - 0.13, abs(ed.z - 0.1) - 0.12) - 0.015;
  float discAll = min(disc, hub);
  d = smin(d, discAll, 0.04);
  // Panel seams across the cranium.
  d = groove(d, q.y - 0.42, 0.011, 0.035);
  d = groove(d, q.z, 0.011, 0.035);
  d = groove(d, q.x + 0.55 + 0.1 * q.y, 0.011, 0.035);
  d = groove(d, q.x - 0.5 - 0.25 * q.y, 0.009, 0.03);
  // Neck, sunk into the ground.
  d = smin(d, max(length((q - vec3(-0.3, -1.0, 0.0)).xz) - 0.55, q.y + 0.35), 0.2);
  d = smax(d, -(q.y + 1.9), 0.1);
  // Weathering: chipped, eroded stone.
  float wn = fbm2(q * 3.1 + uSeed);
  d += (wn - 0.5) * 0.045 + (n3(q * 13.0) - 0.5) * 0.012;
  float cr = 1.0 - abs(n3(q * 2.3 + 11.0) * 2.0 - 1.0);
  d += smoothstep(0.93, 1.0, cr) * 0.02;
  gMat = discAll < d + 0.02 ? 2.0 : 1.0;
  if (sock < 0.03 && length(e * vec3(0.9, 1.0, 1.0)) < 0.2) gMat = 2.0;
  // The eye lens itself.
  float lens = length(e + vec3(0.1, 0.0, 0.0)) - 0.085;
  if (lens < d) { d = lens; gMat = 3.0; }
  gLocal = q;
  return d;
}

// Only chunks that could beat cut (the rest of the scene's distance) are evaluated; 1e9 if none does.
float vines(vec3 p, float cut, out float hv) {
  float d = cut; hv = 0.0;
  for (int g = 0; g < 96; g++) {
    if (g >= uVineN) break;
    vec4 B = uVB[g];
    if (length(p - B.xyz) - B.w > d) continue;
    vec4 R = texelFetch(uVine, ivec2(0, g), 0);           // segment count, index offset along the vine
    int n = int(R.x);
    vec4 A = texelFetch(uVine, ivec2(1, g), 0);
    for (int i = 0; i < 4; i++) {
      if (i >= n) break;
      vec4 C = texelFetch(uVine, ivec2(2 + i, g), 0);
      float h; float s = sdCap(p, A.xyz, C.xyz, A.w, C.w, h);
      if (s < d) { d = s; hv = R.y + float(i) + h; }
      A = C;
    }
  }
  return d < cut ? d : 1e9;
}

float ground(vec2 xz) {
  float h = 0.16 + (fbm2(vec3(xz * 0.22, 3.0)) - 0.5) * 0.8 + (n3(vec3(xz * 1.7, 9.0)) - 0.5) * 0.08;
  // A mound of earth and debris the head has sunk into.
  h += 0.45 * exp(-dot(xz - vec2(-0.4, 0.0), xz - vec2(-0.4, 0.0)) / 3.5);
  // The stream channel.
  float sd = 1e9;
  for (int i = 0; i < 5; i++) {
    vec2 a = uStream[i], b = uStream[i + 1], pa = xz - a, ba = b - a;
    float k = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    sd = min(sd, length(pa - ba * k));
  }
  float wdt = 1.1 + 0.5 * n3(vec3(xz * 0.3, 1.0));
  h -= 0.85 * smoothstep(wdt, wdt * 0.25, sd);
  return h;
}

float rocks(vec3 p) {
  float d = 1e9;
  for (int i = 0; i < 16; i++) {
    if (i >= uRockN) break;
    vec4 R = uRock[i];
    vec3 q = p - R.xyz;
    q.xz = rot(R.x * 3.1) * q.xz;
    float r = sdEll(q, R.w * vec3(1.25, 0.75, 1.0));
    d = min(d, r);
  }
  if (d < 0.6) d += (fbm2(p * 2.4) - 0.5) * 0.18 + (n3(p * 9.0) - 0.5) * 0.03;
  return d;
}

float pillars(vec3 p) {
  float d = 1e9;
  for (int i = 0; i < 12; i++) {
    if (i >= uPilN) break;
    vec4 P = uPil[i];
    vec3 q = p - vec3(P.x, 0.0, P.y);
    float a = atan(q.z, q.x);
    float r = P.z * (1.0 + 0.35 * smoothstep(P.w * 0.35, 0.0, q.y) - 0.12 * smoothstep(0.0, P.w, q.y));
    r *= 1.0 + 0.13 * sin(a * 3.0 + P.x) + 0.07 * sin(a * 7.0 + P.y + q.y * 0.05);
    float s = length(q.xz) - r;
    s = smax(s, q.y - P.w - 0.6 * P.z * (n3(vec3(q.xz * 0.3, P.x)) - 0.3), 0.5 * P.z);
    d = min(d, s);
  }
  if (d < 6.0) {
    d += (n3(vec3(p.x * 0.35, p.y * 0.035, p.z * 0.35)) - 0.5) * 2.2 + (n3(p * vec3(0.9, 0.12, 0.9)) - 0.5) * 0.8;
  }
  return d;
}

float trees(vec3 p) {
  float d = 1e9;
  for (int i = 0; i < 6; i++) {
    if (i >= uTreeN) break;
    vec4 T = uTree[i];
    vec3 q = p - vec3(T.x, 0.0, T.y);
    q.x -= q.y * T.w;
    float r = T.z * (1.0 + 1.1 * exp(-max(q.y, 0.0) * 1.2 / T.z));
    float a = atan(q.z, q.x);
    r *= 1.0 + 0.18 * exp(-max(q.y, 0.0) * 0.8 / T.z) * sin(a * 5.0 + T.x);
    d = min(d, length(q.xz) - r);
  }
  if (d < 1.0) d += (n3(vec3(p.x * 2.0, p.y * 0.4, p.z * 2.0)) - 0.5) * 0.12;
  return d;
}

// Scene distance. Sets gMat: 1 stone, 2 metal, 3 eye lens, 4 vine/root, 5 ground, 6 rock, 7 pillar, 8 trunk.
float gHv;
float map(vec3 p) {
  if (uLayer == 0) {
    float g = (p.y - ground(p.xz)) * 0.7;
    float pl = pillars(p) * 0.6;
    float tr = trees(p) * 0.8;
    float d = g; gMat = 5.0;
    if (pl < d) { d = pl; gMat = 7.0; }
    if (tr < d) { d = tr; gMat = 8.0; }
    return d;
  }
  // Bounding sphere: far from the head, its distance is just the distance to the sphere.
  float hb = length(p - uHeadP) - 2.3, d, m; vec3 lq = vec3(0.0);
  if (hb > 0.25) { d = hb; m = 1.0; }
  else { vec3 q = uHeadR * (p - uHeadP); d = head(q) * 0.75; m = gMat; lq = gLocal; }
  float g = uLayer == 2 ? 1e9 : (p.y - ground(p.xz)) * 0.7 + (n3(p * 5.0) - 0.5) * 0.03;
  float hv = 0.0; float v = (uSkip & 1) != 0 ? 1e9 : vines(p, min(d, g) + 0.06, hv) * 0.9;
  v += (n3(p * 7.0) - 0.5) * 0.02;
  if (v < d) { d = smin(d, v, 0.02); m = 4.0; gHv = hv; }
  if (uLayer == 2) { gMat = m; gLocal = lq; return d; }
  float r = (uSkip & 2) != 0 ? 1e9 : rocks(p) * 0.7;
  if (r < d) { d = smin(d, r, 0.05); m = 6.0; }
  if (g < d) { m = 5.0; }
  d = smin(d, g, 0.12);
  gMat = m; gLocal = lq;
  return d;
}

vec3 calcNormal(vec3 p, float t) {
  float e = max(0.0012, t * 0.0009);
  vec2 k = vec2(1.0, -1.0);
  float m = gMat; vec3 lq = gLocal;
  vec3 n = normalize(k.xyy * map(p + k.xyy * e) + k.yyx * map(p + k.yyx * e) + k.yxy * map(p + k.yxy * e) + k.xxx * map(p + k.xxx * e));
  gMat = m; gLocal = lq;
  return n;
}
`;

  const BAKE_FS = COMMON + `
uniform vec2 uRes;
uniform vec3 uCamPos, uCamF, uCamR, uCamU;
uniform vec3 uLens;        // tan(fovY/2), aspect, ortho half-height (0 = perspective)
uniform vec2 uShift;       // principal point offset (NDC)
uniform vec3 uSun;         // direction toward the sun
uniform vec3 uEye;         // world position of the glowing eye
uniform int uSS;
uniform float uGrid;      // grid density (1 main view, lower for the small panel views)
layout(location = 0) out vec4 o0;
layout(location = 1) out vec4 o1;
layout(location = 2) out vec4 o2;
layout(location = 3) out vec4 o3;

float march(vec3 ro, vec3 rd, float tmax, int steps) {
  float t = uLayer == 0 ? 2.0 : 0.05;
  for (int i = 0; i < 400; i++) {
    if (i >= steps) break;
    float d = map(ro + rd * t);
    if (d < 0.0007 * t + 0.0004) return t;
    t += d;
    if (t > tmax) break;
  }
  return -1.0;
}
float shadow(vec3 ro, vec3 rd, float k) {
  float res = 1.0, t = 0.03;
  for (int i = 0; i < 40; i++) {
    float h = map(ro + rd * t);
    res = min(res, k * h / t);
    t += clamp(h, 0.04, 0.8);
    if (res < 0.002 || t > 14.0) break;
  }
  return clamp(res, 0.0, 1.0);
}
float ao(vec3 p, vec3 n) {
  float o = 0.0, s = 1.0;
  for (int i = 1; i <= 5; i++) {
    float h = 0.04 + 0.16 * float(i);
    o += (h - map(p + n * h)) * s; s *= 0.7;
  }
  return clamp(1.0 - 1.1 * o, 0.0, 1.0);
}
// Height fog: dense near the ground, thinning upward (iq's analytic integral).
float fogAmt(vec3 ro, vec3 rd, float t) {
  float a = uLayer == 0 ? 0.03 : 0.03, b = 0.075;
  float ry = abs(rd.y) < 1e-3 ? 1e-3 : rd.y;
  float f = a / b * exp(-ro.y * b) * (1.0 - exp(-t * ry * b)) / ry;
  return clamp(1.0 - exp(-f), 0.0, 1.0);
}

vec3 albedo(vec3 p, vec3 n, float m, vec3 lq, float occ, out float wet) {
  wet = 0.0;
  float big = fbm3(p * 0.9 + uSeed), fine = n3(p * 23.0);
  // Moss: on surfaces that face up and in sheltered hollows, with a soft noisy edge.
  float up = n.y;
  float mossN = fbm3(p * 2.2 + 3.0);
  float moss = smoothstep(0.1, 0.55, up * 0.75 + (mossN - 0.5) * 1.3 + (1.0 - occ) * 0.25 + 0.1);
  vec3 mossC = mix(vec3(0.09, 0.15, 0.03), vec3(0.24, 0.3, 0.07), smoothstep(0.3, 0.8, fbm2(p * 6.0)));
  mossC *= 0.75 + 0.5 * fine;
  if (m < 1.5 || m > 1.5 && m < 2.5) {
    vec3 stone = mix(vec3(0.33, 0.32, 0.29), vec3(0.55, 0.53, 0.48), big);
    stone *= 0.82 + 0.3 * fine;
    // Dark streaks where rain runs down.
    float streak = n3(vec3(p.x * 9.0, p.y * 0.7, p.z * 9.0));
    stone *= 1.0 - 0.35 * smoothstep(0.55, 0.85, streak) * smoothstep(0.3, -0.3, up);
    if (m > 1.5) stone = mix(stone * vec3(0.72, 0.68, 0.62), vec3(0.24, 0.2, 0.15), 0.25);
    // Lichen flecks.
    stone = mix(stone, vec3(0.5, 0.52, 0.36), smoothstep(0.72, 0.8, n3(p * 17.0)) * 0.5);
    float mossHead = moss * smoothstep(-0.2, 0.25, lq.y + 0.5 * (mossN - 0.5)) ;
    return mix(stone, mossC, clamp(mossHead + (1.0 - occ) * 0.25 * moss, 0.0, 1.0));
  }
  if (m < 3.5) return vec3(0.05, 0.03, 0.02);
  if (m < 4.5) {
    vec3 bark = mix(vec3(0.13, 0.1, 0.07), vec3(0.24, 0.19, 0.13), fine);
    return mix(bark, mossC, smoothstep(0.35, 0.75, up + mossN * 0.6 - 0.2) * 0.8);
  }
  if (m < 5.5) {
    wet = smoothstep(WL + 0.15, WL, p.y);
    vec3 soil = mix(vec3(0.07, 0.055, 0.035), vec3(0.16, 0.12, 0.07), big) * (0.8 + 0.4 * fine);
    vec3 litter = mix(vec3(0.2, 0.14, 0.07), vec3(0.11, 0.13, 0.05), n3(p * 3.0));
    vec3 g = mix(soil, litter, smoothstep(0.4, 0.6, n3(p * 1.4 + 9.0)));
    g = mix(g, mossC * 0.9, smoothstep(0.45, 0.7, mossN) * 0.8);
    return mix(g, g * 0.55, wet);
  }
  if (m < 6.5) {
    wet = smoothstep(WL + 0.25, WL, p.y);
    vec3 rock = mix(vec3(0.2, 0.2, 0.19), vec3(0.4, 0.39, 0.36), big) * (0.8 + 0.35 * fine);
    rock = mix(rock, mossC, moss * 0.9);
    return mix(rock, rock * 0.5, wet);
  }
  if (m < 7.5) {
    vec3 lime = mix(vec3(0.42, 0.42, 0.4), vec3(0.62, 0.61, 0.57), big);
    lime *= 1.0 - 0.3 * smoothstep(0.5, 0.8, n3(vec3(p.x * 2.0, p.y * 0.12, p.z * 2.0)));
    float veg = smoothstep(0.15, 0.5, up + (mossN - 0.5) * 0.9);
    return mix(lime, vec3(0.1, 0.17, 0.06) * (0.7 + 0.6 * fine), veg);
  }
  vec3 bark = mix(vec3(0.1, 0.085, 0.07), vec3(0.2, 0.18, 0.14), fine);
  return mix(bark, mossC * 0.8, smoothstep(0.25, 0.7, mossN + up * 0.3));
}

// Grid lines for the blueprint, anti-aliased by the pixel's footprint on the surface.
// Lines fade out where cells shrink toward a pixel, instead of merging into a solid fill.
float gridLine(float g, float w) { g /= uGrid; w /= uGrid; float x = abs(fract(g - 0.5) - 0.5); return (1.0 - smoothstep(w * 0.35, w * 1.2, x)) * (1.0 - smoothstep(0.15, 0.35, w)); }
float wireGrid(vec3 p, vec3 n, vec3 rd, float t, float m, vec3 lq, float px) {
  float fore = max(abs(dot(n, rd)), 0.25);
  float k = px / fore;
  if (m < 3.5) {
    float lat = gridLine(lq.y * 8.0, k * 8.0);
    float lon = gridLine(atan(lq.z, lq.x) * 28.0 / 6.2831853, k * 28.0 / 6.2831853 / max(length(lq.xz), 0.2));
    float dep = gridLine(lq.z * 6.0, k * 6.0) * 0.45;
    vec3 ed = vec3(lq.x, lq.y, abs(lq.z)) - vec3(-0.22, 0.02, 0.76);
    if (m > 1.5 && m < 2.5 && length(ed.xy) < 0.5) return max(gridLine(length(ed.xy) * 22.0, k * 22.0), gridLine(atan(ed.y, ed.x) * 16.0 / 6.2831853, k * 3.0));
    if (m > 2.5) return gridLine(length(lq.yz - vec2(-0.07, sign(lq.z) * 0.29)) * 60.0, k * 60.0);
    return max(max(lat, lon), dep) * 0.75;
  }
  if (m < 4.5) return max(gridLine(gHv * 3.0, k * 6.0), gridLine(p.y * 7.0, k * 7.0) * 0.5) * 0.85;
  float gx = gridLine(p.x * 2.0, k * 2.0), gz = gridLine(p.z * 2.0, k * 2.0);
  return max(gx, gz) * 0.28 * smoothstep(12.0, 5.0, t);
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  vec4 a0 = vec4(0.0), a1 = vec4(0.0), a2 = vec4(0.0), a3 = vec4(0.0);
  vec2 offs[4] = vec2[4](vec2(0.125, 0.375), vec2(-0.375, 0.125), vec2(0.375, -0.125), vec2(-0.125, -0.375));
  float pxAng = 2.0 * uLens.x / uRes.y;
  for (int s = 0; s < 4; s++) {
    if (s >= uSS) break;
    vec2 o = uSS == 1 ? vec2(0.0) : uSS == 2 ? (s == 0 ? vec2(-0.25, -0.25) : vec2(0.25, 0.25)) : offs[s];
    vec2 ndc = (frag + o) / uRes * 2.0 - 1.0 - uShift;
    vec3 ro, rd;
    if (uLens.z > 0.0) {
      ro = uCamPos + uCamR * ndc.x * uLens.z * uLens.y + uCamU * ndc.y * uLens.z;
      rd = uCamF;
    } else {
      ro = uCamPos;
      rd = normalize(uCamF + uCamR * ndc.x * uLens.x * uLens.y + uCamU * ndc.y * uLens.x);
    }
    float tmax = uLayer == 0 ? 260.0 : (uLayer == 2 ? 30.0 : 34.0);
    float t = march(ro, rd, tmax, uLayer == 0 ? 320 : 200);
    // Water: a flat plane in the stream channel, reflecting the scene above it.
    float tw = (uLayer == 1 && rd.y < 0.0) ? (WL - ro.y) / rd.y : -1.0;
    // Only where the stream bed actually dips below the waterline, and not out at the horizon.
    bool water = tw > 0.0 && tw < 24.0 && (t < 0.0 || tw < t) && ground((ro + rd * tw).xz) < WL;
    if (t < 0.0 && !water) {
      if (uLayer == 0) { a1.a += 0.0; }
      continue;
    }
    float tt = water ? tw : t;
    vec3 p = ro + rd * tt;
    float fog = uLayer == 2 ? 0.0 : fogAmt(ro, rd, tt);
    if (water) {
      // Gentle static ripples tilt the normal; the moving ones are added in 2D.
      vec3 wn = normalize(vec3((n3(vec3(p.xz * 3.0, 1.0)) - 0.5) * 0.12, 1.0, (n3(vec3(p.xz * 3.0, 7.0)) - 0.5) * 0.12));
      vec3 rr = reflect(rd, wn);
      float fr = 0.04 + 0.96 * pow(1.0 - max(dot(-rd, wn), 0.0), 5.0);
      fr = mix(fr, 1.0, 0.25);
      float t2 = (uSkip & 16) != 0 ? -1.0 : march(p + rr * 0.02, rr, 20.0, 120);
      vec3 sun = vec3(0.0), amb = vec3(0.0); float fogc = 0.0;
      if (t2 > 0.0) {
        vec3 p2 = p + rr * t2; float m2 = gMat; vec3 lq2 = gLocal;
        vec3 n2 = calcNormal(p2, t2);
        float wet2; vec3 al = albedo(p2, n2, m2, lq2, 1.0, wet2);
        float sh = shadow(p2 + n2 * 0.01, uSun, 10.0);
        sun = al * max(dot(n2, uSun), 0.0) * sh;
        amb = al * (0.55 + 0.45 * n2.y);
      } else fogc = 1.0;
      // Under the surface: dark, tea-colored water over the stream bed.
      vec3 deep = vec3(0.025, 0.03, 0.02);
      a0.rgb += sun * fr * (1.0 - fog); a0.a += 1.0;
      a1.rgb += (amb * fr + deep * (1.0 - fr)) * (1.0 - fog); a1.a += fogc * fr * (1.0 - fog) + fog;
      a2.a += 1.0;
      a2.b += 0.3;
      a3 += vec4(tt / 40.0, 0.5, 1.0, 9.0 / 16.0);
      continue;
    }
    float m = gMat; vec3 lq = gLocal; float hv = gHv;
    vec3 n = calcNormal(p, tt);
    gHv = hv;
    float occ = (uSkip & 8) != 0 ? 1.0 : ao(p, n);
    float wet; vec3 al = albedo(p, n, m, lq, occ, wet);
    float dif = max(dot(n, uSun), 0.0);
    float sh = dif > 0.001 && (uSkip & 4) == 0 ? shadow(p + n * 0.01, uSun, 9.0) : 0.0;
    // Wet surfaces get a soft sheen toward the bright sky behind.
    float spec = pow(max(dot(reflect(rd, n), uSun), 0.0), 12.0) * (0.06 + wet * 0.5) * sh;
    vec3 sunL = al * dif * sh + vec3(spec);
    vec3 ambL = al * occ * (0.5 + 0.5 * n.y) + al * occ * 0.12 * max(-n.y, 0.0) * vec3(0.7, 1.0, 0.4);
    // Rim of sky light on edges that face away from the camera.
    ambL += al * pow(1.0 - max(dot(n, -rd), 0.0), 3.0) * 0.25 * occ;
    // Near-layer ground fades out with distance; the far layer has the same ground behind it.
    float keep = (uLayer == 1 && m > 4.5 && m < 5.5) ? 1.0 - smoothstep(16.0, 28.0, tt) : 1.0;
    a0.rgb += sunL * (1.0 - fog) * keep; a0.a += keep;
    a1.rgb += ambL * (1.0 - fog) * keep; a1.a += fog * keep;
    // Eye glow: a point light in the socket, falling off fast.
    vec3 le = uEye - p; float de = length(le);
    float eg = max(dot(n, le / de), 0.0) / (1.0 + de * de * 45.0) * (m < 2.5 ? 1.0 : 0.6);
    if (m > 2.5 && m < 3.5) eg = 0.0;
    a2.r += eg * dot(al, vec3(0.5)) * 3.5;
    a2.g += wireGrid(p, n, rd, tt, m, lq, uLens.z > 0.0 ? 2.0 * uLens.z / uRes.y : pxAng * tt);
    a2.b += abs(dot(n, rd));
    a3 += vec4(tt / 40.0, n.x * 0.5 + 0.5, n.y * 0.5 + 0.5, m / 16.0);
  }
  float k = 1.0 / float(uSS);
  o0 = a0 * k; o1 = a1 * k; o2 = a2 * k; o3 = a3 * k;
  if (uLayer == 0) o1.a = (a1.a + float(uSS) - a0.a) * k; // sky (missed rays) counts as fully fogged
}`;

  // Mix the baked terms with this moment's light. Output is premultiplied by coverage.

  // Blueprint export: grid lines plus edges found from depth / normal / material jumps.
  const WIRE_FS = `#version 300 es
precision highp float;
uniform sampler2D uT0, uT2, uT3;
uniform vec2 uRes;
uniform vec3 uTint;
uniform float uGround;
uniform int uPack;       // 1: pack as (water mask, white wire premultiplied, wire alpha), opaque
out vec4 o;
vec4 at(vec2 px) { return texture(uT3, px / uRes); }
void main() {
  vec2 px = gl_FragCoord.xy;
  vec4 c = at(px);
  float cov = texture(uT0, px / uRes).a;
  vec4 t2 = texture(uT2, px / uRes);
  float e = 0.0;
  for (int i = 0; i < 4; i++) {
    vec2 d = i == 0 ? vec2(1, 0) : i == 1 ? vec2(-1, 0) : i == 2 ? vec2(0, 1) : vec2(0, -1);
    vec4 n = at(px + d);
    float dz = abs(n.x - c.x) / max(min(n.x, c.x), 1e-4);
    float dn = length(n.yz - c.yz);
    float dm = abs(n.w - c.w) > 0.01 ? 1.0 : 0.0;
    float ground = (c.w > 4.5 / 16.0 && c.w < 5.5 / 16.0) ? uGround : 1.0;
    e = max(e, max(smoothstep(0.03, 0.08, dz), max(smoothstep(0.12, 0.3, dn) * 0.7, dm)) * ground);
    if (n.w == 0.0 && c.w > 0.0 && c.w < 4.5 / 16.0) e = 1.0;
  }
  float isGround = (c.w > 4.5 / 16.0 && c.w < 5.5 / 16.0) || c.w > 8.5 / 16.0 ? 1.0 : 0.0;
  e *= isGround > 0.5 ? smoothstep(0.42, 0.2, c.x) : 1.0;
  float line = max(e, t2.g);
  float fill = cov * (1.0 - isGround) * (0.03 + 0.06 * t2.b);
  vec3 col = uTint * (line + fill);
  float al = clamp(max(line, cov * (1.0 - isGround) * 0.9), 0.0, 1.0);
  o = uPack == 1 ? vec4(t2.a, min(line + fill, al), al, 1.0) : vec4(min(col, vec3(al)), al);
}`;

  // Pack baked float textures into 8-bit images.
  const PACK_FS = `#version 300 es
precision highp float;
uniform sampler2D uT0, uT1, uT2;
uniform vec2 uRes;
uniform int uMode;   // 0 sun, 1 sky, 2 mask
out vec4 o;
vec3 enc(vec3 v) { return pow(clamp(v / 1.5, 0.0, 1.0), vec3(1.0 / 2.2)); }
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec4 a = texture(uT0, uv), b = texture(uT1, uv), c = texture(uT2, uv);
  if (uMode == 0) o = vec4(enc(a.rgb), 1.0);
  else if (uMode == 1) o = vec4(enc(b.rgb), 1.0);
  else o = vec4(a.a, clamp(b.a, 0.0, 1.0), sqrt(clamp(c.r, 0.0, 1.0)), 1.0);
}`;

  const log = m => { document.getElementById('log').textContent += m + '\n'; console.log(m); };
  let gl, glc, progs, noiseTex, vineTex, world;
  const yieldNow = () => new Promise(r => setTimeout(r, 0));

  function setupGL() {
    glc = document.createElement('canvas');
    gl = glc.getContext('webgl2', { preserveDrawingBuffer: true, premultipliedAlpha: false, alpha: true, antialias: false, depth: false });
    if (!gl) throw new Error('WebGL2 not available');
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('EXT_color_buffer_float not available');
    const mk = fs => {
      const p = gl.createProgram();
      for (const [type, s0] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) {
        const s = gl.createShader(type); gl.shaderSource(s, s0); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name.replace(/\[0\]$/, ''); u[name] = gl.getUniformLocation(p, name); }
      return { p, u };
    };
    const t0 = performance.now();
    progs = { bake: mk(BAKE_FS), wire: mk(WIRE_FS), pack: mk(PACK_FS) };
    log(`shaders compiled in ${Math.round(performance.now() - t0)} ms`);
    const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    // 32^3 value noise, sampled with hardware trilinear filtering after a smoothstep on the cell position.
    const N = 32, data = new Uint8Array(N * N * N), rnd = W.rng(91);
    for (let i = 0; i < data.length; i++) data[i] = rnd() * 255;
    noiseTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, noiseTex);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, N, N, N, 0, gl.RED, gl.UNSIGNED_BYTE, data);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, w, gl.REPEAT);
    // Vine chunks: per row, (segment count, index offset) then up to 5 points (xyz, radius).
    const ch = world.vineChunks, cols = 6, vd = new Float32Array(cols * ch.length * 4);
    ch.forEach((c, ci) => { vd.set([c.pts.length - 1, c.off, 0, 0], ci * cols * 4); c.pts.forEach((p, i) => vd.set(p, (ci * cols + 1 + i) * 4)); });
    vineTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, vineTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, cols, ch.length, 0, gl.RGBA, gl.FLOAT, vd);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  }

  function makeTex(w, h) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  function makeLayer(w, h) {
    const L = { w, h, tex: [0, 1, 2, 3].map(() => makeTex(w, h)) };
    L.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, L.fb);
    L.tex.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2, gl.COLOR_ATTACHMENT3]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return L;
  }
  function freeLayer(L) { for (const t of L.tex) gl.deleteTexture(t); gl.deleteFramebuffer(L.fb); }

  function setCommon(u, layer) {
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D, noiseTex); gl.uniform1i(u.uN, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, vineTex); gl.uniform1i(u.uVine, 1);
    gl.uniform1i(u.uVineN, world.vineChunks.length);
    gl.uniform4fv(u.uVB, world.vineChunks.flatMap(c => c.bound));
    gl.uniform3fv(u.uHeadP, world.headP);
    // headM is local->world (row-major); uploaded as column-major it becomes its transpose, world->local.
    gl.uniformMatrix3fv(u.uHeadR, false, world.headM.flat());
    gl.uniform4fv(u.uPil, world.pillars.flat()); gl.uniform1i(u.uPilN, world.pillars.length);
    gl.uniform4fv(u.uTree, world.trees.flat()); gl.uniform1i(u.uTreeN, world.trees.length);
    gl.uniform4fv(u.uRock, world.rocks.flat()); gl.uniform1i(u.uRockN, world.rocks.length);
    gl.uniform2fv(u.uStream, world.stream.flat());
    gl.uniform1i(u.uLayer, layer); gl.uniform1f(u.uSeed, world.seedOff); gl.uniform1i(u.uSkip, 0);
  }

  // Raymarch one layer, a tile at a time (with a 1-pixel readback so each tile finishes before the next).
  async function bakeLayer(L, layer, cam, ss) {
    const { p, u } = progs.bake, T = 128, px = new Float32Array(4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, L.fb); gl.viewport(0, 0, L.w, L.h);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(p); setCommon(u, layer);
    gl.uniform2f(u.uRes, L.w, L.h);
    gl.uniform3fv(u.uCamPos, cam.pos); gl.uniform3fv(u.uCamF, cam.f); gl.uniform3fv(u.uCamR, cam.r); gl.uniform3fv(u.uCamU, cam.u);
    gl.uniform3f(u.uLens, cam.tanY, cam.aspect, cam.ortho || 0);
    gl.uniform2fv(u.uShift, cam.shift);
    gl.uniform3fv(u.uSun, world.sunDir); gl.uniform3fv(u.uEye, world.eyeW); gl.uniform1i(u.uSS, ss); gl.uniform1f(u.uGrid, cam.ortho ? 2.2 : 1);
    gl.enable(gl.SCISSOR_TEST);
    for (let y = 0; y < L.h; y += T) {
      for (let x = 0; x < L.w; x += T) {
        gl.scissor(x, y, T, T); gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.readPixels(x, y, 1, 1, gl.RGBA, gl.FLOAT, px);
      }
      await yieldNow();
    }
    gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  const bindTex = (u, name, unit, tex) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(u[name], unit); };
  // Render a pack pass at the layer's size into the GL canvas and upload it as baked/<name>.
  async function save(name, L, setup, type, quality) {
    glc.width = L.w; glc.height = L.h;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, L.w, L.h);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    setup(); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const blob = await new Promise(r => glc.toBlob(r, type, quality));
    const res = await fetch('baked/' + name, { method: 'PUT', body: blob });
    if (!res.ok) throw new Error(`upload ${name}: ${res.status}`);
    log(`  ${name}  ${(blob.size / 1048576).toFixed(2)} MB`);
  }
  const packPass = (L, mode) => () => {
    const { p, u } = progs.pack; gl.useProgram(p);
    bindTex(u, 'uT0', 2, L.tex[0]); bindTex(u, 'uT1', 3, L.tex[1]); bindTex(u, 'uT2', 4, L.tex[2]);
    gl.uniform2f(u.uRes, L.w, L.h); gl.uniform1i(u.uMode, mode);
  };
  const linePass = (L, groundK) => () => {
    const { p, u } = progs.wire; gl.useProgram(p);
    bindTex(u, 'uT0', 2, L.tex[0]); bindTex(u, 'uT2', 3, L.tex[2]); bindTex(u, 'uT3', 4, L.tex[3]);
    gl.uniform2f(u.uRes, L.w, L.h); gl.uniform3f(u.uTint, 1, 1, 1); gl.uniform1f(u.uGround, groundK); gl.uniform1i(u.uPack, 1);
  };

  async function run() {
    const t0 = performance.now();
    world = W.World3D.build();
    setupGL();
    const SS = 4;
    for (const kind of Object.keys(W.World3D.VARIANTS)) {
      const V = W.World3D.VARIANTS[kind], cam = world.cams[kind];
      log(`${kind}: near ${V.w}x${V.h}`);
      let L = makeLayer(V.w, V.h);
      let t = performance.now(); await bakeLayer(L, 1, cam, SS); log(`  raymarched in ${Math.round(performance.now() - t)} ms`);
      await save(`${kind}-near-sun.webp`, L, packPass(L, 0), 'image/webp', 0.95);
      await save(`${kind}-near-sky.webp`, L, packPass(L, 1), 'image/webp', 0.95);
      await save(`${kind}-near-mask.png`, L, packPass(L, 2), 'image/png');
      await save(`${kind}-near-line.png`, L, linePass(L, 0.35), 'image/png');
      freeLayer(L);
      log(`${kind}: far ${V.w / 2}x${V.h / 2}`);
      L = makeLayer(V.w / 2, V.h / 2);
      t = performance.now(); await bakeLayer(L, 0, cam, SS); log(`  raymarched in ${Math.round(performance.now() - t)} ms`);
      await save(`${kind}-far-sun.webp`, L, packPass(L, 0), 'image/webp', 0.95);
      await save(`${kind}-far-sky.webp`, L, packPass(L, 1), 'image/webp', 0.95);
      await save(`${kind}-far-mask.png`, L, packPass(L, 2), 'image/png');
      freeLayer(L);
    }
    for (const kind of W.World3D.VIEWS) {
      const L = makeLayer(512, 512);
      await bakeLayer(L, 2, world.viewCam(kind), SS);
      await save(`view-${kind}.png`, L, linePass(L, 0), 'image/png');
      freeLayer(L);
    }
    log(`done in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
    document.title = 'BAKE DONE';
  }
  run().catch(e => { log('FAILED: ' + (e && e.message || e)); document.title = 'BAKE FAILED'; });
})();
