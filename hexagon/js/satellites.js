'use strict';

// Each moon is shaded only inside its own quad. Its halo is premultiplied.
const moonVertex=`#version 300 es
uniform vec4 bodies[18];
uniform vec2 size;
uniform float offset;
out vec2 p;
flat out int id;
flat out float radius;
void main(){
  id=gl_InstanceID;
  vec4 body=bodies[id];
  radius=body.z;
  p=(vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.)*1.65;
  gl_Position=vec4((body.xy+p*radius-vec2(offset,0.))/size*2.-1.,0.,1.);
}`;

const moonFragment=`#version 300 es
precision highp float;
precision highp int;
uniform sampler2D rhea;
uniform float pixel,clock,exposure;
in vec2 p;
flat in int id;
flat in float radius;
out vec4 color;
const float TAU=6.2831853;
const vec3 sun=vec3(.976,.205,.072);

void main(){
  float k=float(id);
  float d=length(p);
  float px=pixel/radius;
  vec3 n=vec3(p,sqrt(max(0.,1.-d*d)));
  float mu=dot(n,sun);
  float limb=max(0.,dot(p,sun.xy));
  vec3 surface,halo=vec3(0.);
  if(id==0){
    // Sunlight scattered by Titan's high haze, with a narrow blue outer limb.
    float direct=pow(.5*(mu+.055+sqrt((mu+.055)*(mu+.055)+.039)),.68);
    vec3 haze=vec3(.92,.655,.333)*(.94+.04*n.y);
    surface=haze*direct+vec3(.012,.013,.016);
    surface+=vec3(.194,.235,.269)*pow(1.-n.z,2.6)*(.29+limb);
    halo=vec3(.154,.245,.363)*exp(-max(0.,d-1.)*31.)*(.17+limb);
  }else{
    vec2 uv=vec2(.175*k+atan(n.x,n.z+.0001)/TAU+.00035*clock,.5-asin(clamp(n.y,-1.,1.))/3.141593);
    float lod=clamp(log2(px*185.),1.,6.);
    float albedo=textureLod(rhea,uv,lod).g;
    float lit=pow(max(0.,mu+.035),.61);
    surface=(.47+albedo)*vec3(.952,.985,1.)*lit+vec3(.009,.013,.021);
  }
  float a=1.-smoothstep(1.-px*.78,1.+px*.78,d);
  color=vec4((surface*a+halo*(1.-a))*exposure,a);
}`;

// Enceladus is shaded in the main pass. Here are Titan, Rhea, Dione,
// Tethys, Iapetus, Mimas and the twelve more distant points.
const composition=[
  [.373,.497,33, .193,.625,28], [.924,.381,15, .943,.428,11],
  [.451,.734,8, .283,.847,7], [.553,.29,5], [.254,.892,4.3], [.863,.861,3.8],
  [.119,.856,1.7], [.314,.183,1.5], [.273,.516,2.3], [.416,.632,1.9],
  [.547,.895,1.4], [.594,.343,1.1], [.479,.177,1.4], [.085,.713,1.5],
  [.841,.129,1.2], [.967,.588,2.1], [.363,.634,1.4], [.377,.165,1.1]
];

function createSatellites(gl){
  const program=compileProgram(gl,moonVertex,moonFragment);
  const loc=k=>gl.getUniformLocation(program,k);
  const bodies=loc('bodies[0]'),size=loc('size'),offset=loc('offset');
  const clock=loc('clock'),pixel=loc('pixel'),exposure=loc('exposure');
  gl.uniform1i(loc('rhea'),5);
  const positions=new Float32Array(4*composition.length);
  return (t,v,s,f)=>{
    if(!s.moons)return;
    gl.useProgram(program);
    gl.uniform2f(size,v.w,v.h);
    gl.uniform1f(pixel,v.h/gl.drawingBufferHeight);
    gl.uniform1f(clock,t);
    gl.uniform1f(exposure,s.brightness*.01);
    const count=s.minor?18:6;
    for(let i=0;i<count;i++){
      const [x,y,r,u=x,a=y,b=r*.7]=composition[i];
      const amount=f.wide;
      const cx=(u+(x-u)*amount)*f.w;
      const cy=(a+(y-a)*amount)*1080;
      const radius=(b+(r-b)*amount)*(1-.48*f.narrow);
      const depth=(i<2?1.48:.93)*(1-.69*f.narrow);
      const phase=t*(.012+.00082*i);
      positions[i*4]=cx+depth*(f.dx+19*Math.sin(phase+i*2.3));
      positions[i*4+1]=cy+depth*(f.dy+10*Math.sin(.77*phase+i*.8));
      positions[i*4+2]=radius;
    }
    gl.uniform4fv(bodies,positions);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    acrossBezel(gl,v,offset,()=>gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,count));
    gl.disable(gl.BLEND);
  };
}

function acrossBezel(gl,v,offset,paint){
  gl.uniform1f(offset,0);
  if(!v.gap){paint();return;}
  const half=Math.floor(gl.drawingBufferWidth/2);
  gl.enable(gl.SCISSOR_TEST);
  gl.scissor(0,0,half,gl.drawingBufferHeight);
  paint();
  gl.uniform1f(offset,v.gap);
  gl.scissor(half,0,gl.drawingBufferWidth-half,gl.drawingBufferHeight);
  paint();
  gl.disable(gl.SCISSOR_TEST);
}
