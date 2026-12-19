study('Backspin','A striped turbine turns slowly against the apparent rush of its yellow vanes.',(ctx,t,wide=false)=>{
  const c=ctx, {PI,sin,cos}=Math, tau=2*PI
  const ink='#15150e', yellow='#ffda00'
  function disc(x,y,r,color){
    c.beginPath()
    c.arc(x,y,r,0,tau)
    c.fillStyle=color
    c.fill()
  }
  c.save()
  c.fillStyle=yellow
  c.fillRect(0,0,960,540)
  c.fillStyle=ink
  for(let i=-4;i<=4;i++){
    const y=270+24*i, h=10-1.8*Math.abs(i)
    const x=176-10*i
    c.beginPath()
    c.moveTo(0,y-h-70)
    c.lineTo(x+h*.414,y-h-70)
    c.lineTo(x+70+h*.414,y-h)
    c.lineTo(960,y-h)
    c.lineTo(960,y+h)
    c.lineTo(x+70-h*.414,y+h)
    c.lineTo(x-h*.414,y+h-70)
    c.lineTo(0,y+h-70)
    c.fill()
  }
  c.translate(679,270)
  if(wide)c.scale(.51,.51)
  disc(0,0,246,ink)
  disc(0,0,243,yellow)
  for(let i=0;i<120;i++){
    c.rotate(tau/120)
    if(i%10===0) disc(0,231,5,ink)
    else c.fillRect(-.75,222,1.5,i%5===0?14:6)
  }
  disc(0,0,216,ink)
  disc(0,0,213,yellow)
  const pitch=tau/28
  for(let i=0;i<28;i++){
    c.beginPath()
    for(let side=0;side<2;side++){
      for(let j=0;j<=100;j++){
        const u=PI*(side?1-j/100:j/100)
        const r=137+76*cos(u)
        const a=i*pitch+t*.047+.34*u+.26*sin(2*u)+side*pitch*.51
        c.lineTo(r*cos(a),r*sin(a))
      }
    }
    c.fillStyle=ink
    c.fill()
  }
  const shade=c.createRadialGradient(0,0,61,0,0,214)
  shade.addColorStop(0,'#391800d9')
  shade.addColorStop(.19,'#a94b0038')
  shade.addColorStop(.61,'#ffed5700')
  shade.addColorStop(.91,'#ac590011')
  shade.addColorStop(1,'#44220099')
  disc(0,0,214,shade)
  disc(0,0,62,ink)
  disc(0,0,45,yellow)
  disc(0,0,41,ink)
  c.rotate(-t*.092)
  c.beginPath()
  for(let i=0;i<6;i++) c.lineTo(26*cos(i*PI/3),26*sin(i*PI/3))
  c.fillStyle=yellow
  c.fill()
  disc(0,0,10,ink)
  c.restore()
  let seed=813
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  c.save()
  c.fillStyle='#55330020'
  for(let i=0;i<23000;i++) c.fillRect(rand()*960,rand()*540,1,1)
  c.restore()
})
