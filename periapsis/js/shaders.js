'use strict';

// World units are pixels at 1080p. The camera can expose two disjoint
// rectangles from this same field without changing any simulation inputs.
const vertex = `#version 300 es
layout(location=0) in vec4 rect;
layout(location=1) in vec4 params;
layout(location=2) in vec4 tint;
uniform vec4 camera;
uniform vec3 moon;
uniform vec2 drift;
uniform float t, extent;
out vec2 uv;
out vec2 world;
flat out vec3 fx;
flat out vec4 color;
void main() {
  uv = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vec4 box=rect;
  float angle=params.x;
  fx=params.yzw;
  color=tint;
  if (fx.x==0.) {
    box=vec4(extent*.5,camera.w*.5,extent+2.,camera.w+2.);
  } else if (fx.x<0.) {
    bool grit=fx.x==-1.;
    float speed=params.w, phaseOrSpin=tint.r;
    float margin=grit ? 90. : 110.;
    float span=extent+2.*margin;
    box.x=fract(rect.x+t*speed/span)*span-margin-drift.x*(grit ? .45 : .55);
    box.y=moon.y+.55*moon.z-(box.x-moon.x)*.225+rect.y-drift.y*(grit ? .2 : .3);
    if (grit || rect.w<5.) {
      fx.x=4.;
      if (!grit) box.z=rect.w;
      color=vec4(1.,.92,.8,grit ? .32+.19*sin(t*.74+phaseOrSpin) : tint.a*.32);
    } else {
      fx.x=2.;
      angle+=sin(t*phaseOrSpin)*.78;
      float shade=.45+.51*min(1.,abs(box.x-moon.x)/moon.z);
      color=vec4(shade,shade,.92,tint.a);
    }
  }
  vec2 p = (uv - .5) * box.zw;
  float c = cos(angle), s = sin(angle);
  world = box.xy + mat2(c,s,-s,c)*p;
  gl_Position = vec4((world-camera.xy)/camera.zw * vec2(2.,-2.) + vec2(-1.,1.),0.,1.);
}`;

const fragment = `#version 300 es
precision highp float;
in vec2 uv;
in vec2 world;
flat in vec3 fx;
flat in vec4 color;
out vec4 frag;
uniform float t;
uniform sampler2D sky, hull, basalt, field;
uniform vec3 moon;
uniform vec2 sun;
uniform float exposure;
uniform vec2 drift;
uniform float extent;

float sat(float x) { return clamp(x,0.,1.); }
float noise(vec2 p) { return textureLod(field,p/256.,0.).r; }
float grain(vec2 p) { return fract(52.982 * fract(dot(p,vec2(.06711056,.00583715))))-.5; }
const vec3 amber = vec3(1.,.365,.088);
const vec3 gold = vec3(1.,.715,.348);
const vec3 ivory = vec3(1.,.947,.79);

vec3 planet(vec3 bg, vec2 q) {
  float r = length(q);
  float edge = r-1.;
  vec2 n = q/max(.0001,r);
  float facing = dot(sun,n);
  float facing01 = .5 + .5*facing;
  float incidence = facing01*facing01*facing01*(.38+.62*exposure);
  float rim = abs(edge);
  float aa = .65/moon.z;
  float occlusion = 1.-smoothstep(-aa,aa,edge);
  // The corona stretches out along radial magnetic streamers. Sampling in
  // turns keeps both sides of the polar seam on identical noise texels.
  if (edge > -aa) {
    float angle = atan(n.y,n.x);
    vec2 polar = vec2(angle*40.743665, edge*4.-t*.092);
    float arc = noise(n*7.+vec2(t*.081,edge*2.));
    polar.x += arc*edge*3.;
    float plume = .46*arc + .34*noise(polar) + .2*noise(polar*vec2(4.,2.));
    float ray = max(0.,plume-.22);
    float falloff = exp2(-max(0.,edge)*(6.6-3.7*ray));
    bg += amber * (.12+incidence*1.2) * falloff * (.27+ray*ray*2.6);
    bg += vec3(.43,.118,.035)*facing01*(.54+.46*exposure)*exp2(-max(0.,edge)*1.84);
  }
  vec3 col=bg;
  // Earthshine grazes the cold side of the occulting body.
  if (edge < aa) {
    float terminator = sqrt(max(0.,1.-r*r));
    vec2 stone = q*8. + terminator*vec2(3.,-1.) + vec2(.014*t,0.);
    stone += noise(stone*1.4)*1.6;
    float albedo = noise(stone)*.49 + noise(stone*4.)*.28 + noise(stone*17.)*.23;
    vec3 night = vec3(.015,.019,.036) + vec3(.029,.072,.114)
               * (1.-facing01)*(.06 + 2.9*albedo*albedo)*exp2(-rim*3.9);
    night += amber * (.09+albedo*.1)*incidence*exp2(-rim*7.);
    col=mix(bg,night,occlusion);
  }
  if (edge > -aa && edge < max(.75,aa+.04)) {
    float whorls = noise(n*46.+vec2(t*.14,edge*48.));
    float plasma = noise(n*154.+whorls*2.3+vec2(edge*60.,-t*.26));
    float flame = max(0.,whorls+plasma*.6-.43);
    float width = (.002+.024*incidence*incidence)*(.77+.56*flame);
    col += (1.-occlusion)*gold*(.22+1.3*incidence)*exp2(-max(0.,edge-width)*110.);
    col += (1.-occlusion)*amber*flame*incidence*exp2(-max(0.,edge-width)*36.);
    col += ivory*(1.-smoothstep(width-aa,width+aa,edge))*(1.-occlusion)*(.22+1.6*incidence);
  }
  col += mix(vec3(.15,.35,.52),gold,facing01)*(.37+.8*incidence)*exp2(-rim*210.);
  col += amber*(.035+.3*incidence)*exp2(-rim*23.);
  return col;
}

vec3 rings(vec3 col, vec2 q) {
  // A nearly edge-on orbital plane, with the far arc hidden by the moon.
  vec2 p = mat2(.967,.255,-.255,.967)*q;
  p.y /= .19;
  float a = length(p);
  float footprint = fwidth(a);
  if (a<1.24 || a>4.32 || (p.y<0. && length(q)<1.)) return col;
  float d = noise(vec2(a*24.,1.))*.49 + .255
          + (noise(vec2(a*66.,2.))-.5)*.31*(1.-smoothstep(.006,.025,footprint))
          + (noise(vec2(a*151.,3.))-.5)*.2*(1.-smoothstep(.002,.009,footprint));
  float belt = smoothstep(1.32,2.13,a)*(1.-smoothstep(2.2,2.42,a))*.57
             + smoothstep(2.38,2.41,a)*(1.-smoothstep(2.58,2.62,a))
             + smoothstep(2.66,2.67,a)*(1.-smoothstep(2.95,3.15,a))*.54
             + smoothstep(3.03,3.08,a)*(1.-smoothstep(3.1,4.3,a))*.14;
  belt *= .33+.72*d;
  belt += .56*exp2(-abs(a-3.19)*160.) + .35*exp2(-abs(a-1.83)*114.);
  float light = smoothstep(-.8,1.9,p.x)*(.64+.36*exposure);
  vec3 dust = mix(vec3(.22,.21,.24),vec3(.98,.61,.32),light);
  dust += (.28*d+.12)*light;
  float transit = smoothstep(-1.9,1.3,p.y);
  return mix(col,dust,sat(belt*(.41+.43*transit)));
}

vec3 backdrop() {
  vec2 st = (world-vec2(extent*.5,436.)+drift*.11) / vec2(max(4050.,extent+100.),1350.)+.5;
  vec3 col = texture(sky,st).rgb;
  // Preserve dark sky between the two sources of light.
  vec2 q = (world-moon.xy)/moon.z;
  if (abs(q.x)<5.) {
    col = mix(planet(col,q),col,smoothstep(3.5,5.,abs(q.x)));
    col = rings(col,q);
  }
  vec2 delta = world - (moon.xy+sun*moon.z*(.998+.02*exposure));
  float d = length(delta);
  vec3 glare = amber*.55*exp2(-d*.009) + gold*.97*exp2(-d*.028) + ivory*2.*exp2(-d*.095);
  glare += vec3(1.,.68,.37)*.48*exp2(-abs(delta.y)*.47-abs(delta.x)*.0048);
  glare += vec3(.82,.36,.14)*.26*exp2(-abs(delta.y)*.062-abs(delta.x)*.003);
  col += glare*(.035+.965*exposure);
  col *= 1.-.34*smoothstep(870.,1130.,world.y);
  return col + grain(gl_FragCoord.xy)*.011;
}

// Thin shells of accelerated gas with a hot throat. Each nozzle has its
// own phase and elliptical aperture in the ship's local coordinates.
vec3 exhaust(vec2 p) {
  float x = p.x, y = abs(p.y);
  float r = length(p);
  float u = max(0.,x);
  float wave = noise(vec2(6.*x-t*5.,p.y*7.+fx.y));
  float cone = y/(.69+.09*sqrt(u)+.04*wave);
  float taper = exp2(-u*.54);
  float inside = smoothstep(-.84,.25,x);
  float gas = (1.-smoothstep(.14,1.12,cone)) * inside * taper;
  float shell = exp2(-abs(cone-.86)*11.)*taper*taper*inside;
  vec3 c = vec3(.13,.46,.87)*(gas*(.66+.29*wave)+shell*.43);
  c += vec3(.21,.53,.95) * exp2(-r*1.85);
  c += vec3(.74,.89,1.) * (1.-smoothstep(.36,.84,r));
  c += vec3(.34,.68,.98) * exp2(-abs(r-.88)*38.);
  c += vec3(.47,.71,1.) * gas*gas*1.35;
  c += vec3(.27,.48,.77) * exp2(-y*38.-abs(x)*.48)*.45;
  return c * (1.-smoothstep(1.9,2.99,y)) * smoothstep(-4.,-2.,x) * (1.-smoothstep(8.,12.,x));
}

void main() {
  int kind = int(fx.x);
  vec2 p = uv*2.-1.;
  if (kind == 0) {
    frag = vec4(backdrop(),1.);
  } else if (kind == 1) {
    vec4 paint = texture(hull,uv);
    vec3 rgb = paint.rgb*vec3(1.,.95,.91) + paint.a*vec3(0.,.012,.04);
    // Preserve the blue bounce and emissive glass as direct sunlight fades.
    float lit = smoothstep(.14,.75,paint.r) * (1.-smoothstep(.73,.91,paint.g));
    float streak = exp2(-abs(uv.x+.21*uv.y-.46-.5*sun.y)*18.);
    rgb *= 1.-vec3(.39,.29,.085)*lit*(1.-exposure);
    rgb += vec3(.14,.088,.035)*lit*exposure*streak;
    frag = vec4(rgb,paint.a)*color.a;
  } else if (kind == 2) {
    vec2 cell = vec2(mod(fx.y,3.),floor(fx.y/3.));
    vec4 rock = texture(basalt,(cell+uv)/vec2(3.,2.));
    float distanceToSun = length(world-moon.xy-sun*moon.z*1.018);
    float veil = exposure*(1.-smoothstep(14.,79.,distanceToSun));
    vec3 shade = mix(vec3(.66,.76,.96),vec3(1.),exposure);
    frag = vec4(rock.rgb*color.rgb*shade,rock.a)*(color.a*(1.-veil));
  } else if (kind == 3) {
    frag = vec4(exhaust(vec2(uv.x*16.-4.,p.y*3.))*color.a,0.);
  } else {
    float g = max(0.,1.-dot(p,p));
    frag = vec4(color.rgb*color.a*g*g*g,0.);
  }
}`;
