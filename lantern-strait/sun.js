'use strict';

// US Naval Observatory solar coordinates, aa.usno.navy.mil/faq/sun_approx.
// UTC plus east longitude gives apparent local solar time. No DST offsets
// or daily timers are needed when the computer wakes up or the clock changes.
function sunHeight(utc,latitude,longitude) {
  const {PI,sin,cos,atan2,asin}=Math;
  const rad=PI/180;
  const days=utc/86400000-10957.5; // days since noon UTC, 1 Jan 2000
  const g=(357.529+.98560028*days)*rad;
  const mean=(280.459+.98564736*days)*rad;
  const lambda=mean+rad*(1.915*sin(g)+.020*sin(2*g));
  const tilt=(23.439-.00000036*days)*rad;
  const ra=atan2(cos(tilt)*sin(lambda),cos(lambda));
  const dec=asin(sin(tilt)*sin(lambda));
  const hour=(days%1)*2*PI+longitude*rad+mean-ra;
  const lat=latitude*rad;
  const height=sin(lat)*sin(dec)+cos(lat)*cos(dec)*cos(hour);
  // The standard apparent horizon includes refraction and the upper limb.
  return asin(Math.max(-1,Math.min(1,height)))/rad+.833;
}

// Locate the last sliver of the painted disc visible between the islands.
// The panorama changes scale with aspect ratio, but the sun stays circular.
function solarHorizon(heights,w,field) {
  const radius=Math.min(77,w*.068);
  let y=0;
  for(let i=0;i<heights.length;i++){
    const x=(i+.5-128-1010)*w/field;
    if(Math.abs(x)<radius)
      y=Math.max(y,211+2*heights[i]+Math.sqrt(radius*radius-x*x));
  }
  return y+1;
}

function sunlight(settings,t,horizon,utc=Date.now()) {
  if(settings.sunmode!=='local') {
    const late=settings.sunmode==='loop' ? .5-.5*Math.cos((t+29)*Math.PI/76) : .32;
    return {late,elevation:399+127*late,night:0};
  }
  const h=sunHeight(utc,settings.latitude,settings.longitude);
  const smooth=v=>{
    const x=Math.min(1,Math.max(0,v));
    return x*x*(3-2*x);
  };
  // Compress the daytime arc to keep the disc framed by the western gate.
  // At h=0 its upper rim touches the skyline. Twilight continues below it.
  const elevation=horizon-(horizon-366)*(1-Math.exp(-Math.max(0,h)/7));
  return {
    elevation,
    late:1-.69*smooth(h/10)-.15*smooth(h/52),
    night:smooth(-h/8)
  };
}
