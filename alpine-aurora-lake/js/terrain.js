// 3D raymarched alpine valley G-buffer baker (WebGL2 MRT) + seasonal near-shore treeline/cabin + foreground framing.
W.Terrain = (() => {
  const M_TERRAIN = 0.055; // +/-5.5% horizontal margin for up to 200% parallax
  const M_SHORE = 0.06;
  const M_FG = 0.12;
  const AUTUMN = [[206, 56, 30], [228, 128, 30], [238, 194, 52], [198, 78, 36], [164, 98, 44], [244, 168, 42]];

  let gbufFBO = null;
  let shoreTex = null, shoreEmitTex = null, fgTex = null;
  let folKey = '', targetFolKey = '', desiredFolKey = '', failedFolKey = '', seasonRetryAt = 0, seasonGen = 0, rebaking = false;
  let cabinInfo = { xNorm: 0.68, chimneyXNorm: 0.686, chimneyYNorm: 0.08, chimneyX: 0, chimneyY: 0, sw: 1, sh: 1, padX: 0, u: 1 };

  // Upload only the lit part of a mostly empty emission canvas, plus a 2 px transparent border so bilinear
  // samples match the full texture exactly. rect is in texels (x, y bottom-up, w, h); the shader treats the rest as 0.
  // Texel copies happen on the GPU from the normally uploaded texture, so stored values are bit-identical.
  function uploadEmissionCrop(GL, gl, cv) {
    const full = GL.uploadCanvas(cv, gl.LINEAR, gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE);
    try {
      const { cols, lo, hi } = GL.alphaBounds(full);
      let x0 = cols.indexOf(1), x1 = cols.lastIndexOf(1);
      if (x0 < 0 || hi < 0) return null;
      x0 = Math.max(0, x0 - 2); x1 = Math.min(full.w - 1, x1 + 2);
      const y0 = Math.max(0, lo - 2), y1 = Math.min(full.h - 1, hi + 2);
      const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
      const t = GL.copyRegions(full, cw, ch, [[x0, y0, cw, ch, 0, 0]]);
      t.rect = [x0, y0, cw, ch];
      t.size = [full.w, full.h];
      return t;
    } finally {
      GL.freeTex(full);
    }
  }

  // The foreground is two banks at the sides with a wide transparent gap between. Drop the gap's columns,
  // keeping 2 transparent columns on each side of the cut so bilinear sampling stays identical.
  // pack = [A, B, packedW, fullW]: source columns [0, A) and [B, fullW) are stored side by side.
  function uploadForegroundPacked(GL, gl, cv) {
    const full = GL.uploadCanvas(cv, gl.LINEAR, gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE);
    const W0 = full.w, H0 = full.h;
    let keep = true;
    try {
      const { cols } = GL.alphaBounds(full);
      let best0 = -1, best1 = -2;
      for (let x = 1, s = -1; x < W0 - 1; x++) {
        if (!cols[x]) { if (s < 0) s = x; if (x - s > best1 - best0) { best0 = s; best1 = x; } }
        else s = -1;
      }
      const A = best0 + 2, B = best1 - 1;
      if (best0 < 0 || B - A < 64) {
        full.pack = [W0 + 1, W0 + 1, W0, W0];
        return full;
      }
      const pw = A + (W0 - B);
      const t = GL.copyRegions(full, pw, H0, [[0, 0, A, H0, 0, 0], [B, 0, W0 - B, H0, A, 0]]);
      t.pack = [A, B, pw, W0];
      keep = false;
      return t;
    } finally {
      if (!keep) GL.freeTex(full);
    }
  }

  async function checkStep(gen, isStale) {
    await W.step(gen);
    if (isStale && isStale()) throw W.CANCELLED;
  }

  const FRAG_TERRAIN_BAKE = `#version 300 es
precision highp float;
in vec2 vUv;

layout(location = 0) out vec4 outAlb;
layout(location = 1) out vec4 outNormDepth;
layout(location = 2) out vec4 outAux;

uniform float uSeed;
uniform float uAspect;
uniform float uHzUv;
uniform float uMargin;
uniform float uFocal;
uniform vec4 uFol;      // leaves, autumn, blossom, snow
uniform float uFresh;
uniform int uFine;      // 1 on high/medium, 0 on low
uniform bool uFindPeaks;
uniform highp sampler2D uPeaks;

float hash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031 + uSeed * 0.0713);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

const mat2 ROT = mat2(0.80, -0.60, 0.60, 0.80);

float fbm4(vec2 p) {
  float s = 0.0, a = 0.5;
  int n = 4 + min(uFine, 0);
  for (int i = 0; i < n; i++) {
    s += a * vnoise(p);
    p = ROT * p * 2.03 + vec2(17.1, 31.7);
    a *= 0.5;
  }
  return s / 0.9375;
}

// Eroded ridged multifractal: higher octaves weighted by lower ridge height create realistic alpine aretes & gullies.
float ridgedMF(vec2 p, int oct) {
  float sum = 0.0, amp = 0.5, weight = 1.0, norm = 0.0;
  int n = min(oct, 7) + min(uFine, 0);
  for (int i = 0; i < n; i++) {
    float n = 1.0 - abs(vnoise(p) * 2.0 - 1.0);
    n = n * n;
    n *= weight;
    weight = clamp(n * 1.65, 0.12, 1.0);
    sum += n * amp;
    norm += amp;
    p = ROT * p * 2.07 + vec2(11.3, 23.9);
    amp *= 0.48;
  }
  return sum / max(norm, 0.001);
}

// 3D Alpine glacial valley amphitheater heightfield around camera at (0, 0.40, 0).
float terrainH(vec2 p, int oct) {
  float r = length(p);
  if (r < 12.5) return -0.6;

  float az = atan(p.x, p.y);
  float seedOff = mod(uSeed * 1.37, 50.0);
  vec2 ps = p + vec2(seedOff * 0.9, seedOff * 0.4);

  // Curved amphitheater far shoreline enclosing the bay from left fjord to right fjord
  float lakeR = 18.8 + 2.6 * cos(az * 2.1) + 1.4 * sin(az * 5.2 + seedOff) + (vnoise(ps * 0.11) - 0.5) * 2.2;
  if (r < lakeR - 2.2) return -0.6;

  float dShore = max(0.0, r - lakeR);
  float shoreRamp = smoothstep(0.0, 5.5, dShore);

  // Domain warp for organic tectonic folding
  vec2 warp = vec2(fbm4(ps * 0.032), fbm4(ps * 0.032 + vec2(41.2, 19.7))) - 0.5;
  vec2 q = ps + warp * 5.2;

  float passAz = 0.055 * sin(uSeed * 0.37) + warp.x * 0.045;
  float distAz = abs(az - passAz);

  // U-shaped glacial valley carving centered near az ~ 0 (never cut by center bezel), plus outer side saddles
  float dp = distAz / 0.30;
  float valleyCarve = 1.0 - 0.78 * exp(-dp * dp);
  float os = (abs(az) - 0.72) / 0.14;
  float outerSaddle = 1.0 - 0.28 * exp(-os * os);
  float peakMod = valleyCarve * outerSaddle;

  float farRise = smoothstep(20.0, 68.0, r);
  float wallBack = smoothstep(56.0, 88.0, r);

  // Inner valley spurs framing the pass + outer fjord spurs visible on dual monitors
  float l1 = (az + 0.52) / 0.24;
  float r1 = (az - 0.54) / 0.23;
  float l2 = (az + 0.96) / 0.26;
  float r2 = (az - 0.95) / 0.25;
  float spurBand = smoothstep(0.0, 9.5, dShore) * (1.0 - smoothstep(37.0, 55.0, r));
  float innerSpurs = (exp(-l1 * l1) * 3.8 + exp(-r1 * r1) * 3.4) * spurBand;
  float outerSpurs = (exp(-l2 * l2) * 4.2 + exp(-r2 * r2) * 3.9) * spurBand;

  // Main jagged mountain noise
  float rMain = ridgedMF(q * 0.044, oct);
  float rDetail = ridgedMF(q * 0.115 + vec2(7.4, -3.1), max(3, oct - 1));
  float macro = fbm4(ps * 0.021);

  // Envelope height
  float baseFloor = 1.45 * smoothstep(2.5, 18.0, dShore) + 1.9 * wallBack;
  float peaks = (1.6 + 15.2 * pow(max(0.0, farRise), 1.15) * (0.55 + 0.65 * macro)) * peakMod;
  float massifs = rMain * peaks + rDetail * (0.45 + 2.8 * farRise * peakMod);
  float spurs = (innerSpurs + outerSpurs) * (0.45 + 0.75 * rDetail);

  // Distant secondary glacial ridge peeking gracefully behind the central valley pass
  float br = distAz / 0.45;
  float backRidge = ridgedMF(q * 0.038 + vec2(19.4, -7.2), oct) * smoothstep(66.0, 98.0, r) * (6.2 + 4.2 * macro) * exp(-br * br);

  // Ensure a distant horizon floor behind the glacial saddle so sky never pokes under r > 28
  float saddleFloor = 1.85 * smoothstep(3.5, 13.0, dShore) + 2.8 * wallBack;
  float h = shoreRamp * (baseFloor + massifs + spurs + backRidge) + saddleFloor * (1.0 - valleyCarve) * 0.55;
  return mix(-0.6, h, smoothstep(0.0, 1.4, dShore));
}

void main() {
  float sx = vUv.x * (1.0 + 2.0 * uMargin) - uMargin;

  vec3 ro = vec3(0.0, 0.40, 0.0);
  float yaw = (sx - 0.5) * (uAspect / uFocal);
  vec2 dirXZ = vec2(sin(yaw), cos(yaw));
  float tanPitch = uFindPeaks ? 0.0 : vUv.y * (1.0 - uHzUv) / uFocal;
  if (tanPitch > 0.45 || (!uFindPeaks && vUv.y > texelFetch(uPeaks, ivec2(gl_FragCoord.x, 0), 0).r)) {
    outAlb = vec4(0.0, 0.0, 0.0, 0.0);
    outNormDepth = vec4(0.5, 0.5, 1.0, 0.0);
    outAux = vec4(0.0, 0.0, 1.0, 0.0);
    return;
  }
  float secPitch = sqrt(1.0 + tanPitch * tanPitch);

  int marchOct = uFine > 0 ? 5 : 4;
  int shadeOct = uFine > 0 ? 7 : 5;

  // Pitch-independent horizontal-radius march guarantees monotonic vertical coverage (zero ridge holes)
  float r = 13.5;
  float rMax = 115.0;
  float prevR = r;
  bool hit = false;
  float minGap = 1.0;
  float bestR = rMax;

  int nMarch = 168 + min(uFine, 0);
  for (int i = 0; i < nMarch; i++) {
    vec2 p = dirXZ * r;
    float h = terrainH(p, marchOct);
    float rayY = ro.y + r * tanPitch;
    float diff = rayY - h;
    float gap = diff / r;
    if (gap < minGap) {
      minGap = gap;
      bestR = r;
    }
    if (!uFindPeaks && diff <= 0.0) {
      hit = true;
      break;
    }
    if (rayY > 26.5 || r >= rMax) break;
    prevR = r;
    r *= 1.013;
  }

  if (uFindPeaks) {
    float top = (min(0.45, -minGap + 0.0022) * uFocal) / (1.0 - uHzUv);
    outAlb = vec4(ceil(top * 255.0) / 255.0, 0.0, 0.0, 1.0);
    return;
  }

  float cov = 0.0;
  float rHit = bestR;
  if (hit) {
    // Binary refinement for sharp, staircase-free ridge silhouettes
    float lo = prevR, hi = r;
    int nRefine = 6 + min(uFine, 0);
    for (int j = 0; j < nRefine; j++) {
      float mid = 0.5 * (lo + hi);
      if (ro.y + mid * tanPitch - terrainH(dirXZ * mid, marchOct) <= 0.0) hi = mid;
      else lo = mid;
    }
    rHit = 0.5 * (lo + hi);
    cov = 1.0;
  } else if (minGap < 0.0022) {
    // Sub-pixel silhouette anti-aliasing without depth/normal halos
    cov = 1.0 - smoothstep(0.0, 0.0022, minGap);
  }

  if (cov <= 0.001) {
    outAlb = vec4(0.0, 0.0, 0.0, 0.0);
    outNormDepth = vec4(0.5, 0.5, 1.0, 0.0);
    outAux = vec4(0.0, 0.0, 1.0, 0.0);
    return;
  }

  float t = rHit * secPitch;
  vec3 pos = vec3(dirXZ.x * rHit, ro.y + rHit * tanPitch, dirXZ.y * rHit);

  // All post-hit height samples (normal, cavity AO, east/west horizon occlusion) share one terrainH call
  // site in a loop with a runtime bound. D3D inlines every call site and unrolls constant loops, so the
  // earlier 32 separate calls made the cold FXC compile take ~20 s on first launch.
  float eps = max(0.045, t * 0.0028);
  float hL = 0.0, hR = 0.0, hD = 0.0, hU = 0.0, hAvg = 0.0, maxTanE = 0.0, maxTanW = 0.0;
  vec2 dirE = normalize(vec2(-0.84, 0.54)), dirW = normalize(vec2(0.84, 0.54));
  float hy = pos.y + 0.06;
  int nPost = 32 + min(uFine, 0);
  for (int i = 0; i < nPost; i++) {
    vec2 sp;
    int oct = 4;
    float hd = 1.0;
    if (i < 4) {
      sp = pos.xz + (i == 0 ? vec2(-eps, 0.0) : (i == 1 ? vec2(eps, 0.0) : (i == 2 ? vec2(0.0, -eps) : vec2(0.0, eps))));
      oct = shadeOct;
    } else if (i < 8) {
      sp = pos.xz + (i == 4 ? vec2(1.4, 0.0) : (i == 5 ? vec2(-1.4, 0.0) : (i == 6 ? vec2(0.0, 1.4) : vec2(0.0, -1.4))));
    } else {
      bool east = i < 20;
      hd = 0.45 * pow(1.38, float(east ? i - 8 : i - 20));
      sp = pos.xz + (east ? dirE : dirW) * hd;
    }
    float hs = terrainH(sp, oct);
    if (i == 0) hL = hs;
    else if (i == 1) hR = hs;
    else if (i == 2) hD = hs;
    else if (i == 3) hU = hs;
    else if (i < 8) hAvg += 0.25 * hs;
    else if (i < 20) maxTanE = max(maxTanE, (hs - hy) / hd);
    else maxTanW = max(maxTanW, (hs - hy) / hd);
  }
  vec3 N = normalize(vec3(hL - hR, 2.0 * eps, hD - hU));

  // Subtle sedimentary rock micro-strata perturbation on rock faces
  float strata = sin(pos.y * 5.8 + vnoise(pos.xz * 0.45) * 4.5);
  float micro = vnoise(pos.xz * 1.9);
  float steep = clamp(1.0 - N.y, 0.0, 1.0);

  // Cavity ambient occlusion: compare point height against wider neighborhood
  float cavity = clamp(0.68 + (pos.y - hAvg) * 0.36, 0.28, 1.0);

  // Seasonal & altitude PBR material assignment (in linear space, converted to sRGB on output)
  float leaves = uFol.x, autumn = uFol.y, blossom = uFol.z, snow = uFol.w;

  // Base fractured alpine granite & dark gneiss with warm mineral talus/scree variation
  vec3 rockDark = vec3(0.075, 0.080, 0.092);
  vec3 rockLight = vec3(0.220, 0.215, 0.225);
  vec3 rockWarm = vec3(0.240, 0.200, 0.160);
  vec3 rockCol = mix(rockDark, rockLight, clamp(0.45 + 0.35 * strata + 0.25 * (micro - 0.5), 0.0, 1.0));
  float talus = (1.0 - smoothstep(0.18, 0.52, steep)) * smoothstep(0.5, 5.5, pos.y) * fbm4(pos.xz * 0.22 + vec2(3.1, 8.7));
  rockCol = mix(rockCol, rockWarm * (0.75 + 0.4 * micro), clamp(talus * 0.75, 0.0, 0.75));
  // Wet shoreline rock darkening near lake level
  rockCol *= mix(0.42, 1.0, smoothstep(0.0, 0.85, pos.y));

  // Sub-alpine forest & meadow mantle on lower & mid slopes
  float treeline = 6.2 + vnoise(pos.xz * 0.14) * 2.2 - snow * 1.1;
  float forestMask = (1.0 - smoothstep(treeline - 1.8, treeline + 1.2, pos.y)) * (1.0 - smoothstep(0.32, 0.56, steep));
  forestMask *= smoothstep(0.25, 0.9, pos.y);

  // Conifer + seasonal broadleaf patches
  float canopy = vnoise(pos.xz * 2.4);
  float patchN = fbm4(pos.xz * 0.16);
  vec3 pineCol = vec3(0.032, 0.068, 0.042) * (0.72 + 0.55 * canopy);
  vec3 summerLeaf = mix(vec3(0.065, 0.135, 0.045), vec3(0.165, 0.275, 0.068), uFresh * 0.75) * (0.75 + 0.5 * canopy);
  vec3 autPick = vnoise(pos.xz * 0.42) < 0.38 ? vec3(0.38, 0.065, 0.025) :
                 (vnoise(pos.xz * 0.42 + 9.1) < 0.6 ? vec3(0.55, 0.21, 0.025) : vec3(0.62, 0.42, 0.045));
  vec3 broadLeaf = mix(summerLeaf, autPick * (0.75 + 0.5 * canopy), smoothstep(0.15, 0.85, autumn + (patchN - 0.5) * 0.35));
  if (blossom > 0.01 && vnoise(pos.xz * 0.6 + 3.3) > 0.74) {
    broadLeaf = mix(broadLeaf, vec3(0.75, 0.44, 0.52), blossom * 0.85);
  }
  vec3 bareTwig = mix(vec3(0.095, 0.082, 0.072), vec3(0.36, 0.38, 0.44), snow * 0.65);
  vec3 broadCol = mix(bareTwig, broadLeaf, smoothstep(0.15, 0.85, leaves));
  vec3 forestCol = mix(pineCol, broadCol, smoothstep(0.46, 0.64, patchN));

  vec3 alb = mix(rockCol, forestCol, forestMask);

  // Alpine glacial snowfields & seasonal snow cover (sticks on flatter ledges & couloirs, slides off sheer cliffs)
  float snowLine = mix(8.2, 0.45, snow) + (fbm4(pos.xz * 0.18) - 0.5) * 2.2;
  float slopeHold = 1.0 - smoothstep(0.24, 0.46, steep + (micro - 0.5) * 0.14);
  float couloirSnow = (1.0 - smoothstep(-0.35, 0.15, pos.y - hAvg)) * 0.45 * smoothstep(2.0, 5.5, pos.y);
  float snowCover = clamp((smoothstep(snowLine - 1.2, snowLine + 1.8, pos.y) + couloirSnow) * slopeHold, 0.0, 1.0);
  // Subtle wind-swept snow streaks on ridges
  snowCover = clamp(snowCover * (0.85 + 0.25 * micro), 0.0, 1.0);
  vec3 snowCol = vec3(0.82, 0.86, 0.93);
  alb = mix(alb, snowCol, snowCover);

  // Subtle strata perturbation + clean Y clamp so reconstructed normal never collapses to black at steep ridges
  N = normalize(N + vec3(0.0, strata * 0.045 * (1.0 - snowCover) * (1.0 - forestMask), 0.0));
  N = normalize(vec3(N.x, max(0.22, N.y), N.z));

  // East (sunrise, front-left) and West (sunset, front-right) horizon occlusion angles
  float hEast = clamp(atan(max(0.0, maxTanE)) / 1.05, 0.0, 1.0);
  float hWest = clamp(atan(max(0.0, maxTanW)) / 1.05, 0.0, 1.0);

  float depthEnc = clamp(log2(1.0 + t) / 7.0, 0.0, 1.0);
  vec3 albSrgb = pow(max(alb, 0.0), vec3(1.0 / 2.2));

  outAlb = vec4(albSrgb, cov);
  outNormDepth = vec4(N.x * 0.5 + 0.5, N.z * 0.5 + 0.5, depthEnc, steep);
  outAux = vec4(hEast, hWest, cavity, snowCover);
}
`;

  // ---- Part B: Seasonal Near-Shore Treeline & Cabin ----
  function makeTree(rnd, kind, x, base, h) {
    const wScale = kind === 'conifer' ? (0.28 + rnd() * 0.22) : (0.68 * (0.82 + rnd() * 0.36));
    return {
      kind, x, base, h,
      w: h * wScale,
      seed: (rnd() * 1e9) | 0,
      v: rnd(), turn: rnd(), drop: rnd(),
      bloom: kind !== 'conifer' && rnd() < 0.24,
      bloomCol: rnd() < 0.6 ? [246, 188, 208] : [250, 245, 240],
      autumnCol: AUTUMN[(rnd() * AUTUMN.length) | 0]
    };
  }

  function leafColor(t, fol) {
    let c = W.mix([36, 72, 32], [76, 114, 44], t.v);
    c = W.mix(c, [126, 174, 76], fol.fresh * 0.72);
    c = W.mix(c, t.autumnCol, W.smooth(t.turn * 0.45, t.turn * 0.45 + 0.55, fol.autumn));
    if (t.bloom) c = W.mix(c, t.bloomCol, fol.blossom);
    return c;
  }

  const leafAmount = (t, fol) => W.smooth(t.drop * 0.35, t.drop * 0.35 + 0.65, fol.leaves);

  function groundColor(fol) {
    let g = W.mix([74, 108, 46], [108, 152, 66], fol.fresh);
    g = W.mix(g, [126, 106, 58], fol.autumn * 0.8);
    return W.mix(g, [226, 234, 246], fol.snow);
  }

  // Paint a faceted or scalloped snow patch pillow on exposed boughs.
  function drawSnowClump(c, cx, cy, rx, ry, leanAng, alpha) {
    c.save();
    c.translate(cx, cy);
    c.rotate(leanAng);
    c.fillStyle = W.rgb([166, 184, 212], alpha * 0.85);
    c.beginPath();
    c.ellipse(0, ry * 0.25, rx * 0.96, ry * 0.85, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = W.rgb([232, 240, 250], alpha);
    c.beginPath();
    c.ellipse(-rx * 0.14, -ry * 0.12, rx * 0.78, ry * 0.72, 0, 0, Math.PI * 2);
    c.ellipse(rx * 0.22, 0, rx * 0.65, ry * 0.62, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  function drawConifer(c, t, fol, u, shadeScale = 1) {
    const { x, base, h, w } = t;
    const baseCol = W.scale(W.mix([18, 38, 27], [34, 58, 42], t.v), shadeScale);
    const rnd = W.rng(t.seed), lite = W.scale(baseCol, 1.58), coreCol = W.scale(baseCol, 0.56);
    const top = base - h;
    const lean = (rnd() - 0.5) * 0.055 * h;
    const spirePow = 0.72 + rnd() * 0.42;
    const wavePh = rnd() * 6.283;
    const crownStart = top + h * (0.015 + rnd() * 0.02);
    const crownEnd = base - h * (0.04 + rnd() * 0.09);
    const xAt = y => {
      const k = W.clamp((base - y) / h, 0, 1);
      return x + lean * k * k;
    };

    // Tapered trunk
    c.fillStyle = '#241a14';
    c.beginPath();
    c.moveTo(x - w * 0.032, base);
    c.lineTo(x + w * 0.032, base);
    c.lineTo(x + lean + w * 0.008, top + h * 0.08);
    c.lineTo(x + lean - w * 0.008, top + h * 0.08);
    c.closePath();
    c.fill();

    // Inner dark spruce core so tree feels dense cleanly without flat gaps between boughs
    c.fillStyle = W.rgb(coreCol, 0.92);
    c.beginPath();
    c.moveTo(xAt(crownStart), crownStart);
    const coreSteps = 10;
    for (let i = 1; i <= coreSteps; i++) {
      const k = i / coreSteps, y = W.lerp(crownStart, crownEnd, k);
      const cw = w * 0.22 * Math.pow(k, spirePow) * (0.8 + 0.35 * rnd());
      c.lineTo(xAt(y) + cw, y);
    }
    for (let i = coreSteps; i >= 1; i--) {
      const k = i / coreSteps, y = W.lerp(crownStart, crownEnd, k);
      const cw = w * 0.22 * Math.pow(k, spirePow) * (0.8 + 0.35 * rnd());
      c.lineTo(xAt(y) - cw, y);
    }
    c.closePath();
    c.fill();

    const snowPads = [];

    // Walk left and right flanks independently with randomized vertical intervals & occasional broken notches
    for (const sd of [-1, 1]) {
      let y = crownStart + rnd() * 3.5 * u;
      while (y < crownEnd) {
        const step = (2.6 + rnd() * 4.0) * u * (0.75 + 0.45 * Math.min(1, h / (80 * u)));
        if (rnd() < 0.14) { y += step; continue; } // irregular gap / wind-broken notch
        const k = W.clamp((y - crownStart) / Math.max(1, crownEnd - crownStart), 0.02, 1);
        const wave = 1 + 0.16 * Math.sin(k * 7.2 + wavePh + sd * 1.1);
        const bw = w * 0.52 * Math.pow(k, spirePow) * wave * (0.68 + rnd() * 0.56) + 1.2 * u;
        const tx = xAt(y);
        const droop = bw * (0.24 + rnd() * 0.24);
        const tipX = tx + sd * bw, tipY = y + droop;
        const padH = step * (1.25 + rnd() * 0.75);

        // Irregular organic drooping bough cluster (never a smooth rib!)
        const shade = (0.70 + rnd() * 0.48) * (sd < 0 ? 1.04 : 0.90);
        c.fillStyle = W.rgb(W.scale(baseCol, shade));
        c.beginPath();
        c.moveTo(tx - sd * u, y - padH * 0.25);
        c.quadraticCurveTo(tx + sd * bw * 0.42, y - padH * 0.18 + droop * 0.15, tipX, tipY);
        c.lineTo(tx + sd * bw * (0.78 + rnd() * 0.12), tipY + padH * (0.55 + rnd() * 0.35));
        c.lineTo(tx + sd * bw * (0.52 + rnd() * 0.14), y + droop * 0.65 + padH * (0.85 + rnd() * 0.4));
        c.lineTo(tx + sd * bw * (0.26 + rnd() * 0.12), y + padH * (0.95 + rnd() * 0.35));
        c.lineTo(tx - sd * u, y + padH * 0.75);
        c.closePath();
        c.fill();

        // Occasional secondary lower foliage frond for shaggy spruce depth
        if (bw > 4.5 * u && rnd() < 0.65) {
          const sx = tx + sd * bw * (0.34 + rnd() * 0.30);
          const sy = y + droop * 0.38;
          c.fillStyle = W.rgb(W.scale(baseCol, shade * 1.16));
          c.beginPath();
          c.moveTo(sx, sy);
          c.lineTo(sx + sd * bw * 0.32, sy + padH * 0.58);
          c.lineTo(sx - sd * bw * 0.08, sy + padH * 0.72);
          c.closePath();
          c.fill();
        }

        // Subtle sunlit upper rim dab on exposed outer boughs (broken up, not a solid line)
        if (rnd() < (sd < 0 ? 0.55 : 0.28)) {
          c.fillStyle = W.rgb(lite, 0.36);
          c.beginPath();
          c.ellipse(tx + sd * bw * 0.56, y + droop * 0.32, bw * 0.28, Math.max(0.8 * u, padH * 0.28), sd * 0.26, 0, 6.283);
          c.fill();
        }

        // Collect selective snow pillow candidates (avoiding uniform outlines on every tier!)
        if (fol.snow > 0.12 && bw > 3.2 * u && k < 0.94 && rnd() < 0.44) {
          snowPads.push([
            tx + sd * bw * (0.44 + rnd() * 0.22),
            y + droop * 0.28 - padH * 0.05,
            bw * (0.24 + rnd() * 0.18),
            Math.max(1.0 * u, padH * (0.30 + rnd() * 0.18)),
            sd * (0.22 + rnd() * 0.14),
            fol.snow * (sd < 0 ? 0.92 : 0.76) * (0.78 + rnd() * 0.22)
          ]);
        }

        y += step;
      }
    }

    // Center-front foliage tufts bridging left and right silhouettes
    let fy = crownStart + 4 * u;
    while (fy < crownEnd - 3 * u) {
      const k = W.clamp((fy - crownStart) / Math.max(1, crownEnd - crownStart), 0.05, 1);
      const cw = w * 0.24 * Math.pow(k, spirePow) * (0.65 + rnd() * 0.55);
      const fx = xAt(fy) + (rnd() - 0.5) * cw * 0.7;
      const fh = (2.8 + rnd() * 3.4) * u;
      c.fillStyle = W.rgb(W.scale(baseCol, 0.85 + rnd() * 0.38));
      c.beginPath();
      c.moveTo(fx, fy - fh * 0.4);
      c.lineTo(fx + cw * 0.8, fy + fh);
      c.lineTo(fx - cw * 0.7, fy + fh * 0.9);
      c.closePath();
      c.fill();
      if (fol.snow > 0.14 && rnd() < 0.34) {
        snowPads.push([fx, fy + fh * 0.1, cw * 0.48, fh * 0.38, (rnd() - 0.5) * 0.25, fol.snow * 0.86]);
      }
      fy += (4.5 + rnd() * 5.8) * u;
    }

    // Paint clumpy top snow cushions last so they sit naturally atop selected dark fronds
    for (const [sx, sy, srx, sry, ang, sa] of snowPads) {
      drawSnowClump(c, sx, sy, srx, sry, ang, sa);
    }
  }

  function drawDeciduous(c, t, fol, depth, u, quality = W.S.quality) {
    const rnd = W.rng(t.seed), tips = [], birch = t.kind === 'birch';
    const bark = birch ? '#dbd6ca' : '#3a2d24';
    const lk = leafAmount(t, fol);
    c.strokeStyle = bark;
    c.lineCap = 'round';
    const lean = t.lean !== undefined ? t.lean : (t.v - 0.5) * 0.22;
    const branch = (x, y, a, len, wd, d) => {
      const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
      c.lineWidth = Math.max(0.55, wd);
      c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke();
      // Subtle winter snow resting strictly along upper side of angled bare boughs (never floating rects)
      if (fol.snow > 0.25 && lk < 0.3 && wd > 1.0 * u && Math.abs(Math.sin(a)) < 0.72) {
        c.strokeStyle = W.rgb([234, 241, 250], fol.snow * 0.72);
        c.lineWidth = Math.max(0.55, wd * 0.42);
        c.beginPath(); c.moveTo(x, y - wd * 0.38); c.lineTo(x2, y2 - wd * 0.38); c.stroke();
        c.strokeStyle = bark;
      }
      if (birch && wd > 2.2) {
        c.strokeStyle = '#292420';
        c.lineWidth = Math.max(0.6, wd * 0.25);
        for (let k = 0.15; k < 1; k += 0.18 + rnd() * 0.15) {
          const mx = x + (x2 - x) * k, my = y + (y2 - y) * k;
          c.beginPath(); c.moveTo(mx - wd * 0.4, my); c.lineTo(mx + wd * (rnd() - 0.2) * 0.5, my + 0.5); c.stroke();
        }
        c.strokeStyle = bark;
      }
      if (d > 0) {
        if (d <= depth - 2) tips.push([x2, y2]);
        const n = 2 + (rnd() < 0.45 ? 1 : 0);
        for (let i = 0; i < n; i++) {
          branch(x2, y2, a + (rnd() - 0.5) * 1.1, len * (0.6 + rnd() * 0.18), wd * 0.56, d - 1);
        }
      } else tips.push([x2, y2]);
    };
    branch(t.x, t.base, -Math.PI / 2 + lean, t.h * 0.36, t.w * 0.056, depth);
    if (lk <= 0.02) return;
    const col = leafColor(t, fol), R0 = t.w * (depth >= 4 ? 0.095 : 0.17);
    const q = quality === 'low' ? 0.55 : 1;
    const cx = t.x, cy = t.base - t.h * 0.65;
    const passes = [[0.48, 1.06, 0.30, 0.22, 0.94], [0.84, 0.96, 0, 0, 0.92], [1.22, 0.64, -0.26, -0.30, 0.85]];
    for (const [bri, sz, ox, oy, al] of passes) {
      c.globalAlpha = al;
      for (const [x, y] of tips) {
        if (rnd() > lk * 1.05) continue;
        const R = R0 * (0.65 + rnd() * 0.58) * sz;
        const dot = Math.max(0.70 * u, R * (depth >= 4 ? 0.145 : 0.20));
        const facing = W.clamp(0.85 + ((cx - x) * 0.4 + (cy - y)) / (t.h * 0.9), 0.7, 1.25);
        const n = Math.round(W.clamp(R * R / (dot * dot) * 0.46, depth >= 4 ? 10 : 6, 48) * q);
        for (let i = 0; i < n; i++) {
          const a = rnd() * 6.283, r = Math.sqrt(rnd()) * R;
          const lx = x + ox * R + Math.cos(a) * r, ly = y + oy * R + Math.sin(a) * r * 0.82;
          const rot = rnd() * 3.14;
          c.fillStyle = W.rgb(W.scale(col, bri * facing * (0.86 + rnd() * 0.26)));
          c.beginPath();
          c.ellipse(lx, ly, dot * (0.70 + rnd() * 0.55), dot * (0.45 + rnd() * 0.42), rot, 0, 6.283);
          c.fill();
        }
      }
    }
    c.globalAlpha = 1;
  }

  async function buildShoreTextures(gen, fol, layout = W.L, isStale = null) {
    const GL = W.GL;
    const { w, h, aboveH } = layout, u = h / 1080;
    const seed = layout.seed !== undefined ? layout.seed : W.S.seed;
    const quality = layout.quality || W.S.quality;
    const aspectScale = Math.max(1, layout.aspect / 1.78);
    const cabNorm = layout.aspect > 2.3 ? 0.72 : 0.68;
    const passNorm = layout.aspect > 2.3 ? 0.50 : 0.45;
    const sw = Math.ceil(w * (1 + 2 * M_SHORE));
    const sh = Math.ceil(aboveH * 0.34);
    const padX = Math.round(w * M_SHORE);
    const rnd = W.rng(seed + 211);

    const cv = W.makeCanvas(sw, sh), c = cv.getContext('2d');
    const emCv = W.makeCanvas(sw, sh), ec = emCv.getContext('2d');
    try {
      // Multi-contour lakeshore line: pronounced flank banks, right headland under cabin, gentle cove & irregularity
      const shoreY = x => {
        const f = (x - padX) / w;
        const cape = Math.exp(-Math.pow((f - cabNorm) / 0.13, 2)) * 12 * u;
        const leftPen = Math.exp(-Math.pow((f - 0.18) / 0.14, 2)) * 9 * u;
        const flank = (Math.pow(W.clamp((0.26 - f) * 2.4, 0, 1), 1.4) + Math.pow(W.clamp((f - 0.77) * 2.4, 0, 1), 1.4)) * 16 * u;
        const wave = Math.sin(f * 17 * aspectScale + seed) * 3.2 * u + Math.sin(f * 41 * aspectScale + seed * 1.9) * 1.6 * u;
        return sh - (4.5 * u + cape + leftPen + flank + wave);
      };

      // Mist-softened back distant treeline silhouette behind the shoreline so forest has layered depth
      const backTone = W.mix([26, 44, 38], [52, 68, 86], fol.snow * 0.55);
      c.fillStyle = W.rgb(backTone, 0.78);
      c.beginPath();
      c.moveTo(0, sh);
      for (let x = 0; x <= sw; x += Math.max(4, Math.round(7 * u))) {
        const f = (x - padX) / w;
        const passClear = Math.exp(-Math.pow((f - passNorm) / 0.11, 2));
        const spireH = sh * (0.20 + 0.14 * (1 - passClear)) * (0.68 + 0.32 * Math.sin(f * 23 * aspectScale + seed));
        const jagged = (0.5 + 0.5 * Math.sin(x * 0.055 / u + seed)) * 8 * u + (0.5 + 0.5 * Math.sin(x * 0.14 / u)) * 5 * u;
        c.lineTo(x, shoreY(x) - spireH * (1 - passClear * 0.68) - jagged * (1 - passClear * 0.6));
      }
      c.lineTo(sw, sh);
      c.closePath();
      c.fill();

      // Paint contoured shoreline ground & damp stone/snow rim
      const gCol = groundColor(fol);
      c.beginPath();
      c.moveTo(0, sh);
      for (let x = 0; x <= sw; x += Math.max(3, Math.round(6 * u))) c.lineTo(x, shoreY(x));
      c.lineTo(sw, sh);
      c.closePath();
      const sGrad = c.createLinearGradient(0, sh - 32 * u, 0, sh);
      sGrad.addColorStop(0, W.rgb(gCol));
      sGrad.addColorStop(1, W.rgb(W.scale(gCol, 0.56)));
      c.fillStyle = sGrad;
      c.fill();

      // Shaded shoreline lip & small anchored shore rocks
      c.strokeStyle = W.rgb(W.mix([38, 42, 46], [135, 152, 178], fol.snow * 0.55), 0.72);
      c.lineWidth = 2.2 * u;
      c.beginPath();
      for (let x = 0; x <= sw; x += Math.max(3, Math.round(6 * u))) {
        const y = shoreY(x) + 0.8 * u;
        if (x === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.stroke();

      const rockCount = Math.round(32 * aspectScale);
      for (let i = 0; i < rockCount; i++) {
        const rx = rnd() * sw, ry = shoreY(rx) + (1.5 + rnd() * 4.5) * u, rr = (3.5 + rnd() * 7.5) * u;
        c.fillStyle = W.rgb([78, 76, 75]);
        c.beginPath();
        c.moveTo(rx - rr, ry);
        c.lineTo(rx - rr * 0.5, ry - rr * 0.45);
        c.lineTo(rx + rr * 0.25, ry - rr * 0.52);
        c.lineTo(rx + rr * 0.9, ry - rr * 0.12);
        c.lineTo(rx + rr, ry + 1.5 * u);
        c.closePath();
        c.fill();
        if (fol.snow > 0.2) {
          drawSnowClump(c, rx - rr * 0.1, ry - rr * 0.42, rr * 0.65, rr * 0.18, -0.05, fol.snow * 0.9);
        }
      }

      // Cabin anchored cleanly on the wooded right promontory
      const cabX = padX + w * cabNorm;
      const cabY = shoreY(cabX) + 2.0 * u;
      const cw = 42 * u, ch = 23 * u;
      const nextCabinInfo = {
        xNorm: (cabX - padX) / w,
        chimneyXNorm: (cabX + cw * 0.265 - padX) / w,
        chimneyYNorm: (1 - (cabY - ch * 1.76) / sh) * 0.34,
        chimneyX: cabX + cw * 0.25,
        chimneyY: cabY - ch * 1.72,
        sw, sh, padX, u
      };

      // Staggered back & mid groves clustered organically (varied depth, openings, width/height mix)
      const trees = [];
      const clearHalf = 0.065 / Math.sqrt(aspectScale);
      for (let x = -18 * u; x < sw + 18 * u; x += (5.2 + rnd() * 11.5) * u) {
        const f = (x - padX) / w;
        if (Math.abs(x - cabX) < 42 * u) continue;
        // Natural central meadow clearing framing the alpine pass & reflections
        if (Math.abs(f - passNorm) < clearHalf && rnd() < 0.78) continue;
        // Organic grove density modulation
        const groveMod = 0.55 + 0.45 * Math.sin(f * 13 * aspectScale + seed * 0.7);
        if (rnd() > groveMod) continue;

        const backRow = rnd() < 0.44;
        const r = rnd();
        const kind = r < 0.58 ? 'conifer' : r < 0.72 ? 'birch' : 'broad';
        const flankScale = 0.80 + 0.42 * Math.min(1, Math.abs(f - passNorm) * 2.1 * aspectScale);
        const depthScale = backRow ? 0.76 + rnd() * 0.28 : 0.90 + rnd() * 0.35;
        const th = sh * (0.24 + rnd() * 0.46) * flankScale * depthScale;
        const baseY = shoreY(x) + (backRow ? -(2.0 + rnd() * 6.5) : (0.5 + rnd() * 3.0)) * u;
        trees.push(Object.assign(makeTree(rnd, kind, x, baseY, th), { backRow }));
      }
      trees.sort((a, b) => a.base - b.base || a.h - b.h);

      for (let i = 0; i < trees.length; i++) {
        const tr = trees[i];
        if (tr.kind === 'conifer') drawConifer(c, tr, fol, u, tr.backRow ? 0.76 : 0.94);
        else drawDeciduous(c, tr, fol, 3, u, quality);
        if ((i & 7) === 7) await checkStep(gen, isStale);
      }

      // ---- Architectural Rustic Log Cabin ----
      const wx0 = cabX - cw * 0.5, wx1 = cabX + cw * 0.5, wyTop = cabY - ch;
      // Stone plinth base + side snowdrift
      c.fillStyle = '#3f3d3b';
      c.fillRect(wx0 - 1.5 * u, cabY - 2.5 * u, cw + 3 * u, 4.5 * u);
      if (fol.snow > 0.15) {
        drawSnowClump(c, cabX - cw * 0.34, cabY + 0.8 * u, cw * 0.26, 2.4 * u, -0.06, fol.snow * 0.9);
        drawSnowClump(c, cabX + cw * 0.34, cabY + 0.8 * u, cw * 0.24, 2.2 * u, 0.06, fol.snow * 0.9);
      }

      // Dark weathered timber walls
      c.fillStyle = '#473021';
      c.fillRect(wx0, wyTop, cw, ch - 1.5 * u);
      c.fillStyle = '#322015';
      c.fillRect(wx0, wyTop, 2.5 * u, ch - 1.5 * u);
      c.fillRect(wx1 - 2.5 * u, wyTop, 2.5 * u, ch - 1.5 * u);
      c.strokeStyle = 'rgba(20,11,6,0.68)';
      c.lineWidth = Math.max(0.8, u);
      for (let k = 1; k < 6; k++) {
        const ly = wyTop + (ch - 1.5 * u) * k / 6;
        c.beginPath(); c.moveTo(wx0, ly); c.lineTo(wx1, ly); c.stroke();
      }
      // Deep eave overhang shadow cast across top of walls
      const ovGrad = c.createLinearGradient(0, wyTop, 0, wyTop + 5.5 * u);
      ovGrad.addColorStop(0, 'rgba(10,7,5,0.78)');
      ovGrad.addColorStop(1, 'rgba(10,7,5,0)');
      c.fillStyle = ovGrad;
      c.fillRect(wx0, wyTop, cw, 5.5 * u);

      // Stone chimney tucked behind ridge
      c.fillStyle = '#53504e';
      c.fillRect(cabX + cw * 0.20, cabY - ch * 1.76, cw * 0.13, ch * 0.72);
      if (fol.snow > 0.2) {
        c.fillStyle = W.rgb([224, 232, 244], fol.snow * 0.95);
        c.fillRect(cabX + cw * 0.19, cabY - ch * 1.79, cw * 0.15, 1.8 * u);
      }

      // Overhanging pitched timber roof + sculpted winter snow cap (stays shaded/unlit by windows)
      c.fillStyle = '#251c17';
      c.beginPath();
      c.moveTo(cabX - cw * 0.65, wyTop + 1.5 * u);
      c.lineTo(cabX, cabY - ch * 1.74);
      c.lineTo(cabX + cw * 0.65, wyTop + 1.5 * u);
      c.lineTo(cabX + cw * 0.59, wyTop + 2.8 * u);
      c.lineTo(cabX, cabY - ch * 1.62);
      c.lineTo(cabX - cw * 0.59, wyTop + 2.8 * u);
      c.closePath();
      c.fill();

      c.fillStyle = W.rgb(W.mix([54, 42, 36], [220, 230, 244], fol.snow));
      c.beginPath();
      c.moveTo(cabX - cw * 0.64, wyTop + 0.8 * u);
      c.lineTo(cabX, cabY - ch * 1.72);
      c.lineTo(cabX + cw * 0.64, wyTop + 0.8 * u);
      c.closePath();
      c.fill();

      // Recessed timber plank door & crisp 4-pane window frames
      c.fillStyle = '#1d140f';
      c.fillRect(cabX - cw * 0.065, cabY - ch * 0.68, cw * 0.13, ch * 0.60);
      const winW = cw * 0.19, winH = ch * 0.30, winY = cabY - ch * 0.62;
      const winXs = [cabX - cw * 0.32, cabX + cw * 0.13];
      for (const wx of winXs) {
        c.fillStyle = '#18110c';
        c.fillRect(wx - 0.8 * u, winY - 0.8 * u, winW + 1.6 * u, winH + 1.6 * u);
        c.fillStyle = '#2b323d';
        c.fillRect(wx, winY, winW, winH);
        // Dark 4-pane mullions
        c.fillStyle = '#18110c';
        c.fillRect(wx + winW * 0.5 - 0.6 * u, winY, 1.2 * u, winH);
        c.fillRect(wx, winY + winH * 0.5 - 0.6 * u, winW, 1.2 * u);
      }

      // Emissive map strictly confined to recessed window glass sub-panes + subtle localized porch/snow spill below windows
      for (const wx of winXs) {
        const pw = (winW - 1.4 * u) * 0.5, ph = (winH - 1.4 * u) * 0.5;
        ec.fillStyle = 'rgba(255,212,126,1)';
        ec.fillRect(wx, winY, pw, ph);
        ec.fillRect(wx + pw + 1.4 * u, winY, pw, ph);
        ec.fillRect(wx, winY + ph + 1.4 * u, pw, ph);
        ec.fillRect(wx + pw + 1.4 * u, winY + ph + 1.4 * u, pw, ph);

        // Tight downward warm spill ONLY on sill/porch snow below window top (never washing roof or upper wall!)
        ec.save();
        ec.beginPath();
        ec.rect(wx - cw * 0.25, winY + winH * 0.35, winW + cw * 0.50, ch * 1.0);
        ec.clip();
        const cx = wx + winW * 0.5, cy = winY + winH * 0.85, rSpill = cw * 0.34;
        const gr = ec.createRadialGradient(cx, cy, 0, cx, cy, rSpill);
        gr.addColorStop(0, 'rgba(255,175,85,0.14)');
        gr.addColorStop(0.55, 'rgba(255,140,55,0.05)');
        gr.addColorStop(1, 'rgba(255,120,40,0)');
        ec.fillStyle = gr;
        ec.fillRect(cx - rSpill, cy - rSpill, rSpill * 2, rSpill * 2);
        ec.restore();
      }

      await checkStep(gen, isStale);
      const gl = GL.ctx();
      const nextShoreTex = GL.uploadCanvas(cv, gl.LINEAR, gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE);
      let nextShoreEmitTex = null;
      try {
        nextShoreEmitTex = uploadEmissionCrop(GL, gl, emCv);
      } catch (err) {
        GL.freeTex(nextShoreTex);
        throw err;
      }
      return { shoreTex: nextShoreTex, shoreEmitTex: nextShoreEmitTex, cabinInfo: nextCabinInfo };
    } finally {
      cv.width = cv.height = 0;
      emCv.width = emCv.height = 0;
    }
  }

  // ---- Part C: Foreground Framing Bank Texture ----
  async function buildForegroundTexture(gen, fol, layout = W.L, isStale = null) {
    const GL = W.GL;
    const { w, h } = layout, u = h / 1080;
    const seed = layout.seed !== undefined ? layout.seed : W.S.seed;
    const quality = layout.quality || W.S.quality;
    const fw = Math.ceil(w * (1 + 2 * M_FG)), fh = h;
    const px = Math.round(w * M_FG);
    const rnd = W.rng(seed + 317);

    const cv = W.makeCanvas(fw, fh), c = cv.getContext('2d');
    try {
      const bankLeftW = Math.min(w * 0.29, h * 0.56);
      const bankRightW = Math.min(w * 0.30, h * 0.58);
      const leftEnd = bankLeftW + px, rightStart = px + w - bankRightW;
      const evalBankY = (side, x) => {
        if (side === 0) {
          const t = W.clamp(x / leftEnd, 0, 1);
          const rough = Math.sin(t * 13 + seed) * 6 * u + Math.sin(t * 31 + seed * 2) * 2.5 * u;
          return W.lerp(h * 0.835, h + 6, Math.pow(t, 1.32)) + rough * (1 - t * 0.35);
        }
        const t = W.clamp((fw - x) / (fw - rightStart), 0, 1);
        const rough = Math.sin(t * 14 + seed + 2.7) * 6.5 * u + Math.sin(t * 29 + seed * 1.7) * 2.5 * u;
        return W.lerp(h * 0.815, h + 6, Math.pow(t, 1.32)) + rough * (1 - t * 0.35);
      };

      const buildBankPoly = (side, x0, x1) => {
        const pts = [[x0, fh + 6]];
        const steps = 32;
        for (let i = 0; i <= steps; i++) {
          const x = W.lerp(x0, x1, i / steps);
          pts.push([x, evalBankY(side, x)]);
        }
        pts.push([x1, fh + 6]);
        return pts;
      };
      const banks = [
        { side: 0, x0: 0, x1: leftEnd, pts: buildBankPoly(0, 0, leftEnd) },
        { side: 1, x0: rightStart, x1: fw, pts: buildBankPoly(1, rightStart, fw) }
      ];

      const gCol = groundColor(fol);
      for (const b of banks) {
        c.beginPath();
        b.pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
        c.closePath();
        const gr = c.createLinearGradient(0, h * 0.81, 0, h + 6);
        gr.addColorStop(0, W.rgb(gCol));
        gr.addColorStop(1, W.rgb(W.scale(gCol, 0.52)));
        c.fillStyle = gr;
        c.fill();
      }

      // Glacial foreground angular rocks strictly embedded into the sloped earth bank (never floating over water!)
      for (let i = 0; i < 8; i++) {
        const side = rnd() < 0.5 ? 0 : 1;
        const rx = side === 0
          ? W.lerp(px * 0.25, leftEnd - 28 * u, rnd())
          : W.lerp(rightStart + 28 * u, fw - px * 0.25, rnd());
        const by = evalBankY(side, rx);
        const rr = (12 + rnd() * 20) * u;
        const ry = by + Math.max(7 * u, rr * 0.42) + rnd() * 14 * u;
        if (ry > h - 2 * u) continue;

        // Contact AO shadow nestled underneath rock in turf
        c.fillStyle = 'rgba(10,14,10,0.45)';
        c.beginPath();
        c.ellipse(rx + rr * 0.08, ry + rr * 0.28, rr * 1.05, rr * 0.30, 0, 0, 6.283);
        c.fill();

        // Irregular angular 8-vertex boulder outline
        const pts = [];
        for (let k = 0; k < 8; k++) {
          const ang = -Math.PI + (k / 7) * Math.PI * 1.15 - 0.1;
          const rad = rr * (0.76 + rnd() * 0.34);
          pts.push([rx + Math.cos(ang) * rad, ry + Math.sin(ang) * rad * 0.58]);
        }
        pts.push([rx + rr * 0.92, ry + rr * 0.22], [rx - rr * 0.88, ry + rr * 0.24]);
        c.fillStyle = '#53514e';
        c.beginPath();
        pts.forEach(([vx, vy], idx) => (idx ? c.lineTo(vx, vy) : c.moveTo(vx, vy)));
        c.closePath();
        c.fill();

        // Lit upper rock facet & shaded bevel
        c.fillStyle = '#73706c';
        c.beginPath();
        c.moveTo(pts[1][0], pts[1][1]);
        c.lineTo(pts[2][0], pts[2][1]);
        c.lineTo(pts[4][0], pts[4][1]);
        c.lineTo(rx - rr * 0.1, ry - rr * 0.05);
        c.closePath();
        c.fill();

        if (fol.snow > 0.2) {
          drawSnowClump(c, rx - rr * 0.05, ry - rr * 0.34, rr * 0.62, rr * 0.20, (rnd() - 0.5) * 0.12, fol.snow * 0.92);
        }
      }

      // Clumped natural reeds, curved sedge blades & selective cattails anchored strictly on bank edge
      const reedCols = [
        W.mix([64, 102, 46], [134, 108, 62], Math.max(fol.autumn, fol.snow)),
        W.mix([82, 118, 54], [148, 120, 72], Math.max(fol.autumn, fol.snow)),
        W.mix([52, 86, 38], [116, 94, 54], Math.max(fol.autumn, fol.snow))
      ];
      const clumps = [
        [0, leftEnd - 85 * u], [0, leftEnd - 44 * u], [0, leftEnd - 18 * u],
        [1, rightStart + 18 * u], [1, rightStart + 46 * u], [1, rightStart + 88 * u]
      ];
      for (const [side, cx] of clumps) {
        const stems = 6 + (rnd() * 5 | 0);
        for (let i = 0; i < stems; i++) {
          const rx = cx + (rnd() - 0.5) * 24 * u;
          const by = evalBankY(side, rx) + (3 + rnd() * 14) * u;
          const rh = (30 + rnd() * 62) * u;
          const arch = (rnd() - 0.5) * 0.42 + (side === 0 ? 0.08 : -0.08);
          const tipX = rx + Math.sin(arch) * rh;
          const tipY = by - Math.cos(arch) * rh * (1 - fol.snow * 0.35);
          c.strokeStyle = W.rgb(reedCols[(rnd() * 3 | 0)]);
          c.lineWidth = (1.1 + rnd() * 1.3) * u;
          c.beginPath();
          c.moveTo(rx, by + 6 * u);
          c.quadraticCurveTo(rx + Math.sin(arch) * rh * 0.28, (by + tipY) * 0.52, tipX, tipY);
          c.stroke();

          // Slender cattail spike with projecting tip (~24% of clump stems)
          if (rnd() < 0.24 && rh > 46 * u && fol.snow < 0.65) {
            const spX = W.lerp(rx, tipX, 0.78), spY = W.lerp(by, tipY, 0.78);
            c.fillStyle = '#4e311e';
            c.beginPath();
            c.ellipse(spX, spY, (2.1 + rnd() * 0.7) * u, (6.5 + rnd() * 2.5) * u, arch * 0.7, 0, 6.283);
            c.fill();
          }
        }
      }

      // Natural layered turf tufts, arching blades & sparse subtle meadow wildflowers
      const bladeCount = quality === 'low' ? 1100 : 2500;
      const flowers = Math.max(fol.fresh, (1 - fol.autumn) * fol.leaves * 0.4) * (1 - fol.snow);
      for (let i = 0; i < bladeCount; i++) {
        const b = banks[rnd() < 0.48 ? 0 : 1];
        const rx = W.lerp(b.x0, b.x1, rnd());
        const by = evalBankY(b.side, rx) + Math.pow(rnd(), 0.75) * 62 * u;
        if (by > h + 4 * u) continue;
        const v = rnd();
        if (fol.snow > 0.55 && v > 0.32) continue;
        const bl = (6 + rnd() * 28) * u, ba = (rnd() - 0.5) * 0.72;
        let col = W.mix([44, 88, 34], [116, 160, 60], v);
        col = W.mix(col, [162, 136, 70], fol.autumn * 0.85 + fol.snow * 0.5);
        c.strokeStyle = W.rgb(W.scale(col, 0.68 + v * 0.46));
        c.lineWidth = (0.65 + v * 0.85) * u;
        const tx = rx + Math.sin(ba) * bl, ty = by - Math.cos(ba) * bl * (1 - fol.snow * 0.45);
        c.beginPath();
        c.moveTo(rx, by);
        c.quadraticCurveTo(rx + Math.sin(ba) * bl * 0.25, (by + ty) * 0.52, tx, ty);
        c.stroke();

        // Sparse delicate micro-petal sprays rather than uniform round polka-dots
        const f = rnd();
        if (f < flowers * 0.042 && i % 2 === 0) {
          const fc = ['#ebd858', '#f2f0e8', '#b896dc', '#e496b2'][(f * 1000 | 0) % 4];
          c.fillStyle = fc;
          for (let p = 0; p < 2; p++) {
            const ox = (rnd() - 0.5) * 2.6 * u, oy = (rnd() - 0.5) * 2.2 * u;
            c.beginPath();
            c.ellipse(tx + ox, ty + oy, (0.9 + rnd() * 0.65) * u, (0.7 + rnd() * 0.5) * u, rnd() * 3.14, 0, 6.283);
            c.fill();
          }
        }
        if ((i & 511) === 511) await checkStep(gen, isStale);
      }

      // Framing foreground trees tucked at extreme left/right edges so lake reflection stays wide open
      const edgeW = Math.min(w, h * 2.05);
      const fgTrees = [
        makeTree(rnd, 'conifer', px + edgeW * 0.015, evalBankY(0, px + edgeW * 0.015) + 8 * u, h * 0.44),
        Object.assign(makeTree(rnd, 'birch', px + edgeW * 0.066, evalBankY(0, px + edgeW * 0.066) + 9 * u, h * 0.47), { w: h * 0.21 }),
        Object.assign(makeTree(rnd, 'birch', px + edgeW * 0.104, evalBankY(0, px + edgeW * 0.104) + 9 * u, h * 0.36), { w: h * 0.18 }),
        makeTree(rnd, 'conifer', px + w - edgeW * 0.072, evalBankY(1, px + w - edgeW * 0.072) + 8 * u, h * 0.36),
        Object.assign(makeTree(rnd, 'broad', px + w - edgeW * 0.022, evalBankY(1, px + w - edgeW * 0.022) + 10 * u, h * 0.80), { lean: -0.10 })
      ];
      for (const t of fgTrees) {
        if (t.kind === 'conifer') drawConifer(c, t, fol, u, 1.0);
        else drawDeciduous(c, t, fol, 5, u, quality);
        await checkStep(gen, isStale);
      }

      return uploadForegroundPacked(GL, GL.ctx(), cv);
    } finally {
      cv.width = cv.height = 0;
    }
  }

  async function bakeTerrainGBuffer(gen, env, layout = W.L, isStale = null) {
    const GL = W.GL, gl = GL.ctx();
    const { w, aboveH, hzUv, aspect, focal } = layout;
    const seed = layout.seed !== undefined ? layout.seed : W.S.seed;
    const quality = layout.quality || W.S.quality;
    const scale = { high: 0.85, medium: 0.68, low: 0.52 }[quality] || 0.7;
    const bw = Math.max(64, Math.ceil(w * (1 + 2 * M_TERRAIN) * scale));
    const bh = Math.max(32, Math.ceil(aboveH * scale));

    const peaks = GL.makeFBO(bw, 1, gl.NEAREST);
    let nextGbuf = null;
    try {
      const prog = GL.program('terrainBake', FRAG_TERRAIN_BAKE);
      const fol = env.foliage;
      const stripH = quality === 'low' ? 64 : 48;
      const vals = {
        uSeed: seed,
        uAspect: aspect,
        uHzUv: hzUv,
        uMargin: M_TERRAIN,
        uFocal: focal,
        uFol: [fol.leaves, fol.autumn, fol.blossom, fol.snow],
        uFresh: fol.fresh,
        uFine: quality === 'low' ? 0 : 1,
        uFindPeaks: 1,
        uPeaks: GL.blackTex()
      };

      GL.drawQuad(prog, peaks, vals);
      const row = new Uint8Array(bw * 4);
      gl.readPixels(0, 0, bw, 1, gl.RGBA, gl.UNSIGNED_BYTE, row);
      if (gl.getError() !== gl.NO_ERROR || gl.isContextLost()) throw new Error('Terrain skyline readback failed');
      let maxPeak = 0;
      for (let x = 0; x < row.length; x += 4) maxPeak = Math.max(maxPeak, row[x]);
      const rows = Math.min(bh, Math.ceil(bh * maxPeak / 255) + 2);
      nextGbuf = GL.makeFBO(bw, rows, gl.LINEAR, gl.CLAMP_TO_EDGE, 3);
      nextGbuf.uvScale = bh / rows;
      const viewport = { ...nextGbuf, h: bh };
      vals.uFindPeaks = 0;
      vals.uPeaks = peaks.tex;
      for (let y0 = 0; y0 < rows; y0 += stripH) {
        const sh = Math.min(stripH, rows - y0);
        // Validate each strip synchronously so a failed draw never commits a damaged atlas
        // (the previous atlas stays live because stage() throws before commit()).
        GL.drainErrors();
        GL.drawQuad(prog, viewport, vals, [0, y0, bw, sh]);
        const err = gl.getError();
        if (err !== gl.NO_ERROR || gl.isContextLost()) {
          throw new Error(`Terrain bake strip ${y0} failed: 0x${(err || 0).toString(16)}`);
        }
        await checkStep(gen, isStale);
      }
      return nextGbuf;
    } catch (e) {
      GL.freeFBO(nextGbuf);
      throw e;
    } finally {
      GL.freeFBO(peaks);
    }
  }

  function discard(staged) {
    if (!staged) return;
    const GL = W.GL;
    if (staged.gbuf) GL.freeFBO(staged.gbuf);
    if (staged.shoreTex) GL.freeTex(staged.shoreTex);
    if (staged.shoreEmitTex) GL.freeTex(staged.shoreEmitTex);
    if (staged.fgTex) GL.freeTex(staged.fgTex);
  }

  async function stage(gen, env, layout = W.L, isStale = null) {
    const out = { folKey: env.foliage.key };
    try {
      if (isStale && isStale()) throw W.CANCELLED;
      out.gbuf = await bakeTerrainGBuffer(gen, env, layout, isStale);
      if (isStale && isStale()) throw W.CANCELLED;
      const sh = await buildShoreTextures(gen, env.foliage, layout, isStale);
      out.shoreTex = sh.shoreTex;
      out.shoreEmitTex = sh.shoreEmitTex;
      out.cabinInfo = sh.cabinInfo;
      if (isStale && isStale()) throw W.CANCELLED;
      out.fgTex = await buildForegroundTexture(gen, env.foliage, layout, isStale);
      if (isStale && isStale()) throw W.CANCELLED;
      return out;
    } catch (e) {
      discard(out);
      throw e;
    }
  }

  function commit(staged) {
    if (!staged) return;
    const GL = W.GL;
    if (gbufFBO) GL.freeFBO(gbufFBO);
    if (shoreTex) GL.freeTex(shoreTex);
    if (shoreEmitTex) GL.freeTex(shoreEmitTex);
    if (fgTex) GL.freeTex(fgTex);
    gbufFBO = staged.gbuf;
    shoreTex = staged.shoreTex;
    shoreEmitTex = staged.shoreEmitTex;
    fgTex = staged.fgTex;
    cabinInfo = staged.cabinInfo;
    folKey = staged.folKey;
    desiredFolKey = staged.folKey;
    targetFolKey = '';
    failedFolKey = '';
    seasonRetryAt = 0;
  }

  function resetGL() {
    seasonGen++;
    gbufFBO = null;
    shoreTex = null;
    shoreEmitTex = null;
    fgTex = null;
    folKey = '';
    targetFolKey = '';
    desiredFolKey = '';
    failedFolKey = '';
    seasonRetryAt = 0;
    rebaking = false;
  }

  async function init(gen, env) {
    commit(await stage(gen, env, W.L));
  }

  function updateSeason(env) {
    const nextKey = env.foliage.key;
    desiredFolKey = nextKey;
    if (nextKey === folKey) {
      if (rebaking) {
        seasonGen++;
        targetFolKey = '';
        rebaking = false;
      }
      return;
    }
    if (rebaking && nextKey === targetFolKey) return;
    if (W.building || W.GL.isLost()) return;
    if (nextKey === failedFolKey && performance.now() < seasonRetryAt) return;

    const mySeasonGen = ++seasonGen;
    const myBuildGen = W.buildGen;
    targetFolKey = nextKey;
    rebaking = true;
    (async () => {
      let staged = null;
      const isStale = () => myBuildGen !== W.buildGen || mySeasonGen !== seasonGen || desiredFolKey !== nextKey || W.building || W.GL.isLost();
      try {
        staged = await stage(myBuildGen, env, W.L, isStale);
        if (isStale()) {
          discard(staged);
          staged = null;
          return;
        }
        commit(staged);
        staged = null;
      } catch (e) {
        if (staged) discard(staged);
        if (e !== W.CANCELLED) {
          failedFolKey = nextKey;
          seasonRetryAt = performance.now() + 5000;
          console.error('Seasonal rebuild failed:', e);
        }
      } finally {
        if (mySeasonGen === seasonGen) {
          targetFolKey = '';
          rebaking = false;
        }
      }
    })();
  }

  const NO_RECT = [0, 0, 0, 0], ONE2 = [1, 1], NO_PACK = [2, 2, 1, 1];

  return {
    init,
    stage,
    commit,
    discard,
    resetGL,
    updateSeason,
    margins: { terrain: M_TERRAIN, shore: M_SHORE, fg: M_FG },
    textures: () => ({
      alb: gbufFBO ? gbufFBO.textures[0] : W.GL.blackTex(),
      terrainVScale: gbufFBO ? gbufFBO.uvScale : 1,
      normDepth: gbufFBO ? gbufFBO.textures[1] : W.GL.blackTex(),
      aux: gbufFBO ? gbufFBO.textures[2] : W.GL.blackTex(),
      shore: shoreTex || W.GL.blackTex(),
      shoreEmit: shoreEmitTex || W.GL.blackTex(),
      emitRect: shoreEmitTex ? shoreEmitTex.rect : NO_RECT,
      emitSize: shoreEmitTex ? shoreEmitTex.size : ONE2,
      fg: fgTex || W.GL.blackTex(),
      fgPack: fgTex ? fgTex.pack : NO_PACK
    }),
    cabin: () => cabinInfo
  };
})();
