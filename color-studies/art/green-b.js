study('Cloud Chamber','A beam splits into curling tracks of charged particles on green phosphor.',(ctx,t)=>{
  let c=ctx; const  {sin,cos,  PI  }=Math, tau=2*PI
  let seed=1597
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  c.save()
  seed=bake(ctx,'phosphor',0,0,960,540,c=>{
    const glass=c.createRadialGradient(580,275,0,510,270,555)
    glass.addColorStop(0,'#084228')
    glass.addColorStop(.6,'#032918')
    glass.addColorStop(1,'#001108')
    c.fillStyle=glass
    c.fillRect(0,0,960,540)
    c.globalCompositeOperation='lighter'
    c.fillStyle='#60ff8d32'
    for(let x=30;x<960;x+=60) for(let y=30;y<540;y+=60){
      c.fillRect(x-3,y,7,1)
      c.fillRect(x,y-3,1,7)
    }
    for(let i=0;i<12000;i++){
      c.fillStyle=i%21?'#4cff8512':'#98ff9744'
      c.fillRect(rand()*960,rand()*540,rand()*1.6,.9)
    }
    return seed
  },1.5)
  c.globalCompositeOperation='lighter'
  function flare(x,y,r,power){
    const g=c.createRadialGradient(x,y,0,x,y,r)
    for(const f of [0,.08,.25,.6,1]) g.addColorStop(f,`rgba(70,255,106,${power*(1-f)**5})`)
    c.fillStyle=g
    c.fillRect(x-r,y-r,r*2,r*2)
  }
  function track(x,y,angle,radius,turns,gain){
    const path=new Path2D(), phase=rand()*tau
    const n=Math.ceil(Math.abs(radius)*turns*tau/1.6)
    path.moveTo(x,y)
    c.fillStyle='#9affaa'
    for(let i=0;i<n;i++){
      const u=i/n, a=angle+Math.sign(radius)*turns*tau*u
      const ds=1.6*(1-.94*u)
      x+=cos(a)*ds
      y+=sin(a)*ds
      path.lineTo(x,y)
      const pulse=(.5+.5*cos(10*u-(gain>.4?t*1.24:0)+phase))**7
      c.globalAlpha=gain*(.2+.8*rand())*(.55+.45*pulse)
      const w=.4+rand()**4*1.6
      const px=x+(rand()-.5)*3, py=y+(rand()-.5)*3
      if(gain>.4 || i%5===0)c.fillRect(px,py,w,w)
    }
    for(const [width,alpha] of [[10,.036],[4,.105],[1.15,.66]]){
      c.lineWidth=width
      c.globalAlpha=gain*alpha
      c.strokeStyle='#57ff77'
      c.stroke(path)
    }
    if(gain>.4){
      const span=n*.82
      c.setLineDash([span*.045,span*.955])
      c.lineDashOffset=-span*((t*.16+phase/tau)%1)
      c.lineCap='round'
      for(const [width,alpha] of [[13,.08],[5,.29],[1.65,.95]]){
        c.lineWidth=width;c.globalAlpha=gain*alpha;c.strokeStyle='#a7ff9a';c.stroke(path)
      }
      c.setLineDash([])
    }
    c.globalAlpha=1
  }
  seed=bake(ctx,'traces',0,0,960,540,layer=>{
    c=layer;c.globalCompositeOperation='lighter'
    for(let i=0;i<19;i++) track(-5,rand()*600-30,rand()-.5,6000,.058,.08+rand()*.16)
    c=ctx;return seed
  },1.5)
  const drift=.064*sin(.42*t)
  track(621,281,PI+.056,-8000,.026,1)
  for(const [a,r,k,g] of [
    [-.13,-96,3.7,.94],[.24,72,3.2,.95],[-.5,-530,.31,.44],
    [.04,410,.46,.71],[.68,-210,.88,.56],[-1.72,-68,2.5,.75],
    [2.86,139,3.6,.82],[2.37,-83,2.9,.63],[1.56,31,2.6,.86],
    [-2.85,43,3,.78],[-.22,1900,.09,.46],[.18,-1400,.14,.66]
  ]) track(621,281,a+drift,r,k,g)
  track(251,269,3.24,59,3.3,.74)
  track(251,269,2.87,-47,2.8,.91)
  track(251,269,3.32,-510,.23,.5)
  for(const [x,y,r] of [[621,281,106],[251,269,45]]){
    flare(x,y,r,.63+.1*sin(t))
    flare(x,y,17,1)
  }
  c.globalCompositeOperation='source-over'
  const scan=(t*40+322)%660-65
  const sweep=c.createLinearGradient(0,scan-60,0,scan+1)
  sweep.addColorStop(0,'#51ff8100');sweep.addColorStop(.97,'#51ff8112');sweep.addColorStop(1,'#51ff813a')
  c.fillStyle=sweep;c.fillRect(0,scan-60,960,61)
  c.fillStyle='#001a0b30'
  for(let y=0;y<540;y+=3) c.fillRect(0,y,960,1)
  c.restore()
})
