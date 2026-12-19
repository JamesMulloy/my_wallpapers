'use strict';

function createRenderer(gl) {
  const canvas=gl.canvas;
  function build(src,vert){
   const p=gl.createProgram();
   function add(type,source){
    const s=gl.createShader(type);
    gl.shaderSource(s,'#version 300 es\nprecision highp float;\n'+source);
    gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(p,s);
   }
   add(gl.VERTEX_SHADER,vert||`void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}`);
   add(gl.FRAGMENT_SHADER,`
   uniform float t;
   uniform vec2 res;
   out vec4 color;
   float sq(float x){return x*x;}
   float G(float x){return exp2(-x*x);}
   float hash(vec2 p){
    vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
   }
   vec3 spectrum(float k){vec3 h=.5+.5*cos(6.283185*(k-vec3(.0,.3333,.6667)));return h*h;}
   mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
   `+src);
   gl.linkProgram(p);
   if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
   p.clock=gl.getUniformLocation(p,'t');
   p.size=gl.getUniformLocation(p,'res');
   return p;
  }
  function bind(p,t){
   gl.useProgram(p);
   gl.uniform1f(p.clock,t);
   gl.uniform2f(p.size,canvas.width,canvas.height);
  }
  // A pair of glass fans with cleaved tips. Coordinates are in screen heights.
  const background=build(`
  void main(){
   vec2 p=(gl_FragCoord.xy/res-.5)*vec2(3.55556,1.);
   vec3 c=vec3(.012,.016,.038);
   c+=vec3(.018,.104,.22)*G(length((p+vec2(.78,.14))*vec2(1.4,2.3)));
   c+=vec3(.16,.027,.092)*G(length((p-vec2(.75,.19))*vec2(1.34,2.1)));
   c+=.022*G(length(p)*1.8);
   color=vec4(c+(hash(gl_FragCoord.xy)-.5)*.006,1.);
  }`);
  const leaves=build(`
  in vec2 xy;
  flat in vec4 info;
  flat in vec4 shape;
  flat in vec4 lighting;
  vec3 studio(float k, float key, float phase){
   float l=abs(fract(.52*k+phase*.073)-.5);
   float b=abs(fract(.28*k+.3)-.5);
   vec3 hue=spectrum(key);
   vec3 echo=spectrum(key+.147);
   vec3 c=.018+1.21*hue*G((l-.23)*13.)+.52*echo*G(b*9.);
   c+=vec3(.74,.86,1.)*(.65*G(l*12.)+1.6*G(l*89.));
   c+=vec3(1.,.81,.75)*(.58*G((b-.14)*54.)+.2*G((b-.14)*8.));
   c+=.34*spectrum(key+.44-.61*l)*G((l-.41)*19.);
   return c;
  }
  void main(){
   float x=xy.x,y=xy.y,m=info.x,hand=info.y,seed=info.z;
   float lengthX=shape.x,width=shape.y,roll=shape.z;
   float u=x/lengthX;
   float radius=(.19+u*.81)*width;
   float v=y/max(.0001,radius);
   float a=info.w;
   float break1=lengthX-x+y*shape.w;
   float break2=lengthX*(.993+seed*.048)-x-.68*y;
   float across=min(break1,break2);
   float slit=x-lengthX*(.51+.56*seed)+(.25+seed*1.1)*y+abs(y)*.63+.036*abs(fract(y*12.+seed)-.5)+.007*abs(fract(y*56.)-.5);
   if(seed>.41)slit=1.;
   across=min(across,abs(slit)-.021);
   float edge=radius-abs(y);
   float d=min(min(edge,across),x);
   float aa=.76/res.y;
   if(d<-aa)discard;
   float time=t*.193;
   float mirror=lighting.x;
   float tilt=lighting.y;
   float phase=hand>0.?.455+.19*m:.67+.43*m;
   float key=phase+.041*sin(7.*u+3.*m)+.096*(seed-.5)+.03*mirror;
   float facet=v-.43+.32*u-.28*seed;
   float ridge=abs(facet)*radius;
   float k=1.57*u+.39*v+.072*v*v+lighting.z;
   k+=.16*step(0.,facet)-.33*step(slit,0.);
   vec3 base=studio(k,key,tilt);
   vec3 rear=studio(.63-.84*u+.48*v+.74*tilt-mirror,key-.09,hand);
   float shadow=.33+.62*smoothstep(-1.,.12,v);
   vec3 c=mix(base,rear,.22+.12*sin(a+u*5.))*shadow;
   c*=lighting.w;
   float fres=pow(abs(v),4.);
   c+=.16*spectrum(key+.08)*fres;
   float slint=sin(m*4.+time+u*4.7+seed*.52);
   float flash=.08+.92*G(slint*2.65);
   float bw=.0016+width*.118;
   float b=edge/bw;
   float reflection=abs(v+.56-.51*u)*radius;
   c+=.27*G(reflection/(aa+.0006))*spectrum(key+.47);
   c+=.53*G(ridge/aa)*vec3(.81,.88,1.)*flash;
   c+=.26*G((ridge-.08*width)/(.063*width))*spectrum(key+.23);
   if(b<1.){
    float dir=sign(y);
    vec3 bevel=studio(2.33*u+tilt+.15*b+.14*dir,key+.04,seed);
    bevel+=spectrum(.65+.42*b+.41*u)*(.29+1.23*flash);
    c=mix(c,bevel,.72);
   }
   // Fresnel reflection and dispersion on a torn cut wall.
   float cap=across/(.017+.011*seed);
   if(cap<1.){
    float id=floor((v+.32*cap)*4.);
    float r=hash(vec2(seed,id));
    vec3 end=studio(.26*cap+v*.48+r*.45+mirror,key+.15*r,seed);
    end+=spectrum(.35+.58*cap+.34*v+.13*m)*(.4+.78*r);
    c=.78*end+.08*c;
    c+=G((cap-.33)*70.)*.55;
   }
   c+=vec3(.87,.95,1.)*(.12+flash)*(1.5*G(d/aa)+.68*G((edge-bw)/aa)+.79*G((cap-1.)*24.));
   c+=vec3(.4,.7,.95)*G(d/.006)*flash;
   c+=vec3(1.,.87,.69)*G((v+.49-.13*sin(u*2.))*43.)*flash;
   c+=vec3(1.,.97,1.)*.61*G(sin(8.*u+m*4.+v*.49+mirror)*26.)*flash;
   c*=.57+.59*smoothstep(.05,.78,abs(cos(4.8*m-u*1.2+hand)));
   c+=.37*spectrum(key+.17)*G((abs(slit)-.06)*27.);
   c+=.64*vec3(.9,.96,1.)*G((abs(slit)-.026)*74.)*flash;
   c+=.27*spectrum(key)*G((sin(8.*u+m*4.+v*.49+mirror))*7.);
   c*=.39+.61*smoothstep(0.,.19,u);
   color=vec4(1.-exp(-c*1.46),(.89+.11*fres)*smoothstep(-aa,aa,d));
  }
  `,`
  uniform float t;
  layout(location=0) in vec4 data;
  layout(location=1) in vec4 sizes;
  out vec2 xy;
  flat out vec4 info;
  flat out vec4 shape;
  flat out vec4 lighting;
  void main(){
   float m=data.x,hand=data.y,seed=data.z;
   float a=data.w+(hand<0.?.105*(.5-m):-.06*m)+.032*sin(.24*t+2.8*m)+.012*sin(t*.17+seed*6.);
   float roll=sin(m*7.+hand+.26*sin(.15*t))+.14*seed;
   vec2 center=hand>0.?vec2(-.97,-.68):vec2(1.01,.725);
   vec2 tangent=vec2(cos(a),sin(a))*hand;
   vec2 normal=vec2(-tangent.y,tangent.x);
   center+=sizes.z*normal+vec2(-.1*m*hand,.21*m*hand);
   shape=vec4(sizes.x,sizes.y*(.78+.22*roll),roll,sizes.w);
   info=vec4(m,hand,seed,a);
   // These lighting terms are constant over one blade.
   float mirror=.24*sin(t*.193+m*5.)+.22*cos(.13*t+hand);
   float tilt=roll+.5*sin(a*2.38+mirror);
   lighting=vec4(mirror,tilt,.37*tilt+.41*sin(a*2.)+mirror,.6+.32*cos(roll+3.*m));
   float x=float(gl_VertexID==1||gl_VertexID==3);
   float y=float(gl_VertexID>1)*2.-1.;
   // Fit the strip to the tapered blade, including its antialiased edge.
   float along=mix(-.005,shape.x+shape.y*1.52,x);
   xy=vec2(along,y*(shape.y*(.19+.81*along/shape.x)+.003));
   vec2 world=center+tangent*xy.x+normal*xy.y;
   gl_Position=vec4(world/vec2(1.7777778, .5),0.,1.);
  }`);
  const blades=[];
  let seed=3478;
  function rand(){seed=seed*16807%2147483647;return seed/2147483647}
  for(const hand of [1,-1]){
   for(let i=0;i<14;i++){
    const m=i/13;
    const a=.35+1.88*m+.025*rand();
    let len=.81+.13*Math.cos(m*4.6)+.13*rand()+.38*Math.exp(-m*m*8.);
    if(hand<0)len*=1.075+.044*Math.cos(m*10.);
    else len*=1.13-.17*m;
    if(i===4||i===10)len-=.097;
    const thickness=len*(.089+.038*rand());
    blades.push(m,hand,rand(),a,len,thickness,(rand()-.5)*.02,rand()*1.47-.23);
   }
  }
  const buf=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buf);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(blades),gl.STATIC_DRAW);
  for(let i=0;i<2;i++){
   gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,32,i*16);
   gl.vertexAttribDivisor(i,1);
  }
  function resize(){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)}
  function draw(t){
   bind(background,t);gl.drawArrays(gl.TRIANGLES,0,3);
   bind(leaves,t);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,blades.length/8);
  }
  return {resize, draw};
}
