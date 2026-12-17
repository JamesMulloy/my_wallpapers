// 3D volumetric multi-curtain Aurora Borealis & volumetric perspective cloud deck.
W.SkyAurora = (() => {
  let auroraFBO = null, cloudFBO = null;
  let fade = 0, act = 0.25, nextNaturalSurge = 9;
  let musicPresence = 0, pulse = 0, shimmer = 0;
  let audioAt = -Infinity, audioEnergy = 0, audioTexture = 0;
  let lastBass = 0, lastMid = 0, bassRef = 0, midRef = 0;
  let motion = 0, drift = 0, lastVis = 0;
  let cloudTimer = 0, cloudDirty = true, lastCloudKey = '', auroraActive = false, lastMode = null;
  let naturalSurge = null;
  const hits = [];
  const surgeUniform = new Float32Array(3); // x position, age, strength
  const audioTimeoutMs = 250;
  const pulseAttackMs = 70, pulseEndMs = 240;
  const smoothRate = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-dt * rate));
  const onsetRise = (level, last, recent) => {
    const floor = 0.035;
    return Math.min(2 * Math.log((level + floor) / (last + floor)), Math.log((level + floor) / (recent + floor)));
  };

  const FRAG_AURORA = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outCol;

uniform sampler2D uNoiseTex;
uniform sampler2D uTerrainAlb;
uniform vec3 uTerrainGrid;
uniform vec2 uFootprint;
uniform float uMotion;
uniform float uDrift;
uniform float uAspect;
uniform float uHzUv;
uniform float uFocal;
uniform float uVis;
uniform float uAct;
uniform float uSeed;
uniform int uSteps;
uniform float uHdrScale;
uniform vec3 uSurge;
uniform float uPulse;
uniform float uShimmer;

vec3 camRay(float sx, float vY) {
  float yaw = (sx - 0.5) * (uAspect / uFocal);
  float pitch = atan(vY * (1.0 - uHzUv), uFocal);
  float cp = cos(pitch);
  return vec3(sin(yaw) * cp, sin(pitch), cos(yaw) * cp);
}

// Smooth 2-octave triangle wave curl for organic auroral folds.
float tri(float x) { return abs(fract(x) - 0.5); }
const mat2 M2 = mat2(0.80, -0.60, 0.60, 0.80);

float triNoise2(vec2 p) {
  float a = tri(p.x + tri(p.y * 1.2));
  p = M2 * p * 1.65 + vec2(0.37, 0.71);
  float b = tri(p.x + tri(p.y * 1.2));
  return a * 0.65 + b * 0.35;
}

// Evaluate 3D curtain ribbon density at 2D shell projection p and normalized altitude alt (0..1).
void evalCurtains(vec2 p, float alt, float surgeField, out float dMain, out float dUpper, out float dSub) {
  // uNoiseTex contains 16 periodic cells per UV 1.0; small multipliers yield broad silky bends.
  vec2 wA = texture(uNoiseTex, p * 0.018 + vec2(uDrift * 0.004, -uDrift * 0.002)).rg - 0.5;
  vec2 wB = texture(uNoiseTex, p * 0.040 - vec2(uMotion * 0.006, uDrift * 0.003)).rg - 0.5;
  float envMask = texture(uNoiseTex, vec2(p.x * 0.022 + uDrift * 0.003, 0.25 + uSeed * 0.013)).r;
  float ribbonMod = smoothstep(0.18, 0.72, envMask);
  float fine = triNoise2(p * 0.24 + wA * 0.75 + vec2(uMotion * 0.028, -uMotion * 0.012));
  float curl = wA.x * 1.45 + wB.y * 0.80 + (fine - 0.35) * 0.90;

  float pxClamp = min(p.x * p.x, 12.0);
  // Curved magnetic-latitude shell keeps aurora curtains sweeping overhead across 16:9 and 32:9 displays
  float pLat = length(p + vec2(0.0, 2.2)) - 2.2;

  // Primary sweeping hero curtain curving smoothly across the northern sky with dark sky gaps
  float arcZ = 2.40 - 0.025 * pxClamp + 0.78 * sin(p.x * 0.55 + uDrift * 0.045 + uSeed * 0.13) + 0.36 * cos(p.x * 0.98 - uDrift * 0.06);
  float dist1 = abs((pLat - arcZ) + curl * 0.92);
  float w1 = 0.15 + 0.085 * alt + 0.03 * uAct;
  dMain = exp(-(dist1 * dist1) / (w1 * w1)) * (0.28 + 0.72 * ribbonMod);

  // Secondary deeper/higher folding veil with independent S-waves
  float arc2Z = 3.55 - 0.022 * pxClamp + 0.88 * cos(p.x * 0.40 - uDrift * 0.032 + 1.7 + uSeed * 0.21);
  float dist2 = abs((pLat - arc2Z) + (curl * 1.05 + wB.x * 0.58));
  float w2 = 0.20 + 0.095 * alt + 0.015 * uShimmer;
  dUpper = exp(-(dist2 * dist2) / (w2 * w2)) * 0.62 * (0.35 + 0.65 * ribbonMod);

  // Lower drapery brightens on natural surges and musical accents.
  float arc3Z = 1.68 - 0.018 * pxClamp + 0.60 * sin(p.x * 0.68 + uMotion * 0.065 + 3.1);
  float dist3 = abs((pLat - arc3Z) + (curl * 0.78 - wA.y * 0.62));
  float w3 = 0.14 + 0.065 * alt;
  float subDrive = clamp(uAct + surgeField * 0.80, 0.0, 1.0);
  dSub = exp(-(dist3 * dist3) / (w3 * w3)) * (0.16 + 0.84 * subDrive) * 0.99;
}

bool behindTerrain() {
  vec2 p = vUv * uTerrainGrid.xy + vec2(uTerrainGrid.z, 0.0) - 0.5;
  ivec2 size = textureSize(uTerrainAlb, 0);
  int y = int(ceil(p.y + uFootprint.y));
  if (y >= size.y) return false;
  int left = clamp(int(floor(p.x - uFootprint.x)), 0, size.x - 1);
  int right = clamp(int(ceil(p.x + uFootprint.x)), 0, size.x - 1);
  for (int x = left; x <= right; ++x) {
    if (texelFetch(uTerrainAlb, ivec2(x, y), 0).a < 1.0) return false;
  }
  return true;
}

void main() {
  if (uVis < 0.005) {
    outCol = vec4(0.0);
    return;
  }

  vec3 rd = camRay(vUv.x, vUv.y);

  float horizFade = smoothstep(0.015, 0.20, rd.y);
  if (horizFade < 0.005 || behindTerrain()) {
    outCol = vec4(0.0);
    return;
  }

  // Substorm surges running horizontally across the sky
  float surgeScale = min(1.35, max(1.0, uAspect / 1.78));
  float surgeDist = (abs(vUv.x - uSurge.x) - uSurge.y * 0.13) * surgeScale;
  float surgeField = uSurge.z * exp(-uSurge.y * 0.68 - surgeDist * surgeDist / 0.0065);

  // Smooth curved dome projection + bounded vertical ray flare ensures 100% continuous curtains with zero slicing
  vec2 baseXZ = rd.xz / (rd.y + 0.15);
  vec2 pBase = baseXZ * 0.92;
  vec3 accum = vec3(0.0);
  float invSteps = 1.0 / float(uSteps);

  for (int i = 0; i < 28; i++) {
    float alt = (float(i) + 0.5) * invSteps;
    if (alt >= 0.94) break;

    // Gentle upward perspective flare along magnetic-zenith field lines (small step delta << curtain width)
    vec2 p = pBase * (1.0 + alt * (0.28 + 0.08 * uAct)) + vec2(0.04, -0.13) * alt;
    p.y *= 0.92;

    float d1, d2, d3;
    evalCurtains(p, alt, surgeField, d1, d2, d3);

    // Sharp luminous lower border + graceful fade out below top of starry sky
    float baseEdge = smoothstep(0.0, 0.12, alt);
    float lc = (alt - 0.11) / 0.085;
    float lowerCrest = (0.68 + 0.20 * uPulse) * exp(-lc * lc);
    float topFade = 1.0 - smoothstep(0.55, 0.94, alt);
    float mainDecay = 2.65 - 0.55 * uAct;
    float upperDecay = 2.15 - 0.20 * uShimmer;
    float mainProf = baseEdge * (exp(-alt * mainDecay) + lowerCrest) * topFade;
    float upperProf = smoothstep(0.08, 0.28, alt) * exp(-alt * upperDecay) * topFade;

    float surgeMult = 1.0 + surgeField * 1.05;
    float mainD = d1 * 1.45 + d3 * 0.95;
    if ((mainD * mainProf + d2 * upperProf) * surgeMult * 1.60 < 0.002) continue;
    vec2 pRay = pBase * (1.0 + alt * 0.06);
    float rayA = textureLod(uNoiseTex, pRay * vec2(0.110, 0.010) + vec2(uMotion * 0.006, -uDrift * 0.002), 0.0).r;
    float rayB = textureLod(uNoiseTex, pRay * vec2(0.180, 0.014) - vec2(uMotion * 0.009, 0.0), 0.0).b;
    float rayMix = clamp(rayA * 0.48 + rayB * 0.52, 0.0, 1.0);
    float rayPow = 2.1 - 0.24 * uShimmer;
    float rays = 0.18 + (1.15 + 0.26 * uShimmer) * pow(max(0.0, rayMix), rayPow);
    float densMain = mainD * rays * mainProf;
    float densUpper = d2 * rays * upperProf;
    float totalDens = (densMain + densUpper) * surgeMult;

    if (totalDens > 0.002) {
      vec3 cLower = vec3(1.18, 0.06, 0.56);
      vec3 cGreen = vec3(0.03, 1.05, 0.40);
      vec3 cTeal  = vec3(0.06, 0.80, 0.72);
      vec3 cViolet = vec3(0.28, 0.18, 0.88) * (1.0 + 0.16 * uShimmer);
      vec3 cRuby  = vec3(0.38, 0.05, 0.18);

      // Keep crimson/magenta nitrogen border vivid along the lower rim on beats/surges, returning cleanly to green above.
      float pinkMask = 1.0 - smoothstep(0.05, 0.22, alt);
      float pinkBoost = 0.34 * uPulse;
      float pinkAmt = (0.14 + 0.60 * uAct + 0.68 * min(surgeField, 1.0) + pinkBoost) * pinkMask;
      vec3 col = mix(cGreen, cTeal, smoothstep(0.22, 0.50, alt));
      col = mix(col, cViolet, smoothstep(0.46, 0.74, alt));
      col = mix(col, cRuby, smoothstep(0.68, 0.94, alt));
      col = mix(col, cLower, clamp(pinkAmt, 0.0, 0.93));

      float distFade = exp(-length(p) * 0.055);
      accum += col * totalDens * distFade * invSteps;
    }
  }

  float pulseGain = 1.0 + 0.44 * uPulse;
  float lumScale = uVis * (1.60 + 0.62 * uAct) * pulseGain * horizFade;
  vec3 rgb = accum * lumScale;
  float peak = max(rgb.r, max(rgb.g, rgb.b));
  rgb /= (1.0 + peak * 0.52);

  outCol = vec4(max(rgb, 0.0) / uHdrScale, 1.0);
}
`;

  const FRAG_CLOUDS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outCol;

uniform sampler2D uNoiseTex;
uniform float uTime;
uniform float uCloudiness;
uniform float uGloom;
uniform float uLight;
uniform float uGolden;
uniform float uLightning;
uniform float uAspect;
uniform float uHzUv;
uniform float uFocal;
uniform float uSeed;
uniform vec3 uSunDir;
uniform vec3 uMoonDir;
uniform vec3 uSunColor;
uniform vec3 uSkyMid;
uniform vec3 uAuroraGlow;
uniform float uMoonLight;
uniform float uHdrScale;

float cloudDensity(vec2 p, float cov) {
  float n = 0.52 * texture(uNoiseTex, p * 0.085).r
          + 0.29 * texture(uNoiseTex, p * 0.195 + vec2(0.31, 0.17)).g
          + 0.19 * texture(uNoiseTex, p * 0.430 + vec2(0.11, 0.63)).b;
  float thresh = mix(0.72, 0.27, clamp(cov, 0.0, 1.0));
  return smoothstep(thresh - 0.035, thresh + 0.10, n);
}

float cloudShadow(vec2 p, float cov) {
  float n = 0.64 * texture(uNoiseTex, p * 0.085).r
          + 0.36 * texture(uNoiseTex, p * 0.195 + vec2(0.31, 0.17)).g;
  float thresh = mix(0.72, 0.27, clamp(cov, 0.0, 1.0));
  return smoothstep(thresh - 0.035, thresh + 0.10, n);
}

float hgPhase(float cosTheta, float g) {
  float g2 = g * g;
  return (1.0 - g2) / (4.0 * 3.14159 * pow(max(0.05, 1.0 + g2 - 2.0 * g * cosTheta), 1.5));
}

vec3 camRay(float sx, float vY) {
  float yaw = (sx - 0.5) * (uAspect / uFocal);
  float pitch = atan(vY * (1.0 - uHzUv), uFocal);
  float cp = cos(pitch);
  return vec3(sin(yaw) * cp, sin(pitch), cos(yaw) * cp);
}

void main() {
  vec3 rd = camRay(vUv.x, vUv.y);

  float horizFade = smoothstep(0.012, 0.20, rd.y);
  if (horizFade < 0.005 || uCloudiness < 0.01) {
    outCol = vec4(0.0);
    return;
  }

  float tPlane = 1.0 / max(rd.y, 0.045);
  vec2 wind = vec2(uTime * 0.012, uTime * 0.004) + vec2(uSeed * 0.11, uSeed * 0.07);
  vec2 pCum = rd.xz * tPlane * 0.42 + wind;

  float dCum = cloudDensity(pCum, uCloudiness);
  vec3 lightDir = uLight > 0.15 ? uSunDir : uMoonDir;
  float dShad = cloudShadow(pCum + lightDir.xz * 0.24, uCloudiness);

  float beer = exp(-dShad * 1.55) * (0.42 + 0.58 * (1.0 - exp(-dCum * 3.0)));
  float cosSun = dot(rd, uSunDir);
  float cosMoon = dot(rd, uMoonDir);

  float sunSilver = hgPhase(cosSun, 0.66) * (0.55 + 1.35 * uGolden) * (1.0 - uGloom * 0.55);
  float moonSilver = hgPhase(cosMoon, 0.62) * uMoonLight * 0.9;

  vec3 dayLit = mix(uSkyMid * 0.75, vec3(1.0, 0.99, 0.97), 0.72);
  vec3 dayShadow = mix(uSkyMid * 0.55, vec3(0.32, 0.40, 0.54), 0.55);
  vec3 sunWarm = mix(uSunColor, vec3(1.0, 0.48, 0.54), 0.35);

  dayLit = mix(dayLit, sunWarm * 1.15, uGolden * 0.80);
  dayShadow = mix(dayShadow, sunWarm * 0.55 + vec3(0.16, 0.12, 0.24), uGolden * 0.75);

  vec3 nightLit = vec3(0.055, 0.080, 0.145) * (0.45 + 0.9 * uMoonLight) + uAuroraGlow * 0.35;
  vec3 nightShadow = vec3(0.018, 0.026, 0.052) + uAuroraGlow * 0.12;

  vec3 litCol = mix(nightLit, dayLit, uLight);
  vec3 shadCol = mix(nightShadow, dayShadow, uLight);

  vec3 stormCol = vec3(0.24, 0.26, 0.31) * (0.20 + 0.75 * uLight);
  litCol = mix(litCol, stormCol * 1.25, uGloom * 0.75);
  shadCol = mix(shadCol, stormCol * 0.68, uGloom * 0.80);

  vec3 cumCol = mix(shadCol, litCol, clamp(beer, 0.0, 1.0));
  cumCol += uSunColor * sunSilver * 0.42 * (0.25 + 0.75 * uLight + uGolden);
  cumCol += vec3(0.68, 0.78, 1.0) * moonSilver * 0.30;
  cumCol += vec3(0.72, 0.82, 1.0) * uLightning * (0.45 + 0.85 * (1.0 - dShad));

  vec2 pCir = rd.xz * tPlane * 0.20 + wind * 1.6 + vec2(3.7, 1.9);
  float c1 = texture(uNoiseTex, pCir * vec2(0.14, 0.04)).g;
  float c2 = texture(uNoiseTex, pCir * vec2(0.32, 0.09) + vec2(0.2, 0.4)).b;
  float cir = smoothstep(0.54, 0.84, c1 * 0.65 + c2 * 0.35) * (0.35 + 0.45 * clamp(uCloudiness * 1.6, 0.0, 1.0)) * (1.0 - uGloom * 0.65);
  vec3 cirCol = mix(vec3(0.08, 0.11, 0.18) * (0.4 + uMoonLight), mix(vec3(0.95, 0.96, 1.0), sunWarm * 1.25, uGolden * 0.85), uLight);

  float aCum = dCum * (0.76 + 0.22 * uGloom) * horizFade;
  float aCir = cir * 0.44 * horizFade;
  vec3 totalRgb = cirCol * aCir * (1.0 - aCum) + cumCol * aCum;
  float totalAlpha = clamp(aCum + aCir * (1.0 - aCum), 0.0, 1.0);

  if (uGloom > 0.05) {
    float veil = uGloom * 0.45 * horizFade;
    vec3 veilCol = mix(vec3(0.04, 0.05, 0.08), vec3(0.32, 0.35, 0.40), uLight) + vec3(0.45, 0.52, 0.7) * uLightning * 0.35;
    totalRgb = totalRgb * (1.0 - veil) + veilCol * veil;
    totalAlpha = clamp(totalAlpha + veil * (1.0 - totalAlpha), 0.0, 1.0);
  }

  outCol = vec4(max(totalRgb, 0.0) / uHdrScale, totalAlpha);
}
`;

  function wanted(env) {
    const mode = W.S.aurora;
    if (mode === 'never' || env.night < 0.45 || env.cloudiness > 0.68) return 0;
    if (mode === 'always') return 1;
    const geo = W.smooth(48, 60, Math.abs(W.S.latitude));
    const music = W.S.audioreact ? W.smooth(0.10, 0.45, musicPresence) : 0;
    return Math.max(geo, music);
  }

  function sampleAudio(bass, mid, high, now) {
    const gap = now - audioAt;
    audioAt = now;
    audioEnergy = 0.50 * bass + 0.35 * mid + 0.15 * high;
    audioTexture = W.smooth(0.025, 0.35, 0.40 * mid + 0.60 * high);
    if (gap >= audioTimeoutMs) {
      // Seed from the first packet so joining an already loud section does not trigger a beat.
      lastBass = bassRef = bass;
      lastMid = midRef = mid;
      return;
    }

    // Ratios preserve contrast across playback volumes. A minimum rise keeps soft fades from acting like hits.
    const kick = W.smooth(0.18, 0.74, onsetRise(bass, lastBass, bassRef))
      * W.smooth(0.020, 0.032, bass - lastBass);
    const accent = W.smooth(0.24, 0.80, onsetRise(mid, lastMid, midRef))
      * W.smooth(0.018, 0.048, mid - lastMid);
    const hit = W.clamp(0.8 * kick + 0.4 * accent, 0, 1);
    if (W.S.audioreact && W.S.audiopulse > 0 && hit > 0) {
      while (hits.length && now - hits[0].at >= pulseEndMs) hits.shift();
      const last = hits[hits.length - 1];
      if (!last || hit > last.strength * Math.exp(-13 * (now - last.at) / 1000)) {
        hits.push({ at: now, strength: hit });
      }
    }

    const dt = gap / 1000;
    bassRef = smoothRate(bassRef, bass, 14, dt);
    midRef = smoothRate(midRef, mid, 14, dt);
    lastBass = bass;
    lastMid = mid;
  }

  function updateActivity(dt, t) {
    const react = W.S.audioreact ? W.clamp(W.S.audiopulse, 0, 200) / 100 : 0;
    const now = performance.now();
    const hasSound = react > 0 && now - audioAt < audioTimeoutMs && audioEnergy > 0.006;
    musicPresence = smoothRate(musicPresence, hasSound ? 1 : 0, hasSound ? 4.5 : (react > 0 ? 0.85 : 4.0), dt);

    if (react > 0) {
      // Each accent eases in and out. Overlapping hits keep the current glow without adding their peaks.
      let envelope = 0;
      for (const hit of hits) {
        const age = now - hit.at;
        const shape = age < pulseAttackMs
          ? W.smooth(0, pulseAttackMs, age)
          : 1 - W.smooth(pulseAttackMs, pulseEndMs, age);
        envelope = Math.max(envelope, hit.strength * shape);
      }
      const drive = 0.70 * envelope * react;
      pulse = drive / (1 + 0.5 * drive);
    } else {
      hits.length = 0;
      pulse = 0;
    }
    shimmer = react > 0
      ? smoothRate(shimmer, hasSound ? Math.min(1, audioTexture * react) : 0, 6, dt)
      : 0;

    const natural = 0.28 + 0.16 * Math.sin(t * 0.09) * Math.cos(t * 0.053) + 0.08 * Math.sin(t * 0.21);
    act = smoothRate(act, natural, natural > act ? 2.0 : 0.60, dt);

    if (!hasSound && musicPresence < 0.05 && (nextNaturalSurge -= dt) <= 0) {
      nextNaturalSurge = 13 + Math.random() * 14;
      naturalSurge = {
        x: 0.20 + Math.random() * 0.60,
        age: 0,
        strength: 0.42 + Math.random() * 0.28
      };
    }
    if (naturalSurge) {
      naturalSurge.age += dt;
      if (naturalSurge.age > 4.2) naturalSurge = null;
    }
    if (naturalSurge) {
      surgeUniform[0] = naturalSurge.x;
      surgeUniform[1] = naturalSurge.age;
      surgeUniform[2] = naturalSurge.strength * (1 - musicPresence);
    } else {
      surgeUniform[2] = 0;
    }
  }

  function discard(staged) {
    if (!staged) return;
    const GL = W.GL;
    if (staged.auroraFBO) GL.freeFBO(staged.auroraFBO);
    if (staged.cloudFBO) GL.freeFBO(staged.cloudFBO);
  }

  async function stage(layout = W.L) {
    const GL = W.GL, gl = GL.ctx();
    const { w, aboveH } = layout;
    const quality = layout.quality || W.S.quality;
    const aScale = { high: 0.45, medium: 0.34, low: 0.24 }[quality] || 0.34;
    const cScale = { high: 0.45, medium: 0.32, low: 0.22 }[quality] || 0.32;
    const aw = Math.max(32, Math.round(w * aScale)), ah = Math.max(24, Math.round(aboveH * aScale));
    const cw = Math.max(32, Math.round(w * cScale)), ch = Math.max(24, Math.round(aboveH * cScale));

    const out = {};
    try {
      GL.program('auroraPass', FRAG_AURORA);
      GL.program('cloudPass', FRAG_CLOUDS);
      out.auroraFBO = GL.makeHDRFBO(aw, ah, gl.LINEAR, gl.CLAMP_TO_EDGE, 1);
      out.cloudFBO = GL.makeHDRFBO(cw, ch, gl.LINEAR, gl.CLAMP_TO_EDGE, 1);
      return out;
    } catch (e) {
      discard(out);
      throw e;
    }
  }

  function commit(staged) {
    if (!staged) return;
    const GL = W.GL;
    if (auroraFBO) GL.freeFBO(auroraFBO);
    if (cloudFBO) GL.freeFBO(cloudFBO);
    auroraFBO = staged.auroraFBO;
    cloudFBO = staged.cloudFBO;
    auroraActive = false;
    cloudDirty = true;
    lastCloudKey = '';
    cloudTimer = 0;
  }

  function resetGL() {
    auroraFBO = null;
    cloudFBO = null;
    auroraActive = false;
    cloudDirty = true;
    lastCloudKey = '';
    cloudTimer = 0;
  }

  async function init() {
    commit(await stage(W.L));
  }

  function draw(env, t, dt) {
    const GL = W.GL;
    updateActivity(dt, t);
    const mode = W.S.aurora;
    if (lastMode === null) lastMode = mode;
    const w = wanted(env);
    if (mode === 'never') {
      fade = 0;
    } else if (mode !== lastMode && w <= 0.001) {
      fade = 0;
    } else {
      fade += (w - fade) * Math.min(1, dt * 0.55);
    }
    lastMode = mode;

    const intensity = W.clamp(W.S.auroraintensity, 20, 200) / 100;
    const vis = mode === 'never' ? 0 : fade * W.smooth(0.45, 0.88, env.night) * (1 - env.cloudiness * 0.78) * intensity;
    auroraActive = vis >= 0.005 && mode !== 'never' && !!auroraFBO;

    env.auroraVis = auroraActive ? vis : 0;
    lastVis = env.auroraVis;
    env.auroraAct = act;
    if (auroraActive) {
      const gScale = vis * (0.55 + 0.55 * act) * (1 + 0.15 * pulse);
      const beatPink = pulse * 0.20;
      env.auroraGlow = [
        gScale * (0.02 + beatPink * 0.08),
        gScale * 0.13,
        gScale * (0.07 + beatPink * 0.05)
      ];
    } else {
      env.auroraGlow = [0, 0, 0];
    }

    motion += dt * (1 + act * 2.2);
    drift += dt;

    const hdrScale = GL.hdrScale();
    const quality = W.L.quality || W.S.quality;
    const seed = W.L.seed !== undefined ? W.L.seed : W.S.seed;
    if (auroraActive) {
      const steps = { high: 28, medium: 20, low: 12 }[quality] || 20;
      const terrain = W.Terrain.textures();
      const margin = W.Terrain.margins.terrain;
      const gx = terrain.alb.w / (1 + 2 * margin);
      const gy = terrain.alb.h * terrain.terrainVScale;
      GL.drawQuad(GL.program('auroraPass'), auroraFBO, {
        uNoiseTex: GL.noiseTex(),
        uTerrainAlb: terrain.alb,
        uTerrainGrid: [gx, gy, (W.parNorm() * 0.018 + margin) * gx],
        uFootprint: [gx / auroraFBO.w + 0.01, gy / auroraFBO.h + 0.01],
        uMotion: motion,
        uDrift: drift,
        uAspect: W.L.aspect,
        uHzUv: W.L.hzUv,
        uFocal: W.L.focal,
        uVis: vis,
        uAct: act,
        uSeed: seed,
        uSteps: steps,
        uHdrScale: hdrScale,
        uSurge: surgeUniform,
        uPulse: pulse,
        uShimmer: shimmer
      });
    }

    const cKey = `${env.weather}|${Math.round(env.light * 40)}|${Math.round(env.golden * 40)}|${env.lightning > 0 ? 1 : 0}|${auroraActive ? 1 : 0}|${seed}`;
    cloudTimer -= dt;
    if (cloudDirty || cKey !== lastCloudKey || cloudTimer <= 0) {
      cloudDirty = false;
      lastCloudKey = cKey;
      cloudTimer = 0.08;
      const sunL = [Math.pow(env.sunColor[0] / 255, 2), Math.pow(env.sunColor[1] / 255, 2), Math.pow(env.sunColor[2] / 255, 2)];
      const midL = [Math.pow(env.sky.mid[0] / 255, 2), Math.pow(env.sky.mid[1] / 255, 2), Math.pow(env.sky.mid[2] / 255, 2)];
      GL.drawQuad(GL.program('cloudPass'), cloudFBO, {
        uNoiseTex: GL.noiseTex(),
        uTime: t,
        uCloudiness: env.cloudiness,
        uGloom: env.gloom,
        uLight: env.light,
        uGolden: env.golden,
        uLightning: env.lightning,
        uAspect: W.L.aspect,
        uHzUv: W.L.hzUv,
        uFocal: W.L.focal,
        uSeed: seed,
        uSunDir: env.sunDir,
        uMoonDir: env.moonDir,
        uSunColor: sunL,
        uSkyMid: midL,
        uAuroraGlow: env.auroraGlow,
        uMoonLight: env.moonLight,
        uHdrScale: hdrScale
      });
    }
  }

  return {
    init,
    stage,
    commit,
    discard,
    resetGL,
    sampleAudio,
    draw,
    auroraTex: () => (auroraActive && auroraFBO ? auroraFBO.tex : W.GL.blackTex()),
    cloudTex: () => (cloudFBO ? cloudFBO.tex : W.GL.blackTex()),
    debugState: () => ({ act, pulse, shimmer, musicPresence, surges: naturalSurge ? 1 : 0, auroraVis: lastVis })
  };
})();
