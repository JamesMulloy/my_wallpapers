'use strict';

const common = `#version 300 es
precision highp float;
uniform float time;
uniform vec2 mouse;
uniform vec3 view; // width/height, physical bezel/height, buffer height
uniform float glow,brightness;
mat2 turn(float a) {
  float c=cos(a),s=sin(a);
  return mat2(c,s,-s,c);
}
`;

const skyVertex = common + `
out vec2 uv;
flat out vec4 offsets;
flat out float sunPulse;
void main(){
  vec2 p=vec2(gl_VertexID==1 ? 3. : -1., gl_VertexID==2 ? 3. : -1.);
  uv=p*vec2(.5,-.5)+.5;
  offsets.xy=mouse*vec2(.017,.014)+.002*vec2(sin(time*.14),cos(time*.18));
  offsets.zw=mouse*vec2(.011,.017)+.003*vec2(sin(time*.26),cos(time*.22));
  sunPulse=sin(time*.66);
  gl_Position=vec4(p,0.,1.);
}`;

const skyFragment = common + `
in vec2 uv;
flat in vec4 offsets;
flat in float sunPulse;
uniform sampler2D rift, primary;
out vec4 color;

// Both landscapes are behind the fractured surface. Their horizons and
// celestial bodies move less than the nearby waves, sand and glass.
vec3 landscape(vec2 p, bool east) {
  vec2 q=vec2(fract(p.x*2.),p.y);
  float width=clamp((view.x+view.y)*.22725,.32,.978);
  q=(q-.5)*vec2(width,.909)+vec2(east ? .501-.052*width : .506+.044*width,east ? .47 : .518);
  float ground=smoothstep(east ? .46 : .64,.96,q.y);
  q+=offsets.xy*(.35+ground);
  if(east) {
    // Keep the eclipse round on unusually wide panoramas.
    q.x+= (q.x-.501)*max(0.,(view.x+view.y)*.22725/width-1.)*(1.-smoothstep(.07,.24,abs(q.x-.501)));
  }
  float wind=0., wave=0.;
  if(east || abs(q.y)>.38) wind=sin(q.x*16.+sin(13.*q.y-time*.42)+time*.44);
  if(!east && ground>0.){
    wave=sin(q.y*175.-time*2.+wind*2.);
    q.y+=ground*.0032*wave;
    q.x+=ground*.0029*sin(51.*q.y+1.3*time+wind);
  }
  // Reflect the small amount of sky that enters the upper corners.
  q.x=1.-abs(1.-abs(q.x));
  q.y=clamp(abs(q.y),.007,.993);
  vec3 c=texture(primary,vec2(q.x,(q.y+float(east))*.5)).rgb;
  if(east) {
    vec2 sun=(q-vec2(.501,.165))*vec2(2.,1.);
    float corona=1.-smoothstep(.04,.25,length(sun));
    c*=vec3(.94,.97,1.03)*(.83+.085*wind+.12*corona*sunPulse);
    float sand=sin(q.y*90.+q.x*11.+.96*time+wind);
    c+=vec3(1.,.63,.37)*(.028+.021*sand)*ground*(.5+.5*wind);
  } else {
    c*=vec3(.85,1.04,1.22)*(1.12+.31*wave*ground);
    c+=vec3(.36,.62,.85)*.052*smoothstep(.38,.64,q.y)*(.65+.35*wind);
  }
  return c;
}
void main(){
  vec2 p=uv-.5;
  bool east=p.x>0.;
  float span=view.x+view.y;
  p.x=(p.x*view.x+sign(p.x)*view.y*.5)/span;
  float d=abs(p.x);
  vec3 tint=east ? vec3(1.,.71,.44) : vec3(.39,.72,1.);
  vec2 q=p*vec2(.951,.95);
  vec2 shift=offsets.zw;
  // Protect the inner edges even with the maximum bezel and pointer offset.
  shift.x*=smoothstep(.0,.095,abs(uv.x-.5));
  q+=shift;
  float dist=abs(q.x);
  vec3 surface=texture(rift,q+.5).rgb;
  float edge=east ? .051 : .064;
  float mask=smoothstep(edge-.006,edge+.034,dist);
  float nearEdge=1.-smoothstep(.045,.15,dist);
  float pulse=.82+.18*cos(8.*p.y-time*.68+float(east)*3.);
  float flare=exp(-abs(dist-edge)*42.)*(.52+.48*pulse);
  vec3 radiance=tint*(.26*flare+.04*nearEdge)*glow;
  // The gap is a dark strip on each monitor, even at full mouse travel.
  vec3 scene=landscape(p+.5,east);
  float sunX=.276;
  float eclipse=length((p-vec2(sunX,-.335))*vec2(span,1.));
  surface*=.04+.96*smoothstep(.057,.112,eclipse);
  float tower=abs(p.x-(east ? sunX : -.272))*span;
  surface*=.19+.81*smoothstep(.074,.33,tower+max(0.,p.y-.03));
  float corners=smoothstep(.36,.68,length(p*vec2(1.,.82)));
  vec3 c=scene*mask*(1.-.76*corners);
  float energy=.85+nearEdge*.63*pulse;
  float gleam=max(0.,1.-abs(fract(dist*1.21+p.y*.09-time*.043)-.5)*20.);
  c+=surface*(.38+.62*nearEdge+.23*corners)*(energy+gleam*gleam*.96)*glow;
  c+=radiance*smoothstep(.002,.039,d);
  color=vec4(c*brightness,1.);
}`;

const glassVertex = common + `
layout(location=0) in vec3 local;
layout(location=1) in vec4 layoutData;
layout(location=2) in vec4 motion;
layout(location=3) in vec2 surface;
out vec2 plane;
out vec2 sheet;
flat out vec4 material;
flat out vec3 orient, optics;
void main(){
  float id=motion.w, seed=motion.z;
  float x=layoutData.x, y=layoutData.y, h=layoutData.z;
  float span=view.x+view.y;
  float scale=min(1.,span/3.38);
  float depth=.44+h*2.30;
  bool chip=id<0.;
  if(chip) depth=min(1.55,.19+8.*h);
  float phase=time*(.22+.025*seed)+seed;
  vec2 offset=vec2(cos(phase*.79+seed),sin(phase))*(chip ? .021 : .011);
  vec2 center=vec2(x*span*.5-sign(x)*view.y*.5,y-.5);
  center+=(offset-mouse*vec2(.068,.041)*depth)*vec2(scale,.85);
  // Never let a foreground shard straddle the physical split.
  center.x=sign(x)*max(abs(center.x),scale*(.014+h*(id<0. ? .52 : .73)));
  float yaw=motion.x+mouse.x*(.22+depth*.21)+.083*sin(phase);
  float pitch=.15*cos(seed*3.)-mouse.y*.32+.068*cos(phase*.81);
  float roll=motion.y+.037*sin(phase*.59)+mouse.x*.037;
  if(id< -1.5) {
    roll+=.08*cos(phase);
    yaw+=.23*sin(phase);
  } else if(chip) {
    yaw+=.92*sin(phase*1.3);
    roll+=.32*cos(phase)+time*(.055*seed-.14);
    pitch+=.64*sin(phase*.93);
  }
  vec3 a=local;
  a.yz=turn(pitch)*a.yz;
  a.xz=turn(yaw)*a.xz;
  a.xy=turn(roll)*a.xy;
  float w=1.-a.z*h*scale*.56;
  vec2 xy=center*w+a.xy*h*scale;
  gl_Position=vec4(xy*vec2(2./view.x,-2.),0.,w);
  plane=local.xy;
  sheet=turn(roll)*(local.xy/vec2(layoutData.w,1.));
  float angle=yaw*.83+pitch*.62;
  float n=surface.y*4.85+seed+angle*1.6;
  material=vec4(id,surface,n);
  orient=vec3(yaw,pitch,angle);
  optics=vec3(sin(n),cos(n),angle*1.6+.52*sin(time*.28+seed));
}`;

const glassFragment = common + `
in vec2 plane;
in vec2 sheet;
flat in vec4 material;
flat in vec3 orient, optics;
uniform sampler2D rift, primary, outerAtlas;
out vec4 color;

vec3 reflection(int id, vec2 p) {
  vec2 q=p*vec2(.60,.87)+vec2(orient.x,-orient.y)*.082;
  if(id==0) q=turn(time*.046)*(q*vec2(1.5,1.)) * vec2(.43,.71);
  if(id==3) q.y=q.y*.82-.085+.023*sin(time*.8);
  if(id==2) q.x+=.037*cos(time*.34);
  vec2 st=clamp(q+.5,.015,.985);
  vec2 atlas=vec2((float(id%2)+st.x)*.5,id<2 ? st.y*.462 : .465+st.y*.535);
  vec3 c=texture(outerAtlas,atlas).rgb;
  if(id==1) c*=.91+.22*sin(length(q)*25.-time*2.4+q.x*18.);
  if(id==3) c*=1.17+.22*sin(13.*q.y-time*2.);
  return c;
}

void main(){
  int id=int(material.x);
  int kind=int(material.y);
  float facet=material.z, n=material.w;
  float right=step(.5,gl_FragCoord.x/(view.x*view.z));
  vec3 tint=mix(vec3(.56,.78,1.),vec3(1.,.76,.52),right);
  float angle=orient.z;
  vec2 glass=sheet;
  float beam=glass.x+.64*glass.y+optics.z;
  vec2 uv=vec2(.5+.17*optics.x,.5+.35*optics.y)+.31*glass;
  vec3 env=texture(rift,uv).rgb;
  float shine=pow(max(0.,sin(n*4.+glass.x*2.+glass.y)),12.);
  vec3 c=env*(.24+.84*facet)+tint*(.023+.21*shine);
  if(id>=0) {
    vec3 other=reflection(id,plane*(kind==0 ? 1. : .69+facet*.29));
    float luma=dot(other,vec3(.3,.58,.12));
    float sheen=max(0.,1.-abs(beam)*2.5);
    vec3 window=mix(tint*luma,other,.14)*(.67+.3*sheen);
    c+=window*(kind==0 ? .88 : .25);
    if(kind==0) c+=tint*.12*sheen*sheen;
    if(kind==2 && id==3) c+=tint*.34;
  }
  // Through the smoked bevels, refract a sliver of the nearby horizon.
  vec2 screen=gl_FragCoord.xy/vec2(view.x*view.z,view.z);
  vec2 bend=vec2(.052*angle+.105*(facet-.5),.051*optics.x);
  vec2 horizon=clamp(vec2(fract(screen.x*2.),1.-screen.y)+bend,.02,.98);
  vec3 refraction=texture(primary,vec2(horizon.x,(horizon.y+right)*.5)).rgb;
  c+=refraction*(id<0 ? .56 : .19);
  if(kind==2) c+=mix(tint,vec3(1.),.52)*(.27+.65*shine);
  if(kind==3) c*=.6;
  if(id<0 && kind==0) c*=.69;
  if(id< -1) c*=.75;
  color=vec4(c*brightness,1.);
}`;

const starsVertex = common + `
out vec3 light;
out float star;
float rand(float n){ return fract(sin(n)*43758.5453); }
void main(){
  float k=float(gl_VertexID)+1.;
  float a=rand(k*.61), b=rand(k*1.73), z=rand(k*3.83);
  float life=fract(time*(.017+.026*z)+rand(k*.24));
  float phase=k+time*(.43+z*.58);
  float side=a<.5 ? -1. : 1.;
  float x=side*(.02+pow(b,2.)*.96+.14*life*z);
  float y=rand(k*4.61)*2.-1.+(life-.5)*.42*(a-.5);
  vec2 p=vec2(x,y)+.009*vec2(sin(phase),cos(phase));
  p+=vec2(-.17/view.x,.092)*mouse*z*z;
  gl_Position=vec4(p,0.,1.);
  float pulse=.58+.42*sin(phase*2.);
  star=step(.983,z);
  gl_PointSize=max(1.,(2.+10.*z*z+star*39.)*view.z/1080.);
  light=mix(vec3(.61,.8,.99),vec3(1.,.76,.52),step(.5,a)*step(.2,b));
  light*=brightness*sin(life*3.14159)*(.28+z)*pulse*.79;
}`;

const starsFragment = common + `
in vec3 light;
in float star;
out vec4 color;
void main(){
  vec2 s=abs(gl_PointCoord-.5)*2.;
  float d=length(s)*(1.+3.*star);
  float core=1.-smoothstep(.0,.32,d);
  float ray=max(0.,1.-s.x*1.13-s.y*28.)+max(0.,1.-s.y*2.-s.x*29.);
  color=vec4(light*(core+.23*max(0.,1.-d)+ray*star),1.);
}`;
