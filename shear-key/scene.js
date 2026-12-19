'use strict';

function createRenderer(gl) {
  function compile(type,src){
   const sh=gl.createShader(type);
   gl.shaderSource(sh,src);gl.compileShader(sh);
   if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
   return sh;
  }
  const vs=compile(gl.VERTEX_SHADER,`#version 300 es
  void main(){gl_Position=vec4(vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.,0.,1.);}`);
  function make(src){
   const prog=gl.createProgram();
   gl.attachShader(prog,vs);gl.attachShader(prog,compile(gl.FRAGMENT_SHADER,src));gl.linkProgram(prog);
   if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
   return prog;
  }
  const optics=make(`#version 300 es
  precision highp float;
  uniform vec2 resolution;
  uniform float time;
  uniform vec2 jitter;
  out vec4 pixel;
  const float farT=30., eps=.00038;
  const vec3 Z=vec3(0,0,1);
  mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1,0,0,0,c,s,0,-s,c);}
  mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0,-s,0,1,0,s,0,c);}
  mat3 rz(float a){float c=cos(a),s=sin(a);return mat3(c,s,0,-s,c,0,0,0,1);}

  float rnd(vec2 p){
   vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
   a+=dot(a,a.yzx+33.33);
   return fract((a.x+a.y)*a.z);
  }
  vec3 rock(vec2 p){
   vec2 g=floor(p),q=fract(p);
   float a=rnd(g),b=rnd(g+vec2(1,0)),c=rnd(g+vec2(0,1)),d=rnd(g+1.);
   vec2 slope=q.x>q.y?vec2(b-a,d-b):vec2(d-c,c-a);
   return vec3(dot(q,slope)+a-.5,slope);
  }
  float spline(float a){
   float z=floor(a);
   return mix(rnd(vec2(z,41)),rnd(vec2(z+1.,41)),fract(a))-.5;
  }
  float breakLine(float y){
   return .265*spline(y*2.+.7)+.124*spline(y*5.6)+.069*spline(y*14.6)+.036*spline(y*51.);
  }
  float side,clockT;
  mat3 obj,ring;
  vec3 center,axle;
  void setup(float s){
   side=s;
   bool l=s<0.;
   float f=sin(clockT*.41), g=sin(clockT*.31);
   center=vec3(s*(l?2.361:1.925)+s*.045*g,l?.055:.055,0.);
   obj=rz(l?.096+.021*g:.177+.019*f)*rx(l?.264+.028*f:.34-.032*g)*ry(l?-.55+.044*g:.316-.041*f)*mat3(s,0,0,0,1,0,0,0,1);
   ring=ry(l?-.163-.043*f:.067+.064*g)*rx(l?-.106:.07);
   axle=vec3(.0,.0,(l?.393:.481)+.083*f*s);
  }
  vec3 crack(vec2 p){
   vec3 r=rock(p*3.3);
   vec3 a=rock(mat2(.83,.557,-.557,.83)*p*9.2);
   vec3 b=rock(mat2(.952,-.306,.306,.952)*p*28.);
   vec3 c=rock(p*94.);
   return vec3(.153*r.x+.058*a.x+.018*b.x+.003*c.x,.505*r.yz+.51*a.yz+.223*b.yz+.062*c.yz);
  }
  void clipPlane(inout vec4 lo,inout vec4 hi,vec3 p,vec3 d,vec3 n,float w){
   float k=dot(n,d);
   float t=(w-dot(n,p))/k;
   if(k<0.){if(t>lo.x)lo=vec4(t,n);}
   else if(t<hi.x)hi=vec4(t,n);
  }
  void slab(inout vec4 lo,inout vec4 hi,vec3 p,vec3 d,vec3 n,float w){
   float k=dot(n,d);
   float m=dot(n,p);
   float a=-m/k,b=w/abs(k);
   vec3 norm=n*sign(k);
   if(a-b>lo.x)lo=vec4(a-b,-norm);
   if(a+b<hi.x)hi=vec4(a+b,norm);
  }
  void caps(inout vec4 best,vec3 o,vec3 d,float rad,float h,float slope,float cut,float sense){
   // Intersection with a cylindrical wall and its two conical chamfers
   float a=dot(d.xy,d.xy), b=dot(o.xy,d.xy), c=dot(o.xy,o.xy);
   float bound=rad+max(0.,slope*cut);
   if(b*b<a*(c-bound*bound)-.00001)return;
   float disc=b*b-a*(c-rad*rad);
   if(disc>=0.){
     float e=sqrt(disc);
     for(int j=0;j<2;j++){
      float t=(-b+(j==0?-e:e))/a;
      if(t>eps&&t<best.x&&abs(o.z+d.z*t)<=h-cut)best=vec4(t,sense*(o.xy+d.xy*t)/rad,0.);
     }
   }
   for(int j=0;j<2;j++){
    float s=j==0?1.:-1.;
    float r=rad+(s*o.z-h+cut)*slope,v=s*d.z*slope;
    float A=a-v*v,B=b-v*r,C=c-r*r;
    float delta=B*B-A*C;
    if(delta>=0.){
     float e=sqrt(delta);
     for(int k=0;k<2;k++){
      float t=(-B+(k==0?-e:e))/A;
      float z=s*(o.z+d.z*t);
      if(t>eps&&t<best.x&&z>=h-cut&&z<h)
        best=vec4(t,sense*normalize(vec3((o.xy+d.xy*t)/(r+v*t),-s*slope)));
     }
    }
   }
  }
  const float H=.48,R=.802,bevel=.064;
  vec4 body(vec3 p,vec3 d){
   vec4 lo=vec4(-farT,0,0,0),hi=vec4(farT,0,0,0);
   slab(lo,hi,p,d,Z,H);
   slab(lo,hi,p,d,vec3(0,1,0),1.);
   clipPlane(lo,hi,p,d,vec3(1,0,0),1.15);
   vec3 cut=vec3(-1.,-.17*side,.25*side);
   float len=side<0.?2.182:1.362;
   clipPlane(lo,hi,p,d,cut,len+.35);
   if(lo.x>hi.x||hi.x<eps)return vec4(farT);
   for(int i=0;i<2;i++){
    float s=i==0?1.:-1.;
    vec3 n=vec3(1,s,0)*.70710678;
    clipPlane(lo,hi,p,d,n,1.224);
    clipPlane(lo,hi,p,d,vec3(1,0,s)*.70710678,1.097);
    slab(lo,hi,p,d,vec3(0,1,s)*.70710678,.994);
    clipPlane(lo,hi,p,d,vec3(n.xy,1)*.70710678,1.148);
    clipPlane(lo,hi,p,d,vec3(n.xy,-1)*.70710678,1.148);
   }
   if(lo.x>hi.x||hi.x<eps)return vec4(farT);
   bool entry=lo.y<-.99||dot(cut,p+lo.x*d)>=len-.35,exitF=hi.y<-.99||dot(cut,p+hi.x*d)>=len-.35;
   if(entry||exitF){
    float k=dot(d,cut);
    float m=(len-dot(p,cut))/k;
    float t=m;
    for(int i=0;i<3;i++){
      vec3 q=p+d*clamp(t,lo.x,hi.x);
      t=m+side*(breakLine(q.y)+rock(q.yz*4.).x*.067)/k;
    }
    vec3 f=crack((p+d*m).yz);
    vec4 h=vec4(t,normalize(cut-vec3(0.,side*f.yz*.62)));
    if(k<0.&&t>lo.x)lo=h;
    else if(k>0.&&t<hi.x)hi=h;
   }
   vec4 best=vec4(farT);
   if(hi.x>lo.x){
    if(hi.x>eps){
     vec3 q=p+d*hi.x;
     float rad=R+max(0.,abs(q.z)-H+bevel);
     if(dot(q.xy,q.xy)>rad*rad)best=hi;
    }
    if(lo.x>eps){
     vec3 q=p+d*lo.x;
     float rad=R+max(0.,abs(q.z)-H+bevel);
     if(dot(q.xy,q.xy)>rad*rad)best=lo;
    }
    caps(best,p,d,R,H,1.,bevel,-1.);
   }
   return best;
  }
  vec4 collar(vec3 o,vec3 d){
   vec4 best=vec4(farT);
   float proj=dot(o,d);
   if(dot(o,o)-proj*proj>.746)return best;
   float h=.54,outer=.674,inner=side<0.?.384:.408;
   for(int j=0;j<2;j++){
    float s=j==0?1.:-1.,t=(h*s-o.z)/d.z;
    if(t>eps&&t<best.x){
      float a=length(o.xy+t*d.xy);
      if(a>=inner+.065&&a<=outer-.046)best=vec4(t,0,0,s);
    }
   }
   caps(best,o,d,outer,h,-1.,.046,1.);
   caps(best,o,d,inner,h,1.,.065,-1.);
   return best;
  }
  vec4 intersect(vec3 p,vec3 d){
   vec4 a=body(p,d);
   vec4 b=collar((p-axle)*ring,d*ring);
   if(a.x<b.x)return a;
   return vec4(b.x,ring*b.yzw);
  }
  float box(float a,float w,float f){return 1.-smoothstep(w-f,w+f,abs(a));}
  vec3 bg(vec3 p){
   vec2 v=p.xy;
   vec3 sky=vec3(.000125,.00017,.00029)+vec3(.00075,.0023,.006)*exp(-.45*dot(v,v)-2.*v.y*v.y);
   float r=abs(v.x)-2.23;
   float hot=exp(-1.8*r*r-5.*(v.y-.51)*(v.y-.51));
   sky+=vec3(.004,.019,.046)*hot;
   return sky;
  }
  vec3 light(vec3 x,vec3 dir){
   vec3 p=obj*x+center,d=obj*dir;
   vec3 v=normalize(d+p*.205);
   float f=sin(clockT*.42);
   float hdr=box(v.x*.23+v.y-v.z*.097+.083-.052*f,.021,.02);
   vec3 silk=vec3(.024,.23,.76)*box(v.y+v.x*.23-v.z*.097+.123-.052*f,.17,.155);
   vec3 rim=vec3(.8,.9,1.)*hdr*hdr*13.;
 
   vec3 L=vec3(.00011)+(silk+rim)*smoothstep(.1,.91,v.z);
   float a=v.y-.28*v.x+.045*f;
   float proj=(v.y+.37*v.x)*.8+.099-.029*f;
   vec3 beam=pow(.5+.5*cos(vec3(1.3,-.68,-2.2)+vec3(-proj*94.+.93)),vec3(2.7));
   L+=smoothstep(.3,.95,-v.z)*beam*box(proj,.0215,.0165)*1.85;
   vec3 hue=.5+.5*cos(vec3(0.,-2.1,2.1)+vec3(13.*(v.x-v.y)+1.1-.7*f));
   L+=pow(hue,vec3(2.))*box(v.z-.67,.024,.023)*smoothstep(-.6,-.1,v.y)*2.4;
   L+=vec3(1.,.68,.38)*box(v.x-.48,.021,.017)*smoothstep(.0,.45,-v.z)*3.;
   L+=vec3(.035,.23,.94)*box(v.x-.376,.052,.049)*smoothstep(.0,.45,-v.z)*1.9;
   L+=vec3(.38,.63,1.)*(.112*smoothstep(.48,1.03,a)+6.*box(a-.78,.021,.013)+1.3*box(a-.73,.007,.002));
   float b=v.x+.24*v.y;
   L+=vec3(.37,.74,1.)*(1.9*box(b+.875,.044,.026)+13.*box(b+.941,.012,.005))*smoothstep(-.4,.1,v.y);
   L+=vec3(1.,.52,.26)*smoothstep(.3,.58,v.x)*(8.*box(v.z+.37,.018,.015)+.135*box(v.z+.44,.21,.19));
   L+=vec3(.04,.31,1.)*(3.*box(v.y+.66-.21*v.z,.04,.01)+.38*box(v.y+.66-.21*v.z,.21,.12))*smoothstep(-.1,.5,v.z);
   L+=vec3(.09,.41,1.)*(7.*box(v.y+.31+.16*v.x,.012,.003)+.13*box(v.y+.38+.16*v.x,.14,.13))*smoothstep(-.3,.2,-v.z);
   L+=vec3(.38,.60,1.)*(.85*box(v.x+.17,.22,.22)+8.*box(v.x-.075,.021,.019))*smoothstep(.45,.81,v.z);
   L+=vec3(1.,.784,.72)*(11.*box(v.y+.911,.013,.004)+.23*box(v.y+.945,.035,.034));
   L+=vec3(.015,.65,1.)*box(v.x+.41,.024,.008)*box(v.z+.86,.19,.14)*2.3;
   L+=vec3(1.,.129,.015)*box(v.x-.588,.033,.009)*box(v.z+.76,.21,.09)*2.;
   vec3 k=vec3(1.53,.73,.386);
   return mix(L,L*k,smoothstep(.55,3.4,-p.x)*smoothstep(-.9,.6,v.x+.45*v.y));
  }
  vec3 trace(vec3 p,vec3 d,vec4 hit,float ior){
   vec3 throughput=vec3(1.),L=vec3(0.);
   bool inside=false;
   for(int i=0;i<8;i++){
    if(throughput.b<.0005)break;
    if(i>0)hit=intersect(p,d);
    if(hit.x>=farT){
     L+=throughput*light(p,d)*.52;
     break;
    }
    if(inside)throughput*=exp(-hit.x*vec3(.934,.64,.486));
    p+=d*hit.x;
    if(hit.y<-.38&&p.x<-.88){
      d=reflect(d,hit.yzw);
      L+=throughput*(.40*light(p,d)+vec3(.001,.003,.008));
      break;
    }
    vec3 n=hit.yzw;
    if(i==0){
     float edge;
     vec3 q=(p-axle)*ring;
     if(p.x*p.x+p.y*p.y<.55){
      float rad=length(q.xy);
      float a=abs(q.z);
      if(a>.5399){
       float h=.45+.55*cos(6.*atan(q.y,q.x)+clockT*.8);
       L+=vec3(.47,.84,1.)*(.05+.51*h*h)*(exp(-abs(rad-.593)*540.)+.54*exp(-abs(rad-.578)*771.));
      }
      edge=min(min(abs(rad-.628),abs(rad-(side<0.?.449:.473)))+abs(a-.54),min(abs(a-.494)+abs(rad-.674),abs(a-.475)+abs(rad-(side<0.?.384:.408))));
     }else{
      float a=abs(p.y);
      float b=abs(p.z);
      float m=min(1.0714-p.x,min(.9257-a,1.144*1.4142-(p.x+a)));
      float radial=length(p.xy);
      if(b>.4799){
       float w=p.x-.314*p.y-.06*sin(clockT*.33);
       float g=box(w+1.253,.236,.216);
       vec3 tint=mix(vec3(.03,.17,.9),vec3(.86,.09,.445),smoothstep(-1.25,-1.06,w));
       float depth=1.-smoothstep(-1.,-.85,p.x);
       L+=tint*g*.068*depth+.145*vec3(.17,.49,.83)*exp(-abs(w+1.407)*52.)*depth;
       L+=vec3(.1,.4,.8)*exp(-max(0.,radial-.866)*12.)*.13;
      }
      edge=min(abs(b-.48)+min(abs(m),abs(radial-.866)),abs(radial-.802)+abs(b-.416));
      edge=min(edge,min(abs(a-1.)+abs(b-.4057),abs(a+p.x-1.731)+abs(b-.399)));
     }
     L+=vec3(.66,.86,1.)*1.17*exp(-edge*394.)*(.7+.49*sin(6.*p.x-3.*p.y+clockT*.33));
    }
    if(dot(n,d)>0.)n=-n;
    vec3 R=reflect(d,n),T=refract(d,n,inside?ior:1./ior);
    if(dot(T,T)<.1){
     d=R;
    }else{
     float c=inside?-dot(n,T):-dot(n,d);
     float F=.058+.942*pow(max(0.,1.-c),5.);
     L+=throughput*light(p,R)*F*(inside?.41:1.);
     throughput*=1.-F;
     d=T;
     inside=!inside;
    }
   }
   return L;
  }
  void main(){
   clockT=time-4.;
   vec2 uv=(2.*(gl_FragCoord.xy+jitter)-resolution)/resolution.y*1.438;
   vec3 p=vec3(uv,0.),d=-Z;
   vec3 rgb=bg(p);
   if(abs(uv.x)<3.57){
     setup(uv.x<-.065?-1.:1.);
     vec3 o=(p+3.*Z-center)*obj,r=d*obj;
     vec4 hit=intersect(o,r);
     if(hit.x>=farT&&abs(uv.x)<.77){
      setup(-side);
      o=(p+3.*Z-center)*obj;r=d*obj;
      hit=intersect(o,r);
     }
     if(hit.x<farT){
      rgb=trace(o,r,hit,1.58);
     }
   }
   pixel=vec4(pow(1.-exp(-rgb*1.087),vec3(.4545)),min(1.,dot(rgb,vec3(.23,.54,.23))*.52));
  }
  `);
  const finish=make(`#version 300 es
  precision highp float;
  uniform sampler2D frame;
  out vec4 result;
  void main(){
   vec2 size=vec2(textureSize(frame,0)), uv=gl_FragCoord.xy/size;
   vec2 texel=1./size;
   vec2 chroma=(uv-.5)*vec2(.00142,.001);
   vec4 c=textureLod(frame,uv,0.);
   c.r=mix(c.r,textureLod(frame,uv+chroma,0.).r,.675);
   c.b=mix(c.b,textureLod(frame,uv-chroma,0.).b,.84);
   vec3 weights=vec3(.299,.587,.114);
   vec3 left=textureLod(frame,uv-texel*vec2(1.,0.),0.).rgb;
   vec3 right=textureLod(frame,uv+texel*vec2(1.,0.),0.).rgb;
   vec3 up=textureLod(frame,uv+texel*vec2(0.,1.),0.).rgb;
   vec3 down=textureLod(frame,uv-texel*vec2(0.,1.),0.).rgb;
   vec2 grad=vec2(dot(up-down,weights),dot(left-right,weights));
   vec2 tang=grad/(.025+max(abs(grad.x),abs(grad.y)));
   vec3 smoothCol=.5*(textureLod(frame,uv+texel*tang*.85,0.).rgb+textureLod(frame,uv-texel*tang*.85,0.).rgb);
   c.rgb=mix(c.rgb,smoothCol,.555*smoothstep(.11,.5,length(grad)));
   vec3 halo=vec3(0.);
   for(int i=0;i<6;i++){
    float l=float(i)+1.;
    vec2 dx=exp2(l)*vec2(.42,(i%2==0)?.42:-.42)/size;
    vec4 k=(textureLod(frame,uv+dx,l)+textureLod(frame,uv-dx,l))*.5;
    halo+=k.rgb*k.a*.232+max(k.rgb-.058,0.)*.063;
   }
   vec3 outc=pow(c.rgb,vec3(1.296))+halo*.89;
   outc+=vec3(.003,.006,.013)*exp(-abs(uv.y-.56)*2.)+.0035*(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5);
   result=vec4(outc,1.);
  }`);
  const target=gl.createTexture(),fb=gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D,target);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);

  const timeLoc=gl.getUniformLocation(optics,'time');
  const sizeLoc=gl.getUniformLocation(optics,'resolution');
  function resize(w,h){
   gl.bindTexture(gl.TEXTURE_2D,target);
   gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,target,0);
   gl.useProgram(optics);
   gl.uniform2f(sizeLoc,w,h);
  }
  function draw(t){
   gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
   gl.useProgram(optics);
   gl.uniform1f(timeLoc,t);
   gl.drawArrays(gl.TRIANGLES,0,3);
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);
   gl.generateMipmap(gl.TEXTURE_2D);
   gl.useProgram(finish);
   gl.drawArrays(gl.TRIANGLES,0,3);
  }
  return {resize, draw};
}
