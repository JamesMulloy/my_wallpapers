study('Vespers in Blue', 'A frozen rose window scatters light across the flooded nave.', (ctx,t)=>{
  const c=ctx, tau=Math.PI*2
  function paint(g,...colors){
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v)); return g
  }
  function shard(color,...p){
    c.beginPath(); c.moveTo(p[0],p[1])
    for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1])
    c.fillStyle=color; c.fill()
  }
  function rim(r,w,color){
    c.beginPath(); c.arc(0,0,r,0,tau); c.strokeStyle=color; c.lineWidth=w; c.stroke()
  }
  function nave(){
    let seed=913
    const rnd=()=> (seed=seed*16807%2147483647)/2147483647
    c.fillStyle=paint(c.createRadialGradient(0,-98,10,0,-98,585),'#eeffff','#26dfef','#007d9d','#021e41')
    c.fillRect(-620,-330,970,340)
    for(let i=-5;i<=5;i++){
      const x=i*32,h=84+Math.abs(i)*14
      shard('#05658999',x-15,0,x-12,-h+26,x,-h,x+12,-h+26,x+15,0)
      shard('#93ffff',x-8,0,x-7,-h+29,x,-h+10,x+7,-h+29,x+8,0)
    }
    c.save(); c.translate(0,-130)
    rim(56,7,'#007b9f'); rim(61,1.5,'#dfffff'); rim(52,2,'#edffff')
    for(let i=0;i<12;i++){
      c.rotate(tau/12)
      shard('#0288ab',0,-55,13,-35,0,0,-13,-35)
      shard('#8dfbff',0,-51,10,-34,0,-8,-10,-34)
      shard('#fff',0,-51,3,-31,0,-10,-8,-34)
    }
    rim(11,3,'#087fa3'); c.restore()
    for(const s of [.74,1,1.49,2.25,3.42,5.2])for(const d of [-1,1]){
      c.save(); c.scale(s*d,s)
      const ice=paint(c.createLinearGradient(118,0,191,0),'#bcffff','#1fdaef','#034c70','#062943','#12aecb','#063a61')
      c.beginPath(); c.moveTo(0,-321); c.quadraticCurveTo(122,-237,122,-115)
      c.lineTo(122,0); c.lineTo(191,0); c.lineTo(176,-161); c.quadraticCurveTo(163,-287,0,-390)
      c.fillStyle=ice; c.fill()
      for(const [k,w,col] of [[0,2,'#ebffff'],[6,4,'#00a5c9'],[18,1,'#74faff'],[35,7,'#032d50'],[47,2,'#30d6eb']]){
        c.beginPath(); c.moveTo(0,-321-k*1.3); c.quadraticCurveTo(122+k,-237-k,122+k,-115)
        c.lineTo(122+k,0); c.strokeStyle=col; c.lineWidth=w; c.stroke()
      }
      for(let i=0;i<19;i++){
        const x=121+rnd()*62, h=12+rnd()**3*116, tip=x-rnd()*24, w=2+rnd()*10
        shard('#0ac6e1a8',x-w,0,tip,-h,x+w,0)
        shard('#a2ffffaa',x-w,0,tip,-h,x-2,0)
        shard('#044f78aa',x-2,0,tip,-h,x+w,-h*.6)
      }
      c.restore()
    }
    c.fillStyle=paint(c.createRadialGradient(0,-123,0,0,-123,204),'#ceffff88','#53ffff00')
    c.fillRect(-205,-330,410,330)
    for(let i=0;i<360;i++){
      const x=rnd()*960-610, y=-((rnd()*330+t*(2+rnd()*6))%330)
      c.fillStyle='rgba(216,255,255,'+(.5+.45*Math.sin(i+t))+')'; c.fillRect(x,y,1.5,1.5)
    }
  }
  c.save(); c.translate(610,330); nave()
  c.save(); c.scale(1,-.67); nave(); c.restore()
  c.fillStyle=paint(c.createLinearGradient(0,0,0,210),'#56fbff55','#03547e88','#001b39ee'); c.fillRect(-610,0,960,210)
  for(let i=1;i<=560;i++){
    const y=210*(i/560)**2, x=480*Math.sin(i*163.15)+Math.sin(i+t)*7-130
    c.fillStyle=i%3?'#abffff44':'#00345866'; c.fillRect(x,y,3+(i%21)*(.3+y/110),.4+y/175)
  }
  c.restore()
})
