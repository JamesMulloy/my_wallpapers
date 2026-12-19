study('Last Train, Cold Soda','A rooftop cat watches the last commuter train from a humming drinks machine.',(ctx,t)=>{
  ctx.save()
  ctx.scale(3,3)
  const {floor,sin,sqrt}=Math, ink='#050f2c', navy='#0b2050', rim='#387ada', ice='#a0f6ff', amber='#ffad70'
  const box=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(floor(x),floor(y),w,h)}
  let seed=621
  const rand=n=>floor(((seed=seed*16807%2147483647)/2147483647)*n)
  const fade=(y,h,a,b)=>{
    const g=ctx.createLinearGradient(0,y,0,y+h)
    g.addColorStop(0,a); g.addColorStop(1,b); box(0,y,320,h,g)
  }
  fade(0,103,'#07134b','#307dfa')
  fade(76,45,'#2461d7','#82daff')
  for(let i=0;i<90;i++) box(rand(320),rand(74),1,1,'#aedefd9c')
  for(let y=-12;y<=12;y++){
    const r=floor(sqrt(150-y*y))
    box(226-r,63+y,r*2+1,1,'#c2f4ff')
  }
  for(let i=0;i<42;i++) box((rand(380)+t*.6)%380-60,rand(56)+32,rand(45)+6,1+rand(3),'#64afff40')
  for(let layer=0;layer<2;layer++) for(let x=-6;x<320;){
    const w=9+rand(15), y=78+layer*14+rand(21)-floor(Math.abs(x-180)/7), c=layer?navy:'#1845a4'
    box(x,y,w,122-y,c); box(x+3,y-3,5,3,c); box(x+5,y-rand(14),1,15,c)
    box(x,y,2,122-y,layer?'#113471':'#2157bc')
    for(let j=y+3;j<116;j+=4) for(let k=x+4;k<x+w-1;k+=4)
      if(!rand(3)) box(k,j,2,1,rand(9)?'#529df4':amber)
    x+=w+rand(4)
  }
  for(let x=0;x<320;x+=43){
    box(x,99,5,23,ink); box(x-3,101,11,3,ink)
    box(x,81,1,19,navy); box(x-3,82,8,1,navy)
  }
  box(0,84,320,1,navy); box(0,99,320,3,ink)
  const train=390-(t*11+94)%640
  for(let i=0;i<5;i++){
    const x=train-i*40
    box(x,89,39,10,'#2355ad'); box(x+1,88,37,1,'#80b8fc'); box(x,96,39,1,ice)
    for(let j=2;j<37;j+=5) box(x+j,91,4,3,j%3?'#ffe4ac':'#fa9769')
    if(!i) box(x+37,95,2,2,'#ff6465')
  }
  for(let x=0;x<320;x+=15) box(x,106,1,16,ink)
  box(0,106,320,2,ink); box(0,114,320,1,ink)
  fade(121,59,'#143475',ink)
  for(let i=0;i<240;i++) box(rand(320),121+rand(59),2+rand(22),1,rand(2)?'#040f2f70':'#3381fc26')
  for(let i=0;i<90;i++) box(56+rand(34)+sin(i)*6,125+rand(42),2+rand(13),1,'#26afff4a')
  for(let x=0;x<320;x++) for(const n of [0,1,2])
    box(x,14+n*5+(30+n*8)*sin((x-26)/92),1,1,ink)
  box(24,0,5,124,ink); box(13,13,28,2,ink); box(28,23,1,98,'#184894')
  for(const x of [17,23,33,38]) box(x,10,2,4,ink)
  box(53,65,44,62,ink); box(54,65,35,59,'#1964cb'); box(54,65,35,1,ice)
  box(89,66,7,57,navy); box(89,66,1,58,rim); box(56,68,31,31,navy)
  for(let row=0;row<3;row++){
    const y=69+row*10
    box(57,y,29,8,ice); box(57,y,29,1,'#edffff')
    for(let x=58;x<86;x+=4){
      const c=[rim,'#138bc6',amber,'#384fc2','#ff7768'][rand(5)]
      box(x,y+3,3,5,c); box(x+1,y+2,1,1,c); box(x,y+4,2,1,'#ffffef'); box(x+1,y+8,1,1,ice)
    }
  }
  box(78,101,8,9,navy); box(79,102,6,2,ice); box(83,106,2,1,amber)
  box(60,114,22,6,navy); box(61,115,20,3,ink); box(61,119,20,1,rim)
  for(let i=0;i<4;i++) box(91,114+i*2,4,1,ink)
  const cat=['       #   #','       ## ##','       #####','       #####','      ######','     #####','    ######','   #######','  ########','  ########',' #########',' ##########']
  cat.forEach((s,y)=>[...s].forEach((p,x)=>{if(p==='#') box(75+x,53+y,1,1,ink)}))
  box(86,56,1,1,amber)
  for(let i=0;i<16;i++) box(77-Math.min(i,12)+sin(t*2+i*.4)*Math.max(0,i-10)*.4,63+Math.max(0,i-10),2,2,ink)
  ctx.restore()
})
