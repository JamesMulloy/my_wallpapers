study('The Cinder Fleet', 'Three survey ships coast into the copper rings of a sunlit giant.', (ctx,t,wide=false)=>{
  const c=ctx, {PI,sin,cos}=Math;
  let seed=451;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const ramp=(g,...colors)=>{
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
    return g;
  };
  const disc=(x,y,r,color)=>{
    c.fillStyle=color; c.beginPath(); c.arc(x,y,r,0,2*PI); c.fill();
  };
  c.save();
  c.fillStyle=ramp(c.createRadialGradient(521,170,0,538,205,585),
    '#ffeb95','#ff8a21','#ed4b06','#8e230f','#38131a','#110e19');
  c.fillRect(0,0,960,540);
  for(let i=0;i<650;i++){
    c.globalAlpha=.48+.31*sin(i+t*.65);
    disc(rand()*960,rand()*540,.22+.92*rand()**6,'#ffefc5');
  }
  c.globalAlpha=1;
  c.save();
  if(wide){c.translate(224,79);c.scale(.68,.68)}
  c.save(); c.translate(699,227); c.rotate(-.31);
  const rings=front=>{
    c.save(); c.scale(1,.173);
    for(const [inner,outer,ink] of [[211,213,'#ffd486'],[225,255,'#f3761e'],
      [258,321,'#ffb349'],[330,351,'#ffdc8a'],[358,362,'#ff922e'],[388,389,'#ffd494']]){
      for(let r=inner;r<outer;r+=.85){
        c.beginPath(); c.arc(0,0,r,front?0:PI,front?PI:2*PI);
        c.lineWidth=1.65; c.strokeStyle=rand()<.18?'#682014':ink;
        c.globalAlpha=.34+rand()*.64; c.stroke();
      }
    }
    // Fine ice grains on independent orbits pass in front of and behind the planet.
    for(let j=0;j<320;j++){
      const r=230+118*(.5+.5*sin(j*71.9));
      const angle=j*2.4+t*.073*(270/r)**1.5;
      if((sin(angle)>0)!==front) continue;
      c.globalAlpha=.45+.35*sin(3*j+t*1.7);
      c.fillStyle='#fff4bc';c.fillRect(r*cos(angle),r*sin(angle),.7+j%4*.22,4.2);
    }
    c.restore();
  };
  rings(false);
  disc(0,0,177,'#ffe199'); c.clip();
  c.fillStyle=ramp(c.createLinearGradient(0,-177,0,177),'#ffd575','#ff8215','#d84507','#fc6910','#901d09');
  c.fillRect(-178,-178,356,356);
  for(let i=0;i<170;i++){
    const y=rand()*360-180;
    c.beginPath(); c.moveTo(-188,y); c.quadraticCurveTo(9*sin(y+t*.29),y+55+4*sin(y*.12+t*.3),188,y);
    c.lineWidth=.25+rand()**5*9; c.strokeStyle=i%3?'#ffdb7726':'#89201638'; c.stroke();
  }
  disc(0,0,177,ramp(c.createRadialGradient(79,72,63,43,47,239),
    '#100c16','#1c0b13fc','#410e0dec','#9f210798','#ff640017','#fffcb3'));
  c.restore();
  c.save(); c.translate(699,227); c.rotate(-.31); rings(true); c.restore();
  disc(532,168,105,ramp(c.createRadialGradient(532,168,0,532,168,105),
    '#fffdd7','#ffcd5266','#ff770000'));
  c.save();c.translate(532,168);c.rotate(-.03);
  c.scale(1,.022);
  disc(0,0,194+14*sin(t*.68),ramp(c.createRadialGradient(0,0,0,0,0,212),'#ffffffec','#ffec9377','#ffbc4500'));
  c.restore();
  disc(532,168,10,'#fffde2');
  const mx=202+22*sin(t*.105);
  disc(mx,169,36,'#ffcc66'); disc(mx-2,170,35.5,ramp(c.createLinearGradient(mx-30,184,mx+36,151),
    '#180e19','#38111a','#a32808','#ff891d'));
  c.save(); c.translate((wide?270:340)+36*sin(t*.19),222+7*cos(t*.24)); c.rotate(-.14+.023*sin(t*.37));
  for(const [x,y,s] of [[-67,-13,.57],[-46,16,.74],[0,0,1]]){
    c.save(); c.translate(x+4*sin(t*.51+y),y+2*cos(x+t*.63)); c.scale(s,s);
    const burn=17+3*sin(t*5+x)+2*sin(t*8+y);
    disc(-10,0,burn,ramp(c.createRadialGradient(-10,0,0,-10,0,burn),'#ffffff','#ffc25277','#ff8a0000'));
    c.fillStyle=ramp(c.createLinearGradient(-255,0,-9,0),'#ff9b3600','#ffbe5966','#fffacd');
    for(const h of [-2,1]) c.fillRect(-255,h,248,1);
    c.fillStyle='#28101a'; c.beginPath(); c.moveTo(-12,-7); c.lineTo(17,0);
    c.lineTo(-12,7); c.lineTo(-8,0); c.fill();
    c.fillStyle='#ffe198'; c.beginPath(); c.moveTo(-12,-7); c.lineTo(17,0);
    c.lineTo(-3,-2); c.fill(); c.restore();
  }
  c.restore();c.restore();
  bake(c,'orange-grain',0,0,960,540,c=>{
    for(let i=0;i<22000;i++){
      c.fillStyle=i%2?'#ffce8513':'#160b141a';
      c.fillRect(rand()*960,rand()*540,1,1);
    }
  },1.5);
  c.restore();
});
