'use strict';

// Painted at double resolution. The keel meets the water at (400,638).
function paintJunk() {
  const {canvas,g,rect,gradient,draw,line,ellipse,halo,range:R,pick,rnd,grain}=painter(1600,1360,4581);
  g.scale(2,2);
  const ink='#090f1c', wood='#28151b', bronze='#9c5024', gold='#ffbe53';
  function cord(x,y,u,v,sag,width=1.2,c=ink) {
    draw('M'+[x,y]+'q'+[(u-x)*.5,(v-y)*.5+sag,u-x,v-y],null,c,width);
  }
  const mast=[[175,226,205],[354,45,359],[562,183,543]];
  // Standing rigging, pulley blocks and spars.
  for(const [x,y,b] of mast) {
    for(const [sx,sy] of [[-110,536],[82,541],[-60,572]]) cord(x,y+25,b+sx,sy,13,1.35);
    draw([x-3,y,x+3,y,b+6,566,b-7,566],ink);
    line(x-3,y,b-6,519,bronze,1.7);
    for(let j=y+9;j<538;j+=31)rect(x+(b-x)*(j-y)/(559-y)-6,j,12,3,wood);
    ellipse(x,y,4.3,5,bronze);
    ellipse(x-1,y-2,3,2,gold);
  }
  cord(35,491,175,237,22,2);
  cord(93,549,354,53,30);
  cord(354,54,562,219,61,1.4);
  cord(354,54,663,498,24,1);
  cord(175,231,354,57,54);
  cord(562,188,711,490,14,1.4);
  // A fan of bamboo battens defines each inflated bay of the silk.
  // Separate convex edges leave a scalloped leech between the spars.
  function sail(rows,mx,my,foot,shade) {
    for(let i=rows.length-2;i>=0;i--){
      const [x,y,u,v]=rows[i],[a,b,c,d]=rows[i+1];
      const path='M'+[x,y]+' Q'+[(x+u)*.5,(y+v)*.5+8,u,v]+
        ' Q'+[Math.max(u,c)+6,(v+d)*.5,c,d]+' Q'+[(a+c)*.5,(b+d)*.5+9,a,b]+
        ' Q'+[Math.min(x,a)-9,(y+b)*.5,x,y]+'Z';
      const mid=(x+u)*.5;
      const cloth=gradient(x,0,u,0,...(shade?
        ['#ff9328','#e94712','#bf2111','#6e0f19','#340e1a']:
        ['#ffce51','#ff6920','#e33010','#af1212','#680d18']));
      const panel=draw(path,cloth,wood,1.7);
      g.save();g.clip(panel);
      const slope=(v-y)/(u-x),nx=-slope*(b-y)/(1+slope*slope);
      const ny=(b-y)/(1+slope*slope);
      rect(0,0,800,600,gradient(mid,(y+v)*.5,mid+nx,(y+v)*.5+ny,
        '#26051cbb','#3605130d','#ff9c191e','#ffb91926','#65041370'));
      for(let j=0;j<17;j++) {
        const k=j/17;
        line(x+(u-x)*k,y+(v-y)*k,a+(c-a)*k,b+(d-b)*k+6,j%3?'#5c07251b':'#4d0b2254',j%3?.85:1.35);
      }
      // Brush-like streaks from weather, folds and repaired seams.
      for(let j=0;j<115;j++){
        const k=rnd(), px=x+(u-x)*k, py=y+(v-y)*k+R(0,1.28)*(b-y);
        const l=R(-71,58);
        draw([px,py,px+l,py+l*slope+R(-4,3),px,py+R(1,6)],pick(['#4e001313','#fcc32814','#78021d12']));
      }
      halo(x+17,y+28,115,103,'#ff6e12',.37);
      g.restore();
    }
    for(const [x,y,u,v] of rows) {
      cord(x-4,y,u+6,v,8,3.6,'#370f16');
      cord(x-5,y-1,u+5,v-1,8,1,'#ec7e25');
      line(x-4,y-2,x-2,y+2,gold,2);
      ellipse(u+5,v,3,2,ink);
    }
    const [x,y,u,v]=rows[0];
    line(x-6,y-4,u+12,v+1,ink,5);
    line(x-7,y-5,u+12,v-1,'#d46a2a',1.4);
    const last=rows[rows.length-1];
    const boom=last[3];
    cord(last[0]-6,last[1]+1,last[2]+8,boom+2,7,5,ink);
    line(mx,my+17,foot,boom+8,'#361624d6',5);
    line(mx-2,my+16,foot-2,boom+8,'#ff8410ad',1.6);
    for(let i=1;i<rows.length;i++){
      const r=rows[i];
      cord(r[2]+4,r[3],last[2]-2,boom+34,2+i,1.1,'#271831cb');
    }
    line(last[2],boom+34,foot-5,558,ink,2);
  }
  sail([[546,260,625,223],[533,300,654,267],[527,338,664,309],[519,376,675,356],
    [505,414,677,396],[495,442,647,442]],562,183,543,true);
  sail([[136,281,196,251],[117,315,221,287],[105,354,239,330],[100,397,251,383],
    [104,435,248,435],[117,467,235,483]],175,226,201,false);
  sail([[268,144,410,79],[246,192,461,128],[235,238,487,183],[228,285,500,241],
    [226,332,501,304],[236,379,491,368],[250,420,466,428],[271,457,431,479]],354,45,357,false);
  for(const [x,y,b] of mast) {
    cord(x+2,y,b-31,539,28,1.6);
    cord(x,y+21,b-31,548,17,.95,'#241222cc');
    line(b-4,471,b-5,554,bronze,1.6);
    for(let j=494;j<541;j+=6)rect(b-7,j,13,1.6,bronze);
  }
  // Foredeck, high stern and carved sheer strakes.
  const hull=draw('M53 497 Q108 530 209 551 Q406 582 614 523 L728 468 L699 566 L632 641 L195 645 Q103 610 53 497Z',
    gradient(0,502,0,645,'#7e361a','#39131b','#190f1b','#060e18'),ink,5);
  g.save();g.clip(hull);
  for(let i=0;i<18;i++) {
    const y=538+i*7;
    draw('M69 '+(y-20)+' Q357 '+(y+99)+' 722 '+(y-47),null,i%4?'#050917':'#78341e',i%4?2:3.5);
  }
  for(let i=0;i<94;i++){
    const x=R(74,690);
    line(x,512,x-12,645,'#0205135a',R(.8,4));
  }
  g.restore();
  draw('M47 492 Q305 636 657 503 L741 462',null,ink,13);
  draw('M47 489 Q305 633 657 500 L741 459',null,'#d88231',3);
  draw('M70 518 Q332 651 694 510',null,'#803021',5);
  draw('M85 530 Q332 656 713 507',null,gold,1.4);
  draw('M134 595 Q292 653 659 607 L632 648 H193Z','#090f18');
  // An eye on the port bow and iron anchor.
  ellipse(123,553,13,10,ink);ellipse(122,552,10,7,'#e59337');ellipse(119,552,5,6,ink);
  cord(209,563,183,610,1,4);
  draw('M171 596 Q175 621 201 608 M186 572 L216 587',null,ink,4);
  // Wheelhouse and raised aft platform.
  for(const [x,y,w,h] of [[377,493,159,63],[457,460,105,49],[565,477,81,45]]) {
    rect(x,y,w,h,ink);
    if(y===493)rect(x+2,y+h-1,w-4,19,ink);
    rect(x+4,y+4,w-8,h-8,'#52211c');
    for(let j=9;j<w-12;j+=15) {
      rect(x+j,y+8,11,h*.51,pick(['#ffbd44','#ff832b','#ffda61','#cf5018']));
      rect(x+j+5,y+7,1.2,h*.55,wood);
      rect(x+j,y+h*.34,11,1.4,wood);
    }
    draw('M'+[x-12,y-8]+'q'+[w*.55,10,w+24,-3]+'l-11 13h-'+w+'Z',ink);
    line(x-11,y-8,x+w+9,y-11,'#ad512a',1.4);
    line(x+1,y+h-6,x+w-2,y+h-6,bronze,2);
    halo(x+w*.53,y+13,w*.75,43,'#fb5509',.22);
  }
  for(let i=0;i<27;i++) {
    const x=108+i*23, y=559-((x-340)**2)*.00057;
    line(x,y+2,x,y-20,ink,3);
    if(i<26)line(x,y-18,x+23,541-((x-317)**2)*.00057,ink,2);
  }
  // Watchkeeper at the bow.
  line(276,535,273,568,ink,5);line(286,535,292,569,ink,5);
  draw('M266 544 L272 514 L269 505 L276 493 L285 495 L290 517 L303 543Z',ink);
  ellipse(278,488,6,7,ink);
  draw([262,488,278,479,295,490],ink);
  line(280,501,259,511,ink,4);
  line(253,472,268,554,ink,2.6);
  line(246,478,260,478,ink,2);
  draw('M284 497 Q305 500 318 489 Q310 505 285 501Z','#c53115');
  // Steering oar, bow spar and rigging lashings.
  draw([649,536,652,531,745,643,733,662,706,612],ink);
  line(23,479,162,550,ink,6);
  line(21,476,160,545,bronze,2);
  line(28,478,106,567,ink,2);
  line(689,515,702,405,ink,4);
  cord(702,406,552,376,68,1.6);
  line(552,376,557,376,ink,2);
  cord(700,424,552,436,45,1.3);
  cord(78,500,200,468,41,1.3);
  function lantern(x,y,s) {
    line(x,y-18*s,x,y-5*s,ink,1.5);
    ellipse(x,y,6*s,9*s,'#ff5b0e');
    ellipse(x,y,4*s,8*s,'#ffe970');
    rect(x-4*s,y-9*s,8*s,2*s,wood);rect(x-4*s,y+8*s,8*s,2*s,wood);
    line(x,y+10*s,x,y+16*s,'#ec4d14',2);
    halo(x,y,36*s,37*s,'#ff6208',.71);
    halo(x,y,14*s,16*s,'#ffb00b',.82);
  }
  for(const p of [[47,508,1.24],[249,494,.83],[380,502,.83],[531,506,.85],[648,485,1.12],
      [693,441,1.32],[614,463,.65],[584,457,.54],[664,460,.6],[133,517,.75],[163,508,.65]])lantern(...p);
  grain(9);
  return canvas;
}
