study('Perpetual Noon','A sun-bleached stair climbs endlessly around a blue well of shade.',(ctx,t,wide=false)=>{
  const c=ctx, white='#fffef7', shade='#acbfd4', ink='#273e61';
  const grad=(x,y,X,Y,a,b)=>{
    const g=c.createLinearGradient(x,y,X,Y);
    g.addColorStop(0,a); g.addColorStop(1,b); return g;
  };
  function fill(color,...points){
    c.beginPath(); points.forEach(([x,y])=>c.lineTo(x,y)); c.closePath();
    c.fillStyle=color; c.fill();
  }
  const p=(u,v,z=0)=>[480+20*(u-v),35+10*(u+v)+z];
  c.save();
  c.fillStyle=grad(0,0,300,540,'#dae4ea','#fffdf3'); c.fillRect(0,0,960,540);
  if(wide){c.translate(468,135);c.scale(.5,.5)}
  fill('#859db9',[wide?-890:0,4],[212,0],[wide?-890:0,wide?422:106]);
  fill('#677f9f',[480,35],[1080,78],[1080,540],[480,540]);
  fill('#b7c7d4',[wide?-890:0,446],[80,406],[480,540],[wide?-890:0,540]);

  // The inner walls meet far below the rim.
  fill(grad(300,155,415,318,'#fffef9','#ebe8db'),p(0,0),p(0,20),p(20,20));
  fill(grad(480,92,660,316,'#6883a6','#cbd8e4'),p(0,0),p(20,0),p(20,20));
  fill('#405b80',p(4,12),p(4,16),p(16,16),p(16,4),p(12,4),[480,267]);
  fill('#e7edf0',[480,270],[652,356],[480,442],[308,356]);
  fill(ink,[240,235],[480,315],[632,391],[480,440]);

  // Two facades, with the vault cut obliquely through the sunward side.
  c.save(); c.transform(1,.5,0,1,80,235);
  c.fillStyle=grad(0,0,0,320,white,'#eee9dc'); c.fillRect(0,0,400,390);
  fill('#8ea5bf',[0,0],[0,214],[155,0]);
  function arch(x,y,r,color){
    c.beginPath(); c.arc(x,y,r,Math.PI,2*Math.PI);
    c.lineTo(x+r,380); c.lineTo(x-r,380); c.closePath();
    c.fillStyle=color; c.fill();
  }
  arch(202,165,84,grad(116,100,275,190,'#4c668a','#96afc7'));
  c.clip(); arch(239,129,84,grad(202,65,202,265,'#192e50','#526c8a'));
  c.restore();
  c.save(); c.transform(1,-.5,0,1,480,435);
  c.fillStyle=grad(0,0,370,210,'#829bb9','#c6d3df'); c.fillRect(0,0,400,350);
  for(let i=0;i<5;i++){
    const x=72+i*60;
    c.fillStyle=ink; c.fillRect(x,58,22,270);
    fill('#dae0e1',[x,58],[x+9,67],[x+9,330],[x,330]);
  }
  fill('#425e81',[0,0],[400,0],[400,17],[0,17]);
  c.restore();

  // Each flight gains a riser per tread, yet all four landings join.
  function flight(u,v,du,dv){
    const up=du+dv<0;
    const at=(i,j,h=0)=>p(u+i*du+j*Math.abs(dv),v+i*dv+j*Math.abs(du),h);
    for(let n=0;n<12;n++){
      const i=up?11-n:n, z=up?4.5:0;
      if(up) fill(du?shade:'#758eae',at(i+1,0),at(i+1,4),at(i+1,4,z+.5),at(i+1,0,z+.5));
      fill(white,at(i,0,.3),at(i,4,.3),at(i+1,4,z-.3),at(i+1,0,z-.3));
      if(!up) fill('#d1dbe1',at(i,0),at(i,4),at(i,4,1.2),at(i,0,1.2));
    }
  }
  flight(4,0,1,0); flight(16,4,0,1); flight(16,16,-1,0); flight(0,16,0,-1);
  for(const u of [0,16]) for(const v of [0,16])
    fill(white,p(u,v),p(u+4,v),p(u+4,v+4),p(u,v+4));
  c.restore();
});
