'use strict';

const triangle = `#version 300 es
out vec2 uv;
void main(){
  uv = vec2((gl_VertexID<<1)&2, gl_VertexID&2);
  gl_Position=vec4(uv*2.-1.,0.,1.);
}`;

const common = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 frag;
uniform float time;
uniform vec4 camera; // span width, width of painting in view, horizontal and vertical drift
uniform sampler2D field;
uniform vec4 effects; // falls, sparkles, light, twilight
uniform vec2 sun; // painted disc height, night blend
#define W camera.x
float sat(float f) {return clamp(f,0.,1.);}
float bell(float x){return exp2(-x*x);}
float dot2(vec2 p){return dot(p,p);}
float halo(vec2 p){return exp2(-dot2(p));}
float n(vec2 p){return textureLod(field,p/256.,0.).r;}
float grain(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.005837))))-.5;}
float paintX(float x){return 1920.+(x/W-.5)*camera.y+camera.z;}
const vec3 amber=vec3(1.,.353,.067);
const vec3 cyan=vec3(.102,.845,1.);
`;

// Pass 1 draws the cliff faces and their atmosphere into the reflection buffer.
// Its first scanline is the top of the painting.
const atmosphere = common + `
uniform sampler2D cliffs, skyline;
float waterfall(vec2 p,float start,float width) {
  float h=(p.y-start)/(692.-start);
  if(h<0. || abs(p.x)>2.*width+28.)return 0.;
  float v=sqrt(h)*31.-time*4.2;
  float x=p.x/(width*(1.+.18*h));
  x+=.13*h*sin(h*8.+time*.7)+.06*n(vec2(v*.3,x));
  float sheet=.62*n(vec2(x*10.,v))+.38*n(vec2(x*31.,v*1.5));
  float stream=n(vec2(x*6.,h*2.-time*.16));
  return smoothstep(0.,.07,h)*bell(x*1.65)*(.16+sheet*sheet*1.16)*(.24+stream);
}
float beam(float x,float y,float phase){
  float f=x+y*(.30+.038*sin(time*.084+phase));
  float comb=.58*n(vec2(f*.013,time*.039+phase))+.28*n(vec2(f*.047,time*.024))+.14*n(vec2(f*.206,phase));
  return (.28+comb*comb)*bell((x+y*.3)/(102.+y*.26));
}
void main(){
  vec2 p=vec2(paintX(uv.x*W),uv.y*1080.+camera.w);
  vec4 cliff=texture(cliffs,(p+vec2(128.,96.))/vec2(4096.,896.));
  vec3 c=cliff.rgb;
  float t=time, x=p.x, y=p.y;
  float late=effects.w;
  float elevation=sun.x, night=sun.y;
  vec2 solar=vec2((x-1010.)*W/camera.y,y-elevation);
  float radius=min(77.,W*.068);
  float ridge=211.+texture(skyline,vec2((x+128.)/4096.,.5)).r*510.;
  float disc=(1.-smoothstep(radius-.9,radius+.6,length(solar)))*(1.-smoothstep(ridge-1.,ridge+.5,y));
  float veil=bell((y-434.)/2.4)+.54*bell((y-424.)/1.8);
  // Warm haze gives way to violet shade. Preserve the fires in the cliff.
  float fire=smoothstep(.12,.42,c.r-c.g)*smoothstep(.22,.61,c.r)*(1.-smoothstep(.32,.67,c.g));
  float litWindow=smoothstep(.3,.68,c.r-c.b)*(1.-smoothstep(64.,97.,abs(x-724.)));
  fire=max(fire,litWindow);
  float sky=smoothstep(.52,.93,c.r);
  vec3 dusk=c*vec3(.3,.32,.65)+sky*vec3(.52,.09,.027)*smoothstep(235.,660.,y);
  dusk*=1.-.28*smoothstep(ridge-1.,ridge+1.,y)*bell((x-1010.)/415.);
  c=mix(c,dusk,late*(1.-.88*fire));
  c*=1.-sky*vec3(.011,.125,.22);
  c=mix(c,vec3(1.,.986,.85)-late*vec3(.0,.22,.43),disc*(1.-.23*veil));
  // Replace the afterglow with a cool sky, retaining the cliff lanterns.
  vec3 midnight=vec3(.06,.21,.48)*c.r+vec3(.36,.54,.8)*c.b;
  c=mix(c,midnight,night*bell((x-995.)/855.)*(1.-fire));
  float mist=bell((y-673.)/65.);
  float turbulence=n(p*vec2(.004,.016)+vec2(.088*t,.013*t));
  float swirl=n(p*vec2(.011,.025)-vec2(.07*t,.022*t)+turbulence*2.);
  float fog=mist*(.08+.34*turbulence+.25*swirl);
  float west=bell((x-995.)/568.);
  float east=bell((x-2760.)/750.);
  c+=fog*(mix(vec3(1.,.49,.205),vec3(.13,.46,.88),night)*west+vec3(.2,.78,.88)*east)*(.46-.22*late);
  c+=bell((x-2680.)/466.)*bell((y-686.)/18.)*vec3(.1,.29,.34)*(.24+swirl);
  float westBeam=beam(x-1140.,y,.2);
  float blue=beam(x-2975.,y,9.);
  c+=effects.z*(westBeam*mix(vec3(.136,.087,.032),vec3(.02,.046,.10),night)*smoothstep(80.,260.,y)+blue*vec3(.13,.26,.26))*(.74+.23*turbulence);
  // Sun glancing out past the aperture and scattered by the mist.
  c+=(1.-night)*vec3(.18,.068,.036)*halo((p-vec2(1009.,elevation))/vec2(245.,161.));
  c+=(1.-night)*vec3(.094,.030,.008)*bell((y-elevation)/4.)*bell((x-1010.)/460.)*effects.z;
  if(effects.x>0.){
    float fall=waterfall(p-vec2(2236.,0.),163.,17.)+.57*waterfall(p-vec2(2212.,0.),187.,7.)
            +.89*waterfall(p-vec2(3186.,0.),106.,29.)+.7*waterfall(p-vec2(3221.,0.),119.,8.)
            +.54*waterfall(p-vec2(1447.,0.),293.,12.);
    float spray=mist*(bell((x-2220.)/156.)+bell((x-3195.)/130.))*(.36+.56*swirl);
    c+=effects.x*(vec3(.39,.73,.83)*fall+vec3(.33,.68,.73)*spray);
  }
  c+=amber*late*(halo((p-vec2(724.,403.))/vec2(81.,108.))*.23+
    halo((p-vec2(1287.,535.))/vec2(31.,33.))*.16);
  frag=vec4(c,cliff.a);
}`;

const crossing = common + `
uniform sampler2D upper, coast, junk;
uniform vec4 hull; // position of keel, scale, roll
uniform float gap;
uniform float brightness;
vec3 landscape(vec2 p){
  return texture(upper,clamp(p/vec2(W,1080.),vec2(.0001),vec2(.9999))).rgb;
}
vec2 local(vec2 p){
  vec2 q=(p-hull.xy)/hull.z;
  return vec2(q.x+hull.w*q.y,q.y-hull.w*q.x);
}
float pennant(vec2 p,vec2 start,float length,float phase) {
  vec2 d=p-start;
  float u=-d.x/length;
  if (u<0. || u>1.) return 0.;
  float wave=sin(u*7.-time*4.+phase)+.43*sin(u*12.-time*2.8);
  return 1.-smoothstep(4.6-3.4*u,5.7-3.4*u,abs(d.y-u*(4.+wave*7.)));
}
vec4 vessel(vec2 q){
  q+=vec2(400.,638.);
  if(any(lessThan(q,vec2(0)))||any(greaterThan(q,vec2(800,680))))return vec4(0);
  float t=time;
  // Each batten is fixed at its mast. The pressure wave travels aft to fore.
  float flex=min(min(abs(q.x-185.),abs(q.x-355.)),abs(q.x-556.));
  float loose=smoothstep(0.,96.,flex)*(1.-smoothstep(390.,488.,q.y));
  float gust=sin(.012*q.x+.014*q.y+t*1.78)+.38*sin(.046*q.y+3.11*t);
  vec2 at=q+loose*vec2(gust*2.7,1.8*sin(t*1.6+q.x*.021));
  vec4 ship=textureLod(junk,at/vec2(800,680),clamp(log2(2160./(hull.z*float(textureSize(upper,0).y))),0.,3.));
  if(q.y<490.) {
    ship.rgb*=1.+loose*gust*.085;
    float f=pennant(q,vec2(354,48),136.,.8)+pennant(q,vec2(175,229),75.,0.)
          +pennant(q,vec2(562,186),80.,.3)+pennant(q,vec2(702,410),55.,.5);
    ship=mix(ship,vec4(.74,.069,.013,1.),min(1.,f));
  }
  float light=.94+.05*sin(t*5.1)+.03*sin(t*12.);
  float lamps=halo((q-vec2(47,508))/29.)+halo((q-vec2(693,441))/34.)+
       halo((q-vec2(249,494))/17.)+.34*halo((q-vec2(488,514))/vec2(149.,54.));
  ship.rgb*=1.-effects.w*vec3(.26,.39,.15);
  ship.rgb+=amber*lamps*light*(.64+.58*effects.w);
  return ship;
}
vec3 over(vec3 c,vec4 front){return c*(1.-front.a)+front.rgb;}

// Project capillary ripples onto a plane receding from the camera. The two
// slopes displace the reflection ray independently, preserving vertical glints.
vec3 water(vec2 p,float bank,vec2 boat) {
  float t=time;
  // The wave field, shore and reflected view share a camera origin.
  float waterY=p.y+camera.w;
  float z=max(.13,(waterY-575.)/505.);
  vec2 r=vec2((p.x-.5*W)*.26/z,630./z);
  vec2 wind=vec2(.51,-1.28)*t;
  vec2 a=r*vec2(.011,.022);
  float swell=n(a*.35+wind*.16);
  float crosswind=n(a*.91-wind*.31+swell*1.72);
  float shortwave=n(a*vec2(2.9,3.9)+wind*1.03+crosswind*1.33);
  float fine=n(a*vec2(6.7,9.3)-wind*1.7+shortwave*.6);
  float slope=.73*(swell-.5)+.52*(crosswind-.5)+.39*(shortwave-.5)+.17*(fine-.5);
  float d=p.y-bank;
  float level=mix(bank,694.-camera.w,smoothstep(0.,92.,d));
  float chop=(2.+sqrt(max(0.,d))*2.3);
  vec2 bump=vec2((shortwave+crosswind-1.)*chop,slope*chop*5.4);
  vec2 mirror=vec2(p.x,level-abs((p.y-level)*1.18-bump.y));
  mirror.x+=bump.x;
  vec3 refl=landscape(mirror);
  vec3 scattered=landscape(mirror+vec2(bump.x*.28,-8.-z*24.));
  refl=mix(refl,scattered,.19);
  float px=paintX(p.x);
  float sunlight=(1.-sun.y)*bell((px-1010.)/(178.+149.*z));
  float east=bell((px-2750.)/707.);
  float facing=sat(.42+slope*1.33);
  vec3 body=vec3(.002,.036,.087)+vec3(.004,.124,.17)*east;
  float reflectivity=clamp(.96-.51*z+slope*.45,.17,.95);
  vec3 c=mix(body*(.58+facing*.95),refl,reflectivity);
  c+=vec3(1.,.55,.16)*sunlight*(.04+.64*smoothstep(.15,.46,slope+.29*(fine-.5)))*(1.-effects.w*.56);
  c+=vec3(.15,.75,.86)*east*pow(facing,8.)*.36;
  float lace=bell((shortwave+.4*crosswind+.21*fine-.93)*19.);
  float rim=exp(-abs(d)*.077);
  c+=vec3(.08,.36,.4)*rim*(.21+lace);
  // Points in the hull and its reflection share the same roll and waterline.
  float dy=p.y-hull.y;
  if(abs(boat.x)<460. && dy>0.) {
    vec2 reflected=local(vec2(p.x+bump.x,hull.y-abs(dy*1.25-bump.y*.87*smoothstep(0.,63.,dy))));
    vec4 s=vessel(reflected);
    float mask=.87-.00134*dy;
    c=mix(c,over(c,s),mask);
    float light=bell((reflected.x-105.)/116.)+.8*bell((reflected.x+348.)/18.);
    c+=vec3(.77,.33,.04)*light*bell(dy/136.)*facing*facing;
  }
  // Blue plankton follow the wake, with the disturbed water streaming aft.
  float adv=boat.x-t*38.;
  float delta=boat.y-(boat.x+231.)*.078+8.*sin(adv*.021)+27.*(crosswind-.5);
  float wake=bell(delta/(10.+abs(boat.x+231.)*.033))*smoothstep(-282.,-185.,boat.x)*(1.-smoothstep(221.,795.,boat.x));
  float foam=bell((boat.y+slope*16.)/4.)*smoothstep(-266.,-197.,boat.x)*(1.-smoothstep(163.,241.,boat.x));
  c*=1.-.75*bell(boat.y/23.)*smoothstep(-310.,-200.,boat.x)*(1.-smoothstep(140.,282.,boat.x));
  c+=mix(vec3(.15,.32,.35),cyan,effects.y)*(.21+shortwave*.51+lace*.3)*(foam*.68+wake*.76);
  c+=vec3(.63,.98,1.)*(foam+wake)*smoothstep(.63,.79,fine);
  c+=effects.y*cyan*pow(sat(.23*swell+.38*shortwave+.48*fine),15.)*(.2+z)*.85;
  // A tide line breaks up around eddies. Only the displaced crests ignite.
  float bend=n(vec2(px*.003-.045*t,waterY*.004+t*.027));
  float path=930.+70.*sin(px*.0047+.11*t)+114.*(bend-.5);
  float lane=waterY-path+74.*(crosswind-.5)+43.*(swell-.5);
  float current=exp2(-abs(lane)*.058)+.35*exp2(-abs(lane+95.*(bend-.78))*.085);
  float spark=n(r*vec2(.19,.29)+wind*.51+shortwave*.71);
  c+=effects.y*cyan*current*(.34+effects.w*.79)*(.24+.84*lace+1.7*smoothstep(.75,.94,spark));
  return c;
}
void main(){
  vec2 p=vec2(uv.x*(W-gap)+step(.5,uv.x)*gap,(1.-uv.y)*1080.);
  float x=paintX(p.x);
  float bank=686.+texture(coast,vec2((x+128.)/4096.,.5)).r*127.-camera.w;
  vec2 b=local(p);
  vec3 c=p.y<bank ? landscape(p) : water(p,bank,b);
  if(abs(b.x)<403. && b.y<14.) {
    float ripple=1.7*sin(p.x*.052+time*2.)+1.1*sin(p.x*.193-time*3.8);
    vec4 ship=vessel(b);
    c=over(c,ship*(1.-smoothstep(ripple-1.,ripple+1.,p.y-hull.y)));
  }
  vec2 edge=uv-.5;
  c*=1.-.33*dot2(edge)-.26*smoothstep(.73,1.,1.-uv.y);
  c+=vec3(.005,.01,.021);
  c=pow(max(c,vec3(.0)),vec3(1.035,1.02,.99));
  frag=vec4(brightness*c+(grain(p)-.5)*.013,1.);
}`;
