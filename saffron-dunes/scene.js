poster({ caravan: true, wind: 75, speed: 100 }, (g,layer,w,random,s) => {
  const { sin, cos, exp, PI, min, max } = Math;
  // Stretch the dunes with the display, keeping the sun and figures in proportion.
  const sx = w/1800;
  const m = layer('motion',0,370,w,760);
  function paint(y0,y1,...colors) {
    const fill=g.createLinearGradient(0,y0,0,y1);
    colors.forEach((color,i) => fill.addColorStop(i/(colors.length-1),color));
    return fill;
  }
  function shape(fill,coords) {
    g.fillStyle=fill;
    g.fill(new Path2D(coords));
  }
  function line(color,width,path) {
    g.strokeStyle=color;
    g.lineWidth=width;
    g.stroke(new Path2D(path));
  }
  function sun(r,color) {
    g.fillStyle=color;
    g.beginPath(); g.arc(w*.676,290,r,0,2*PI); g.fill();
  }
  g.fillStyle=paint(0,500,'#63a3aa','#bbc8ad','#fdd6a0','#ffbe7f');
  g.fillRect(0,0,w,1000);
  const radius=min(w*.155,123);
  const glow=g.createRadialGradient(w*.676,290,radius,w*.676,290,radius*3.8);
  glow.addColorStop(0,'#fff3beaa'); glow.addColorStop(1,'#fff5ba00');
  sun(radius*3.8,glow);
  sun(radius,paint(184,415,'#fffde0','#fff2bc'));
  g.save(); g.scale(sx,1);
  for (let i=0;i<55;i++) {
    const a=random()*1850-120,b=120+random()*325,len=90+random()*460;
    shape('#fffed028','M'+a+' '+b+' q'+len*.45+' '+(-random()*12)+' '+len+' -2Z');
  }

  // Eroded sandstone. A flat cap, steep strata, then a long slope of scree.
  function mesa(a,b,k,width,c1,c2) {
    g.save(); g.translate(a,b); g.scale(width,k);
    shape(c1,'M-258 4L-137 -43L-114 -68L-100 -76L-88 -117L-82 -119L-74 -193L-64 -195L-60 -199H42L48 -191L67 -190L69 -154L81 -148L86 -82L109 -74L130 -39L270 10Z');
    shape(c2,'M-258 4L-137 -43L-114 -68L-100 -76L-88 -117L-82 -119L-74 -193L-64 -195L-60 -199H-4L-16 -188L-52 -180L-51 -158L-28 -157L-26 -132L-54 -123L-32 -115L-56 -81L-53 -77L-96 -56L-108 -32Z');
    shape(c2,'M33 -186L41 -145L34 -102L23 -79L27 -113Z');
    shape(c2,'M-12 -154L-2 -160L-13 -93L-37 -69L-22 -104Z');
    for(let i=0;i<14;i++) {
      const y= -181+random()*108;
      line(c2,random()*1.75,'M-63 '+y+' h'+random()*117);
    }
    g.restore();
  }
  mesa(140,478,.9,1.68,'#e9ac83','#e3a47f');
  mesa(1490,476,.51,1.31,'#efb27d','#e9a97b');
  mesa(792,473,.39,.86,'#f1b77e','#e7a77b');
  mesa(1650,482,.86,1.04,'#e9a371','#d98867');
  mesa(420,479,.83,.94,'#df956a','#ca7860');
  mesa(580,477,.55,.37,'#e69e6c','#cf8063');
  g.fillStyle=paint(359,488,'#ffdf9300','#ffd28fa8');
  g.fillRect(0,359,1800,129);

  // Long interlocking ridges. Each crest separates a sun-facing slope from a steep slip face.
  shape('#f9bd73','M0 426 Q236 423 467 466 C775 500 859 427 1075 451 S1502 465 1800 426V1000H0Z');
  shape('#e49754','M0 428Q160 418 460 465C310 440 220 487 45 500H0Z');
  shape('#e89c58','M608 490C898 432 975 435 1110 457Q1022 443 967 469L855 504Z');
  shape(paint(450,575,'#ffd077','#f39947'),'M0 530Q340 483 694 504C1112 533 1470 430 1613 450Q1748 472 1800 457V780H0Z');
  shape(paint(453,559,'#dd703a','#f6a24c'),'M770 527C1210 489 1478 427 1613 450C1475 457 1423 540 1350 571Z');
  shape(paint(464,708,'#ffcb67','#f28a35','#e1572b'),'M0 501C240 522 264 442 447 478S708 560 1041 557Q1400 574 1800 486V1000H0Z');
  shape(paint(472,600,'#c45435','#f1893b'),'M0 501C240 522 264 442 447 478C277 460 288 560 139 604H0Z');
  shape('#d65930','M1090 574C1380 544 1522 528 1800 486Q1570 531 1551 605Z');

  const ridge = a => 643 - 131*exp(-(((a-1210)/379)**2)) - 49*cos((a-355)/285);
  const slope = a => (ridge(a+1)-ridge(a-1))*.5;
  let crest='M-4 '+ridge(-4);
  for (let a=0; a<=1804; a+=4) crest+=' L'+a+' '+ridge(a);
  shape(paint(521,824,'#ffd577','#f7a033','#ea5720'),crest+'V1000H-4Z');
  g.save();
  g.clip(new Path2D(crest+'V1000H-4Z'));
  // Striations curve downwind, gradually disappearing toward the trough.
  for (let i=0;i<102;i++) {
    const a=-217+i*23, b=ridge(a);
    const k=65+55*cos(a*.006);
    line('#ffedaf30',.6+random()*1.7,'M'+a+' '+(b+9+random()*9)+'q'+k+' 65 '+(k*1.34)+' 175');
  }
  g.restore();
  line('#ffe4a5',2.5,crest);

  const nearRidge='M0 575C146 588 322 740 798 719C1198 685 1608 741 1800 730';
  const rightRidge='M0 922C235 868 486 842 749 819C1151 785 1165 641 1577 638Q1709 640 1800 596';
  const behindNear=new Path2D(nearRidge+'V0H0Z'), behindRight=new Path2D(rightRidge+'V0H0Z');
  shape(paint(575,825,'#ffb23e','#f58626','#cf411f'),nearRidge+'V1000H0Z');
  shape(paint(574,879,'#aa3627','#df5524','#ed7830'),'M0 575C146 588 322 740 798 719C375 773 296 947 0 929Z');
  shape(paint(614,1080,'#ffbf42','#f67c28','#d84b22'),rightRidge+'V1000H0Z');
  shape(paint(630,993,'#ae2e24','#c13d27','#812031'),'M0 922C235 868 486 842 749 819C1151 785 1165 641 1577 638C1193 667 1351 988 786 1000H0Z');
  line('#ffe797',2.2,'M0 922C235 868 486 842 749 819C1151 785 1165 641 1577 638');
  for (let i=0;i<75;i++) {
    const a=1200+11*i;
    line('#ffe29938',1+random()*2,'M'+a+' 1020q'+(-60+random()*10)+' -206 '+(150+random()*15)+' -342');
  }
  shape(paint(820,1000,'#f47523','#bb3024'),'M0 809C212 781 397 935 840 947C1255 971 1494 870 1800 878V1000H0Z');
  shape(paint(809,1030,'#792031','#4d1c2b'),'M0 809C212 781 397 935 840 947Q970 952 1111 943C679 986 370 856 270 1000H0Z');
  shape('#84242a','M1339 1000Q1620 862 1800 878V1000Z');
  g.restore();

  const camel = new Path2D('M-28 -21Q-21 -26 -17 -24C-12 -24 -9 -39 -3 -39C3 -40 9 -30 15 -28Q20 -27 23 -21C30 -26 25 -44 34 -46L33 -50L38 -47L45 -46L49 -41Q46 -38 38 -40C34 -32 34 -14 23 -13Q14 -8 -5 -13L-17 -11L-22 -17L-20 -22Q-27 -17 -28 -6Z');
  const saddle = new Path2D('M-16 -27L-5 -36L10 -31L9 -17L-13 -18Z');
  const dark='#49212a';
  function animal(a,i,t,k) {
    const phase=t*3+i*5;
    m.save(); m.translate(a*sx,ridge(a)+3);
    m.scale(k,k);
    m.rotate(Math.atan(slope(a)/sx)*.48);
    m.lineWidth=3;
    m.lineCap='round';
    for (let j=0;j<4;j++) {
      const h=(j%2?phase:phase+PI)+(j<2?0:PI*.86);
      const start=(j<2?-15:16)+(j%2)*3;
      const end=start+sin(h)*7-3;
      m.strokeStyle=j%2?dark:'#73332b';
      m.beginPath(); m.moveTo(start,-16);
      m.lineTo((start+end)*.5+(j<2?2:-1),-7);
      m.lineTo(end,1-3*max(0,cos(h))); m.stroke();
    }
    m.translate(0,sin(phase*2)*.7);
    m.fillStyle=dark; m.fill(camel);
    m.fillStyle=i%2?'#ac3823':'#853329'; m.fill(saddle);
    m.fillStyle='#ffb958'; m.fillRect(-12,-22,20,1.8);
    if (i===0 || i===3) {
      m.fillStyle=dark;
      m.beginPath(); m.arc(5,-56,4.7,0,PI*2); m.fill();
      m.beginPath(); m.moveTo(4,-55); m.lineTo(12,-32); m.lineTo(-8,-32); m.closePath(); m.fill();
      m.fillStyle='#fff3c6'; m.fillRect(-.4,-60,10,3);
      m.beginPath(); m.moveTo(0,-58); m.lineTo(-17,-55+sin(t*2)*2); m.lineTo(0,-55); m.fill();
    }
    m.restore();
  }
  // Wide spans open on a left-hand caravan and a right-hand sun, clear of the bezel.
  const panoramic = w >= 2800;
  const startPosition = panoramic ? 625 : 1080;
  const dust=Array.from({length:panoramic ? 512 : 320},()=>[random()*1800,random(),random()*2*PI,random()*15+6]);
  return t => {
    // The caravan emerges from behind the left dune and disappears into the next valley.
    m.save();
    m.scale(sx,1);
    m.clip(behindNear);
    m.clip(behindRight);
    m.scale(1/sx,1);
    if (s.caravan) {
      const k=min(1,w/1050);
      const gap=90*k/sx;
      const lead=(t*8*k/sx+startPosition)%(1800+6*gap)-gap;
      for (let i=0;i<5;i++) {
        const a=lead-i*gap;
        if (a*sx >= -80*k && a*sx <= w+80*k) animal(a,i,t,k*(i===2?.83:.95));
      }
    }
    if (s.wind) {
      m.fillStyle='#fff4bb';
      for (const [start,r,p,v] of dust) {
        const a=(start+t*v)%1800;
        const b=ridge(a)-r*r*64+sin(t*.7+p)*6;
        m.globalAlpha=(1-r)*(.38+.36*sin(p+t*.86))*s.wind/100;
        m.fillRect(a*sx,b,1.3+v*.097,.9+r);
      }
    }
    m.restore();
  };
});
