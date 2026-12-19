study('The Silent Pass','A lone stag listens above a valley of drifting ink and pearl mist.',(ctx,t)=>{
  let c=ctx; const  {sin,cos,exp}=Math, ink='#212425'
  let seed=372
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  const wash=(y,h,a,b)=>{
    const g=c.createLinearGradient(0,y,0,y+h)
    g.addColorStop(0,a); g.addColorStop(1,b); return g
  }
  const paint=(d,color=ink)=>{c.fillStyle=color; c.fill(new Path2D(d))}
  c.save()
  c.fillStyle=wash(0,540,'#a7abad','#e2e1dc'); c.fillRect(0,0,960,540)
  function cloud(x,y,w,h,a){
    c.save(); c.translate(x,y); c.scale(w,h)
    const g=c.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,'rgba(249,248,241,'+a+')'); g.addColorStop(1,'#f9f8f100')
    c.fillStyle=g; c.fillRect(-1,-1,2,2); c.restore()
  }
  cloud(573,226,470,230,.93)
  c.beginPath(); c.arc(618,240,91,0,Math.PI*2)
  c.fillStyle=wash(149,174,'#fffef6ed','#fffef626'); c.fill()
  function ridge(base,peaks,tone,fade,pines){
    c.fillStyle=wash(base-135,fade,tone,'#777b7d00')
    const edge=[]
    for(let x=-2;x<=964;x+=2){
      let y=base+7*sin(x*.046+base)+4*cos(.12*x)+2*sin(x*.38)+5*rand()
      for(const [mid,height,width] of peaks) y-=height*exp(-(((x-mid)/width)**2))
      edge.push([x,y])
    }
    c.beginPath(); c.moveTo(-2,540)
    for(const p of edge)c.lineTo(...p)
    c.lineTo(964,540); c.fill()
    for(const [x,y] of edge){
      c.globalAlpha=.08; c.fillRect(x,y-4*rand(),1+rand()*8,rand()*108)
      if(rand()>.23 || !pines)continue
      const h=pines*(.18+rand()**3)
      c.globalAlpha=.78; c.fillRect(x,y-h,1,h+3)
      for(let i=1;i<13;i++){
        const w=(rand()-.5)*h*i*.026
        c.beginPath(); c.moveTo(x,y-h+i*h/16); c.lineTo(x+w,y-h+i*h/16+h*.13)
        c.lineTo(x,y-h+i*h/16+h*.1); c.fill()
      }
    }
    c.globalAlpha=1
  }
  seed=bake(ctx,'mountains',0,0,960,400,layer=>{
    c=layer
    ridge(280,[[56,169,140],[308,135,76],[390,64,55],[933,199,101]],'#747a7d86',185,0)
    ridge(344,[[0,116,145],[185,174,81],[294,55,96],[892,100,79]],'#515659bc',168,22)
    c=ctx
    return seed
  },2)
  for(let i=0;i<26;i++)cloud(990*rand()+85*sin(t*.14+i),245+rand()*151,132+rand()*225,12+rand()*48,.45)
  // A loose flock crosses the open valley on the far side of the cliff.
  for(let i=0;i<9;i++){
    const x=(190+12*t+i*23)%1120-80, y=220-17*sin(i*.84)-i*3+8*cos(.27*t+i*.5)
    const flap=4.3*sin(3.4*t+i*2.3)-1.1
    c.save(); c.translate(x,y); c.scale(.36+.06*i,.36+.06*i)
    c.globalAlpha=.38+i*.041
    paint(`M-10 ${flap}Q-4 ${flap-1} 0 0Q4 ${flap-3} 10 ${flap-1}Q4 ${flap-1} 0 2Q-5 ${flap} -10 ${flap}Z`)
    c.restore()
  }
  seed=bake(ctx,'pines',0,180,960,360,layer=>{
    c=layer
    ridge(442,[[26,121,145],[360,53,122],[962,179,112]],'#393e41',194,47)
    c=ctx
    return seed
  },2)
  for(let i=0;i<14;i++)cloud(930*rand()+93*cos(t*.076+i),361+rand()*106,300,26+rand()*37,.49)
  paint('M540 373L572 361 595 358 622 346 658 343 690 346 733 342 757 347 803 333 829 337 906 310 960 303V540H667L648 492 609 456 602 421 578 398Z',wash(343,211,'#303437','#73787a25'))
  for(let i=0;i<210;i++){
    const x=571+rand()*399,y=347+rand()*49+Math.max(0,624-x)*.34
    c.fillStyle='#14161624'; c.fillRect(x,y,rand()*5,rand()*74)
  }
  // The farther legs disappear into the diluted edge of the wash.
  paint('M662 279L676 286 664 312 659 342 654 346 656 337 657 309ZM711 277L729 277 717 300 703 316 699 340 693 345 695 329 697 311 708 296Z','#4b5051')
  paint('M595 234L613 229Q622 214 635 224L654 218Q650 229 639 231Q653 246 669 254C698 261 717 247 731 263L740 254Q742 264 734 272Q729 288 739 305L736 313 744 343 737 345 730 312Q712 295 708 280Q687 290 674 285L677 310 675 339 677 345H668L671 338 670 312 662 282Q648 278 642 257L631 238Q621 236 610 242L598 240Z')
  paint('M626 226Q598 209 600 181Q603 195 612 203Q606 187 612 169Q610 194 622 211L632 225ZM606 201Q588 199 579 181Q591 194 604 195Z')
  paint('M631 226C652 211 675 201 672 167Q670 186 660 193L661 173Q654 201 642 209Q650 186 639 160Q644 180 639 194Q628 184 626 172Q624 189 638 201L628 222Z')
  paint('M637 215Q629 210 625 191Q624 208 633 220ZM664 188Q680 181 685 171Q684 183 662 195ZM620 216L617 205 622 183 623 205 629 219Z')
  for(let i=0;i<87;i++){
    const x=760+rand()*204,y=355-(x-760)*.19+rand()*10
    paint(`M${x} ${y}q-2 -12 ${-rand()*17+3} ${-rand()*30}L${x+2} ${y}Z`,'#252a2cb0')
  }
  for(let i=0;i<8;i++){
    cloud(170+60*i+60*sin(t*.19+i),388+i*15,260,28,.32)
  }
  bake(ctx,'paper',0,0,960,540,c=>{
    for(const tone of ['#1518190b','#ffffff18']){
      c.fillStyle=tone
      for(let i=0;i<8500;i++)c.fillRect(rand()*960,rand()*540,1.3,1)
    }
  },1.5)
  c.restore()
})
