'use strict';

// The envelope is a surface of revolution with 24 inflated fabric panels.
// Intersect the projected profile once at startup for both lighting states.
function makeSilk(style, scale) {
  const w=400*scale, h=440*scale;
  const skins=[surface(w,h),surface(w,h)];
  const pixels=skins.map(g=>g.createImageData(w,h));
  const rnd=randomSource(92);
  for(let j=0;j<h;j++) {
    const v=(j+.5)/h, lat=Math.acos(1-2*v);
    const radius=194*Math.pow(Math.sin(lat),.87)*(1.06-.69*v*v)+21*v**9;
    const slope=.87*Math.cos(lat)/Math.max(.001,Math.sin(lat))-.62*v;
    for(let i=0;i<w;i++) {
      const u=((i+.5)/scale-200)/radius;
      if(Math.abs(u)>=1) continue;
      const angle=Math.asin(u), a=angle*12/Math.PI+12.5;
      const panel=Math.floor(a), p=a-panel, edge=Math.min(p,1-p);
      if(Math.abs(u)>1-.014*(2*p-1)**4) continue;
      const nz=Math.cos(angle), nx=Math.sin(angle+.28*(2*p-1));
      const seam=Math.min(1,.72+edge*4)*(.93+.07*Math.sin(p*Math.PI));
      const sunlight=Math.max(0,(-nx-.22*slope-.34*nz)/Math.hypot(1,slope));
      const rim=Math.pow(Math.max(0,-u),6)*1.05;
      const weave=(rnd()-.5)*.045+.026*Math.sin(v*275+2*Math.sin(p*4))**9;
      const y=v+.039*nz-.003*Math.sin(p*Math.PI);
      const gem=Math.abs(y-.435)*13+Math.abs(p-.5)*1.88;
      const arch=.174+.038*Math.sin(p*Math.PI);
      const hem=.749-.12*Math.abs(p-.5);
      let cloth=panel%3===0 ? 1 : 0;
      if(style===1) cloth=panel%2 ? 2 : 1;
      if(style===2) cloth=0;
      if(y<arch || y>hem+.067 || Math.abs(y-.435)<.035) cloth=2;
      if(gem<.93 || Math.abs(y-arch)<.007 || Math.abs(y-hem-.046)<.012 ||
         Math.abs(y-.350)<.004 || Math.abs(y-.520)<.004 || (edge<.022 && y<.78)) cloth=3;
      if(gem<.56) cloth=2;
      if(gem<.25 || (y>hem+.092 && y<.898 && edge<.072)) cloth=1;
      if(y>.925) cloth=2;
      if(style===1) {
        cloth=panel%2 ? 2 : 1;
        if(y<.23 || y>.72) cloth=2;
        if(Math.abs(y-.245)<.015 || Math.abs(y-.694)<.015) cloth=3;
      } else if(style===2) {
        cloth=y>.28 && y<.36 || y>.56 && y<.62 ? 1 : 0;
        if(y<.18 || y>.7) cloth=2;
      }
      const base=[[91,21,33],[163,75,47],[12,20,41],[159,79,36]][cloth];
      const lit=[[255,92,19],[255,212,113],[83,37,40],[255,181,62]][cloth];
      const hot=[[255,157,22],[255,240,143],[189,47,7],[255,212,72]][cloth];
      const scatter=Math.exp(-((v-.73)**2*8+u*u*.94))*(1.08-.12*nz);
      const L=(.64+.23*nz+.16*slope/Math.hypot(1,slope)+weave)*seam;
      const shadow=.4+.6*Math.max(0,1-Math.abs(y-.5));
      const glow=Math.min(1,sunlight*.8+rim+.32*scatter)*shadow;
      for(let s=0;s<2;s++) {
        const dst=pixels[s].data, k=(j*w+i)*4;
        for(let c=0;c<3;c++) {
          const val=base[c]*L*(1-glow)+lit[c]*glow*seam+rim*[110,103,46][c];
          dst[k+c]=val+(s*.95+.17)*scatter*seam*hot[c]*(1-val/295);
        }
        dst[k+3]=255;
      }
    }
  }
  skins.forEach((g,i)=>g.putImageData(pixels[i],0,0));
  return skins.map(g=>g.canvas);
}

function drawCourier(g, silk, x, y, size, time, hero) {
  const {sin,cos,pow}=Math;
  const phase=time*.31, pulse=pow(.5+.5*cos(phase),7);
  const fire=pulse*(.95+.025*sin(time*31)+.025*sin(time*17));
  const sway=.019*sin(time*.63)+.009*cos(time*.37);
  g.save();
  g.translate(x,y+size*(16*sin(phase+.54)+4*sin(time*.63)));
  g.scale(size,size);
  g.rotate(sway);
  const ink='#11162b';
  function path(d,fill,stroke,width=1) {
    const p=new Path2D(d);
    if(fill){g.fillStyle=fill;g.fill(p);}
    if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke(p);}
  }
  function box(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h);}
  // Keep the gondola close to vertical while the canopy rolls in the wind.
  const dx=8*sin(time*.63-.7);
  g.drawImage(silk[0],-200,-220,400,440);
  const opacity=g.globalAlpha;
  g.globalAlpha*=.085+.915*fire;
  g.drawImage(silk[1],-200,-220,400,440);
  g.globalAlpha=opacity;
  for(const sign of [-1,1]) {
    const ties=[[174,-8,43],[116,3,31],[41,7,22]];
    for(const [a,b,c] of ties) {
      const cable='M'+[sign*a,b]+' L'+[dx+sign*c,274];
      path(cable,null,'#221328',hero?1.95:4);
      if(!hero) continue;
      path(cable,null,sign<0?'#ffb643':'#a8481d',.85);
      path('M'+[sign*a,b-9]+'l5 9-5 8-5-8Z','#ffc753','#62261b',1.9);
    }
  }
  if(hero) {
    for(const cord of ['M-174 -8Q-155 57 -116 3','M-116 3Q-87 72 -41 7',
                       'M-41 7Q0 80 41 7','M41 7Q87 72 116 3','M116 3Q155 57 174 -8']) {
      path(cord,null,'#562020',2.9);
      path(cord,null,'#ffb037',1.4);
    }
    // A red silk pennant tied to the starboard line. Waves travel towards its free end.
    for(let k=0;k<2;k++) {
      let top='',bottom='';
      for(let i=0;i<=54;i++) {
        const u=i/54, a=u*9-time*3.25+k*.67;
        const X=43+dx+u*(k?120:174);
        const Y=268+u*(9*sin(a)+23*sin(a*.46+time*.37)+10+k*16);
        const thick=(1-u*.9)*(k?5:11)*(1+.22*sin(a));
        top+=(i?'L':'M')+[X,Y]; bottom='L'+[X,Y+thick]+bottom;
      }
      path(top+bottom+'Z',k?'#ed892a':'#ab2932','#541c2b',.9);
    }
    path('M-24 209 Q0 216 24 209 L22 219 Q0 225 -22 219Z',ink,'#d46b21',2);
    path('M-19 219 Q0 225 19 219 Q0 217 -19 219','#ffca55');
    path('M-8 250 Q-14 232 0 '+(236-25*fire)+' Q13 233 8 250Z','#ffa929');
    path('M-5 250 L0 '+(242-14*fire)+' L5 250Z','#fffbc2');
    glow(g,0,222,32+fire*113,'#ff741c',.46+fire*.36);
    glow(g,0,223,10+fire*42,'#ffe885',.75);
  }
  g.translate(dx,280); g.rotate(-sway*.75);
  path('M-47 -7 L-39 19 Q-28 30 3 30 Q32 29 41 17 L48 -7Z',ink,'#080f20',2);
  path('M-46 -5 L-37 15 Q-29 26 0 28 L-29 15Z','#69312b');
  box(-49,-9,98,4,'#231833'); box(-49,-9,63,1.6,'#e88236');
  box(-29,-29,53,20,ink); box(-11,-36,24,8,ink);
  path('M-36 -27 L-26 -34 L22 -34 L32 -27Z','#261b2b','#0b1423',2);
  box(-15,-35,27,1,'#b8542a');
  for(let i=0;i<5;i++) {
    box(-25+i*10,-25,7,12,i===0?'#fff7b5':'#ffad34');
    box(-25+i*10,-22,7,1,'#8c3d18');
  }
  if(hero) {
    for(let i=0;i<6;i++){
      const x=-34+i*14;
      path('M'+[x,-8]+'l2 12q-6 11 0 13q7 0 3 -13Z','#43242b','#0b1224',1.5);
    }
    path('M-46 -10V-20H-30M44 -10V-20H26M-19 26l-3 19m11 -18l-3 19M-20 35h8m-9 6h8',null,ink,1.8);
    path('M-38 -9V-20M34 -9V-19M-40 -20v-12h-12v9',null,ink,1.6);
    box(-55,-24,6,8,'#ffdc73');
    glow(g,-52,-20,17,'#ff8b16',.95);
  }
  glow(g,-4,-18,41,'#ff7a14',.31+fire*.37);
  g.restore();
}
