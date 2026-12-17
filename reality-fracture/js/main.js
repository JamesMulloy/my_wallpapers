'use strict';

function createRenderer(gl, images) {
  function shader(type, source) {
    const s=gl.createShader(type);
    gl.shaderSource(s,source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    return s;
  }
  function program(vs,fs) {
    const p=gl.createProgram();
    gl.attachShader(p,shader(gl.VERTEX_SHADER,vs));
    gl.attachShader(p,shader(gl.FRAGMENT_SHADER,fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const loc=name=>gl.getUniformLocation(p,name);
    gl.useProgram(p);
    gl.uniform1i(loc('rift'),0);
    gl.uniform1i(loc('primary'),1);
    gl.uniform1i(loc('outerAtlas'),2);
    return {p, time:loc('time'),mouse:loc('mouse'),view:loc('view'),glow:loc('glow'),brightness:loc('brightness')};
  }
  const sky=program(skyVertex,skyFragment);
  const shards=program(glassVertex,glassFragment);
  const stars=program(starsVertex,starsFragment);
  images.forEach((image,i)=>{
    gl.activeTexture(gl.TEXTURE0+i);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
  });
  const {vertices,indices,firstWorld,lastWorld}=fractureMesh();
  const count=indices.length;
  const vao=gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
  let offset=0;
  [3,4,4,2].forEach((size,i)=>{
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,size,gl.FLOAT,false,52,offset);
    offset+=4*size;
  });
  gl.bindVertexArray(null);
  gl.frontFace(gl.CW);
  gl.blendFunc(gl.ONE,gl.ONE);
  function use(pass,t,view,s) {
    gl.useProgram(pass.p);
    gl.uniform1f(pass.time,t);
    gl.uniform2f(pass.mouse,view.x,view.y);
    gl.uniform3f(pass.view,view.aspect,view.gap,gl.drawingBufferHeight);
    gl.uniform1f(pass.glow,s.glow*.01);
    gl.uniform1f(pass.brightness,s.brightness*.01);
  }
  return (t,view,s)=>{
    gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
    use(sky,t,view,s);
    gl.drawArrays(gl.TRIANGLES,0,3);
    use(shards,t,view,s);
    gl.enable(gl.CULL_FACE);
    gl.bindVertexArray(vao);
    const first=s.debris ? 0 : firstWorld;
    gl.drawElements(gl.TRIANGLES,(s.debris ? count : lastWorld)-first,gl.UNSIGNED_SHORT,first*2);
    gl.bindVertexArray(null);
    gl.disable(gl.CULL_FACE);
    if(s.sparks) {
      use(stars,t,view,s);
      gl.enable(gl.BLEND);
      gl.drawArrays(gl.POINTS,0,s.quality==='low' ? 680 : 1450);
      gl.disable(gl.BLEND);
    }
  };
}

(() => {
  const canvas=document.querySelector('canvas');
  const gl=canvas.getContext('webgl2',{alpha:false,depth:false,stencil:false,
    antialias:true,powerPreference:'low-power'});
  const s=W.S={parallax:70,speed:100,glow:100,debris:true,sparks:true,bezel:0,brightness:100,quality:'medium'};
  const budgets={low:2e6,medium:4.2e6,high:8.5e6};
  const ranges={parallax:[0,100],speed:[0,200],glow:[20,150],bezel:[0,200],brightness:[20,100]};
  const view={x:0,y:0,aspect:1,gap:0};
  let mx=0,my=0,elapsed=0,last=null,deadline=0,fps=30;
  let draw,paused=false,pending=0;
  function request() {
    if (!pending && draw) pending=requestAnimationFrame(frame);
  }
  function refresh() {
    last=null;
    deadline=0;
    request();
  }
  function frame(now) {
    pending=0;
    if (!draw) return;
    const live=!paused && !document.hidden;
    if (live && !window.__driftwall && now+1<deadline) return request();
    const ms=1000/fps;
    deadline=(deadline && now-deadline<ms ? deadline : now)+ms;
    const dt=last===null ? 0 : Math.max(0,Math.min(window.__driftwall?.softwareRendering ? .25 : .1,(now-last)*.001));
    last=now;
    if (live) elapsed+=dt*s.speed*.01;
    const dx=mx*s.parallax*.01-view.x, dy=my*s.parallax*.01-view.y;
    const moving=Math.abs(dx)+Math.abs(dy)>.00015;
    const ease=live ? (moving ? 1-Math.exp(-dt*6.5) : 1) : 0;
    view.x+=dx*ease;
    view.y+=dy*ease;
    draw(elapsed,view,s);
    if (!canvas.classList.contains('live')) canvas.classList.add('live');
    if (W.building) { W.buildGen++; W.building=false; }
    if (live && (s.speed || moving)) request();
    else last=null;
  }
  function resize() {
    const w=Math.max(innerWidth,1), h=Math.max(innerHeight,1);
    const scale=Math.min(devicePixelRatio,Math.sqrt(budgets[s.quality]/(w*h)),8192/w,8192/h);
    const width=Math.max(1,Math.round(w*scale)),height=Math.max(1,Math.round(h*scale));
    if(canvas.width!==width) canvas.width=width;
    if(canvas.height!==height) canvas.height=height;
    view.aspect=w/h;
    view.gap=view.aspect>=2.5 ? s.bezel/(h*devicePixelRatio) : 0;
    refresh();
  }
  function apply(props) {
    for (const key of Object.keys(s)) {
      const v=props[key]?.value;
      if (v==null) continue;
      if(key==='quality') {
        if(Object.hasOwn(budgets,v)) s.quality=v;
      } else if (ranges[key]) {
        const [lo,hi]=ranges[key];
        if (Number.isFinite(+v)) s[key]=Math.min(hi,Math.max(lo,+v));
      } else s[key]=v===true || v==='true' || v===1;
    }
    if(!s.parallax) view.x=view.y=0;
    if(!gl) document.body.style.opacity=s.brightness/100;
    resize();
  }
  window.wallpaperPropertyListener={
    applyUserProperties:apply,
    applyGeneralProperties(p) { if(+p.fps>0) fps=Math.min(144,+p.fps); refresh(); },
    setPaused(value) {
      paused=value;
      if(paused && pending) { cancelAnimationFrame(pending); pending=0; }
      if(!paused) refresh();
    }
  };
  apply(Object.fromEntries(Array.from(new URLSearchParams(location.search),([k,value])=>[k,{value}])));
  if(!gl) { W.building=false; return; }
  function aim(x,y) {
    if(paused || document.hidden || !s.parallax) return;
    mx=Math.min(1,Math.max(-1,x));
    my=Math.min(1,Math.max(-1,y));
    request();
  }
  addEventListener('mousemove',e=>aim(2*e.clientX/innerWidth-1,2*e.clientY/innerHeight-1));
  document.addEventListener('mouseleave',()=>aim(0,0));
  addEventListener('resize',resize);
  document.addEventListener('visibilitychange',refresh);

  let generation=0;
  async function initialize() {
    const current=++generation;
    W.building=true;
    const images=[];
    try {
      const results=await Promise.allSettled(Object.entries(textures).map(async ([name,src])=>{
        const response=await fetch(src);
        images[name]=await createImageBitmap(await response.blob());
      }));
      if (current!==generation || gl.isContextLost()) return;
      const failed=results.find(result=>result.status==='rejected');
      if (failed) throw failed.reason;
      draw=createRenderer(gl,images);
      resize();
    } catch (error) {
      if (current===generation) { W.building=false; console.error(error); }
    } finally {
      for (const image of Object.values(images)) image.close();
    }
  }
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    generation++;
    draw=null;
    W.building=false;
    canvas.classList.remove('live');
  });
  canvas.addEventListener('webglcontextrestored',initialize);
  initialize();
})();
