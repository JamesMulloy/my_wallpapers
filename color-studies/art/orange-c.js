study('Hot Strip Mill','A ribbon of molten steel winds into a blazing coil and showers the rolling mill with sparks.',(ctx,t,wide=false)=>{
  ctx.save()
  const {sin,cos,PI}=Math, tau=2*PI
  let seed=537
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  const glow=(x,y,w,h,color)=>{
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(w,h)
    const g=ctx.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,color)
    g.addColorStop(1,'#ff360000')
    ctx.fillStyle=g
    ctx.fillRect(-1,-1,2,2)
    ctx.restore()
  }
  const stroke=(color,w)=>{
    ctx.lineWidth=w
    ctx.strokeStyle=color
    ctx.stroke()
  }
  const line=(x,y,u,v,color,w)=>{
    ctx.beginPath()
    ctx.moveTo(x,y)
    ctx.lineTo(u,v)
    stroke(color,w)
  }
  ctx.fillStyle='#100906'
  ctx.fillRect(0,0,960,540)
  glow(620,255,695,384,'#e53b00')
  for(let x=-30;x<1000;x+=108){
    line(x,0,x,388,'#10080499',23)
    line(x,56,x+108,293,'#15080699',9)
    line(x+12,0,x+12,388,'#ff791c55',2)
  }
  glow(622,345,710,237,'#ff5100')
  ctx.fillStyle='#190905'
  ctx.fillRect(0,380,960,160)
  glow(580,381,640,159,'#ff4b00')
  for(let i=0;i<470;i++){
    const x=rand()*1050,y=381+rand()**2*160
    line(x,y,x-20-rand()*145,y+rand()*4,'#15080577',rand()*4+.3)
  }
  if(wide){ctx.translate(210,122);ctx.scale(.68,.68)}
  const coil=(depth)=>{
    ctx.beginPath()
    for(let i=0;i<=840;i++){
      const a=i*tau/120, r=162-i*118/840
      ctx.lineTo(650+depth-.81*r*sin(a),224-depth*.34+r*cos(a))
    }
  }
  const steel=ctx.createLinearGradient(0,16,0,380)
  const colors=['#ff7c0c','#702007','#290d08','#ed4200','#6c1100','#220805','#ff6600']
  colors.forEach((c,i)=>steel.addColorStop(i/6,c))
  for(let d=110;d>=0;d-=5){
    coil(d)
    stroke(steel,18)
    stroke('#ff82002b',1)
  }
  glow(660,221,293,264,'#ff4900cc')
  glow(367,347,590,110,'#ff4600cc')
  for(let d=108;d>=0;d-=2){
    const y=386-d*.34
    line(wide?-320:-10,y-84,650+d,y,d%14?'#ff6600':'#ffac24',4)
  }
  coil(0)
  stroke('#771100',18)
  for(const [width,color] of [[14,'#ff4100'],[9,'#ff8700'],[4,'#ffce53'],[1.6,'#fff4bc']]){
    stroke(color,width)
    line(-10,302,650,386,color,width)
    coil(0)
  }
  ctx.globalCompositeOperation='lighter'
  glow(626,380,186,56,'#ff6600')
  glow(601,378,74,16,'#ffdd77')
  for(let i=0;i<720;i++){
    const u=(rand()+t*(.35+rand()*.65))%1, vx=rand()<.88?-rand()*770:rand()*395
    const vy=rand()**2*599+65, x=604+vx*u, y=378-vy*u+369*u*u
    const s=.002+rand()**4*.038
    ctx.globalAlpha=(1-u)*(.35+rand()*.65)
    line(x,y,x-vx*s,y+(vy-738*u)*s,i%4?'#ff6a0b':'#ffcd63',.4+rand()**4*2)
  }
  ctx.restore()
})
