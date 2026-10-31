// The border. Both realms are drawn into the main canvas with a strip of overlap around the border; that strip
// is copied out twice (heaven's version, then hell's) and a WebGL shader composites the two along a turbulent
// burning seam: flame tongues lick into heaven, billows of cloud push into hell, and every edge where they
// touch burns white-hot, gold on heaven's side and fire on hell's. On top of that, in 2D: steam where the
// cloud sea meets the lava, sparks thrown off the seam, lightning along it, and particles that change when
// they cross (embers become motes of light, feathers catch fire and fall as ash). Every so often one side
// surges and pushes the border back.
W.Rift = (() => {
  const VS = 'attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }';
  const FS = `
precision highp float;
uniform sampler2D uH, uD, uN;
uniform vec2 uRes;
uniform float uSc, uSeam, uAmp, uTurb, uFire, uEnergy, uFull;
uniform vec3 uPh, uSurge;
uniform vec4 uO;
float noise(vec2 x) { vec2 p = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return texture2D(uN, (p + f + 0.5) / 256.0).r; }
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.0 + vec2(17.1, 9.3); a *= 0.5; } return s / 0.96875; }
float fbm3(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 3; i++) { s += a * noise(p); p = p * 2.0 + vec2(17.1, 9.3); a *= 0.5; } return s / 0.875; }
float seamX(float y) {
  float Y = y / uFull * 6.2831853;
  float m = 0.55 * sin(Y * 0.8 + uPh.x) + 0.3 * sin(Y * 1.9 + uPh.y) + 0.15 * sin(Y * 4.3 + uPh.z);
  float dy = (y - uSurge.x) / uSurge.y;
  return uSeam + uAmp * m - uSurge.z * exp(-dy * dy);
}
void main() {
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 uv = px / uRes;
  float d = (px.x - seamX(px.y)) / uSc;
  vec3 H0 = texture2D(uH, uv).rgb, D0 = texture2D(uD, uv).rgb;
  if (d < -(240.0 * uTurb + 150.0)) { gl_FragColor = vec4(H0, 1.0); return; }
  if (d > 170.0 * uTurb + 220.0 * uFire + 40.0) { gl_FragColor = vec4(D0, 1.0); return; }
  vec2 p = px / (240.0 * uSc);
  // Domain warp, then two fields: tall rising tongues of flame and round rising billows of cloud.
  vec2 q = vec2(fbm3(p + vec2(0.0, uO.x)), fbm3(p + vec2(5.2, 1.3 + uO.y)));
  float fl = smoothstep(0.42, 0.86, fbm(vec2(p.x * 2.2, p.y * 0.55) + q * 1.3 + vec2(0.0, uO.z)));
  float bl = smoothstep(0.45, 0.85, fbm(p * 1.25 + q * 0.9 + vec2(3.7, uO.w)));
  float f = d + (fl * 240.0 - bl * 170.0) * uTurb;   // < 0 heaven, > 0 hell (1080p pixels from the edge)
  // Heat shimmer on both sides of the edge.
  float heat = exp(-abs(f) / 70.0) * (0.6 + 0.6 * uEnergy);
  vec2 hd = vec2(noise(p * 6.0 + vec2(0.0, uO.z * 4.0)), noise(p * 6.0 + vec2(9.1, uO.z * 4.0))) - 0.5;
  vec2 duv = hd * heat * 9.0 * uSc / uRes;
  vec3 col = mix(texture2D(uH, uv + duv).rgb, texture2D(uD, uv + duv).rgb, smoothstep(-1.0, 1.0, f));
  // Fire on hell's side of every edge, then a charred rim before hell proper.
  float F = 100.0 * uFire * (1.0 + 0.25 * uEnergy), fd = f / F, hs = step(0.0, f);
  float hot = fbm3(vec2(p.x * 5.0, p.y * 2.2) + vec2(0.0, uO.z * 3.0));
  float fire = hs * (1.0 - smoothstep(0.0, 1.0, fd)) * (0.45 + hot);
  vec3 fc = mix(vec3(0.75, 0.12, 0.02), vec3(1.0, 0.55, 0.12), smoothstep(0.15, 0.6, fire));
  fc = mix(fc, vec3(1.0, 0.92, 0.6), smoothstep(0.6, 1.1, fire));
  float charB = hs * smoothstep(0.6, 1.0, fd) * (1.0 - smoothstep(1.1, 1.9, fd));
  col *= 1.0 - 0.55 * charB * (0.6 + 0.4 * hot);
  col = mix(col, fc, clamp(fire * 1.1, 0.0, 1.0));
  col += fc * fire * 0.35;
  // Holy light on heaven's side.
  float holy = (1.0 - hs) * exp(f / (22.0 * uFire));
  col += vec3(1.0, 0.86, 0.5) * holy * (0.4 + 0.35 * uEnergy);
  col = mix(col, vec3(1.0, 0.97, 0.86), holy * holy * 0.45);
  // White-hot core, with pulses of energy running up it.
  float cw = 2.2 + 1.8 * uEnergy;
  float pulse = 0.7 + 0.6 * noise(vec2(3.0, px.y / (55.0 * uSc) + uO.z * 6.0));
  col += vec3(1.0, 0.96, 0.85) * exp(-f * f / (cw * cw)) * pulse * (1.1 + uEnergy);
  // Sparks rising through the fire.
  float sp = noise(vec2(p.x * 26.0, p.y * 13.0 + uO.z * 24.0));
  col += vec3(1.0, 0.75, 0.35) * smoothstep(0.84, 0.95, sp) * hs * (1.0 - smoothstep(0.3, 1.8, fd)) * 1.4;
  // Fade to the untouched realms at the strip's ends.
  col = mix(H0, col, smoothstep(0.0, 40.0 * uSc, px.x));
  col = mix(D0, col, smoothstep(0.0, 40.0 * uSc, uRes.x - px.x));
  gl_FragColor = vec4(col, 1.0);
}`;

  let L, sc, glc = null, gl = null, prog = null, U = {}, tex = [], lost = false, stripH, stripD, sctxH, sctxD;
  const ph = [0, 0, 0], O = [0, 0, 0, 0];
  const surge = { y0: 0, sig: 1, amp: 0, dir: 1, start: -1, dur: 8, next: 20 };
  let seamBase = 0, energy = 0, embers = [], feathers = [], steam = [], smoke = [], sparks = [], arcs = [];
  let nextArc = 4, emberAcc = 0, featherAcc = 0, steamAcc = 0, smokeAcc = 0, sparkAcc = 0, spr = {};
  W.surge = { k: 0, dir: 1 };

  // Canonical x of the border's centerline at height y (without the shader's fine turbulence).
  W.seamX = y => {
    const Y = y / L.h * 6.2831853;
    const m = 0.55 * Math.sin(Y * 0.8 + ph[0]) + 0.3 * Math.sin(Y * 1.9 + ph[1]) + 0.15 * Math.sin(Y * 4.3 + ph[2]);
    const dy = (y - surge.y0) / surge.sig;
    return seamBase + L.amp * m - surge.amp * Math.exp(-dy * dy);
  };

  function setupGL() {
    gl = null; prog = null;
    if (!glc) {
      glc = document.createElement('canvas');
      glc.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; });
      glc.addEventListener('webglcontextrestored', () => { lost = false; setupGL(); });
    }
    glc.width = 2 * L.R; glc.height = L.h;
    const g = glc.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    if (!g || g.isContextLost()) return;
    const sh = (type, src) => { const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) { console.error(g.getShaderInfoLog(s)); return null; } return s; };
    const vs = sh(g.VERTEX_SHADER, VS), fs = sh(g.FRAGMENT_SHADER, FS);
    if (!vs || !fs) return;
    const p = g.createProgram(); g.attachShader(p, vs); g.attachShader(p, fs); g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS)) { console.error(g.getProgramInfoLog(p)); return; }
    g.useProgram(p);
    const buf = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, buf);
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW);
    const loc = g.getAttribLocation(p, 'a'); g.enableVertexAttribArray(loc); g.vertexAttribPointer(loc, 2, g.FLOAT, false, 0, 0);
    for (const n of ['uH', 'uD', 'uN', 'uRes', 'uSc', 'uSeam', 'uAmp', 'uTurb', 'uFire', 'uEnergy', 'uFull', 'uPh', 'uSurge', 'uO']) U[n] = g.getUniformLocation(p, n);
    tex = [0, 1, 2].map(i => {
      const t = g.createTexture(); g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, t);
      const rep = i === 2 ? g.REPEAT : g.CLAMP_TO_EDGE;
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, rep); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, rep);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
      return t;
    });
    const rnd = W.rng(W.S.seed + 3), noise = new Uint8Array(256 * 256 * 4);
    for (let i = 0; i < noise.length; i++) noise[i] = rnd() * 256;
    g.activeTexture(g.TEXTURE2); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 256, 256, 0, g.RGBA, g.UNSIGNED_BYTE, noise);
    g.uniform1i(U.uH, 0); g.uniform1i(U.uD, 1); g.uniform1i(U.uN, 2);
    g.viewport(0, 0, glc.width, glc.height);
    gl = g; prog = p;
  }

  function makeFeather(burn) {
    const w = Math.ceil(46 * sc), h = Math.ceil(16 * sc), c = W.makeCanvas(w, h), m = c.getContext('2d');
    m.translate(w * 0.06, h / 2);
    const L2 = w * 0.88;
    m.beginPath(); m.moveTo(L2 * 0.12, 0);
    m.bezierCurveTo(L2 * 0.35, -h * 0.55, L2 * 0.8, -h * 0.42, L2, -h * 0.04);
    m.bezierCurveTo(L2 * 0.8, h * 0.3, L2 * 0.35, h * 0.42, L2 * 0.12, 0);
    if (burn) {
      const g = m.createLinearGradient(0, 0, L2, 0);
      g.addColorStop(0, '#2a1410'); g.addColorStop(0.5, '#5a2410'); g.addColorStop(1, '#ffb050');
      m.fillStyle = g; m.fill(); m.strokeStyle = '#ff7a20'; m.lineWidth = 1.2 * sc; m.stroke();
    } else {
      const g = m.createLinearGradient(0, -h / 2, 0, h / 2);
      g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#e6e0e8');
      m.fillStyle = g; m.fill();
      m.strokeStyle = 'rgba(190,180,195,0.6)'; m.lineWidth = 0.6 * sc;
      for (let i = 0; i < 9; i++) { const x = L2 * (0.25 + i * 0.08); m.beginPath(); m.moveTo(x, 0); m.lineTo(x + L2 * 0.06, -h * 0.3); m.moveTo(x, 0); m.lineTo(x + L2 * 0.05, h * 0.24); m.stroke(); }
    }
    m.strokeStyle = burn ? '#1a0a08' : '#d8d0d4'; m.lineWidth = 1 * sc;
    m.beginPath(); m.moveTo(0, h * 0.04); m.quadraticCurveTo(L2 * 0.5, -h * 0.04, L2, -h * 0.04); m.stroke();
    return c;
  }

  function init() {
    L = W.L; sc = L.sc;
    stripH = W.makeCanvas(2 * L.R, L.h); stripD = W.makeCanvas(2 * L.R, L.h);
    sctxH = stripH.getContext('2d'); sctxD = stripD.getContext('2d');
    setupGL();
    spr = {
      ember: W.glowSprite(7 * sc, [[0, 'rgba(255,240,190,1)'], [0.25, 'rgba(255,150,50,0.9)'], [0.6, 'rgba(220,60,10,0.3)'], [1, 'rgba(200,40,0,0)']]),
      mote: W.glowSprite(8 * sc, [[0, 'rgba(255,255,248,1)'], [0.3, 'rgba(255,242,200,0.7)'], [1, 'rgba(255,225,150,0)']]),
      flash: W.glowSprite(26 * sc, [[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,240,200,0.45)'], [1, 'rgba(255,230,180,0)']]),
      steamH: W.glowSprite(64, [[0, 'rgba(255,250,240,0.9)'], [0.5, 'rgba(255,242,228,0.45)'], [1, 'rgba(255,236,220,0)']]),
      steamD: W.glowSprite(64, [[0, 'rgba(190,110,85,0.9)'], [0.5, 'rgba(140,64,48,0.45)'], [1, 'rgba(110,48,38,0)']]),
      smoke: W.glowSprite(64, [[0, 'rgba(26,14,12,0.85)'], [0.5, 'rgba(22,12,10,0.4)'], [1, 'rgba(20,10,10,0)']]),
      ash: W.glowSprite(3 * sc, [[0, 'rgba(150,140,140,0.9)'], [1, 'rgba(120,110,110,0)']]),
      feather: makeFeather(false), burning: makeFeather(true)
    };
    embers = []; feathers = []; steam = []; smoke = []; sparks = []; arcs = [];
    surge.amp = 0; surge.start = -1; surge.next = 15 + Math.random() * 20;
  }

  // Seam motion, surges and energy for this frame. Called before either realm draws.
  function update(env, t, dt) {
    const S = W.S, TAU = Math.PI * 2;
    ph[0] = (t * 0.13) % TAU; ph[1] = (1.7 - t * 0.21) % TAU; ph[2] = (t * 0.37 + 0.4) % TAU;
    O[0] = (t * 0.05) % 256; O[1] = (t * 0.04) % 256; O[2] = (t * 0.22) % 256; O[3] = (t * 0.07) % 256;
    // By day heaven holds more ground, by night hell does.
    seamBase = L.bx + (S.clockdrift ? -Math.cos(env.h / 24 * TAU) * L.drift : 0);
    let k = 0;
    if (surge.start >= 0) {
      const u = (t - surge.start) / surge.dur;
      if (u >= 1) { surge.start = -1; surge.amp = 0; surge.next = t + 25 + Math.random() * 40; }
      else { k = Math.pow(Math.sin(Math.PI * u), 2); surge.amp = surge.dir * surge.peak * k; }
    } else if (S.surges && t > surge.next) {
      surge.start = t; surge.dir = Math.random() < 0.5 ? 1 : -1; surge.dur = 7 + Math.random() * 3;
      surge.y0 = L.h * (0.25 + Math.random() * 0.5); surge.sig = (180 + Math.random() * 80) * sc; surge.peak = L.surgeMax * (0.7 + Math.random() * 0.3);
    }
    if (!S.surges && surge.start < 0) surge.next = t + 10;
    W.surge.k = k; W.surge.dir = surge.dir;
    const au = S.audioreact ? W.audio.bass : 0;
    energy = k * 0.9 + au * 1.2;
  }

  function capture(cv, hell) {
    const c = hell ? sctxD : sctxH;
    c.globalCompositeOperation = 'copy';
    c.drawImage(cv, L.x0, 0, 2 * L.R, L.h, 0, 0, 2 * L.R, L.h);
    c.globalCompositeOperation = 'source-over';
  }

  function composite(ctx, env, t) {
    if (gl && !lost && !gl.isContextLost()) {
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[0]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, stripH);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex[1]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, stripD);
      gl.uniform2f(U.uRes, glc.width, glc.height);
      gl.uniform1f(U.uSc, sc); gl.uniform1f(U.uSeam, seamBase - L.x0); gl.uniform1f(U.uAmp, L.amp);
      gl.uniform1f(U.uTurb, L.turb); gl.uniform1f(U.uFire, L.fire * (1 + 0.5 * (surge.dir > 0 ? W.surge.k : 0)));
      gl.uniform1f(U.uEnergy, energy); gl.uniform1f(U.uFull, L.h);
      gl.uniform3f(U.uPh, ph[0], ph[1], ph[2]); gl.uniform3f(U.uSurge, surge.y0, surge.sig, surge.amp);
      gl.uniform4f(U.uO, O[0], O[1], O[2], O[3]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      ctx.drawImage(glc, L.x0, 0);
      return;
    }
    // Fallback without WebGL: heaven's strip back over hell up to the seam, and a glowing line along it.
    ctx.save(); ctx.beginPath(); ctx.moveTo(L.x0, 0);
    for (let y = 0; y <= L.h; y += 8 * sc) ctx.lineTo(W.seamX(y), y);
    ctx.lineTo(W.seamX(L.h), L.h); ctx.lineTo(L.x0, L.h); ctx.closePath(); ctx.clip();
    ctx.drawImage(stripH, L.x0, 0); ctx.restore();
    ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'round';
    ctx.beginPath(); for (let y = 0; y <= L.h; y += 8 * sc) ctx.lineTo(W.seamX(y), y);
    for (const [wd, col] of [[40, 'rgba(255,90,20,0.25)'], [12, 'rgba(255,170,60,0.6)'], [3, 'rgba(255,250,230,1)']]) { ctx.strokeStyle = col; ctx.lineWidth = wd * sc; ctx.stroke(); }
    ctx.globalCompositeOperation = 'source-over';
  }

  function makeArc(y0) {
    const len = (150 + Math.random() * 320) * sc, pts = [], branches = [];
    for (let y = y0 - len / 2; y < y0 + len / 2; y += (10 + Math.random() * 10) * sc) pts.push([W.seamX(y) + (Math.random() - 0.5) * 40 * sc, y]);
    for (let i = 0; i < 3; i++) {
      const s = pts[Math.floor(Math.random() * pts.length)], dir = Math.random() < 0.5 ? -1 : 1, br = [[s[0], s[1]]];
      let x = s[0], y = s[1];
      for (let j = 0; j < 5; j++) { x += dir * (10 + Math.random() * 22) * sc; y += (Math.random() - 0.5) * 30 * sc; br.push([x, y]); }
      branches.push(br);
    }
    return { paths: [pts, ...branches], age: 0, life: 0.18 + Math.random() * 0.2, x: W.seamX(y0), y: y0 };
  }

  function strokePaths(ctx, paths, jit) {
    ctx.beginPath();
    for (const p of paths) {
      ctx.moveTo(p[0][0], p[0][1]);
      for (let i = 1; i < p.length; i++) ctx.lineTo(p[i][0] + (Math.random() - 0.5) * jit, p[i][1]);
    }
    ctx.stroke();
  }

  // Particles, steam, sparks and lightning drawn over the composited frame.
  function overlay(ctx, env, t, dt) {
    const S = W.S, h = L.h, pk = W.clamp(S.particles, 0, 300) / 100, cross = S.crossing;
    const au = S.audioreact ? W.audio.level : 0, k = W.surge.k;

    // Spawning.
    emberAcc += dt * (26 + au * 40) * pk;
    while (emberAcc >= 1) {
      emberAcc--;
      const fromSeam = Math.random() < 0.45, y = fromSeam ? h * (0.15 + Math.random() * 0.85) : W.Hell.lavaTop() + Math.random() * (h - W.Hell.lavaTop());
      const x = fromSeam ? W.seamX(y) + Math.random() * 70 * sc : L.bx + Math.random() * (L.w - L.bx);
      embers.push({ x, y, vx: -(8 + Math.random() * 34) * sc, vy: -(25 + Math.random() * 60) * sc, wa: (8 + Math.random() * 24) * sc, wf: 1 + Math.random() * 3, ph: Math.random() * 6.3, age: 0, life: 4 + Math.random() * 7, kind: 0, flash: 0, s: 0.5 + Math.random() * 0.9 });
    }
    featherAcc += dt * 0.5 * pk * W.clamp(S.life, 0, 200) / 100;
    while (featherAcc >= 1) {
      featherAcc--;
      feathers.push({ x: L.bx - Math.pow(Math.random(), 1.4) * L.bx * 0.85, y: -20 * sc, vx: (12 + Math.random() * 30) * sc, vy: (16 + Math.random() * 18) * sc, sw: (20 + Math.random() * 30) * sc, sf: 0.5 + Math.random() * 0.6, ph: Math.random() * 6.3, rot: Math.random() * 6.3, kind: 0, burn: 0, age: 0, s: 0.7 + Math.random() * 0.6 });
    }
    steamAcc += dt * 5 * Math.min(1.5, pk);
    while (steamAcc >= 1) {
      steamAcc--;
      const y = h * (0.92 + Math.random() * 0.1);
      steam.push({ x: W.seamX(y) + (Math.random() - 0.5) * 120 * sc, y, vx: (Math.random() - 0.5) * 16 * sc, vy: -(24 + Math.random() * 36) * sc, age: 0, life: 6 + Math.random() * 4, r0: (30 + Math.random() * 30) * sc });
    }
    sparkAcc += dt * (8 + k * 90 + au * 60) * Math.min(2, pk);
    while (sparkAcc >= 1) {
      sparkAcc--;
      const y = k > 0.2 && Math.random() < 0.8 ? surge.y0 + (Math.random() - 0.5) * surge.sig * 2 : h * Math.random();
      const dir = Math.random() < 0.5 ? -1 : 1;
      sparks.push({ x: W.seamX(y), y, vx: dir * (120 + Math.random() * 320) * sc, vy: -(40 + Math.random() * 240) * sc, age: 0, life: 0.5 + Math.random() * 0.7 });
    }
    if (S.arcs && (nextArc -= dt) <= 0) {
      arcs.push(makeArc(k > 0.3 ? surge.y0 + (Math.random() - 0.5) * surge.sig : h * (0.1 + Math.random() * 0.8)));
      nextArc = k > 0.3 ? 0.3 + Math.random() * 0.6 : 3 + Math.random() * 7;
    }

    // Smoke from everything burning along the seam, rolling up and away into hell.
    smokeAcc += dt * 3.5 * Math.min(1.5, pk) * (1 + k);
    while (smokeAcc >= 1) {
      smokeAcc--;
      const y = h * (0.2 + Math.random() * 0.8);
      smoke.push({ x: W.seamX(y) + (20 + Math.random() * 60) * sc, y, vx: (10 + Math.random() * 25) * sc, vy: -(25 + Math.random() * 30) * sc, age: 0, life: 9 + Math.random() * 5, r0: (25 + Math.random() * 25) * sc });
    }
    for (let i = smoke.length - 1; i >= 0; i--) {
      const p = smoke[i]; p.age += dt; if (p.age > p.life) { smoke.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      const u = p.age / p.life, r = p.r0 + u * 200 * sc;
      ctx.globalAlpha = Math.sin(Math.PI * Math.min(1, u * 1.3)) * 0.4 * W.smooth(-40 * sc, 40 * sc, p.x - W.seamX(p.y));
      ctx.drawImage(spr.smoke, p.x - r, p.y - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;

    // Steam where the cloud sea meets the lava, lit gold on one side and orange on the other.
    for (let i = steam.length - 1; i >= 0; i--) {
      const p = steam[i]; p.age += dt; if (p.age > p.life) { steam.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      const u = p.age / p.life, r = p.r0 + u * 150 * sc, a = Math.sin(Math.PI * u) * 0.3;
      const side = W.smooth(-60 * sc, 60 * sc, p.x - W.seamX(p.y));
      if (side < 0.99) { ctx.globalAlpha = a * (1 - side); ctx.drawImage(spr.steamH, p.x - r, p.y - r, r * 2, r * 2); }
      if (side > 0.01) { ctx.globalAlpha = a * side; ctx.drawImage(spr.steamD, p.x - r, p.y - r, r * 2, r * 2); }
    }
    ctx.globalAlpha = 1;

    ctx.globalCompositeOperation = 'lighter';
    // Sparks thrown off the seam, gold into heaven and red into hell.
    ctx.lineWidth = 1.6 * sc; ctx.lineCap = 'round';
    for (const [dir, col] of [[-1, '#ffe9a8'], [1, '#ff7a30']]) {
      ctx.strokeStyle = col; ctx.beginPath();
      for (const s of sparks) {
        if ((s.vx < 0 ? -1 : 1) !== dir) continue;
        ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.vx * 0.025, s.y - s.vy * 0.025);
      }
      ctx.stroke();
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i]; s.age += dt; if (s.age > s.life) { sparks.splice(i, 1); continue; }
      s.vy += 420 * sc * dt; s.vx *= Math.exp(-dt * 1.5); s.x += s.vx * dt; s.y += s.vy * dt;
    }

    // Embers rise toward heaven; across the seam they turn into motes of light.
    for (let i = embers.length - 1; i >= 0; i--) {
      const e = embers[i]; e.age += dt;
      if (e.age > e.life || e.y < -20) { embers.splice(i, 1); continue; }
      e.x += (e.vx + Math.sin(t * e.wf + e.ph) * e.wa) * dt; e.y += e.vy * dt;
      if (e.kind === 0 && e.x < W.seamX(e.y) - 22 * sc) {
        if (!cross) { e.life = Math.min(e.life, e.age + 0.3); }
        else { e.kind = 1; e.flash = 0.4; e.vy *= 0.4; e.vx *= 0.5; e.life = e.age + 3 + Math.random() * 4; e.born = e.age; }
      }
      const fade = Math.min(1, (e.life - e.age) / 1.2, e.age / 0.3);
      if (e.kind === 0) {
        const s = spr.ember.width * e.s * (1 - 0.4 * e.age / e.life);
        ctx.globalAlpha = fade * (0.55 + 0.45 * Math.sin(t * 9 * e.wf + e.ph));
        ctx.drawImage(spr.ember, e.x - s / 2, e.y - s / 2, s, s);
      } else {
        const s = spr.mote.width * e.s * (1 + 0.3 * Math.min(1, (e.age - e.born) / 1.5));
        ctx.globalAlpha = fade * (0.6 + 0.4 * Math.sin(t * 2 + e.ph));
        ctx.drawImage(spr.mote, e.x - s / 2, e.y - s / 2, s, s);
        if (e.flash > 0) {
          const fs = spr.flash.width * (1.4 - e.flash);
          ctx.globalAlpha = e.flash * 2; ctx.drawImage(spr.flash, e.x - fs / 2, e.y - fs / 2, fs, fs);
          e.flash -= dt;
        }
      }
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';

    // Feathers drift down toward the border; across it they catch fire, burn away, and fall as ash.
    for (let i = feathers.length - 1; i >= 0; i--) {
      const f = feathers[i]; f.age += dt;
      const x = f.x + Math.sin(t * f.sf + f.ph) * f.sw;
      f.x += f.vx * dt * (f.kind === 2 ? 0.3 : 1); f.y += f.vy * dt * (f.kind === 2 ? 1.8 : 1);
      if (f.y > h + 30 * sc || f.x > L.w) { feathers.splice(i, 1); continue; }
      if (f.kind === 0 && x > W.seamX(f.y) + 14 * sc) {
        if (cross) f.kind = 1; else { feathers.splice(i, 1); continue; }
      }
      if (f.kind === 1) {
        f.burn += dt / 1.6;
        if (Math.random() < dt * 14) embers.push({ x, y: f.y, vx: (Math.random() - 0.5) * 30 * sc, vy: -(30 + Math.random() * 40) * sc, wa: 10 * sc, wf: 2, ph: Math.random() * 6.3, age: 0, life: 1.5 + Math.random() * 2, kind: 0, flash: 0, s: 0.6 });
        if (f.burn >= 1) { f.kind = 2; f.age = 0; }
      }
      if (f.kind === 2) {
        if (f.age > 3) { feathers.splice(i, 1); continue; }
        const s = spr.ash.width * 1.6;
        ctx.globalAlpha = 1 - f.age / 3; ctx.drawImage(spr.ash, x - s / 2, f.y - s / 2, s, s);
        continue;
      }
      ctx.save(); ctx.translate(x, f.y); ctx.rotate(f.rot + Math.sin(t * f.sf * 1.3 + f.ph) * 0.7);
      const sk = f.s * (1 - 0.75 * f.burn), w = spr.feather.width * sk, hh = spr.feather.height * sk;
      ctx.globalAlpha = 1 - f.burn;
      ctx.drawImage(spr.feather, -w / 2, -hh / 2, w, hh);
      if (f.kind === 1) {
        ctx.globalAlpha = Math.min(1, f.burn * 3); ctx.drawImage(spr.burning, -w / 2, -hh / 2, w, hh);
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.8 * (1 - f.burn) + 0.2;
        const g = spr.ember.width * 2.2 * f.s; ctx.drawImage(spr.ember, w * 0.3 - g / 2, -g / 2, g, g);
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';

    // Lightning along the seam.
    if (arcs.length) {
      ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      for (let i = arcs.length - 1; i >= 0; i--) {
        const a = arcs[i]; a.age += dt; if (a.age > a.life) { arcs.splice(i, 1); continue; }
        const v = (1 - a.age / a.life) * (Math.random() < 0.3 ? 0.5 : 1);
        const g = ctx.createRadialGradient(a.x, a.y, 0, a.x, a.y, 320 * sc);
        g.addColorStop(0, `rgba(255,240,210,${0.28 * v})`); g.addColorStop(1, 'rgba(255,220,180,0)');
        ctx.fillStyle = g; ctx.fillRect(a.x - 320 * sc, a.y - 320 * sc, 640 * sc, 640 * sc);
        ctx.strokeStyle = `rgba(255,200,140,${0.22 * v})`; ctx.lineWidth = 10 * sc; strokePaths(ctx, a.paths, 3 * sc);
        ctx.strokeStyle = `rgba(255,236,200,${0.6 * v})`; ctx.lineWidth = 3.5 * sc; strokePaths(ctx, a.paths, 2 * sc);
        ctx.strokeStyle = `rgba(255,255,255,${v})`; ctx.lineWidth = 1.3 * sc; strokePaths(ctx, a.paths, 1 * sc);
      }
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  return { init, update, capture, composite, overlay, hasGL: () => !!gl && !lost };
})();
