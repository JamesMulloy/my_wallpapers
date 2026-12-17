'use strict';

window.W = { building: true };
(() => {
  const canvas = document.querySelector('canvas');
  const gl = canvas.getContext('webgl2', { alpha:false, depth:false, stencil:false,
    antialias:false, powerPreference:'low-power' });
  if (!gl) { W.building=false; return; }

  const S = { bezel:0, parallax:45, speed:100, moons:true, rings:100, rocks:true, stars:100, zoom:100, minor:true,
    brightness:100, quality:'medium' };
  const ranges = { bezel:[0,200], parallax:[0,100], speed:[0,200],
    rings:[30,150], stars:[0,160], zoom:[70,112], brightness:[25,115] };
  const budgets = { low:2e6, medium:4.2e6, high:8.5e6 };
  const view = {dx:0,dy:0};
  let draw, pending=0, paused=false, last=null, elapsed=0, deadline=0, fps=30;
  let mouseX=0, mouseY=0;

  function schedule() {
    if (!pending && draw) pending=requestAnimationFrame(frame);
  }
  function refresh() {
    last=null;
    deadline=0;
    schedule();
  }
  function frame(now) {
    pending=0;
    if (!draw) return;
    const live=!document.hidden && !paused;
    if (live && !window.__driftwall && now+1<deadline) return schedule();
    const interval=1000/fps;
    deadline=(deadline && now-deadline<interval ? deadline : now)+interval;
    const dt=last===null?0:Math.max(0,Math.min(window.__driftwall?.softwareRendering ? 250 : 150,now-last));
    last=now;
    if (live) elapsed+=dt*S.speed/100000;
    const mx=mouseX*S.parallax*.38-view.dx, my=mouseY*S.parallax*.23-view.dy;
    const moving=Math.abs(mx)+Math.abs(my)>.01;
    const k=live ? (moving ? 1-Math.exp(-dt/225) : 1) : 0;
    view.dx+=k*mx;
    view.dy+=k*my;
    draw(elapsed,view,S);
    if (!canvas.classList.contains('live')) canvas.classList.add('live');
    if (live && (S.speed || moving)) schedule();
    else last=null;
  }
  function resize() {
    const w=Math.max(1,innerWidth), h=Math.max(1,innerHeight);
    const scale=Math.min(devicePixelRatio,Math.sqrt(budgets[S.quality]/(w*h)),8192/w,8192/h);
    const width=Math.max(1,Math.round(w*scale)), height=Math.max(1,Math.round(h*scale));
    if (canvas.width!==width) canvas.width=width;
    if (canvas.height!==height) canvas.height=height;
    view.h=1080;
    view.w=1080*w/h;
    view.gap=w/h>=2.5?S.bezel*1080/(h*devicePixelRatio):0;
    refresh();
  }
  function apply(props) {
    for (const name of Object.keys(S)) {
      const v=props[name]?.value;
      if (v==null) continue;
      if (name==='quality') {
        if (Object.hasOwn(budgets,v)) S.quality=v;
      } else if (ranges[name]) {
        const [lo,hi]=ranges[name];
        if (Number.isFinite(+v)) S[name]=Math.max(lo,Math.min(hi,+v));
      } else S[name]=v===true || v==='true' || v===1;
    }
    if (!S.parallax) view.dx=view.dy=0;
    document.body.style.opacity=draw ? 1 : Math.min(1,S.brightness/100);
    resize();
  }
  window.wallpaperPropertyListener = {
    applyUserProperties:apply,
    applyGeneralProperties(p) { if (+p.fps>0) fps=Math.min(144,+p.fps); refresh(); },
    setPaused(value) {
      paused=value;
      if (paused && pending) { cancelAnimationFrame(pending); pending=0; }
      if (!paused) refresh();
    }
  };
  function aim(x,y) {
    if (paused || document.hidden || !S.parallax) return;
    mouseX=x; mouseY=y;
    schedule();
  }
  addEventListener('mousemove',e=>aim(e.clientX*2/innerWidth-1,e.clientY*2/innerHeight-1));
  document.addEventListener('mouseleave',()=>aim(0,0));
  addEventListener('resize',resize);
  document.addEventListener('visibilitychange',refresh);
  apply(Object.fromEntries(Array.from(new URLSearchParams(location.search),([k,value])=>[k,{value}])));

  let generation=0;
  async function initialize() {
    const current=++generation;
    W.building=true;
    const images={};
    try {
      const results=await Promise.allSettled(Object.entries(plates).map(async ([name,src])=>{
        const response=await fetch(src);
        images[name]=await createImageBitmap(await response.blob());
      }));
      if (current!==generation || gl.isContextLost()) return;
      const failed=results.find(result=>result.status==='rejected');
      if (failed) throw failed.reason;
      draw=createOrbit(gl,images);
      document.body.style.opacity=1;
      W.building=false;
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
