study('Rose Bias', 'Deep rose charmeuse gathers into a twist as a soft light slips along the weave.', (ctx,t,wide=false,viewport=null)=>{
  const w=viewport?.width??960, h=viewport?.height??540, frame=ctx?.createImageData(w,h), p=frame?.data;
  const profile=viewport?.profile;
  const scale=w/960, origin=viewport?.top??0;
  const {sin,cos,exp,min,max,sqrt}=Math, bell=x=>exp(-x*x);
  // Heights of the turned edges, then the breadth and position of the softbox reflection.
  const folds=[
    [-32, -90,-171,-118,-36, -85,-170,155, .75],
    [102,  42, -61, -92, 17,  45, -70, 92, .19],
    [179, 136,  38,  10, 66, -55,-151, 56, .35],
    [238, 246, 171,  91, 72, -27,-126,122, .79],
    [434, 321, 230, 202, 95,  16,  81, 66, .51],
    [514, 427, 273, 212,184, 182, 117,136, .23],
    [647, 466, 363, 266,313, 231, 153, 58, .68],
    [690, 613, 495, 344,354, 328, 197,154, .58],
    [732, 712, 643, 525,443, 364, 364, 82, .92],
    [864, 735, 644, 610,569, 441, 409,112, .77]
  ];
  const light=profile?null:new Float32Array(h), silk=profile?null:new Float32Array(h);
  let seed=913;
  for(let x=0;x<w;x++){
    const u=x/(profile?w-1:w), j=min(5,Math.floor(u*6)), f=u*6-j;
    if(!profile){light.fill(.28); silk.fill(0);}
    for(let k=0;k<folds.length;k++){
      const a=folds[k], b=a[j], c=a[j+1];
      const m=j?(c-a[j-1])/2:c-b, n=j<5?(a[j+2]-b)/2:c-b;
      const d=3*(c-b)-2*m-n, e=2*(b-c)+m+n;
      const phase=5*u+1.72*k-.36*t, pull=sin(phase);
      const edge=b+f*(m+f*(d+f*e))+12*pull+3*sin(13*u+k+.31*t);
      const slope=(m+f*(2*d+3*f*e))/160+.047*cos(phase);
      const twist=cos(7*u+k*2.4+.24*t);
      const width=a[7]*(.81+.33*twist)*sqrt(1+slope*slope);
      const shine=bell((u-a[8]-.117*sin(.34*t+k))/.19);
      const glimmer=bell((u-.5-.57*sin(.24*t+k*.12))/.042);
      const beam=.19+.85*shine+.23*bell((slope+.43)/.24)+.22*glimmer;
      const roll=.19+.27*(1+sin(6*u+2.9*k+.28*t));
      const tight=.044+.105*(1+twist);
      if(profile){
        const i=(2*k*w+x)*4;
        profile[i]=edge;profile[i+1]=width;profile[i+2]=pull;profile[i+3]=shine;
        profile[i+4*w]=beam;profile[i+4*w+1]=roll;profile[i+4*w+2]=tight;
        continue;
      }
      for(let y=max(0,Math.floor((edge-width*1.4-origin)*scale));y<h;y++){
        const dy=y/scale+origin-edge;
        const v=dy/width;
        if(v<0){
          light[y]*=1-(.76+.15*pull)*exp(v*4.8);
          continue;
        }
        const lobe=(v-roll)/tight;
        const diffuse=(.37+.11*pull+.22*shine)*bell((v-.65)/1.16);
        const spec=beam*(.35*bell(lobe*.42)+.29*bell(lobe)+.14*bell(lobe*2.9));
        const lip=(.1+.16*shine)*exp(-v*33);
        const bounce=.17*bell((v-1.68-.38*pull)/.49);
        const mix=min(1,(dy*scale+.3)*.87);
        light[y]+=mix*(.094+diffuse+spec+lip+bounce-.26*exp(-v*6)-light[y]);
        silk[y]=sin(171*v+8*u)+.65*cos(257*v-18*u)+.7*sin(2.58*x+6*v);
      }
    }
    if(profile)continue;
    for(let y=0,i=x*4;y<h;y++,i+=w*4){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const l=max(0,light[y]-.115*((u-.51)**2+((y/scale+origin)/540-.43)**2));
      const glint=max(0,l-.72), grain=(silk[y]*2+(seed/4294967296-.5)*9)*(.36+l);
      p[i]=43+356*l-134*l*l+grain;
      p[i+1]=2+31*l+87*l*l+51*glint+grain;
      p[i+2]=28+128*l+21*l*l+18*glint+grain;
      p[i+3]=255;
    }
  }
  if(frame)ctx.putImageData(frame,0,0);
});
