study('The Walnut Ephemeris','A miniature brass solar system turns above a clockwork well in figured walnut.',(ctx,t,wide=false)=>{
  const c=ctx, {sin,cos,PI}=Math, tau=PI*2;
  let seed=713;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const tint=(g,...colors)=>{colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g};
  const disc=(x,y,r,f,w=0)=>{
    c.beginPath(); c.arc(x,y,r,0,tau);
    if(w){c.strokeStyle=f;c.lineWidth=w;c.stroke()}else{c.fillStyle=f;c.fill()}
  };
  const ring=(r,w,f)=>disc(0,0,r,f,w);
  const radial=(n,a,draw)=>{c.save();c.rotate(a);for(let i=0;i<n;i++){draw(i);c.rotate(tau/n)}c.restore()};
  const brass=r=>tint(c.createLinearGradient(-r,-r*.56,r,r*.56),'#572a14','#c08748','#ffe2a0','#9a5a27','#54270f','#dfa85c','#724019');
  const ball=(x,y,r,light,mid)=>{
    disc(x+3,y+r*.5,r*1.06,'#0f0503aa');
    disc(x,y,r,tint(c.createRadialGradient(x-r*.37,y-r*.48,0,x,y,r),'#fff8d9',light,mid,'#341509','#9c6131'));
  };
  c.save();
  c.fillStyle=tint(c.createRadialGradient(422,134,20,483,232,596),'#a66032','#6c351d','#371a10','#140905');
  c.fillRect(0,0,960,540);
  for(let i=0;i<1200;i++){
    const h=rand()*840-120, k=rand()*6;
    c.beginPath();
    for(let x=-8;x<980;x+=8){
      const u=x+h*.55, y=h-.09*x+13*sin(u*.013+h*.015)+6*cos(u*.032+h*.025)+24*sin(h*.024+u*.006);
      c.lineTo(x,y+1.2*sin(x*.05+k)+rand()*.6);
    }
    c.lineWidth=.25+rand()**4*4;c.strokeStyle=i%3?'#1905002c':'#ffa7601c';c.stroke();
  }
  c.translate(wide?688:543,265);if(wide)c.scale(.52,.52);c.rotate(-.18);c.scale(1,.84);
  for(const r of [278,281,340,454,459])ring(r,1,'#eaaf6360');
  radial(24,0,()=>{disc(340,0,2,'#cea267');c.fillStyle='#f1bf7444';c.fillRect(281,0,38,.8)});
  disc(14,33,295,tint(c.createRadialGradient(14,33,209,14,33,295),'#0e0402','#100501bb','#17070400'));
  for(let y=19;y>=0;y-=3)disc(0,y,246,y===0?brass(241):y%2?'#3c180b':'#754021');
  disc(0,0,239,'#39180b');ring(236,2,brass(212));ring(216,3,brass(210));
  radial(180,0,i=>{c.fillStyle=i%5?'#b3743e':'#ffe1a4';c.fillRect(220,0,i%5?6:13,i%5?1:2)});
  disc(0,0,212,tint(c.createRadialGradient(-50,-80,0,0,0,212),'#64351c','#2d130a','#0f0704'));
  const gear=(x,y,r,n,a)=>{
    c.save();c.translate(x,y);
    const metal=brass(r);
    for(const d of [5,0]){
      c.save();c.translate(0,d);const f=d?'#160903':metal;
      radial(n,a,()=>{c.fillStyle=f;c.fillRect(r-5,-3,10,6)});
      ring(r-7,14,f);
      radial(6,a,()=>{c.fillStyle=f;c.fillRect(0,-4,r-12,8)});
      disc(0,0,15,f);c.restore();
    }
    ring(r-4,1,'#ffdc9288');ring(r-11,1,'#44210f');disc(0,0,9,'#311408');ball(0,0,6,'#edbb74','#aa5f22');
    c.restore();
  };
  for(const [angle,n] of [[-2.88,28],[-.84,35],[.89,21],[1.94,28]]){
    const distance=71+2*n, phase=(35+n)*angle+(n-1)*PI;
    gear(distance*cos(angle),distance*sin(angle),2*n,n,(phase-35*t*.048)/n);
  }
  gear(0,0,70,35,t*.048);
  for(const r of [80,131,184,201,207])ring(r,r>195?4:1.6,brass(r));
  radial(12,0,()=>{disc(205,0,6,'#411d0e');ball(205,0,4,'#f7c883','#9d5627')});
  for(const [r,a,size,light,mid] of [[184,3.75+t*.033,22,'#e4b88c','#a75b38'],[131,.48+t*.064,15,'#e8ddb6','#807151'],[80,2.1+t*.12,10,'#ffd197','#c16932']]){
    const x=cos(a)*r,y=sin(a)*r;
    c.save();c.rotate(a);c.fillStyle='#11060399';c.fillRect(0,1,r,9);
    c.fillStyle=brass(r);c.fillRect(0,-4,r,8);c.fillStyle='#fff0be99';c.fillRect(0,-4,r,1);c.restore();
    disc(x,y,size+5,brass(r));disc(x,y,size+2,'#2d130a');
    c.save();c.translate(x,y);c.scale(1,1/.84);ball(0,-5,size,light,mid);c.restore();
  }
  disc(0,0,51,brass(51));ring(45,3,'#48220e');
  radial(32,t*.048,()=>{c.fillStyle='#ffde8c';c.fillRect(43,0,6,1)});
  c.scale(1,1/.84);ball(0,-13,37,'#ffda77','#c47722');
  c.restore();
});
