'use strict';
const vertex=`#version 300 es
uniform vec3 size;
uniform vec4 scene,view;
uniform vec2 drift;
uniform float clock;
out vec2 uv;
flat out vec3 moon;
flat out vec4 panorama;
void main(){
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(uv*2.-1.,0,1);
  float w=size.x+view.z;
  float radius=min(w*.36,mix(653.,1080.,scene.w));
  vec2 center=vec2(w*.026,-.43*radius)+drift*3.1;
  center+=vec2(76.*sin(.013*clock),28.*sin(.031*clock));
  moon=vec3(center,radius);
  float focus=mix(662.,1340.,scene.w);
  float scale=min(.77,1160./(.397*(w-focus)+548.));
  panorama=vec4(focus,scale,max(0.,log2(size.z*scale)),log2(size.z));
}`;

const fragment=`#version 300 es
precision highp float;
in vec2 uv;
flat in vec3 moon;
flat in vec4 panorama;
out vec4 color;
uniform sampler2D saturn,terrain,galaxy,polar,stars;
uniform vec3 size;
uniform vec2 light;
uniform vec4 scene;
uniform vec4 view;
uniform vec2 drift;
uniform float clock,starLight;

mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float grain(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))))-.5;}

// Optical exposure for the Milky Way. Keep its point sources separate from
// the veils of unresolved stars so the sky can stay dark on the desktop.
vec3 sky(vec2 p){
  if(starLight==0.)return vec3(.004,.008,.015);
  float focus=panorama.x;
  vec2 delta=turn(-.407)*(p-vec2(focus,577.));
  float scale=panorama.y;
  vec2 st=vec2(1600.,1200.)+delta*vec2(scale,-scale);
  float lod=panorama.z;
  vec3 image=textureLod(galaxy,st/vec2(4096,2400),lod).rgb;
  vec3 gas=textureLod(galaxy,st/vec2(4096,2400),lod+2.3).rgb;
  vec3 milky=max(vec3(0.),image-.063)*vec3(.252,.295,.351);
  vec3 glints=max(vec3(0.),image-gas)*.123;
  vec3 pin=textureLod(stars,p/vec2(4096,1536),panorama.w).rgb;
  return vec3(.004,.008,.015)+starLight*(milky+glints+.87*pin);
}

// Original camera pixels of the 3600 x 2700 Cassini mosaic, PIA17474.
// Its measured globe and ring ellipses need separate centers because of perspective.
vec3 systemLight(vec2 p){
  vec2 source=vec2(1841,1349)+turn(-.191)*(p-scene.xy)*vec2(1.,-1.)*(692./scene.z);
  vec2 globe=(source-vec2(1839,1278))/vec2(692.,670.);
  vec2 plane=turn(.0828)*(source-vec2(1843,1350))/vec2(1572.,1241.);
  float d=length(globe);
  float r=length(plane);
  vec3 behind=d<=.994 ? vec3(0.) : sky(p-drift*.082);
  if(r>1.071)return behind;
  vec2 st=source/vec2(3600,2700);
  float lod=max(0.,log2(size.z*692./scene.z));
  vec3 photo=textureLod(saturn,st,lod).rgb;
  vec3 glow=textureLod(saturn,st,lod+3.).rgb;
  float luma=dot(photo,vec3(.253,.654,.093));
  float ball=1.-smoothstep(.994,1.009,d);
  float ring=smoothstep(.52,.65,r)*(1.-smoothstep(.994,1.009,r));
  float opacity=ball;
  vec3 ice=vec3(0.);
  if(ball<1.){
    vec3 opposite=textureLod(saturn,(vec2(3686,2700)-source)/vec2(3600,2700),lod).rgb;
    float depth=smoothstep(.014,.084,max(luma,opposite.g*smoothstep(.661,.689,r)));
    opacity=max(ball,ring*(.18+.82*depth));
    ice=mix(photo,vec3(luma),.66)*vec3(2.17,2.194,2.242)*light.y;
    ice+=opposite.g*vec3(.215,.236,.254)*depth*ring*smoothstep(.66,.692,r)*(1.-smoothstep(.0,.067,luma));
    ice+=(photo-glow)*.42*smoothstep(.625,.696,r);
  }
  vec3 gas=mix(photo,vec3(luma),.365)*vec3(1.099,1.057,1.085);
  gas+=(photo-glow)*.33;
  vec2 axis=(source-vec2(1810.,878.))/vec2(201.,148.);
  float polarR=length(axis);
  if(polarR<1.){
    vec2 q=turn(.008*clock+.045)*axis;
    vec2 eye=turn(.048*clock)*q;
    float vortex=textureLod(polar,.5+.48*q,1.9).r;
    float cyclone=textureLod(polar,.5+.48*eye,1.9).r;
    float storm=mix(cyclone,vortex,smoothstep(.116,.26,polarR));
    float angle=atan(q.y,q.x);
    float side=polarR*cos(mod(angle+1.047198,1.047198)-.523599);
    float cold=(1.-smoothstep(.572,.785,side+.166*(storm-.41)))*(1.-.26*storm);
    gas=gas*mix(vec3(1.),vec3(.714,.893,1.029),cold);
    gas+=.141*(storm-.48)*(1.-smoothstep(.74,1.,polarR))*smoothstep(.03,.2,luma);
  }
  vec3 c=mix(ice,gas,ball);
  c+=vec3(.79,.85,.92)*glow*.067;
  c+=vec3(.005,.008,.014)*opacity;
  // Spatially broad glare from the bright limb in the same optical exposure.
  float limb=max(0.,globe.x-.036*globe.y);
  c+=vec3(.056,.052,.044)*exp(-abs(d-1.)*17.)*limb;
  return behind*(1.-opacity)+max(vec3(0.),c);
}

// Enceladus' surface from PIA06254. Recover the visible hemisphere's
// normals and rotate into the mosaic projection to follow the close flyby.
vec3 horizon(vec2 q,float d){
  float radius=moon.z;
  float z=sqrt(max(0.,1.-d*d));
  vec2 axis=turn(-.22)*q;
  vec2 rot=turn(.596+.019*sin(clock*.023))*vec2(-axis.x,-z);
  vec2 pos=turn(.26)*vec2(rot.x,-axis.y);
  vec2 st=(vec2(1923.,1902.)+pos*1874.)/vec2(3237,3812);
  float lod=max(0.,log2(1072.*size.z/radius)+.88*max(0.,log2(.3/max(.02,z))));
  vec3 image=textureLod(terrain,clamp(st,.001,.999),lod).rgb;
  vec3 base=textureLod(terrain,clamp(st,.001,.999),lod+3.).rgb;
  float mu=dot(vec3(q,z),vec3(.966,.204,-.193));
  float relief=dot(image-base,vec3(.4,.75,.24));
  float sun=pow(max(.001,mu+.017+relief*.66),.89);
  image=mix(image,vec3(dot(image,vec3(.24,.635,.125))),.75);
  vec3 ice=(image*.912+.22*relief)*sun*vec3(.929,.987,1.049);
  ice+=image*vec3(.023,.043,.071)+vec3(.005,.007,.011);
  return ice;
}

void main(){
  vec2 p=uv*size.xy;
  p.x+=step(.5,uv.x)*view.z;
  vec2 q=(p-moon.xy)/moon.z;
  float d=length(q), px=size.z/moon.z;
  float bg=view.w>0. && d<=1.04 ? smoothstep(1.-px,1.+px,d) : 1.;
  vec3 c=vec3(0.);
  if(bg>0.)c=systemLight(p);
  if(bg<1.)c=mix(horizon(q,d),c,bg);
  color=vec4(c*light.x+grain(gl_FragCoord.xy)*.006,1.);
}`;
