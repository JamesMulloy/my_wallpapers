// Above-horizon PBR composition (sky, stars, moon, sun, aurora, clouds, 3D terrain G-buffer lighting, near shore & cabin),
// physically-based Fresnel water reflection + GGX glitter + winter black ice, foreground breeze sway, 1/8-res bloom, and ACES filmic output.
W.Compose = (() => {
  let aboveFBO = null, sceneFBO = null, bloomA = null, bloomB = null;
  let lastFront = 0;

  const FRAG_ABOVE = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outCol;

uniform sampler2D uNoiseTex;
uniform sampler2D uMilkyTex;
uniform highp sampler2D uAuroraTex;
uniform highp sampler2D uCloudTex;
uniform sampler2D uTerrainAlb;
uniform sampler2D uTerrainNorm;
uniform sampler2D uTerrainAux;
uniform float uTerrainVScale;
uniform sampler2D uShoreTex;
uniform sampler2D uShoreEmitTex;
uniform vec4 uEmitRect;   // cropped emission region in source pixels (x, y bottom-up, w, h)
uniform vec2 uEmitSize;   // full source emission size in pixels

uniform float uTime;
uniform float uAspect;
uniform float uHzUv;
uniform float uFocal;
uniform float uParNorm;
uniform vec3 uMargins; // terrain, shore, fg

uniform vec3 uSkyTop;   // pre-linearized on CPU
uniform vec3 uSkyMid;
uniform vec3 uSkyLow;
uniform vec3 uSkyHor;
uniform vec3 uSunDir;
uniform vec3 uMoonDir;
uniform vec3 uSunColor; // pre-linearized on CPU
uniform float uSunUp;
uniform float uSunElev;
uniform float uLight;
uniform float uNight;
uniform float uGolden;
uniform float uGloom;
uniform float uCloudiness;
uniform float uMoonLight;
uniform float uMoonPhase;
uniform float uMoonIllum;
uniform float uStarRot;
uniform float uMorning;
uniform float uLightning;
uniform vec3 uAuroraGlow;
uniform float uFwFlash;
uniform vec2 uFwPos;
uniform int uHighStars;
uniform int uSouthHem;
uniform int uCabinHome;
uniform float uHdrScale;

vec3 toLin(vec3 c) { return c * c; }

vec3 camRay(float sx, float vY) {
  float yaw = (sx - 0.5) * (uAspect / uFocal);
  float pitch = atan(vY * (1.0 - uHzUv), uFocal);
  float cp = cos(pitch);
  return vec3(sin(yaw) * cp, sin(pitch), cos(yaw) * cp);
}

vec3 hash33(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}

// Crisp analytic spherical-grid starfield (zero CPU cost, zero allocation).
vec3 evalStars(vec3 d, float scale, float density, float twSpeed, float szMin, float szMax) {
  vec3 p = d * scale;
  vec3 id = floor(p);
  vec3 f = fract(p) - 0.5;
  vec3 rnd = hash33(id);
  if (rnd.x > density) return vec3(0.0);
  vec3 off = (rnd - 0.5) * 0.55;
  float dist = length(f - off);
  float sz = mix(szMin, szMax, pow(max(0.0, rnd.y), 5.0));
  float star = 1.0 - smoothstep(sz * 0.14, sz, dist);
  if (star <= 0.001) return vec3(0.0);
  float tw = 0.72 + 0.28 * sin(uTime * (1.2 + rnd.z * twSpeed) + rnd.x * 62.8);
  vec3 tint = rnd.z < 0.18 ? vec3(1.0, 0.78, 0.62) : (rnd.z > 0.72 ? vec3(0.75, 0.85, 1.0) : vec3(1.0));
  float lum = mix(0.35, 1.65, pow(max(0.0, rnd.y), 3.0)) * tw;
  return tint * star * lum;
}

vec3 renderSky(vec3 rd) {
  float y = clamp(vUv.y, 0.0, 1.0);
  vec3 sky = mix(uSkyHor, uSkyLow, smoothstep(0.0, 0.18, y));
  sky = mix(sky, uSkyMid, smoothstep(0.18, 0.55, y));
  sky = mix(sky, uSkyTop, smoothstep(0.55, 1.0, y));

  vec3 sunC = uSunColor;
  float clear = 1.0 - uGloom;

  float glowAmt = smoothstep(-0.24, 0.04, uSunElev) * clear;
  if (glowAmt > 0.005) {
    float cosS = max(0.0, dot(normalize(vec3(rd.x, 0.0, rd.z)), normalize(vec3(uSunDir.x, 0.0, uSunDir.z))));
    float horizBand = exp(-rd.y * 8.0) * pow(max(0.0, cosS), 2.5);
    sky += sunC * horizBand * (0.28 + 0.55 * uGolden) * glowAmt;

    float antiCos = max(0.0, -dot(normalize(vec3(rd.x, 0.0, rd.z)), normalize(vec3(uSunDir.x, 0.0, uSunDir.z))));
    float ab = (rd.y - 0.11) / 0.12;
    sky += vec3(0.45, 0.18, 0.30) * exp(-ab * ab) * antiCos * uGolden * 0.25;
  }

  // Rotating smooth Milky Way + crisp pinpoint stars
  float starVis = pow(max(0.0, uNight), 1.5) * (1.0 - uCloudiness * 0.78);
  if (starVis > 0.005) {
    float c = cos(uStarRot), s = sin(uStarRot);
    vec3 rdPole = vec3(rd.x, rd.y * 0.90 - rd.z * 0.43, rd.y * 0.43 + rd.z * 0.90);
    vec3 rotD = vec3(rdPole.x * c - rdPole.y * s, rdPole.x * s + rdPole.y * c, rdPole.z);

    vec3 galD = normalize(vec3(rotD.x * 0.75 + rotD.y * 0.66, -rotD.x * 0.66 + rotD.y * 0.75, rotD.z));
    float galLat = asin(clamp(galD.y, -1.0, 1.0));
    float galLon = atan(galD.x, galD.z) / 6.28318 + 0.5;
    if (abs(galLat) < 0.25) {
      float mv = (galLat / 0.50) + 0.5;
      vec3 milky = toLin(texture(uMilkyTex, vec2(galLon, mv)).rgb);
      float mwMask = 1.0 - smoothstep(0.04, 0.25, abs(galLat));
      sky += milky * milky * mwMask * starVis * 0.26 * smoothstep(0.02, 0.28, rd.y);
    }

    float horizDim = 0.15 + 0.85 * smoothstep(0.0, 0.45, rd.y);
    vec3 st = evalStars(rotD, 110.0, 0.14, 2.2, 0.022, 0.056);
    if (uHighStars > 0) st += evalStars(rotD + 1.3, 195.0, 0.11, 3.0, 0.018, 0.038) * 0.70;
    sky += st * starVis * horizDim;
  }

  // Photorealistic phased 3D Moon
  if (uMoonDir.y > 0.005) {
    float mCos = dot(rd, uMoonDir);
    float mDist = sqrt(max(0.0, 2.0 - 2.0 * mCos));
    float mRad = 0.022;
    float mClear = 1.0 - uCloudiness * 0.70;
    float mAlpha = mix(0.25, 1.0, uNight) * mClear;

    if (uNight > 0.15) {
      float halo = exp(-mDist * 16.0) * 0.16 * uMoonIllum * mAlpha;
      sky += vec3(0.55, 0.68, 0.95) * halo;
    }

    if (mDist < mRad * 1.08 && mAlpha > 0.02) {
      vec3 upRef = vec3(0.0, 1.0, 0.0);
      vec3 mRight = normalize(cross(upRef, uMoonDir));
      vec3 mUp = cross(uMoonDir, mRight);
      vec2 mp = vec2(dot(rd, mRight), dot(rd, mUp)) / mRad;
      float r2 = dot(mp, mp);
      if (r2 < 1.0) {
        float mz = sqrt(max(0.0, 1.0 - r2));
        vec3 mNorm = normalize(vec3(mp.x, mp.y, mz));
        float maria = texture(uNoiseTex, mp * 0.35 + vec2(0.42, 0.19)).r * 0.6 +
                      texture(uNoiseTex, mp * 0.85 + vec2(0.11, 0.73)).b * 0.4;
        vec3 moonAlb = mix(vec3(0.56, 0.58, 0.62), vec3(0.95, 0.94, 0.90), smoothstep(0.32, 0.68, maria));

        float phAng = uMoonPhase * 6.2831853;
        float hemiSign = uSouthHem > 0 ? -1.0 : 1.0;
        vec3 sunLocal = normalize(vec3(sin(phAng) * hemiSign, 0.12, -cos(phAng)));
        float lit = smoothstep(-0.04, 0.16, dot(mNorm, sunLocal));
        float earthshine = 0.055 * (1.0 - lit);
        float edgeAA = 1.0 - smoothstep(0.88, 1.0, r2);
        vec3 moonCol = moonAlb * (lit * 1.45 + earthshine);
        sky = mix(sky, moonCol, edgeAA * mAlpha);
      }
    }
  }

  // Sun disk, aureole & god rays
  if (glowAmt > 0.005) {
    float sCos = dot(rd, uSunDir);
    float sDist = sqrt(max(0.0, 2.0 - 2.0 * sCos));
    float aureole = exp(-sDist * 5.2) * (0.45 + 0.55 * uGolden) + exp(-sDist * 22.0) * 0.85;
    sky += mix(sunC, vec3(1.0, 0.96, 0.88), 0.35) * aureole * glowAmt * 0.75;

    if (uGolden > 0.03 && uSunDir.y > -0.08) {
      vec3 sRight = normalize(cross(vec3(0.0, 1.0, 0.0), uSunDir));
      vec3 sUp = cross(uSunDir, sRight);
      vec2 sp = vec2(dot(rd, sRight), dot(rd, sUp));
      float ang = atan(sp.y, sp.x);
      float rayPat = 0.5 + 0.5 * sin(ang * 14.0 + uTime * 0.06) * cos(ang * 9.0 - uTime * 0.04);
      float rays = pow(max(0.0, rayPat), 2.2) * exp(-sDist * 2.4) * smoothstep(-0.02, 0.15, sp.y + 0.04);
      sky += sunC * rays * uGolden * clear * 0.24;
    }

    if (uSunUp > 0.5 && clear > 0.25) {
      float sRad = 0.025 * (1.0 + 0.25 * (1.0 - smoothstep(0.0, 0.12, uSunElev)));
      float disk = 1.0 - smoothstep(sRad * 0.84, sRad * 1.08, sDist);
      sky = mix(sky, sunC * 2.6, disk * smoothstep(0.25, 0.65, clear));
    }
  }

  if (uFwFlash > 0.005) {
    vec2 fDiff = vec2((vUv.x - uFwPos.x) * (uAspect / 1.778), vUv.y - uFwPos.y);
    float d = length(fDiff);
    sky += vec3(0.95, 0.75, 0.55) * exp(-d * 4.5) * uFwFlash * 0.35;
  }

  return sky;
}

void main() {
  vec2 uvS = vec2((vUv.x + uParNorm * 0.022 + uMargins.y) / (1.0 + 2.0 * uMargins.y), vUv.y / 0.34);
  vec4 shore = (vUv.y <= 0.345 && uvS.y >= 0.0 && uvS.y <= 1.0) ? texture(uShoreTex, uvS) : vec4(0.0);

  vec2 uvT = vec2((vUv.x + uParNorm * 0.018 + uMargins.x) / (1.0 + 2.0 * uMargins.x), vUv.y * uTerrainVScale);
  vec4 gAlb = shore.a < 0.995 && uvT.y <= 1.0 ? texture(uTerrainAlb, uvT) : vec4(0.0);
  float cov = gAlb.a;

  vec3 col = vec3(0.0);

  if (shore.a < 0.995 && cov < 0.995) {
    vec3 rd = camRay(vUv.x, vUv.y);

    col = renderSky(rd);
    col += texture(uAuroraTex, vUv).rgb * uHdrScale;

    vec4 cld = texture(uCloudTex, vUv);
    col = col * (1.0 - cld.a) + cld.rgb * uHdrScale;
  }

  if (cov > 0.002 && shore.a < 0.995) {
    vec4 gND = texture(uTerrainNorm, uvT);
    vec4 gAux = texture(uTerrainAux, uvT);

    float nx = gND.x * 2.0 - 1.0;
    float nz = gND.y * 2.0 - 1.0;
    float ny = max(0.18, sqrt(max(0.0, 1.0 - nx * nx - nz * nz)));
    vec3 N = normalize(vec3(nx, ny, nz));
    float dist = exp2(gND.z * 7.0) - 1.0;

    float hEast = gAux.x;
    float hWest = gAux.y;
    float cavity = gAux.z;
    float snowMask = gAux.w;

    vec3 alb = toLin(gAlb.rgb);

    float midLift = smoothstep(0.10, 0.65, uSunElev);
    vec3 midDir = normalize(vec3(uSunDir.x * 0.65, 0.85, -0.25));
    vec3 tSunDir = normalize(mix(uSunDir, midDir, midLift));

    float hBlock = mix(hEast, hWest, smoothstep(-0.22, 0.22, uSunDir.x));
    float blockTan = tan(hBlock * 1.05);
    float sunTan = tSunDir.y / max(0.12, length(tSunDir.xz));
    float castShad = smoothstep(blockTan - 0.07, blockTan + 0.09, sunTan);
    castShad = mix(castShad, 1.0, midLift * 0.65);

    float nDotSun = max(0.0, dot(N, tSunDir));
    vec3 sunCol = uSunColor;
    vec3 skyAmbCol = mix(uSkyMid, uSkyLow, 0.45);
    vec3 shadowTint = mix(vec3(0.035, 0.055, 0.13), skyAmbCol * 0.55, uLight);

    vec3 directSun = sunCol * nDotSun * castShad * (0.25 + 1.35 * uLight) * (1.0 - uGloom * 0.65);
    vec3 alpenglow = mix(sunCol, vec3(1.0, 0.36, 0.42), 0.35) * uGolden * castShad * (0.25 + 0.75 * snowMask) * smoothstep(-0.15, 0.45, dot(N, uSunDir));
    directSun += alpenglow * 0.65;

    float nDotMoon = max(0.0, dot(N, uMoonDir));
    vec3 moonIrrad = vec3(0.24, 0.32, 0.56) * nDotMoon * uMoonLight * 0.40;
    vec3 auroraIrrad = uAuroraGlow * (0.14 + 0.50 * snowMask) * (0.35 + 0.65 * N.y);

    vec3 ambient = shadowTint * (0.30 + 0.52 * N.y) * cavity + vec3(0.45, 0.52, 0.75) * uLightning * 0.35 * (0.4 + 0.6 * N.y);
    vec3 litTerrain = alb * (ambient + directSun + moonIrrad + auroraIrrad);

    vec3 fogCol = mix(uSkyHor, uSkyLow, 0.30) * (0.75 + 0.25 * uLight);
    if (uGolden > 0.04) fogCol = mix(fogCol, sunCol * 0.75, uGolden * 0.42);
    fogCol += uAuroraGlow * 0.14;

    float fogDens = (0.0058 + 0.011 * uGloom) * (0.35 + 0.65 * uLight);
    float fogAmt = 1.0 - exp(-max(0.0, dist - 10.0) * fogDens);
    float valleyMist = uMorning * (1.0 - smoothstep(0.02, 0.45, uSunElev)) * smoothstep(-0.2, 0.0, uSunElev) * exp(-vUv.y * 10.0) * 0.35;
    fogAmt = clamp(max(fogAmt, valleyMist), 0.0, 0.90);

    litTerrain = mix(litTerrain, fogCol, fogAmt);
    col = mix(col, litTerrain, cov);
  }

  if (shore.a > 0.005) {
    vec3 sAlb = toLin(shore.rgb);
    vec3 sDay = mix(vec3(1.0), mix(uSunColor, vec3(1.0, 0.72, 0.60), 0.3), uGolden * 0.68);
    vec3 sNight = vec3(0.055, 0.078, 0.145) * (0.40 + 0.65 * uMoonLight) + uAuroraGlow * 0.20;
    float lightB = smoothstep(-0.12, 0.28, uSunElev) * (1.0 - uGloom * 0.4);
    vec3 sLight = mix(sNight, sDay, lightB) * (1.0 - uGolden * 0.42);
    sLight = mix(sLight, vec3(0.55, 0.58, 0.64) * lightB, uGloom * 0.45);
    vec3 sLit = sAlb * sLight;

    sLit += uSunColor * 0.10 * uGolden * smoothstep(0.2, 0.9, uvS.y);
    vec3 sHaze = mix(uSkyHor, uSkyLow, 0.25);
    sLit = mix(sLit, sHaze, 0.11 * (0.35 + 0.65 * lightB));

    if (uCabinHome > 0) {
      // Clamp like CLAMP_TO_EDGE on the full texture, then sample the cropped region (everything else is empty).
      vec2 ep = clamp(uvS * uEmitSize, vec2(0.5), uEmitSize - 0.5) - uEmitRect.xy;
      vec4 emitTex = vec4(0.0);
      if (all(greaterThanEqual(ep, vec2(0.5))) && all(lessThanEqual(ep, uEmitRect.zw - 0.5))) {
        emitTex = textureLod(uShoreEmitTex, ep / uEmitRect.zw, 0.0);
      }
      vec3 emit = toLin(emitTex.rgb) * emitTex.a;
      float flick = 0.88 + 0.12 * sin(uTime * 6.8) * sin(uTime * 3.1);
      float winOn = smoothstep(0.10, 0.45, uNight);
      sLit += emit * vec3(1.95, 1.15, 0.42) * flick * winOn;
    }

    col = mix(col, sLit, shore.a);
  }

  outCol = vec4(max(col, 0.0) / uHdrScale, 1.0);
}
`;

  const SCENE = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outCol;

uniform highp sampler2D uAboveTex;
uniform sampler2D uNoiseTex;
uniform sampler2D uWaterTex;
uniform sampler2D uFgTex;
uniform vec4 uFgPack;     // A, B, packed width, full width: source columns [0,A) and [B,full) stored side by side

uniform float uTime;
uniform float uAspect;
uniform float uHzUv;
uniform float uFocal;
uniform float uParScaleX;
uniform float uParNormY;
uniform float uParNorm;
uniform vec3 uMargins;

uniform vec3 uSkyTop;   // pre-linearized on CPU
uniform vec3 uSkyHor;
uniform vec3 uSunDir;
uniform vec3 uMoonDir;
uniform vec3 uSunColor; // pre-linearized on CPU
uniform float uSunUp;
uniform float uSunElev;
uniform float uLight;
uniform float uGolden;
uniform float uGloom;
uniform float uIce;
uniform float uMoonVisible;
uniform float uMoonLight;
uniform vec3 uAuroraGlow;
uniform vec4 uRipples[8];
uniform int uRippleCount;
uniform float uHdrScale;
uniform float uLightning;

vec3 toLin(vec3 c) { return c * c; }

const mat2 WR1 = mat2( 0.9816,  0.1908, -0.1908,  0.9816); // +11 deg
const mat2 WR2 = mat2( 0.8746, -0.4848,  0.4848,  0.8746); // -29 deg
const mat2 WR3 = mat2( 0.6820,  0.7314, -0.7314,  0.6820); // +47 deg
const mat2 WR4 = mat2( 0.3907, -0.9205,  0.9205,  0.3907); // -67 deg
const float W_ZERO = 128.0 / 255.0;

// Compute 3D lake surface normal from 4 rotated multi-scale wave fetches (8 analytical octaves) + active ripples.
vec3 waterNormal(vec2 uv, vec2 wp, float d, float chop, vec2 rightXZ, vec2 fwdXZ) {
  float t = uTime;
  vec2 g1 = ((texture(uWaterTex, WR1 * (wp * vec2(0.30, 0.44)) + vec2(t * 0.011, t * 0.015)).rg - W_ZERO) * 2.0) * WR1;
  vec2 g2 = ((texture(uWaterTex, WR2 * (wp * vec2(0.62, 0.92)) + vec2(-t * 0.017, t * 0.021)).ba - W_ZERO) * 2.0) * WR2;
  vec2 g3 = ((texture(uWaterTex, WR3 * (wp * vec2(1.55, 2.30)) + vec2(t * 0.025, -t * 0.018)).rg - W_ZERO) * 2.0) * WR3;
  vec2 g4 = ((texture(uWaterTex, WR4 * (wp * vec2(2.35, 3.55)) + vec2(-t * 0.031, t * 0.027)).ba - W_ZERO) * 2.0) * WR4;

  float nearMid = smoothstep(0.02, 0.45, d);
  float nearFine = smoothstep(0.18, 0.85, d);
  vec2 rawSlope = g1 * 0.15 + g2 * 0.34 + g3 * (0.36 * nearMid) + g4 * (0.28 * nearFine);

  // Smooth distance attenuation prevents foreground pillowy blobs & mid-lake transition seams.
  float distAmp = mix(0.24, 0.30, smoothstep(0.0, 0.65, d)) * (1.0 - 0.14 * smoothstep(0.65, 1.0, d));
  float amp = distAmp * chop * (1.0 - uIce * 0.80);
  vec2 slope = vec2(rawSlope.x * 0.78, rawSlope.y * 0.92) * amp;

  for (int i = 0; i < 8; i++) {
    if (i >= uRippleCount) break;
    vec4 rp = uRipples[i];
    if (rp.w < 0.02) continue;
    vec2 diff = vec2((uv.x - rp.x) * uAspect, uv.y - rp.y);
    float rad = 0.008 + rp.z * 0.045;
    if (max(abs(diff.x), abs(diff.y)) > rad + 0.021) continue;
    float dist = length(diff);
    float rb = (dist - rad) / 0.007;
    float band = exp(-rb * rb) * exp(-rp.z * 1.25) * rp.w;
    if (band > 0.002 && dist > 0.0001) {
      float wave = sin((dist - rad) * 420.0);
      slope += (rightXZ * (diff.x / dist) + fwdXZ * (diff.y / dist)) * wave * band * 0.065;
    }
  }

  return normalize(vec3(-slope.x, 1.0, -slope.y));
}

float ggxSpecular(vec3 N, vec3 V, vec3 L, float rough) {
  vec3 H = normalize(L + V);
  float ndh = max(0.0, dot(N, H));
  float a = rough * rough;
  float a2 = a * a;
  float d = (ndh * ndh) * (a2 - 1.0) + 1.0;
  return a2 / max(0.0001, 3.14159 * d * d);
}

vec3 sceneColor(vec2 uv) {
  vec3 col;

  // Bend the base of the shore and its mirror about the same waterline.
  float waterline = uHzUv;
  if (uv.y < uHzUv + 0.10) {
    float shoreX = (uv.x - 0.5 + uParNorm * 0.022) * uAspect;
    float bank = 0.5 + 0.32 * sin(shoreX * 6.0 + 0.7) + 0.18 * sin(shoreX * 13.0);
    waterline -= bank * (0.012 + 0.002 * uParNormY);
  }
  if (uv.y >= waterline) {
    float bankBlend = 1.0 - smoothstep(waterline, waterline + 0.10, uv.y);
    float ay = (uv.y - mix(uHzUv, waterline, bankBlend)) / (1.0 - uHzUv);
    col = texture(uAboveTex, vec2(uv.x, ay)).rgb * uHdrScale;
  } else {
    float d = (waterline - uv.y) / waterline;
    float surfaceX = uv.x + uParNorm * mix(0.022, 0.048, d);
    float surfaceDepth = d * (1.0 + uParNormY * 0.045 * d);
    float perspZ = 1.0 / (0.028 + surfaceDepth * 0.92);
    float yaw = (uv.x - 0.5) * (uAspect / uFocal);
    float surfaceYaw = (surfaceX - 0.5) * (uAspect / uFocal);
    vec2 wp = vec2(sin(surfaceYaw), cos(surfaceYaw)) * (perspZ * 0.62);
    vec2 rightXZ = vec2(cos(yaw), -sin(yaw));
    vec2 fwdXZ = vec2(sin(yaw), cos(yaw));

    float chop = 1.0 + uGloom * 1.35;
    vec3 N = waterNormal(uv, wp, d, chop, rightXZ, fwdXZ);
    vec3 V = normalize(vec3(-sin(yaw), d * 0.55 + 0.08, -cos(yaw)));

    float baseRefY = surfaceDepth * 0.68;
    float dispScale = smoothstep(0.0, 0.05, d) * (0.045 + 0.115 * sqrt(max(0.0, d)));
    float nRight = dot(N.xz, rightXZ);
    float nFwd = dot(N.xz, fwdXZ);
    vec2 refUv = vec2(
      clamp(uv.x + nRight * dispScale * 0.28 * uParScaleX, 0.002, 0.998),
      clamp(baseRefY + nFwd * dispScale * 0.36, 0.002, 0.998)
    );
    vec3 refl = texture(uAboveTex, refUv).rgb * uHdrScale;

    float ndv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = clamp(0.10 + 0.88 * pow(max(0.0, 1.0 - ndv), 3.6), 0.10, 0.96);

    vec3 deepDay = mix(vec3(0.012, 0.045, 0.058), uSkyTop * 0.25, 0.35);
    vec3 deepNight = vec3(0.004, 0.010, 0.024) + uAuroraGlow * 0.06;
    vec3 bodyCol = mix(deepNight, deepDay, uLight);
    bodyCol += uSkyHor * 0.04 * (1.0 - d);

    col = mix(bodyCol, refl, fresnel * (1.0 - 0.20 * d));

    float rough = mix(0.062, 0.14, uGloom * 0.6 + uIce * 0.5);
    float glareMask = 1.0 - uIce * 0.70;
    if (uSunUp > 0.5) {
      float sStr = (0.30 + uGolden * 0.95) * (1.0 - uGloom * 0.85) * smoothstep(-0.02, 0.06, uSunElev) * glareMask;
      float spec = ggxSpecular(N, V, uSunDir, rough);
      col += uSunColor * min(spec * 0.028, 2.2) * sStr;
    }
    if (uMoonVisible > 0.5) {
      float specM = ggxSpecular(N, V, uMoonDir, rough * 0.92);
      col += vec3(0.65, 0.76, 1.0) * min(specM * 0.022, 1.4) * uMoonLight * glareMask;
    }

    // Ease into the shore's actual color at contact instead of outlining it.
    col = mix(refl, col, smoothstep(0.0, 0.022, d));

    if (uIce > 0.02) {
      float edgeDist = min(surfaceX, 1.0 - surfaceX);
      float frostN = texture(uNoiseTex, wp * vec2(0.65, 1.15)).r;
      float crackN = abs(texture(uNoiseTex, wp * vec2(1.4, 2.2)).g - 0.5);
      float iceEdge = max(0.02, 0.45 * (1.0 - uIce));
      float iceSpread = 1.0 - smoothstep(0.0, iceEdge, edgeDist + (frostN - 0.5) * 0.22);
      float iceMask = clamp(mix(uIce * 0.44, 0.86, iceSpread), 0.0, 0.86);
      vec3 iceCol = mix(vec3(0.11, 0.16, 0.25), vec3(0.62, 0.70, 0.80), uLight) * (0.75 + 0.35 * frostN);
      iceCol += uAuroraGlow * 0.16;
      float crack = (1.0 - smoothstep(0.002, 0.022, crackN)) * 0.26 * (0.3 + 0.7 * uLight);
      col = mix(col, iceCol + crack, iceMask);
    }
  }

  float center = (uv.x + uParNorm * 0.048 + uMargins.z) * uFgPack.w / (1.0 + 2.0 * uMargins.z);
  float reach = 0.0028 * uFgPack.w;
  if (center > uFgPack.x + reach && center < uFgPack.y - reach) return max(col, 0.0);
  float swayMask = smoothstep(0.04, 0.45, uv.y);
  float sway = sin(uTime * 1.45 + uv.x * 11.0 + uv.y * 5.0) * 0.0014 * swayMask * (1.0 + uGloom);
  vec2 uvFg = vec2((uv.x + sway + uParNorm * 0.048 + uMargins.z) / (1.0 + 2.0 * uMargins.z), uv.y);
  float fgX = clamp(uvFg.x * uFgPack.w, 0.5, uFgPack.w - 0.5);
  vec4 fg = vec4(0.0);
  if (fgX < uFgPack.x - 0.5) fg = textureLod(uFgTex, vec2(fgX / uFgPack.z, uvFg.y), 0.0);
  else if (fgX > uFgPack.y + 0.5) fg = textureLod(uFgTex, vec2((fgX - uFgPack.y + uFgPack.x) / uFgPack.z, uvFg.y), 0.0);
  if (fg.a > 0.005) {
    vec3 fAlb = toLin(fg.rgb);
    vec3 fDay = mix(vec3(1.0), mix(uSunColor, vec3(1.0, 0.70, 0.58), 0.3), uGolden * 0.65);
    vec3 fNight = vec3(0.045, 0.065, 0.125) * (0.38 + 0.65 * uMoonLight) + uAuroraGlow * 0.16;
    float lightB = smoothstep(-0.12, 0.28, uSunElev) * (1.0 - uGloom * 0.4);
    vec3 fLight = mix(fNight, fDay, lightB) * (1.0 - uGolden * 0.48);
    fLight = mix(fLight, vec3(0.50, 0.53, 0.58) * lightB, uGloom * 0.42);
    vec3 fLit = fAlb * fLight + uSunColor * 0.06 * uGolden * smoothstep(0.15, 0.65, uv.y);
    col = mix(col, fLit, fg.a);
  }

  return max(col, 0.0);
}
`;

  const BLOOM = `
vec4 extractBloom(vec3 c) {
  float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float soft = clamp((lum - 0.58) / 0.65, 0.0, 1.0);
  return vec4((c * soft * soft) / uHdrScale, 1.0);
}
`;

  const FRAG_BLOOM_SCENE = SCENE + BLOOM + `
uniform vec2 uSceneSize;
void main() {
  vec2 p = vUv * uSceneSize - 0.5;
  vec2 f = fract(p);
  vec3 c = vec3(0.0);
  for (int i = 0; i < 4; ++i) {
    vec2 corner = vec2(i & 1, i >> 1);
    vec2 weight = mix(1.0 - f, f, corner);
    vec2 uv = clamp(floor(p) + corner + 0.5, vec2(0.5), uSceneSize - 0.5) / uSceneSize;
    c += sceneColor(uv) * (weight.x * weight.y);
  }
  outCol = extractBloom(c);
}
`;

  const FRAG_BLOOM_EXTRACT = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outCol;
uniform highp sampler2D uSceneTex;
uniform float uHdrScale;
${BLOOM}
void main() {
  outCol = extractBloom(texture(uSceneTex, vUv).rgb * uHdrScale);
}
`;

  const FRAG_BLOOM_BLUR = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outCol;
uniform highp sampler2D uTex;
uniform vec2 uDir;
void main() {
  vec3 s = texture(uTex, vUv).rgb * 0.227027;
  s += texture(uTex, vUv + uDir * 1.3846).rgb * 0.316216;
  s += texture(uTex, vUv - uDir * 1.3846).rgb * 0.316216;
  s += texture(uTex, vUv + uDir * 3.2308).rgb * 0.070270;
  s += texture(uTex, vUv - uDir * 3.2308).rgb * 0.070270;
  outCol = vec4(s, 1.0);
}
`;

  const TONEMAP = `
uniform highp sampler2D uBloomTex;
uniform float uUseBloom;
uniform float uNight;

vec3 aces(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

vec4 toneMap(vec3 col) {
  if (uUseBloom > 0.5) {
    vec3 bloom = texture(uBloomTex, vUv).rgb * uHdrScale;
    col += bloom * (0.48 + 0.32 * uGolden);
  }

  col *= 1.0 + uNight * 0.16;
  col += vec3(0.45, 0.52, 0.72) * uLightning * 0.24;
  col = aces(col);

  float warm = uGolden * 0.16;
  float cool = uNight * 0.14 + (1.0 - smoothstep(-0.1, 0.3, uSunElev)) * (1.0 - uNight) * 0.10;
  col = mix(col, col * vec3(1.08, 0.96, 0.86), warm);
  col = mix(col, col * vec3(0.88, 0.95, 1.10), cool);

  vec2 vp = (vUv - vec2(0.5, 0.46)) * vec2(1.15, 1.0);
  float vig = 1.0 - smoothstep(0.28, 0.88, dot(vp, vp)) * 0.34;
  col *= vig;

  col = sqrt(max(col, 0.0));
  float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  col += (ign - 0.5) / 255.0;

  return vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

  const FRAG_SCENE = SCENE + TONEMAP + `
uniform bool uDirect;
void main() {
  vec3 col = sceneColor(vUv);
  outCol = uDirect ? toneMap(col) : vec4(col / uHdrScale, 1.0);
}
`;

  const FRAG_FINAL = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outCol;
uniform highp sampler2D uSceneTex;
uniform float uHdrScale;
uniform float uGolden;
uniform float uSunElev;
uniform float uLightning;
${TONEMAP}
void main() {
  outCol = toneMap(texture(uSceneTex, vUv).rgb * uHdrScale);
}
`;

  function discard(staged) {
    if (!staged) return;
    const GL = W.GL;
    if (staged.aboveFBO) GL.freeFBO(staged.aboveFBO);
    if (staged.sceneFBO) GL.freeFBO(staged.sceneFBO);
    if (staged.bloomA) GL.freeFBO(staged.bloomA);
    if (staged.bloomB) GL.freeFBO(staged.bloomB);
  }

  async function stage(layout = W.L) {
    const GL = W.GL, gl = GL.ctx();
    const { w, h, aboveH } = layout;
    const bw = Math.max(16, Math.round(w / 8)), bh = Math.max(16, Math.round(h / 8));
    const out = {};
    try {
      GL.program('abovePass', FRAG_ABOVE);
      GL.program('scenePass', FRAG_SCENE);
      GL.program('finalPass', FRAG_FINAL);
      out.aboveFBO = GL.makeHDRFBO(w, aboveH, gl.LINEAR, gl.CLAMP_TO_EDGE, 1);
      if (!GL.hasHalfFloat()) out.sceneFBO = GL.makeHDRFBO(w, h);
      if ((layout.quality || W.S.quality) !== 'low') {
        if (GL.hasHalfFloat()) GL.program('bloomScene', FRAG_BLOOM_SCENE);
        GL.program('bloomExtract', FRAG_BLOOM_EXTRACT);
        GL.program('bloomBlur', FRAG_BLOOM_BLUR);
        out.bloomA = GL.makeHDRFBO(bw, bh, gl.LINEAR, gl.CLAMP_TO_EDGE, 1);
        out.bloomB = GL.makeHDRFBO(bw, bh, gl.LINEAR, gl.CLAMP_TO_EDGE, 1);
      }
      return out;
    } catch (e) {
      discard(out);
      throw e;
    }
  }

  function commit(staged) {
    if (!staged) return;
    const GL = W.GL;
    if (aboveFBO) GL.freeFBO(aboveFBO);
    if (sceneFBO) GL.freeFBO(sceneFBO);
    if (bloomA) GL.freeFBO(bloomA);
    if (bloomB) GL.freeFBO(bloomB);
    aboveFBO = staged.aboveFBO;
    sceneFBO = staged.sceneFBO;
    bloomA = staged.bloomA;
    bloomB = staged.bloomB;
  }

  function resetGL() {
    aboveFBO = null;
    sceneFBO = null;
    bloomA = null;
    bloomB = null;
  }

  async function init() {
    commit(await stage(W.L));
  }

  const linRgb = c => {
    const r = c[0] / 255, g = c[1] / 255, b = c[2] / 255;
    return [r * r, g * g, b * b];
  };

  function draw(env, t) {
    const GL = W.GL;
    const hdrScale = GL.hdrScale();
    const quality = W.L.quality || W.S.quality;
    const tex = W.Terrain.textures();
    const m = W.Terrain.margins;
    const margins = [m.terrain, m.shore, m.fg];
    const parNorm = W.parNorm();
    const starRot = -(env.h / 24 + W.dayOfYear(env.date) / 365.25) * Math.PI * 2;
    const skyTop = linRgb(env.sky.top);
    const skyMid = linRgb(env.sky.mid);
    const skyLow = linRgb(env.sky.low);
    const skyHor = linRgb(env.sky.hor);
    const sunColor = linRgb(env.sunColor);
    const cabinHome = ((env.h > 6 && env.h < 23.8) || (W.S.seasonal && env.season.xmas)) ? 1 : 0;

    // Pass 2A: Above-Horizon Scene
    GL.drawQuad(GL.program('abovePass'), aboveFBO, {
      uNoiseTex: GL.noiseTex(),
      uMilkyTex: GL.milkyTex(),
      uAuroraTex: W.SkyAurora.auroraTex(),
      uCloudTex: W.SkyAurora.cloudTex(),
      uTerrainAlb: tex.alb,
      uTerrainNorm: tex.normDepth,
      uTerrainAux: tex.aux,
      uTerrainVScale: tex.terrainVScale,
      uShoreTex: tex.shore,
      uShoreEmitTex: tex.shoreEmit,
      uEmitRect: tex.emitRect,
      uEmitSize: tex.emitSize,
      uTime: t,
      uAspect: W.L.aspect,
      uHzUv: W.L.hzUv,
      uFocal: W.L.focal,
      uParNorm: parNorm,
      uMargins: margins,
      uSkyTop: skyTop,
      uSkyMid: skyMid,
      uSkyLow: skyLow,
      uSkyHor: skyHor,
      uSunDir: env.sunDir,
      uMoonDir: env.moonDir,
      uSunColor: sunColor,
      uSunUp: env.sun.up ? 1 : 0,
      uSunElev: env.sun.e,
      uLight: env.light,
      uNight: env.night,
      uGolden: env.golden,
      uGloom: env.gloom,
      uCloudiness: env.cloudiness,
      uMoonLight: env.moonLight,
      uMoonPhase: env.phase,
      uMoonIllum: env.moonIllum,
      uStarRot: starRot,
      uMorning: env.morningW,
      uLightning: env.lightning,
      uAuroraGlow: env.auroraGlow,
      uFwFlash: env.fwFlash,
      uFwPos: [env.fwX, env.fwY],
      uHighStars: quality === 'low' ? 0 : 1,
      uSouthHem: W.S.latitude < 0 ? 1 : 0,
      uCabinHome: cabinHome,
      uHdrScale: hdrScale
    });

    // Pass 2B: Far/Sky batched life inside aboveFBO
    W.Life.drawSky(aboveFBO);

    const direct = GL.hasHalfFloat() && !W.Life.hasFront();
    if (!direct) {
      if (!sceneFBO) sceneFBO = GL.makeHDRFBO(W.L.w, W.L.h);
      lastFront = t;
    } else if (sceneFBO && t - lastFront > 3) {
      GL.freeFBO(sceneFBO);
      sceneFBO = null;
    }
    const scene = {
      uAboveTex: aboveFBO.tex,
      uNoiseTex: GL.noiseTex(),
      uWaterTex: GL.waterTex(),
      uFgTex: tex.fg,
      uFgPack: tex.fgPack,
      uTime: t,
      uAspect: W.L.aspect,
      uHzUv: W.L.hzUv,
      uFocal: W.L.focal,
      uParScaleX: W.L.parScaleX,
      uParNormY: W.parNormY(),
      uParNorm: parNorm,
      uMargins: margins,
      uSkyTop: skyTop,
      uSkyHor: skyHor,
      uSunDir: env.sunDir,
      uMoonDir: env.moonDir,
      uSunColor: sunColor,
      uSunUp: env.sun.up ? 1 : 0,
      uSunElev: env.sun.e,
      uLight: env.light,
      uGolden: env.golden,
      uGloom: env.gloom,
      uIce: env.ice,
      uMoonVisible: env.moonVisible ? 1 : 0,
      uMoonLight: env.moonLight,
      uAuroraGlow: env.auroraGlow,
      uRipples: W.Life.ripples(),
      uRippleCount: W.Life.rippleCount(),
      uHdrScale: hdrScale,
      uLightning: env.lightning,
      uNight: env.night,
      uDirect: direct ? 1 : 0,
      uSceneSize: [W.L.w, W.L.h],
      uBloomTex: bloomA ? bloomA.tex : GL.blackTex(),
      uUseBloom: bloomA ? 1 : 0
    };

    if (!direct) {
      GL.drawQuad(GL.program('scenePass'), sceneFBO, scene);
      W.Life.drawFront(sceneFBO);
    }

    if (bloomA) {
      if (direct) GL.drawQuad(GL.program('bloomScene'), bloomA, scene);
      else GL.drawQuad(GL.program('bloomExtract'), bloomA, { uSceneTex: sceneFBO.tex, uHdrScale: hdrScale });
      GL.drawQuad(GL.program('bloomBlur'), bloomB, { uTex: bloomA.tex, uDir: [1 / bloomA.w, 0] });
      GL.drawQuad(GL.program('bloomBlur'), bloomA, { uTex: bloomB.tex, uDir: [0, 1 / bloomA.h] });
    }

    if (direct) GL.drawQuad(GL.program('scenePass'), null, scene);
    else GL.drawQuad(GL.program('finalPass'), null, {
      uSceneTex: sceneFBO.tex,
      uBloomTex: scene.uBloomTex,
      uUseBloom: scene.uUseBloom,
      uHdrScale: hdrScale,
      uGolden: env.golden,
      uNight: env.night,
      uSunElev: env.sun.e,
      uLightning: env.lightning
    });
  }

  return { init, stage, commit, discard, resetGL, draw };
})();
