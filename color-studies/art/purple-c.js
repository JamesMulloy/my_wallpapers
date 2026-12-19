study('Violet Standard','A chrome microphone and a cherry coupe catch the last light of the midnight set.',(ctx,t)=>{
  const c=ctx,{sin,cos,PI}=Math,ink='#100829',pulse=.88+.1*sin(1.6*t)+.02*cos(7*t);
  const paint=(g,...colors)=>{colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g};
  const across=(x,w,...v)=>paint(c.createLinearGradient(x,0,x+w,0),...v);
  const down=(y,h,...v)=>paint(c.createLinearGradient(0,y,0,y+h),...v);
  const box=(x,y,w,h,r,f)=>{c.fillStyle=f;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()};
  const oval=(x,y,w,h,f)=>{c.fillStyle=f;c.beginPath();c.ellipse(x,y,w,h,0,0,2*PI);c.fill()};
  const line=(d,w,f)=>{c.lineWidth=w;c.strokeStyle=f;c.stroke(new Path2D(d))};
  const glow=(x,y,r,f)=>oval(x,y,r,r,paint(c.createRadialGradient(x,y,0,x,y,r),f,f.slice(0,7)+'00'));
  const chrome=(x,w)=>across(x,w,'#ff87ee','#803ebb','#2a144e','#b58eff','#fcfaff','#6634b8','#240e4a','#6feaff');
  c.save();c.lineCap='round';c.lineJoin='round';
  box(0,0,960,540,0,across(0,960,'#170832','#630f90','#290953','#6718b4','#170432'));
  for(let i=-1;i<23;i++){
    const x=i*46+7*sin(i*13);
    box(x,0,57,353,0,across(x,57,'#0c0420dd','#24053a88','#b031ff30','#19062d00'));
  }
  glow(687,227,298,'#932bffde');glow(243,264,212,'#ed18cb72');
  for(const x of [46,54,400,408,897,905])line(`M${x} 0 V335`,1.5,'#ef8cff63');
  c.save();c.globalAlpha=pulse;c.shadowColor='#ff28fa';c.shadowBlur=21;
  for(const w of [9,3])line('M548 330 V231 a135 135 0 0 1 270 0 V330',w,w===9?'#da36ff':'#ffd1fb');
  line('M562 330 V231 a121 121 0 0 1 242 0 V330',1.8,'#ff92ef');c.restore();
  for(const [x,y,r] of [[109,175,25],[175,99,38],[355,148,19],[865,91,25],[494,208,13]]){
    line(`M${x} 0 V${y}`,2,ink);glow(x,y,r*3.6,'#ff508c98');
    oval(x,y,r*.68,r*.68,'#ffbe86');oval(x,y,r*.5,r*.55,'#fff1c2');
    box(x-r*.26,y-r*1.17,r*.52,r*.7,3,ink);box(x-r,y-r*.84,r*2,r, [r,r,0,0],down(y-r,r,ink,'#491449','#f37081'));
  }
  for(let i=0;i<115;i++){
    const x=480+479*sin(i*334.7)+4*sin(t*.34+i),y=175+158*cos(i*713+t*.052),r=i%6===0?4:1;
    oval(x,y,r,r,i%3?'#ffc3fd57':'#ffbd6e88');
  }
  box(0,329,960,211,0,down(329,211,'#b742f7','#46137c','#1c083c','#090621'));
  for(const x of [110,245,352,548,686,818]){
    c.save();c.translate(x,335);c.scale(.42,1.6);glow(0,0,134,x<400?'#ff409baa':'#d565ffb0');c.restore();
  }
  for(let i=0;i<160;i++)box(470+479*sin(i*97),333+(i*73)%207,12+i%56,.7,0,'#ef96ff25');
  oval(257,385,110,9,'#21052e9e');oval(258,382,43,5,'#ffc6fa');oval(258,381,40,4,'#832caa');
  line('M225 383 Q258 381 258 371 V313',4,'#ffd7ff');line('M259 316 V371 Q259 381 293 382',2,'#a18bff');
  const bowl='M182 251 C198 319 318 343 334 251 Z';
  c.fillStyle=across(182,152,'#ffcafa99','#9e3ace44','#f279ff77','#5c31bb66','#ffcffa99');c.fill(new Path2D(bowl));
  c.fillStyle=down(265,47,'#ff64af','#e70a91','#740e80');c.fill(new Path2D('M190 266 C218 325 298 325 326 266 Z'));
  oval(258,266,68,6,'#ff99c6');line(bowl,1.6,'#ffc6fc');oval(258,251,77,6,'#ffd5fc');oval(258,251,74,4.6,'#77209a');
  line('M196 260 Q209 288 240 298',3,'#fff9fd');line('M274 286 L326 220',2,'#ffc17e');
  oval(295,263,12,12,'#970855');oval(291,258,3,2,'#ff99a4');oval(326,220,4,4,'#ffda95');
  c.save();c.translate(683,0);
  oval(10,387,129,12,'#130524cc');oval(0,382,79,10,ink);oval(0,378,78,9,chrome(-78,156));
  oval(0,375,72,8,down(367,16,'#b27de9','#260e4f'));box(-11,313,22,62,4,chrome(-11,22));
  box(-17,350,34,11,3,chrome(-17,34));box(-16,317,32,17,4,chrome(-16,32));
  for(const [w,f] of [[16,ink],[12,chrome(-72,144)],[2,'#ffd2ff']])
    line('M-66 236 V279 Q-66 319 -20 319 H20 Q66 319 66 279 V236',w,f);
  box(-69,230,138,15,5,chrome(-69,138));
  for(const x of [-67,67]){oval(x,237,11,11,'#d698ff');oval(x,237,8,8,ink);oval(x,237,5,5,'#a071dd')}
  c.translate(0,237);c.rotate(-.18);
  box(-53,-85,106,148,35,chrome(-53,106));box(-48,-80,96,138,31,ink);
  for(let i=-3;i<=3;i++)box(i*10-2,-78+1.4*i*i,4,30,2,chrome(-45,90));
  for(let i=0;i<10;i++){
    const w=52-Math.max(0,i-7)**2*1.8;
    box(-w,-55+i*11,w*2,6,3,chrome(-w,w*2));
  }
  box(-8,-58,16,109,6,chrome(-8,16));box(-12,-21,24,30,8,'#150b31');
  oval(0,-6,7,7,'#ff7aca');oval(0,-6,4,4,'#fff6ce');glow(0,-6,31,'#ff4aa780');
  c.globalAlpha=.6+.4*sin(t*1.5);glow(27,-75,38,'#b4ebffff');
  line('M27 -88 V-62 M19 -75 H35',1.4,'#fff');c.restore();
  oval(480,270,600,560,paint(c.createRadialGradient(480,270,195,480,270,553),'#13032100','#0a021873'));
  c.restore();
});
