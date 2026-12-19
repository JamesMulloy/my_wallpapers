study('The Veil Oarfish','A silver deep-sea ribbonfish trails a pleated veil and forked trains of silk through black water.',(ctx,t,wide=false)=>{
  ctx.save()
  const {sin,cos,PI,pow}=Math, ink='#030405'
  ctx.fillStyle=ink
  ctx.fillRect(0,0,960,540)
  if(wide){ctx.translate(462,139);ctx.scale(.49,.49)}
  ctx.lineCap='round'
  const line=(pts,a=.7,w=.8,solid=false)=>{
    ctx.beginPath()
    ctx.moveTo(...pts[0])
    for(const p of pts.slice(1)) {
      if(p.length===6) ctx.bezierCurveTo(...p)
      else ctx.lineTo(...p)
    }
    if(solid) ctx.fill()
    ctx.strokeStyle='rgba(220,229,233,'+a+')'
    ctx.lineWidth=w
    ctx.stroke()
  }
  const trace=(f,a,w,n=160)=>line(Array.from({length:n+1},(_,i)=>f(i/n)),a,w)
  const body=(u,v)=>{
    const h=58*pow(1-u,.82)+7
    return [218+494*u-.46*h*v,262+79*sin(2*PI*u-.45)+h*v]
  }
  const fan=(n,f)=>{
    for(let i=0;i<=n;i++){
      const s=i/n
      line(f(s),.26+.38*pow(cos(s*PI*6),4)+(i%5===0?.22:0),i%5===0?1.1:.68)
    }
    trace(s=>f(s)[1].slice(-2),.6,.75)
  }
  const drift=sin(t*.62)*5
  fan(174,s=>{
    const [x,y]=body(s,-.91), h=pow(1-s,.65)
    return [[x,y],[x+70*h,y-175*h,300+443*s,24+123*s+65*sin(6*s),
      377+382*s,38+142*s+31*sin(s*7)+drift*h]]
  })
  fan(128,s=>{
    const [x,y]=body(s,.93), h=sin(PI*s)
    return [[x,y],[x+48,y+116*h+30,412+330*s,531-276*s,
      424+328*s,473-219*s+44*sin(5*s)+drift*h]]
  })
  for(const side of [-1,1]) fan(74,s=>{
    const lob=pow(s,.74), x=805+side*118*lob
    return [[712-side*3*s,228+side*6*s],[789-side*67*s,306+side*36*s,
      x+side*63*s,329+side*75*s,x+drift,357+100*lob+side*42*s+drift]]
  })
  for(let i=0;i<9;i++) line([[174+i*4,171],[219+i*3,32,282,95-i*6,365+i*13,39+drift+i*2]],.72,1)
  const edge=Array.from({length:161},(_,i)=>body(i/160,-1))
  line([...edge,...edge.map((_,i)=>body(1-i/160,1)),edge[0]],.93,1.35,true)
  for(let i=1;i<67;i++){
    const v=i/34-1
    trace(u=>body(u,v+.009*sin(168*u+v*4)),.18+.53*pow(cos(4*v+.8),6),i%6?.67:1.15)
  }
  for(let i=1;i<124;i++){
    const u=i/125
    trace(s=>body(u+.022*sin(PI*s)*(1-u),2*s-1),.29,.64,22)
  }
  line([[248,163],[191,132,144,139,79,178],[85,214,113,253,188,293],
    [246,271,269,206,248,163]],.92,1.35,true)
  for(let i=0;i<30;i++){
    const s=i/30
    line([[85+103*s,180+107*s],[123+110*s,147+126*s,177+91*s,131+98*s,244-45*s,164+108*s]],.38,.75)
  }
  for(let i=0;i<13;i++) line([[211+i*2,168],[241+i*2,199,199+i*3,254,158+i*3,259+i*2]],.72,.85)
  line([[83,193],[113,210,129,213,151,211]],.93,1.6)
  const ring=(x,y,r,a,w)=>trace(s=>[x+r*cos(2*PI*s),y+r*sin(2*PI*s)],a,w,60)
  ctx.beginPath()
  ctx.arc(147,184,22,0,2*PI)
  ctx.fill()
  for(let i=0;i<6;i++) ring(147,184,12+i*1.9,.88-i*.095,i===0?2:.85)
  ring(142,179,2,1,3)
  fan(56,s=>[[229+14*s,241+22*s],[296,241+95*s,321,400+58*s,492-115*s,417+63*s+drift]])
  ctx.restore()
})
