study('Quicksilver','A floating knot of mercury turns above its reflection as loose droplets drift into orbit.',(ctx,t,wide=false)=>{
  const {sin,cos,sqrt,abs,max,min,exp,PI}=Math, w=960, h=540, a=t*.29;
  const z=new Float32Array(w*380).fill(-500);
  function drop(cx,cy,cz,r){
    for(let y=Math.ceil(cy-r);y<cy+r;y++){
      const rr=r*r-(y-cy)**2, span=sqrt(rr);
      for(let x=Math.ceil(cx-span);x<cx+span;x++){
        const k=x+y*w;
        z[k]=max(z[k],cz+sqrt(max(0,rr-(x-cx)**2)));
      }
    }
  }
  for(let i=0;i<640;i++){
    const u=i*PI/320, x=sin(u)+2*sin(2*u), y=cos(u)-2*cos(2*u);
    const b=.31*sin(a)+.32, d=sin(3*u+a*.28)*57;
    drop((wide?698:645)+54*(x*cos(b)-y*sin(b)),257+29*(x*sin(b)+y*cos(b))+5*sin(a),
         d,21+6*sin(3*u+a)+3*cos(5*u-a));
  }
  for(const [x,y,r] of [[165,303,6],[202,292,13],[268,254,29],[316,227,7],[387,209,4],
                         [446,225,10],[406,311,5],[800,174,9],[852,235,18],[879,265,4]]){
    drop(x+11*sin(a+x),y+17*cos(a+x*.08),0,r);
  }
  const frame=ctx.createImageData(w,h), p=frame.data, floor=366;
  function paint(k,v){
    p[k*4]=v*.985; p[k*4+1]=v; p[k*4+2]=v*1.018+2; p[k*4+3]=255;
  }
  function slope(k,s){
    const l=z[k-s],r=z[k+s],m=z[k];
    if(abs(m-l)>14)return m-r;
    if(abs(m-r)>14)return l-m;
    return (l-r)*.5;
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const k=x+y*w, f=y-floor, dx=(x-622)/490;
    let v=54+147*exp(-dx*dx-((y-287)/228)**2);
    v-=82*exp(-((x-644)**2)/20400-f*f/230);
    if(f>=0){
      v-=49*(1-exp(-f/110));
      const src=(floor-1-Math.round(f*1.55+sin(f*.55+a)*f*.038))*w+x;
      if(z[src]>-500)v+=(p[4*src+1]-v)*.47*exp(-f/67);
    }else if(z[k]>-500){
      const nx=slope(k,1), ny=slope(k,w), s=2/(1+nx*nx+ny*ny);
      const X=nx*s,Y=ny*s,Z=s-1;
      const q=Y+.21*X+.09*sin(4*X+a)+.12*Z;
      v=q<0?95-143*q:24+129*q*q;
      v+=104*exp(-((q+.21)**2)/.013)+116*exp(-((q-.66)**2)/.022);
      if(abs(q+.4)<.085&&X<.55)v=255;
      if(abs(X+.72+.2*Y)<.067&&Y<.3)v=252;
      if(abs(X-.78-.12*Y)<.14&&Z>-.4)v*=.19;
      if(abs(X-.92)<.021)v=255;
      v+=65*(1-sqrt(s*.5))**3;
      v*=.93+.07*min(1,max(-1,(z[k]+20)/25));
    }
    paint(k,v+((x*317+y*191+x*y*13)%113)/42-1.3);
  }
  ctx.putImageData(frame,0,0);
});
