'use strict';

// All moving geometry shares one buffer. Coordinates are in the painting's space,
// including the bridge, waterfalls and the light sources anchored to its windows.
function createRenderer(gl) {
  const program = gl.createProgram();
  function attach(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }

  attach(gl.VERTEX_SHADER, `#version 300 es
    layout(location=0) in vec4 topEdge;
    layout(location=1) in vec4 bottomEdge;
    layout(location=2) in vec4 tint;
    layout(location=3) in vec3 effect;
    uniform vec4 camera;
    out vec2 uv;
    out vec4 color;
    flat out int kind;
    void main() {
      bool right = (gl_VertexID & 1) != 0;
      vec4 edge = gl_VertexID < 2 ? topEdge : bottomEdge;
      vec2 p = ((right ? edge.zw : edge.xy) - camera.xy) / camera.zw;
      gl_Position = vec4(p * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
      uv = vec2(right ? 1. : -1., gl_VertexID < 2 ? effect.y : effect.z);
      color = tint;
      kind = int(effect.x);
    }
  `);
  attach(gl.FRAGMENT_SHADER, `#version 300 es
    precision highp float;
    in vec2 uv;
    in vec4 color;
    flat in int kind;
    uniform sampler2D field;
    uniform float time;
    out vec4 outColor;

    float noiseAt(vec2 p) { return texture(field, p / 128.).r; }

    void main() {
      vec3 rgb = color.rgb;
      float a = color.a;
      float coverage = 1.;
      float r2 = dot(uv, uv);
      if (kind == 1) {
        // Soft additive light with a warm core.
        a *= max(0., 1. - r2) * exp2(-5.5 * r2);
        coverage = .22;
      } else if (kind == 2) {
        // Low, wind-sheared banks of cloud, confined to the valleys.
        vec2 q = uv * vec2(5., 2.6) + rgb.rg;
        q.x += time * rgb.b;
        float n = noiseAt(q) * .54 + noiseAt(q * 2.31 - time * .085) * .30
                + noiseAt(q * 5.71 + time * .21) * .16;
        a *= smoothstep(.32, .79, n) * (1. - smoothstep(.18, 1., r2));
        rgb = vec3(.78, .96, 1.);
      } else if (kind == 3) {
        // Accelerating parallel filaments of falling water. UV follows the ledge.
        vec2 q = vec2(uv.x * rgb.r, sqrt(max(.0, uv.y + .025)) * 9. - time * rgb.g);
        float strand = noiseAt(q) * .65 + noiseAt(q * vec2(3.3, 1.82)) * .35;
        a *= (1. - smoothstep(.52, 1., abs(uv.x))) * smoothstep(.0,.1,uv.y)
             * (1. - smoothstep(.68, 1., uv.y)) * smoothstep(.38, .84, strand);
        rgb = vec3(.73, .97, 1.);
        coverage = .57;
      } else if (kind == 4) {
        // A faceted paper shell with bamboo ribs, a hot opening and a darker rim.
        float y = uv.y * .5 + .5;
        float side = abs(uv.x) / (1. - .24*y - .22*pow(1.-y, 8.));
        float edge = max(side, abs(uv.y) + .095*side*side);
        float aa = max(.007, fwidth(edge));
        a *= 1. - smoothstep(1. - aa, 1. + aa, edge);
        float heat = 1. - smoothstep(.02, 1.15, length(vec2(uv.x*.8, (y-.77)*1.38)));
        rgb = mix(vec3(.76,.09,.016), vec3(1.,.44,.045), heat);
        rgb = mix(rgb, vec3(1.,.94,.5), heat*heat*color.r);
        rgb *= 1. - .18*smoothstep(.56,.62,side) - .09*side;
        rgb *= .967 + .033*sin(uv.y*29.);
        rgb *= 1. - .45*smoothstep(.91,.96,edge);
        if (uv.y > .79 + .12*side*side) rgb = vec3(1.,.87,.38);
      }
      outColor = vec4(rgb * a, a * coverage);
    }
  `);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const camera = gl.getUniformLocation(program, 'camera');
  const time = gl.getUniformLocation(program, 'time');
  const floatsPerStrip = 15;
  let data = new Float32Array(floatsPerStrip * 1024);
  let cursor = 0;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  for (let i = 0; i < 4; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, i === 3 ? 3 : 4, gl.FLOAT, false, floatsPerStrip * 4, i * 16);
    gl.vertexAttribDivisor(i, 1);
  }

  const noise = new Uint8Array(128 * 128);
  let seed = 798;
  for (let i = 0; i < noise.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    noise[i] = seed >>> 24;
  }
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 128, 128, 0, gl.RED, gl.UNSIGNED_BYTE, noise);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  function tri(x, y, x1, y1, x2, y2, c, a = 1) {
    strip(x, y, x1, y1, x2, y2, x2, y2, c, a);
  }

  function strip(x1, y1, x2, y2, x3, y3, x4, y4, c, a, fx = 0, v0 = -1, v1 = 1) {
    if (cursor === data.length) {
      const more = new Float32Array(data.length * 2);
      more.set(data);
      data = more;
      gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    }
    data[cursor++] = x1; data[cursor++] = y1;
    data[cursor++] = x2; data[cursor++] = y2;
    data[cursor++] = x3; data[cursor++] = y3;
    data[cursor++] = x4; data[cursor++] = y4;
    data[cursor++] = c[0]; data[cursor++] = c[1]; data[cursor++] = c[2];
    data[cursor++] = a; data[cursor++] = fx;
    data[cursor++] = v0; data[cursor++] = v1;
  }

  let left, right, top, bottom;
  function begin(view) {
    left = view.x; right = left + view.width + view.gap;
    top = view.y; bottom = top + view.height;
  }

  function visible(x, y, rx, ry) {
    return x+rx >= left && x-rx <= right && y+ry >= top && y-ry <= bottom;
  }

  function sprite(x, y, rx, ry, c, a, fx = 1, angle = 0) {
    if (!visible(x, y, angle ? rx+ry : rx, angle ? rx+ry : ry)) return;
    const co = Math.cos(angle), si = Math.sin(angle);
    const dx = rx * co, dy = rx * si, sx = -ry * si, sy = ry * co;
    strip(x-dx-sx, y-dy-sy, x+dx-sx, y+dy-sy, x-dx+sx, y-dy+sy, x+dx+sx, y+dy+sy, c, a, fx);
  }

  function flush(t, view) {
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(time, t);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, cursor);
    const { x, y, width, height, gap } = view;
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    // Only split into two viewports if physical bezel compensation is enabled.
    const count = gap ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const start = Math.floor(i * w / count);
      const end = Math.floor((i + 1) * w / count);
      gl.viewport(start, 0, end - start, h);
      gl.uniform4f(camera, x + start/w * width + i*gap, y, width*(end-start)/w, height);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, cursor / floatsPerStrip);
    }
    cursor = 0;
  }
  return { begin, visible, tri, strip, sprite, flush };
}
