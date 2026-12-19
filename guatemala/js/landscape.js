'use strict';

function atitlan(d) {
  const { W, sun, random,pick,grad,piece,group,clip,line,poly,ellipse,rect,glass } = d;
  glass(50);
  const sky = grad(0,0,0,570,'#0b3158','#246383','#76afae','#ffbd63','#f08040');
  rect(0,0,W,1000,sky);
  // Fans of mouth-blown glass meet at the sun. Each arc has its own tint.
  group(sun,318,1,1,0,()=>{
    const rays = [-1.03,-.61,-.31,-.115, .073, .26, .43, .64, .88, 1.15, 1.43, 1.73, 2.02, 2.27, 2.51, 2.69, 2.86, 3.05, 3.24, 3.40, 3.71, 4.2];
    for (let i=1; i<rays.length; i++) {
      const a=rays[i-1], b=rays[i];
      const x=-Math.cos((a+b)/2), y=-Math.sin((a+b)/2);
      const p = new Path2D();
      p.moveTo(0,0);
      p.arc(0,0,W,Math.PI+a,Math.PI+b);
      p.closePath();
      const end = Math.min(1410,370/Math.max(.01,-y));
      const glass = grad(0,0,x*end,y*end,'#ffdb74',pick(['#ffc46b','#ffb252','#f7ce87']),
        pick(['#91bac2','#76a9b2','#94c0bb']),pick(['#1b6184','#23577d','#1a5278']),'#0c2c55');
      piece(p,glass,3);
    }
    for (const r of [223,375,624,973,1410]) {
      const p = new Path2D();
      p.arc(0,0,r,Math.PI-1.03,Math.PI*2+1.06);
      line(p,3);
    }
    ellipse(0,0,151,151,grad(0,-154,0,160,'#e9973d','#ffc34a','#e66f30'),4);
    ellipse(0,0,128,128,'#fadb83',3.4);
    for(let i=0;i<36;i++) {
      const a = i*Math.PI/18;
      line('M'+Math.cos(a)*128+' '+Math.sin(a)*128+' L'+Math.cos(a)*151+' '+Math.sin(a)*151,2.8);
    }
    ellipse(0,0,119,119,grad(0,-119,0,122,'#fff4bb','#ffde73','#ff9b27'),4);
  });
  // In a span the solar disk is on the right monitor. Sweep the reflected
  // light along the western ridge to backlight the bird on the other display.
  if (W>2260) {
    const ridge=W*.392;
    const veil=piece(`M-5 173 C${W*.23} -19 ${W*.303} 356 ${ridge} 333 V527 H-5 Z`,
      grad(0,156,0,515,'#155177','#4792a2','#aec5a4','#ee9b4a'),3);
    clip(veil,()=>{
      for(let i=1;i<9;i++) {
        const x=i*ridge/9;
        line(`M${x} 93 q-100 214 46 431`,3.3);
      }
    });
    const gleam=piece(`M-5 398 Q${W*.109} 271 ${W*.19} 377 T${W*.31} 410 Q${W*.35} 376 ${ridge} 384 L${ridge} 555 H-5Z`,
      grad(0,333,0,506,'#997477','#ef9857','#ffcb69'),3.3);
    clip(gleam,()=>{
      for(let i=0;i<7;i++) {
        const x=(i+.25)*ridge/7;
        line(`M${x} 296 Q${x+111} 382 ${x+102} 530`,3.1);
      }
    });
  }
  // Long lifted banks of cloud interrupt the radial cuts.
  function cloud(x,y,w,h,shade,light) {
    group(x,y,w/670,h/85,0,()=>{
      piece('M0 64 Q81 63 155 42 Q209 28 254 35 Q291 41 348 25 C420 3 444 12 478 22 C553 46 575 19 670 18 Q610 35 570 48 Q537 62 432 56 C302 53 295 95 150 73 Q98 64 0 64Z',grad(0,11,0,79,shade,light),3.7);
      piece('M155 42 C221 30 247 67 353 42 Q428 24 478 22 Q418 2 348 25 Q291 41 254 35 Q209 28 155 42Z',shade,2.4);
      line('M299 70 Q363 53 399 55 M478 22 Q528 41 570 48',2.9);
    });
  }
  cloud(sun-1210,83,980,77,'#366883','#88afb1');
  cloud(sun-Math.min(849,W*.21),149,Math.min(716,W*.13),64,'#b76768','#f8b05a');
  cloud(sun+154,143,972,79,'#577389','#d59074');
  cloud(sun+142,237,Math.min(552,W*.135),46,'#d47852','#ffd888');
  cloud(sun-709,337,521,47,'#e27840','#ffb533');
  cloud(sun-107,434,870,82,'#e67544','#ffa83f');

  glass(0);
  function peak(x,y,w,h,litLeft,colors) {
    group(x,y,litLeft ? -1:1,1,0,()=>{
      const m = piece(`M${-w} ${h} Q${-w*.54} ${h*.72} -62 32 L-23 4 -5 0 24 5 62 36 Q${w*.54} ${h*.78} ${w} ${h} Z`,
        grad(0,0,0,h,colors[0],colors[1]),4);
      clip(m,()=>{
        for(let i=-5;i<6;i++) {
          const u=i*.178, v=(i+1)*.178, dy=h*(.44+random()*.23);
          const k=(i+random())*4;
          piece(`M${i*4} 1 Q${u*w*.34} ${dy} ${u*w} ${h+4} L${v*w} ${h+4} Q${v*w*.39} ${dy-22} ${k+3} 1 Z`,
            grad(0,0,0,h, i<0 ? pick([colors[0],colors[2]]) : pick([colors[3],colors[4]]),colors[1]),2.5);
        }
        piece(`M-27 2 L-8 36 -36 95 12 37 26 49 58 61 24 8Z`,colors[3],2.4);
        line(`M${-w} ${h*.51} Q${w*-.22} ${h*.83} 0 ${h*.52} T${w} ${h*.61}`,2.8);
      });
      line(m,4.4);
    });
  }
  const far = ['#765575','#63547a','#594d79','#e69363','#ae6066'];
  const near = ['#304777','#223663','#263866','#ad5d69','#775276'];
  peak(sun+W*.154,345,.25*W,247,true,far);
  if (W>2340) peak(sun-W*.123,390,.19*W,205,false,far);
  peak(W*.403,275,W*.263,319,false,near);
  peak(W*.716,322,W*.23,281,true,near);
  // Star-shaped pieces, mostly transparent by day. They catch blue light
  // above the ridges as the backlight fades.
  glass(85);
  for(let i=0;i<W/75;i++){
    const x=random()*W,y=42+random()*230,r=2.3+random()*4;
    if(Math.hypot(x-sun,y-318)<196) continue;
    poly([x,y-r*1.55,x+r*.26,y-r*.29,x+r,y,x+r*.26,y+r*.23,
          x,y+r*1.55,x-r*.27,y+r*.25,x-r,y,x-r*.24,y-r*.29],'#7cabb5',1.1);
  }
  glass(0);
  // Blue foothills overlap the far shore. The central valley stays clear.
  for(let j=0;j<3;j++) {
    const h=465+j*47;
    let edge='M-15 '+h;
    for(let i=1; i<=14; i++){
      const x=W*i/14;
      const y=h+Math.sin(i*.79+j*.57)*29+random()*28+50*Math.exp(-Math.pow((x-sun)/320,2));
      edge+=` Q${x-W/28} ${y-31+random()*49} ${x} ${y}`;
    }
    const hill=piece(edge+` L${W} 710 H-20 Z`,['#3d567c','#254569','#103954'][j],4);
    clip(hill,()=>{
      for(let x=0;x<W;x+=120+random()*206) {
        line(`M${x} ${h-92} q${random()*123-162} 117 -42 260`,2.6);
      }
    });
  }

  glass(128);
  const horizon = 621;
  rect(-5,horizon,W+10,410,grad(0,620,0,1010,'#418d98','#066e86','#0c385e','#081d35'),5);
  // Offset courses of water glass, narrowing toward the far shore.
  let y=horizon, previous = 'M-10 '+y+' H'+(W+10);
  for(let row=0;row<11;row++) {
    const h=10+4.75*row, amp=h*.46;
    let lower = 'M-10 '+(y+h);
    for(let i=0;i<10;i++) {
      const u=W*(i+.23+random()*.53)/10;
      lower+=` Q${u} ${y+h+(random()*3.8-1.9)*amp} ${W*(i+1)/10+2} ${y+h}`;
    }
    const band = new Path2D(lower+` L${W+5} 1050 H-10Z`);
    const hull = new Path2D(previous+` L${W+10} 1020 H-10 Z`);
    clip(hull,()=>{
      let x=-70, offset=0;
      while(x<W+1) {
        const len=51+random()*218+row*8;
        const warm=Math.abs(x+.5*len-sun) < (85+random()*70+row*9);
        const ink=warm ? pick(['#ffca5b','#e87e3b','#ffde85','#eb9e4c'])
          : pick(['#22859a','#1c6e8b','#0d6680','#216281','#4b9b9d','#237f95']);
        const next=(random()-.5)*125;
        piece(`M${x+offset} ${y-h} Q${x+len*.5} ${y} ${x+len+next} ${y-h}
          L${x+len} ${y+h*2} H${x}Z`,grad(0,y,0,y+h,ink,warm?'#b05842':'#103d65'),2.7);
        x+=len;
        offset=next;
      }
    });
    piece(band,'#174769',0);
    line(previous,3.5);
    previous=lower;
    y+=h;
  }
  // Thin slivers of reflected sunlight.
  for(let j=0;j<17;j++){
    const x=sun+Math.sin(j*8.5)*(22+j*7), y=633+j*20;
    const w=20+random()*91;
    piece(`M${x-w} ${y} q${w} -9 ${2*w} -2 q${-w} 13 ${-2*w} 2Z`,pick(['#ffe7a1','#f8af4b','#ffdd73']),2.1);
  }

  // Flecks of fired enamel along the far shore and their narrow reflections.
  // They warm up after sundown while the lake and sky turn cobalt.
  const settlements=[[.366, .049],[.463,.031],[.644,.032],[.225,.023]];
  for(const [u,r] of settlements) {
    for(let i=0;i<22;i++){
      const a=(random()+random()-1)*r;
      const x=W*(u+a), y=618-27*random()*(1-Math.abs(a/r));
      const size=1.45+random()*1.65;
      glass(94);
      rect(x,y,size*1.7,size,'#916338',.7);
      if(i%3===0){
        glass(105);
        for(let j=0;j<3;j++){
          ellipse(x+4*Math.sin(j*4),627+j*7+random()*3,3+random()*7,.72,'#357080',0);
        }
      }
    }
  }
  glass(0);
}

function tikal(d) {
  const { W,group,piece,line,rect,poly,grad,ellipse,pick,random }=d;
  const x=W*.811;
  // A wooded peninsula separates the sanctuary from the lake.
  for (let i=0;i<3;i++) {
    const edge=W*(.68+i*.016), y=667+i*55;
    let crown=`M${edge-53} ${y+44}`;
    const n=Math.max(8,Math.round(W/217))+i*2;
    for(let j=0;j<n;j++) {
      const u=(j+1)/n, X=edge+u*(W+24-edge);
      const Y=y-u*(166-45*i)+random()*54;
      const r=10+random()*41;
      crown+=` Q${X-45} ${Y-1.8*r} ${X} ${Y-r*.48}`;
    }
    const grove=piece(crown+` V${d.base||1030} H${W*.6} Q${edge+74} ${y+145} ${edge-53} ${y+44}Z`,
      grad(edge,y-48,edge+9,y+163,['#247064','#15595b','#0a464c'][i],'#071f35'),4);
    d.clip(grove,()=>{
      for(let j=0;j<n;j++){
        const X=edge+j*(W-edge)/n;
        line(`M${X} ${y-170} q35 95 -25 197 t14 ${d.base||300}`,2.5);
      }
    });
  }
  group(x,248,1,1,0,()=>{
    const shade = '#344154';
    piece('M-260 446 L-220 408 H224 L261 450 Q130 465 -20 466 Q-223 479 -260 446Z','#30544d',4);
    // Temple I. Nine battered terraces, with a single steep central stair.
    for(let j=8;j>=0;j--) {
      const y=130+34*j, w=88+16.7*j;
      poly([-w,y, w*.38,y+6, w*.38+12,y+44,-w-15,y+36],grad(0,y,0,y+37,'#e5af65','#ad673e','#78454a'),4);
      poly([w*.38,y+6,w,y-6,w+16,y+24,w*.38+12,y+44],shade,4);
      poly([-w-5,y-2,w*.38,y+3,w+6,y-10,w+6,y-2,w*.38,y+11,-w-5,y+6],'#edba75',3);
      line(`M${w*.38} ${y+11} L${w+6} ${y-2}`,4);
      for(let i=0;i<j*.4+1;i++) {
        const a=-w+21+i*40;
        line(`M${a} ${y+8} l-7 28`,2.3);
      }
    }
    poly([-48,137,7,139,-5,443,-151,443], '#734849',5);
    for(let j=0;j<26;j++) {
      const y=141+j*11.3;
      poly([-46-j*3.82,y,3-j*.59,y+2,4-j*.59,y+9,-49-j*3.82,y+7],'#d6985b',2.2);
    }
    poly([-59,131,-46,135,-147,443,-178,444],'#ffcc79',4);
    poly([3,135,16,131,16,445,-15,445],'#e6aa68',4);
    // Recessed lintel and broken profile of the high roof comb.
    poly([-72,75,28,76,33,131,-78,131], '#e3ad67',4);
    poly([28,76,70,70,76,125,33,131],shade,4);
    rect(-42,88,28,43,'#101f31',3);
    poly([-80,71,30,72,73,64,73,76,30,84,-80,82],'#fed384',3.5);
    poly([-62,71,-55,28,-43,27,-39,4,-14,1,-6,8,6,4,28,8,32,21,46,23,60,66,28,72],
      grad(-56,0,52,10,'#ffca79','#af764d','#564452'),4.5);
    poly([9,7,28,9,31,24,46,23,60,66,21,71],shade,3.4);
    line('M-54 30 L-40 30 -38 70 M-14 4 L-19 65 M-37 46 L-14 47 M-58 54 L-40 55 M-8 25 L7 25 11 51 -8 52Z',3.2);
    // The stair descends into the canopy. Lapped leaves obscure its foundation.
    for(let i=0;i<8;i++) {
      const x=-215+i*59;
      const h=(i===2 || i===3) ? 452 : 425+Math.sin(i*6.97)*25;
      group(x,h,.82,.8+.18*Math.sin(i*5),0,()=>{
        const leafGlass=pick(['#106152','#076351','#185251','#216958']);
        piece('M-81 82 Q-81 31 -52 39 Q-53 0 -10 4 Q15 -21 37 9 Q61 0 79 35 Q91 87 40 98Z',
          grad(-11,1,0,78,leafGlass,'#092c3a'),4.5);
        line('M-52 39 Q-9 44 -13 91 M-10 4 Q-17 40 12 55 M79 35 Q-2 33 -4 92',3);
      });
    }
  });
}
