// The one model both screens share: a giant stone robot head half sunk into a jungle floor, wrapped in vines and
// roots. It is raymarched offline (bake.html) into the images in baked/; here those images are loaded and
// relit for the time of day with a tiny WebGL pass, so startup is just image decoding.
//
// The baked lighting terms (see js/bake.js): sun = albedo x sun light, sky = albedo x sky light, mask = coverage,
// fog, eye-glow light; line = water mask and the blueprint wireframe. relight() mixes sun/sky/fog with the
// current light colors. The near layer (head, rocks, stream) and far layer (pillars, trunks) are separate so
// mouse parallax can move them apart. The blueprint uses the wireframe from the same bake, so it lines up.
W.Head = (() => {
  const VS = 'attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }';
  // Screen pixel -> baked image uv inside the crop window (GL's y runs up, the images' rows run down).
  const UV = `
uniform vec2 uRes;
uniform vec4 uCrop;   // crop window in normalized image coordinates: x, y, w, h
vec2 uvAt() { vec2 f = gl_FragCoord.xy / uRes; return uCrop.xy + vec2(f.x, 1.0 - f.y) * uCrop.zw; }`;
  const LIGHT_FS = `precision highp float;
uniform sampler2D uSun, uSky, uMask;
uniform vec3 uSunC, uAmbC, uFogC;
${UV}
vec3 dec(vec3 e) { return pow(e, vec3(2.2)) * 1.5; }
void main() {
  vec2 uv = uvAt();
  vec4 m = texture2D(uMask, uv);
  float al = m.r;
  // The baked terms are premultiplied by coverage: light them, then unpremultiply before the tone curve.
  vec3 c = dec(texture2D(uSun, uv).rgb) * uSunC + dec(texture2D(uSky, uv).rgb) * uAmbC + m.g * uFogC;
  c /= max(al, 1e-3);
  c = c / (1.0 + c * 0.15);              // soft shoulder so bright fog doesn't clip
  c = pow(max(c, 0.0), vec3(1.0 / 2.2));
  gl_FragColor = vec4(min(c, vec3(1.0)) * al, al);
}`;
  // One-time exports to 2D canvases. Mode 0: eye-glow light, tinted. 1: water mask. 2: wireframe (white).
  const CHAN_FS = `precision highp float;
uniform sampler2D uT;
uniform int uMode;
uniform vec3 uTint;
${UV}
void main() {
  vec4 t = texture2D(uT, uvAt());
  if (uMode == 0) { float v = t.b * t.b; gl_FragColor = vec4(uTint * v, v); }
  else if (uMode == 1) gl_FragColor = vec4(t.r);
  else gl_FragColor = vec4(vec3(min(t.g, t.b)), t.b);
}`;

  let gl = null, glc = null, progs = {}, lost = false;
  const out = {};      // 2D canvases and screen positions handed to the scenes
  let world = null, pick = null, tex = {};

  function setupGL() {
    if (gl && !gl.isContextLost()) return true;
    glc = document.createElement('canvas');
    gl = glc.getContext('webgl', { preserveDrawingBuffer: true, premultipliedAlpha: true, alpha: true, antialias: false, depth: false });
    if (!gl) return false;
    glc.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; });
    // The textures are gone with the context: ask main.js for a full rebuild once it's back.
    glc.addEventListener('webglcontextrestored', () => { gl = null; tex = {}; document.getElementById('c').dispatchEvent(new Event('contextrestored')); });
    const mk = fs => {
      const p = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) {
        const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name); }
      return { p, u };
    };
    progs = { light: mk(LIGHT_FS), chan: mk(CHAN_FS) };
    const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    // The images hold data, not pictures: no color management, no premultiplication.
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    lost = false;
    return true;
  }

  // Load and decode (off the main thread) a baked image.
  const loadImage = name => new Promise((resolve, reject) => {
    const img = new Image();
    img.onerror = () => reject(new Error('missing baked/' + name));
    img.src = 'baked/' + name;
    img.decode().then(() => resolve(img), () => reject(new Error('cannot decode baked/' + name)));
  });
  function upload(img) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  function freeTex() { for (const k in tex) if (tex[k]) gl.deleteTexture(tex[k]); tex = {}; }

  // Run a full-screen pass at w x h into the GL canvas and copy it into a 2D canvas.
  function exportPass(target, w, h, setup) {
    if (glc.width < w || glc.height < h) { glc.width = Math.max(glc.width, w); glc.height = Math.max(glc.height, h); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    setup();
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const c = target.getContext('2d');
    c.globalCompositeOperation = 'copy';
    c.drawImage(glc, 0, glc.height - h, w, h, 0, 0, target.width, target.height);
    c.globalCompositeOperation = 'source-over';
  }
  const bindTex = (u, name, unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u[name], unit); };
  const cropU = (u, w, h, crop) => { gl.uniform2f(u.uRes, w, h); gl.uniform4f(u.uCrop, crop.x, crop.y, crop.w, crop.h); };
  function exportChan(t, mode, tint, target, crop) {
    const w = target.width, h = target.height;
    exportPass(target, w, h, () => {
      const { p, u } = progs.chan; gl.useProgram(p);
      bindTex(u, 'uT', 0, t); cropU(u, w, h, crop); gl.uniform1i(u.uMode, mode); gl.uniform3fv(u.uTint, tint);
    });
  }

  // World point -> pixel on a screen of the current size (through the baked camera and the crop).
  function project(p) {
    const { V, crop } = pick, { bw, bh } = W.L;
    const [ix, iy, z] = W.World3D.project(world.cams[pick.kind], p, V.w, V.h);
    return [(ix - crop.x) * bw / crop.w, (iy - crop.y) * bh / crop.h, z];
  }

  async function init(gen) {
    const { bw, bh } = W.L, t0 = performance.now();
    out.ok = false; out.error = '';
    world = W.World3D.build();
    pick = W.World3D.pick(bw / bh);
    const { kind, V, crop } = pick;
    try {
      if (!setupGL()) throw new Error('WebGL is not available');
      const names = ['near-sun.webp', 'near-sky.webp', 'near-mask.png', 'near-line.png', 'far-sun.webp', 'far-sky.webp', 'far-mask.png'];
      const views = W.World3D.VIEWS.map(v => `view-${v}.png`);
      const imgs = await Promise.all([...names.map(n => loadImage(`${kind}-${n}`)), ...views.map(loadImage)]);
      await W.step(gen);
      freeTex();
      names.forEach((n, i) => { tex[n] = upload(imgs[i]); });
      const viewTex = views.map((n, i) => upload(imgs[names.length + i]));
      await W.step(gen);
      // Normalized crop windows: the far images are half size but cover the same view.
      out.crop = { x: crop.x / V.w, y: crop.y / V.h, w: crop.w / V.w, h: crop.h / V.h };
      out.farLit = W.makeCanvas(bw * 0.5, bh * 0.5);
      out.nearLit = W.makeCanvas(bw, bh);
      out.eye = W.makeCanvas(bw, bh);
      out.water = W.makeCanvas(bw / 2, bh / 2);
      out.wire = W.makeCanvas(bw, bh);
      exportChan(tex['near-mask.png'], 0, [1, 0.55, 0.18], out.eye, out.crop);
      exportChan(tex['near-line.png'], 1, [1, 1, 1], out.water, out.crop);
      exportChan(tex['near-line.png'], 2, [1, 1, 1], out.wire, out.crop);
      [out.eye, out.water, out.wire].forEach(W.persist);
      const ps = Math.round(bh * 0.19), full = { x: 0, y: 0, w: 1, h: 1 };
      out.views = W.World3D.VIEWS.map((kind2, i) => {
        const c = W.makeCanvas(ps, ps); exportChan(viewTex[i], 2, [1, 1, 1], c, full); W.persist(c);
        return { kind: kind2, c };
      });
      // Only the lighting terms stay on the GPU; the line and view images were one-time exports.
      for (const t of viewTex) gl.deleteTexture(t);
      gl.deleteTexture(tex['near-line.png']); tex['near-line.png'] = null;
      out.key = '';
      out.eyePx = project(world.eyeW);
      out.eyeR = 0.085 * V.h / 2 / (out.eyePx[2] * world.cams[kind].tanY) * bh / crop.h;
      out.eye2Px = project(world.eyeW2);
      const tw = world.toWorld;
      out.anchors = {
        eye: out.eyePx,
        ear: project(tw([-0.22, 0.02, 1.0])),
        crown: project(tw([-0.3, 1.1, 0.2])),
        jaw: project(tw([0.95, -0.85, 0.3])),
        neck: project(tw([-0.6, -1.3, 0.6]))
      };
      out.ok = true;
      console.log(`Dormant Sentinel: loaded ${kind} bake for ${bw}x${bh} in ${Math.round(performance.now() - t0)} ms`);
    } catch (e) {
      if (e === W.CANCELLED) throw e;
      out.error = e && e.message || String(e);
      console.error('Dormant Sentinel:', out.error);
    }
  }

  // Relight both layers for the current light: two small full-screen passes plus two copies.
  function relight(sunC, ambC, fogC) {
    if (!out.ok || lost) return false;
    for (const [layer, target] of [['far', out.farLit], ['near', out.nearLit]]) {
      exportPass(target, target.width, target.height, () => {
        const { p, u } = progs.light; gl.useProgram(p);
        bindTex(u, 'uSun', 0, tex[`${layer}-sun.webp`]); bindTex(u, 'uSky', 1, tex[`${layer}-sky.webp`]); bindTex(u, 'uMask', 2, tex[`${layer}-mask.png`]);
        cropU(u, target.width, target.height, out.crop);
        gl.uniform3fv(u.uSunC, sunC); gl.uniform3fv(u.uAmbC, ambC); gl.uniform3fv(u.uFogC, fogC);
      });
      W.persist(target);
    }
    return true;
  }

  return { init, relight, out, project, isLost: () => lost || !gl || gl.isContextLost() };
})();
