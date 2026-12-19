'use strict';

function createRenderer(gl) {
  function program(src){
   let p=gl.createProgram()
   for(let [type,s] of [[gl.VERTEX_SHADER,'#version 300 es\nvoid main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}'],[gl.FRAGMENT_SHADER,src]]){
   let a=gl.createShader(type);gl.shaderSource(a,s);gl.compileShader(a);if(!gl.getShaderParameter(a,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(a));gl.attachShader(p,a)
   }
   gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p
  }
  const scene=program(`#version 300 es
  precision highp float;
  precision highp sampler2D;
  out vec4 color;
  uniform vec2 size;
  uniform float time;
  uniform sampler2D cuts;
  #define PI 3.14159265
  float sq(float x){return x*x;}
  float sat(float x){return clamp(x,0.,1.);}
  float hash(vec2 p){
   vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);
  }
  float noise(vec2 p){
   vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
   return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
  float fb(vec2 p){
   float v=0.,a=.51;for(int i=0;i<7;i++){v+=a*noise(p);a*=.51;p=mat2(1.68,1.22,-1.22,1.68)*p+8.5;}return v;
  }
  mat2 rot(float x){return mat2(cos(x),sin(x),-sin(x),cos(x));}
  vec3 rainbow(float x){return .55+.45*cos(x*6.28+vec3(0,4.22,2.1));}
  vec3 star(vec2 p,float s){
   vec2 a=floor(p*s);float h=hash(a+66.);vec2 q=fract(p*s)-.16-.68*vec2(hash(a),hash(a+1.71));
   return vec3(.48,.78,1.)*smoothstep(.84,1.,h)*exp(-dot(q,q)*240.)*(.66+.34*sin(66.*h+time));
  }
  float beam(vec2 p){
   return p.x+.44*p.y-.08*sin(3.*p.x);
  }
  vec3 caustic(vec2 p,float blur){
   float w=beam(p)+.009*sin(.18*time);
   vec3 col=vec3(0);
   for(int j=0;j<2;j++){
   float a=j==0?w+.49:w-.40;
   if(abs(a)>.61)continue;
   float k=j==0?1.:-1.;
   col+=pow(rainbow(1.52+k*a*2.73),vec3(2.))*exp(-sq(a/(.17+blur)))*.35;
   for(int i=0;i<5;i++){
   float f=float(i);float d=a+k*(.103+.043*sin(f*7.3)-.051*f)+.013*f*p.y;
   col+=pow(rainbow(1.52+k*a*2.76+.027*f),vec3(2.))*exp(-sq(d/(blur+.004+.003*f)))*(.47-.06*f);
   }
   }
   return col;
  }
  vec3 landscape(vec2 p){
   float h=p.y+.256;
   float x=p.x;
   float g=exp(-sq((x-.07)*.88));
   if(h<-.038){
   float depth=-h-.038;
   float u=x/(depth+.025);
   float n=fb(vec2(u*.23,1./(depth+.025)*1.5));
   vec3 light=caustic(p,.005);
   for(int i=6;i>=0;i--){
   float j=float(i);
   float r=.017*pow(1.53,j);
   float t=x*(6.-.61*j)+j*10.+.28*sin(x*4.+j);
   float dune=r*(.92+.31*sin(t)+.14*sin(2.8*t+j)+.15*(noise(vec2(6.*t,j))-.5));
   if(depth>dune){
   float slope=.5+.5*sin(t+1.2);
   float face=sat(.38+.68*cos(t+.8)+.2*cos(t*2.8));
   float rim=exp(-abs(depth-dune)/(.001+r*.04));
   float ss=exp(-(depth-dune)*4./r);
   vec3 sand=mix(vec3(.003,.006,.016),vec3(.028,.074,.123),exp(-j*.62));
   sand*=.32+face*.8+ss*(face+.22)+rim;
   sand+=light*(.05+.74*face)*(.18+ss*.9+rim*.67)*exp(-depth*8.);
   sand+=vec3(.044,.033,.03)*g*(ss+rim)*exp(-j*.69);
   return sand*(.49+n*.94);
   }
   }
   }
   float m=sat(h*1.44);
   vec3 sky=mix(vec3(.031,.119,.205),vec3(.001,.004,.013),1.-exp(-5.*m));
   sky+=vec3(.345,.133,.052)*g*exp(-abs(h)*11.);
   sky+=vec3(.70,.224,.05)*g*exp(-abs(h)*51.);
   vec2 q=vec2(x*.86,h*5.-.45*sin(x*2.3)+.07*time*.05);
   float veil=fb(q*2.1);
   sky+=vec3(.034,.06,.104)*pow(veil,4.)*(.5+g)*smoothstep(.0,.21,h);
   sky+=vec3(.08,.048,.045)*pow(fb(q*vec2(2.,8.)+veil),5.)*exp(-abs(h)*6.);
   sky+=(star(p,77.)*.69+star(p,168.)*.27)*smoothstep(.08,.51,h);
   sky+=caustic(p,.035)*.19*exp(-abs(h)*5.);
   vec3 c=sky;
   if(h>.16)return sky;
   for(int i=4;i>=0;i--){
   float j=float(i);
   float z=fb(vec2(x*(2.2+j*1.4),j*19.7));
   float ridge=(z-.48)*(.17-.016*j)+.054*(1.-g)-.013*j-.012;
   ridge+=.008*(fb(vec2(96.*x,j))-.4);
   if(h<ridge){
   c=sky*(.54-.104*j)*exp(-max(0.,ridge-h)*6.)+vec3(.001,.006,.013);
   c+=caustic(p,.013)*(.05+.16*sat(35.*(ridge-h)));
   break;
   }
   }
   return c;
  }
  vec3 env(vec3 d){
   float y=d.y+.065+.012*sin(13.*d.x+5.*d.z)+.0012*sin(59.*d.x);
   vec3 c=mix(vec3(.002,.005,.012),vec3(.089,.238,.47),exp(-abs(y)*4.4));
   if(y<0.) c*=.10+.52*exp(40.*y);
   c+=vec3(4.5,2.7,1.3)*exp(-abs(y)*153.)*smoothstep(-.8,.7,d.z);
   c+=vec3(.065,.105,.18)*smoothstep(.4,.85,d.y);
   vec3 l=normalize(vec3(.62,.29,-.81));
   c+=vec3(1,.91,.75)*(.021/(.00065+1.-dot(d,l))+19.*pow(max(0.,dot(d,l)),4100.));
   c+=vec3(.25,.85,1.)*11.*exp(-sq((d.y-.53*d.x-.35)*34.))*smoothstep(.37,.75,d.z);
   c+=vec3(.62,.8,1.)*18.*exp(-sq((d.x+.73)*100.))*smoothstep(.15,.44,d.y);
   c+=vec3(.82,.88,1.)*9.*exp(-sq((d.y+.61+.22*d.z)*90.))*smoothstep(-.15,.5,d.x);
   return c;
  }
  vec4 plane(int id,int i){return texelFetch(cuts,ivec2(i,id),0);}
  float leave(vec3 o,vec3 d,int id,out vec3 norm){
   float b=dot(o,d);
   float t=-b+sqrt(max(.0,b*b+1.-dot(o,o)));
   norm=o+t*d;
   for(int i=1;i<40;i++){
   vec4 p=plane(id,i);if(p.w>10.)break;
   float s=dot(d,p.xyz);
   if(s>.00001){
   float h=(p.w-dot(o,p.xyz))/s;
   if(h<t){norm=p.xyz;t=h;}
   }
   }
   return t;
  }
  vec3 inside(vec3 o,vec3 d,int id,float eta){
   vec3 c=vec3(0),w=vec3(1);
   for(int i=0;i<6;i++){
   vec3 n;float t=leave(o,d,id,n);
   o+=d*t;n=normalize(n);
   w*=exp(-vec3(1.24,.85,.55)*max(.0,t));
   vec3 e=refract(d,-n,eta);
   if(dot(e,e)>.1){
   float f=.05+.95*pow(1.-sat(dot(n,e)),5.);
   c+=w*(1.-f)*env(e);w*=f;
   if(max(w.x,max(w.y,w.z))<.014)break;
   }
   d=reflect(d,n);o-=.00002*n;
   }
   return c;
  }
  vec3 moon(vec2 uv,vec3 bg,bool left){
   float f=left?1.:-1.;
   vec3 o=vec3(uv*f,-2.),d=vec3(0,0,1);
   o.y*=f;
   float spin=(left?-.39:.44)+sin(.11*time)*.043;
   mat2 a=rot(left?.51:.53),b=rot(spin);
   o.xy=a*o.xy;o.xz=b*o.xz;d.xz=b*d.xz;
   float best=10.,edge=0.;vec3 n;int id=-1;
   for(int j=0;j<26;j++){
   int k=j+(left?0:26);
   vec4 data=plane(k,0);if(data.w>10.)break;
   vec3 r=o-data.xyz;
   vec3 low=plane(k,38).xyz,high=plane(k,39).xyz;
   if(r.y<low.y||r.y>high.y)continue;
   vec2 axis=vec2(d.z,-d.x);
   if(abs(dot(2.*r.xz-low.xz-high.xz,axis))>dot(high.xz-low.xz,abs(axis)))continue;
   float zz=dot(r,d),disc=zz*zz+1.-dot(r,r);
   if(disc<0.)continue;
   float t=-zz-sqrt(disc),end=-zz+sqrt(disc),near=2.;
   vec3 nn=r+t*d;
   for(int i=1;i<40;i++){
   vec4 p=plane(k,i);if(p.w>10.)break;
   float s=dot(d,p.xyz),h=p.w-dot(r,p.xyz);
   float hit=h/s;
   if(s<0.){
   if(hit>t){near=(hit-t)*abs(s);nn=p.xyz;t=hit;}
   else near=min(near,(t-hit)*abs(s));
   }else end=min(end,hit);
   if(t>end)break;
   }
   if(t<end&&t<best){best=t;n=nn;id=k;edge=min(near,end-t);}
   }
   if(id<0)return bg;
   n=normalize(n);
   vec3 pos=o+best*d-plane(id,0).xyz;
   float fres=.042+.958*pow(1.-abs(dot(d,n)),5.);
   vec3 l=reflect(d,n);
   vec3 c=env(l)*fres;
   vec3 trans=vec3(0);
   for(int i=0;i<3;i++){
   float eta=1.47+.022*float(i);
   trans[i]=inside(pos-.00002*n,refract(d,n,1./eta),id,eta)[i];
   }
   c+=trans*(1.-fres)*.62;
   c+=vec3(.015,.074,.131)*pow(1.-abs(dot(n,d)),2.);
   c+=vec3(.55,.82,1.)*exp(-edge*280.)*(.29+4.4*pow(abs(n.y),4.));
   return c+bg*.055;
  }
  vec3 belt(vec2 p){
   vec3 v=vec3(0);
   float f=abs(p.x);
   float h=.112+p.x*.071-.13*p.x*p.x+.014*sin(2.*p.x+.2*time);
   vec2 q=vec2(p.x-.002*time,p.y-h);
   float w=abs(q.y);
   if(w>.29||f>1.22)return v;
   float mask=exp(-sq((f-.47)*4.4));
   v+=vec3(.19,.46,1.)*mask*(.02*exp(-sq(w*15.))+.024*exp(-sq(w*104.)));
   for(int i=0;i<5;i++){
   float fi=float(i),s=18.*exp2(fi*.87);
   vec2 u=q*s+fi*71.+vec2(.018*time*fi,0);
   vec2 id=floor(u);
   float k=hash(id),m=hash(id+.8);
   if(k>.78){
   vec2 d=(fract(u)-.26-.48*vec2(m,hash(id+7.)));
   d=rot(6.*k+.057*time)*d;
   float r=(.185-.10*m)*max(1.,s*.006);
   float a=max(abs(d.x)+.51*d.y,-d.y*1.35);
   float l=smoothstep(.8,.98,hash(id+1.));
   float b=exp(-sq((id.y-fi*71.+.5)/s/(.03+.012*fi)));
   if(a<r*.7){
   v+=(vec3(.25,.68,1.)+rainbow(m))*(l*1.3+.18+smoothstep(.55,.68,a/r)*.65)*(d.x<0.?.33:1.)*b*mask;
   }
   }
   }
   return v;
  }
  void main(){
   vec2 p=(gl_FragCoord.xy-size*.5)/size.y;
   vec3 c=landscape(p);
   bool left=p.x<0.;
   vec2 center=left?vec2(-.78,.104):vec2(.787,.071);
   center.y+=.004*sin(time*.15+(left?0.:2.));
   vec2 uv=(p-center)/(left?.323:.284);
   float r=length(uv);
   c+=belt(p);
   if(r<1.18)c=moon(uv,c,left);
   vec2 delta=p-center-(left?vec2(-.035,-.09):vec2(-.129,-.129));
   float sparkle=pow(.5+.5*cos((time-4.)*.68+(left?.0:.65)),8.);
   float flare=.0012/(.0004+length(delta))*exp(-length(delta)*16.)+
   .48*exp(-abs(delta.x)*18.-abs(delta.y)*720.)+.38*exp(-abs(delta.y)*60.-abs(delta.x)*690.);
   c+=sparkle*flare*vec3(.7,.92,1.);
   float halo=exp(-sq((abs(p.x)-.548)*8.)-sq((p.y+.04)*4.));
   c+=vec3(.003,.021,.052)*halo;
   c*=1.-.44*smoothstep(.76,2.,length(p*vec2(1,1.75)));
   color=vec4(pow(clamp(c/4.,0.,1.),vec3(.5)),1.);
  }
  `),display=program(`#version 300 es
  precision highp float;
  uniform sampler2D tex;uniform vec2 size;out vec4 frag;
  vec3 get(vec2 p,float lod){vec3 c=textureLod(tex,p,lod).rgb;return 4.*c*c;}
  void main(){
   vec2 p=gl_FragCoord.xy/size;
   vec3 col=get(p,0.);
   for(int i=2;i<8;i++){
   float l=float(i);
   vec3 a=vec3(0.);
   for(int j=0;j<3;j++){
   float t=float(j)*2.094395+l;
   a+=get(p+.71*exp2(l)*vec2(cos(t),sin(t))/size,l);
   }
   col+=max(vec3(.0),a/3.-.12)*.23;
   }
   col=clamp((col*(2.51*col+.03))/(col*(2.43*col+.59)+.14),0.,1.);
   float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
   frag=vec4(pow(col,vec3(.4545))+.012*(grain-.5),1.);
  }`)
  // Intersect each candidate face with the unit cube and the other half-spaces.
  // Retain only cuts that can actually touch a shard. Cache the resulting bounds
  // so that most view rays can skip the entire convex intersection.
  function packShard(planes, offset) {
    const lower = [1,1,1], upper = [-1,-1,-1];
    let count = 0;
    for (let axis = 0; axis < 3; axis++) {
      for (const sign of [-1,1]) {
        const face = [0,0,0,0,1];
        face[axis + 1] = sign;
        planes.push(face);
      }
    }
    for (const face of planes) {
      const [,x,y,z,w] = face;
      const length = Math.hypot(x,y);
      const u = length > 1e-8 ? [-y/length,x/length,0] : [1,0,0];
      const v = [-z*u[1],z*u[0],x*u[1]-y*u[0]];
      let polygon = [[-2,-2],[2,-2],[2,2],[-2,2]].map(([a,b]) =>
        u.map((s,k) => w*face[k+1] + a*s + b*v[k]));
      for (const p of planes) {
        if (face === p || !polygon.length) continue;
        const dist = q => q[0]*p[1]+q[1]*p[2]+q[2]*p[3]-p[4]-1e-7;
        let prev = polygon.at(-1), from = dist(prev);
        const next = [];
        for (const q of polygon) {
          const to = dist(q);
          if ((from < 0) !== (to < 0)) {
            const t = from/(from-to);
            next.push(q.map((s,k) => prev[k]+t*(s-prev[k])));
          }
          if (to <= 0) next.push(q);
          prev = q;
          from = to;
        }
        polygon = next;
      }
      if (!polygon.length) continue;
      if (face[0] > 0) data.set(face.slice(1),offset+4*(++count));
      for (const q of polygon) {
        for (let k = 0; k < 3; k++) {
          lower[k] = Math.min(lower[k], q[k]-.0002);
          upper[k] = Math.max(upper[k], q[k]+.0002);
        }
      }
    }
    data.set(lower,offset+38*4);
    data.set(upper,offset+39*4);
  }
  let seed=334
  function rnd(){seed=(seed*16807)%2147483647;return seed/2147483647}
  const data=new Float32Array(52*40*4).fill(99)
  for(let side=0;side<2;side++){
   let sites=[[-.79,.07,.03],[-.49,.77,-.2],[-.42,-.78,.27],[-.5,-.24,-.71],[-.48,.29,.72]]
   for(let i=0;i<12;i++){
   let a=2*Math.PI*i/12,r=.74+.27*rnd();sites.push([-.074-.185*rnd(),r*Math.sin(a),r*Math.cos(a)])
   }
   sites.push([-.12,.28,.26],[-.07,-.32,-.24],[-.22,.3,-.39],[-.12,-.23,.48])
   const count=sites.length
   for(let i=0;i<15;i++)sites.push([-.02+.135*rnd(),rnd()*2-1,rnd()*2-1])
   for(let j=0;j<count;j++){
   let pt=sites[j],offset=(26*side+j)*160
   let m=j<5?.013:.113*rnd()
   data.set(pt.map(v=>v*m).concat(0),offset)
   let planes=sites.filter(v=>v!==pt).map(v=>{
   let n=v.map((x,i)=>x-pt[i]),len=Math.hypot(...n)
   return [len,...n.map(x=>x/len),n.reduce((a,x,i)=>a+(v[i]+pt[i])*x,0)/len*.5-.002]
   }).sort((a,b)=>a[0]-b[0])
   packShard(planes,offset)
   }
  }
  function texture(filter){
   const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
   for(let key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE)
   return t
  }
  const cut=texture(gl.NEAREST)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,40,52,0,gl.RGBA,gl.FLOAT,data)
  const frame=gl.createFramebuffer(),tex=texture(gl.LINEAR_MIPMAP_NEAREST)

  const timeLoc=gl.getUniformLocation(scene,'time');
  const sceneSize=gl.getUniformLocation(scene,'size');
  const displaySize=gl.getUniformLocation(display,'size');
  function resize(w,h){
   gl.bindTexture(gl.TEXTURE_2D,tex);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
   gl.bindFramebuffer(gl.FRAMEBUFFER,frame);
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
   gl.useProgram(scene);
   gl.uniform2f(sceneSize,w,h);
   gl.useProgram(display);
   gl.uniform2f(displaySize,w,h);
  }
  function draw(t){
   gl.useProgram(scene);
   gl.uniform1f(timeLoc,t);
   gl.bindFramebuffer(gl.FRAMEBUFFER,frame);
   gl.bindTexture(gl.TEXTURE_2D,cut);
   gl.drawArrays(gl.TRIANGLES,0,3);
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);
   gl.bindTexture(gl.TEXTURE_2D,tex);
   gl.generateMipmap(gl.TEXTURE_2D);
   gl.useProgram(display);
   gl.drawArrays(gl.TRIANGLES,0,3);
  }
  return {resize, draw};
}
