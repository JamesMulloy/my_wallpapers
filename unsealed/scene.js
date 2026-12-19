'use strict';

function createRenderer(gl) {
  const cv=gl.canvas;
  const hdr = !!gl.getExtension('EXT_color_buffer_float');
  const maxTexture = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const {sin,cos,abs,PI,hypot,sqrt,pow,exp,min,max,floor}=Math,TAU=2*PI;
  function program(vertex,fragment){
    const p=gl.createProgram()
    for(const [type,body] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const s=gl.createShader(type)
      gl.shaderSource(s,"#version 300 es\nprecision highp float;\n"+body);gl.compileShader(s)
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s))
      gl.attachShader(p,s)
    }
    gl.linkProgram(p)
    if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p))
    return p
  }
  const vertex=`
  layout(location=0) in vec3 position;
  layout(location=1) in vec3 normal;
  layout(location=2) in vec2 extra;
  out vec3 n,p;
  out vec2 aux;
  uniform vec2 view;
  uniform float t;
  void main(){
   p=position;
   float u=sin(t*.17)*.03, v=sin(t*.237)*.015;
   mat3 r=mat3(cos(u),0.,sin(u),0.,1.,0.,-sin(u),0.,cos(u))*mat3(1.,0.,0.,0.,cos(v),sin(v),0.,-sin(v),cos(v));
   p=r*p;
   n=r*normal;
   aux=extra;
   gl_Position=vec4(p.xy*view*(1.+.04*p.z),-p.z*.5,1.);
  }`;
  const common=`
  uniform float t;
  const float PI=3.141592654;
  float sq(float x){return x*x;}
  float sat(float x){return clamp(x,0.,1.);}
  float gauss(float x){return exp(-x*x);}
  vec3 spectrum(float x){
   vec3 h=cos(x+vec3(0.,-2.09439,2.09439));
   return .004+.996*pow(.5+.5*h,vec3(1.92));
  }
  `
  const glass=program(vertex,common+`
  in vec3 p,n;
  in vec2 aux;
  out vec4 frag;
  float band(float x,float w,float feather){
   float aa=min(.2,fwidth(x)*.5)+feather;
   return (1.-smoothstep(w-aa,w+aa,abs(x)))*min(1.,w*2./aa);
  }
  vec3 studio(vec3 r, float ir){
   float key=r.y-.1*r.z+.44*r.x-.55;
   float edge=r.y-.34*r.x-.21*r.z+.32;
   float side=r.z+.23*r.x-.035;
   float tilt=.047*sin(.2*t);
   float ao=r.y+.3*r.x+.31*r.z-tilt;
   vec3 hot=vec3(1.,.96,.84);
   vec3 blue=vec3(.215,.52,1.);
   vec3 base=vec3(.007,.016,.044);
   vec3 c=base*(.1+.9*sq(.5+.5*r.y));
   c+=smoothstep(.2,.65,r.x+r.z)*(
         mix(blue*1.3,hot*1.4,smoothstep(-.35,.7,r.x))*
         (gauss((key-.18)/.32)*.56+band(key-.11,.11,.012)*2.8+band(key-.235,.002,.002)*10.+
          band(key+.02,.003,.003)*40.)+
         vec3(.3,.5,.8)*gauss((key-.285)/.06)*1.4);
   c+=smoothstep(-.42,-.05,-r.x-r.z*.6)*(
        blue*gauss(edge/.28)*.65+vec3(.72,.87,1.)*
        (gauss(edge/.036)*7.+band(edge+.038,.007,.003)*30.+band(edge-.16,.012,.02)*4.));
   c+=(gauss((side-.035)/.17)*.96+band(side,.008,.001)*24.+band(side+.025,.005,.003)*5.)*
     smoothstep(-.3,.6,-r.y-r.x*.55)*mix(blue,hot,smoothstep(-.5,.85,r.x));
   c+=gauss((ao-.26)/.13)*smoothstep(-.1,.6,-r.z-r.x*.3)*blue*1.1;
   c+=smoothstep(.1,.6,r.x)*hot*(band(ao+.18,.01,.005)*8.+gauss((ao+.2)/.145)*.6);
   vec3 fire=mix(vec3(.16,.001,.012),vec3(1.,.023,.004),smoothstep(-.35,-.14,ao));
   fire=mix(fire,vec3(1.,.5,.028),smoothstep(-.13,-.05,ao));
   fire=mix(fire,vec3(1.,1.,.63),smoothstep(-.05,.01,ao));
   vec3 ice=mix(vec3(.29,.001,.73),vec3(.02,.018,.92),smoothstep(-.36,-.11,ao));
   ice=mix(ice,vec3(.003,.64,1.),smoothstep(-.14,.016,ao));
   ice=mix(ice,vec3(.32,1.,.9),smoothstep(-.03,.05,ao));
   vec3 neon=mix(ice,fire,smoothstep(-.05,.3,p.x+r.x*.4));
   c+=neon*(.27+.73*sq(r.z))*(gauss((ao+.14)/.195)*19.+gauss(ao/.013)*52.)*smoothstep(-.065,-.01,-ao);
   c+=spectrum(ir+1.2*ao)*gauss((ao+.64)/.19)*.18;
   c+=spectrum(ir+4.1*edge)*sq(sat(.75-.45*r.y))*gauss((side-.33)/.17)*.25;
   return c;
  }
  void main(){
   vec3 eye=normalize(vec3(-.04*p.xy,1.));
   vec3 N=normalize(n);
   float side=dot(eye,N);
   N*=sign(side);
   float ndv=abs(side);
   vec3 R=reflect(-eye,N);
   float a=sin(t*.26)*.068;
   R.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*R.xz;
   float f=.039+.961*pow(1.-ndv,5.5);
   float ir=3.55+2.*p.x-7.5*p.y+3.2*p.z+.84*sin(p.x*3.3-6.*p.z)+3.7*ndv+.4*sin(t*.17);
   vec3 light=studio(R,ir);
   vec3 film=spectrum(ir);
   vec3 color=light*(.83+.33*film)*f;
   float rim=exp(-aux.x*114.);
   float hot=clamp(1.12*(exp(-aux.x*16.)+.117*sq(1.-ndv)),0.,1.);
   float span=sin(p.x*1.2+p.z*.45-p.y*.32);
   float edge=R.x+.44*R.z-.27*R.y;
   float u=edge-.022*sin(t*.31)+.062*sin(p.x*8.+p.z*4.+p.y*2.);
   vec3 aqua=vec3(.0,.43,1.);
   vec3 ember=vec3(1.,.052,.0);
   vec3 tint=mix(aqua,ember,smoothstep(-.1,.26,span));
   tint=mix(tint, mix(vec3(.006,.93,.83), vec3(1.,.705,.014),smoothstep(-.1,.26,span)),smoothstep(.01,.24,u));
   tint=mix(tint, mix(vec3(.47,.001,.99), vec3(.89,.002,.095),smoothstep(-.1,.26,span)),smoothstep(.03,.27,-u));
   color+=tint*(gauss(u/.155)*1.5+gauss((u-.17)/.054)*5.2+gauss((u-.12)/ .012)*12.)*hot;
   color+=tint*(gauss((u+.64)/.095)*.42)*hot;
   color+=vec3(.92,.95,1.)*band(u-.19,.009,.004)*hot*8.;
   color+=rim*(vec3(.002,.004,.008)+film*.04);
   if(aux.y>.5) {
     float k=sin(3.*p.x+5.*p.z+9.*p.y)*cos(8.*p.x+12.*p.y-p.z);
     vec3 crystal=mix(vec3(.06,.45,1.),mix(vec3(.96,.05,.025),vec3(1.,.7,.2),sat(.5+k)),smoothstep(.02,.46,p.x));
     color=(crystal*.49+film*.13)*(1.+.75*k)+min(color,vec3(1.))*.22;
     color+=vec3(.87,.97,1.)*sq(sat(.6+k))*(.32+.85*sq(1.-ndv));
     color+=vec3(1.)*gauss((k-.65)/.08)*.7;
   }
   float alpha=.38+f*.61;
   if(aux.y>.5) alpha=.9;
   color*=smoothstep(-1.2,.42,p.z)*.75+.28;
   frag=vec4(color,alpha);
  }`)
  const quad=`
  out vec2 uv;
  void main(){
   uv=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
   gl_Position=vec4(uv*2.-1.,0.,1.);
  }`
  const post=program(quad,common+`
  in vec2 uv;
  uniform sampler2D tex;
  uniform vec2 ratio;
  out vec4 frag;
  float hash(vec2 p){
   vec3 t=fract(vec3(p.xyx)*.1031);
   t+=dot(t,t.yzx+33.33);
   return fract((t.x+t.y)*t.z);
  }
  void main(){
   vec2 p=(uv-.5)*ratio;
   vec2 pixel=.42/vec2(textureSize(tex,0));
   vec2 radial=p*vec2(1.1,1.35);
   vec3 c=vec3(texture(tex,uv+radial*pixel).r, texture(tex,uv).g, texture(tex,uv-radial*pixel).b);
   vec3 ca=texture(tex,uv+vec2(1.,1.)*pixel).rgb+texture(tex,uv+vec2(-1.,1.)*pixel).rgb+
           texture(tex,uv+vec2(-1.,-1.)*pixel).rgb+texture(tex,uv+vec2(1.,-1.)*pixel).rgb;
   c=mix(c,.25*ca,.43);
   vec3 glow=textureLod(tex,uv,2.94).rgb*.034+textureLod(tex,uv,4.04).rgb*.045;
   for(int i=0;i<4;i++){
      float a=float(i)*1.57079633;
      vec2 v=pixel*vec2(cos(a),sin(a));
      glow+=textureLod(tex,uv+v*76.,5.09).rgb*.0105+textureLod(tex,uv+v*164.,6.18).rgb*.00825;
   }
   c+=glow;
   c+=vec3(.004,.008,.023)*exp(-1.85*p.x*p.x-4.*p.y*p.y);
   c+=vec3(.001,.002,.003)*exp(-3.*p.y*p.y);
   c=pow(1.-exp(-c*1.28),vec3(.64));
   c+=.006*(hash(gl_FragCoord.xy)-.5);
   frag=vec4(c,1.);
  }`)

  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
  const norm=a=>{let r=hypot(...a)||1;return a.map(x=>x/r)}
  function shape(u,a){
   const bend=1.-u, neck=u*exp(-bend*5.),edge=exp(-bend*19.);
   const d=a+.245+.089*sin(a*3-1.);
   const tear=exp(-2.8*(1-cos(d)))*.39+.84*exp(-19*(1-cos(d)));
   const end=2.44+.24*sin(2*a-.87)+.22*sin(3*a-1.45)+.13*cos(a+.36)-tear-.33*exp(-75*(1-cos(a+2.95)));
   const s=end*u, r=sin(s);
   const b=a-.91*s+.68+.3*sin(2*s);
   const lobe=.21*sin(b*3+.4)+.132*cos(5*b-.87)+.06*cos(b*8-.2);
   let m=.995+lobe*r*(.55+.56*u)+(.28+.19*cos(4*b-.55)+.18*cos(7*b+.2))*neck;
   m+=edge*(.19+.18*sin(3*a));
   m+=r*(.012*sin(13*b+s)+.006*cos(18*b+2*s)+.002*sin(27*b-1.4*s))*(.22+.8*u);
   let x=-1.31*cos(s)+(.08*sin(2*b+.4)-.045*cos(6*b))*neck-(.241+.068*sin(a*2+.7))*edge;
   let y=.28*r*m*sin(a)+.022*sin(s*3.6)+.02*r*sin(3*b-.45);
   let z=.71*r*m*cos(a)+.06*r*cos(2*b);
   let X=.96*x-.28*z+.05;
   let Z=.28*x+.96*z;
   let Y=.94*y+.32*Z-.058;
   X+=.19*Y+.12*Z;Y+=.1*sin(X*3.1+2.83);return [X-.045*Y+.02,.83*Y-.107*X+.036,.94*Z-.34*y]
  }
  let points=[],index=[],order=[],depth=[]
  function vertexAt(p,n,d,k){
    points.push(...p,...n,d,k)
  }
  function tr(i,j,k){
   const q=depth.length;
   index.push(i,j,k);
   depth.push(points[8*i+2]+points[8*j+2]+points[8*k+2]);
   order.push(q)
  }
  function join(start,n,m){
   for(let i=0;i<n;i++)for(let j=0;j<m;j++){
     let a=start+m*i+j, b=start+m*i+(j+1)%m;
     tr(a,b,a+m);tr(a+m,b,b+m)
   }
  }
  function build(){
   const M=544,N=166;
   let ring=[],sample=[]
   for(let i=0;i<=N;i++){
      let u=.00001+.99999*(1-pow(1-i/N,1.45))
      for(let j=0;j<M;j++){
         const a=j*TAU/M;
         sample.push(shape(u,a))
      }
   }
   for(let i=0;i<=N;i++)
     for(let j=0;j<M;j++){
       let k=i*M+j;
       const p=sample[k],da=norm(sub(sample[i*M+(j+1)%M],sample[i*M+(j+M-1)%M])),
       du=sub(sample[k+(i===N?0:M)],sample[k-(i===0?0:M)]),
       n=norm(cross(da,du));
       vertexAt(p,n,pow(1-i/N,1.45),0)
       if(i===N)ring.push([p,n,norm(cross(da,n))])
     }
   join(0,N,M)
   let start=points.length/8, steps=10;
   for(let i=0;i<=steps;i++){
     let theta=i*TAU/steps;
     for(let j=0;j<M;j++){
       const [p,n,b]=ring[j],a=j*TAU/M;
       let r=.0022*(1+.29*cos(4*a)+.28*sin(7*a));
       let v=n.map((x,k)=>x*cos(theta)+b[k]*sin(theta));
       vertexAt(p.map((x,k)=>x+r*v[k]),v,0,1)
     }
   }
   join(start,steps,M)
   order.sort((a,b)=>depth[a]-depth[b])
   let indices=new Uint32Array(index.length)
   for(let i=0;i<order.length;i++){
      let a=order[i]*3;
      indices[i*3]=index[a];indices[i*3+1]=index[a+1];indices[i*3+2]=index[a+2];
   }
   gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
   gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(points),gl.STATIC_DRAW)
   for(let i=0;i<3;i++){
      gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,i===2?2:3,gl.FLOAT,false,32,i*12)
   }
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
   gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
   points=index=depth=order=null
   return indices.length
  }
  let count=build();
  const frame=gl.createFramebuffer(),tex=gl.createTexture()
  let W,H;
  const viewLoc=gl.getUniformLocation(glass,'view');
  const timeLoc=gl.getUniformLocation(glass,'t');
  const ratioLoc=gl.getUniformLocation(post,'ratio');
  function resize(w,h){
   // Use a modest supersample for the thin rim only on the full-size desktop.
   const factor = w > 2880 && w * 1.25 <= maxTexture ? 1.25 : 1;
   W=Math.round(w*factor); H=Math.round(h*factor);
   gl.bindTexture(gl.TEXTURE_2D,tex)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
   gl.texImage2D(gl.TEXTURE_2D,0,hdr ? gl.RGBA16F : gl.RGBA8,W,H,0,gl.RGBA,hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE,null)
   gl.bindFramebuffer(gl.FRAMEBUFFER,frame)
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0)
  }
  function draw(sec){
   let scale=max(1.,3.55555556*H/W),ratio=W/H*scale;
   gl.bindFramebuffer(gl.FRAMEBUFFER,frame)
   gl.viewport(0,0,W,H)
   gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)
   gl.useProgram(glass)
   gl.uniform2f(viewLoc,2/ratio,2/scale)
   gl.uniform1f(timeLoc,sec-4)
   gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
   gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,0)
   gl.disable(gl.BLEND)
   gl.bindFramebuffer(gl.FRAMEBUFFER,null)
   gl.viewport(0,0,cv.width,cv.height)
   gl.useProgram(post)
   gl.uniform2f(ratioLoc,ratio,scale)
   gl.bindTexture(gl.TEXTURE_2D,tex)
   gl.generateMipmap(gl.TEXTURE_2D)
   gl.drawArrays(gl.TRIANGLES,0,3)
  }
  return {resize, draw};
}
