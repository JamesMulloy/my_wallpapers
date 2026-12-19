study('Clover Local','A strawberry-red train puffs through quilted fields and groves of sugar maples.',(ctx,t)=>{
  const {sin,cos,atan}=Math;
  let seed=87;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  function dot(x,y,r,c,h=r){
    ctx.beginPath(); ctx.ellipse(x,y,r,h,0,0,6.284); ctx.fillStyle=c; ctx.fill();
  }
  function line(c,w){ctx.strokeStyle=c; ctx.lineWidth=w; ctx.stroke()}
  function warp(x,y){return [x+50*sin(y/106+x/270)+y*.21,y+43*sin(x/154-y/250)-x*.086]}
  function edge(x,y,u,v){
    for(let j=0;j<=24;j++)ctx.lineTo(...warp(x+u*j/24,y+v*j/24));
  }
  ctx.save(); ctx.fillStyle='#93bb83'; ctx.fillRect(0,0,960,540);
  const greens=['#aad28b','#85be89','#b9d88c','#77b48a','#97cb88','#65ac83','#c6db8c'];
  for(let i=-2;i<6;i++)for(let j=-1;j<6;j++){
    const x=i*210,y=j*136;
    ctx.beginPath(); edge(x,y,210,0); edge(x+210,y,0,136); edge(x+210,y+136,-210,0); edge(x,y+136,0,-136);
    ctx.fillStyle=greens[(i*4+j*2+21)%7]; ctx.fill(); line('#e4ebb576',3);
    ctx.beginPath();
    for(let a=7;a<205;a+=11){
      const [u,v]=warp(x+a,y+5); ctx.moveTo(u,v); edge(x+a,y+5,0,126);
    }
    line(i%2?'#f5efac26':'#36765d17',i%2?5:2);
  }
  for(let i=0;i<4800;i++)dot(rand()*960,rand()*540,.45+rand(),i%3?'#fafcb736':'#306f5329',.65);
  const rail=x=>269+61*sin(x/110-.86)+14*cos(x/58);
  for(let i=0;i<69;i++){
    const u=rand()*960,v=rand()*540;
    for(let j=0;j<8;j++){
      const x=u+rand()*64-32,y=v+rand()*42-21,r=4+rand()*9;
      if(Math.abs(rail(x)-y)<37)continue;
      if(i%3===0){dot(x,y,r*.2,'#fff9cf'); continue}
      dot(x+5,y+8,r,'#245c5254',r*.8); dot(x,y,r,'#397e60');
      dot(x-1,y-2,r*.88,i%2?'#529967':'#67a466'); dot(x-r*.28,y-r*.37,r*.51,'#b8dc774d');
    }
  }
  ctx.beginPath();
  for(let x=-5;x<970;x+=3)ctx.lineTo(x,rail(x));
  line('#62946960',31); line('#ebdfae',23); line('#8e876a',11); line('#e1c698',7);
  ctx.setLineDash([2,5]); line('#887b61',15); ctx.setLineDash([]);
  function box(x,y,w,h,c){
    ctx.beginPath(); ctx.roundRect(x,y,w,h,3); ctx.fillStyle=c; ctx.fill();
  }
  const head=(767+t*19)%1210-60;
  for(let j=4;j>=0;j--){
    const x=head-j*35;
    ctx.save(); ctx.translate(x,rail(x)); ctx.rotate(atan(61/110*cos(x/110-.86)-14/58*sin(x/58)));
    box(-15,-6,36,20,'#405d485e'); box(-17,-9,34,19,'#384f47');
    if(j){
      box(-15,-10,30,19,'#b75339'); box(-15,-11,30,17,'#fff3c9');
      for(let k=-10;k<=10;k+=5)box(k,-9,1,13,'#ebd5a7');
    }else{
      box(-6,-7,22,14,'#cf4736'); box(-16,-11,15,20,'#f75f42');
      box(-14,-10,11,3,'#ffa975'); dot(10,0,5,'#273f39'); dot(1,0,3,'#fdd477');
    }
    ctx.restore();
  }
  for(let i=0;i<16;i++){
    const age=(i+t*2.8)%16,x=head+9-age*7;
    ctx.globalAlpha=.96*(1-age/16);
    dot(x,rail(x)-age*3.4+sin(age*2+t)*3,4+age*1.2,'#ffffee');
  }
  ctx.globalAlpha=1;
  const glow=ctx.createLinearGradient(0,0,160,540);
  glow.addColorStop(0,'#feffd232'); glow.addColorStop(.55,'#edffbc00'); glow.addColorStop(1,'#11675739');
  ctx.fillStyle=glow; ctx.fillRect(0,0,960,540); ctx.restore();
});
