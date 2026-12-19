study('Marmalade Twist','Tangerine wheels turn slowly among ink-green leaves and orange blossoms on speckled paper.',(ctx,t)=>{
  const c=ctx, {sin,cos,PI}=Math, cream='#fff0be', gold='#ffbb32', red='#dd3814', ink='#123f36';
  let seed=825;
  const rnd=()=> (seed=seed*16807%2147483647)/2147483647;
  const place=(x,y,s,a)=>{c.save();c.translate(x,y);c.scale(s,s);c.rotate(a)};
  const shape=(d,f)=>{c.fillStyle=f;c.fill(new Path2D(d))};
  function oval(x,y,w,h,f,a=0){
    c.fillStyle=f;c.beginPath();c.ellipse(x,y,w,h,a,0,2*PI);c.fill();
  }
  function leaf(x,y,s,a){
    place(x,y,s,a+.045*sin(.7*t+x+y));
    shape('M0 0 Q30 -71 118 -27 Q69 32 0 0',ink);
    shape('M0 0 Q52 -25 118 -27 Q69 32 0 0','#36704a');
    shape('M0 0 Q47 -25 99 -24 Q50 -20 0 3',gold);
    c.restore();
  }
  function whole(x,y,s,a){
    place(x,y,s,a);
    oval(4,5,110,102,'#bd3517');
    oval(0,0,110,103,red);
    oval(-8,-7,103,96,'#ff9821');
    for(let i=0;i<460;i++){
      const u=rnd()*2*PI,r=95*Math.sqrt(rnd());
      oval(r*cos(u)*1.05,r*sin(u),.5+rnd()*1.6,1.1,r*cos(u-.8)>39?'#ce320f96':'#fff39a75',u);
    }
    shape('M-80 -32 Q-65 -78 -22 -77 Q-58 -66 -80 -32',cream);
    leaf(0,-91,.84,-2.26);leaf(-2,-91,1.14,-.03);
    shape('M-25 -92 L-4 -96 L-1 -116 L6 -116 L4 -96 L23 -90 L6 -89 L-3 -80 L-7 -90Z',ink);
    c.restore();
  }
  function wheel(x,y,s,a){
    place(x,y,s,a+t*.047*(x<480?1:-1));
    oval(4,4,124,124,red);oval(0,0,124,124,gold);oval(-1,1,114,113,cream);
    for(let j=0;j<10;j++){
      c.rotate(PI/5);
      shape('M13 -3 L91 -27 Q101 -30 103 -18 Q107 0 102 20 Q100 29 91 26 L13 4 Q5 0 13 -3',j%3?'#ff7315':'#f34c13');
      for(let k=0;k<32;k++){
        const r=29+64*rnd(),u=(rnd()-.5)*.48;
        oval(r*cos(u),r*sin(u),2+rnd()*5,1+rnd(),k%3?'#ffcb456e':'#cf300d50',u);
      }
      if(j%3===1)shape('M29 1 Q50 -10 50 0 Q49 8 29 1',cream);
    }
    c.restore();
  }
  function flower(x,y,s){
    place(x,y,s,.2*sin(.58*t+x));
    for(let i=0;i<5;i++){c.rotate(2*PI/5);oval(0,-17,10,19,cream)}
    oval(0,0,10,10,ink);oval(-1,0,6,6,gold);c.restore();
  }
  c.save();c.fillStyle='#fa691b';c.fillRect(0,0,960,540);
  whole(88,34,.79,2.65);wheel(371,-8,.91,.2);whole(611,6,.82,2.44);wheel(872,22,.94,.4);
  whole(-39,293,.94,-.38);wheel(226,270,1.04,.1);whole(680,289,1.08,.24);wheel(955,276,.81,.3);
  wheel(71,531,.95,.3);whole(348,538,.91,-.42);wheel(577,532,.93,0);whole(862,551,.99,.13);
  leaf(461,275,.85,-1.19);leaf(454,283,.96,2.46);
  for(const p of [[451,262,1.17],[516,318,.67],[418,182,.51],[209,83,.65],[737,79,.64],[815,187,.49],[166,422,.56],[465,411,.65],[728,452,.82],[941,412,.5]])flower(...p);
  for(const f of ['#7e1a0c30','#fffbd639']){
    c.fillStyle=f;c.beginPath();
    for(let i=0;i<15500;i++)c.rect(960*rnd(),540*rnd(),.5+1.6*rnd(),.55+.8*rnd());
    c.fill();
  }
  c.restore();
});
