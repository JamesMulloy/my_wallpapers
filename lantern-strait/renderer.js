'use strict';

function createStrait(gl) {
  function program(v,f) {
    const p=gl.createProgram();
    for(const [type,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]) {
      const s=gl.createShader(type);
      gl.shaderSource(s,src);
      gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(p,s);gl.deleteShader(s);
    }
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
    gl.useProgram(p);
    const u={};
    for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
      const name=gl.getActiveUniform(p,i).name;
      u[name]=gl.getUniformLocation(p,name);
    }
    return {p,u};
  }
  const sky=program(triangle,atmosphere), composite=program(triangle,crossing);
  let next=0;
  function texture(name,repeat=false) {
    const tex=gl.createTexture(),id=next++;
    gl.activeTexture(gl.TEXTURE0+id);gl.bindTexture(gl.TEXTURE_2D,tex);
    const wrap=repeat?gl.REPEAT:gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wrap);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wrap);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    for(const stage of [sky,composite]) if(stage.u[name]) {
      gl.useProgram(stage.p);
      gl.uniform1i(stage.u[name],id);
    }
    return tex;
  }
  function plate(name,canvas) {
    texture(name);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    canvas.width=1;
  }
  let seed=39142;
  const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const {canvas:scene,skyline}=paintStrait();
  const art=scene.getContext('2d');
  const foot=art.getImageData(0,96+685,4096,114);
  const edge=foot.data;
  const depth=new Uint8Array(4096);
  const raw=new Uint8Array(4096);
  for(let i=0;i<4096;i++) {
    let j=113;
    while(j>1 && edge[(j*4096+i)*4+3]<128) j--;
    raw[i]=j-1;
  }
  // The masonry ends at several different depths. Round off abrupt changes
  // in the shore profile and extend the rock through any cracks under ledges.
  for(let i=0;i<4096;i++) {
    let d=0;
    for(let j=-18;j<=18;j++)d+=raw[Math.max(0,Math.min(4095,i+j))]*(19-Math.abs(j));
    depth[i]=Math.round(2*d/361);
    for(let j=1;j<114;j++){
      const at=(j*4096+i)*4;
      if(edge[at+3]<128)edge.copyWithin(at,at-16384,at-16380);
    }
  }
  art.putImageData(foot,0,781);
  plate('cliffs',scene);
  plate('junk',paintJunk());
  texture('skyline');
  const heights=Uint8Array.from(skyline,v=>Math.min(255,Math.max(0,(v-211)*.5)));
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,4096,1,0,gl.RED,gl.UNSIGNED_BYTE,heights);
  texture('coast');
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,4096,1,0,gl.RED,gl.UNSIGNED_BYTE,depth);
  texture('field',true);
  const noise=new Uint8Array(65536);
  for(let i=0;i<noise.length;i++)noise[i]=random()*256;
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,noise);
  const target=texture('upper');
  const framebuffer=gl.createFramebuffer();
  const flight=createFlight(gl,program,random);
  let bw=0,bh=0,span=0,horizon=0;
  return (t,view,s)=>{
    const width=gl.drawingBufferWidth,height=gl.drawingBufferHeight;
    gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);
    if(bw!==width || bh!==height) {
      bw=width;bh=height;
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,bw,bh,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,target,0);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Reflection buffer unavailable');
    }
    const {sin,cos}=Math;
    const w=view.w+view.gap;
    const wide=Math.min(1,Math.max(0,(w-1920)/1920));
    const field=3240+600*wide;
    const factor=Math.min(.79+.21*wide,w/1600)*s.scale/100;
    const x=w*(.5+832/field)+factor*(32*sin(.071*t)+12*cos(.14*t)-view.dx*28);
    const y=767+4.5*sin(t*.86)+2*sin(t*1.54)-view.dy*9;
    const roll=.011*cos(t*.86)+.006*sin(1.24*t);
    if(w!==span){
      horizon=solarHorizon(heights,w,field);
      span=w;
    }
    const {late,elevation,night}=sunlight(s,t,horizon);
    function start(stage){
      gl.useProgram(stage.p);
      const u=stage.u;
      gl.uniform4f(u.camera,w,field,view.dx*16,view.dy*7);
      gl.uniform1f(u.time,t);
      gl.uniform2f(u.sun,elevation,night);
      gl.uniform4f(u.effects,+s.falls,+s.glow,s.light/100,late);
    }
    gl.viewport(0,0,bw,bh);
    start(sky);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0,0,bw,Math.ceil(bh*.75));
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.disable(gl.SCISSOR_TEST);
    flight(t,w,field,view.dx,view.dy,s,late);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    start(composite);
    gl.uniform4f(composite.u.hull,x,y,factor,roll);
    gl.uniform1f(composite.u.gap,view.gap);
    gl.uniform1f(composite.u.brightness,s.brightness/100);
    gl.drawArrays(gl.TRIANGLES,0,3);
  };
}
