study('Bonbon Local','A strawberry gondola carries two rabbits over a sea of spun sugar.',(ctx,t,wide=false)=>{
  const c=ctx,{sin,cos,PI}=Math, cream='#fff6db', berry='#9d4777';
  const gradient=(y,h,...colors)=>{
    const g=c.createLinearGradient(0,y,0,y+h);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v)); return g;
  };
  function oval(x,y,w,h,color){
    c.fillStyle=color; c.beginPath(); c.ellipse(x,y,w,h,0,0,2*PI); c.fill();
  }
  function box(x,y,w,h,r,color){
    c.fillStyle=color; c.beginPath(); c.roundRect(x,y,w,h,r); c.fill();
  }
  function stroke(d,color,w){
    c.strokeStyle=color; c.lineWidth=w; c.stroke(new Path2D(d));
  }
  c.save(); c.lineCap='round';
  box(0,0,960,540,0,gradient(0,440,'#e790c5','#ffb4cd','#ffe0cc','#fff0cd'));
  const glow=c.createRadialGradient(wide?331:372,223,97,wide?331:372,223,288);
  glow.addColorStop(0,'#fff3bb90'); glow.addColorStop(1,'#ffeacd00');
  oval(wide?331:372,223,290,290,glow); oval(wide?331:372,223,102,102,gradient(121,205,'#fffee7','#ffe8ba'));
  for(let i=0;i<64;i++){
    const x=(i*379)%960,y=(i*i*17+31)%347,r=(i%7===0?6:1.6)*(1+.35*sin(t*1.7+i));
    oval(x,y,r,.21*r,'#fffbe7'); oval(x,y,.2*r,r,'#fffbe7');
  }
  function bank(y,size,phase,light,mid,dark){
    for(let i=-3;i<960/size+4;i++){
      const x=i*size+14*sin(.17*t+phase),r=size*(.83+.32*cos(i*8+phase));
      const top=y+34*sin(x*.012+phase)+17*cos(i*3.5+phase)-.00035*(x-465)**2;
      const g=gradient(top,1.6*r,light,mid,dark);
      box(x-r,top,2*r,600,r,g);
      oval(x-.7*r,top+r*.89,r*.55,r*.55,gradient(top+.34*r,r,light,mid,dark+'00'));
    }
  }
  bank(322,49,0,'#fff1db','#ffd7d4','#ef9ec8');
  bank(376,79,2,'#fff6dd','#ffc0d1','#da85bd');
  const wire=x=>211-.00033*(x-150)**2;
  for(const dy of [0,5]) stroke(`M0 ${wire(0)+dy} Q480 ${wire(0)+47.52+dy} 960 ${wire(960)+dy}`,'#af618a',1.6);
  function car(x,s){
    c.save(); c.translate(x,wire(x)); c.scale(s,s);
    c.save(); c.rotate(Math.atan(-.00066*(x-150)));
    box(-33,-3,66,13,6,berry);
    for(const u of [-23,23]) oval(u,3,4,4,cream);
    c.restore(); c.rotate(.035*sin(t*.8+x*.001));
    stroke('M0 6 V27 Q0 39 -14 44 L-34 66 M0 25 L33 66',berry,6);
    box(-53,60,106,16,8,berry); box(-66,200,132,17,9,berry);
    box(-91,70,182,140,42,gradient(70,140,'#fffcde','#ffe4bf','#f48aa5','#ca487d'));
    box(-85,83,170,79,25,berry);
    const glass=gradient(89,69,'#6275a2','#96b9cf','#ffe1ce');
    for(const u of [-79,-25,29]){
      box(u,89,50,67,13,glass);
      stroke(`M${u+8} 120 l12 -22 M${u+15} 121 l6 -11`,'#ffffff54',3);
    }
    for(const u of [-1,51]){
      const fur=u<0?cream:'#ffd0c0';
      for(const dx of [-6,6]) oval(u+dx,130,4,13,fur);
      oval(u,146,14,11,fur); for(const dx of [-6,3]) oval(u+dx,145,1.6,2,berry);
    }
    box(-94,155,188,10,5,cream); box(-89,165,178,9,4,'#f2608c');
    box(-88,68,176,16,8,'#e75486'); box(-81,68,162,5,3,'#ffabc0');
    for(const u of [-60,60]) oval(u,186,7,7,cream);
    stroke('M-35 187 H35 M-26 194 H26','#ffb0b3',3); c.restore();
  }
  car(151+14*sin(.13*t),.36); car(639-25*sin(.13*t),1);
  bank(467,96,4,'#fff2de','#ffbfd0','#e88bbb');
  bank(555,126,1,'#ffdecc','#f698bc','#cf71ac');
  c.restore();
});
