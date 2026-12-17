poster({ beam: 80, flock: true, speed: 100 }, (g, m, w, rand, s) => {
  const { sin, cos, PI, min, max } = Math;
  const x = w * .705, sun = w * .286;
  const sea = 632;
  const span = w >= 2800 ? min(2.5, w / 1800) : 1;
  const cliffScale = min(1,w / 1180);
  const gradient = (a, b, ...colors) => {
    const paint = g.createLinearGradient(0, a, 0, b);
    colors.forEach((c, i) => paint.addColorStop(i / (colors.length - 1), c));
    return paint;
  };
  function shape(fill, path) {
    g.fillStyle = fill;
    g.fill(new Path2D(path));
  }
  function box(fill, a, b, c, d) {
    g.fillStyle = fill;
    g.fillRect(a,b,c,d);
  }
  function disk(ctx, color, a,b,r) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(a,b,r,0,2*PI); ctx.fill();
  }
  function haze(ctx, a,b,r, color) {
    const paint = ctx.createRadialGradient(a,b,0,a,b,r);
    paint.addColorStop(0,color); paint.addColorStop(1,'rgba(255,172,112,0)');
    disk(ctx,paint,a,b,r);
  }

  box(gradient(0,sea,'#131e47','#364576','#806493','#df8790','#ffb577'),0,0,w,sea);
  haze(g,sun,511,515,'#ff9e67bb');
  const stars = Array.from({length: 180}, () => [rand()*w, rand()*280, rand()*1.4, rand()*6]);
  const lights = stars.map(([a,b,r,p]) => {
    disk(g,'#ffe7cc7a',a,b,r);
    const path = new Path2D();
    path.arc(a,b,r,0,2*PI);
    return {path,p};
  });
  // Broad strokes of cirrus in the sunset.
  for (let i = 0; i < 88; i++) {
    const a = rand()*w, b = 180+rand()*425, len = 60+rand()*440, h = rand()*16;
    shape(i%3 ? '#ffc09523' : '#43386930', 'M'+a+' '+b+' q'+len*.4+' '+(-h)+' '+len+' '+(-h)+' l'+(-len*.68)+' '+h+'Z');
  }
  const radius = min(w*.113,91);
  haze(g,sun,492,radius*2.1,'#ffde8899');
  disk(g,gradient(396,578,'#fff7ca','#ffcb88'),sun,492,radius);
  // Cloud banks have long, horizontal bases and wind-flattened billows.
  function cloud(a,b,span,h,tint) {
    g.save(); g.translate(a,b); g.scale(span/400,h/60);
    shape(tint,'M0 0 Q45 -7 95 -9 Q107 -19 141 -15 Q152 -31 172 -26 Q203 -61 252 -50 Q286 -49 295 -29 Q331 -29 335 -16 Q385 -10 400 -3Z');
    shape('#ffc3a133','M92 -8 Q128 -18 188 -15 L141 -14 Q168 -32 197 -30 Q220 -50 280 -42 Q235 -62 201 -43 Q183 -45 171 -27 Q147 -30 139 -17Z');
    g.restore();
  }
  cloud(-w*.18,360,w*.43,78,'#584d8088');
  cloud(w*.53,213,w*.59,85,'#36396877');
  cloud(w*.32,527,w*.27,17,'#c26a7d88');
  cloud(-w*.08,554,w*.41,21,'#c76f7999');
  cloud(w*.74,450,w*.48,58,'#62447388');
  for (let i=0; i<4; i++) {
    let d = 'M0 633';
    for (let a=0; a<=w+12; a+=12) {
      const height = (31-i*6)*(1+cos(a*.014+i*3)*.47+cos(a*.037)*.16+rand()*.17)
        + max(0,1-a/(.27*w))*(74-i*14);
      d+=' L'+a+' '+(639-height);
    }
    shape(['#cc7780','#a3637a','#6f5576','#4b4766'][i],d+' L'+w+' 640H0Z');
  }
  box(gradient(sea,1000,'#a97588','#555783','#23496e','#14294a','#0e1d37'),0,sea,w,368);
  const glints = [];
  // Keep the same wave density across an extended desktop. These strokes are baked once.
  for (let i=0; i<1800*span; i++) {
    const z = rand()**1.8, a = rand()*w, b = sea+z*366;
    const length = (8+rand()*116)*(.4+z), h = (.6+rand()*5)*(.35+z);
    const color = i%3 ? '#192d5547' : '#f5b9b939';
    shape(color, 'M'+a+' '+b+' q'+(length*.4)+' '+(-h*1.7)+' '+length+' 0 l'+(-length*.8)+' '+h+'Z');
  }
  for (let i=0; i<350; i++) {
    const z=rand()**1.65, b=sea+z*330;
    const a=sun+(rand()+rand()-1)*(radius*1.7+z*115);
    glints.push([a,b,4+rand()*(33+z*55),.6+rand()*(1.9+z*2),rand()*6,1-z]);
  }
  // All shoreline coordinates are relative to the lamp's center.
  g.save();
  g.translate(x,0); g.scale(cliffScale, 1);
  const ink = '#121d36';
  function pine(a,b,h,c) {
    g.save(); g.translate(a,b); g.scale(h/100,h/100); g.rotate(.07);
    box(c,-1.2,-89,2.4,98);
    for (let j=0;j<9;j++) {
      const width = 4+j*(1.7+rand()*.7), y = -99+j*8;
      shape(c,'M0 '+y+' l'+(-width)+' 26  '+width+' -5 '+width+' 3Z');
    }
    g.restore();
  }
  const reach = (w-x)/cliffScale+70;
  // Anchor trunks to the actual cliff line even when it runs all the way to a second display.
  const ground = a => 552 - 103*(a-156)/(reach-156);
  for (let a=144; a<reach-20; a+=7+rand()*9) {
    pine(a,max(ground(a)+4,572-80*sin((a-140)/325)),40+rand()*96,'#2c3050');
  }
  // Whitewashed keeper's house with a slate roof and warm windows.
  const lamp = '#ffda8f';
  box('#d48d78',57,507,132,53);
  box('#633e56',130,507,60,56);
  shape('#ab5960','M46 510L73 483H166L137 510Z');
  shape('#202138','M126 514L164 480L201 514Z');
  box(ink,90,469,12,27);
  for (let i=0;i<3;i++) {
    box(ink,69+22*i,520,12,18);
    box(lamp,71+22*i,522,7,12);
  }
  box(ink,152,526,16,32);
  box(lamp,166,500,6,9);
  // Tapered tower. Warm light on the left and cool shadow on the right.
  g.save(); g.scale(max(1, .74/cliffScale),1);
  shape('#ffe5bc','M-27 323H27L48 554H-48Z');
  shape('#d95248','M-32 375H32L37 428H-37Z');
  shape('#cb4a47','M-41 477H41L46 531H-46Z');
  shape('#3023447f','M-5 323H27L48 554H-7Z');
  shape('#2c2651a8','M17 323H27L48 554H26Z');
  shape('#29234199','M-27 325H27L28 344L-28 335Z');
  for (let i=0;i<3;i++) {
    const y=351+i*68;
    box(ink,-14,y,8,16); box(lamp,-13,y+1,4,11);
  }
  box(ink,-12,518,20,30);
  box(ink,-49,546,98,14);
  shape(ink,'M-44 310H44L28 329H-28Z');
  box('#ef9265',-41,309,82,3);
  for (let j=-42; j<=42; j+=7) box(ink,j-1,291,2,19);
  box(ink,-43,290,86,2);
  box(ink,-23,255,46,54);
  box('#fa844b',-20,257,40,36);
  box('#ffebac',-13,257,24,36);
  for (let j=-18; j<=18; j+=12) box(ink,j-1,257,2,36);
  shape(ink,'M-31 257L-28 251L-5 235L0 230L5 235L28 251L31 257Z');
  shape('#c1574f','M-28 251L-3 234L-12 251Z');
  box(ink,-1.5,208,3,35);
  disk(g,ink,0,224,4);
  g.restore();

  const edge = 'M-400 822L-364 792L-337 799L-280 753L-250 755L-237 697L-194 686L-185 622L-133 605L-116 569L-86 558L-75 543L-22 547L-6 537L51 544L87 534L156 552L'+reach+' 449V1050H-620L-561 976L-511 961L-477 895L-420 878Z';
  shape(gradient(535,912,'#362843','#182038','#09142a'),edge);
  shape('#91475a','M-400 822L-364 792L-337 799L-280 753L-250 755L-237 697L-194 686L-185 622L-133 605L-116 569L-86 558L-75 543L-22 547L-6 537L51 544L87 534L156 552L41 560L-72 562L-120 609L-152 618L-174 686L-201 710L-229 719L-237 762L-298 799Z');
  // Angular facets descend along the same diagonal fault lines.
  g.save(); g.clip(new Path2D(edge));
  for(let i=0;i<310;i++) {
    const a=rand()*(400+reach)-400, b=rand()*420+550, l=rand()*89+28, d=rand()*44+9;
    shape(i%3 ? '#080f235e':'#8d506135','M'+a+' '+b+' l'+d+' -12 '+(-l*.38)+' '+l+' '+(-d*.62)+' 13Z');
  }
  g.restore();
  for (let a=205; a<reach; a+=12+rand()*17) pine(a,max(ground(a)+14,608-.18*a),rand()*135+92,'#111c33');
  shape('#0b1529','M-280 1001L-124 891L-53 871L47 750L121 721L156 648L'+reach+' 507V1001Z');
  g.restore();

  // Dark ragged reefs amid breaking surf.
  for (let i=0;i<21*span;i++) {
    const b=766+rand()*280, k=(b-710)*(.1+.23*rand())*cliffScale;
    const a=rand()*(x-(380+(b-766)*.89)*cliffScale)-k;
    g.save(); g.translate(a,b); g.scale(k/80,k/80);
    shape('#9fc1d472','M-127 4Q-66 -7 16 -11L122 1L87 8L14 7L-2 12Z');
    shape(ink,'M-79 2L-47 -16L-26 -13L2 -39L47 -34L69 -11L81 3Z');
    shape('#444568','M-79 2L-47 -16L-26 -13L2 -39L47 -34L5 -31L-29 -5Z');
    g.restore();
  }

  const reflection = new Path2D();
  reflection.moveTo(0,sea); reflection.lineTo(x-210*cliffScale,sea);
  reflection.lineTo(x-626*cliffScale,1000); reflection.lineTo(0,1000);
  return t => {
    m.fillStyle='#fff3d9';
    for (const {path,p} of lights) {
      m.globalAlpha=.35+.35*sin(t*1.15+p);
      m.fill(path);
    }
    m.save(); m.clip(reflection);
    m.fillStyle='#ffce96';
    for (const [a,b,d,h,p,k] of glints) {
      m.globalAlpha=k*(.51+.34*sin(t*1.8+p));
      m.fillRect(a+sin(p+t*.7)*12,b+cos(p+t)*1.1,d*(.71+.33*sin(t*1.2+p)),h);
    }
    m.restore();
    m.globalAlpha=1;
    if (s.flock) {
      m.strokeStyle='#232240';
      for (let i=0;i<9;i++) {
        const a=((t*19+w*.32+i*39+47*sin(i*8))%(w+180))-90;
        const b=315+sin(i*24)*49+sin(t*.57+i)*8;
        const span=9+6*cos(i*12);
        const tip=(.76+.24*cos(t*.7+i))*sin(t*3.8+i)*span*.37-4;
        m.beginPath(); m.moveTo(a-span,b+tip);
        m.quadraticCurveTo(a-span*.4,b-5,a,b);
        m.quadraticCurveTo(a+span*.4,b-6,a+span,b+tip);
        m.lineWidth=1+span*.092; m.stroke();
      }
    }
    if (s.beam) {
      const sweep = .36*t-.81, direction = -cos(sweep);
      const front = max(0,sin(sweep))**18, end=x+direction*max(w,1100);
      m.globalAlpha=s.beam*.01;
      const ray=m.createLinearGradient(x,275,end,275);
      ray.addColorStop(0,'#ffefbdc9'); ray.addColorStop(.22,'#ffdb9355'); ray.addColorStop(1,'#ffe39d00');
      const delta = Math.abs(end-x);
      m.fillStyle=ray; m.beginPath(); m.moveTo(x,269);
      m.lineTo(end,275-delta*.032); m.lineTo(end,275+delta*.155); m.lineTo(x,281); m.fill();
      haze(m,x,275,94+front*95,'#ffae4de0');
      disk(m,'#fff4bd',x,275,10+front*7);
      m.globalAlpha=1;
    }
  };
});
