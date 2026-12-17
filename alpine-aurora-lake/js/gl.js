// WebGL2 context management, shader compilation, FBO/MRT helpers, and procedural GPU noise + Milky Way textures.
W.GL = (() => {
  let gl = null, canvas = null, lost = false, initialized = false, dummyVAO = null;
  let noiseTex = null, waterTex = null, milkyTex = null, blackTex = null;
  let ctxId = 0, maxTexSize = 4096, halfFloat = false, srgbFBO = false, listenersBound = false;
  const progs = {};

  const VS_FULLSCREEN = `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

  function probeFBOFormat(internalFormat, format, type) {
    const tex = gl.createTexture();
    const fb = gl.createFramebuffer();
    if (!tex || !fb) {
      if (fb) gl.deleteFramebuffer(fb);
      if (tex) gl.deleteTexture(tex);
      return false;
    }
    let ok = false;
    try {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, 2, 2, 0, format, type, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    } catch {
      ok = false;
    } finally {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.deleteFramebuffer(fb);
      gl.deleteTexture(tex);
    }
    return ok;
  }

  function drainErrors() {
    while (gl && gl.getError() !== gl.NO_ERROR) {}
  }

  function init(cv) {
    canvas = cv;
    if (!listenersBound) {
      listenersBound = true;
      cv.addEventListener('webglcontextlost', e => {
        e.preventDefault();
        lost = true;
        initialized = false;
        W.buildGen++;
        gl = null;
        dummyVAO = null;
        noiseTex = null;
        waterTex = null;
        milkyTex = null;
        blackTex = null;
        halfFloat = false;
        srgbFBO = false;
        for (const k in progs) delete progs[k];
        cv.dispatchEvent(new Event('gllost'));
      });
      cv.addEventListener('webglcontextrestored', () => {
        gl = null;
        initialized = false;
        cv.dispatchEvent(new Event('glrestored'));
      });
    }

    if (gl && initialized && !lost && !gl.isContextLost() && dummyVAO && noiseTex && waterTex && blackTex && milkyTex) {
      return gl;
    }

    if (!gl || lost || gl.isContextLost()) {
      gl = cv.getContext('webgl2', {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        preserveDrawingBuffer: false, // every frame redraws the whole canvas; skips a second full-size buffer
        powerPreference: 'low-power'
      });
      if (!gl) throw new Error('WebGL2 unavailable');
      if (gl.isContextLost()) { lost = true; throw new Error('WebGL2 context is lost'); }
      ctxId++;
      lost = false;
      initialized = false;
      dummyVAO = null;
      noiseTex = null;
      waterTex = null;
      blackTex = null;
      milkyTex = null;
      for (const k in progs) delete progs[k];

      maxTexSize = Math.max(256, gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096);
      const extF = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
      halfFloat = !!extF && probeFBOFormat(gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT);
      srgbFBO = probeFBOFormat(gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE);
      drainErrors();
    }

    try {
      if (!dummyVAO) {
        dummyVAO = gl.createVertexArray();
        if (!dummyVAO) throw new Error('VAO allocation failed');
      }
      gl.bindVertexArray(dummyVAO);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);

      if (!noiseTex) buildNoiseTex();
      if (!waterTex) buildWaterTex();
      if (!blackTex) buildBlackTex();
      if (!milkyTex) buildMilkyTex();
      initialized = true;
      return gl;
    } catch (err) {
      initialized = false;
      if (gl && !lost && !gl.isContextLost()) {
        if (dummyVAO) gl.deleteVertexArray(dummyVAO);
        freeTex(noiseTex);
        freeTex(waterTex);
        freeTex(blackTex);
        freeTex(milkyTex);
      }
      dummyVAO = null;
      noiseTex = null;
      waterTex = null;
      blackTex = null;
      milkyTex = null;
      throw err;
    }
  }

  function compile(type, src, name) {
    const s = gl.createShader(type);
    if (!s) throw new Error(`Shader ${name} allocation failed`);
    try {
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(s);
        throw new Error(`Shader ${name} failed: ${log}`);
      }
      return s;
    } catch (err) {
      gl.deleteShader(s);
      throw err;
    }
  }

  function program(name, fragSrc, vertSrc = VS_FULLSCREEN) {
    if (progs[name]) return progs[name];
    const p = gl.createProgram();
    if (!p) throw new Error(`Program ${name} allocation failed`);
    let vs = null, fs = null;
    try {
      vs = compile(gl.VERTEX_SHADER, vertSrc, name + '.vert');
      fs = compile(gl.FRAGMENT_SHADER, fragSrc, name + '.frag');
      gl.attachShader(p, vs);
      gl.attachShader(p, fs);
      gl.linkProgram(p);
      gl.deleteShader(vs); vs = null;
      gl.deleteShader(fs); fs = null;
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        throw new Error(`Program ${name} link failed: ${gl.getProgramInfoLog(p)}`);
      }
      const u = {};
      const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) {
        const info = gl.getActiveUniform(p, i);
        const base = info.name.replace(/\[0\]$/, '');
        u[base] = { loc: gl.getUniformLocation(p, info.name), type: info.type, size: info.size, last: undefined };
      }
      return (progs[name] = { p, u });
    } catch (err) {
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      gl.deleteProgram(p);
      throw err;
    }
  }

  function clampDim(n) {
    return Math.min(maxTexSize, Math.max(1, n | 0));
  }

  function makeTex(w, h, data = null, filter = gl.LINEAR, wrapS = gl.CLAMP_TO_EDGE, wrapT = wrapS,
    internalFormat = gl.RGBA8, format = gl.RGBA, type = gl.UNSIGNED_BYTE) {
    w = clampDim(w);
    h = clampDim(h);
    const tex = gl.createTexture();
    if (!tex) throw new Error(`Texture allocation failed (${w}x${h}): null handle`);
    try {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapS);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrapT);
      drainErrors();
      gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, w, h, 0, format, type, data);
      const err = gl.getError();
      if (err !== gl.NO_ERROR) throw new Error(`Texture allocation failed (${w}x${h}): 0x${err.toString(16)}`);
      return { tex, w, h, ctxId };
    } catch (err) {
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.deleteTexture(tex);
      throw err;
    }
  }

  function uploadCanvas(cv, filter = gl.LINEAR, wrapS = gl.CLAMP_TO_EDGE, wrapT = wrapS) {
    if (!cv || cv.width <= 0 || cv.height <= 0 || cv.width > maxTexSize || cv.height > maxTexSize) {
      throw new Error(`Invalid canvas upload dimensions: ${cv ? `${cv.width}x${cv.height}` : 'null'}`);
    }
    const tex = gl.createTexture();
    if (!tex) throw new Error(`Canvas texture allocation failed (${cv.width}x${cv.height}): null handle`);
    try {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapS);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrapT);
      drainErrors();
      let err = gl.NO_ERROR;
      try {
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, cv);
        err = gl.getError();
      } finally {
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      }
      if (err !== gl.NO_ERROR) throw new Error(`Canvas upload failed (${cv.width}x${cv.height}): 0x${err.toString(16)}`);
      return { tex, w: cv.width, h: cv.height, ctxId };
    } catch (err) {
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.deleteTexture(tex);
      throw err;
    }
  }

  // Column occupancy and row range (texture rows, bottom-up) of texels with non-zero alpha. Read in strips.
  function alphaBounds(t) {
    const fb = gl.createFramebuffer();
    if (!fb) throw new Error('Framebuffer allocation failed (alphaBounds)');
    const cols = new Uint8Array(t.w);
    let lo = t.h, hi = -1;
    try {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
      const rows = 32, buf = new Uint8Array(t.w * rows * 4);
      drainErrors();
      for (let y0 = 0; y0 < t.h; y0 += rows) {
        const n = Math.min(rows, t.h - y0);
        gl.readPixels(0, y0, t.w, n, gl.RGBA, gl.UNSIGNED_BYTE, buf);
        for (let y = 0; y < n; y++) {
          let any = false;
          for (let x = 0, i = y * t.w * 4 + 3; x < t.w; x++, i += 4) if (buf[i]) { cols[x] = 1; any = true; }
          if (any) { if (y0 + y < lo) lo = y0 + y; hi = y0 + y; }
        }
      }
      const err = gl.getError();
      if (err !== gl.NO_ERROR) throw new Error(`alphaBounds readback failed: 0x${err.toString(16)}`);
    } finally {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(fb);
    }
    return { cols, lo, hi };
  }

  // New w x h texture made of exact texel copies of regions [sx, sy, rw, rh, dx, dy] of t (texel coords,
  // bottom-up). Texels no region covers stay transparent. Same format and sampling as uploadCanvas().
  function copyRegions(t, w, h, regions) {
    const out = makeTex(w, h, null, gl.LINEAR, gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer();
    try {
      if (!fb) throw new Error('Framebuffer allocation failed (copyRegions)');
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
      gl.bindTexture(gl.TEXTURE_2D, out.tex);
      drainErrors();
      for (const [sx, sy, rw, rh, dx, dy] of regions) gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, dx, dy, sx, sy, rw, rh);
      const err = gl.getError();
      if (err !== gl.NO_ERROR) throw new Error(`Texture region copy failed: 0x${err.toString(16)}`);
      return out;
    } catch (e) {
      gl.deleteTexture(out.tex);
      throw e;
    } finally {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (fb) gl.deleteFramebuffer(fb);
    }
  }

  function freeTex(t) {
    if (t && t.tex && gl && !lost && !gl.isContextLost() && (t.ctxId === undefined || t.ctxId === ctxId)) {
      gl.deleteTexture(t.tex);
    }
  }

  // Create an FBO with 1..4 MRT attachments, cleaning up partial allocations on failure.
  function createFBO(w, h, filter = gl.LINEAR, wrap = gl.CLAMP_TO_EDGE, count = 1,
    internalFormat = gl.RGBA8, format = gl.RGBA, type = gl.UNSIGNED_BYTE) {
    w = clampDim(w);
    h = clampDim(h);
    const fb = gl.createFramebuffer();
    if (!fb) throw new Error(`Framebuffer allocation failed (${w}x${h})`);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    const textures = [];
    const bufs = [];
    try {
      for (let i = 0; i < count; i++) {
        const t = makeTex(w, h, null, filter, wrap, wrap, internalFormat, format, type);
        textures.push(t);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t.tex, 0);
        bufs.push(gl.COLOR_ATTACHMENT0 + i);
      }
      if (count > 1) gl.drawBuffers(bufs);
      const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
      if (status !== gl.FRAMEBUFFER_COMPLETE) {
        throw new Error(`FBO incomplete (${count} attachments): 0x${status.toString(16)}`);
      }
    } catch (err) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      for (const t of textures) if (t && t.tex) gl.deleteTexture(t.tex);
      gl.deleteFramebuffer(fb);
      throw err;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { fb, w, h, tex: textures[0], textures, count, hdr: internalFormat === gl.RGBA16F, ctxId };
  }

  function makeFBO(w, h, filter = gl.LINEAR, wrap = gl.CLAMP_TO_EDGE, count = 1) {
    return createFBO(w, h, filter, wrap, count, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE);
  }

  function makeHDRFBO(w, h, filter = gl.LINEAR, wrap = gl.CLAMP_TO_EDGE, count = 1) {
    if (halfFloat) return createFBO(w, h, filter, wrap, count, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT);
    if (srgbFBO) return createFBO(w, h, filter, wrap, count, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE);
    return createFBO(w, h, filter, wrap, count, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE);
  }

  function freeFBO(fbo) {
    if (!fbo || !gl || lost || gl.isContextLost() || (fbo.ctxId !== undefined && fbo.ctxId !== ctxId)) return;
    if (fbo.textures) for (const t of fbo.textures) freeTex(t);
    if (fbo.fb) gl.deleteFramebuffer(fbo.fb);
  }

  function setUniforms(prog, vals) {
    const u = prog.u;
    let unit = 0;
    for (const k in vals) {
      const d = u[k];
      if (!d) continue;
      const v = vals[k];
      if (d.type === gl.SAMPLER_2D) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, v && v.tex ? v.tex : v);
        if (d.last !== unit) gl.uniform1i(d.loc, unit);
        d.last = unit++;
        continue;
      }
      if (typeof v === 'number') {
        if (d.last === v) continue;
        d.last = v;
        if (d.type === gl.INT || d.type === gl.BOOL) gl.uniform1i(d.loc, v | 0);
        else gl.uniform1f(d.loc, v);
      } else {
        // Uniforms persist on the linked program. Snapshot mutable vectors such as the surge.
        const last = d.last || (d.last = []);
        let i = 0;
        while (i < v.length && last[i] === v[i]) i++;
        if (i === v.length) continue;
        for (; i < v.length; i++) last[i] = v[i];
        switch (d.type) {
          case gl.FLOAT: gl.uniform1fv(d.loc, v); break;
          case gl.FLOAT_VEC2: gl.uniform2fv(d.loc, v); break;
          case gl.FLOAT_VEC3: gl.uniform3fv(d.loc, v); break;
          case gl.FLOAT_VEC4: gl.uniform4fv(d.loc, v); break;
          case gl.INT: gl.uniform1iv(d.loc, v); break;
        }
      }
    }
  }

  function drawQuad(prog, target, vals, scissor = null) {
    gl.bindVertexArray(dummyVAO);
    if (target) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.fb);
      gl.viewport(0, 0, target.w, target.h);
      if (target.count > 1) {
        const bufs = [];
        for (let i = 0; i < target.count; i++) bufs.push(gl.COLOR_ATTACHMENT0 + i);
        gl.drawBuffers(bufs);
      }
    } else {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    if (scissor) {
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(scissor[0], scissor[1], scissor[2], scissor[3]);
    }
    gl.useProgram(prog.p);
    setUniforms(prog, vals);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (scissor) gl.disable(gl.SCISSOR_TEST);
  }

  function makePeriodicGrid(rnd, px, py) {
    const g = new Float32Array(px * py);
    for (let i = 0; i < g.length; i++) g[i] = rnd();
    return g;
  }

  function samplePeriodic(g, px, py, u, v) {
    const x = u * px, y = v * py;
    const xi = ((Math.floor(x) % px) + px) % px;
    const yi = ((Math.floor(y) % py) + py) % py;
    const x1 = (xi + 1) % px, y1 = (yi + 1) % py;
    const fx = x - Math.floor(x), fy = y - Math.floor(y);
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = g[yi * px + xi], b = g[yi * px + x1];
    const c = g[y1 * px + xi], d = g[y1 * px + x1];
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  }

  function samplePeriodicGrad(g, px, py, u, v) {
    const x = u * px, y = v * py;
    const xi = ((Math.floor(x) % px) + px) % px;
    const yi = ((Math.floor(y) % py) + py) % py;
    const x1 = (xi + 1) % px, y1 = (yi + 1) % py;
    const fx = x - Math.floor(x), fy = y - Math.floor(y);
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const dsx = 6 * fx * (1 - fx), dsy = 6 * fy * (1 - fy);
    const a = g[yi * px + xi], b = g[yi * px + x1];
    const c = g[y1 * px + xi], d = g[y1 * px + x1];
    const k = a - b - c + d;
    return [((b - a) + k * sy) * dsx, ((c - a) + k * sx) * dsy];
  }

  // Tileable 256x256 procedural noise texture:
  // R: smooth periodic noise (period 16), G: offset smooth noise (period 16),
  // B: finer billow/ridged noise (period 32), A: white/dither hash.
  function buildNoiseTex() {
    const N = 256, data = new Uint8Array(N * N * 4);
    const rnd = W.rng(1337);
    const g1 = makePeriodicGrid(rnd, 16, 16);
    const g2 = makePeriodicGrid(rnd, 16, 16);
    const g3 = makePeriodicGrid(rnd, 32, 32);
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const u = x / N, v = y / N, idx = (y * N + x) * 4;
        data[idx] = Math.round(samplePeriodic(g1, 16, 16, u, v) * 255);
        data[idx + 1] = Math.round(samplePeriodic(g2, 16, 16, u, v) * 255);
        data[idx + 2] = Math.round(samplePeriodic(g3, 32, 32, u, v) * 255);
        data[idx + 3] = Math.round(rnd() * 255);
      }
    }
    noiseTex = makeTex(N, N, data, gl.LINEAR, gl.REPEAT, gl.REPEAT);
  }

  // Tileable 256x256 analytical multi-octave water slope map:
  // RG: coarse+mid gradient (periods 8 & 16), BA: mid+capillary gradient (periods 16 & 32). Neutral 128 = 0 slope.
  function buildWaterTex() {
    const N = 256, data = new Uint8Array(N * N * 4);
    const rnd = W.rng(2903);
    const gA1 = makePeriodicGrid(rnd, 8, 8);
    const gA2 = makePeriodicGrid(rnd, 16, 16);
    const gB1 = makePeriodicGrid(rnd, 16, 16);
    const gB2 = makePeriodicGrid(rnd, 32, 32);
    const enc = v => Math.max(0, Math.min(255, Math.round(128 + 127 * W.clamp(v, -1, 1))));
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const u = x / N, v = y / N, idx = (y * N + x) * 4;
        const a1 = samplePeriodicGrad(gA1, 8, 8, u, v);
        const a2 = samplePeriodicGrad(gA2, 16, 16, u, v);
        const b1 = samplePeriodicGrad(gB1, 16, 16, u, v);
        const b2 = samplePeriodicGrad(gB2, 32, 32, u, v);
        data[idx] = enc((a1[0] * 0.56 + a2[0] * 0.44) * 0.68);
        data[idx + 1] = enc((a1[1] * 0.56 + a2[1] * 0.44) * 0.68);
        data[idx + 2] = enc((b1[0] * 0.50 + b2[0] * 0.50) * 0.68);
        data[idx + 3] = enc((b1[1] * 0.50 + b2[1] * 0.50) * 0.68);
      }
    }
    waterTex = makeTex(N, N, data, gl.LINEAR, gl.REPEAT, gl.REPEAT);
  }

  function buildBlackTex() {
    blackTex = makeTex(1, 1, new Uint8Array([0, 0, 0, 0]), gl.NEAREST, gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE);
  }

  // Synthesize a silky FBM Milky Way nebula + Great Rift dust texture directly in memory (zero Canvas2D ordered dithering).
  function buildMilkyTex() {
    const bw = 512, bh = 128;
    const data = new Uint8Array(bw * bh * 4);
    const rnd = W.rng(409);
    const g1 = makePeriodicGrid(rnd, 16, 4);
    const g2 = makePeriodicGrid(rnd, 32, 8);
    const g3 = makePeriodicGrid(rnd, 64, 16);

    for (let y = 0; y < bh; y++) {
      const v = (y + 0.5) / bh;
      const lat = (v - 0.5) * 2.0;
      const band = Math.exp(-lat * lat * 5.2);
      const edgeFade = Math.min(1.0, Math.min(v, 1.0 - v) * 8.0);
      for (let x = 0; x < bw; x++) {
        const u = x / bw;
        let du = Math.abs(u - 0.38);
        if (du > 0.5) du = 1.0 - du;
        const core = Math.exp(-(du * du) / 0.045);

        const n1 = samplePeriodic(g1, 16, 4, u, v);
        const n2 = samplePeriodic(g2, 32, 8, u, v);
        const n3 = samplePeriodic(g3, 64, 16, u, v);
        const fb = n1 * 0.52 + n2 * 0.30 + n3 * 0.18;

        const riftShift = (n2 - 0.5) * 0.25;
        const rift = 1.0 - 0.62 * Math.exp(-Math.pow((lat + riftShift) / 0.22, 2)) * (0.4 + 0.6 * n1);
        const lum = Math.min(1.0, band * edgeFade * (0.42 + 0.58 * core) * (0.35 + 0.90 * fb) * rift * 1.15);

        const warmMix = core * (1.0 - 0.35 * Math.abs(lat)) * (0.55 + 0.45 * n1);
        const rCol = 145 + (245 - 145) * warmMix;
        const gCol = 175 + (210 - 175) * warmMix;
        const bCol = 235 + (175 - 235) * warmMix;

        const idx = (y * bw + x) * 4;
        data[idx] = Math.round(rCol * lum);
        data[idx + 1] = Math.round(gCol * lum);
        data[idx + 2] = Math.round(bCol * lum);
        data[idx + 3] = 255;
      }
    }
    milkyTex = makeTex(bw, bh, data, gl.LINEAR, gl.REPEAT, gl.CLAMP_TO_EDGE);
  }

  return {
    init,
    program,
    makeTex,
    uploadCanvas,
    freeTex,
    makeFBO,
    makeHDRFBO,
    freeFBO,
    drawQuad,
    drainErrors,
    alphaBounds,
    copyRegions,
    ctx: () => gl,
    ctxId: () => ctxId,
    maxTexSize: () => maxTexSize,
    hasHalfFloat: () => halfFloat,
    hasSRGBFBO: () => srgbFBO,
    hdrScale: () => (halfFloat ? 1.0 : 3.0),
    isLost: () => lost || !gl || !initialized || gl.isContextLost(),
    noiseTex: () => noiseTex,
    waterTex: () => waterTex,
    milkyTex: () => milkyTex,
    blackTex: () => blackTex
  };
})();
