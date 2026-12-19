'use strict';

function createFuse(gl) {
  const shared = `#version 300 es
precision highp float;
uniform vec2 size;
uniform float time, light, fractures, chroma;
const float tau=6.28318530718;
const vec3 silver=vec3(.78,.93,1.);
const vec3 ice=vec3(.03,.88,1.);
const vec3 amber=vec3(1.,.375,.015);
float sq(float x){return x*x;}
float gauss(float x){return exp(-x*x);}
float sat(float x){return clamp(x,0.,1.);}
float hash(vec2 p){
  vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float phase(){return time*tau/24.;}
float front(){return 1.04-1.10*smoothstep(11.8,19.7,time);}
float heal(){return -.08+1.16*smoothstep(19.5,24.,time);}
float widthScale(){return clamp((size.x/size.y)/3.555556,.24,1.4);}
float heightScale(){return min(1.,pow(widthScale(),.59));}
`;

  const form = `
layout(location=0) in vec2 param;
out vec3 pos, tangent, side, norm;
out vec2 plane;
out float s, thickness, angle, twist;

vec3 path(float a) {
  float t=phase();
  float x=1.398*cos(a)-.068*cos(3.*a)+.014*sin(3.*a)+.019*cos(2.*a-t);
  float y=.241*sin(2.*a)+.044*cos(a-.26)+.005*sin(4.*a-.43)
         +.018*cos(t+a*3.)+.008*sin(2.*t-a*2.);
  return vec3(x*widthScale(),(y+.018)*heightScale(),.24*sin(a)+.028*cos(a*3.+t));
}

float rollAt(float a){return 2.*a-.12*sin(2.*a)+.18*sin(3.*a-.33)+.41*sin(phase()+.8*sin(a))+.32;}
float widthAt(float a){
  return (.039+.100*sq(cos(a))+.012*sin(4.*a+phase())*cos(a))*heightScale();
}
vec3 shape(float a,float b) {
  vec3 center=path(a);
  vec3 along=normalize(path(a+.001)-path(a-.001));
  vec3 left=normalize(vec3(-along.y,along.x,0.));
  vec3 up=cross(along,left);
  float roll=rollAt(a), rad=widthAt(a);
  float cb=cos(b),sb=sin(b);
  vec2 cut=sign(vec2(cb,sb))*pow(abs(vec2(cb,sb)),vec2(.71));
  cut.y*=.62;
  vec2 p=mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*cut;
  return center+(left*p.x+up*p.y)*rad;
}
void main(){
  float a=param.x*tau, b=param.y*tau;
  pos=shape(a,b);
  vec3 along=normalize(path(a+.001)-path(a-.001));
  vec3 left=normalize(vec3(-along.y,along.x,0.));
  vec3 up=cross(along,left);
  vec3 da=shape(a+.002,b)-shape(a-.002,b);
  vec3 db=shape(a,b+.01)-shape(a,b-.01);
  norm=normalize(cross(db,da));
  tangent=along;
  side=left;
  s=a; angle=b;
  twist=rollAt(a);
  thickness=widthAt(a);
  plane=vec2(dot(pos-path(a),left),dot(pos-path(a),up))/thickness;
  gl_Position=vec4(pos.xy*2.*size.y/size,-pos.z,1.);
}`;

  const glass = `
in vec3 pos, tangent, side, norm;
in vec2 plane;
in float s, thickness, angle, twist;
out vec4 color;
vec3 fringe(float f){
  float k=fract(f)*6.;
  vec3 col=mix(vec3(.034,.028,.188),vec3(.048,.14,.96),smoothstep(0.,1.,k));
  col=mix(col,ice,smoothstep(1.,2.,k));
  col=mix(col,vec3(.34,.055,.75),smoothstep(2.,3.,k));
  col=mix(col,vec3(1.,.023,.26),smoothstep(3.,4.25,k));
  col=mix(col,amber,smoothstep(4.25,5.,k));
  return mix(col,vec3(.034,.028,.188),smoothstep(5.,6.,k));
}
float strip(float x,float width,float softness){return 1.-smoothstep(width,width+softness,abs(x));}
vec3 studio(vec3 d){
  float top=d.y-.68+.15*d.x,low=d.y+.81-.09*d.x;
  vec3 c=vec3(.014,.03,.08)*(.55+.45*d.y);
  c+=silver*(.39*gauss(top*7.)+1.7*strip(top,.017,.021)+.7*gauss((top-.084)*151.))
           *smoothstep(-.65,.62,-d.x-.54*d.z);
  c+=vec3(.52,.79,1.)*(.83*strip(low,.03,.018)+.94*gauss((low-.063)*134.))
           *smoothstep(-.55,.2,d.x+.21);
  c+=vec3(1.,.42,.22)*gauss((d.y+.60+.20*d.z)*26.)*smoothstep(.31,.8,d.x);
  c+=silver*(.52*gauss((d.x+.821)*13.)+1.45*gauss((d.x+.87)*85.))*smoothstep(-.43,.09,d.y);
  c+=vec3(.25,.55,.91)*gauss((d.y+.05)*17.)*smoothstep(.53,1.,-d.z);
  return c;
}
float crackle(vec2 p,vec2 period,out float cell){
  vec2 st=floor(p),f=fract(p);
  float first=5.,second=5.;
  cell=0.;
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
    vec2 offset=vec2(float(i),float(j)),id=mod(st+offset,period);
    vec2 v=offset+.08+.84*vec2(hash(id),hash(id+18.1))-f;
    float dist=dot(v,v);
    if(dist<first){second=first;first=dist;cell=hash(id+54.);}
    else second=min(second,dist);
  }
  return sqrt(second)-sqrt(first);
}

// Tiny trapped air pockets follow the bend of the clear core.
vec3 inclusions(vec3 base,vec2 coord,float width,float t) {
  vec2 id=floor(coord);
  float seed=hash(id);
  vec2 d=fract(coord)-.5-.55*(vec2(hash(id+8.),hash(id+24.))-.5);
  float r=.012+.128*pow(seed,7.);
  float v=length(d);
  if(v>r+width || seed<.71)return base;
  vec2 u=d/r;
  float z=sqrt(max(0.,1.-dot(u,u)));
  vec3 env=studio(reflect(vec3(0.,0.,-1.),normalize(vec3(u,z))));
  float aa=width/r;
  vec3 rim=mix(silver,ice,.32+.23*cos(t+id.x));
  vec3 c=base*.48+env*.47+rim*(.87*gauss((v/r-.82)/(.12+aa))+.58*gauss(length(u-vec2(-.31,.44))*3.5));
  return mix(base,c,(1.-smoothstep(r-width,r+width,v))*.61);
}
void main(){
  float t=phase();
  vec3 ray=vec3(0.,0.,-1.);
  vec3 n=normalize(norm);
  if(n.z<0.)n=-n;
  vec3 axis=normalize(tangent), l=normalize(side);
  vec3 up=cross(axis,l);
  // Two crack fronts leave one end, pass the crossing and meet at the other.
  float x=mix(.5+.5*cos(s),abs(2.*s/tau-1.),.62);
  float v=plane.x;
  vec2 p=pos.xy/heightScale();
  float arc=(s-.22*sin(2.*s))/tau;
  float wave=x-front()-.011*v*v+.0023*sin(178.*p.y+78.*p.x)+.0012*cos(348.*p.y-64.*p.x);
  float live=fractures*smoothstep(11.75,12.4,time)*(1.-smoothstep(23.28,24.,time));
  float hit=smoothstep(-.003,.003,wave)*smoothstep(heal()-.019,heal()+.019,x)*live;
  float blast=gauss(wave/.007)*live;
  float ember=gauss((x-heal())/.022)*live;
  float ring=max(0.,time-12.);
  float pulse=sin(7.*ring-22.*x)*gauss((wave-.10)*6.)*live;
  float fresnel=.046+.954*pow(1.-n.z,4.);
  vec3 reflected=reflect(ray,n);
  // Follow three wavelengths through the local, twisted elliptical section.
  vec3 major=l*cos(twist)+up*sin(twist);
  vec3 minor=(-l*sin(twist)+up*cos(twist))/.62;
  vec2 entry=normalize(vec2(cos(angle),sin(angle)));
  vec3 refraction=vec3(0.);
  vec3 echo=vec3(0.);
  float depth=0.;
  for(int i=0;i<3;i++){
    float ior=1.52+float(i-1)*.018;
    vec3 dir=refract(ray,n,1./ior);
    vec2 d=vec2(dot(dir,major),dot(dir,minor));
    float travel=max(.0,-2.*dot(entry,d)/max(.001,dot(d,d)));
    vec2 exitPoint=entry+d*travel;
    vec3 farN=normalize(major*exitPoint.x+minor*exitPoint.y);
    vec3 outside=refract(dir,-farN,ior);
    vec3 inner=reflect(dir,farN);
    refraction[i]=studio(outside)[i];
    echo[i]=studio(inner)[i]*mix(.84,.32,smoothstep(.0,.06,1.-ior*ior*(1.-sq(dot(dir,farN)))));
    if(i==1)depth=travel;
  }
  float stress=.33+.62*depth+.20*sin(3.*s+t)+.13*sin(2.*angle+s-t);
  stress+=.32*cos(2.*s-.4)+.20*pulse;
  float extinction=sq(sin(1.5*angle+2.*s-t+.54*sin(4.*s+v)));
  vec3 band=fringe(stress);
  vec3 col=band*(.045+.84*extinction)*(.35+.65*n.z);
  col+=vec3(.012,.027,.07);
  col+=refraction*(.18+.65*band)+echo*(.38+.77*fringe(stress+.48));
  col+=studio(reflected)*(.24+1.18*fresnel);
  col+=silver*(.48+.31*reflected.y)*pow(1.-n.z,5.);
  float edge=abs(sin(angle*2.));
  col+=fringe(stress+.3)*.53*gauss((edge-.88)*21.);
  col+=silver*(.1+.24*sq(sin(7.*s+t)))*gauss((edge-.921)/max(.011,fwidth(edge)));
  col*=1.-.71*gauss((edge-.79)*32.);
  float filaments=cos(109.*angle+6.*sin(6.*s+t)+4.*sin(8.*angle));
  col+=silver*(.04+.09*sq(sin(11.*s-t)))*pow(.5+.5*filaments,6.)*gauss((edge-.905)*16.)
      *(1.-smoothstep(.009,.026,fwidth(angle)));
  vec2 pocket=vec2(arc*75.+.19*sin(angle),v*thickness*11.+.58);
  float skin=smoothstep(.08,.48,n.z)*(1.-smoothstep(.46,.91,abs(v)));
  vec3 detail=inclusions(col,pocket,11./size.y,t);
  detail=inclusions(detail,pocket*2.+vec2(17.,4.),22./size.y,t);
  col=mix(col,detail,skin);
  if(hit>.001){
    // Splits follow the glass as it twists. Wrap both parameter seams.
    vec2 cut=vec2(arc*297.,angle/tau*36.);
    cut+=.67*vec2(sin(7.*angle+13.*s),cos(22.*s+3.*angle));
    float cell,chip;
    float gap=crackle(cut,vec2(297.,36.),cell);
    float fine=crackle(cut*2.+.25,vec2(594.,72.),chip);
    float glint=pow(max(0.,sin(time*2.8+cell*44.)),9.);
    vec3 shards=mix(ice,vec3(.55,.26,1.),cell)*(.058+glint*.44);
    shards+=silver*(.21+glint)*gauss(gap*19.);
    shards+=fringe(chip+stress)*(.12+.56*cell)*gauss(fine*14.)*smoothstep(.1,.64,cell);
    shards+=ice*gauss((wave-.021-.009*cell)*120.)*(.18+glint);
    col=mix(col,col*(.23+.68*sq(cell))+shards,hit*.92);
  }
  col+=blast*(silver*1.12+ice*.52);
  col+=ember*(vec3(.84,.135,.058)+.72*amber*gauss(v*3.));
  color=vec4(col,1.);
}`;

  const screen = `
out vec2 uv;
void main(){
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(uv*2.-1.,0.,1.);
}`;
  const finish = `
in vec2 uv;
out vec4 color;
uniform sampler2D scene;
// Only filter pixels along a high-contrast contour, preserving the fine cracks.
vec4 sampleGlass(){
  vec2 d=1./size;
  vec4 m=textureLod(scene,uv,0.);
  vec4 a=textureLod(scene,uv+d*vec2(-.6,-.6),0.);
  vec4 b=textureLod(scene,uv+d*vec2(.6,-.6),0.);
  vec4 c=textureLod(scene,uv+d*vec2(-.6,.6),0.);
  vec4 e=textureLod(scene,uv+d*vec2(.6,.6),0.);
  vec4 luma=vec4(.23,.54,.14,.28);
  vec2 gradient=vec2(dot(b+e-a-c,luma),dot(e+c-a-b,luma));
  float mag=length(gradient);
  if(mag<.09)return m;
  vec2 along=d*vec2(-gradient.y,gradient.x)/mag;
  vec4 pair=textureLod(scene,uv-along*.89,0.)+textureLod(scene,uv+along*.89,0.);
  return mix(m,.22*pair+.14*(a+b+c+e),.8*smoothstep(.09,.72,mag));
}
void main(){
  vec2 p=uv-.5;
  float depth=log2(size.y/1080.);
  vec4 raw=sampleGlass();
  vec3 c=raw.rgb;
  vec3 glow=.19*textureLod(scene,uv,2.7+depth).rgb+.149*textureLod(scene,uv,4.9+depth).rgb+.12*textureLod(scene,uv,7.4+depth).rgb;
  float h=heightScale();
  vec3 bg=vec3(.009,.012,.027);
  bg+=mix(vec3(.018,.04,.085),vec3(.061,.02,.060),smoothstep(-.2,.2,p.x))
      *gauss((abs(p.x)-.25)*5.3)*gauss(p.y*3.3/h);
  float ground=p.y/h+.385;
  if(ground<.05){
    vec2 q=vec2(uv.x,.5-h*(.39+ground*1.8));
    vec3 floorColor=textureLod(scene,q,4.5+depth+abs(ground)*14.).rgb;
    bg+=floorColor*.49*gauss(ground*9.5);
    vec3 pool=textureLod(scene,vec2(uv.x,.5-.224*h),6.6+depth).rgb;
    bg+=pool*(.097+.13*gauss((ground+.044)*51.))*gauss((ground+.05)*21.);
  }
  c+=glow+bg*(1.-raw.a);
  c=mix(vec3(dot(c,vec3(.23,.67,.1))),c,chroma)*light;
  c=mix(c,1.-.29*exp(-(c-.71)/.29),step(vec3(.71),c));
  c+=(hash(gl_FragCoord.xy)-hash(gl_FragCoord.yx+53.))*.006;
  color=vec4(c,1.);
}`;

  function program(vs,fs){
    const p=gl.createProgram();
    for(const [kind,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
      const shader=gl.createShader(kind);
      gl.shaderSource(shader,shared+src);
      gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(p,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const names=['time','size','light','fractures','chroma'];
    const loc=Object.fromEntries(names.map(key=>[key,gl.getUniformLocation(p,key)]));
    return (time,settings)=>{
      gl.useProgram(p);
      gl.uniform2f(loc.size,gl.canvas.width,gl.canvas.height);
      gl.uniform1f(loc.time,time);
      gl.uniform1f(loc.light,settings.light/100);
      gl.uniform1f(loc.fractures,settings.fractures ? 1 : 0);
      gl.uniform1f(loc.chroma,settings.chroma/100);
    };
  }
  const paint=program(form,glass),post=program(screen,finish);
  const mesh=gl.createVertexArray();
  gl.bindVertexArray(mesh);
  const rows=512,cols=80;
  const verts=new Float32Array((rows+1)*(cols+1)*2);
  const indices=new Uint16Array(rows*cols*6);
  let k=0;
  for(let i=0;i<=rows;i++){
    for(let j=0;j<=cols;j++){
      const at=i*(cols+1)+j;
      verts[2*at]=i/rows;
      verts[2*at+1]=j/cols;
      if(i===rows||j===cols)continue;
      const next=at+cols+1;
      indices.set([at,at+1,next,next,at+1,next+1],k);
      k+=6;
    }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,verts,gl.STATIC_DRAW);
  gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  gl.enableVertexAttribArray(0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
  gl.bindVertexArray(null);

  const fb=gl.createFramebuffer(),tex=gl.createTexture(),target=gl.TEXTURE_2D;
  const depth=gl.createRenderbuffer();
  gl.bindTexture(target,tex);
  gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  for(const wrap of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(target,wrap,gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,target,tex,0);
  gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
  function resize(){
    const {width,height}=gl.canvas;
    gl.viewport(0,0,width,height);
    gl.texImage2D(target,0,gl.RGBA8,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,width,height);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw Error('Incomplete glass framebuffer');
  }
  function draw(time,settings){
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.bindVertexArray(mesh);
    paint(time,settings);
    gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
    gl.bindVertexArray(null);
    gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.generateMipmap(target);
    post(time,settings);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
  return {resize,draw};
}
