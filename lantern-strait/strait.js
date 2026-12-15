'use strict';

// Panorama in painting coordinates. The extra 128 px on each side and
// 96 px at the top are camera travel, outside the normal 3840 x 1080 view.
function paintStrait() {
  const {canvas,g,rnd,range:R,pick,rect,gradient,draw,line,ellipse,halo:light,grain}=painter(4096,896,42715);
  const {sin,cos,abs,max,min,pow}=Math;
  g.translate(128,96);
  const sea=686;
  const skyline=new Uint16Array(4096).fill(sea);
  function halo(x,y,w,h,c,opacity) {
    g.save();
    g.beginPath();g.rect(-128,-96,4096,sea+96);g.clip();
    light(x,y,w,h,c,opacity*(x<1700?.275:.61));
    g.restore();
  }

  // Distant islands dissolve into the light. Recursively split the ridges
  // rather than repeating the outlines or stretching a height map.
  function crags(out,x,y,u,v,rough) {
    const d=Math.hypot(u-x,v-y);
    if(d<3) {out.push(u,v);return;}
    const r=rough*R(-1,1), a=(x+u)*.5+r*(v-y), b=(y+v)*.5+r*(x-u);
    crags(out,x,y,a,b,rough);crags(out,a,b,u,v,rough);
  }
  function contour(points,r=.12) {
    const out=points.slice(0,2);
    for(let i=2;i<points.length;i+=2)
      crags(out,points[i-2],points[i-1],points[i],points[i+1],r);
    return out;
  }
  function island(x,b,w,h,c,fog) {
    const ridge=[x-w,b,x-w*.7,b-h*.18,x-w*.44,b-h*.31,x-w*.35,b-h*.74,
      x-w*.24,b-h*.88,x-w*.22,b-h*.97,x+w*.04,b-h,x+w*.18,b-h*.9,
      x+w*.23,b-h*.64,x+w*.48,b-h*.47,x+w*.55,b-h*.23,x+w,b];
    const shape=contour(ridge,.156);
    const path=draw(shape,gradient(0,b-h,0,b,c,c,fog));
    // Keep the skyline for the moving sun, independent of the haze color.
    for(let j=2;j<shape.length;j+=2){
      const a=shape[j-2],z=shape[j];
      for(let i=Math.ceil(min(a,z));i<max(a,z);i++){
        if(i< -128 || i>=3968)continue;
        const v=shape[j-1]+(shape[j+1]-shape[j-1])*(i-a)/(z-a);
        skyline[i+128]=min(skyline[i+128],v);
      }
    }
    g.save();g.clip(path);
    for(let k=0;k<w*.45;k++) {
      const a=x+R(-.6,.6)*w;
      rect(a,b-h,R(.35,6),R(.22,.94)*h,pick(['#f1ffed14','#0121380a','#08123710']));
    }
    g.restore();
  }
  const sky=gradient(0,-96,0,sea,'#277397','#5c98af','#f7b876','#f27f49');
  rect(-128,-96,4096,sea+96,sky);
  for(let i=0;i<44;i++){
    const x=R(0,2150),y=R(160,600),w=R(24,520);
    for(let j=0;j<26;j++) {
      const a=x+w*R(-.5,.5),b=y+(a-x)*.046+R(-8,8);
      draw([a,b,a+w*.6,b+R(1,16),a+w*.22,b+R(0,16)],pick(['#fff6cc24','#fb99651a','#fff5d415']));
    }
  }
  halo(993,364,697,620,'#ffd975',.57);
  for(let i=0;i<44;i++) {
    const x=R(757,1136), y=R(418,453);
    draw([x,y,x+R(102,379),y-4,x+R(53,130),y+R(2,7)],'#ffd67842');
  }
  for(let i=0;i<23;i++) island(R(200,1850),sea,R(100,250),R(30,172),'#c58465','#ffcb8b');
  for(const [x,w,h] of [[712,162,214],[1322,170,240],[1233,142,139],[1087,69,62],[622,250,335]])
    island(x,sea,w,h,'#826373','#ffbe79');
  halo(988,507,397,385,'#ffbc47',.36);
  halo(965,648,630,92,'#ffb454',.68);

  // Eastern vault. Much of its height is hidden in luminous sea mist.
  rect(1800,-96,2240,sea+96,gradient(0,-90,0,sea,'#092139','#156787','#42bac5','#9fe4d4'));
  for(let i=0;i<21;i++) island(R(1820,3890),sea,R(140,390),R(94,481),'#207493','#6cc9cb');
  halo(2670,496,635,453,'#3be7ec',.57);
  halo(2920,110,327,660,'#95faff',.46);

  // A section through columnar basalt. Broken caps, vertical prism faces,
  // fine cracks, reflected water light, then the grazed edge of each ledge.
  function rock(points,base,shade,rim,dir,stride,rough=.10) {
    const coords=contour(points,rough);
    const path=draw(coords,base);
    let l=4096,r=-128,t=800,b=-96;
    for(let n=0;n<coords.length;n+=2) {
      l=min(l,coords[n]);r=max(r,coords[n]);t=min(t,coords[n+1]);b=max(b,coords[n+1]);
    }
    g.save();g.clip(path);
    const lean=R(-.14,.14);
    g.transform(1,0,-lean,1,340*lean,0);
    for(let x=l-180;x<r+180;) {
      const w=R(.28,1.5)*stride, h=R(.23,1)*stride;
      const side=dir>0?x+w:x, q=side-dir*w*R(.18,.62);
      const intensity=rnd()**2;
      const tint=rnd()<.51?shade:rim;
      g.globalAlpha=R(.08,.44);
      rect(x,t,w+.8,b-t,tint);
      g.globalAlpha=.15+intensity*.58;
      rect(q,t,side-q,b-t,rim);
      g.globalAlpha=R(.22,.89);
      rect(side,t,R(.3,1.7),b-t,shade);
      for(let y=t-h;y<b;) {
        const j=R(h*.42,h*3.6), k=R(-.3,.3)*w;
        const edge=[x,y,q,y+k*.48,side,y+k];
        g.globalAlpha=R(.14,.55);
        draw([x,y,q,y+k*.48,side,y+k,side,y+j,q,y+j+k,x,y+j],pick([shade,base,base,rim]));
        g.globalAlpha=R(.2,.7);
        draw(edge,null,shade,R(.4,2.5));
        draw([q,y+k*.48,side,y+k,side-dir*R(0,6),y+k+j*R(.1,.97)],shade);
        if(rnd()<.52)draw([x,y,q,y+k*.48,x+w*.35,y+j*.14],rim);
        for(let f=0;f<5;f++) {
          const a=x+w*rnd(),v=y+j*rnd();
          line(a,v,a+R(-1,1),v+j*rnd()*.78,pick([shade,rim,shade]),R(.35,1.52));
        }
        y+=j;
      }
      x+=w;
    }
    g.restore();
    g.save();g.clip(path);
    g.globalAlpha=.48;draw(path,null,rim,3.7);
    g.globalAlpha=.62;draw(path,null,shade,1);
    g.restore();
    return path;
  }

  const basalt=(pts,type,dir,w,r)=>rock(pts,...type,dir,w,r);
  const dusk=['#394058','#19213d','#bd7454'];
  const far=['#184962','#0f334e','#40869a'];
  const mid=['#0c3045','#071c30','#20617c'];
  const dark=['#071b2b','#030d1c','#123950'];
  const near=['#040f1e','#010712','#0d2638'];
  const stack=(x,b,w,h,type,dir)=>{
    basalt([x-w,b,x-w*.7,b-h*.12,x-w*.56,b-h*.49,x-w*.38,b-h*.56,
      x-w*.31,b-h*.88,x-w*.18,b-h,x+w*.18,b-h*.96,x+w*.3,b-h*.7,
      x+w*.33,b-h*.43,x+w*.71,b-h*.19,x+w,b],type,dir,16);
  };
  // Roof silhouettes, gold leaf ridge tiles and lanterns. A narrow chain
  // bridge joins the signal station to the descending steps on the left.
  function shrine(x,y,s,n) {
    g.save();g.translate(x,y);g.scale(s,s);
    const ink='#11192b', tile='#392638';
    for(let k=0;k<n;k++){
      const w=51-k*3, top=k===n-1;
      rect(-w*.66,-28,w*1.32,29,ink);
      rect(-w*.5,-22,w,17,'#73352e');
      for(let j=-3;j<=3;j++){
        rect(j*w*.144-2,-19,5,11,pick(['#ffa03b','#e36d24','#ffdb7e']));
        rect(j*w*.144-3,-19,.9,11,ink);
      }
      rect(-w*.72,-5,w*1.44,5,ink);
      rect(-w*.68,-5,w*1.36,1,'#d5622d');
      for(const sign of [-1,1]) {
        rect(sign*w*.54,-27,3,23,'#672629');
        line(sign*w*.83,-29,sign*w*.59,-9,ink,2);
        line(sign*w*.93,-34,sign*w*.93,-18,ink,1);
        ellipse(sign*w*.93,-17,2.1,3.6,'#ff993e');
      }
      const peak=top?-67:-48;
      const roof='M'+[-w-3,-39]+' Q'+[-w*.56,-28,0,peak]+' Q'+[w*.56,-28,w+3,-39]+' L'+[w-11,-27,0,-23,-w+11,-27]+'Z';
      draw(roof,tile,ink,2);
      for(let i=-7;i<=7;i++) line(i*1.4,peak+6,i*w*.112,-28,'#1b1728',1.4);
      draw('M'+[-w-6,-42]+' Q'+[-w,-24,0,-28]+' Q'+[w,-24,w+6,-42],null,ink,4);
      line(0,peak,w*.69,-37,'#ff9c52',1.8);
      if(top) {
        line(0,-110,0,-54,ink,2);
        for(let i=0;i<5;i++) ellipse(0,-70-i*5,6-i,2.3,ink);
        draw([0,-105,21,-100,10,-99,0,-96],'#c04524');
      }
      light(0,-13,w,30,'#ff5e13',.28);
      g.translate(0,-39);
    }
    g.restore();
  }
  function bridge(x,y,u,v,sag) {
    let a=x,b=y;
    for(let i=1;i<=60;i++){
      const k=i/60, p=x+(u-x)*k, q=y+(v-y)*k+4*sag*k*(1-k);
      line(a,b,p,q,'#101624',4);
      line(a,b-11,p,q-11,'#261933',1.5);
      if(i%2===0) line(p,q+2,p,q-11,'#251b29',1.3);
      if(i%9===0){
        line(p,q,p,q-21,'#1d1428',2);
        light(p,q-21,19,20,'#ff6010',.8);
        ellipse(p,q-21,1.7,2.8,'#ffe089');
      }
      a=p;b=q;
    }
  }
  stack(1361,sea,251,323,dusk,-1);
  stack(1256,sea,110,187,dusk,-1);
  stack(604,sea,237,355,dusk,1);
  halo(955,658,793,250,'#ffb966',.8);
  halo(912,448,671,509,'#fff5bb',.16);
  basalt([1640,-108,2378,-108,2343,57,2423,145,2420,294,2483,336,2491,505,2590,567,2650,686,1560,686],far,1,31);
  basalt([3060,-100,4000,-100,4000,686,2960,686,2986,587,3107,524,3143,310,3088,225],far,-1,35);
  stack(2495,686,190,287,far,-1);
  stack(2990,686,98,210,far,1);
  halo(2765,544,712,486,'#3bcbe0',.5);
  halo(2706,669,782,201,'#6cffee',.68);

  // Outer arch behind the nearest buttresses.
  basalt([-152,-120,928,-120,909,75,806,152,785,241,702,305,670,427,577,491,
    553,627,761,690,-152,690],mid,1,36);
  basalt([1052,-120,2280,-120,2159,113,2174,198,2033,362,2055,618,2158,689,
    1307,689,1366,552,1431,488,1413,344,1292,233,1257,156,1158,124],mid,-1,37);
  halo(884,355,623,600,'#ffa84b',.48);
  halo(1260,536,395,420,'#ed7139',.29);
  // A shelf between the arches recedes toward the blue opening.
  basalt([1738,-123,2470,-123,2384,53,2294,95,2250,233,2281,369,2168,487,2119,647,2366,697,1738,697],mid,1,30);
  basalt([3097,-127,4000,-127,4000,703,2976,703,3053,591,3198,539,3284,315,3255,201,3124,113],mid,-1,32);
  halo(2898,269,625,769,'#25afcc',.32);
  halo(2618,652,870,207,'#74efe4',.42);

  // Fractured ceiling and dark arch in front.
  basalt([-150,-128,1680,-128,1844,198,1581,308,1396,179,1195,91,1048,74,
     857,167,665,283,526,399,389,692,-150,705],dark,1,42);
  basalt([1321,-120,2582,-120,2405,7,2204,64,2117,178,2112,373,2008,512,1965,642,
    2242,714,1337,714,1457,578,1480,467,1553,405,1494,269,1370,206],dark,-1,51);
  basalt([2220,-122,2894,-122,2833,0,2696,57,2491,72,2268,173,2027,348,1978,10],dark,1,41);
  basalt([2996,-124,4000,-124,4000,711,3109,711,3308,558,3379,318,3327,161,3123,75],dark,-1,45);
  halo(998,250,775,521,'#ffa647',.34);
  halo(838,621,712,192,'#ff7a27',.28);
  halo(2755,602,745,267,'#42d6df',.2);

  // The monastery occupies a spur at the mouth of the west arch.
  basalt([571,693,597,585,659,552,671,493,768,490,776,522,803,533,808,638,874,693],
    ['#24223a','#11162a','#895142'],1,18,.085);
  draw([662,490,778,490,778,502,669,508],'#241a2b');
  rect(661,487,121,6,'#0f1625');
  shrine(724,489,.96,4);
  shrine(777,532,.48,1);
  bridge(202,437,679,485,86);
  bridge(1300,550,1655,447,76);
  draw([1257,553,1319,553,1350,591,1364,679,1240,680,1263,602],
    gradient(1257,0,1350,0,'#853d2c','#1e1c33','#0a1427'));
  for(let j=0;j<14;j++)rect(1261+j*4,558+j%4,2,56+(j*17)%45,'#120f2566');
  shrine(1287,555,.48,2);
  halo(939,579,470,278,'#ff972f',.36);

  // Broken ledges and talus give the channel its irregular waterline.
  for(const [x,b,w,h] of [[384,708,445,162],[569,703,186,90],[1384,704,123,103],
    [1533,715,220,208],[1765,728,372,241],[2003,718,243,153],[2206,702,167,77],
    [3336,715,268,191],[3173,705,88,52],[3550,731,444,250]]) {
    stack(x,b,w,h,dark,x<960||x>1870&&x<2520?1:-1);
  }
  for(const [x,b,w] of [[275,733,372],[1739,738,263],[3678,744,442]]) {
    for(let i=0;i<29;i++) {
      const a=x+R(-w,w), y=b-R(0,48);
      const size=R(11,109)*(1-.78*abs(a-x)/w);
      basalt([a-size,y,a-size*.6,y-size*.38,a+size*.08,y-size*.72,a+size*.62,y-size*.54,a+size,y],
        near,a<x?1:-1,17,.14);
    }
  }
  basalt([-150,-126,640,-126,474,144,412,371,280,521,245,631,425,752,-150,752],near,1,56);
  basalt([3378,-125,4020,-125,4020,761,3481,761,3522,602,3650,452,3587,237],near,-1,68);
  // Sparse inhabited terraces cut into the rock.
  for(const [x,y,n,s] of [[393,581,7,.36],[497,614,7,.29],[1327,583,6,.34],
                         [1575,484,9,.3],[1665,452,5,.28],[3266,576,8,.28],[3380,539,5,.36]]) {
    const end=x+n*26*s;
    const ledge=draw([x-12,y,end+5,y+5,end+9,y+32,end-10,y+34,end-13,y+49,
      x+23,y+66,x+9,y+58,x+4,y+36,x-8,y+30],gradient(x,y,end,y+7,'#0b1627','#151a2b','#081323'));
    g.save();g.clip(ledge);
    for(let k=0;k<13;k++) {
      const a=x+k*6-9;
      rect(a,y+4,3,11+(k*13)%39,'#27354b66');
      line(a,y+9,a+17,y+47,'#050919',2);
    }
    g.restore();
    for(let j=0;j<n;j++) {
      const a=x+j*26*s, b=y+Math.round(j/3)*6;
      rect(a-10,b,25,R(3,12),'#091420');
      shrine(a,b,s*R(.32,.83),rnd()<.24?2:1);
    }
    light(x+n*11*s,y,98,43,'#fb6018',.32);
  }
  // Crooked wind-pines along the outer shelves. Keep their scale small
  // compared with the main tower.
  function pine(x,y,h,sign) {
    const ink='#0b1724';
    const px=x-sign*h*.12, py=y-h*.45;
    line(x,y,px,py,ink,h*.098);
    line(px,py,x+sign*h*.17,y-h*.94,ink,h*.06);
    for(let j=0;j<7;j++) {
      const k=j/7, a=px+sign*h*k*.28, b=py-k*h*.52;
      const d=h*(.21+.33*rnd())*(j%2?-1:1)*(1-k);
      line(a,b,a+d,b-.11*h,ink,1.6);
      for(let i=0;i<41;i++){
        const v=a+d+R(-.19,.19)*h, u=b+R(-.16,-.06)*h;
        ellipse(v,u,h*R(.025,.11),h*R(.012,.049),pick([ink,ink,'#1c2330']));
      }
    }
  }
  for(const tree of [[662,508,34,1],[688,493,47,1],[792,544,25,-1],[802,606,41,-1],
    [1264,565,22,1],[1316,558,29,-1],[1316,607,33,-1],[583,624,25,1]]) pine(...tree);
  grain(4.8);
  return {canvas,skyline};
}
