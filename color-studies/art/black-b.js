study('Eye Contact','A lone diver’s torch finds the eye of a colossal whale in black water.',(ctx,t,wide=false)=>{
  const c=ctx, tau=Math.PI*2;
  let seed=73;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  function oval(x,y,w,h,color,a=0){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,a,0,tau);c.fill();
  }
  function mist(x,y,w,h,rgb,alpha){
    c.save();c.translate(x,y);c.scale(w,h);
    const g=c.createRadialGradient(0,0,0,0,0,1);
    for(const s of [0,.25,.55,1])g.addColorStop(s,'rgba('+rgb+','+alpha*(1-s)**2+')');
    oval(0,0,1,1,g);c.restore();
  }
  function line(d,col,w){
    c.strokeStyle=col;c.lineWidth=w;c.stroke(new Path2D(d));
  }
  c.save();c.fillStyle='#010204';c.fillRect(0,0,960,540);c.lineCap='round';
  const heave=6*Math.sin(t*.63), drift=7*Math.sin(t*.29);
  const aim=.063*Math.sin(t*.54)+.013*Math.sin(t*.93);
  c.translate((wide?576:658)+drift,316+heave);c.rotate(.32);
  mist(-190,0,405,190,'22,57,68',.36);
  mist(31,0,106,59,'49,110,122',.48);
  c.save();
  c.translate(-drift+7*Math.sin(t*.22),-heave+4*Math.cos(t*.32));
  c.clip(new Path2D('M-700 -200 Q-365 -196 -209 -100 C-151 -64 -110 -8 -144 16 Q-175 36 -209 34 Q-162 35 -152 25 C-153 86 -386 139 -683 130Z'));
  c.fillStyle='#020408';c.fillRect(-700,-200,620,350);
  mist(-238,-20-aim*320,260,130,'65,115,125',.86);
  mist(-217,53,221,56,'48,80,85',.62);
  for(let j=0;j<7;j++){
    const x=-460+j*49+15*Math.sin(t*.35+j);
    mist(x,-57-12*Math.cos(t*.45+j),38,86,'83,148,157',.12);
  }
  seed=bake(c,'whale-skin',-500,-124,375,234,c=>{
    for(let i=0;i<7000;i++){
      const x=rand()*365-495,y=rand()*225-120;
      c.beginPath();c.ellipse(x,y,rand()*2.4,.2+rand(),-.25,0,tau);
      c.fillStyle=rand()<.6?'#00061021':'#afd5cf0b';c.fill();
    }
    return seed;
  },Math.min(ctx.canvas.width/960,2.5));
  for(let i=0;i<14;i++)
    line('M-159 '+(32+i*4)+' Q-241 '+(75+i*6)+' -498 '+(47+i*9),'#01070c83',1+rand()*2);
  line('M-485 12 C-350 -7 -297 65 -141 16','#000307',5);
  line('M-452 15 C-350 2 -294 68 -145 20','#81aaa538',1.2);
  mist(-320,-5,72,36,'0,3,5',1);
  for(let i=0;i<7;i++)
    line('M-382 '+(i*4-10)+' Q-331 '+(-39-i*3)+' -282 '+(-9+i),'#03091066',1.4);
  const blink=1-.96*Math.exp(-(((t%16-9)/.31)**2));
  c.save();c.translate(-320,-5);c.scale(1,blink);c.translate(320,5);
  oval(-320,-5,22,11,'#081115',-.09);
  oval(-320,-4,14,9,'#3d615c',-.09);
  for(let j=0;j<40;j++){
    const a=j*tau/40;
    oval(-320+12*Math.cos(a),-4+7.8*Math.sin(a),1.6,.32,'#a2d3b57a',a);
  }
  oval(-319+1.1*Math.sin(t*.34),-5,9.4,7,'#010407');
  oval(-313,-8,2.7,1.25,'#bee4da',.23);c.restore();
  line('M-345 -3 Q-325 -28 -292 -6','#7da79d75',1.7);
  c.restore();
  c.save();c.rotate(aim);
  c.globalCompositeOperation='lighter';
  for(let i=1;i<=13;i++){
    const w=12+i*8.5,g=c.createLinearGradient(0,0,-455,0);
    g.addColorStop(0,'#a8f5ff16');g.addColorStop(.28,'#77cdd809');g.addColorStop(1,'#54939b00');
    c.fillStyle=g;c.fill(new Path2D('M0 -1 L-455 '+(-w)+' V'+w+' L0 1Z'));
  }
  for(let i=0;i<510;i++){
    const x=-rand()*383,y=(rand()-.5)*(.51*-x+8)+7*Math.sin(t*.55+i);
    oval(x,y,rand()*.8,.46,'rgba(183,235,224,'+rand()*.33*(1+x/390)+')');
  }
  c.restore();
  c.rotate(-.14);
  const ink='#010407';
  oval(18,-4,5,5,ink);oval(30,1,12,5,ink,.17);oval(31,-5,10,3,ink,.16);
  line('M25 1 L15 5 L3 0',ink,3.6);
  for(const side of [-1,1]){
    const kick=side*(6+4.7*Math.sin(t*2.4));
    c.save();c.translate(37,1);c.rotate(kick*.02);
    line('M0 0 Q12 '+(side*6)+' 23 '+kick,ink,3.4);
    c.fillStyle=ink;c.fill(new Path2D('M21 '+kick+' l13 -3 l2 7 Z'));
    c.restore();
  }
  line('M14 -6 Q15 -10 20 -9 M22 -8 L35 -6 M3 -1 L10 2','#76b7b8',.75);
  for(let i=0;i<13;i++){
    const h=(rand()*49+t*9)%49;
    oval(17-h*.18+Math.sin(i+h*.34)*3,-10-h,rand()*1.2,.65,'rgba(119,195,206,'+(.42-h*.008)+')');
  }
  mist(0,0,29,21,'115,239,255',.85);mist(0,0,9,9,'193,255,255',1);
  oval(0,0,2.1,1.65,'#f4ffff');c.restore();
});
