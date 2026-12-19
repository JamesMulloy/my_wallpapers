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
  const surface=build(`
  // Looking across a slab buckled under compression. The first crossing of
  // the displaced surface determines which part of the folds is visible.
  float tri(float x){return abs(fract(x)-.5);}
  vec2 fault(vec2 p){
   float u=p.y+.16*p.x;
   float r=.34*tri(.93*u+.42)+.071*tri(3.8*u)+.012*tri(12.4*u)+.002*tri(48.*u);
   float f=p.x+.44*p.y+.71-r;
   float h=p.x-.68*p.y-.74+1.13*r;
   float g=p.x+.37*p.y-1.34-.61*r;
   float d=min(abs(f),min(abs(h),abs(g)));
   return vec2(d,sign(f)+.69*sign(h)-.4*sign(g));
  }
  float fracture(vec2 p){return fault(p).x;
  }
  float glass(vec2 p){
   float a=t*.115;
   float s=p.y+.34*sin(3.2*p.x-.48*p.y+.24*sin(a))+.16*cos(2.3*p.y+1.7*p.x-.2*cos(a));
   float n=.125*sin(s*4.98+.41*cos(a))+.041*cos(s*9.3+p.x*.68+.14*sin(a))+.052*sin(5.3*p.x+p.y*1.24+.38*sin(.7*a));
   return n+.054*cos(2.*p.x-p.y*4.+.56*sin(a));
  }
  vec3 environment(vec3 d, vec2 p,float dispersion){
   float phi=t*.14;
   float k=d.y+.47*d.x+.1*cos(3.5*d.z+phi)+p.x*.22;
   float h=d.z+.51*d.y+.34*sin(d.x*2.5-.33*sin(phi))+.13*p.y;
   float heat=smoothstep(-1.,1.2,p.x+.34*d.x);
   vec3 dye=mix(vec3(.001,.49,.87),vec3(1.,.051,.24),heat);
   vec3 tint=spectrum(.56+.39*heat+.14*d.x+.077*k+dispersion*.23);
   vec3 c=vec3(.004,.009,.02);
   c+=.14*tint*G(2.7*k);
   c+=dye*(.63*G((k-.19)*7.)+.16*G((h+.25)*3.));
   c+=vec3(.68,.82,1.08)*(.63*G((h-.22)*34.)+1.42*G((h-.26)*115.));
   c+=vec3(1.,.88,.73)*(.21*G((k-.45)*9.)+1.3*G((k-.37)*56.));
   c+=spectrum(.86-2.41*(k+.34)+dispersion)*G((k+.36)*7.)*1.75;
   c+=vec3(.2,.93,1.)*G((h+.62)*13.)*.39;
   c+=1.31*tint*G((h-.73)*9.);
   c+=.91*vec3(1.,.91,.85)*G((k+.04)*190.);
   return c;
  }
  vec3 scene(vec2 p){
   float init=.71-2.*p.y;
   float z=init,prev=init;
   for(int i=0;i<45;i++){
    vec2 q=vec2(p.x-.11*z,z);
    float d=p.y+.5*z-glass(q);
    if(d<0.)break;
    prev=z; z-=max(.018,d*.71);
   }
   float hi=prev,lo=z;
   for(int j=0;j<7;j++){
     float v=.5*(hi+lo);
     if(p.y+.5*v>glass(vec2(p.x-.11*v,v)))hi=v;else lo=v;
   }
   z=hi;
   vec2 pos=vec2(p.x-.11*z,z);
   float y=glass(pos),e=.0008;
   vec3 n=normalize(vec3(y-glass(pos+vec2(e,0)),e,y-glass(pos+vec2(0,e))));
   vec2 hit=fault(pos);float f=hit.x; n.xz=rot(.16*hit.y)*n.xz; n=normalize(n+vec3(.12*hit.y,.0,.04*hit.y));
   vec3 eye=normalize(vec3(.11,-.5,-1));
   vec3 back=refract(eye,n,.655);
   vec3 reflected=reflect(eye,n);
   float fres=.06+.94*pow(1.-clamp(dot(n,-eye),0.,1.),4.);
   vec3 upper=environment(reflected,pos,0.);
   vec3 lower=environment(reflect(back,normalize(n+vec3(.24,0.,-.2))),pos+back.xz*.3,.18);
   vec3 c=upper*(.91+fres)+lower*(.095+.29*fres);
   c+=.13*spectrum(.64+.2*reflected.x+.15*pos.y)*G(4.*(reflected.y-.26));
   c*=.87+.43*sin(3.*pos.x+1.61*pos.y+.3*cos(t*.32));
   c+=vec3(.8,.92,1.)*(.041+.21*fres)*G((dot(reflected,vec3(.12,.56,.37))-.46)*32.);
   float rim=fracture(pos+back.xz*.053);
   c+=spectrum(.6+1.1*reflected.y)*G(rim*103.)*.43;
   float b=.010+.017*abs(reflected.y)*abs(cos(pos.y*7.));
   if(f<b){
    vec3 spec=environment(reflected.zyx,pos,.22);
    c=mix(c,.35*spec+.07*c+.58*spectrum(f/b*.64+pos.y*.31+.41),.9);
    float k=f/b;
    c*=.13+.73*G(3.8*(k-.5));
    c+=.47*G((k-.4)*43.)+.24*G((k-.86)*21.);
    float cut=sin(38.*pos.y+.15*pos.x+2.7*k+.26*t);
    c+=vec3(.79,.96,1.)*.76*G(cut*7.);
    c+=spectrum(.22+cut*.28+.54*k)*G((k-.61)*3.7)*.61;
    if(f<.005)c*=.025;
   }
   c+=G((f-b)*780.)*1.15+G((f-.005)*790.)*1.18;
   c+=G(f*19.)*.12*spectrum(reflected.z*.55+.32);
   return c;
  }
  void main(){
   vec2 p=(gl_FragCoord.xy/res-.5)*vec2(3.555556,1.);
   vec2 delta=vec2(.25,.31)/res.y;vec3 c=scene(p);
   // Spend extra rays on fast-changing highlights and fracture edges.
   vec3 variation=fwidth(c);
   if(max(variation.x,max(variation.y,variation.z))>.072)
     c=.5*(scene(p+delta)+scene(p-delta));
   color=vec4(pow(1.-exp(-1.37*c),vec3(.93))+(hash(gl_FragCoord.xy)-.5)*.008,1.);
  }`);
  function resize(){}
  function draw(t){bind(surface,t);gl.drawArrays(gl.TRIANGLES,0,3)}
  return {resize, draw};
}
