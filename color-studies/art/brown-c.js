study('Bearista', 'A sleepy cinnamon bear hugs a warm cup of coffee at a gingham café table.', (ctx,t,wide=false)=>{
  const c=ctx, ink='#42231e', fur='#bc6b38', honey='#e29955', milk='#ffdfaa';
  c.save(); c.lineCap=c.lineJoin='round';
  const oval=(x,y,w,h,f,s=0,r=0)=>{
    c.beginPath(); c.ellipse(x,y,w,h,r,0,Math.PI*2);
    c.fillStyle=f; c.fill();
    if(s){c.lineWidth=s; c.strokeStyle=ink; c.stroke()}
  };
  const draw=(d,f,s=0,color=ink)=>{
    const p=new Path2D(d);
    if(f){c.fillStyle=f; c.fill(p)}
    if(s){c.lineWidth=s; c.strokeStyle=color; c.stroke(p)}
  };
  const glow=c.createRadialGradient(480,235,60,480,235,520);
  glow.addColorStop(0,'#a86340'); glow.addColorStop(1,'#603326');
  c.fillStyle=glow; c.fillRect(0,0,960,540);
  for(let j=0;j<6;j++) for(let i=0;i<11;i++){
    const x=i*96+(j%2)*48,y=j*72+12;
    for(let k=0;k<4;k++) oval(x+7*Math.cos(k*1.571),y+7*Math.sin(k*1.571),5,3,'#ffc77d18',0,k*1.571);
  }
  if(wide){ c.translate(429,132);c.scale(.51,.51) }
  for(const [x,y,r] of [[221,200,14],[300,97,8],[685,139,13],[757,227,7],[192,235,5],[638,70,5]]){
    c.save(); c.translate(x,y); c.scale(r,r*(1.3+.18*Math.sin(x+t*2)));
    draw('M0 -1 Q.12 -.1 1 0 Q.12 .1 0 1 Q-.12 .1 -1 0 Q-.12 -.1 0 -1','#ffce87'); c.restore();
  }
  oval(480,349,157,112,fur,7);
  c.fillStyle='#905239'; c.fillRect(-900,360,2000,180);
  c.fillStyle='#fbc48533';
  for(let i=-912;i<1080;i+=76) c.fillRect(i,360,38,180);
  for(let j=360;j<540;j+=50) c.fillRect(-900,j,2000,25);
  oval(492,449,226,45,'#4d251d80');
  oval(480,437,207,43,'#bd794e',6); oval(480,431,207,40,milk,5);
  oval(480,433,162,27,'#da955e');
  c.save(); c.translate(480,199+3*Math.sin(t*1.45));
  for(const x of [-103,103]){
    oval(x,-78,45,44,fur,7); oval(x,-78,26,26,'#80402c',5);
  }
  draw('M-139 22 C-139 -53 -92 -117 0 -117 S139 -53 139 22 C139 126 -139 126 -139 22Z',fur,7);
  draw('M-40 -93 Q-10 -104 15 -98',null,7,honey);
  oval(0,40,54,41,'#f5bc79');
  for(const x of [-76,76]){
    oval(x,36,20,10,'#e68962');
    draw(`M${x-16} 8 q16 18 32 0`,null,7);
  }
  draw('M-17 21 C-17 10 17 10 17 21 Q0 49 -17 21',ink);
  draw('M0 33 v9 q-11 14 -21 2 M0 42 q11 14 21 2',null,4);
  c.restore();
  draw('M581 322 C723 255 727 407 577 403',null,38);
  draw('M581 322 C723 255 727 407 577 403',null,26,milk);
  draw('M339 304 Q346 449 480 448 Q614 449 621 304Z',milk,7);
  draw('M367 358 Q396 437 495 431 Q399 417 367 358','#e6a567');
  oval(480,304,141,36,milk,7); oval(480,307,125,26,'#733820',4);
  oval(480,310,113,20,'#ad6135');
  draw('M480 323 C351 290 473 289 480 304 C487 289 609 290 480 323',milk);
  for(const side of [-1,1]){
    c.save(); c.translate(480,0); c.scale(side,1);
    oval(139,323,38,51,fur,7,-.54);
    draw('M114 347 l-6 -11 M127 341 l-6 -11',null,4);
    const w=10*Math.sin(t*1.6+side);
    draw(`M92 296 C${174+w} 252 ${99+w} 231 160 191`,null,8,'#ffebc67a');
    c.restore();
  }
  for(const [x,y,a] of [[239,432,-.5],[270,471,.3],[705,461,-.9],[749,443,.5],[723,412,-.3]]){
    c.save(); c.translate(x,y); c.rotate(a);
    oval(0,0,20,12,'#753a24',4); draw('M-17 0 C-3 -9 4 9 17 0',null,4); c.restore();
  }
  c.restore();
});
