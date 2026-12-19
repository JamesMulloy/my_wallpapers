study('Across the Roaring Forties','A cutter rides a train of cobalt swells as wind tears spray from a breaking crest.',(c,t,wide)=>{
  const {sin,cos,PI,exp}=Math
  const rng=seed=>()=> (seed=seed*16807%2147483647)/2147483647
  const stops=(g,...inks)=>{inks.forEach((v,i)=>g.addColorStop(i/(inks.length-1),v));return g}
  const paint=(d,ink)=>{c.fillStyle=ink;c.fill(new Path2D(d))}
  const line=(x,y,X,Y,w,ink)=>{
    c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.strokeStyle=ink;c.lineWidth=w;c.stroke()
  }
  c.save()
  bake(c,'squall',0,0,960,315,b=>{
    const r=rng(678)
    b.fillStyle=stops(b.createRadialGradient(682,279,8,682,267,685),'#fffce1','#9eeaff','#278cfc','#114acf','#05207c')
    b.fillRect(0,0,960,315)
    b.save();b.rotate(.105)
    for(let i=0;i<410;i++){
      const x=r()*1320-200,y=r()**1.7*213-45, w=40+r()**2*229
      b.save();b.translate(x,y);b.scale(w,1+r()**3*24)
      b.fillStyle=stops(b.createRadialGradient(0,0,0,0,0,1),i%3?'#e1faff36':'#041a622c','#76baff00')
      b.fillRect(-1,-1,2,2);b.restore()
    }
    b.restore()
    b.fillStyle='#2974c3a6';b.fill(new Path2D('M0 293V196L69 224 104 220 167 254 226 260 256 269 354 282 464 293Z M748 292L800 270 820 266 838 236 856 232 870 246 892 239 913 204 960 186V292Z'))
    b.fillStyle='#1452a3';b.fill(new Path2D('M800 294L854 278 887 273 904 259 916 230 939 219 960 222V294Z M752 293L763 284 770 255 779 250 785 279 801 293Z'))
  },1.6)
  c.fillStyle=stops(c.createLinearGradient(0,286,0,540),'#66c9f7','#074bbb','#041459')
  c.fillRect(0,286,960,254)
  const rand=rng(983)
  for(let i=0;i<480;i++){
    const y=rand()**2*93,x=i%3?rand()*960:680+(rand()-rand())*(80+y)
    c.globalAlpha=.42+.38*sin(2*t+i)
    c.fillStyle=i%3?'#064eac':'#fffde8'
    c.fillRect(x+3*sin(t+i),286+y,2+rand()*21,.5+rand())
  }
  c.globalAlpha=1
  const spray=surface(c,'mist',80,80,b=>{
    b.fillStyle=stops(b.createRadialGradient(40,40,0,40,40,40),'#e6ffffda','#befaff60','#d4feff00')
    b.fillRect(0,0,80,80)
  }).image
  // A packet of longer swells carries short, faster-changing ripples. Compress
  // their leading slopes and release foam as the steepest face tips forward.
  function swell(center,base,height,width,phase,front,back,main=false){
    const r=rng(754+phase*113)
    const omega=.88+.13*phase
    const cycle=omega*t+phase, breaking=(.5+.5*sin(cycle-.46))**2
    const crest=center+width*(.135*sin(cycle-.9)+.055*sin(.44*t+phase))
    const h=height*(.938+.107*cos(cycle-1.5)+.034*sin(.53*t))
    const top=base-h, edge=new Float32Array(1101)
    for(let j=0;j<=1100;j++){
      const x=j-60, u=(x-crest)/width, v=x*.026-t*1.48+phase
      const ripple=5.6*sin(v)+2.3*cos(.058*x-2.12*t+phase)+1.23*sin(.142*x-2.86*t)
      const swell=h*exp(-u*u*(u>0?3.6+2.8*breaking:.74))
      const chop=main?2.2*sin(x*.34-4.6*t)*exp(-7*u*u):0
      edge[j]=base-swell+ripple*(1-.54*swell/h)+chop
    }
    const water=x=>edge[Math.max(0,Math.min(1100,Math.round(x)+60))]
    c.beginPath();c.moveTo(-5,560)
    for(let j=55;j<=1025;j+=2)c.lineTo(j-60,edge[j])
    c.lineTo(965,560);c.closePath()
    const grad=c.createLinearGradient(0,top-3,0,base+53)
    grad.addColorStop(0,front);grad.addColorStop(.16,main?'#10bbef':'#1589ed')
    grad.addColorStop(.48,'#0754c9');grad.addColorStop(1,back)
    c.fillStyle=grad;c.fill()
    c.save();c.clip()
    if(main){
      const glow=c.createRadialGradient(crest+18,top+5,0,crest,top,165)
      c.fillStyle=stops(glow,'#c5fffbb8','#38e7fe36','#004e9d00');c.fillRect(crest-170,top-20,340,210)
      // Refracted light and dark troughs follow the local curvature.
      for(let j=0;j<95;j++){
        const u=j/95, x=crest-104+u*184, y=water(x)
        c.beginPath();c.moveTo(x,y)
        const bend=15*sin(u*16+t*.85)
        c.bezierCurveTo(x-31,y+32,x-1+bend,base-15,x+100+bend,base+26)
        c.lineWidth=1+4*r();c.strokeStyle=j%4?'#0e4aad0d':'#d0ffff19';c.stroke()
      }
    }
    for(let i=0;i<(main?470:155);i++){
      const x=r()*1090-88+9*sin(t+i), depth=r()**1.7*(h+90)
      const w=5+r()**3*83
      c.beginPath()
      for(let j=0;j<=7;j++){
        const f=j/7,X=x+w*f, y=water(X)
        c.lineTo(X,y+depth+2*sin(4*f+x+t)+f*depth*.073)
      }
      c.strokeStyle=i%3?'#6ddffe45':'#00155e39';c.lineWidth=.36+r()**3*2.8;c.stroke()
    }
    // Lacy bands spill down the face, stretching as they travel.
    for(let j=0;j<(main?13:5);j++){
      const age=(j/(main?13:5)+t*.34)%1
      c.globalAlpha=(1-age)**2*Math.min(1,age*13)
      c.beginPath()
      for(let k=-110;k<80;k+=2){
        const x=crest+k+age*22
        const foam=age*age*(main?78:21)*(1+.48*cos(.11*k+j)+.21*sin(.28*k-t))
        const y=water(x)+foam+3*sin(k*.23+j)+2*cos(k*.53)
        if(sin(k*.19+j)+sin(k*.37-j)>.86)c.moveTo(x,y)
        else c.lineTo(x,y)
      }
      c.strokeStyle='#eaffffdc';c.lineWidth=1.4+2*(1-age);c.stroke()
    }
    c.restore()
    if(main){
      const x=crest+17, y=water(x), reach=36+43*breaking
      c.save();c.translate(x,y)
      c.fillStyle=stops(c.createLinearGradient(0,-8,0,reach),'#e9ffff','#67e9fc','#20b1f400')
      c.beginPath();c.moveTo(-31,6)
      c.bezierCurveTo(7,-18,reach,-9,reach+13,reach*.99)
      c.bezierCurveTo(reach*.65,reach*.37,12,8,-30,12);c.fill()
      c.restore()
      // Whitewater accelerates over the lip, then fans into the trough.
      for(let i=0;i<340;i++){
        const f=(r()+t*(.57+r()*.28))%1, dx=(r()-.5)*31
        const X=x+dx+reach*(1.59*f-.45*f*f)
        const Y=y-38*f+(reach*1.9+21)*f*f+dx*.22+r()*10
        c.globalAlpha=.82*sin(f*PI)**.6
        c.fillStyle='#efffff'
        c.fillRect(X,Y,.64+r()*2,1+f*r()*5)
      }
      for(let i=0;i<52;i++){
        const age=(r()+t*.61)%1, sz=10+age*34
        c.globalAlpha=(1-age)*(.09+.21*breaking)
        c.drawImage(spray,x+reach*age-sz*.5+(r()-.5)*62,y+age*age*reach*.9-18*sin(PI*age)-sz*.5,sz,sz)
      }
    }
    // Droplets are launched at the crest, then fall under gravity.
    c.fillStyle='#eeffff'
    for(let i=0;i<(main?670:135);i++){
      const a=(r()+t*(.64+r()*.61))%1
      const source=crest+(r()-r())*width*.64
      const force=exp(-(((source-crest)/width)**2)*13)*h*(.44+.56*breaking)
      const vx=force*(.13+.51*r()),vy=force*(.15+.57*r())
      const x=source+a*vx,y=water(source)-a*vy+a*a*(vy+force*.27)
      c.globalAlpha=(1-a)*.92
      const size=.45+r()**3*2.2
      if(i%6===0)c.drawImage(spray,x-size*3,y-size*3,size*6,size*6)
      else c.fillRect(x,y,size*1.4,size)
    }
    c.globalAlpha=1
  }
  swell(927,321,24,152,2,'#8dfcff','#10359e')
  const chop=x=>321+4.8*sin(x*.033-t*1.65)+2.1*cos(.06*x-2.14*t)
  const bx=679+13*sin(t*.32)
  c.save();c.translate(bx,chop(bx));c.rotate(.035+Math.atan2(chop(bx+28)-chop(bx-28),56))
  for(let i=0;i<110;i++){
    const a=(i*.618+t*.46)%1,x=-23-a*151
    const y=-1+sin(i*14.2)*a*10+2*cos(a*17+t*3)+a*7
    c.globalAlpha=(1-a)*.86
    line(x,y,x+3+6*a,y-.8,1.1,'#d7feff')
  }
  c.globalAlpha=1
  paint('M-37 -9Q0 -3 40 -11L25 1H-24Z','#031d59')
  line(-6,-5,-6,-89,1.6,'#06326e')
  paint('M-8 -85Q-11 -40 -39 -14L-8 -12Z M-3 -73Q6 -44 34 -16L-3 -12Z','#fffef1')
  paint('M-8 -85Q-11 -40 -39 -14Q-12 -32 -8 -85 M-3 -73L-3 -12 6 -13Z','#97dafa')
  for(let j=0;j<4;j++)line(-7,-24-j*13,-28+j*5,-26-j*13,.55,'#6daacc9c')
  line(-5,-82,38,-10,.68,'#286c9b')
  line(-37,-8,36,-11,1,'#fdcd92')
  paint(`M-6 -89Q4 ${-91+2*sin(t*7)} 14 ${-85+2*cos(t*7)}L-6 -84Z`,'#ff5321')
  c.restore()
  for(let j=0;j<56;j++){
    const f=(t*.84+j*.618)%1,x=bx+33-85*f,y=chop(x)-3*sin(f*PI)+sin(j*7)*1.8
    line(x,y,x+3+3*cos(j),y+.4,.55+rand(),'#deffffcc')
  }
  swell(233,353,46,263,1,'#4cdcff','#042885')
  swell(282,413,198,255,4,'#8effff','#031b70',true)
  swell(903,461,94,234,3,'#1ab6ff','#021456')
  swell(43,523,101,246,5,'#118ffd','#030e46')
  c.restore()
})
