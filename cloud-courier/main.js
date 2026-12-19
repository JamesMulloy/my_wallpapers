'use strict';

window.W={building:true};
(() => {
  const canvas=document.querySelector('canvas');
  const g=canvas.getContext('2d',{alpha:false});
  const s={speed:100,fleet:true,stars:true,parallax:45,brightness:100,bezel:0};
  const limits={speed:[0,200],parallax:[0,100],brightness:[25,100],bezel:[0,200]};
  let render, banks, w, gap, paused=false, fps=30, last=null, id=0, deadline=0;
  let mx=0,my=0,dx=0,dy=0;
  const params=new URLSearchParams(location.search);
  let t=Math.max(0,Math.min(86400,Number(params.get('time'))||0));
  function request(){
    if(!id && render) id=requestAnimationFrame(frame);
  }
  function frame(now) {
    id=0;
    const live=!paused && !document.hidden;
    if(live && !window.__driftwall && now<deadline-1) return request();
    const interval=1000/fps;
    deadline=(now-deadline<interval?deadline:now)+interval;
    const dt=last===null || !live ? 0 : Math.max(0,Math.min(.15,(now-last)/1000));
    last=now;
    t+=dt*s.speed/100;
    const k=1-Math.exp(-dt*4);
    dx+=(mx*s.parallax*.01-dx)*k;
    dy+=(my*s.parallax*.01-dy)*k;
    const scale=canvas.height/1080;
    const mid=Math.floor(canvas.width/2);
    for(let side=0;side<(gap?2:1);side++) {
      g.save();
      if(gap) {
        g.beginPath();g.rect(side*mid,0,side?canvas.width-mid:mid,canvas.height);g.clip();
      }
      g.setTransform(scale,0,0,scale,-side*gap*scale,0);
      render(g,t,s,dx,dy);
      g.restore();
    }
    const moving=Math.abs(mx*s.parallax*.01-dx)+Math.abs(my*s.parallax*.01-dy)>.001;
    if(live && (s.speed || moving)) request();
    else last=null;
  }
  function resize() {
    if(!banks) return;
    const a=Math.max(1,innerWidth), b=Math.max(1,innerHeight);
    const ratio=Math.min(devicePixelRatio,Math.sqrt(8.5e6/(a*b)),8192/a,4320/b);
    const width=Math.max(1,Math.round(a*ratio)), height=Math.max(1,Math.round(b*ratio));
    const newGap=a/b>=2.5?s.bezel*1080/(b*devicePixelRatio):0;
    if(!render || width!==canvas.width || height!==canvas.height || gap!==newGap) {
      gap=newGap;
      canvas.width=width; canvas.height=height;
      w=1080*width/height+gap;
      render=panorama(w,height/1080,banks);
    }
    deadline=0; last=null;
    request();
  }
  function applyUserProperties(p) {
    for(const key of Object.keys(s)) {
      const v=p[key]?.value;
      if(v==null) continue;
      if(key in limits) {
        const [lo,hi]=limits[key];
        if(Number.isFinite(+v)) s[key]=Math.max(lo,Math.min(hi,+v));
      } else s[key]=v===true || v==='true' || v===1;
    }
    if(!s.parallax) dx=dy=0;
    document.body.style.opacity=s.brightness/100;
    resize();
  }
  window.wallpaperPropertyListener={
    applyUserProperties,
    applyGeneralProperties(p){if(+p.fps>0) fps=Math.min(144,+p.fps);deadline=0;request();},
    setPaused(value){paused=value;last=null;deadline=0;if(!paused)request();}
  };
  applyUserProperties(Object.fromEntries(Array.from(params,([k,value])=>[k,{value}])));
  addEventListener('resize',resize);
  document.addEventListener('visibilitychange',()=>{last=null;deadline=0;request();});
  addEventListener('mousemove',e=>{
    if(paused || !s.parallax) return;
    mx=2*e.clientX/innerWidth-1;my=2*e.clientY/innerHeight-1;request();
  });
  document.addEventListener('mouseleave',()=>{mx=my=0;request();});
  Promise.all([0,1,2,3,4].map(async i=>{
    const img=new Image();
    img.src='bank'+i+'.webp';
    await img.decode();
    return img;
  })).then(images=>{
    banks=images;
    resize();
    W.building=false;
  }).catch(err=>{W.building=false;canvas.hidden=true;console.error(err);});
})();
