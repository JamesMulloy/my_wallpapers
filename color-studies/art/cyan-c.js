study('Ion Break','A braided beam of ions bursts into blue sparks that curl away in a magnetic field.',(ctx,t)=>{
  const {sin,cos,exp,PI}=Math, tau=2*PI
  let seed=3719
  const rand=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
  ctx.save()
  ctx.fillStyle='#01060e'
  ctx.fillRect(0,0,960,540)
  ctx.globalCompositeOperation='lighter'
  ctx.translate(647,252+5*sin(t*.45))
  ctx.rotate(-.078)
  const glow=(x,y,w,h,color)=>{
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(w,h)
    const g=ctx.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,color)
    g.addColorStop(.33,color.slice(0,7)+(parseInt(color.slice(7),16)>>2).toString(16).padStart(2,'0'))
    g.addColorStop(1,color.slice(0,7)+'00')
    ctx.fillStyle=g
    ctx.fillRect(-1,-1,2,2)
    ctx.restore()
  }
  glow(-340,0,615,208,'#007baf67')
  glow(0,0,450,345,'#008ed589')
  const sprite=surface(ctx,'ion',64,64,c=>{
    const g=c.createRadialGradient(32,32,0,32,32,32)
    ;['#e0ffff','#8cffff','#00deff55','#00caff13','#00caff00'].forEach((v,i)=>g.addColorStop([0,.14,.2,.48,1][i],v))
    c.fillStyle=g;c.fillRect(0,0,64,64)
  }).image
  const spark=(x,y,r)=>{
    if(r>1.25){ctx.drawImage(sprite,x-r*6,y-r*6,r*12,r*12);return}
    ctx.fillStyle='#00deffb0'
    ctx.fillRect(x-r*.9,y-r*.9,r*1.8,r*1.8)
  }
  for(let i=0;i<1400;i++) spark(rand()*1050-700,rand()*610-305+9*sin(i+t*.3),rand()**4*.84)
  for(let i=0;i<58;i++){
    const phase=i%3*tau/3+(rand()-.5)**3*14, spread=.72+rand()*.52
    const beam=x=>spread*(1-exp(-x/160))*(64*sin(.013*x+phase+t*.58)+20*cos(.018*x-t*.37))
    ctx.beginPath()
    for(let x=0;x<=700;x+=4) ctx.lineTo(-x,beam(x))
    ctx.lineWidth=i%4===0?6:.73
    ctx.strokeStyle=i%4===0?'#009dff09':'#00edff34'
    ctx.stroke()
    for(let j=0;j<65;j++){
      const x=700*((rand()+t*(.08+i%4*.01))%1)
      spark(x-700,beam(700-x)+(rand()-.5)**3*rand()*480,rand()**3*1.62+.17)
    }
  }
  ctx.lineCap='round'
  for(let i=0;i<94;i++){
    const a=(rand()-.5)*(i%4?2.4:tau), k=(i%2?1:-1)/(28+rand()**2*(i<12?102:265))
    const length=i<12?5.7/Math.abs(k):35+rand()**2*264
    const u=(rand()+t*(.09+rand()*.14))%1
    let x=0,y=0
    ctx.globalAlpha=sin(PI*u)**.6
    ctx.beginPath()
    ctx.moveTo(0,0)
    for(let d=0;d<length*u;d+=2){
      const angle=a+k*d*(1+.38*d/length), step=Math.min(2,length*u-d)
      x+=step*cos(angle)
      y+=step*sin(angle)
      ctx.lineTo(x,y)
      if((d+2*i)%12===0){
        ctx.fillStyle='#57ffff99'
        ctx.fillRect(x+3*sin(d+i),y+3*cos(d-i),1,1)
      }
    }
    ctx.lineWidth=i<12?1.2:.65
    ctx.strokeStyle=i<12?'#42ffffcc':'#00cfff85'
    ctx.stroke()
    spark(x,y,1+rand()*1.5)
  }
  ctx.globalAlpha=1
  const pulse=(.5+.5*cos(t*1.73))**4
  for(let i=0;i<3;i++){
    const u=(t*.27+i/3)%1
    ctx.globalAlpha=sin(PI*u)**2
    ctx.beginPath()
    ctx.ellipse(0,0,10+u*167,4+u*77,-.42,0,tau)
    ctx.lineWidth=.9;ctx.strokeStyle='#5feeff8a';ctx.stroke()
  }
  ctx.globalAlpha=1
  glow(0,0,105+pulse*49,88+pulse*34,'#00deffff')
  glow(0,0,276,5,'#00eaffda')
  glow(0,0,21+3*sin(t*3),19,'#dcffffff')
  ctx.restore()
})
