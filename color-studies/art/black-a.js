study('Mainspring', 'A loose spiral of brushed black steel catches a blade of silver light.', (ctx,t,wide=false)=>{
  const c=ctx, tau=Math.PI*2, {sin,cos,exp,pow}=Math;
  c.save();
  const ground=c.createRadialGradient(340,112,10,422,245,565);
  ground.addColorStop(0,'#242629');
  ground.addColorStop(.58,'#101113');
  ground.addColorStop(1,'#040506');
  c.fillStyle=ground;
  c.fillRect(0,0,960,540);
  let seed=318;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<50000;i++){
    c.fillStyle=i%2?'#ffffff06':'#00000020';
    c.fillRect(random()*960,random()*540,1,1);
  }
  c.translate(wide?697:509,276); if(wide)c.scale(.56,.56);
  c.rotate(-.29);
  c.scale(1,.52);
  const shadow=c.createRadialGradient(0,78,165,0,78,423);
  shadow.addColorStop(0,'#000');
  shadow.addColorStop(.6,'#000e');
  shadow.addColorStop(1,'#0000');
  c.fillStyle=shadow;
  c.fillRect(-450,-380,900,900);
  c.scale(1,1/.52);
  const strips=[], n=12200, h=96;
  for(let i=0;i<=n;i++){
    const f=i/n, a=.63+(f-1)*tau*4.15, r=26+324*f;
    const x=r*cos(a), y=.52*r*sin(a)-h/2;
    strips.push({x,y,a,f});
  }
  const faces=strips.slice(1).map((p,i)=>[strips[i],p]);
  faces.sort((a,b)=>a[0].y-b[0].y);
  const steel=(v)=>`rgb(${v*.94},${v*.975},${v*1.035})`;
  c.lineWidth=1.45;
  for(const [p,q] of faces){
    const {x,y,a,f}=p;
    const beam=(angle,width)=>exp(-pow(sin((a-angle)*.5)*2/width,2));
    const glint=beam(2.31+.04*sin(t*.45),.145);
    const light=beam(2.5,.49)*39+glint*52+beam(.43,.17)*32+
      beam(4.28,.44)*36+beam(5.71,.08)*55+beam(3.08,.035)*20;
    const v=(10+light)*(.62+.38*f)*(.92+random()*.16);
    const g=c.createLinearGradient(x,y,x,y+h);
    g.addColorStop(0,steel(v*1.32+6));
    g.addColorStop(.12,steel(v));
    g.addColorStop(.78,steel(v*.47));
    g.addColorStop(1,steel(v*.15));
    c.strokeStyle=g;
    c.beginPath();
    c.moveTo(x,y);
    c.lineTo(x,y+h);
    c.stroke();
    const edge=57+light*1.8+83*beam(3.72,.65)+94*beam(1.12,.49);
    c.strokeStyle=steel(edge*.52);
    c.beginPath();
    c.moveTo(x,y+1.6);
    c.lineTo(q.x,q.y+1.6);
    c.stroke();
    c.strokeStyle=steel(edge);
    c.beginPath();
    c.moveTo(x,y);
    c.lineTo(q.x,q.y);
    c.stroke();
  }
  const end=strips[n];
  const cut=c.createLinearGradient(0,end.y,0,end.y+h);
  cut.addColorStop(0,'#e1e3e6');
  cut.addColorStop(1,'#292a2c');
  c.fillStyle=cut;
  c.fillRect(end.x-1,end.y,2.2,h);
  c.restore();
});
