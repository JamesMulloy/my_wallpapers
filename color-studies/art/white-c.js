study('Concha', 'Scalloped sheets of white nacre curl into a milky spiral, edged in rose and ice blue.', (ctx,t)=>{
  const w=960, h=540, frame=ctx.createImageData(w,h), pixels=frame.data;
  const {sin,cos,exp,sqrt,atan2,log,PI,floor}=Math;
  const tau=2*PI, phase=.13*sin(t*.32);
  const bell=x=>exp(-x*x);
  const wrap=x=>x-floor(x);
  let seed=73;
  for(let y=0,i=0;y<h;y++) for(let x=0;x<w;x++){
    const dx=x-609, dy=y-245;
    const u=.73*dx-.36*dy, v=.38*dx+1.05*dy;
    const r=sqrt(u*u+v*v+.001);
    const a=atan2(v,u), l=log(1+r/18);
    const b=a+.56*l+phase;
    const flute=sin(5*b+.54*sin(3*a-l))+.37*sin(9*b+.8*l);
    const curl=.29*sin(2*a+l)+.15*cos(3*b)+.102*flute;
    const s=2.12*l-a/tau+curl+.018*sin(15*b-l)+.006*sin(27*b);
    const f=wrap(s);
    const edge=1-f;

    // Light pools on the rolled lip and falls away under the next sheet.
    const face=.5+.5*cos(a+2.2+.63*sin(3*b)+.42*flute+phase);
    const shade=(.63+.49*(1-face))*(65*exp(-f*12)+22*exp(-f*3.8));
    const roll=12*bell((edge-.115)/.09)+19*bell((edge-.028)/.024);
    const rim=14*bell((edge-.008)/.006)-9*bell((edge-.058)/.012);
    const hollow=13*bell((f-.36)/.24)*(.5+.5*sin(4*b+f*3));
    let light=240+9*face+roll+rim-shade-hollow;

    // Growth bands follow the spiral. Fine radial fibres cross the bands.
    const vein=65*b+3*sin(7*b)+4*f+sin(13*b-3*f);
    const band=tau*(s*17+.24*sin(6*b+2*f)+.06*sin(vein));
    light+=(1.25*cos(band)+.65*cos(2*band)+.46*sin(5*band))*(.4+edge);
    light+=(sin(vein)+.6*cos(vein*3)+.42*sin(vein*7))*(1.1+.8*flute);
    const glow=sin(3*b+5*f+1.7*l+phase);
    const film=sin(9*f+2*a+1.2*flute+.65*sin(4*b));
    const warm=6*glow+3*film+8*bell((edge-.07)/.055)*cos(4*b);
    const blue=shade*.135+4*cos(4*b-3*f);
    let red=light+warm-blue;
    let green=light+.8-2.7*film;
    let indigo=light+3-warm*.8+blue;

    // A softly reflected pearl at the throat.
    const d=sqrt((u+1)**2+(v-1)**2);
    if(d<28){
      const k=Math.min(1,Math.max(0,(15-d)*.8));
      const shadow=43*bell((d-15)/5);
      const glint=bell((u+5)/5)*bell((v+6)/4);
      const pearl=243-.8*v-.37*u-38*(d/15)**3+32*glint+23*bell((d-13)/2);
      red=(red-shadow)*(1-k)+(pearl+4)*k;
      green=(green-shadow)*(1-k)+pearl*k;
      indigo=(indigo-shadow*.84)*(1-k)+(pearl+6)*k;
    }
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const grain=(seed/4294967296-.5)*3;
    pixels[i++]=red+grain;
    pixels[i++]=green+grain;
    pixels[i++]=indigo+grain;
    pixels[i++]=255;
  }
  ctx.putImageData(frame,0,0);
});
