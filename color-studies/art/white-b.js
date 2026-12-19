study('The Ride Home', 'A child pulls a little snowman through the white hush of the valley.', (ctx,t,wide=false)=>{
  const c=ctx, tau=2*Math.PI
  let seed=72
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  function wash(y,h,a,b){
    const g=c.createLinearGradient(0,y,0,h); g.addColorStop(0,a); g.addColorStop(1,b); return g
  }
  function oval(x,y,w,h,color,r=0){
    c.beginPath(); c.ellipse(x,y,w,h,r,0,tau); c.fillStyle=color; c.fill()
  }
  function line(color,width,...p){
    c.beginPath(); c.moveTo(p[0],p[1])
    for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1])
    c.strokeStyle=color; c.lineWidth=width; c.stroke()
  }
  function drift(y,a,b,d,e,f,g,paint){
    c.beginPath(); c.moveTo(0,y); c.bezierCurveTo(a,b,d,e,960,f)
    c.lineTo(960,540); c.lineTo(0,540); c.fillStyle=wash(g,540,paint,'#dce6ed'); c.fill()
  }
  c.save(); c.lineCap='round'; c.lineJoin='round'
  c.fillStyle=wash(0,295,'#dce5eb','#fffaf2'); c.fillRect(0,0,960,540)
  const halo=c.createRadialGradient(361,wide?203:155,29,361,wide?203:155,197)
  halo.addColorStop(0,'#fff5e5'); halo.addColorStop(1,'#fff5e500')
  c.fillStyle=halo; c.fillRect(0,0,960,380); oval(361,wide?203:155,31,31,'#fffefa')
  for(let k=0;k<3;k++){
    const ink=['#e1e7e9','#d6e0e6','#c6d5df'][k]
    for(let x=-20;x<988;x+=2+rand()*6){
      const y=245+k*42+Math.sin(x*.007+1.3*k)*29+Math.sin(x*.021)*5
      const h=(12+rand()**2*42)*(1+k*.45)*(0.5+Math.abs(x-470)/520)
      c.fillStyle=ink; c.fillRect(x,y,10,180)
      for(let j=1;j<=7;j++){
        const w=h*j*.021, top=y-h+j*h*.127
        c.beginPath(); c.moveTo(x,top-h*.23); c.lineTo(x-w,top)
        c.lineTo(x,top-w*.24); c.lineTo(x+w,top+rand()*2); c.fill()
      }
    }
    c.fillStyle=wash(125+k*43,290+k*35,'#fafcff00','#f6fafc'); c.fillRect(0,0,960,540)
  }
  drift(282,280,295,480,400,266,290,'#fafcfd')
  drift(310,325,319,550,386,352,339,'#fff')
  drift(423,295,453,572,337,329,390,'#fffefd')
  const wood='#754f43', dark='#364356', red='#bf3526'
  c.translate(641,375); c.rotate(-.132)
  for(const offset of [0,4]){
    c.beginPath(); c.moveTo(-700,64+offset); c.bezierCurveTo(-319,107+offset,-374,-12+offset,-56,offset)
    c.strokeStyle='#dce5eb'; c.lineWidth=1.2; c.stroke()
  }
  oval(-48,3,40,2,'#cfdce6'); oval(8,2,19,2,'#cfdce6')
  line(wood,1.6,-65,0,-33,0,-30,-3); line(wood,2.7,-65,-5,-33,-5)
  for(const x of [-60,-39])line(wood,2,x,-5,x,-1)
  line('#8b7267',1,-33,-5,-8,-14)
  line(wood,1,-53,-15,-62,-21,-63,-25); line(wood,1,-62,-21,-66,-22)
  oval(-49,-13,10,8.5,'#b7c9d7'); oval(-48,-14,9,8,'#fff')
  oval(-49,-25,7,7,'#c9d8df'); oval(-48,-26,6.4,6.3,'#fff')
  line('#e68934',2,-54,-25,-59,-24); oval(-52,-27,1,1,dark)
  line('#45818a',3,-54,-20,-44,-20,-41,-15)
  for(const y of [-15,-11])oval(-52,y,1,1,dark)
  line(dark,4,-2,-10,-6,-1,-9,-1); line(dark,4,2,-10,6,-2,9,-2)
  line(red,6,0,-23,-3,-10,5,-10,2,-22)
  line('#9f2d25',4,0,-21,-8,-14); oval(-9,-14,2,2.5,dark)
  oval(2,-28,6.5,7,dark); oval(6,-28,3.6,4.6,'#edb397'); oval(8,-29,.8,.8,dark)
  oval(1,-33,7,5.5,'#da432d'); line(red,3,-6,-31,8,-32); oval(-1,-40,3,3,'#fff')
  line('#eb532e',3,6,-23,-5,-23,-14,-26,-23,-25+Math.sin(t*2)*1.5)
  c.restore()
  for(let i=0;i<420;i++){
    const v=rand(), x=(rand()*990+12*Math.sin(t*.4+i)+990)%990-15, y=(rand()*560+t*(6+v*13))%560-10
    oval(x,y,.4+v*v*1.6,.5+v*v*1.7,'#ffffffba')
  }
})
