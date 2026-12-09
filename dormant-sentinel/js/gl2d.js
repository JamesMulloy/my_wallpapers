// Small WebGL1 helper for painting 2D layers with fragment shaders. Each layer is rendered once (and again when
// the light changes) into an ordinary 2D canvas, so per-frame drawing stays plain canvas compositing.
// Shaders get the screen-space pixel of each fragment from screenPx() (top-left origin, screen pixels), so a layer
// can be rendered at reduced resolution or in horizontal strips without changing the shader.
W.GL = (() => {
  const VS = 'attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }';
  const HEADER = `#extension GL_OES_standard_derivatives : enable
precision highp float;
uniform vec2 uRes;      // size of the area being rendered, in output pixels
uniform vec4 uView;     // screen x, y of the output's top-left pixel; screen pixels per output pixel; strip y offset
uniform vec2 uScreen;   // full screen size in pixels
uniform float uSeed;
vec2 screenPx() { return uView.xy + vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y + uView.w) * uView.z; }
`;
  let gl = null, glc = null, lost = false;
  const progs = {};
  let compileMs = 0;

  function setup() {
    if (gl && !gl.isContextLost()) return true;
    glc = document.createElement('canvas');
    gl = glc.getContext('webgl', { preserveDrawingBuffer: true, premultipliedAlpha: true, alpha: true, antialias: false, depth: false });
    if (!gl) return false;
    glc.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; });
    glc.addEventListener('webglcontextrestored', () => { gl = null; for (const k in progs) delete progs[k]; document.getElementById('c').dispatchEvent(new Event('contextrestored')); });
    gl.getExtension('OES_standard_derivatives');
    const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    lost = false;
    return true;
  }

  function program(name, src) {
    if (progs[name]) return progs[name];
    const t0 = performance.now(), p = gl.createProgram();
    for (const [type, s0] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, HEADER + src]]) {
      const s = gl.createShader(type); gl.shaderSource(s, s0); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`${name}: ${gl.getShaderInfoLog(s)}`);
      gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`${name}: ${gl.getProgramInfoLog(p)}`);
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); u[info.name.replace(/\[0\]$/, '')] = { loc: gl.getUniformLocation(p, info.name), type: info.type, size: info.size }; }
    compileMs += performance.now() - t0;
    return (progs[name] = { p, u });
  }

  function setUniforms(u, vals) {
    let unit = 0;
    for (const k in vals) {
      const d = u[k]; if (!d) continue;
      const v = vals[k];
      if (d.type === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v.tex); gl.uniform1i(d.loc, unit++); continue; }
      const a = Array.isArray(v) || ArrayBuffer.isView(v) ? v : [v];
      switch (d.type) {
        case gl.FLOAT: gl.uniform1fv(d.loc, a); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(d.loc, a); break;
        case gl.FLOAT_VEC3: gl.uniform3fv(d.loc, a); break;
        case gl.FLOAT_VEC4: gl.uniform4fv(d.loc, a); break;
        case gl.INT: gl.uniform1iv(d.loc, a.map(x => x | 0)); break;
      }
    }
  }

  // A GPU-side render target (RGBA8, nearest sampling) for passes that feed other passes.
  function makeTarget(w, h) {
    if (!setup()) return null;
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { gpu: true, tex, fb, width: w, height: h };
  }
  function freeTarget(t) { if (t && gl) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); } }

  // Render `name` for the screen rectangle (sx, sy, sw, sh) into `target`: a 2D canvas (all of it, or rows y0..y1
  // of it) or a GPU target from makeTarget.
  function render(name, src, target, rect, vals, y0 = 0, y1 = target.height) {
    if (!setup()) return false;
    const { p, u } = program(name, src), tw = target.width, rows = y1 - y0;
    if (rows <= 0) return true;
    if (!target.gpu && (glc.width < tw || glc.height < rows)) { glc.width = Math.max(glc.width, tw); glc.height = Math.max(glc.height, rows); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.gpu ? target.fb : null);
    gl.viewport(0, 0, tw, rows);
    gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(p);
    const scale = rect.w / tw;
    setUniforms(u, Object.assign({ uRes: [tw, rows], uView: [rect.x, rect.y, scale, y0], uScreen: [W.L.bw, W.L.bh], uSeed: W.S.seed % 1000 * 0.137 }, vals));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (target.gpu) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); return true; }
    const c = target.getContext('2d');
    c.save(); c.globalCompositeOperation = 'copy'; c.beginPath(); c.rect(0, y0, tw, rows); c.clip();
    c.drawImage(glc, 0, glc.height - rows, tw, rows, 0, y0, tw, rows);
    c.restore();
    return true;
  }

  return { setup, render, program, makeTarget, freeTarget, isLost: () => lost || !gl || gl.isContextLost(), stats: () => ({ compileMs: Math.round(compileMs), programs: Object.keys(progs).length }) };
})();

// Shared GLSL: hashing, value noise, fBm, Voronoi and a lighting helper. Prepended to every layer shader.
W.GLSL_LIB = `
uniform vec3 uKey;       // key light color (linear), from high up behind on the right
uniform vec3 uAmb;       // sky light color (linear)
uniform vec3 uFog;       // fog / mist color (linear)
uniform vec3 uGlow;      // the bright gap in the canopy (linear)
uniform float uDay;      // 0 night .. 1 day
uniform float uMist;     // 0 clear .. 1 thick mist
uniform float uWet;      // 0 dry .. 1 raining
const vec3 LDIR = vec3(0.66, 0.6, 0.3);
float hash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33 + uSeed); return fract((p3.x + p3.y) * p3.z); }
vec2 hash2(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yzx + 33.33 + uSeed); return fract((p3.xx + p3.yz) * p3.zy); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
const mat2 ROT = mat2(0.8, 0.6, -0.6, 0.8);
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 6; i++) { s += a * noise(p); p = ROT * p * 2.03 + 17.1; a *= 0.5; } return s / 0.984; }
float fbm3(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 3; i++) { s += a * noise(p); p = ROT * p * 2.03 + 17.1; a *= 0.5; } return s / 0.875; }
float ridged(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { float n = 1.0 - abs(noise(p) * 2.0 - 1.0); s += a * n * n; p = ROT * p * 2.03 + 5.3; a *= 0.5; } return s / 0.97; }
// Voronoi: x = distance to the nearest point, y = distance to the nearest cell edge, z = cell id.
vec3 voronoi(vec2 x) {
  vec2 n = floor(x), f = fract(x), mg = vec2(0.0), mr = vec2(0.0);
  float md = 8.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(float(i), float(j)), r = g + hash2(n + g) - f; float d = dot(r, r);
    if (d < md) { md = d; mr = r; mg = g; }
  }
  float me = 8.0;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
    vec2 g = mg + vec2(float(i), float(j)), r = g + hash2(n + g) - f;
    if (dot(mr - r, mr - r) > 1e-5) me = min(me, dot(0.5 * (mr + r), normalize(r - mr)));
  }
  return vec3(sqrt(md), me, hash(n + mg));
}
vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
vec3 srgb(vec3 c) { c = c / (1.0 + c * 0.12); return pow(max(c, 0.0), vec3(1.0 / 2.2)); }
float sstep(float a, float b, float x) { return smoothstep(a, b, x); }
// Diffuse key light with shadowing, sky light by how much the surface faces up, a little green bounce from
// below, and a wrap term for soft materials like moss.
vec3 light(vec3 alb, vec3 n, float ao, float sh, float wrap) {
  vec3 L = normalize(LDIR);
  float d = max((dot(n, L) + wrap) / (1.0 + wrap), 0.0);
  vec3 c = alb * uKey * d * sh;
  c += alb * uAmb * ao * (0.38 + 0.42 * n.y);
  c += alb * uAmb * ao * 0.18 * max(-n.y, 0.0) * vec3(0.55, 0.75, 0.3);
  return c;
}
`;
