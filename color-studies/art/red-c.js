study('Grenadine','Thick drops of ruby glass spill crescents of molten light across a scarlet surface.',(ctx,t)=>{
  ctx.save()
  const {sin,cos,PI}=Math
  const ramp=(g,...colors)=>{
    colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c))
    return g
  }
  const glow=(x,y,w,h,a,c)=>{
    ctx.save()
    ctx.translate(x,y)
    ctx.rotate(a)
    ctx.scale(w,h)
    ctx.fillStyle=ramp(ctx.createRadialGradient(0,0,0,0,0,1),c,c.slice(0,7)+'00')
    ctx.fillRect(-1,-1,2,2)
    ctx.restore()
  }
  ctx.fillStyle=ramp(ctx.createLinearGradient(130,0,760,540),'#490013','#a00019','#ed101b','#740014')
  ctx.fillRect(0,0,960,540)
  glow(520,250,780,160,-.52,'#ff3926bb')
  glow(780,490,650,120,-.55,'#33001299')
  const drops=[
    [76,24,160,132,-.36],[383,-64,114,104,.22],[860,32,192,145,-.49],
    [157,438,178,130,-.58],[494,242,198,165,-.56],[810,466,157,143,.27],
    [299,191,45,39,.39],[228,230,17,16,0],[718,252,60,46,-.64],
    [789,280,16,15,0],[568,494,70,55,-.5],[463,453,20,18,0],[675,128,12,11,0]
  ]
  for(const surface of [false,true]) for(const [x,y,w,h,a] of drops){
    const s=.085*sin(t*.52+x), d=1.01-a+s
    ctx.save()
    ctx.translate(x,y)
    ctx.rotate(a)
    ctx.scale(w,h)
    ctx.rotate(d)
    if(!surface){
      glow(.39,0,1.26,1.07,0,'#20000cff')
      glow(1.13,0,.67,.93,0,'#ff3a09ff')
      ctx.globalCompositeOperation='lighter'
      glow(1.22,0,.26,.79,0,'#ff7219ee')
      glow(1.25,0,.62,.052,.86,'#ff611477')
      glow(1.25,0,.62,.052,-.86,'#ff611477')
      for(let i=0;i<44;i++){
        const u=i/44
        ctx.beginPath()
        ctx.moveTo(.68,-.96+.26*u)
        ctx.bezierCurveTo(1.9-.56*u,-.48+u,1.9-.56*u,.48-u,.68,.96-.26*u)
        ctx.strokeStyle='#ff861008'
        ctx.lineWidth=.012
        ctx.stroke()
      }
    }else{
      ctx.rotate(-d)
      ctx.beginPath()
      ctx.moveTo(-.98,-.05)
      ctx.bezierCurveTo(-1,-.78,-.46,-1.05,.21,-.97)
      ctx.bezierCurveTo(.93,-.89,1.08,-.36,.95,.28)
      ctx.bezierCurveTo(.8,1.03,.33,1.09,-.37,.88)
      ctx.bezierCurveTo(-.86,.73,-.97,.4,-.98,-.05)
      ctx.rotate(d)
      ctx.fillStyle=ramp(ctx.createLinearGradient(-1,0,1,0),'#f00b30','#590012','#28000e','#8d000c','#ff2c0c','#720015')
      ctx.fill()
      ctx.clip()
      glow(.61,0,.39,.94,0,'#ff7b13ff')
      glow(-.57,-.18,.38,.95,-.35,'#ff123bb0')
      ctx.globalCompositeOperation='lighter'
      for(const [r,b,e,width,color] of [[.96,1.67,4.38,.015,'#ff7f89'],[.85,2.4,3.83,.065,'#ffcede'],[.77,2.75,3.62,.012,'#ff4f79'],[.89,-1.22,1.18,.036,'#ff4211'],[.72,-1.41,1.36,.013,'#ff8a24']]){
        ctx.beginPath()
        ctx.arc(0,0,r,b,e)
        ctx.strokeStyle=ramp(ctx.createLinearGradient(0,r*sin(b),0,r*sin(e)),color+'00',color,color+'00')
        ctx.lineWidth=width
        ctx.stroke()
      }
      glow(-.84,.14,.135,.37,-.19,'#ffb8adbb')
      glow(-.83,.17,.045,.16,-.2,'#fff4ecff')
      glow(-.7,.46,.037,.058,-.59,'#ffffffff')
      glow(.69,-.24,.095,.49,-.31,'#ffb339e0')
      glow(.64,.36,.07,.28,.56,'#ff6c27cf')
    }
    ctx.restore()
  }
  ctx.restore()
})
