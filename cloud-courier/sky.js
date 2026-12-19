'use strict';

function surface(w,h) {
  const c=document.createElement('canvas');
  c.width=w; c.height=h;
  return c.getContext('2d');
}

function randomSource(seed) {
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
function glow(g,x,y,r,color,opacity) {
  if(opacity<=0) return;
  const gradient=g.createRadialGradient(x,y,0,x,y,r);
  gradient.addColorStop(0,color);
  gradient.addColorStop(.24,color+'8c');
  gradient.addColorStop(.56,color+'2c');
  gradient.addColorStop(1,color+'00');
  g.save();
  g.globalCompositeOperation='lighter';
  g.globalAlpha*=opacity;
  g.fillStyle=gradient; g.fillRect(x-r,y-r,2*r,2*r);
  g.restore();
}

function skyPlate(w,scale,sun) {
  const g=surface(Math.ceil(w*scale),Math.ceil(1080*scale));
  const random=randomSource(37);
  g.scale(scale,scale);
  const sky=g.createLinearGradient(0,0,0,760);
  for(const [v,c] of [[0,'#02091f'],[.23,'#062143'],[.49,'#10557a'],[.64,'#597c93'],
                      [.73,'#bd7c80'],[.81,'#f79261'],[1,'#d65c59']]) sky.addColorStop(v,c);
  g.fillStyle=sky; g.fillRect(0,0,w+2,1080);
  g.save();
  g.translate(sun,576);
  g.scale(2.95,1);
  glow(g,0,0,550,'#ef4930',.39);
  glow(g,0,0,276,'#ff7d0b',.50);
  g.restore();

  // A faint lane of stars, broken into knots and dark gaps.
  for(let i=0;i<w*3;i++) {
    const x=random()*w;
    const arch=205+118*Math.cos(5*x/w+.56)+21*Math.sin(x*.014);
    const y=arch+(random()+random()+random()-1.5)*117;
    const strength=Math.max(0,(.55+.32*Math.sin(x*.019)+.13*Math.cos(x*.067))*(1-y/410));
    if(random()<.035) glow(g,x,y,68+random()*103,'#689adb',strength*.028);
    g.fillStyle='rgba(173,208,255,'+(random()**3*.34*strength)+')';
    g.fillRect(x,y,1,1);
  }

  // Thin, wind-combed cirrus with a small vertical shear across the panorama.
  g.save();
  for(let j=0;j<w/104;j++) {
    const cx=random()*w, y=280+random()*317;
    const spread=60+random()*286;
    const inclination=(cx/w-.38)*-.12;
    g.fillStyle=y>482?'#ffd67f':'#ffb897';
    for(let i=0;i<64;i++) {
      const dx=(random()+random()-1)*spread, x=cx+dx;
      const height=random()**4*2.6+.29;
      const base=y+dx*inclination+(random()+random()-1)*12;
      const len=spread*(.04+random()**4*.81);
      g.globalAlpha=(y/620)**2*(.06+random()*.32);
      g.beginPath();
      g.moveTo(x,base);
      g.quadraticCurveTo(x+len*.38,base+len*.38*inclination-height*2,x+len,base+len*inclination);
      g.quadraticCurveTo(x+len*.53,base+len*.53*inclination+height,x,base);
      g.fill();
    }
  }
  g.restore();
  glow(g,sun,560,435,'#ff992a',.34);
  glow(g,sun,560,185,'#ffcc43',.49);
  const disc=g.createLinearGradient(0,464,0,638);
  disc.addColorStop(0,'#fffef4'); disc.addColorStop(.57,'#fffacf');disc.addColorStop(1,'#ffcb58');
  g.fillStyle=disc; g.beginPath(); g.arc(sun,560,Math.min(90,w*.115),0,Math.PI*2); g.fill();
  // Dither the long sky gradients once, independent of the animation clock.
  const pixels=g.getImageData(0,0,g.canvas.width,Math.ceil(700*scale));
  for(let i=0;i<pixels.data.length;i+=4) {
    const n=(random()+random()-1)*5;
    for(let c=0;c<3;c++) pixels.data[i+c]+=n;
  }
  g.putImageData(pixels,0,0);
  return g.canvas;
}

function nightfall(w) {
  const random=randomSource(587);
  const stars=Array.from({length:Math.floor(w*.32)},()=>[
    random()*w,random()**1.36*423,random()**6,random()*6.28]);
  return (g,t)=>{
    g.save();
    g.fillStyle='#fff8df';
    for(const [x,y,r,phase] of stars) {
      const k=(.61+.28*Math.sin(phase+t*(.6+r)))*(1-y/430);
      const size=.7+1.75*r;
      g.globalAlpha=k;
      g.fillRect(x,y,size,size);
      if(r>.92) glow(g,x+1,y+1,10,'#8cdcff',.65);
    }
    const age=(t+27)%43;
    if(age<1.8) {
      const x=(.31+.46*(Math.floor((t+27)/43)%2))*w-220*age;
      g.translate(x,41+age*109);
      g.rotate(-.46);
      g.globalAlpha=Math.sin(age*Math.PI/1.8)*.85;
      const tail=g.createLinearGradient(0,0,193,0);
      tail.addColorStop(0,'#fff4df');tail.addColorStop(1,'#87ddff00');
      g.fillStyle=tail;
      g.beginPath(); g.moveTo(0,-1.2); g.lineTo(193,0); g.lineTo(0,1.2); g.fill();
      glow(g,0,0,11,'#bde8ff',.9);
    }
    g.restore();
  };
}

function panorama(w, scale, banks) {
  const sun=w*(w<1170?.22:.267);
  const sky=skyPlate(w,scale,sun);
  const stars=nightfall(w);
  const courier=makeSilk(0,2);
  const distant=[makeSilk(1,1),makeSilk(2,1)];
  const shade=surface(320,180);
  const shadow=shade.createLinearGradient(0,0,320,0);
  shadow.addColorStop(0,'#05112d55');
  shadow.addColorStop(.26,'#05112d00');
  shadow.addColorStop(.62,'#05112d40');
  shadow.addColorStop(1,'#05112d99');
  shade.fillStyle=shadow;shade.fillRect(0,0,320,180);
  const foot=shade.createLinearGradient(0,125,0,180);
  foot.addColorStop(0,'#050e2500');foot.addColorStop(1,'#050e25a8');
  shade.fillStyle=foot;shade.fillRect(0,125,320,55);
  const rows=[
    // Upper edge, height scale, horizontal speed, phase
    [551,.56,.75,0],[574,.65,1.75,630],[562,.86,4,1750],
    [600,1,9,977],[672,1.1,21,2211]
  ];
  function bank(g,i,t,dx,dy) {
    const [y,stretch,speed,offset]=rows[i];
    const top=y+dy*speed*.77;
    const b=banks[i], height=b.height*stretch;
    const x=((offset+t*speed+dx*speed*1.6+4096)%4096)-4096;
    for(let xx=x;xx<w;xx+=4096) g.drawImage(b,xx,top,4096+.45,height);
    if(top+height<1080) {
      g.fillStyle=['#ca6c60','#64405c','#23274a','#091634'][i];
      g.fillRect(0,top+height-1,w,1080);
    }
  }
  return (g,t,props,dx,dy)=>{
    g.drawImage(sky,0,0,w,1080);
    if(props.stars) stars(g,t);
    bank(g,0,t,dx,dy);
    bank(g,1,t,dx,dy);
    glow(g,sun,602,352,'#ff8313',.37+.045*Math.cos(.21*t));
    glow(g,sun,606,188,'#ffb822',.34);
    if(props.fleet && w>1020) {
      for(const [index,u,v,z] of [[0,.407,445,.187],[1,.363,532,.091],[1,.562,561,.068]]) {
        const phase=t*.057+v;
        g.save();g.globalAlpha=.45+z*1.96;
        drawCourier(g,distant[index],u*w+z*(dx*28+133*Math.cos(phase)),v+z*(85*Math.sin(phase)+dy*28),z,t*.7+u*65,false);
        g.restore();
      }
    }
    bank(g,2,t,dx,dy);
    bank(g,3,t,dx,dy);
    bank(g,4,t,dx,dy);
    g.drawImage(shade.canvas,0,0,w,1080);
    const size=Math.min(1.04,w/940);
    const x=w*(w>1350?.725:.664)+size*(dx*34+36*Math.sin(.081*t)+10*Math.cos(.19*t));
    const y=360+dy*20+22*Math.sin(.11*t)+8*Math.sin(.148*t);
    drawCourier(g,courier,x,y,size,t,true);
  };
}
