'use strict';

function createOrbit(gl, images) {
  const program = gl.createProgram();
  function attach(type, code) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh,code);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));
    gl.attachShader(program,sh);
    gl.deleteShader(sh);
  }
  attach(gl.VERTEX_SHADER,vertex);
  attach(gl.FRAGMENT_SHADER,fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const uniform = name => gl.getUniformLocation(program,name);
  const camera = uniform('camera'), time = uniform('t'), moon = uniform('moon');
  const sun = uniform('sun'), drift = uniform('drift'), extent = uniform('extent');
  const exposure = uniform('exposure');
  let seed = 237153, unit = 0;
  function random() {
    seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
    return seed / 4294967296;
  }
  function sampler(name,repeat) {
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.uniform1i(uniform(name),unit++);
    const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wrap);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wrap);
  }
  for (const [name,img] of Object.entries(images)) {
    sampler(name,false);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  }
  sampler('field',true);
  const field = new Uint8Array(256*256);
  for (let i=0;i<field.length;i++) field[i]=random()*256;
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,field);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);

  function batch(source,usage) {
    const vao=gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,source,usage);
    for (let i=0;i<3;i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i,4,gl.FLOAT,false,48,i*16);
      gl.vertexAttribDivisor(i,1);
    }
    return vao;
  }
  const data = new Float32Array(12*64);
  let at = 0;
  function quad(kind,x,y,w,h,angle=0,alpha=1,id=0,r=1,g=1,b=1) {
    data[at++]=x; data[at++]=y; data[at++]=w; data[at++]=h;
    data[at++]=angle; data[at++]=kind; data[at++]=id; data[at++]=0;
    data[at++]=r; data[at++]=g; data[at++]=b; data[at++]=alpha;
  }
  const ice = [.29,.68,1], orange = [1,.32,.075], white = [1,.92,.8];
  function light(x,y,w,h,c,a,theta=0) {
    quad(4,x,y,w,h,theta,a,0,c[0],c[1],c[2]);
  }
  const {sin,cos,pow} = Math;
  const wrap = n => n-Math.floor(n);
  const scatter = () => (random()+random()+random()-1.5);
  const gritCount=1150, beltCount=760;
  const firstGrit=1, firstRock=firstGrit+gritCount, backgroundCount=firstRock+beltCount;
  const seeds=new Float32Array(12*backgroundCount);
  for (let i=0;i<beltCount;i++) {
    const x=random(), depth=pow(random(),3);
    const y=scatter()*(95+depth*340), speed=3+depth*14+random()*2;
    const size=2+depth*depth*(10+random()*29), spin=scatter()*.022;
    const angle=scatter()*2.5, aspect=(.65+random()*.5)*(x<.25?-1:1);
    seeds.set([x,y,size*aspect,size, angle,-2,i%6,speed, spin,0,0,.45+random()*.54],12*(firstRock+i));
  }
  for (let i=0;i<gritCount;i++) {
    const x=random(), y=scatter()*145, size=1+random()*4;
    seeds.set([x,y,size*1.6,size, -.22,-1,0,3+random()*8, random()*6.28,0,0,0],12*(firstGrit+i));
  }
  const background=batch(seeds,gl.STATIC_DRAW);
  const ships=batch(data.byteLength,gl.DYNAMIC_DRAW);
  // A few very close rocks at the margins frame the ship. Drift them on
  // independent orbits, keeping the line of sight to the bridge clear.
  const near = [
    [-.014,746,333,2,.28],[.063,878,87,4,.08],[.111,1020,174,1,-.52],
    [.423,880,61,5,.4],[.461,986,139,0,.38],[.545,1110,276,1,.21],
    [.968,90,123,4,1.05],[1.02,134,322,5,-.38],[.884,137,57,2,1.3]
  ];
  // Nozzle centers and semiaxes measured in the 2172 x 724 hull plate.
  const drives = [[1935,136,80,119],[2094,228,68,105],[1885,432,83,125],[2082,499,72,114]];
  const beacons = [[1277,39],[313,345],[674,286]];
  const formation = [0,-39,21];
  function tug(x,y,w,t,thrust) {
    const s=w/2172;
    quad(1,x,y,w,w/3);
    if (thrust>0) for (const [u,v,rx,ry] of drives) {
      const ex=x+(u-1086)*s, ey=y+(v-362)*s;
      const angle=.11+(v-320)*.00031;
      const a=thrust*(.92+.06*sin(t*1.42+v)+.02*sin(t*7+u));
      quad(3,ex+4*rx*s*cos(angle),ey+4*rx*s*sin(angle),16*rx*s,6*ry*s,angle,a,v);
      light(ex,ey,w*.34,w*.33,ice,a*.15);
    }
    light(x+66*s,y-125*s,210*s,67*s,orange,.34,-.16);
    for (const [u,v] of beacons) {
      const bx=x+(u-1086)*s, by=y+(v-362)*s;
      const blink = pow(.5+.5*cos(t*2.23+u*.005),32);
      light(bx,by,50*s,50*s,orange,.18+.95*blink);
      light(bx,by,11*s,11*s,white,.68+blink);
    }
  }
  function convoy(t,w,y) {
    // The pilots sweep through the gap in a loose echelon.
    const x=w+550-wrap(.48+t/63)*(w+1150);
    const slope=.082;
    for (let i=0;i<3;i++) {
      const bx=x+i*92, by=y+(bx-w*.5)*slope+formation[i]+12*sin(.21*t+i);
      const s=i===0?1:.67;
      quad(1,bx,by,53*s,18*s,slope);
      light(bx+77*s,by+6*s,162*s,4*s,ice,.56,slope);
      light(bx+22*s,by,45*s,25*s,ice,.7);
      light(bx+22*s,by,11*s,9*s,white,1.6);
    }
  }
  return function draw(t,view,S) {
    const {w,h,gap,dx,dy} = view;
    const span = w+gap;
    const dual = Math.min(1,Math.max(0,(span-1920)/1920));
    const radius = Math.min(336,h*.316,span*.144);
    const mx=span*(.213+.04*dual)-dx*.28, my=h*.428-dy*.28;
    // The diamond of sunlight slips behind the limb about once every
    // two minutes. Moon, ring plane, hull and rocks share this light.
    const phase=t*.05236;
    const theta=-.53+.23*sin(phase);
    const lightLevel=S.eclipse ? .5+.5*cos(phase) : 1;
    gl.uniform1f(exposure,lightLevel);
    gl.uniform1f(time,t);
    gl.uniform1f(extent,span);
    gl.uniform2f(drift,dx,dy);
    gl.uniform3f(moon,mx,my,radius);
    gl.uniform2f(sun,cos(theta),sin(theta));
    at=0;
    if (S.escorts) convoy(t,span,h*.57-dy*.65);
    const width=Math.min(span*.458,1260,h*1.3);
    const x=span*(.704+.036*dual)+22*sin(t*.151)-dx;
    const y=h*(.466-.065*dual)+16*sin(t*.24)+6*sin(t*.412)-dy;
    tug(x,y,width,t,S.thrust*.01);
    if (S.debris) for (const [px,py,d,id,a] of near) {
      const scale = .6+.4*dual;
      const rx=px*span-dx*1.8+sin(.091*t+id)*d*.25;
      const ry=py*h/1080-dy*1.8+cos(.117*t+py)*d*.103;
      quad(2,rx,ry,(px<.25?-1:1)*d*scale,d*scale,a+.2*sin(t*.055+px),1,id,.8,.8,.89);
    }
    gl.bufferSubData(gl.ARRAY_BUFFER,0,data,0,at);
    const sw=gl.drawingBufferWidth, sh=gl.drawingBufferHeight;
    const panels=gap?2:1;
    for (let i=0;i<panels;i++) {
      const start=Math.floor(i*sw/panels), end=Math.floor((i+1)*sw/panels);
      gl.viewport(start,0,end-start,sh);
      gl.uniform4f(camera,start/sw*w+i*gap,0,(end-start)/sw*w,h);
      gl.bindVertexArray(background);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,S.debris ? backgroundCount : firstGrit);
      gl.bindVertexArray(ships);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,at/12);
    }
  };
}
