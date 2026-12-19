study('Underglaze','Two porcelain butterfly koi turn between lotus blossoms in a cobalt current.',(ctx,t)=>{
  const c=ctx, ink='#092c92', ice='#afd9ff', white='#fffef1', tau=2*Math.PI;
  const paint=(d,f,s,w=1)=>{
    const p=new Path2D(d);
    if(f){c.fillStyle=f;c.fill(p)}
    if(s){c.strokeStyle=s;c.lineWidth=w;c.stroke(p)}
    return p;
  };
  const dot=(x,y,r,f)=>{c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=f;c.fill()};
  c.save(); c.lineCap=c.lineJoin='round';
  const g=c.createRadialGradient(495,252,12,480,270,553);
  g.addColorStop(0,'#164ee1');g.addColorStop(.67,'#0837b5');g.addColorStop(1,'#031d72');
  c.fillStyle=g;c.fillRect(0,0,960,540);
  for(let i=-22;i<=22;i++){
    const y=i*16+265+7*Math.sin(t*.33+i*.22);
    paint(`M-20 ${y-54} C225 ${y+249} 316 ${y+106} 480 ${y} S775 ${y-213} 980 ${y+60}`,null,'#85caff31',i%5?1:2);
  }
  function lotus(x,y,r,angle){
    c.save();c.translate(x,y);c.rotate(angle+.035*Math.sin(t*.5+x));c.scale(r,r);
    for(let k=0;k<3;k++){
      for(let j=0;j<10;j++){
        c.rotate(tau/10);
        paint('M0 0 Q-32 -34 0 -69 Q32 -34 0 0Z',k===1?ice:white,ink,1.7);
        paint('M0 -11 Q-15 -29 0 -58 Q-6 -32 0 -11 M3 -16 Q13 -32 4 -49',ink);
      }
      c.rotate(tau/20);c.scale(.69,.69);
    }
    dot(0,0,20,ink);
    for(let j=0;j<9;j++){c.rotate(tau/9);dot(0,12,3,white)}
    dot(0,0,5,white);c.restore();
  }
  for(let side=0;side<2;side++){
    c.save();
    if(side){c.translate(960,540);c.rotate(Math.PI)}
    paint('M-15 308 C92 245 -31 93 157 96 S316 23 472 -8 M60 147 C137 219 253 101 146 93 M78 102 C38 57 90 -8 138 17 Q157 28 149 46',null,ice,2.5);
    for(const [x,y,a] of [[44,227,-.7],[46,205,2.9],[100,168,-.55],[174,157,-.2],[215,90,-1.5],[256,82,.25],[304,61,-1.3],[88,59,2.9]]){
      c.save();c.translate(x,y);c.rotate(a);
      paint('M0 0 C13 -30 48 -21 71 -11 C45 -12 25 15 0 0',ice);
      paint('M0 0 Q24 -12 56 -12',null,ink,1.8);c.restore();
    }
    lotus(123,99,1.18,.2);lotus(36,261,.55,0);lotus(268,76,.51,.4);
    for(let i=0;i<48;i++)dot((i*137)%960,(i*71)%255+5*Math.sin(t*.6+i),.8+i%4*.45,ice);
    c.restore();
  }
  function koi(x,y,a,size,phase){
    const beat=Math.sin(t*1.3+phase);
    c.save();c.translate(x+9*Math.sin(t*.36+phase),y+6*beat);c.rotate(a+.035*beat);c.scale(size,size);
    c.save();c.translate(-91,21);c.rotate(.13*beat);
    paint('M9 -6 C-26 -4 -56 -76 -132 -44 C-68 -46 -70 -7 -28 4 C-76 2 -59 68 -122 72 C-44 95 -40 32 9 7Z',white,ink,2);
    for(let i=0;i<7;i++){
      paint(`M0 0 C-45 ${-6-i*4} -63 ${-44-i*2} ${-78-i*5} ${-35-i*1.7} M0 4 C-44 ${12+i*5} -57 ${59+i*4} ${-78-i*4} ${64+i*1.7}`,null,'#4b86d8',1.1);
    }
    c.restore();
    for(const sign of [-1,1]){
      c.save();c.scale(1,sign);c.translate(38,17);c.rotate(beat*.09);
      paint('M5 0 C-2 52 -49 35 -78 64 Q-52 7 -12 0Z',ice,ink,1.6);
      for(let i=1;i<=7;i++)paint(`M0 1 Q${-14-i*5} ${10+i*5} ${-34-i*5} ${23+i*4}`,null,white,1.7);
      c.restore();
    }
    const body=paint('M-99 15 C-49 13 -31 -54 54 -34 C83 -27 99 -6 96 5 C91 25 55 36 13 29 C-41 19 -53 39 -99 27Z',white,ink,2);
    c.save();c.clip(body);
    paint('M-86 12 Q-45 28 -38 5 T-9 -32 L21 -44 C44 -9 5 -22 9 -1 Q-8 15 -22 7 Q-40 38 -84 24Z M4 35 Q10 8 27 17 T47 8 Q62 21 47 38Z',ink);
    for(let j=0;j<9;j++)for(let i=0;i<10;i++){
      const u=40-i*11,v=(j-4)*10+(i%2)*5;
      paint(`M${u} ${v-5} q-12 5 0 10`,null,'#689de4',1);
    }
    c.restore();
    paint('M57 -27 Q39 -15 53 0 Q41 12 56 26 M91 -4 Q98 3 90 10',null,ink,2);
    for(const s of [-1,1]){
      dot(75,2+s*16,5,ink);dot(76,1+s*16,1.6,white);
      paint(`M93 ${3+s*5} q20 ${s*7} 10 ${s*26}`,null,white,1.6);
    }
    c.restore();
  }
  koi(306,225,-.17,1.12,0);koi(646,314,Math.PI-.26,.89,2.7);
  c.restore();
});
