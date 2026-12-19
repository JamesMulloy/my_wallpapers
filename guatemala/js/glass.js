'use strict';

// The enamel, lead and noise fields stay fixed to the physical window. Only
// the light outside and the reflections on its inner face move over time.
function glassRenderer(gl) {
  const program = gl.createProgram();
  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  compile(gl.VERTEX_SHADER,`#version 300 es
    out vec2 screen;
    void main() {
      vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
      screen=vec2(p.x,1.-p.y);
      gl_Position=vec4(p*2.-1.,0.,1.);
    }`);
  compile(gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;
    in vec2 screen;
    out vec4 frag;
    uniform sampler2D enamel, metal, field;
    uniform float t, aspect, width, sun, brightness, twilight, detail;
    uniform vec3 pointer, impact;
    vec3 noise(vec2 p){ return textureLod(field,p/256.,0.).rgb; }
    float g(vec2 v){ return exp(-dot(v,v)); }
    vec2 grad(float v){ return vec2(dFdx(v),dFdy(v)); }
    void main() {
      vec2 uv=vec2(.5+(screen.x-.5)*aspect/width,screen.y);
      vec2 p=uv*vec2(width,1.)*1000.;
      vec2 center=(uv-vec2(sun,.318))*vec2(width,1.);
      vec2 mouse=(screen-pointer.xy)*vec2(aspect,1.);
      float dist=length((screen-impact.xy)*vec2(aspect,1.));
      float age=t-impact.z;
      float front=dist-age*.68;
      float wave=exp(-114.*front*front)*max(0.,1.-age*.24);
      float spot=pointer.z*g(mouse*3.4);
      // Small variations in the cut edge and the hammered relief.
      vec3 rough=noise(p*.244)-.5;
      vec3 fine=noise(p*.87)-.5;
      vec2 st=uv+(1.02*rough.xy+.22*fine.xy)*detail/vec2(1000.*width,1000.);
      vec3 info=texture(metal,st).rgb;
      float pane=smoothstep(.07,.94,info.r);
      float sampleID=info.g/max(.04,info.r);
      float kind=info.b/max(.04,info.r);
      float water=float(abs(kind-.502)<.059);
      float feather=float(abs(kind-.726)<.09);
      vec3 albedo=texture(enamel,st).rgb;

      vec2 q=p+sampleID*473.;
      q.y+=p.x*(sampleID-.5)*(.81-.8*water);
      vec3 striae=noise(q*.025)-.5;
      vec3 flow=noise(q*.058+striae.xy*.91)-.5;
      vec3 ripple=noise(q*vec2(.035,.152)+striae.xy*2.2+flow.yz*1.37)-.5;
      vec3 bubbles=noise(q*.37+flow.xy*1.7)-.5;
      float vein=abs(sin(5.*striae.r+4.*flow.b+1.1*ripple.g+q.y*.118));
      float cord=pow(1.-vein,2.);
      float glassHeight=.64*striae.g+.46*flow.x+.36*ripple.r+.20*rough.b+.116*bubbles.g+.119*cord;
      vec2 glassN=grad(glassHeight)*detail;
      float marble=striae.r+.82*flow.g+.64*ripple.b+.29*bubbles.b;
      float seam=textureLod(metal,st,1.75).r;
      float edge=textureLod(metal,st,3.25).r;
      vec2 bevel=grad(seam);
      vec2 stepUV=vec2(1.42)/vec2(textureSize(metal,0));
      vec2 dx=vec2(stepUV.x,0.),dy=vec2(0.,stepUV.y);
      vec2 leadN=vec2(textureLod(metal,st+dx,1.5).r-textureLod(metal,st-dx,1.5).r,
                      textureLod(metal,st+dy,1.5).r-textureLod(metal,st-dy,1.5).r);
      vec2 N=glassN+bevel*.46;
      float scatter=dot(N,vec2(.59,-.81));
      float sunlit=g(center*vec2(1.67,1.99));
      float drift=.5+.5*sin(.17*t);
      vec2 sky=p*vec2(.0022,.0046)+vec2(-.061*t,.017*t);
      float clouds=noise(sky).b*.67+noise(sky*2.35).r*.33;
      float beam=sin(p.x*.008+p.y*.005+t*.36+sampleID*.39);
      float flood=.82+.31*clouds+.10*beam+.13*sunlit+.49*spot+.64*wave;
      vec3 body=albedo*(.78+.33*sampleID+detail*(.44*marble+.57*scatter+.165*cord))*flood;
      body*=.26+.5*seam+.24*edge;
      body+=albedo*albedo*(.055+.19*sunlit)*vec3(1.,.83,.56);
      // A flowing reflection changes transmission from one sliver to the next.
      float shimmer=sin(t*1.59+sampleID*19.+.039*p.y+.009*p.x);
      float glint=pow(max(0.,shimmer),6.);
      body+=water*albedo*(.23*shimmer+.26*glint);
      body+=feather*vec3(.01,.105,.073)*smoothstep(.22,.99,beam)*(.32+albedo.g);
      vec3 dusk=mix(vec3(.36,.60,.91),vec3(.69,.80,1.),sunlit);
      body*=mix(vec3(1.),dusk,twilight*(1.-.36*feather));
      body+=twilight*sunlit*vec3(-.29,.064,.36)*albedo.r;
      body+=twilight*g(center*7.1)*albedo.r*vec3(.015,.18,.19);
      body+=wave*vec3(.25,.119,.051)*(.3+sampleID);
      // Pinpoints on the far shore turn gold, the sky reveals a few stars.
      if(kind>.31 && kind<.43) {
        float stars=1.-step(.352,kind);
        float reflection=step(.39,kind);
        float wink=.82+.18*sin(sampleID*38.+t*(1.1+.6*sampleID+reflection*1.7));
        float lit=smoothstep(.21,.87,twilight+sampleID*.14+spot*.38+wave*.5);
        vec3 lamp=mix(vec3(1.5,.92,.39),vec3(.85,.97,1.12),stars);
        body=mix(body*.64,lamp*wink,lit*(1.-reflection*.37));
      }
      // A travelling soft-box reflection and fine specular glints on high spots.
      float windowX=sin(t*.119)*width*.48;
      float sheen=g(vec2(((uv.x-.5)*width+uv.y*.42-.21-windowX)*3.35,uv.y-.45));
      float shine=(.39+.62*sheen+1.16*spot+1.43*wave);
      vec2 L=normalize(vec2(-.54+.47*drift,-1.)-mouse*pointer.z);
      float rim=max(0.,dot(bevel,L));
      vec3 normal=normalize(vec3(N*2.9,1.));
      float catchLight=pow(max(0.,dot(normal,normalize(vec3(L,1.33)))),29.);
      float flash=pow(max(0.,dot(normal,normalize(vec3(L,.88)))),99.);
      body+=vec3(.82,.93,1.)*shine*(.28*catchLight+.49*flash+.33*rim);
      float spec=clamp(dot(leadN+detail*rough.xy*.16,L),0.,1.);
      vec3 lead=vec3(.059,.053,.052)+vec3(.62,.51,.35)*(spec*(.73+shine)+.095*rough.x);
      lead+=vec3(.98,.84,.56)*shine*(max(0.,dot(bevel,L))*.53+smoothstep(.31,.54,spec)*.49);
      vec3 color=mix(lead,body,pane);
      color+=vec3(.94,.68,.26)*(.11+.075*drift)*g(center*5.8)*(1.-twilight);
      color*=1.-.28*smoothstep(.27,.73,length(screen-.5));
      frag=vec4(color*brightness,1.);
    }`);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const units=['enamel','metal','field'];
  const textures=units.map((name,i)=>{
    const tex=gl.createTexture();
    gl.activeTexture(gl.TEXTURE0+i);
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.uniform1i(gl.getUniformLocation(program,name),i);
    const wrap=i===2?gl.REPEAT:gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wrap);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wrap);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,i===2?gl.LINEAR:gl.LINEAR_MIPMAP_LINEAR);
    return tex;
  });
  let seed=17;
  const data=new Uint8Array(256*256*4);
  for (let i=0;i<data.length;i++) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    data[i]=seed>>>24;
  }
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
  const u={};
  for(const name of ['width','sun','aspect','t','pointer','impact','brightness','twilight','detail']) {
    u[name]=gl.getUniformLocation(program,name);
  }
  return {
    build(scene) {
      for (const [i,src] of [scene.color,scene.foil].entries()) {
        gl.activeTexture(gl.TEXTURE0+i);
        gl.bindTexture(gl.TEXTURE_2D,textures[i]);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);
        gl.generateMipmap(gl.TEXTURE_2D);
      }
      gl.uniform1f(u.sun,scene.sun);
      gl.uniform1f(u.width,scene.W/1000);
    },
    draw(time,pointer,impact,S,twilight) {
      gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
      gl.uniform1f(u.aspect,gl.drawingBufferWidth/gl.drawingBufferHeight);
      gl.uniform1f(u.t,time);
      gl.uniform1f(u.brightness,S.brightness/100);
      gl.uniform1f(u.detail,S.texture/100);
      gl.uniform1f(u.twilight,twilight);
      gl.uniform3fv(u.pointer,pointer);
      gl.uniform3fv(u.impact,impact);
      gl.drawArrays(gl.TRIANGLES,0,3);
    }
  };
}
