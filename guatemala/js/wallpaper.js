'use strict';

const W = window.W = { building: true, buildGen: 0 };
(() => {
  const S=W.S={
    light:'local', latitude:42.47, longitude:-70.95,
    motion:100, texture:100, interactive:true, brightness:100
  };
  const limits={latitude:[-90,90],longitude:[-180,180],motion:[0,150],texture:[0,150],brightness:[40,130]};
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  function update(key,value) {
    if (!Object.hasOwn(S,key)) return;
    if (key==='light') {
      if (['local','passing','sun','dusk'].includes(value)) S.light=value;
    } else if (key==='interactive') S.interactive=['1','true'].includes(String(value));
    else if (Number.isFinite(+value)) S[key]=clamp(+value,...limits[key]);
  }
  for (const pair of new URLSearchParams(location.search)) update(...pair);

  let canvas=document.querySelector('canvas'), renderer, needBuild=true;
  let time=0, last=0, deadline=0, pending=0, fps=30, solarTimer=0;
  let hostPaused=false, held=false, dirty=true, lost=false;
  const pointer=[.5,.5,0], aim=[.5,.5], impact=[.5,.5,-20];
  let touched=-10;
  function invalidate() {
    dirty=true;
    if (!pending && !lost) pending=requestAnimationFrame(frame);
  }
  function wake() {
    clearTimeout(solarTimer);
    last=deadline=0;
    invalidate();
  }

  function twilight() {
    switch (S.light) {
      case 'sun': return 0;
      case 'dusk': return 1;
      case 'passing': return .5-.5*Math.cos(time*.038);
      default: return solarTwilight(Date.now(),S.latitude,S.longitude);
    }
  }

  function engine() {
    const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,depth:false});
    if (gl) {
      try { return glassRenderer(gl); }
      catch(err) {
        console.error(err);
        const fresh=canvas.cloneNode();
        canvas.replaceWith(fresh);
        canvas=fresh;
      }
    }
    const ctx=canvas.getContext('2d',{alpha:false});
    let image;
    return {
      build(scene) { image=scene.color; },
      draw(t,p,tap,s,dusk) {
        const w=canvas.width,h=canvas.height;
        const size=h*image.width/image.height;
        ctx.drawImage(image,(w-size)/2,0,size,h);
        ctx.fillStyle='rgba(8,22,53,'+(.42*dusk)+')';
        ctx.fillRect(0,0,w,h);
        const x=(.5+.44*Math.sin(.11*t))*w;
        const light=ctx.createRadialGradient(x,.4*h,0,x,.4*h,.67*h);
        light.addColorStop(0,'rgba(255,220,135,.18)');
        light.addColorStop(1,'rgba(255,231,189,0)');
        ctx.fillStyle=light;
        ctx.fillRect(0,0,w,h);
        canvas.style.filter='brightness('+s.brightness/100+')';
      }
    };
  }
  function frame(now) {
    pending=0;
    const active=!hostPaused && !document.hidden && !held;
    const playing=active && S.motion>0;
    if (playing) pending=requestAnimationFrame(frame);
    if (!dirty && (!playing || now<deadline-200/fps)) return;
    dirty=false;
    const dt=playing && last ? clamp((now-last)/1000,0,.25) : 0;
    last=now;
    deadline=(deadline && deadline>now-1000/fps ? deadline : now)+1000/fps;
    time+=dt*S.motion/100;
    if(needBuild) {
      ++W.buildGen;
      const dpr=Math.min(devicePixelRatio,2,Math.sqrt(8500000/Math.max(1,innerWidth*innerHeight)));
      canvas.width=Math.max(1,Math.round(innerWidth*dpr));
      canvas.height=Math.max(1,Math.round(innerHeight*dpr));
      renderer.build(makeWindow(canvas.width,canvas.height));
      needBuild=false;
      W.building=false;
    }
    for(let i=0;i<2;i++) pointer[i]+=(aim[i]-pointer[i])*(1-Math.exp(-dt*9));
    const glow=S.interactive ? clamp((touched+3-time)/1.6,0,1) : 0;
    pointer[2]=S.interactive ? pointer[2]+(glow-pointer[2])*(1-Math.exp(-dt*7)) : 0;
    renderer.draw(time,pointer,impact,S,twilight());
    // With the moving highlights turned off, only the real sun needs a redraw.
    if (active && !playing && S.light==='local') solarTimer=setTimeout(wake,30000);
  }

  function resize() {
    needBuild=W.building=true;
    ++W.buildGen;
    wake();
  }
  window.wallpaperPropertyListener={
    applyUserProperties(props) {
      for (const [key,setting] of Object.entries(props)) update(key,setting.value);
      if(!S.interactive) { impact[2]=-10; touched=-10; }
      wake();
    },
    applyGeneralProperties(props) { if (+props.fps>0) fps=clamp(+props.fps,1,120); wake(); },
    setPaused(value) { hostPaused=!!value; wake(); }
  };
  function interact(e) {
    if (!S.interactive || !S.motion || hostPaused || held) return;
    aim[0]=e.clientX/innerWidth;
    aim[1]=e.clientY/innerHeight;
    touched=time;
    if (e.type==='click') {
      impact[0]=aim[0];
      impact[1]=aim[1];
      impact[2]=time;
    }
  }
  addEventListener('pointermove',interact);
  addEventListener('click',interact);
  addEventListener('resize',resize);
  document.addEventListener('visibilitychange',wake);
  addEventListener('keydown',e=>{
    if(e.code==='Space' && !e.repeat) { held=!held; wake(); }
  });
  renderer=engine();
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();
    lost=W.building=true;
    clearTimeout(solarTimer);
    cancelAnimationFrame(pending);
    pending=0;
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    lost=false;
    renderer=engine();
    resize();
  });
  resize();
})();
