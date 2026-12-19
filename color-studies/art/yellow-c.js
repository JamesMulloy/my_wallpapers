study('Ginkgo Noon','Sunlight filters through fan-shaped ginkgo leaves as a breeze moves through the canopy.',(ctx,t,wide)=>{
  const {sin,cos,abs,PI}=Math
  const random=n=>()=> (n=Math.imul(n,1664525)+1013904223>>>0)/4294967296
  function halo(c,x,y,r,...colors){
    const g=c.createRadialGradient(x,y,0,x,y,r)
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v))
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
  }
  // Each specimen has its own forked veins, scallops, wind tears and age spots.
  // Draw these once, then articulate at the end of the petiole.
  function blade(c,n){
    const rnd=random(712+n*913), phase=rnd()*9, spread=1.03+.38*rnd()
    const split=.18+.34*rnd(), lobe=.04+.07*rnd(), tilt=.15*(rnd()-.5)
    const cuts=Array.from({length:7},()=>[rnd()*1.82-.91,.01+.1*rnd()**2])
    const rim=u=>{
      let r=.91+.06*sin(6*u+phase)+.019*sin(21*u+phase)+.009*sin(64*u)+.005*cos(137*u+phase)
      r-=split*Math.exp(-abs(u-tilt)*24)+lobe*abs(u)**5
      for(const [x,d] of cuts) r-=d*Math.max(0,1-abs(x-u)*110)
      return r
    }
    function point(u,v){
      const a=u*spread*(.68+.32*v)+.07*sin(phase+u*7)*v
      return [v*cos(a)+.045*sin(u*4)*v*v,v*sin(a)]
    }
    c.translate(34,260);c.scale(232,232)
    c.beginPath();c.moveTo(0,0)
    for(let j=0;j<=440;j++){
      const u=j/220-1
      c.lineTo(...point(u,rim(u)))
    }
    c.closePath()
    const g=c.createRadialGradient(-.03,0,0,0,0,1)
    const palette=[
      ['#3c3606','#906400','#d48c00','#ffcb1c','#db8505'],
      ['#a8810c','#e5ad0c','#ffdc22','#fff589','#e4a224'],
      ['#8d6a09','#d79a05','#ffc411','#ffe34c','#eda222'],
      ['#443c08','#977000','#c49a02','#ffcd0a','#bd7412']
    ][n%4]
    ;[0,.23,.58,.88,1].forEach((stop,i)=>g.addColorStop(stop,palette[i]))
    c.fillStyle=g;c.fill()
    c.strokeStyle='#fff0a9b0';c.lineWidth=.008;c.stroke();c.clip()
    // The light crosses broad pleats, while the vein forks catch much finer highlights.
    for(let j=0;j<280;j++){
      const u=j/140-1
      const k=.55*sin(17*u+phase)+.3*sin(u*29+phase)+.14*sin(61*u)
      c.beginPath();c.moveTo(0,0)
      for(let a=1;a<=6;a++)c.lineTo(...point(u,1.1*a/6))
      for(let a=6;a>=1;a--)c.lineTo(...point(u+.011,1.1*a/6))
      c.fillStyle=k>0?'#ffffbe':'#753100';c.globalAlpha=abs(k)*.20;c.fill()
    }
    c.globalAlpha=1
    function vein(u,base,v,w,depth){
      const end=depth?v+(1-v)*(.35+.17*rnd()):1.05
      const tip=point(u,end),mid=point(u,(v+end)/2)
      c.beginPath();c.moveTo(...base);c.quadraticCurveTo(...mid,...tip)
      c.lineWidth=.0017+depth*.00065;c.strokeStyle='#99540366';c.stroke()
      c.translate(0,.003);c.strokeStyle='#fffbae99';c.stroke();c.translate(0,-.003)
      if(depth)for(const side of [-1,1])vein(u+side*w,tip,end,w/2,depth-1)
    }
    for(let j=0;j<14;j++)vein((j+.5)/7-1,[0,0],0,1/28,3)
    // Out-of-focus shadows cast by overlapping leaves.
    if(n%3!==1){
      const x=.23+.36*rnd(), y=rnd()*.98-.49
      const g=c.createLinearGradient(x-.34,y-.28,x+.15,y+.2)
      g.addColorStop(0,'#4e27008c');g.addColorStop(.72,'#8e530052');g.addColorStop(1,'#67330000')
      c.fillStyle=g;c.fillRect(-1,-1,3,2)
    }
    for(let j=0;j<1800;j++){
      const u=2*rnd()-1, r=rim(u)*(1-rnd()**2*.84)
      const [x,y]=point(u,r),s=.001+rnd()**8*.008
      c.fillStyle=j%4?'#93550028':'#fffad63b';c.fillRect(x,y,s,s)
    }
    for(let j=0;j<11;j++){
      const u=rnd()*1.85-.93
      const [x,y]=point(u,rim(u)-rnd()*.09)
      halo(c,x,y,.007+.03*rnd(),'#84360091','#9f430000')
    }
  }
  const sprites=Array.from({length:12},(_,n)=>surface(ctx,'ginkgo'+n,304,520,c=>blade(c,n)).image)
  bake(ctx,'grove',0,0,960,540,c=>{
    const rnd=random(892)
    halo(c,613,208,773,'#ffffdc','#ffeb62','#eeb202','#935806','#4b340b')
    for(let i=0;i<440;i++){
      const x=rnd()*1100-70,y=rnd()*700-80,r=5+82*rnd()**2
      const ink=rnd()<.55?'#fffcaf':'#614100'
      c.globalAlpha=.07+.35*rnd()
      halo(c,x,y,r,ink+'a0',ink+'89',ink+'9f',ink+'00')
    }
    c.globalAlpha=1
    halo(c,624,222,282,'#fffde3fa','#fff49585','#ffd80000')
  },1.25)
  const wind=(x,y)=>sin(.82*t-x*.004+y*.003)+.35*sin(1.56*t+x*.006)
  function leaf(x,y,a,len,roll,n,swing){
    const d=len*.54, bend=.09*len*sin(swing)
    ctx.save();ctx.translate(x,y);ctx.rotate(a)
    ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(d*.54,bend,d,0)
    ctx.strokeStyle='#644010';ctx.lineWidth=len*.014;ctx.stroke()
    ctx.strokeStyle='#ffee83aa';ctx.lineWidth=len*.007;ctx.stroke()
    ctx.translate(d,0);ctx.rotate(.12*sin(swing))
    ctx.transform(len,0,len*.1*cos(swing),len*roll,0,0)
    ctx.drawImage(sprites[n],-34/232,-260/232,304/232,520/232)
    ctx.restore()
  }
  function limb(x,y,dx,dy,curve,size,seed,count){
    const r=random(seed)
    const node=u=>[x+dx*u+5*u*u*wind(x,y),y+dy*u+curve*4*u*(1-u)+10*u*u*wind(x+dx*u,y)]
    ctx.beginPath()
    for(let side of [1,-1])for(let i=0;i<=50;i++){
      const u=side>0?i/50:1-i/50,[X,Y]=node(u)
      ctx.lineTo(X,Y+side*(.6+5.2*(1-u)**1.7)*size+.7*sin(u*31))
    }
    ctx.fillStyle='#60400b';ctx.fill()
    for(let i=0;i<count;i++){
      const u=1-i/count,[X,Y]=node(u), twig=(dx<0?PI:0)+(r()-.5)*1.9
      const len=size*(15+31*r()),x1=X+len*cos(twig),y1=Y+len*sin(twig)
      ctx.beginPath();ctx.moveTo(X,Y);ctx.lineTo(x1,y1)
      ctx.strokeStyle='#77510b';ctx.lineWidth=1.9*size;ctx.stroke()
      for(let k=0;k<4;k++){
        const phase=r()*6.28, gust=wind(x1,y1)+.26*sin(phase+t*2)
        const a=twig+(k-1.5)*.96+.6*(r()-.5)+.28*cos(twig)+gust*.104
        const length=size*(50+48*r()),roll=.41+.52*r()+.1*sin(phase+gust)
        leaf(x1,y1,a,length,roll,Math.floor(r()*12),phase+gust)
      }
    }
  }
  ctx.save()
  limb(1000,55,-270,85,-15,.82,387,5)
  limb(-25,245,253,-61,-22,.73,913,5)
  limb(-47,12,440,84,-20,1.15,84,6)
  limb(1000,483,-229,-170,-21,1.06,95,5)
  limb(-40,546,332,-153,-21,1.3,165,4)
  const sun=618+8*sin(t*.46)
  ctx.globalCompositeOperation='screen'
  halo(ctx,sun,222,237+19*cos(.7*t),'#fffffff5','#ffef8d9e','#ffe76520','#ffdf0000')
  halo(ctx,sun,222,50,'#ffffff','#ffffe500')
  ctx.globalCompositeOperation='source-over'
  for(let j=0;j<3;j++){
    const u=(t*.057+j/3+.08)%1
    leaf(298+158*j+55*sin(11*u+j),-72+u*686,3*u+sin(u*14),22+4*j,.23+.55*sin(u*17+j),j*3,u*12)
  }
  const rnd=random(901)
  for(let j=0;j<76;j++){
    const x=rnd()*960+17*sin(j+t*.34),y=(rnd()*610+t*(4+6*rnd()))%610-32
    ctx.globalAlpha=.53+.38*sin(j+t)
    halo(ctx,x,y,1+rnd()*3,'#fffde9','#fffaac00')
  }
  ctx.restore()
})
