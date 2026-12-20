'use strict'
function study(name, description, draw) {
  const canvas = document.querySelector('canvas')
  canvas.setAttribute('aria-label', description)
  const gpu = typeof silkRenderer==='function' && silkRenderer(canvas)
  const ctx = gpu ? null : canvas.getContext('2d', {alpha:false})
  const options = {speed:100, brightness:100, fps:defaultRate, quality:100}
  let wide, viewport, paused=false, hostRate=Infinity, ticket=0, last=null, time=0, due=0

  function frame() {
    if(gpu)return gpu(time,viewport,draw)
    ctx.save()
    const scale=canvas.width/960
    ctx.setTransform(scale,0,0,scale,0,-viewport.top*scale)
    draw(ctx,time,wide,viewport)
    ctx.restore()
  }
  function stop() {
    if(ticket)cancelAnimationFrame(ticket)
    ticket=due=0
    last=null
  }
  function tick(now) {
    ticket=0
    if(document.hidden||paused)return
    // Driftwall already spaces callbacks at the host limit. A second deadline
    // can discard an early refresh (e.g. 60 FPS on a 144 Hz display).
    const hostPaced=window.__driftwall && hostRate<=options.fps
    if(hostPaced || now>=due-1){
      if(last!==null)time+=Math.min(250,now-last)*options.speed/100000
      last=now
      if(!hostPaced){
        const interval=1000/Math.min(options.fps,hostRate)
        due=(due && now-due<interval ? due : now)+interval
      }
      frame()
    }
    if(options.speed)ticket=requestAnimationFrame(tick)
  }
  function refresh() {
    wide=innerWidth/Math.max(1,innerHeight)>2.55
    const ratio=wide?32/9:16/9
    const pixels=Math.max(innerWidth/ratio,innerHeight)*(devicePixelRatio||1)
    const limit=!gpu && typeof silkRenderer==='function' ? (wide?270:405) : 1080
    const height=Math.max(9,Math.round(Math.min(pixels,limit)*options.quality/900)*9)
    const width=Math.round(height*ratio)
    if(canvas.width!==width || canvas.height!==height){
      canvas.width=width
      canvas.height=height
    }
    viewport={width,height,top:wide?cropTop:0}
    stop()
    if(document.hidden)return
    // Driftwall briefly releases its frame queue when a paused display resizes.
    ticket=requestAnimationFrame(paused ? () => { ticket=0; frame() } : tick)
  }
  window.wallpaperPropertyListener={
    applyUserProperties(props) {
      for(const [key,min,max] of [['speed',0,160],['fps',5,60],['quality',50,100],['brightness',25,130]]){
        const value=Number(props[key]?.value)
        if(Number.isFinite(value)) options[key]=Math.min(max,Math.max(min,value))
      }
      canvas.style.filter=options.brightness===100?'none':'brightness('+options.brightness+'%)'
      refresh()
    },
    applyGeneralProperties(props) {
      const rate=Number(props.fps)>0?Number(props.fps):Infinity
      if(rate!==hostRate)due=0
      hostRate=rate
    },
    setPaused(value) {
      paused=Boolean(value)
      if(paused)stop()
      else refresh()
    }
  }
  addEventListener('resize',refresh)
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)stop()
    else refresh()
  })
  refresh()
}
