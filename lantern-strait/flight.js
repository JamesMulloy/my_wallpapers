'use strict';

// Each swift banks around a tilted orbit. Project its shoulders, elbows
// and swept wingtips in the bird's local frame, including the folded upstroke.
function createFlight(gl,program,random) {
  const vertex=`#version 300 es
  layout(location=0) in vec2 p;
  layout(location=1) in vec2 coord;
  layout(location=2) in vec4 tint;
  uniform float width;
  out vec4 color;
  out vec2 uv;
  void main(){
    gl_Position=vec4(p/vec2(width,1080.)*2.-1.,0.,1.);
    uv=coord;color=tint;
  }`;
  const fragment=`#version 300 es
  precision highp float;
  in vec2 uv;
  in vec4 color;
  out vec4 frag;
  void main(){
    float r=dot(uv,uv);
    float intensity=.41*exp2(-r*5.)+.84*exp2(-r*96.);
    frag=vec4(color.rgb,color.a*min(intensity,1.));
  }`;
  const {p,u}=program(vertex,fragment);
  const vao=gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  const data=new Float32Array(8192*8);
  gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
  for(const [k,len,offset] of [[0,2,0],[1,2,8],[2,4,16]]) {
    gl.enableVertexAttribArray(k);
    gl.vertexAttribPointer(k,len,gl.FLOAT,false,32,offset);
  }
  gl.bindVertexArray(null);
  const {sin,cos,max,sqrt}=Math;
  const birds=Array.from({length:27},(_,i)=>({
    home:i<20?0:1, angle:random()*5.3, speed:.133+random()*.1,
    r:75+random()*213, rise:random()*94, wing:random()*6.28, size:3.8+random()**2*8.8
  }));
  const sparks=Array.from({length:545},()=>({
    u:random(),v:random(),size:random()**4,phase:random()*6.28,rate:.5+random()*.84
  }));
  let at;
  function point(x,y,s,t,c,a) {
    data[at++]=x;data[at++]=y;data[at++]=s;data[at++]=t;
    data[at++]=c[0];data[at++]=c[1];data[at++]=c[2];data[at++]=a;
  }
  function mote(x,y,r,c,a) {
    point(x-r,y-r,-1,-1,c,a);point(x+r,y-r,1,-1,c,a);point(x-r,y+r,-1,1,c,a);
    point(x-r,y+r,-1,1,c,a);point(x+r,y-r,1,-1,c,a);point(x+r,y+r,1,1,c,a);
  }
  const ink=[.017,.029,.049],gold=[1.,.51,.13],mist=[.28,.85,1.];
  return (t,w,field,dx,dy,s,late)=>{
    at=0;
    const X=x=>(.5+(x-1920.-dx*16)/field)*w;
    if(s.birds) for(const b of birds){
      const a=b.angle+t*b.speed, f=sin(a), z=cos(a);
      const x=X((b.home?2680:1015)+f*b.r)-dx*4*z;
      const y=(b.home?158:249)+b.r*.43*z+b.rise+19*sin(1.7*a+b.wing)-dy*9;
      const size=b.size*(1+z*.34)*Math.min(1,sqrt(w/3220));
      const stroke=t*(8+b.speed*9)+b.wing, glide=Math.max(0,sin(t*1.6+b.wing));
      const flap=.23+glide*.75*sin(stroke);
      const tip=flap*.87+.53*glide*sin(stroke-1.3);
      const bank=.24+.43*sin(a*.88+b.wing), pitch=.19*sin(a*2);
      // Orthographic projection of the flight axes.
      function v(forward,side,height) {
        const span=side*cos(bank)-height*sin(bank);
        const up=side*sin(bank)+height*cos(bank);
        point(x+size*(forward*z+span*f),y+size*(.29*(span*z-forward*f)-up+pitch*forward),0,0,ink,.89);
      }
      v(.57,0,0);v(-.48,-.14,0);v(-.47,.14,0);
      for(const sign of [-1,1]){
        const elbow=sign*(.5-.08*flap*flap), end=sign*(1.14-.17*tip*tip);
        v(.24,0,0);v(.13,elbow,flap*.53);v(-.35,0,0);
        v(.13,elbow,flap*.53);v(-.3,elbow,flap*.4);v(-.35,0,0);
        v(.13,elbow,flap*.53);v(-.58,end,tip);v(-.3,elbow,flap*.4);
        v(-.18,0,0);v(-.79,.22*sign,0);v(-.43,0,0);
      }
    }
    gl.useProgram(p);gl.bindVertexArray(vao);
    gl.uniform1f(u.width,w);
    gl.enable(gl.BLEND);
    function flush(blend){
      if(at===0)return;
      gl.bufferSubData(gl.ARRAY_BUFFER,0,data,0,at);
      gl.blendFunc(gl.SRC_ALPHA,blend);
      gl.drawArrays(gl.TRIANGLES,0,at/8);
      at=0;
    }
    flush(gl.ONE_MINUS_SRC_ALPHA);
    if(s.glow) for(const m of sparks) {
      const depth=m.size, a=m.phase+t*m.rate;
      const k=(m.v+t*m.rate*(.013+.014*depth))%1;
      const x=X(3840*m.u+23*sin(a*.51))-dx*depth*16;
      const y=700-k*620+12*cos(a*.36)-dy*(7+depth*12);
      const pulse=(.52+.47*sin(a*1.8))**2;
      const alpha=sin(k*3.14159)**.66*pulse*(.41+late*.39);
      mote(x,y,(3+depth*12)*Math.min(1,w/2300),m.u<.5?gold:mist,alpha);
    }
    flush(gl.ONE);
    gl.disable(gl.BLEND);gl.bindVertexArray(null);
  };
}
