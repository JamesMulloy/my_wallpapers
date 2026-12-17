function scene({random: rnd, layer, gradient, dot, halo}) {
  const settings = { speed: 100, koi: 5, lilies: true, ripples: true };
  const {sin, cos, PI, atan2} = Math, tau = PI*2;
  const path = (g, d, fill) => { g.fillStyle = fill; g.fill(new Path2D(d)); };

  // An axial texture for each individual, from the barbels to the long lobes of the tail.
  function carp(i) {
    const g = layer(680, 300);
    g.scale(2,2); g.translate(10,75);
    const fin = ['#fff6dc','#ffd778','#ffebe0','#ffd8be','#fff2cf'][i];
    for (const s of [-1,1]) {
      g.save(); g.scale(1,s);
      path(g,'M200 -5 Q251 -4 305 57 Q258 50 244 34 L243 37 Q227 21 200 6Z',
        gradient(g.createLinearGradient(218,0,286,35),fin,fin+'d5',fin+'52'));
      path(g,'M55 18 Q54 53 98 62 L97 59 L112 61 Q80 19 83 15Z',fin+'b0');
      path(g,'M142 13 Q150 39 188 38 L165 16Z',fin+'a0');
      g.strokeStyle = fin+'b5'; g.lineWidth = .9;
      for(let j=0;j<10;j++) {
        g.beginPath();
        g.moveTo(60+j,24);g.quadraticCurveTo(65+j*2,45,90+j*2,59);
        g.moveTo(217,0);g.quadraticCurveTo(253,16+j*2,296-j*4,54-j*1.2);
        g.moveTo(148,15);g.lineTo(168+j*2,37);g.stroke();
      }
      g.strokeStyle=fin; g.beginPath();g.moveTo(5,5);g.quadraticCurveTo(-11,13,0,25);g.stroke();
      g.restore();
    }
    const profile = new Path2D('M0 0 Q0 -11 19 -19 C104 -54 148 -20 222 -8 L222 8 C148 20 104 54 19 19 Q0 11 0 0');
    g.save();g.clip(profile);
    g.fillStyle=['#fffaed','#ffbc26','#fff4d6','#f55d17','#fffce8'][i]; g.fillRect(0,-40,226,80);
    const mark = (x,y,r,c) => {
      g.fillStyle=c;g.beginPath();
      for(let k=0;k<30;k++){
        const a=k*tau/30, l=r*(.8+.38*rnd());
        g.lineTo(x+l*cos(a),y+l*sin(a));
      }
      g.fill();
      for(let k=0;k<10;k++) dot(g,x+(rnd()-.5)*2*r,y+(rnd()-.5)*2*r,rnd()*4,c);
    };
    if(i!==1) {
      const red = i===3?'#bd2417':'#ef4016';
      mark(33,0,17,red);
      if(i!==4) {
        mark(77,12,28,red);mark(100,-17,22,red);mark(158,-9,23,red);mark(179,9,12,red);
        if(i>1) for(let j=0;j<9;j++) mark(50+155*rnd(),40*rnd()-20,6+13*rnd(),'#15252b');
      }
    }
    // Broken rows of curved scales catch the light on the dorsal ridge.
    g.lineWidth=.95;
    for(let y=-32;y<=32;y+=6) for(let x=48+(y%12?4:0);x<222;x+=9) {
      g.strokeStyle=rnd()<.5?'#fff4c944':'#732c1828';
      g.beginPath();g.arc(x,y,5,-1,1);g.stroke();
    }
    g.fillStyle=gradient(g.createLinearGradient(0,-33,0,33),'#3f21188a','#ff711211','#fff9d830','#86370a24','#611e1477');
    g.fillRect(0,-35,230,70);g.restore();
    path(g,'M87 0 Q118 -10 159 -1 L153 0 L174 3 Q112 7 87 0','#fffce499');
    for (const s of [-1,1]) {
      dot(g,21,s*17,4.1,'#fff1be');dot(g,21,s*17,3.1,'#1e1e21');dot(g,20,s*17-1,1,'white');
      g.strokeStyle = '#81381a6b';g.lineWidth=1.6;
      g.beginPath();g.moveTo(37,s*12); g.quadraticCurveTo(55,s*17,41,s*25);g.stroke();
    }
    halo(g,24,-5,11,'#ffffff88');
    return g.canvas;
  }

  function pad(g,x,y,r,angle) {
    g.save();g.translate(x,y);g.rotate(angle);g.scale(r/100,r/100);
    const leaf=new Path2D(); leaf.moveTo(-5,0);
    for(let i=0;i<125;i++) {
      const a=.18+i*(tau-.38)/124;
      const l=99+sin(7*a)*2+cos(11*a)*2.5+rnd()*2;
      leaf.lineTo(l*cos(a), l*.92*sin(a));
    }
    leaf.closePath();
    g.fillStyle=gradient(g.createLinearGradient(-80,-90,65,87),
      rnd()<.5?'#94b469':'#77a77a',rnd()<.5?'#316f54':'#427962','#17493f');
    g.strokeStyle='#c7cb8277';g.lineWidth=2;g.fill(leaf);g.stroke(leaf);
    g.clip(leaf);
    g.strokeStyle='#d9ec9744'; g.lineWidth=1;
    for(let i=0;i<27;i++) {
      const a=i*tau/27;
      g.beginPath();g.moveTo(-5,0); g.quadraticCurveTo(35*cos(a+.12),35*sin(a+.12),100*cos(a),95*sin(a));g.stroke();
    }
    for(let i=0;i<180;i++) dot(g,200*rnd()-100,200*rnd()-100,rnd()*1.7,'#d1df8526');
    dot(g,-5,0,5,'#bfd789');
    for(let i=0;i<5;i++) {
      let x=115*rnd()-55,y=115*rnd()-55,k=1+5*rnd();
      dot(g,x,y,k,'#0c3d3890'); dot(g,x-.3*k,y-.4*k,.52*k,'#ffffffaa');
    }
    g.restore();
  }
  function lotus(g,x,y,r) {
    g.save();g.translate(x,y);g.scale(r/60,r/60);halo(g,0,6,84,'#001919de');
    for(let i=0;i<33;i++) {
      g.save();g.rotate(i*2.4);const size=1.1-.022*i;g.scale(size,size);
      path(g,'M0 3 Q-21 -16 1 -60 Q24 -20 0 3',gradient(g.createLinearGradient(-10,0,10,-54),'#e75267','#fffce6','#ffc2c5'));
      path(g,'M0 3 Q-21 -16 1 -60 Q-8 -22 0 3','#fffdf179');g.restore();
    }
    dot(g,0,0,14,'#f4aa2e');
    for(let i=0;i<47;i++)dot(g,sin(i*2.4)*Math.sqrt(i)*2.5,cos(i*2.4)*Math.sqrt(i)*2.5,2,'#ffef8b');
    g.restore();
  }

  function build(w,h,u) {
    const wide = w / h >= 2.8;
    const pond=layer(w*u,h*u), clusters=[];
    pond.scale(u,u);
    function cluster(left,top,right,bottom) {
      // Preserve the phase of the gradient dither at the crop origin.
      const x=Math.max(0,Math.floor(left*u/8)*8), y=Math.max(0,Math.floor(top*u/8)*8);
      const g=layer(Math.min(pond.canvas.width,Math.ceil(right*u))-x,
                    Math.min(pond.canvas.height,Math.ceil(bottom*u))-y);
      g.setTransform(u,0,0,u,-x,-y);
      clusters.push({canvas:g.canvas,x,y});
      return g;
    }
    pond.fillStyle=gradient(pond.createLinearGradient(0,0,w*.56,h),'#0d4546','#115356','#082631','#041e27');
    pond.fillRect(0,0,w,h);
    for(let i=0;i<250;i++)halo(pond,rnd()*w,rnd()*h,30+rnd()*182,i%2?'#69bfa31c':'#051d292a');
    // Soft, out-of-focus reflected foliage.
    for(let i=0;i<115;i++){
      const x=rnd()*w,y=rnd()*h;
      for(let j=0;j<25;j++)dot(pond,x+160*rnd(),y+95*rnd(),rnd()*22,'#b7facc07');
    }
    for(let i=0;i<9000;i++)dot(pond,rnd()*w,rnd()*h,rnd()*1.8,'#fffcd80e');
    for(const [x,y,s] of [[0,h,1],[w,0,-1]]) {
      const plants=s>0 ? cluster(0,h-480,620,h) : cluster(w-620,0,w,480);
      const group=(g,shadow)=>{
        g.save();g.translate(x,y);g.scale(s,s);
        for(const [a,b,r] of [[500,24,58],[442,-94,52],[300,-20,94],[40,-290,86],[128,-165,92],[266,-176,54],[196,-26,82],[27,-99,98],[43,12,64],[120,-365,36],[302,-238,21],[366,-116,27]]) {
          if(shadow) halo(g,a+8*s,b+25*s,r*1.65,'#000b13e0');
          else pad(g,a,b,r,rnd()*tau);
        }
        if(!shadow){lotus(g,190,-130,s>0?62:54);lotus(g,54,-241,34);}
        g.restore();
      };
      group(plants,true);group(plants,false);
    }
    if (wide) {
      // Frame the inner edges of the two pools without putting a flower on the bezel.
      for (const [x,y,s] of [[w*.36,0,1],[w*.64,h,-1]]) {
        const plants=s>0 ? cluster(x-240,0,x+160,220) : cluster(x-160,h-220,x+240,h);
        plants.save();
        plants.translate(x,y);plants.scale(s,s);
        for (const [a,b,r] of [[-162,13,38],[-54,17,81],[64,30,53],[-131,82,33],[12,109,39],[91,119,20]]) {
          halo(plants,a+9,b+16,r*1.6,'#000b13cb');
          pad(plants,a,b,r,rnd()*tau);
        }
        lotus(plants,-43,69,40);
        plants.restore();
      }
    }
    const fish=Array.from({length:5},(_,i)=>carp(i));
    const flecks=Array.from({length:195},()=>[w*rnd(),h*rnd(),rnd()*tau,rnd()*2.1+.45]);
    const rings=Array.from({length:18},()=>[w*rnd(),h*rnd(),rnd(),5+rnd()*7]);

    // Centre, horizontal and vertical radii, phase, angular speed and scale.
    // On a span, keep each school together and leave the join open for ripples.
    const orbits = wide ? [
      [.224,.113,.24,-.94,.118,1.12], [.776,.112,.25,2.08,-.105,1.06],
      [.224,.12,.27,2.05,.118,.87], [.776,.119,.267,-.9,-.105,.94],
      [.224,.041,.088,1.06,.151,.64]
    ] : [
      [.5,.22,.236,-.64,.097,1.24], [.5,.248,.23,1.85,.108,1],
      [.5,.325,.338,.48,.103,.86], [.5,.35,.334,3.52,.088,.79],
      [.5,.142,.135,-1.98,.096,.7]
    ];
    const shadow=gradient(pond.createRadialGradient(0,0,0,0,0,62),'#00070bd9','#00070b00');
    function swim(g,t,i) {
      const [cx,radiusX,radiusY,start,speed,size] = orbits[i];
      const a=start+t*speed, rx=w*radiusX, ry=h*radiusY;
      const sway = wide && i === 4 ? .4 : 1;
      const x=w*cx+rx*cos(a)+21*sway*sin(a*4+i), y=h*.5+ry*sin(a)+18*sway*cos(a*3+i);
      const heading=atan2(ry*cos(a)-54*sway*sin(a*3+i),-rx*sin(a)+84*sway*cos(a*4+i))+(speed<0?PI:0);
      g.save();g.translate(x,y);g.rotate(heading+PI);g.scale(size,size);
      g.save();g.translate(-10,21);g.scale(2.6,1);dot(g,0,0,62,shadow);g.restore();
      g.translate(-118,0);
      const phase=t*3.4+i*3, tex=fish[i];
      let prev=0, shear=0;
      for(let j=0;j<32;j++){
        const f=(j+1)/34;
        const dy=42*f*f*sin(phase-6*f)+34*f*f;
        const next=(dy-prev)/10;
        g.transform(1,next-shear,0,1,j?10:0,0);
        g.drawImage(tex,j*20,0,21,300,0,-75,10.5,150);
        shear=next;
        prev=dy;
      }
      g.restore();
    }
    return (g,t) => {
      g.drawImage(pond.canvas,0,0,w,h);
      for(let i=Math.min(5,Math.round(settings.koi))-1;i>=0;i--)swim(g,t,i);
      for(const [x,y,a,r] of flecks){
        g.globalAlpha=.49+.32*sin(a+t*.8);
        dot(g,x+18*cos(a+t*.17),y+9*sin(a+t*.15),r,'#f5d58b');
      }
      g.globalAlpha=1;
      if(settings.ripples) for(const [x,y,a,p] of rings){
        const f=(t/p+a)%1;
        for(let j=0;j<3;j++){
          const r=f*145-j*15;
          if(r<0)continue;
          g.globalAlpha=.4*(1-f)**2;
          g.strokeStyle='#b5e6d7';g.lineWidth=1.7-j*.4;
          g.beginPath();g.arc(x,y,r,a*6+j,a*6+j+5.4);g.stroke();
        }
      }
      g.globalAlpha=1;
      if(settings.lilies) {
        const dx=w/pond.canvas.width, dy=h/pond.canvas.height;
        for(const {canvas,x,y} of clusters) g.drawImage(canvas,x*dx,y*dy,canvas.width*dx,canvas.height*dy);
      }
    };
  }
  return {settings,build};
}
