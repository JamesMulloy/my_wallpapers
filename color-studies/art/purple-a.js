study('The Violet Fold','A river of starlight loops through its own shadow around a missing star.',(ctx,t)=>{
  const c=ctx, tau=2*Math.PI, sin=Math.sin, cos=Math.cos;
  let seed=4901;
  const rnd=()=> (seed=seed*16807%2147483647)/2147483647;
  function glow(x,y,w,h,color,angle=0){
    c.save(); c.translate(x,y); c.rotate(angle); c.scale(w,h);
    const g=c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,color); g.addColorStop(1,color.slice(0,7)+'00');
    c.fillStyle=g; c.fillRect(-1,-1,2,2); c.restore();
  }
  c.save(); c.fillStyle='#0e0620'; c.fillRect(0,0,960,540);
  glow(552,255,590,365,'#451674');
  glow(175,326,350,157,'#482088',-.16);
  glow(689,250,284,221,'#8838c8',-.6);
  c.globalCompositeOperation='lighter';
  for(let i=0;i<1350;i++){
    const x=rnd()*960,y=rnd()*540,r=.32+1.35*rnd()**8;
    c.globalAlpha=(.28+.16*sin(i+t*.5))*r;
    if(r>1.55) glow(x,y,6,6,'#a670ff99');
    c.fillStyle='#e2cdff'; c.fillRect(x-r/2,y-r/2,r,r);
  }
  c.globalAlpha=1;
  const pulse=sin(t*.21);
  glow(642,284,388,58,'#7432cb88',-.08);
  glow(674,184,115,53,'#b54aff88',-.55);
  c.globalCompositeOperation='source-over';
  c.translate(661,259); c.rotate(.48);
  const core=c.createRadialGradient(0,0,37,0,0,109);
  core.addColorStop(0,'#0a0218'); core.addColorStop(.62,'#240645');
  core.addColorStop(1,'#47157c00');
  c.scale(.72,1); c.fillStyle=core; c.fillRect(-110,-110,220,220);
  c.restore(); c.save(); c.globalCompositeOperation='lighter';
  function stream(d){
    const k=sin(d*3+t*.25)*4, y=d*42+k;
    c.beginPath(); c.moveTo(-20,303+y*1.6);
    c.bezierCurveTo(224,202-y*2,302,392+y,621,313+y*.31);
    c.bezierCurveTo(772+d*33,276+y*.32,741+d*22,111-y*.5,659,172-y*.24+pulse*5);
    c.bezierCurveTo(584-d*57,227-y*.32,539-d*24,380+y*.72,697,301+y*.65);
    c.bezierCurveTo(796,251-y*.19,818,188-y,980,229+y*1.8);
  }
  const silk=c.createLinearGradient(0,0,960,0);
  ['#5221a3','#9760ef','#5b28c9','#db88ff','#883ae0'].forEach((v,i)=>silk.addColorStop(i/4,v));
  c.strokeStyle=silk;
  for(let i=0;i<230;i++){
    const d=(rnd()-.5)*2;
    stream(d); c.globalAlpha=.016+.068*(1-Math.abs(d))**3;
    c.lineWidth=i%8===0?6:.3+rnd(); c.stroke();
  }
  c.globalAlpha=1;
  for(const [width,color] of [[13,'#8930e424'],[4,'#cc63ff52'],[1,'#ffdbffda']]){
    stream(0); c.lineWidth=width; c.strokeStyle=color; c.stroke();
  }
  c.save(); c.lineCap='round';
  for(let i=0;i<25;i++){
    const d=.59*sin(i*4.72);
    stream(d);
    c.lineDashOffset=-(t*(43+i%7*14)+i*127);
    c.setLineDash([i%3===0?13:2,177+i*14]);
    c.strokeStyle=i%3===0?'#f3adffb0':'#faf2ff8a';
    c.lineWidth=.6+(i%4)*.22;c.stroke();
  }
  c.restore();
  for(let i=0;i<2100;i++){
    const a=t*.036+rnd()*tau, r=1+(rnd()-rnd())*.26;
    const x=661+r*(66*cos(a)-41*sin(a)),y=259+r*89*sin(a);
    c.globalAlpha=rnd()*.64; c.fillStyle='#d7a1ff'; c.fillRect(x,y,rnd()*1.45,.8);
  }
  c.globalAlpha=1;
  const x=661+66*cos(t*.21)-41*sin(t*.21),y=259+89*sin(t*.21);
  glow(x,y,32,32,'#be50ff9c'); glow(x,y,55,1.6,'#ffbcff');
  glow(x,y,6,6,'#fffaff'); c.restore();
});
