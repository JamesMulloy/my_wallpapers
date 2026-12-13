'use strict';

// The visible belt is sampled in three size ranges. Angular velocity falls
// with orbital radius. The near arc resolves into tumbling, faceted ice.
const beltVertex=`#version 300 es
layout(location=0) in vec3 vertex;
layout(location=1) in vec4 orbit;
uniform vec2 size;
uniform vec3 globe;
uniform float clock,offset,pixel;
uniform bool grit;
out vec3 point,body;
out vec2 uv;
flat out float alpha,eclipse;
mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float rand(vec3 p){
  p=fract(p*.1031);
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
void main(){
  float r=orbit.x,seed=orbit.w;
  float angle=orbit.y+clock*.014/(r*sqrt(r));
  vec2 u=vec2(cos(angle),sin(angle));
  float nearSide=smoothstep(.04,.954,-u.y+.34*u.x);
  r*=.977;
  float radius=globe.z*orbit.z*mix(.17,1.,nearSide)*(grit ? 1.0 : .68);
  vec2 xy=turn(.2738)*(u*vec2(1.,.78944))*r;
  vec3 position=vec3(xy,-.6138*r*u.y);
  vec3 sun=vec3(.976,.205,.072);
  eclipse=smoothstep(.915,1.035,length(position-min(0.,dot(position,sun))*sun));
  // Hide particles behind Saturn and bring the nearer stones into focus.
  float visible=u.y>0.?smoothstep(.988,1.017,length((xy-vec2(-.021,.1))/vec2(1.,.96))):1.;
  vec2 pos=globe.xy+xy*globe.z;
  if(grit){
    uv=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
    pos+=uv*max(pixel*1.05,radius*1.58);
    alpha=visible*min(.89,radius/pixel)*(.37+.52*nearSide);
    point=body=vec3(0.);
  }else{
    vec3 v=vertex;
    float shape=rand(v*8.23+seed*53.);
    v*=.77+.55*shape;
    v.y*=.58+.32*fract(seed*41.);
    v.x*=1.+.28*fract(seed*78.);
    body=v;
    v.xz=turn(seed*18.+clock*(.016+.039*seed))*v.xz;
    v.xy=turn(seed*26.-clock*.028)*v.xy;
    point=v;
    pos+=v.xy*radius;
    uv=vec2(seed);
    alpha=visible*smoothstep(.48,2.55,radius/pixel)*mix(.36,.99,nearSide);
  }
  gl_Position=vec4((pos-vec2(offset,0.))/size*2.-1.,0.,1.);
}`;

const beltFragment=`#version 300 es
precision highp float;
in vec3 point,body;
in vec2 uv;
flat in float alpha,eclipse;
uniform float exposure;
uniform bool grit;
uniform sampler2D stone;
out vec4 color;
void main(){
  if(grit){
    float a=alpha*(1.-smoothstep(.07,1.,length(uv)));
    color=vec4(vec3(.894,.891,.865)*(.61+.29*uv.x+.11*uv.y)*eclipse*exposure,a);
  }else{
    vec3 normal=normalize(cross(dFdx(point),dFdy(point)));
    vec3 n=normalize(mix(normal,normalize(point),.42));
    vec2 st=.08*(body.xy+vec2(.39,.82)*body.z)+uv;
    float textureValue=texture(stone,st).g;
    float relief=textureValue-texture(stone,st,1.75).g;
    float lit=dot(n,vec3(.964,.221,.09))+relief*1.8;
    float back=max(0.,dot(n,vec3(.46,.8,-.13)));
    vec3 key=vec3(1.014,.977,.923)*pow(max(0.,lit),.78);
    vec3 fill=vec3(.019,.029,.048)+vec3(.125,.146,.162)*back;
    color=vec4((key+fill)*(.281+textureValue+relief)*exposure*mix(.14,1.,eclipse),alpha);
  }
}`;

// Subdivide an octahedron twice, welding edge midpoints. Vertex displacement
// is deterministic per stone, so neighboring faces always share their edges.
function iceMesh(){
  const verts=[[1,0,0],[0,1,0],[-1,0,0],[0,-1,0],[0,0,1],[0,0,-1]];
  let triangles=[];
  for(let i=0;i<4;i++) triangles.push([i,(i+1)%4,4],[(i+1)%4,i,5]);
  const cache=new Map();
  function mid(a,b){
    const key=Math.min(a,b)*256+Math.max(a,b);
    if(!cache.has(key)){
      const p=verts[a].map((v,i)=>v+verts[b][i]);
      const len=Math.hypot(...p);
      cache.set(key,verts.push(p.map(v=>v/len))-1);
    }
    return cache.get(key);
  }
  for(let level=0;level<2;level++){
    triangles=triangles.flatMap(([a,b,c])=>{
      const d=mid(a,b),e=mid(b,c),f=mid(a,c);
      return [[a,d,f],[d,b,e],[e,c,f],[d,e,f]];
    });
  }
  return {vertices:new Float32Array(verts.flat()),indices:new Uint16Array(triangles.flat())};
}

function createBelt(gl,rand){
  const program=compileProgram(gl,beltVertex,beltFragment);
  const loc=k=>gl.getUniformLocation(program,k);
  const globe=loc('globe'),clock=loc('clock'),offset=loc('offset'),pixel=loc('pixel');
  const size=loc('size'),grit=loc('grit'),exposure=loc('exposure');
  gl.uniform1i(loc('stone'),5);
  function buffer(target,data){
    gl.bindBuffer(target,gl.createBuffer());
    gl.bufferData(target,data,gl.STATIC_DRAW);
  }
  const mesh=iceMesh();
  function swarm(fine,count){
    const vao=gl.createVertexArray();
    gl.bindVertexArray(vao);
    const data=new Float32Array(count*4);
    for(let i=0;i<count;i++){
      const lane=rand();
      let r=lane<.16?1.49:lane<.42?1.965:lane<.7?2.292:2.338;
      r+=(rand()-.5)*(fine?.073:.15);
      if(!fine && lane>.7)r+=.216*rand();
      const angle=rand()*Math.PI*2;
      const scale=fine?.001+rand()**4*.0036:.006+rand()**3*.013;
      data.set([r,angle,scale,rand()],i*4);
    }
    if(!fine){
      // Loose families with a larger parent and a trailing scatter of chips.
      let slot=0;
      for(const [phase,r,diameter] of [
        [3.39,2.396,.029],[3.68,2.32,.026],[3.89,2.377,.031],
        [4.17,2.22,.018],[4.61,2.36,.034],[5.12,2.433,.056],
        [5.67,2.365,.035],[.28,2.32,.043],[.76,2.415,.037],
        [1.12,2.268,.021],[1.91,2.412,.045],[2.47,2.29,.035],[2.98,2.384,.019]
      ]){
        data.set([r,phase,diameter,rand()],4*slot++);
        for(let j=0;j<8;j++){
          const delta=(.033+rand()*.15)*(j<2?-1:1);
          const scale=diameter*(.075+.54*rand()**3);
          data.set([r+.19*(rand()-.5),phase+delta,scale,rand()],4*slot++);
        }
      }
      buffer(gl.ARRAY_BUFFER,mesh.vertices);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
      buffer(gl.ELEMENT_ARRAY_BUFFER,mesh.indices);
    }
    buffer(gl.ARRAY_BUFFER,data);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1,4,gl.FLOAT,false,0,0);
    gl.vertexAttribDivisor(1,1);
    gl.bindVertexArray(null);
    return {vao,count};
  }
  const specks=swarm(true,2850),rocks=swarm(false,260);
  return (t,v,s,f)=>{
    if(!s.rocks)return;
    gl.useProgram(program);
    gl.uniform2f(size,v.w,v.h);
    gl.uniform3f(globe,f.x,f.y,f.radius);
    gl.uniform1f(clock,t);
    gl.uniform1f(pixel,v.h/gl.drawingBufferHeight);
    gl.uniform1f(exposure,s.brightness*.01);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    acrossBezel(gl,v,offset,()=>{
      gl.uniform1i(grit,1);
      gl.bindVertexArray(specks.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,specks.count);
      gl.enable(gl.CULL_FACE);
      gl.uniform1i(grit,0);
      gl.bindVertexArray(rocks.vao);
      gl.drawElementsInstanced(gl.TRIANGLES,mesh.indices.length,gl.UNSIGNED_SHORT,0,rocks.count);
      gl.disable(gl.CULL_FACE);
    });
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
  };
}
