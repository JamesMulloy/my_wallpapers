// A swimmer rolling through the viewing axis can have nearly zero screen
// velocity. Keep its last bearing there, then bank into the new current.
function createBearings(count) {
  const angles = new Float32Array(count * 2);
  let ready = false;
  function update(previous, next) {
    for (let i=0, j=0; i<angles.length; i+=2, j+=4) {
      const dx = next[j] - previous[j], dy = next[j+1] - previous[j+1];
      const target = Math.atan2(dy, dx);
      let last = ready ? angles[i] + angles[i+1] : target;
      if (last > Math.PI) last -= 2*Math.PI;
      if (last < -Math.PI) last += 2*Math.PI;
      let turn = target - last;
      if (turn > Math.PI) turn -= 2*Math.PI;
      if (turn < -Math.PI) turn += 2*Math.PI;
      const distance2 = dx*dx + dy*dy;
      const grip = distance2 / (distance2 + 2e-8);
      angles[i] = last;
      angles[i+1] = Math.max(-.14, Math.min(.14, .48*turn)) * grip;
    }
    ready = true;
  }
  return {angles, update};
}

function createGlass(gl, count) {
  const wing = `#version 300 es
precision highp float;
layout(location=0) in vec4 past;
layout(location=1) in vec4 nextPos;
layout(location=2) in vec4 future;
layout(location=3) in vec2 bearing;
uniform float time, fraction, aspect, height, surges;
out vec2 uv;
flat out vec4 trait;
flat out vec4 lamp;
flat out vec3 pose;

vec4 random4(uint id) {
    uvec4 n = id * uvec4(1923749, 43901, 72979, 52183) + uvec4(53123, 78917, 71231, 43217);
    n = ((n >> 16u) ^ n)*0x45d9f3bu;
    n = ((n >> 16u) ^ n)*0x45d9f3bu;
    return vec4(n ^ (n >> 16u)) * (1./4294967296.);
}
vec2 project(vec3 p) {
    float wide = smoothstep(1.8,3.45,aspect);
    float zoom = 1./(1.-.38*p.z);
    float x = p.x*(.453+.525*wide) + (1.-wide)*(-.029+.135*p.z);
    float y = p.y*(.78+.18*wide) + (1.-wide)*(.077*p.x-.13*p.z);
    x *= 1. + (zoom-1.)*.26;
    y *= 1. + (zoom-1.)*.68;
    return vec2(x,y);
}
void main(){
    uint id = uint(gl_InstanceID);
    vec4 rnd = random4(id);
    // Quadratic spline. Both position and heading agree at each step boundary.
    vec4 a = mix(past,nextPos,fraction);
    vec4 b = mix(nextPos,future,fraction);
    vec4 p = .5*(mix(a,b,fraction) + nextPos);
    float pulse = p.w*surges;
    float near = smoothstep(-.31,.31,p.z);
    float wide = smoothstep(1.8,3.45,aspect);
    vec2 v = project(b.xyz) - project(a.xyz);
    float speed = length(v);
    float angle = bearing.x + bearing.y*fraction;
    vec2 dir = normalize(vec2(cos(angle)*mix(.58,1.,wide),sin(angle)));
    float phase = rnd.y*6.283 + time*(1.22+.98*rnd.z) + pulse;
    float roll = sin(phase*.6 + p.z*13. + rnd.x*3.);
    float size = (.0021 + .009*near*near + .005*rnd.x + .062*pow(rnd.x,19.)*near)*(.80+.2*wide);
    size *= (1.+.1*roll+.26*pulse);
    vec2 corner = vec2(gl_VertexID&1, gl_VertexID>>1);
    uv = mix(vec2(-.62,-.54),vec2(1.27,.54),corner);
    float fit = min(1.,aspect/(16./9.));
    float pixel = 1./(size*height*fit);
    vec2 pt = project(p.xyz) + mat2(dir,vec2(-dir.y,dir.x))*vec2(uv.x-.71,uv.y)*size;
    gl_Position = vec4(pt*vec2(2./aspect,-2.)*fit,0.,1.);
    float caustic = sin(p.x*7.+p.y*11.+time*.092+sin(7.*p.z+p.x*3.-time*.133)*1.7);
    float rim = pow(.5+.5*caustic,3.);
    float bank = abs(dot(dir,vec2(.68,-.733)));
    float hot = smoothstep(.75,1.,rnd.w) * (.32+.68*rim);
    float amber = smoothstep(.91,.99,rnd.z)*(.18+.82*rim);
    float sun = exp(-5.*pow(abs(p.x+1.+.24*sin(time*.037)),2.));
    amber += (1.-amber)*sun*smoothstep(.30,.98, .45*caustic+.67*near+.22*rnd.w);
    float intensity = (.125+.98*near*near)*(.25+.97*rnd.y+.97*rim+.23*bank);
    intensity *= .62 + .38*smoothstep(.00005,.00065,speed);
    intensity *= 1.-.47*wide*exp(-23.*p.x*p.x);
    vec3 tint = mix(vec3(.028,.105,.56),vec3(.045,.87,.77),clamp(.14+.79*near+.26*caustic,0.,1.));
    tint = mix(tint,vec3(.9,.98,1.),.33*rim+.24*hot);
    tint = mix(tint,vec3(2.4,.65,.078),amber);
    tint = mix(tint,vec3(.72,1.,.89),pulse*.6);
    lamp=vec4(tint,intensity*(.87+pulse*1.42));
    trait=vec4(rnd.xyz,clamp(amber+hot+pulse*.45,0.,1.));
    pose=vec3(roll,phase,pixel);
#ifdef GRAINS
    vec4 r = random4(id*4u+uint(gl_VertexID)+18469u);
    vec2 drift = vec2(cos(time*(.07+.075*r.y)+6.28*r.x), sin(phase*.11+6.28*r.z));
    float radius = .006+.077*r.w*r.w;
    pt = (project(p.xyz) + (r.xy-.5+drift*.5)*radius)*fit;
    lamp.a *= .064+.34*r.z*r.z;
    float scale = height/1080.;
    gl_PointSize = max(2.,(1.9+2.4*r.x)*scale);
    if(gl_VertexID==0){
        pt = (r.xy-.5)*vec2(aspect+.27,1.22) + drift*.038;
        gl_PointSize = max(2.,(2.1+6.*pow(r.w,13.))*scale);
        lamp = vec4(.23,.61,1.,(.001+.035*pow(r.z,6.))*(.57+.38*drift.y));
    }
    gl_Position=vec4(pt*vec2(2./aspect,-2.),0.,1.);
#endif
}`;
  const body = `#version 300 es
precision highp float;
in vec2 uv;
flat in vec4 trait;
flat in vec4 lamp;
flat in vec3 pose;
out vec4 frag;

float line(float offset, float width) {
    return exp2(-offset*offset/(width*width));
}
void main() {
    float x = uv.x;
    float roll = pose.x;
    float phase = pose.y;
    float aa = pose.z;
    float y = uv.y - sin(phase+4.2*x) * (1.-x)*(.057 + .042*roll);
    float t = clamp(x,0.,1.);
    float span = sqrt(max(0.,1.-t))*t;
    float detail = smoothstep(11.,33.,1./aa);
    float tilt = .24*span*roll;
    float side = y < tilt ? -1. : 1.;
    // The two pleated fans cup in opposite directions as the keel rolls.
    float flex = sin(phase+3.*t);
    float fin = .31 + .28*pow(.5+.5*sin(phase+trait.x*4.),2.) + .09*side;
    float wing = span * fin * (1.+.51*side*roll+.24*flex) + .003;
    float root = smoothstep(.02,.77,t);
    float cleft = wing*(1.-root)*.93*detail;
    float blade = max(abs(y-tilt) - wing,cleft-abs(y-tilt));
    float edge = length(vec2(min(0.,min(x,1.-x)),max(0.,blade)));
    float mask = 1.-smoothstep(0.,aa*1.3,edge);
    float ridge = line(blade,.006+.52*aa) * mask;
    float arc = line(abs(y-tilt) - wing*(.49+.38*(1.-root)), .006+.37*aa)*mask;

    float ribs = .5+.5*cos(78.*t - 3.*side + 27.*abs(y-tilt));
    float vein = line(y, .008+.5*aa);
    float pearl = length(vec2((x-.827)*.8,y-.58*tilt));
    float core = line(pearl,.029+.49*aa) + .29*line(pearl-.063,.006+.41*aa)*detail;
    float sail = mask * (.125 + .114*side*roll + .126*ribs*detail);
    float keel = vein*(.21+.79*t)*smoothstep(-.06,.26,x)*(1.-smoothstep(.78,.99,x));
    float wake = y+.071*sin(5.*x+phase)*(.93-x);
    float silk = (line(wake,.004+.37*aa)*.5 + line(y,.006+.44*aa)*.65)
               * (1.-smoothstep(.33,.69,x))*smoothstep(-.61,.15,x)*detail;
    float bead = line(length(vec2(x-.42,y)),.023+.29*aa)*detail;
    float thread = line(y-.043*sin(6.*x-phase)*(.8-x),.003+.35*aa);
    silk += .45*thread*smoothstep(-.39,.1,x)*(1.-smoothstep(.09,.55,x))*detail;
    float scatter = line(pearl,.19+.34*aa);
    vec3 edgeTint = mix(lamp.rgb, vec3(.94,1.,1.), .065);
    vec3 c = lamp.rgb * (sail + silk + scatter*.13 + .24*ridge)
           + edgeTint*(ridge*.58 + arc*.34*detail + keel*.64 + bead)
           + mix(edgeTint, vec3(1.6,.71,.19),trait.w)*core*3.74;
    frag = vec4(c*lamp.a,mask*.46);
}`;
  const screen = `#version 300 es
  void main() {
    vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
    gl_Position = vec4(corner * 4. - 1., 0., 1.);
  }`;
  const veil = `#version 300 es
precision highp float;
uniform highp sampler2D image;
uniform vec2 size;
uniform int maxLevel;
out vec4 result;

// Overlapping tent filters soften the boundaries of the light volumes.
vec3 spread(vec2 uv, int level) {
    level = min(level, maxLevel);
    vec2 texel = 1./vec2(textureSize(image,level));
    vec3 sum = vec3(0.);
    for(int y=-1;y<=1;++y)
    for(int x=-1;x<=1;++x) {
        float weight = float((2-abs(x))*(2-abs(y)));
        sum += textureLod(image,uv+vec2(x,y)*texel*1.29,float(level)).rgb*weight;
    }
    return sum/16.;
}
void main(){
    vec2 uv = gl_FragCoord.xy / size;
    vec3 halo = spread(uv,2)*.22 + spread(uv,4)*.21 + spread(uv,5)*.29 + spread(uv,6)*.41 + spread(uv,7)*.43;
    result=vec4(halo,1.);
}`;
  const depth = `#version 300 es
precision highp float;
uniform highp sampler2D image, haze;
uniform float light, time, aspect;
out vec4 outColor;
float hash(vec2 p){
    vec3 p3 = fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
    p3 += dot(p3,p3.yzx+19.19);
    return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
    vec2 i=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
               mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
void main(){
    vec2 uv = gl_FragCoord.xy / vec2(textureSize(image,0));
    vec2 p = (uv-.5)*vec2(aspect,1.);
    vec3 clear = textureLod(image,uv,0.).rgb;
    vec3 glow = texture(haze,uv).rgb;
    vec2 q = p * vec2(1.5,2.3) + vec2(time*.003,0.);
    q.y += .46*q.x + .73*noise(q*.9);
    float velvet = .44*noise(q*1.7)+.3*noise(q*3.71)+.16*noise(q*7.9)+.10*noise(q*20.);
    vec3 fog = mix(vec3(.001,.004,.014),vec3(.019,.056,.166),velvet*velvet);
    float depth = smoothstep(.21,.88,velvet);
    fog += vec3(.008,.03,.043)*exp(-1.1*dot(p,p))*velvet;
    float vignette = 1.-.41*dot(uv-.5,uv-.5);
    float shafts = noise(vec2(24.*p.x+5.*p.y+time*.018,p.y*1.2));
    vec3 hdr = clear*1.29 + glow*(.39+depth*.56+.135*shafts)*vec3(.50,.88,1.22);
    vec3 col = hdr / (.68+hdr);
    col = pow(col,vec3(.78,.70,.65));
    col = (col + (1.-col)*fog)*vignette;
    // Above nominal exposure, lift the midtones while protecting the pearls.
    col *= min(light,1.) + max(0.,light-1.)*(1.-col);
    outColor=vec4(col + (hash(gl_FragCoord.xy)-.5)*.008,1.);
}`;

  function program(vertex, fragment) {
    const result = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(result, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(result);
    if (!gl.getProgramParameter(result, gl.LINK_STATUS)) {
      throw new Error(gl.getAttachedShaders(result).map(s => gl.getShaderInfoLog(s)).join(' ') + gl.getProgramInfoLog(result));
    }
    const uniforms = {};
    for (let i = 0; i < gl.getProgramParameter(result, gl.ACTIVE_UNIFORMS); ++i) {
      const {name} = gl.getActiveUniform(result, i);
      uniforms[name] = gl.getUniformLocation(result, name);
    }
    return {use() { gl.useProgram(result); }, ...uniforms};
  }

  // Detached flecks at the edges, and faint suspended grains well behind the school.
  const grains = program(wing.replace('#version 300 es', '#version 300 es\n#define GRAINS'),
    `#version 300 es
    precision highp float;
    flat in vec4 lamp;
    out vec4 frag;
    void main() {
      vec2 st = gl_PointCoord-.5;
      float alpha = exp(-dot(st,st)*18.);
      frag = vec4(lamp.rgb*lamp.a*alpha,0.);
    }`);
  const school = program(wing, body), water = program(screen, depth), blur = program(screen, veil);
  const hdr = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
  const fbo = gl.createFramebuffer();
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const data = [0, 1, 2, 3].map(index => {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, (index===3 ? 8 : 16)*count, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(index);
    gl.vertexAttribPointer(index, index===3 ? 2 : 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(index, 1);
    return buffer;
  });
  gl.bindVertexArray(null);
  const mistBuffer = gl.createFramebuffer();
  let width, height, image, haze;
  let smallW, smallH, maxLevel;
  function resize() {
    width = gl.drawingBufferWidth;
    height = gl.drawingBufferHeight;
    gl.viewport(0, 0, width, height);
    if (image) gl.deleteTexture(image);
    if (haze) gl.deleteTexture(haze);
    smallW = Math.ceil(width/4);
    smallH = Math.ceil(height/4);
    gl.activeTexture(gl.TEXTURE1);
    haze = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, haze);
    gl.texStorage2D(gl.TEXTURE_2D, 1, hdr ? gl.RGBA16F : gl.RGBA8, smallW, smallH);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, mistBuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, haze, 0);
    gl.activeTexture(gl.TEXTURE0);
    image = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, image);
    // Keep enough texels on the shorter axis to resolve a patch of light.
    maxLevel = Math.max(0, Math.min(7, Math.floor(Math.log2(Math.min(width,height)/8))));
    gl.texStorage2D(gl.TEXTURE_2D, maxLevel+1, hdr ? gl.RGBA16F : gl.RGBA8, width, height);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, image, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Incomplete light buffer');
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  let uploaded = -1;
  function draw(before, after, fraction, time, settings, future, bearings, revision) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(vao);
    // The GPU interpolates at display rate. Only upload a new simulation step.
    if (uploaded !== revision) {
      const attributes = [before, after, future, bearings];
      for (let i=0; i<attributes.length; i++) {
        gl.bindBuffer(gl.ARRAY_BUFFER, data[i]);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, attributes[i]);
      }
      uploaded = revision;
    }
    for (const pass of [school, grains]) {
      pass.use();
      gl.uniform1f(pass.time, time);
      gl.uniform1f(pass.fraction, fraction);
      gl.uniform1f(pass.aspect, width/height);
      gl.uniform1f(pass.height, height);
      gl.uniform1f(pass.surges, Number(settings.surges));
      gl.drawArraysInstanced(pass === school ? gl.TRIANGLE_STRIP : gl.POINTS, 0, 4, count);
    }
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindFramebuffer(gl.FRAMEBUFFER, mistBuffer);
    gl.viewport(0, 0, smallW, smallH);
    blur.use();
    gl.uniform1i(blur.maxLevel, maxLevel);
    gl.uniform2f(blur.size, smallW, smallH);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    water.use();
    gl.uniform1i(water.haze, 1);
    gl.uniform1f(water.time, time);
    gl.uniform1f(water.aspect, width/height);
    gl.uniform1f(water.light, settings.light/100);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  return {draw, resize};
}
