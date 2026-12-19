'use strict';

(() => {
  const canvas=document.querySelector('canvas');
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,stencil:false,depth:false,powerPreference:'low-power'});
  if(!gl) {W.building=false;return;}
  const s={bezel:0,parallax:55,vertical:25,speed:100,light:100,brightness:100,scale:90,falls:true,glow:true,birds:true,sunmode:'local',latitude:42.5,longitude:-71,quality:'medium'};
  const ranges={bezel:[0,200],parallax:[0,100],vertical:[0,100],latitude:[-90,90],longitude:[-180,180],speed:[0,200],light:[0,150],brightness:[25,115],scale:[65,112]};
  const budgets={low:2.1e6,medium:4.2e6,high:8.5e6};
  const view={w:3840,gap:0,dx:0,dy:0};
  const query=new URLSearchParams(location.search);
  let time=Math.max(0,Math.min(86400,Number(query.get('time'))||0));
  let render,paused=false,last=null,next=0,id=0,fps=30,mx=0,my=0;
  let clockTimer;
  function request(){
    clearTimeout(clockTimer);
    if(render && !id)id=requestAnimationFrame(tick);
  }
  function tick(now){
    id=0;
    if(!render)return;
    const live=!paused&&!document.hidden;
    if(live&&!window.__driftwall&&now+1<next)return request();
    const period=1000/fps;
    next=(now-next<period?next:now)+period;
    const dt=live&&last!==null?Math.min(.15,Math.max(0,(now-last)*.001)):0;
    last=now;
    time+=dt*s.speed/100;
    const x=mx*s.parallax*.01-view.dx,y=my*s.parallax*s.vertical*.0001-view.dy;
    const k=1-Math.exp(-dt*3.4);
    view.dx+=x*k;view.dy+=y*k;
    render(time,view,s);
    canvas.classList.add('ready');
    if(live&&(s.speed>0||Math.abs(x)+Math.abs(y)>.001))request();
    else {
      last=null;
      // Motion speed zero freezes the ship and waves. Keep local light current.
      if(live && s.sunmode==='local') clockTimer=setTimeout(request,10000);
    }
  }
  function refresh(){last=null;next=0;request();}
  function resize(){
    const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight);
    const ratio=Math.min(devicePixelRatio,Math.sqrt(budgets[s.quality]/(w*h)),8192/w,4320/h);
    const width=Math.max(1,Math.round(w*ratio)), height=Math.max(1,Math.round(h*ratio));
    if(canvas.width!==width)canvas.width=width;
    if(canvas.height!==height)canvas.height=height;
    view.w=1080*w/h;
    view.gap=w/h>=2.5?s.bezel*1080/(h*devicePixelRatio):0;
    refresh();
  }
  function applyUserProperties(props) {
    for(const name of Object.keys(s)){
      const v=props[name]?.value;
      if(v==null)continue;
      if(name==='quality'){
        if(Object.hasOwn(budgets,v))s.quality=v;
      }else if(name==='sunmode'){
        if(['local','loop','fixed'].includes(v))s.sunmode=v;
      }else if(ranges[name]){
        const [lo,hi]=ranges[name];
        if(Number.isFinite(+v))s[name]=Math.min(hi,Math.max(lo,+v));
      }else s[name]=v===true||v===1||v==='true';
    }
    if(!s.parallax)view.dx=view.dy=0;
    if(!s.vertical)view.dy=0;
    resize();
  }
  window.wallpaperPropertyListener={
    applyUserProperties,
    setPaused(value){paused=value;clearTimeout(clockTimer);if(!value)refresh();},
    applyGeneralProperties(p){if(+p.fps>0)fps=Math.min(144,+p.fps);refresh();}
  };
  applyUserProperties(Object.fromEntries(Array.from(query,([k,value])=>[k,{value}])));
  addEventListener('resize',resize);
  document.addEventListener('visibilitychange',refresh);
  addEventListener('mousemove',e=>{
    if(paused||!s.parallax)return;
    mx=e.clientX*2/innerWidth-1;my=e.clientY*2/innerHeight-1;request();
  });
  document.addEventListener('mouseleave',()=>{mx=my=0;request();});
  function init(){
    W.building=true;
    try{render=createStrait(gl);resize();}
    catch(error){console.error(error.message);}
    finally{W.building=false;}
  }
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();canvas.classList.remove('ready');render=null;
    if(id)cancelAnimationFrame(id);
    id=0;
  });
  canvas.addEventListener('webglcontextrestored',init);
  init();
})();
