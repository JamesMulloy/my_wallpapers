// The gorge is a small software landscape renderer. It runs at setup only. A
// continuous field of rock, bark and cloud relief sits behind the foliage,
// cascades and hanging roots. The last pass reflects all of it in the pool.
W.Valley = (() => {
  const sat = x => Math.min(1, Math.max(0, x));
  const smooth = t => (t = sat(t), t*t*(3-2*t));
  const fall = (d, w) => 1 / (1 + d*d / (w*w));
  const lerp = (a,b,t) => a + (b-a)*t;
  const { floor, abs, min, max, sqrt, sin, cos, PI } = Math;
  const TAU = PI*2, shore = 690;
  // Roughness at many scales is reused for the near cliff faces, soil,
  // overlapping crowns and mist. A small tiled field keeps the cost bounded.
  function relief() {
    const size = 512, mask = size-1, layers = new Float32Array(size*size), rnd = W.rng(8719);
    for (let step = 128, amp = 0.9; step; step >>= 1, amp *= 0.71) {
      const n = size/step, v = Float32Array.from({length:n*n}, () => (rnd()-0.5)*amp);
      for (let y=0; y<size; y++) {
        const y0 = floor(y/step), y1 = (y0+1)%n, f = smooth(y/step-y0);
        for (let x=0; x<size; x++) {
          const x0 = floor(x/step), x1 = (x0+1)%n;
          const a = lerp(v[y0*n+x0],v[y1*n+x0],f), b = lerp(v[y0*n+x1],v[y1*n+x1],f);
          layers[y*size+x] += lerp(a,b,smooth(x/step-x0));
        }
      }
    }
    return (u,v) => {
      const x = floor(u), y = floor(v), i=x&mask, j=(x+1)&mask, a=(y&mask)*size, b=((y+1)&mask)*size;
      return lerp(lerp(layers[a+i],layers[a+j],u-x),lerp(layers[b+i],layers[b+j],u-x),v-y);
    };
  }

  // Art-directed breaks in the skyline. The sequence climbs out of the
  // frame on either side, turning into an almost vertical limestone wall.
  const ridges = [
    [[300,-80],[720,10],[1080,170],[1140,150],[1240,330],[1280,370],[1368,272],[1430,250],[1490,311],[1800,0]],
    [[510,-220],[880,-180],[1005,50],[1060,125],[1115,145],[1180,395],[1220,435],[1260,492],[1340,448],[1400,370],[1480,305],[1520,254],[1630,119],[1850,-450]],
    [[620,-1000],[880,-140],[942,117],[997,205],[1080,300],[1160,484],[1240,538],[1330,575],[1390,480],[1430,438],[1460,188],[1495,105],[1550,42],[1620,-420],[1700,-1000]],
    [[-900,-2500],[650,-800],[880,-80],[928,53],[1025,337],[1070,385],[1150,528],[1245,632],[1340,621],[1380,602],[1420,562],[1480,482],[1500,454],[1520,175],[1585,94],[1620,-80],[1720,-840],[1800,-2000]],
    [[-700,-1200],[20,-490],[350,120],[560,319],[740,412],[1070,601],[1190,648],[1280,695],[1340,681],[1400,662],[1440,642],[1490,616],[1530,604],[1600,624],[1650,600],[1710,570],[1760,520],[1850,390],[2120,250],[2500,-320],[2800,-1300]]
  ];
  function level(knots,x) {
    let i=1;
    while (i < knots.length-1 && knots[i][0]<x) i++;
    const [a,b]=knots[i-1], [c,d]=knots[i];
    return lerp(b,d,sat((x-a)/(c-a)));
  }
  function crest(k,x,n) {
    const r = n(x*0.5,47*k)+0.5*n(x*1.5,k+25)+0.22*n(x*8,100+k);
    return level(ridges[k],x)+(k===4 ? 22 : 50)*r;
  }
  // Cache a fine regular sampling of the five ridge lines, then perturb
  // the lookup by depth. This lets the edge overhang its own foothills.
  function terrain(c,b,w,h,s,n) {
    const field=c.createImageData(w,h), d=field.data;
    const rng=W.rng(602), x0=floor(b.left)-104, rw=(Math.ceil(b.right)-x0+106)*2;
    const profile=ridges.map((_,k)=>Float32Array.from({length:rw},(_,i)=>crest(k,x0+i/2,n)));
    const base=[[149,166,161],[109,137,138],[71,103,105],[34,55,57],[24,39,36]];
    const depth=[0.5,0.34,0.21,0.085,0.016];
    for (let j=0;j<h;j++) {
      const y=b.top+j/s, trunk=142+0.00039*(y-425)*(y-425)+8*sin(y*0.009);
      const tw=125+0.13*y+max(0,y-550)*0.24;
      const levelFog=fall(y-603,95), skyLight=fall(y-235,570);
      for (let i=0;i<w;i++) {
        const x=b.left+i/s, off=(j*w+i)*4;
        const xR=x-x0, halo=fall(x-1318,245)*skyLight;
        // Along the skyline and rock surface, use different stretches of
        // the same noise field for strata, faults and fine-grained detail.
        const wash=n(x*0.71,y*0.82), fine=n(x*4.1,y*3.9), grit=rng()-0.5;
        const billow=n(x*0.45+21,y*0.26+12);
        const warp=wash*38+fine*13+grit*2;
        let k=4, dist=0;
        for (;k>=0;k--) {
          const side=warp*(0.5+k*0.1);
          const rim=profile[k][floor((xR+side)*2)];
          dist=y-rim+wash*22+fine*10;
          if (dist>0) break;
        }
        let r,g,bl;
        if(k<0) {
          const l=halo*53+wash*9+billow*19+grit*2;
          r=191+l;g=204+l*0.75;bl=197+l*0.53;
        } else {
          const u=x+warp*0.23, v=y+wash*6;
          const fiss=n(u*2.5,v*0.32), stone=n(u*0.44,v*0.08);
          const ledge=n(u*0.65,v*2.8+stone*27);
          const up=n(u*0.65+1,v*2.8+stone*27-3)-ledge;
          const moss=smooth((ledge+fine*0.36+0.12)*4)*0.65 + 0.34*smooth(1-dist/22);
          const spall=n(x*11,y*13), grain=spall*22+grit*10;
          // Dark cracks and broken sun-facing facets get progressively
          // softer and lower contrast with distance into the haze.
          const cracks=smooth((fiss-0.15)*7);
          const volume=sat(0.42+stone+0.49*fiss+wash*0.33+up*1.45);
          const lit=volume*volume*108+fine*28+20*up+grain-cracks*24;
          const edgeLight=1-smooth(dist/66);
          const ambient=0.18+0.64*fall(x-1290,345)+0.21*edgeLight;
          const value=(lit+16*edgeLight)*(k===4 ? 0.65 : 1)*ambient;
          const air=depth[k]+(k===4 ? 0.03 : k===3 ? 0.18 : 0.43)*levelFog;
          const fog=sat(air+halo*(k>2 ? 0.12 : 0.28)+billow*0.07+fine*0.016);
          const a=base[k];
          const extra=25*moss*volume*ambient;
          r=lerp(max(9,a[0]+value+extra*0.5),202+37*halo,fog);
          g=lerp(max(15,a[1]+value*0.93+extra),213+24*halo,fog);
          bl=lerp(max(16,a[2]+value*0.74-extra*0.35),207+16*halo,fog);
          // Recesses below a projecting lip keep its vegetation anchored
          // to the wall. The groove fades into the rain-streaked stone.
          if (x>1450 && x<1770) {
            const lip=fall(x-1540,59)*fall(y-491+0.18*(x-1540)+warp,34)
                     +fall(x-1680,77)*fall(y-268+0.22*(x-1680)+warp,46);
            const light=1-0.43*lip;
            r*=light;g*=light;bl*=light;
          }
        }
        if (x < 960) {
          const veil=smooth((925-x)/440);
          const bole=x+23*n(x*0.25,y*0.08)+6*fine+39*sin(y*0.003);
          const shafts=n(bole*1.08,y*0.06);
          const lum=14+sat(0.12+shafts*1.6+wash*0.52)*42+fine*10+billow*19+grit*6;
          r=lerp(r,lum,veil);g=lerp(g,lum+13,veil);bl=lerp(bl,lum+10,veil);
          // A deeply fluted trunk twisting into the near bank. Its
          // buttresses fan out along the water, toward the viewer.
          const rel=(x-trunk+15*wash+3*fine)/(max(60,tw));
          if(abs(rel)<1) {
            const bend=x-trunk-rel*tw*0.33+wash*9+fine*2.3;
            const grooves=n(bend*4,y*0.21)+n(bend*1.6,y*0.14);
            const key=smooth((rel+0.35)*0.75)*(0.6+0.7*wash+billow*0.46);
            const v=9+17*(0.44+grooves*0.43)+key*(31+42*grooves+13*fine)+grit*6;
            const lichen=smooth((wash*0.9+fine*0.6+grooves*0.35)*3);
            r=v;g=v*1.02+6+lichen*10;bl=v*0.85+5;
          }
        }
        d[off]=r;d[off+1]=g;d[off+2]=bl;d[off+3]=255;
      }
    }
    c.putImageData(field,0,0);
  }


  // A crown is a stack of sprays with real gaps between the twigs. Cached
  // transparencies let a few hundred of them form a detailed forest edge.
  function crown(seed,palette) {
    const canvas=W.makeCanvas(180,155), c=canvas.getContext('2d'), rnd=W.rng(seed);
    const clusters=[];
    for (let i=0;i<24;i++) {
      const a=rnd()*TAU,r=48*sqrt(rnd());
      const x=88+cos(a)*r*1.08, y=81+sin(a)*r*0.64;
      clusters.push([x,y,12+rnd()*21]);
      c.fillStyle=palette[0];c.beginPath();c.ellipse(x,y,17,10,0,0,TAU);c.fill();
    }
    clusters.sort((a,b)=>b[1]-a[1]);
    for(const [x,y,r] of clusters){
      const h=rnd()*0.27;
      for(let j=0;j<18;j++){
        const t=rnd()*TAU, l=r*sqrt(rnd()), u=x+l*cos(t),v=y+l*0.63*sin(t);
        const tone=sat(0.45+h-(v-61)*0.01+(y-v)*0.018+rnd()*0.28);
        c.fillStyle=palette[floor(tone*3.85)];
        c.beginPath(); c.ellipse(u,v,3+rnd()*7,3+rnd()*4,t,0,TAU);c.fill();
        for(let m=0;m<10;m++){
          const a=t+(rnd()-0.5)*3.8;
          const px=u+cos(a)*rnd()*12,py=v+sin(a)*rnd()*11;
          c.fillStyle=palette[floor(sat(tone+(rnd()-0.45)*0.72)*4.98)];
          c.beginPath();c.ellipse(px,py,1+rnd()*3.2,0.55+rnd()*0.78,a,0,TAU);c.fill();
        }
      }
    }
    return canvas;
  }

  // Broken tree and root silhouettes. Samples are in world coordinates,
  // independent of the display crop and the parallax bleed.
  function canopy(c,b,n) {
    const rnd=W.rng(9031);
    const colors=[
      ['#7d948a','#889d90','#90a397','#a5b6a3','#bdc5aa'],
      ['#415f57','#466358','#526d58','#61795b','#81946a'],
      ['#233c37','#2b443a','#36543c','#436043','#65794c'],
      ['#0e1e1e','#172a24','#1f3429','#28402c','#3b5234'],
      ['#0d1617','#0e1c19','#11201b','#18291f','#263424']
    ];
    const leaves=colors.map((p,i)=>[crown(16+i,p),crown(25+i,p)]);
    function bunch(x,y,r,t,a=1){
      const im=leaves[t][rnd()<0.5 ? 0:1], rot=(rnd()-0.5)*0.97,sy=0.66+rnd()*0.6,sx=rnd()<0.5 ? 1:-1;
      if (x+1.5*r<b.left || x-1.5*r>b.right || y+1.5*r<b.top) return;
      c.save(); c.translate(x,y); c.rotate(rot); c.scale(sx,sy);c.globalAlpha=a;
      c.drawImage(im,-r,-r*0.82,r*2,r*1.71);c.restore();
    }
    // Only the crowns are visible through the haze on the far ridges.
    for (let k=1;k<=3;k++){
      for(let x=950;x<1670;x+=2+rnd()*8){
        const y=crest(k,x,n)+rnd()*11;
        const r=2+rnd()**2*7;
        if (y<-80 || y>600 || x>1510 || (x>1270&&x<1400&&y<360)) continue;
        bunch(x+2,y,r,k===3?1:0,k===3?0.38:0.23);
      }
    }
    // Backlit stands in the river bend.
    for(let tier=0;tier<3;tier++){
      for(let x=920;x<1480;x+=6+rnd()*10){
        const y=586+tier*32+29*n(x*1.1,tier*113)-abs(x-1280)*0.24;
        const height=5+rnd()**3*43;
        c.lineWidth=0.75+rnd()*1.3;
        c.strokeStyle='rgba(46,76,69,0.23)';
        c.beginPath();c.moveTo(x+rnd()*15,y+26);c.quadraticCurveTo(x,y,x+3,y-height);c.stroke();
        for(let k=0;k<5;k++){
          bunch(x-10+rnd()*27,y-height+rnd()*18,8+rnd()*16,tier===0?0:1,tier===0?0.42:0.61);
        }
      }
    }
    // Thick curtains growing on the lips of broken limestone. Smaller
    // strands cling to the shaded face all the way down to the spray.
    function ledge(x0,y0,x1,y1,r,t){
      for(let x=x0;x<x1;x+=r*(0.24+rnd()*0.45)){
        const y=lerp(y0,y1,(x-x0)/(x1-x0))+n(x*1.57,y0)*r*1.7;
        const tip=r*(0.4+rnd()**4*1.62),phase=rnd()*TAU;
        for(let a=0;a<tip;){
          const u=a/tip, size=max(2,r*(1-u)*0.58)*(0.78+rnd()*0.62);
          bunch(x+sin(a*0.07+phase)*r*0.081,y+a,size,min(4,t+1),0.86);
          a+=size*0.53;
        }
        bunch(x,y,r*(0.6+rnd()*0.64),t);
        if(rnd()<0.6)bunch(x-4,y-0.31*r,0.55*r,max(1,t-1),0.6);
      }
    }
    ledge(1575,98,1810,96,47,2);
    ledge(1575,269,1900,194,34,2);
    ledge(1735,408,2450,278,49,3);
    ledge(1478,482,1570,462,28,2);
    ledge(1604,534,1740,468,23,2);
    ledge(128,501,439,236,61,3);
    ledge(415,152,880,-13,87,3);
    ledge(-980,287,-40,239,87,3);
    // Major tree limbs: a shaded lower surface, a ragged lit crest, soft
    // reflected light inside the fork and tapered twigs beyond the crown.
    function arm(x0,y0,x1,y1,w,curve){
      const len=Math.hypot(x1-x0,y1-y0), N=Math.ceil(len/2);
      const p=new Path2D(), top=[];
      c.save();c.translate(x0,y0);c.rotate(Math.atan2(y1-y0,x1-x0));
      for(let i=0;i<=N;i++){
        const f=i/N, x=f*len,y=4*curve*f*(1-f)+7*n(x+54,y0);
        const r=(1-f)*w*(1+0.23*n(x,y0+90))+1;
        top.push([x,y-r]);p.lineTo(x,y+r);
      }
      for(let i=N;i>=0;i--)p.lineTo(...top[i]);
      const grad=c.createLinearGradient(0,-w+curve/2,0,w);
      grad.addColorStop(0,'#3e4736');grad.addColorStop(0.47,'#222a24');grad.addColorStop(1,'#0e1919');
      c.fillStyle=grad;c.fill(p);
      c.clip(p);
      const grain=W.rng(654+x0);
      for(let k=0;k<80;k++){
        const at=grain()*2-1;
        c.strokeStyle=k%3?'rgba(6,17,15,0.19)':'rgba(174,160,106,0.045)';
        c.lineWidth=grain()*3.7+0.3;
        c.beginPath();
        for(let i=0;i<=N;i+=5){
          const f=i/N,x=f*len;
          c.lineTo(x,4*curve*f*(1-f)+at*(1-f)*w+9*n(x*0.37,at*70));
        }
        c.stroke();
      }
      c.restore();
      for(let i=0;i<=N;i+=5+floor(rnd()*9)){
        const [u,v]=top[i],dx=(x1-x0)/len,dy=(y1-y0)/len;
        bunch(x0+u*dx-v*dy,y0+u*dy+v*dx,12+rnd()*25,3);
      }
    }
    arm(136,349,800,-108,70,-54);
    arm(139,226,-516,-240,82,32);
    arm(438,68,967,33,33,11);
    arm(77,536,-630,281,48,-34);
    arm(402,5,869,-478,62,-20);
    arm(1844,93,1436,-155,30,-7);
    ledge(460,56,1048,-22,73,3);
    ledge(-100,115,154,159,52,4);
    ledge(134,378,288,229,24,3);
    // Interlocking foliage retreats above the skylight in a taller crop.
    for(let j=0;j<8;j++){
      ledge(-300,-157-j*103,1012+j*52,-73-j*103,93,3);
      ledge(1510-j*32,-65-j*103,2370,-29-j*103,76,3);
    }
    for(let x=1810;x<2860;x+=15+rnd()*45){
      for(let k=0;k<11;k++)bunch(x+rnd()*74,-410+88*k+50*sin(x/66),50+rnd()*85,k%3===1?2:3,0.86);
    }
    // Ropes, fine catkins and climbing plants in deep shade.
    for (const [x,y,l] of [[68,120,461],[279,240,465],[352,145,344],[820,13,168],[956,-18,205],[1552,-48,319],[1746,226,202],[1840,346,237]]) {
      for(let k=0;k<9;k++){
        const h=l*(0.23+0.77*rnd()), ph=rnd()*TAU, id=x+53*rnd()-20;
        c.strokeStyle=k%4?'rgba(13,28,24,0.52)':'rgba(42,59,41,0.8)';
        c.beginPath(); c.lineWidth=0.35+rnd()*1.75;
        for(let a=0;a<h;a+=6) c.lineTo(id+sin(a*0.027+ph)*5+5*n(a*1.6,x),y+a);
        c.stroke();
        if(k%3===0)for(let a=13;a<h;a+=rnd()*56+7)bunch(id+sin(a*0.027+ph)*5,y+a,1+rnd()*5,3);
      }
    }
    // A deeper, irregularly receding bank, with black wet ledges, reflected
    // sky in the cracks and a soft green selvedge above the water.
    ledge(1426,651,1560,612,17,2);
    ledge(1535,616,1753,554,37,2);
    ledge(1415,656,1746,617,30,3);
    ledge(1651,636,2200,587,44,3);
    ledge(1736,543,2260,304,67,3);
    ledge(1881,578,2510,455,64,3);
    ledge(-700,586,469,658,71,3);
    ledge(1555,648,1690,602,46,4);
    ledge(1710,550,1910,640,53,3);
    ledge(1790,634,2210,659,53,4);
    ledge(1940,588,2460,570,67,3);
    ledge(-610,426,141,521,68,4);
    ledge(-350,248,58,221,55,4);
    ledge(-90,344,174,181,48,4);
  }


  function falls(c,n) {
    const rnd=W.rng(85);
    function mist(x,y,rx,ry,a,color='224,233,219'){
      c.save(); c.translate(x,y); c.scale(rx,ry);
      const g=c.createRadialGradient(0,0,0,0,0,1);
      g.addColorStop(0,`rgba(${color},${a})`);g.addColorStop(0.55,`rgba(${color},${a*0.45})`);g.addColorStop(1,`rgba(${color},0)`);
      c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
    }
    for(const [x,y,h,width] of [[1508,251,292,4],[1608,231,380,22],[1637,249,345,7],[1681,410,185,5],[1740,84,492,10]]){
      for(let j=0;j<width*4;j++){
        const u=x+(rnd()-0.5)*width,top=y+rnd()*21,kink=3+rnd()*10;
        const g=c.createLinearGradient(0,top,0,top+h);
        const light=rnd()*0.17+0.04;
        for(const [f,a] of [[0,0],[0.055,0.87],[0.48,0.77],[0.83,0.34],[1,0]])g.addColorStop(f,`rgba(224,234,226,${a*light})`);
        c.strokeStyle=g; c.lineWidth=0.5+rnd()*1.5;c.beginPath();
        for(let a=0;a<h;a+=4)c.lineTo(u-kink*(a/h)**2+2*n(u*2,a*0.7)+3*sin(a*0.013),top+a);
        c.stroke();
      }
    }
    mist(1290,545,410,136,0.34);
    mist(1348,440,296,530,0.22,'255,242,207');
    mist(1350,616,366,79,0.32);
    mist(1220,657,226,31,0.32);
    mist(289,510,355,295,0.085);
  }

  // The near shore is a low shelf of fractured rock, advancing into the
  // pool in small steps. Breaking the waterline also breaks the reflection.
  function bank(d,b,w,h,s,n) {
    const rim=new Int32Array(w);
    const rng=W.rng(461);
    for(let i=0;i<w;i++){
      const x=b.left+i/s;
      const extent=smooth((x-1334)/400);
      const edge=shore+extent*(51+49*n(x*0.65,113)+19*n(x*3,126));
      const water=min(h,floor((edge-b.top)*s));
      rim[i]=water;
      if(x<=1334)continue;
      const relief=4+28*n(x*1.6,8)+29*n(x*0.51,35)+80*fall(x-1580,45)+54*fall(x-1832,71);
      const rise=max(0,extent*(41+relief));
      const glow=0.45+0.65*fall(x-1509,190);
      for(let j=max(0,floor(water-rise*s-7));j<water;j++){
        const k=(j*w+i)*4,y=(water-j)/s,v=b.top+j/s;
        const grit=n(x*8,v*11), broad=n(x*0.93,v*2.7);
        const top=rise-y+grit*4+broad*8;
        const blend=smooth(top/5)*smooth(extent*6);
        const flake=n(x*2.7,v*7+broad*12);
        const shadow=smooth(y/10);
        const cap=1-smooth(top/17);
        const moss=sat(cap*0.7+broad*0.65+grit*0.55);
        const sun=glow*max(0,cap*29+17+43*broad+29*flake+21*grit+9*(rng()-0.5));
        const l=sun*shadow;
        d[k]=lerp(d[k]||21,13+l,blend);
        d[k+1]=lerp(d[k+1]||36,22+l*(0.98+moss*0.25),blend);
        d[k+2]=lerp(d[k+2]||33,20+l*(0.83-moss*0.41),blend);
        d[k+3]=255;
      }
    }
    return rim;
  }

  // Ripple slope controls how far up the cliff each pixel sees. The
  // perturbation stretches toward the viewer, with glints in the sky path.
  function reflect(c,b,w,h,s,n){
    const im=c.getImageData(0,0,w,h),d=im.data,rnd=W.rng(6401);
    const line=floor((shore-b.top)*s);
    // Mix the clouds of waterfall spray into the underlying rock in one
    // pass so repeated low-opacity gradients don't amplify display dither.
    for(let j=max(0,floor((328-b.top)*s));j<line;j++){
      const y=b.top+j/s;
      for(let i=max(0,floor((1380-b.left)*s));i<min(w,(1910-b.left)*s);i++){
        const x=b.left+i/s, k=(j*w+i)*4;
        const vapor=n(x*0.95,y*1.35), f=n(x*3,y*5), ripple=35*vapor+12*f;
        const a=fall(y-551+ripple,59)*fall(x-1620+0.65*ripple,79);
        const b2=fall(y-491+ripple,43)*fall(x-1507,36);
        const c2=fall(y-528+ripple,49)*fall(x-1750,54);
        const blend=sat((0.50*a+0.23*b2+0.31*c2)*(1+vapor*0.79+f*0.20));
        d[k]=lerp(d[k],225,blend);
        d[k+1]=lerp(d[k+1],232,blend);
        d[k+2]=lerp(d[k+2],226,blend);
      }
    }
    const rim=bank(d,b,w,h,s,n);
    for(let j=max(0,line-floor(30*s));j<h;j++){
      const y=(j-line)/s;
      const dist=sat(y/450);
      for(let i=0;i<w;i++){
        if(j<rim[i])continue;
        const x=b.left+i/s,k=(j*w+i)*4;
        const wave=n(x*0.19,y*4.7)+0.37*n(x*1.2,y*15.4);
        const rx=min(w-1,max(0,i+floor(wave*(5+dist*42)*s)));
        const ry=max(0,min(rim[rx]-1,2*rim[rx]-j-floor(wave*(11+dist*99)*s)));
        const m=(ry*w+rx)*4;
        const light=fall(x-1290,182), glitter=light*max(0,wave-0.4)*180;
        const a=0.82-dist*0.44;
        d[k]=lerp(21,d[m],a*0.94)+glitter;
        d[k+1]=lerp(42,d[m+1],a)+glitter;
        d[k+2]=lerp(38,d[m+2],a)+glitter;
        d[k+3]=255;
      }
    }
    c.putImageData(im,0,0);
  }

  function draw(c,b) {
    const n=relief(), scale=c.getTransform().a;
    const s=max(0.25,min(scale,1.15,2100/(b.bottom-b.top)));
    const w=Math.ceil((b.right-b.left)*s),h=Math.ceil((b.bottom-b.top)*s);
    const tmp=W.makeCanvas(w,h), g=tmp.getContext('2d',{willReadFrequently:true});
    terrain(g,b,w,min(h,Math.ceil((shore+116-b.top)*s)),s,n);
    g.setTransform(s,0,0,s,-b.left*s,-b.top*s);
    canopy(g,b,n);
    falls(g,n);
    reflect(g,b,w,h,s,n);
    c.drawImage(tmp,b.left,b.top,w/s,h/s);
  }
  return { draw };
})();
