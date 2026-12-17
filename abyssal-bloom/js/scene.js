function scene({random: rnd, layer, gradient, dot, halo}) {
  const settings = { speed: 100, shoal: true, plankton: true, glow: 100 };
  const {PI, sin, cos, sqrt} = Math, tau = PI * 2;

  // The umbrella is translucent. Rows of canals, a flecked mantle and an
  // undulating lip sit over a dimmer rear rim viewed through the bell.
  function umbrella(tint, accent) {
    const g = layer(1040,820);
    g.scale(2,2); g.translate(260,250);
    halo(g,0,-30,248,tint+'45');
    halo(g,0,-10,218,accent+'42');
    g.save(); g.scale(1,.26);
    halo(g,0,0,175,accent+'ef');g.restore();
    g.lineWidth=3;
    g.beginPath();g.ellipse(0,0,145,32,0,0,tau);
    g.strokeStyle=tint+'77';g.stroke();
    const shell = new Path2D('M-149 0 C-153 -70 -101 -127 0 -127 C101 -127 153 -70 149 0 Q0 68 -149 0');
    g.fillStyle=gradient(g.createRadialGradient(4,0,14,-4,-16,140),
      accent+'84', accent+'41', tint+'4e', tint+'af', '#c2ffffcc');
    g.fill(shell);
    g.save();g.clip(shell);
    halo(g,-39,-113,105,'#b5f7ffad');halo(g,45,-31,84,accent+'97');
    for(let i=0;i<22;i++) {
      const k=sin(i*PI/21-PI/2);
      const x=k*146,y=36*sqrt(1-k*k);
      g.beginPath();g.moveTo(k*16,-127);g.bezierCurveTo(x*.72,-123,x*1.05,-90,x,y);
      g.strokeStyle=tint+'53';g.lineWidth=4;g.stroke();
      g.lineWidth=1;g.strokeStyle='#ffffff86';g.stroke();
    }
    for(let i=0;i<1350;i++) {
      const a=rnd()*tau, r=sqrt(rnd()),x=150*r*cos(a),y=-12+115*r*sin(a);
      const l=.4+rnd()**4*3.6;
      dot(g,x,y,l,rnd()<.63?'#fffaff77':tint+'8a');
      if(l>3)halo(g,x,y,l*4,tint+'96');
    }
    g.restore();
    g.beginPath(); g.moveTo(-149,0);g.bezierCurveTo(-153,-70,-101,-127,0,-127);g.bezierCurveTo(101,-127,153,-70,149,0);
    g.lineWidth=2.4;g.strokeStyle='#deffffcd';g.stroke();
    for(let j=0;j<3;j++) {
      g.beginPath();
      for(let i=0;i<=420;i++) {
        const a=i*PI/420,x=149*cos(a), y=sin(a)*(32+6*sin(42*a+j*.7))+j*4-6;
        g.lineTo(x,y);
        if (i%3===0) {
          g.save(); g.fillStyle='#fff4ffae'; g.fillRect(x,y,rnd()*3,rnd()*4);g.restore();
        }
      }
      g.strokeStyle=accent+'55';g.lineWidth=10;g.stroke();
      g.strokeStyle=j===1?'#fff5fc':tint+'dc';g.lineWidth=2.2;g.stroke();
    }
    for(let i=0;i<56;i++){
      const a=i*PI/55, x=149*cos(a), y=sin(a)*(32+6*sin(42*a));
      halo(g,x,y,rnd()*13+5,accent+'8c');dot(g,x,y,rnd()*2+1,'#fff8ec');
    }
    return g.canvas;
  }

  // Ruffled oral arms trail behind the bell in long corkscrews. The current
  // reaches the lower end of each strand later than its attachment point.
  function strands(count, steps) {
    return Array.from({length:count}, (_,i) => {
      const x0=138*cos(i*2.4), length=325+275*(.5+.5*sin(i*5.2));
      const points=new Float64Array(steps*8);
      for(let k=1,j=0;k<=steps;k++,j+=8) {
        const y=length*k/steps, f=y/600;
        points[j]=y;
        points[j+1]=f*(44*sin(i)-.46*x0);
        points[j+2]=f*64*sin(5*f); points[j+3]=f*64*cos(5*f);
        points[j+4]=f*22*sin(16*f+i*.6); points[j+5]=f*22*cos(16*f+i*.6);
        points[j+6]=f*14*sin(24*f+i); points[j+7]=f*14*cos(24*f+i);
      }
      return {x0,points};
    });
  }
  const distant=strands(9,14), nearby=strands(26,46);
  const folds=Array.from({length:5}, (_,i) => {
    const length=280+142*cos(i*7.3);
    return Array.from({length:111}, (_,k) => {
      const f=k/110, y=f*length;
      return {
        center:(i-2)*(21+f*9), drift:f*47, phase:5*y/600, angle:9*f+i*3.8,
        width:12+4*sin(f*141+i)+3*sin(f*87), taper:1-f**1.6,
        leftY:y+4*sin(66*f+i), rightY:y+4*sin(66*f+i+1)
      };
    });
  });
  const rightX=new Float64Array(111);

  function trails(g,t,bell,flow,far,light) {
    const lines=far?distant:nearby;
    const s1=sin(t*.65), c1=cos(t*.65), s2=sin(t), c2=cos(t), s3=sin(t*1.3), c3=cos(t*1.3);
    g.strokeStyle=flow;
    for(let i=0;i<lines.length;i++) {
      const {x0,points:p}=lines[i], start=x0*bell;
      g.beginPath();g.moveTo(start,0);
      for(let k=0;k<p.length;k+=8) {
        const x=start+p[k+1]+p[k+2]*c1-p[k+3]*s1+p[k+4]*c2-p[k+5]*s2+p[k+6]*c3-p[k+7]*s3;
        g.lineTo(x,p[k]);
      }
      g.lineWidth=.7+(i%3)*.55;g.globalAlpha=Math.min(1,light*(far ? .41 : .65)*(1+(i%5)*.08));g.stroke();
    }
    if(far)return;
    g.fillStyle=flow;
    for(const fold of folds) {
      g.beginPath();
      for(let k=0;k<fold.length;k++) {
        const p=fold[k], a=p.angle-t*.88;
        const x=p.center+p.drift*sin(p.phase-t*.65)+sin(a)*15;
        const width=(p.width+7*cos(a*2))*p.taper;
        g.lineTo(x-width,p.leftY);
        rightX[k]=x+width;
      }
      for(let k=fold.length-1;k>=0;k--) g.lineTo(rightX[k],fold[k].rightY);
      g.closePath();g.lineWidth=2;g.globalAlpha=.37*light;g.fill();
      g.globalAlpha=Math.min(1,.78*light);g.stroke();
    }
  }

  function build(w,h,u) {
    const wide = w / h >= 2.8;
    const bg=layer(w*u,h*u);bg.scale(u,u);
    bg.fillStyle=gradient(bg.createLinearGradient(0,0,0,h),'#0e2b59','#09193b','#090f2d','#030817');
    bg.fillRect(0,0,w,h);
    if (wide) halo(bg,w*.245,-h*.23,h*.95,'#6144bda6');
    halo(bg,w*(wide ? .72 : .63),-h*.29,h*.98,'#009bcebd');
    halo(bg,w*.98,.52*h,.68*h,'#51158152');
    halo(bg,w*.05,.75*h,.52*h,'#101b6671');
    // Overlapping shafts of light fan from just above the surface.
    for(let i=0;i<(wide ? 70 : 40);i++) {
      const source = wide ? (i%2 ? .17 : .84) : .84;
      const x = wide ? (source + rnd()*.43 - .22)*w : (rnd()*.74+.27)*w;
      const width=5+rnd()**3*w*(wide ? .04 : .09), drift=(x-source*w)*.6;
      bg.fillStyle=gradient(bg.createLinearGradient(x,0,x+drift,h*.84),'#72dfff0a','#67ddff04','#56adff00');
      bg.beginPath();bg.moveTo(x,0);bg.lineTo(x+width,0);bg.lineTo(x+width*1.6+drift,h);bg.lineTo(x+drift,h);bg.fill();
    }
    for(let i=0;i<4000;i++)dot(bg,rnd()*w,rnd()*h,.3+rnd()**3*1.35,'#62cdff28');
    const colors=[['#5adfff','#936cff'],['#bc94ff','#ff5bad'],['#46eeff','#218fff']];
    const bells=colors.map(pair=>umbrella(...pair));
    const flows=colors.map(([tint,accent])=>{
      const flow=bg.createLinearGradient(0,-10,0,616);
      flow.addColorStop(0,tint+'d6');flow.addColorStop(.24,accent+'be');
      flow.addColorStop(.65,tint+'88');flow.addColorStop(1,tint+'00');
      return flow;
    });
    const mote = layer(48,48);
    halo(mote,24,24,24,'#33adff99');
    const dust=Array.from({length:275},()=>[rnd()*w,rnd()*h,rnd()*tau,.4+rnd()**4*3.6]);
    // Leave room for unequal-width monitor joins between the two blooms.
    // Distant medusae always come first, so the shoal toggle keeps both leads.
    const bloom = wide ? [
      [.051,.23,.19,.29,2], [.378,.16,.22,-.23,0], [.627,.77,.26,-.32,2],
      [.394,.68,.29,.22,2], [.146,.81,.2,-.23,1], [.843,.18,.2,.1,0],
      [.938,.71,.22,-.32,0], [.097,.526,.53,-.26,2], [.88,.49,.51,.25,1],
      [.266,.39,1.01,.29,1], [.714,.346,1.13,-.23,0]
    ] : [
      [.095,.48,.22,  .37,2], [.41,.12,.18,.22,2], [.89,.85,.28,-.51,0],
      [.51,.66,.3,-.27,2], [.37,.8,.18,-.32,1], [.81,.23,.13,.1,0],
      [.18,.79,.36,-.21,0], [.83,.54,.52,.26,2], [.285,.325,.68,-.38,1],
      [.626,.365,1.24,.31,0]
    ];
    const portrait=w<h;
    if(portrait){
      bloom[7]=[.77,.76,.47,.32,2];bloom[8]=[.245,.54,.7,-.21,1];
      bloom[9]=[.642,.244,1.14,.26,0];
    }
    return (g,t) => {
      g.drawImage(bg.canvas,0,0,w,h);
      g.globalCompositeOperation='lighter';
      const light=Math.min(1.5,Math.max(.2,settings.glow/100));
      for(let i=settings.shoal?0:7;i<bloom.length;i++) {
        const [x,y,size,tilt,id]=bloom[i], far=i<7;
        const age=t*(.92+sin(i)*.12)+i*2.4;
        const pulse=sin(age*1.65), bell=1+.061*pulse;
        const a = far ? .32 : .85;
        g.save();
        g.translate(w*x+42*cos(.25*age)+22*sin(.42*age),h*y+43*sin(age*.29)+8*cos(age*1.65));
        g.rotate(tilt+.136*cos(age*.26));g.scale(size,size);
        trails(g,age,bell,flows[id],far,light);
        g.globalAlpha=Math.min(1,a*light);
        g.scale(bell,1-.043*pulse);
        g.drawImage(bells[id],-260,-250,520,410);
        if (light>1) {
          g.globalAlpha *= (light-1)*2;
          halo(g,0,-30,240,colors[id][0]+'46');
        }
        g.restore();
      }
      if(settings.plankton) for(const [x,y,p,r] of dust) {
        const dx=x+14*cos(p+t*.29),dy=(h+y-(t*(4+r*2.3))%h)%h;
        g.globalAlpha=.35+.26*sin(p+t*.65);
        if(r>2.2)g.drawImage(mote.canvas,dx-r*5,dy-r*5,r*10,r*10);
        dot(g,dx,dy,r,'#80c4ff');
      }
      g.globalAlpha=1;g.globalCompositeOperation='source-over';
    };
  }
  return {settings,build};
}
