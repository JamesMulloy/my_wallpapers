study('Wisteria Watch','A winged moon hare keeps watch over a lilac pool as the first fireflies rise.',(ctx,t)=>{
  const c=ctx,{sin,cos,PI}=Math
  let seed=751
  const r=()=> (seed=seed*16807%2147483647)/2147483647
  function oval(x,y,w,h,f,a=0){c.fillStyle=f;c.beginPath();c.ellipse(x,y,w,h,a,0,2*PI);c.fill()}
  function shape(d,f){c.fillStyle=f;c.fill(new Path2D(d))}
  function glow(x,y,s,f){
    const g=c.createRadialGradient(x,y,0,x,y,s)
    g.addColorStop(0,f);g.addColorStop(1,f.slice(0,7)+'00');oval(x,y,s,s,g)
  }
  c.save()
  const sky=c.createLinearGradient(0,0,0,540)
  ;['#55358e','#b68bea','#f5cafb','#a77ddb','#472878'].forEach((f,i)=>sky.addColorStop(i/4,f))
  c.fillStyle=sky;c.fillRect(0,0,960,540)
  glow(315,203,182,'#ffe6eda8')
  shape('M337 155 A51 51 0 1 0 365 222 A45 45 0 0 1 337 155','#fff5d9')
  for(let i=0;i<105;i++)oval(r()*960,60+r()*194,r()+.3,1,'#fff8efbd')
  for(let k=0;k<3;k++)for(let x=-10;x<980;x+=5){
    const y=263+19*k+26*sin(x/109+k)+12*sin(x/51-k)-.00022*(x-446)**2
    const f=['#c593de','#ac7ed1','#855bb8'][k]
    oval(x,y+12,19,15+r()*12,f);c.fillStyle=f;c.fillRect(x,y+12,6,319-y)
    if(r()<.18)oval(x,y,4+r()*7,20+r()*52,f,.04)
  }
  c.fillStyle=sky;c.fillRect(0,326,960,214)
  for(let i=0;i<460;i++){
    const y=327+r()*165,x=310+(r()-.5)*(y-281)*2+6*sin(t+y)
    oval(x,y,1+r()*18,.3+r(),i%3?'#ffefc987':'#fff9ecdb')
  }
  shape('M0 255 Q106 323 244 327 T213 357 Q50 374 0 405Z M960 246 Q873 312 689 331 T647 394 Q973 433 485 466 L0 414V540H960Z','#533182')
  for(let i=0;i<1150;i++){
    const x=r()*960,y=x<268?351-x*.1:358-(x-650)*.17
    if(x>248&&x<576)continue
    const h=5+r()**3*(Math.abs(x-648)<100?12:53),a=sin(i)*.55
    oval(x,y-h*.45,2+r()*4,h*.64,i%2?'#70429e':'#492a76',a)
    if(i%4===0)oval(x+h*sin(a)*.52,y-h,3,5,i%8?'#dda3fc':'#ffcced',a)
  }
  for(let i=0;i<106;i++){
    const x=r()*960,y=12+((x-471)/58)**2*1.45+20*sin(x/60),h=27+r()**2*(55+Math.abs(x-430)*.21)
    oval(x,y-63,74,75,i%2?'#44256c':'#583084')
    const f=['#8550bb','#ad73df','#6f3eac','#d597ef'][i%4]
    for(let j=0;j<h;j+=3){
      const w=1-j/h
      oval(x+(r()-.5)*24*w+sin(t*.6+x)*j*.025,y+j,2+6*w,4+5*w,j>h*.8?'#e3aeff':f,r()-.5)
    }
  }
  glow(664,289,115,'#ffcaff9a')
  oval(679,340,56,6,'#3f216c')
  c.save();c.translate(684,292);c.rotate(.06*sin(t*1.6))
  shape('M-7 26 Q-1 -44 74 -53 Q67 -1 -7 26 M0 24 Q50 -18 68 3 Q49 33 0 24','#f9dcffbb')
  shape('M0 20 Q24 -22 69 -49 Q24 -12 0 20 M5 22 Q38 5 64 4 Q40 10 5 22','#fff6de');c.restore()
  oval(708,318,14,14,'#ffedfa');oval(673,306,33,36,'#f7dcff',-.48)
  oval(649,316,12,25,'#fff3f5',.15);oval(679,318,23,22,'#fff0ff');oval(661,337,20,5,'#fff3ff')
  for(const [x,y,a] of [[638,231,-.17],[662,232,.45]]){
    oval(x,y,10,39,'#fff2ff',a);oval(x,y,5,29,'#efb5e5',a)
  }
  oval(642,270,29,25,'#fff7ff');oval(620,277,12,10,'#fff7ff')
  oval(610,275,3,2,'#824681');oval(632,270,4,5,'#492161');oval(631,268,1.5,1.5,'white')
  oval(641,278,6,3,'#ffc9de')
  for(let i=0;i<380;i++){
    const x=r()*960,y=481+60*r()-115*((x-480)/480)**2
    oval(x,y+35,10,58,i%2?'#321951':'#432366',sin(i))
    if(i%5===0)for(let j=0;j<5;j++)oval(x+7*cos(j*1.257),y+7*sin(j*1.257),7,4,i%3?'#985ecc':'#df99f4',j*1.257)
  }
  for(let i=0;i<43;i++){
    const x=i?960*r():578,y=(i?175+300*r():256)+8*sin(t*.7+i),s=1.6+sin(i+t)
    glow(x,y,s*8,'#ffe8a8ba');oval(x,y,s,s,'#fffacc')
  }
  c.restore()
})
