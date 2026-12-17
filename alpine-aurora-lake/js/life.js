// Pooled particle & wildlife engine rendered in two single-call WebGL2 instanced quad batches:
// 1. Sky/Far batch (rendered into aboveFBO so meteors, birds, smoke, lake mist, and fireworks reflect cleanly).
// 2. Foreground/Water batch (canoe + lantern, fireflies, leaves/petals, rain streaks, bokeh snow).
// Also tracks water ripple rings (from rain & jumping fish) passed directly into the water shader!
W.Life = (() => {
  const MAX_SKY = 1100, MAX_FG = 1600, STRIDE = 10; // floats per instance: x,y,w,h, r,g,b,a, ang,kindMode
  const skyBuf = new Float32Array(MAX_SKY * STRIDE);
  const fgBuf = new Float32Array(MAX_FG * STRIDE);
  let skyCount = 0, fgCount = 0;

  let prog = null, vao = null, quadVBO = null, instVBO = null, vaoCtxId = -1;

  // Fixed entity pools
  const meteors = [], flocks = [], smoke = [], mists = [], rockets = [], sparks = [];
  const drops = [], flakes = [], flies = [], bits = [], ripples = [];
  const rippleUniform = new Float32Array(32); // 8 * vec4(xUv, yUv, age, strength)
  let canoe = null;
  let nextMeteor = 5, nextFlock = 4, nextRocket = 0, nextBolt = 9, nextFish = 5, nextCanoe = 18;
  let boltLife = 0, boltActive = false, flash = 0, fwX = 0.5, fwY = 0.65;

  const VERT_SPRITE = `#version 300 es
layout(location = 0) in vec2 aQuad;
layout(location = 1) in vec4 aRect;   // cx, cy, w, h in target UV space (0..1)
layout(location = 2) in vec4 aColor;  // r, g, b, a (linear)
layout(location = 3) in vec2 aMeta;   // angle (rad), kind + mode*16

out vec2 vQuad;
out vec4 vColor;
flat out float vKind;
flat out float vMode;

uniform float uAspect;

void main() {
  float c = cos(aMeta.x), s = sin(aMeta.x);
  vec2 local = aQuad * aRect.zw;
  vec2 rot = vec2(local.x * c - local.y * s, local.x * s + local.y * c);
  rot.x /= uAspect;
  vec2 pos = (aRect.xy + rot) * 2.0 - 1.0;
  gl_Position = vec4(pos, 0.0, 1.0);
  vQuad = aQuad;
  vColor = aColor;
  vKind = mod(aMeta.y, 16.0);
  vMode = floor(aMeta.y / 16.0);
}`;

  const FRAG_SPRITE = `#version 300 es
precision highp float;
in vec2 vQuad;
in vec4 vColor;
flat in float vKind;
flat in float vMode;
out vec4 outCol;

uniform float uHdrScale;

void main() {
  vec2 p = vQuad * 2.0; // -1..1
  float shape = 0.0;
  vec3 rgb = vColor.rgb;
  int k = int(vKind + 0.5);

  if (k == 0) {
    // Soft radial glow (firefly, spark head, lantern aura)
    float r2 = dot(p, p);
    if (r2 > 1.0) discard;
    shape = exp(-r2 * 4.5) * (1.0 - r2);
  } else if (k == 1) {
    // Tapered glowing streak / rain / meteor
    float d = abs(p.y) / max(0.08, 1.0 - abs(p.x) * 0.4);
    if (abs(p.x) > 1.0 || d > 1.0) discard;
    shape = (1.0 - d * d) * smoothstep(-1.0, 0.65, p.x);
  } else if (k == 2) {
    // Bird silhouette (curved gull/goose V-wings)
    float ax = abs(p.x);
    float arch = -0.35 + 0.72 * ax - 0.35 * ax * ax;
    float d = abs(p.y - arch);
    float thick = mix(0.22, 0.06, ax);
    if (ax > 1.0 || d > thick) discard;
    shape = 1.0 - smoothstep(thick * 0.35, thick, d);
  } else if (k == 3) {
    // Leaf / blossom petal
    float r2 = p.x * p.x + (p.y * 1.45) * (p.y * 1.45);
    if (r2 > 1.0) discard;
    shape = 1.0 - smoothstep(0.65, 1.0, r2);
  } else if (k == 4) {
    // Soft atmospheric mist / chimney smoke puff
    float r2 = dot(p, p);
    if (r2 > 1.0) discard;
    shape = pow(max(0.0, 1.0 - r2), 1.85);
  } else if (k == 5) {
    // Bokeh snowflake
    float r2 = dot(p, p);
    if (r2 > 1.0) discard;
    shape = 1.0 - smoothstep(0.35, 1.0, r2);
  } else if (k == 6) {
    // Alpine canoe + paddler silhouette
    float hull = step(abs(p.y + 0.35 - 0.14 * p.x * p.x), 0.18 * (1.0 - 0.35 * p.x * p.x)) * step(abs(p.x), 0.96);
    float p1 = step(length((p - vec2(-0.34, 0.05)) * vec2(2.2, 1.0)), 0.24);
    float p2 = step(length((p - vec2(0.32, 0.06)) * vec2(2.2, 1.0)), 0.24);
    shape = max(hull, max(p1, p2));
    if (shape < 0.1) discard;
  } else if (k == 7) {
    // Bat silhouette (Halloween)
    float ax = abs(p.x);
    float wing = -0.15 + 0.55 * sin(ax * 2.4);
    float d = abs(p.y - wing);
    float body = step(length(p * vec2(3.2, 1.5)), 0.5);
    float wmask = step(ax, 1.0) * (1.0 - smoothstep(0.06, 0.24, d));
    shape = max(body, wmask);
    if (shape < 0.1) discard;
  }

  float a = vColor.a * shape;
  if (a < 0.002) discard;

  // Unified linear HDR output divided by uHdrScale (1.0 on RGBA16F, 3.0 on SRGB8_ALPHA8/RGBA8).
  vec3 outRgb = (rgb * a) / uHdrScale;
  outCol = vec4(outRgb, vMode > 0.5 ? 0.0 : a);
}`;

  function push(buf, idx, max, x, y, w, h, ang, r, g, b, a, kind, add = false) {
    if (idx >= max || a < 0.003) return idx;
    const o = idx * STRIDE;
    buf[o] = x; buf[o + 1] = y; buf[o + 2] = w; buf[o + 3] = h;
    buf[o + 4] = r; buf[o + 5] = g; buf[o + 6] = b; buf[o + 7] = a;
    buf[o + 8] = ang; buf[o + 9] = kind + (add ? 16 : 0);
    return idx + 1;
  }

  function addRipple(xUv, yUv, strength) {
    ripples.push({ x: xUv, y: yUv, age: 0, s: strength });
    if (ripples.length > 8) ripples.shift();
  }

  function resetGL() {
    prog = null;
    vao = null;
    quadVBO = null;
    instVBO = null;
    vaoCtxId = -1;
  }

  function resetParticles(layout) {
    const quality = (layout && layout.quality) || W.S.quality;
    const seed = (layout && layout.seed !== undefined) ? layout.seed : W.S.seed;
    const aspect = (layout && layout.aspect) || 1.78;
    const q = { high: 1, medium: 0.7, low: 0.45 }[quality] || 0.7;
    const rnd = W.rng(seed + 55);
    const wideScale = W.clamp(aspect / 1.78, 1, 2.2);

    drops.length = 0;
    for (let i = 0; i < (340 * q * wideScale | 0); i++) {
      drops.push({ x: rnd(), y: rnd(), v: 0.9 + rnd() * 0.6, l: 0.65 + rnd() * 0.75 });
    }
    flakes.length = 0;
    for (let i = 0; i < (280 * q * wideScale | 0); i++) {
      flakes.push({ x: rnd(), y: rnd(), r: 0.002 + Math.pow(rnd(), 2.6) * 0.006, ph: rnd() * 7, v: 0.03 + rnd() * 0.05 });
    }
    flies.length = 0;
    for (let i = 0; i < (55 * q * wideScale | 0); i++) {
      flies.push({ x: rnd(), y: 0.02 + rnd() * 0.32, ph: rnd() * 7, per: 2.2 + rnd() * 3.8, vx: 0, vy: 0 });
    }
    mists.length = 0;
    for (let i = 0; i < (14 * q * wideScale | 0); i++) {
      mists.push({ x: rnd(), y: 0.012 + rnd() * 0.065, w: (0.16 + rnd() * 0.18) / wideScale, h: 0.020 + rnd() * 0.022, sp: (0.003 + rnd() * 0.005) * (rnd() < 0.5 ? 1 : -1), ph: rnd() * 7 });
    }
    meteors.length = 0; flocks.length = 0; smoke.length = 0;
    rockets.length = 0; sparks.length = 0; bits.length = 0; ripples.length = 0;
    canoe = null;
    flash = 0; fwX = 0.5; fwY = 0.65;
  }

  function stage(layout = W.L) {
    const GL = W.GL, gl = GL.ctx(), curCtxId = GL.ctxId();
    const nextProg = (!prog || vaoCtxId !== curCtxId) ? GL.program('lifeSprites', FRAG_SPRITE, VERT_SPRITE) : prog;
    if (vao && vaoCtxId === curCtxId) {
      return { reuse: true, prog: nextProg, layout, ctxId: curCtxId };
    }
    let nextVao = null, nextQuadVBO = null, nextInstVBO = null;
    try {
      nextVao = gl.createVertexArray();
      if (!nextVao) throw new Error('Particle VAO allocation failed');
      gl.bindVertexArray(nextVao);

      while (gl.getError() !== gl.NO_ERROR) {}
      nextQuadVBO = gl.createBuffer();
      if (!nextQuadVBO) throw new Error('Particle quad buffer allocation failed');
      gl.bindBuffer(gl.ARRAY_BUFFER, nextQuadVBO);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
        -0.5, -0.5, 0.5, -0.5, 0.5, 0.5,
        -0.5, -0.5, 0.5, 0.5, -0.5, 0.5
      ]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

      nextInstVBO = gl.createBuffer();
      if (!nextInstVBO) throw new Error('Particle instance buffer allocation failed');
      gl.bindBuffer(gl.ARRAY_BUFFER, nextInstVBO);
      gl.bufferData(gl.ARRAY_BUFFER, Math.max(MAX_SKY, MAX_FG) * STRIDE * 4, gl.DYNAMIC_DRAW);
      const err = gl.getError();
      if (err !== gl.NO_ERROR) throw new Error(`Particle buffer allocation failed: 0x${err.toString(16)}`);

      const B = STRIDE * 4;
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, B, 0); gl.vertexAttribDivisor(1, 1);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, B, 16); gl.vertexAttribDivisor(2, 1);
      gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, B, 32); gl.vertexAttribDivisor(3, 1);
      gl.bindVertexArray(null);
      gl.bindBuffer(gl.ARRAY_BUFFER, null);
      return { reuse: false, prog: nextProg, vao: nextVao, quadVBO: nextQuadVBO, instVBO: nextInstVBO, layout, ctxId: curCtxId };
    } catch (err) {
      gl.bindVertexArray(null);
      gl.bindBuffer(gl.ARRAY_BUFFER, null);
      if (nextInstVBO) gl.deleteBuffer(nextInstVBO);
      if (nextQuadVBO) gl.deleteBuffer(nextQuadVBO);
      if (nextVao) gl.deleteVertexArray(nextVao);
      throw err;
    }
  }

  function discard(staged) {
    if (!staged || staged.reuse) return;
    const GL = W.GL, gl = GL.ctx();
    if (!gl || GL.isLost() || gl.isContextLost() || staged.ctxId !== GL.ctxId()) return;
    if (staged.instVBO) gl.deleteBuffer(staged.instVBO);
    if (staged.quadVBO) gl.deleteBuffer(staged.quadVBO);
    if (staged.vao) gl.deleteVertexArray(staged.vao);
  }

  function commit(staged) {
    if (!staged) return;
    const GL = W.GL, gl = GL.ctx();
    if (!staged.reuse) {
      if (gl && !GL.isLost() && !gl.isContextLost() && vaoCtxId === staged.ctxId) {
        if (instVBO && instVBO !== staged.instVBO) gl.deleteBuffer(instVBO);
        if (quadVBO && quadVBO !== staged.quadVBO) gl.deleteBuffer(quadVBO);
        if (vao && vao !== staged.vao) gl.deleteVertexArray(vao);
      }
      vao = staged.vao;
      quadVBO = staged.quadVBO;
      instVBO = staged.instVBO;
    }
    prog = staged.prog;
    vaoCtxId = staged.ctxId;
    resetParticles(staged.layout || W.L);
  }

  function init() {
    commit(stage(W.L));
  }

  function update(env, t, dt) {
    const quality = (W.L && W.L.quality) || W.S.quality;
    const q = { high: 1, medium: 0.7, low: 0.45 }[quality] || 0.7;
    const hzUv = W.L.hzUv;
    const fol = env.foliage;
    const parNorm = W.parNorm();
    const wideScale = W.clamp(W.L.aspect / 1.78, 1, 2.2);

    skyCount = 0;
    fgCount = 0;

    // ---- Lightning ----
    env.lightning = 0;
    if (env.weather === 'rain' && (nextBolt -= dt) <= 0) {
      nextBolt = 6 + Math.random() * 18;
      boltActive = true;
      boltLife = 0;
    }
    if (boltActive) {
      boltLife += dt;
      if (boltLife < 0.07 || (boltLife > 0.13 && boltLife < 0.21)) env.lightning = 1;
      if (boltLife > 0.28) boltActive = false;
    }

    // ---- Shooting stars (aboveFBO) ----
    if (W.S.shootingstars && env.night > 0.65 && env.cloudiness < 0.65) {
      if ((nextMeteor -= dt) <= 0) {
        nextMeteor = 3.5 + Math.random() * 14;
        const ang = (Math.random() < 0.5 ? -0.35 : -2.79) + (Math.random() - 0.5) * 0.35;
        meteors.push({ x: 0.15 + Math.random() * 0.7, y: 0.45 + Math.random() * 0.48, vx: Math.cos(ang) * 0.55 / wideScale, vy: Math.sin(ang) * 0.38, life: 0, max: 0.45 + Math.random() * 0.55 });
      }
    }
    const skyAspect = W.L.w / W.L.aboveH;
    for (let i = meteors.length - 1; i >= 0; i--) {
      const m = meteors[i];
      if ((m.life += dt) >= m.max) { meteors.splice(i, 1); continue; }
      const k = m.life / m.max, a = Math.sin(k * Math.PI) * env.night;
      const cx = m.x + m.vx * m.life, cy = m.y + m.vy * m.life;
      const ang = Math.atan2(m.vy, m.vx * skyAspect);
      skyCount = push(skyBuf, skyCount, MAX_SKY, cx, cy, 0.11, 0.0055, ang, 0.9, 0.96, 1.4, a * 1.1, 1, true);
    }

    // ---- Low morning/cool evening valley mist over the far shoreline (aboveFBO, linear space) ----
    const mistAmt = W.lerp(env.night > 0.3 && env.weather !== 'rain' ? 0.28 : 0, W.smooth(0.45, 0.02, env.sun.e) * W.smooth(-0.22, 0.0, env.sun.e), env.morningW);
    if (mistAmt > 0.03) {
      const mr = W.lerp(0.025, 0.30, env.light);
      const mg = W.lerp(0.030, 0.32, env.light);
      const mb = W.lerp(0.045, 0.36, env.light);
      for (const m of mists) {
        m.x += (m.sp / wideScale) * dt;
        if (m.x > 1.2) m.x = -0.2;
        if (m.x < -0.2) m.x = 1.2;
        const a = mistAmt * (0.04 + 0.025 * Math.sin(t * 0.25 + m.ph));
        skyCount = push(skyBuf, skyCount, MAX_SKY, m.x - parNorm * 0.012, m.y, m.w, m.h, 0, mr, mg, mb, a, 4, false);
      }
    }

    // ---- Bird flocks / Halloween bats (aboveFBO) ----
    const flockActive = env.golden > 0.15 || (env.light > 0.5 && env.gloom < 0.5) || (W.S.seasonal && env.season.halloween && env.night > 0.25);
    if (flockActive && W.S.wildlife > 0 && (nextFlock -= dt) <= 0) {
      nextFlock = (14 + Math.random() * 24) * 60 / Math.max(10, W.S.wildlife);
      const bats = W.S.seasonal && env.season.halloween && env.night > 0.25;
      const migrating = !bats && (fol.autumn > 0.3 || (fol.fresh > 0.4 && fol.leaves < 0.9));
      const dir = migrating ? (fol.autumn > 0.3 ? -1 : 1) : (Math.random() < 0.5 ? 1 : -1);
      const n = bats ? 6 + (Math.random() * 8 | 0) : migrating ? 8 + (Math.random() * 12 | 0) : 3 + (Math.random() * 5 | 0);
      const s = 0.008 + Math.random() * 0.008;
      const birds = [];
      for (let i = 0; i < n; i++) {
        const k = Math.ceil(i / 2) * (i % 2 ? 1 : -1);
        birds.push({ dx: -Math.abs(k) * 1.6 * s * dir / wideScale + (bats ? (Math.random() - 0.5) * 0.03 / wideScale : 0), dy: k * 0.9 * s + (bats ? (Math.random() - 0.5) * 0.03 : 0), ph: Math.random() * 7 });
      }
      flocks.push({ x: dir > 0 ? -0.1 : 1.1, y: 0.32 + Math.random() * 0.44, dir, s, bats, v: (bats ? 0.045 : 0.028) * (0.8 + Math.random() * 0.4) / wideScale, birds });
    }
    const birdLum = W.lerp(0.012, 0.09, env.light);
    for (let i = flocks.length - 1; i >= 0; i--) {
      const f = flocks[i];
      f.x += f.dir * f.v * dt;
      f.y += Math.sin(t * 0.4 + f.s * 80) * 0.004 * dt;
      if ((f.dir > 0 && f.x > 1.2) || (f.dir < 0 && f.x < -0.2)) { flocks.splice(i, 1); continue; }
      for (const b of f.birds) {
        const flap = 0.65 + 0.55 * Math.sin(t * (f.bats ? 18 : 8.5) + b.ph);
        const bx = f.x + b.dx - parNorm * 0.015, by = f.y + b.dy;
        skyCount = push(skyBuf, skyCount, MAX_SKY, bx, by, f.s * 1.4, f.s * flap, 0, birdLum, birdLum * 1.02, birdLum * 1.15, 0.85, f.bats ? 7 : 2, false);
      }
    }

    // ---- Cabin chimney smoke (aboveFBO) ----
    const home = (env.h > 6 && env.h < 23.8) || (W.S.seasonal && env.season.xmas);
    const fire = home && (fol.snow > 0.1 || fol.autumn > 0.4 || env.h < 9 || env.h > 19);
    if (fire && Math.random() < dt * 3.5) {
      const cab = W.Terrain.cabin();
      smoke.push({ x: cab.chimneyXNorm, y: cab.chimneyYNorm, life: 0, max: 4.5 + Math.random() * 2.5, s: 0.7 + Math.random() * 0.5 });
    }
    const smC = W.lerp(0.03, 0.42, env.light);
    for (let i = smoke.length - 1; i >= 0; i--) {
      const p = smoke[i];
      if ((p.life += dt) >= p.max) { smoke.splice(i, 1); continue; }
      const k = p.life / p.max;
      const sx = p.x + (p.life * 0.004 + Math.sin(p.life * 1.3 + p.s * 9) * 0.002) / wideScale - parNorm * 0.022;
      const sy = p.y + p.life * 0.018;
      const sz = (0.007 + k * 0.022) * p.s;
      skyCount = push(skyBuf, skyCount, MAX_SKY, sx, sy, sz, sz, 0, smC, smC, smC * 1.06, 0.14 * (1 - k) * Math.min(1, p.life * 2), 4, false);
    }

    // ---- Holiday Fireworks (aboveFBO) ----
    if (env.fireworks > 0 && (nextRocket -= dt) <= 0) {
      nextRocket = (0.35 + Math.random() * 1.6) / env.fireworks;
      rockets.push({ x: 0.25 + Math.random() * 0.55, y: 0.05, vx: (Math.random() - 0.5) * 0.03, vy: 0.48 + Math.random() * 0.22, hue: Math.random() * 360, kind: ['peony', 'ring', 'willow', 'crackle'][Math.random() * 4 | 0] });
    }
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.vy -= 0.45 * dt; r.x += r.vx * dt; r.y += r.vy * dt;
      skyCount = push(skyBuf, skyCount, MAX_SKY, r.x, r.y, 0.006, 0.024, Math.PI * 0.5, 1.2, 0.95, 0.6, 0.9, 1, true);
      if (r.vy <= 0.05) {
        const n = r.kind === 'ring' ? 48 : 84, sp = 0.14 + Math.random() * 0.08;
        for (let k = 0; k < n; k++) {
          const a = Math.random() * Math.PI * 2, m = r.kind === 'ring' ? 1 : Math.cbrt(Math.random());
          const hue = (r.kind === 'willow' ? 40 : (r.hue + (Math.random() < 0.2 ? 180 : 0)) % 360) / 60;
          const c = [
            Math.max(0.15, Math.min(1, Math.abs(hue - 3) - 1)),
            Math.max(0.15, Math.min(1, 2 - Math.abs(hue - 2))),
            Math.max(0.15, Math.min(1, 2 - Math.abs(hue - 4)))
          ];
          sparks.push({ x: r.x, y: r.y, vx: Math.cos(a) * sp * m / skyAspect, vy: Math.sin(a) * sp * m * (r.kind === 'ring' ? 0.55 : 1), life: 0, max: r.kind === 'willow' ? 2.8 : 1.5 + Math.random(), c, kind: r.kind });
        }
        flash = 0.65;
        fwX = r.x; fwY = r.y;
        rockets.splice(i, 1);
      }
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      if ((s.life += dt) >= s.max) { sparks.splice(i, 1); continue; }
      const drag = s.kind === 'willow' ? 2.1 : 1.4;
      s.vx *= Math.exp(-drag * dt);
      s.vy = s.vy * Math.exp(-drag * dt) - (s.kind === 'willow' ? 0.09 : 0.14) * dt;
      s.x += s.vx * dt; s.y += s.vy * dt;
      const k = 1 - s.life / s.max;
      let a = k * k;
      if (s.kind === 'crackle' && s.life > s.max * 0.5) a *= Math.random() < 0.5 ? 1.5 : 0;
      const ang = Math.atan2(s.vy, s.vx * skyAspect);
      skyCount = push(skyBuf, skyCount, MAX_SKY, s.x, s.y, 0.025, 0.006, ang, s.c[0] * 1.8, s.c[1] * 1.8, s.c[2] * 1.8, a, 1, true);
    }
    flash *= Math.exp(-3.2 * dt);
    env.fwFlash = flash;
    env.fwX = fwX;
    env.fwY = fwY;

    // ---- Fish jump ripples (into water ripple uniform) ----
    if (env.ice < 0.3 && W.S.wildlife > 0 && (nextFish -= dt) <= 0) {
      nextFish = (4 + Math.random() * 14) * 60 / Math.max(10, W.S.wildlife);
      addRipple(0.18 + Math.random() * 0.64, 0.05 + Math.random() * (hzUv * 0.72), 0.75);
    }

    // ---- Gliding Alpine Canoe + Lantern (foreground/water batch) ----
    if (!canoe && env.ice < 0.25 && env.gloom < 0.45 && W.S.wildlife > 0 && (nextCanoe -= dt) <= 0) {
      const dir = Math.random() < 0.5 ? 1 : -1;
      canoe = { x: dir > 0 ? -0.06 : 1.06, dir, d: 0.18 + Math.random() * 0.35, v: (0.004 + Math.random() * 0.0025) / wideScale };
    }
    if (canoe) {
      canoe.x += canoe.dir * canoe.v * dt;
      if (canoe.x < -0.10 || canoe.x > 1.10) {
        canoe = null;
        nextCanoe = (55 + Math.random() * 90) * 60 / Math.max(10, W.S.wildlife);
      } else {
        const y = hzUv * (1.0 - canoe.d * 0.82);
        const s = (0.016 + canoe.d * 0.024);
        const bob = Math.sin(t * 1.4) * 0.0012;
        const cx = canoe.x - parNorm * 0.03;
        const cr = W.lerp(0.02, 0.32, env.light), cg = W.lerp(0.015, 0.10, env.light), cb = W.lerp(0.015, 0.06, env.light);
        fgCount = push(fgBuf, fgCount, MAX_FG, cx, y + bob, s * 2.2, s * 0.9, 0, cr, cg, cb, 0.95, 6, false);
        if (env.night > 0.25) {
          const lx = cx + canoe.dir * (s * 0.95 / W.L.aspect), ly = y + bob + s * 0.15;
          fgCount = push(fgBuf, fgCount, MAX_FG, lx, ly, s * 0.9, s * 0.9, 0, 1.6, 1.05, 0.45, env.night * 0.95, 0, true);
          fgCount = push(fgBuf, fgCount, MAX_FG, lx, y - s * 1.1, s * 0.45, s * 2.6, 0, 1.2, 0.75, 0.30, env.night * 0.42, 0, true);
        }
      }
    }

    // ---- Seasonal leaves / petals ----
    const leafRate = fol.fallingLeaves * 8 * q * wideScale, petalRate = W.smooth(0.2, 0.8, fol.blossom) * 6 * q * wideScale;
    if (Math.random() < leafRate * dt) {
      const cols = [[0.62, 0.08, 0.02], [0.76, 0.24, 0.03], [0.82, 0.52, 0.05], [0.44, 0.16, 0.04]];
      bits.push({ kind: 'leaf', x: Math.random(), y: 1.02, c: cols[Math.random() * 4 | 0], ph: Math.random() * 7, s: 0.7 + Math.random() * 0.6 });
    }
    if (Math.random() < petalRate * dt) {
      bits.push({ kind: 'petal', x: Math.random(), y: 1.02, c: Math.random() < 0.6 ? [0.95, 0.56, 0.68] : [0.98, 0.92, 0.90], ph: Math.random() * 7, s: 0.6 + Math.random() * 0.5 });
    }
    const litBit = 0.08 + env.light * 0.92;
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i];
      b.x += ((0.018 * (1 + env.gloom * 1.5) + Math.sin(t * 1.3 + b.ph) * 0.022) / wideScale) * dt;
      b.y -= (b.kind === 'leaf' ? 0.040 : 0.025) * b.s * dt * (1 + 0.45 * Math.sin(t * 2 + b.ph));
      if (b.y < -0.04) { bits.splice(i, 1); continue; }
      const flip = Math.max(0.2, Math.abs(Math.cos(t * 3 + b.ph)));
      const sz = (b.kind === 'leaf' ? 0.008 : 0.005) * b.s;
      fgCount = push(fgBuf, fgCount, MAX_FG, b.x, b.y, sz, sz * flip, t * 1.6 + b.ph, b.c[0] * litBit, b.c[1] * litBit, b.c[2] * litBit, 0.92, 3, false);
    }

    // ---- Summer night fireflies ----
    const summer = fol.leaves > 0.85 && fol.autumn < 0.25 && fol.fresh < 0.7;
    const flyOn = W.S.fireflies && summer && env.night > 0.4 && env.weather !== 'rain' ? W.smooth(0.4, 0.8, env.night) : 0;
    if (flyOn > 0.01) {
      const beat = W.S.audioreact ? W.audio.bass : 0;
      for (const fl of flies) {
        fl.vx += (Math.random() - 0.5) * 0.028 * dt;
        fl.vy += (Math.random() - 0.5) * 0.022 * dt;
        fl.vx *= 0.96; fl.vy *= 0.96;
        fl.x += (fl.vx / wideScale) * dt; fl.y += fl.vy * dt;
        if (fl.y < 0.02 || fl.y > 0.34) fl.vy *= -1;
        if (fl.x < 0) fl.x += 1; if (fl.x > 1) fl.x -= 1;
        const p = ((t + fl.ph) % fl.per) / fl.per;
        const glow = Math.min(1, (p < 0.26 ? Math.sin(p / 0.26 * Math.PI) : 0) + beat * 1.15) * flyOn;
        if (glow < 0.03) continue;
        const r = 0.008 + beat * 0.007;
        fgCount = push(fgBuf, fgCount, MAX_FG, fl.x - parNorm * 0.04, fl.y, r, r, 0, 1.35, 1.75, 0.48, glow, 0, true);
      }
    }

    // ---- Rain streaks & lake rain ripples (steep angled streaks in linear space) ----
    if (env.weather === 'rain') {
      const wind = 0.14;
      const rc = W.lerp(0.18, 0.72, env.light);
      for (const d of drops) {
        d.y -= d.v * 1.45 * dt;
        d.x += d.v * 1.45 * Math.tan(wind) / W.L.aspect * dt;
        if (d.y < -0.05) { d.y = 1.05; d.x = Math.random() * 1.15 - 0.1; }
        fgCount = push(fgBuf, fgCount, MAX_FG, d.x, d.y, 0.026 * d.l, 0.0018, -Math.PI * 0.5 + wind, rc, rc * 1.02, rc * 1.10, 0.28 + env.night * 0.08, 1, false);
      }
      if (Math.random() < 0.65) addRipple(Math.random(), Math.pow(Math.random(), 0.7) * (hzUv * 0.95), 0.35);
    }

    // ---- Winter snowfall ----
    if (env.weather === 'snow') {
      const sc = W.lerp(0.14, 0.78, env.light);
      for (const f of flakes) {
        f.y -= (f.v + f.r * 5.0) * dt;
        f.x += ((Math.sin(t * 0.8 + f.ph) * 0.014 + 0.006) / wideScale) * dt;
        if (f.y < -0.03) { f.y = 1.03; f.x = Math.random(); }
        if (f.x > 1.02) f.x = -0.02;
        fgCount = push(fgBuf, fgCount, MAX_FG, f.x, f.y, f.r, f.r, 0, sc, sc, sc * 1.04, 0.72, 5, false);
      }
    }

    // ---- Update water ripple rings ----
    for (let i = ripples.length - 1; i >= 0; i--) {
      if ((ripples[i].age += dt) > 2.4) ripples.splice(i, 1);
    }
    for (let i = 0; i < 8; i++) {
      const r = ripples[i], o = i * 4;
      if (r) {
        rippleUniform[o] = r.x; rippleUniform[o + 1] = r.y;
        rippleUniform[o + 2] = r.age; rippleUniform[o + 3] = r.s;
      } else {
        rippleUniform[o + 3] = 0;
      }
    }
  }

  function drawBatch(buf, count, target) {
    const GL = W.GL, gl = GL.ctx();
    if (!count || !prog || !vao || vaoCtxId !== GL.ctxId()) return;
    if (target) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.fb);
      gl.viewport(0, 0, target.w, target.h);
    } else {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, W.L.w, W.L.h);
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(prog.p);
    gl.uniform1f(prog.u.uAspect.loc, target ? target.w / target.h : W.L.aspect);
    gl.uniform1f(prog.u.uHdrScale.loc, GL.hdrScale());

    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, instVBO);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf, 0, count * STRIDE);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, count);
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
  }

  return {
    init,
    stage,
    commit,
    discard,
    resetGL,
    update,
    drawSky: target => drawBatch(skyBuf, skyCount, target),
    hasFront: () => fgCount > 0,
    drawFront: target => drawBatch(fgBuf, fgCount, target),
    ripples: () => rippleUniform,
    rippleCount: () => ripples.length
  };
})();
