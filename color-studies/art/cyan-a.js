study('High Noon','A chrome pool ladder hooks over a small sun hovering above the water.',(ctx,t)=>{
  const c=ctx, {sin,cos,PI}=Math, tau=PI*2, lift=4*sin(.55*t);
  let seed=117;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  function ramp(g,...colors){
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
  }
  function band(y,h,...colors){
    c.fillStyle=ramp(c.createLinearGradient(0,y,0,y+h),...colors);c.fillRect(0,y,960,h);
  }
  function oval(x,y,w,h,color,a=0){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,a,0,tau);c.fill();
  }
  function stroke(d,color,w){
    c.strokeStyle=color;c.lineWidth=w;c.stroke(new Path2D(d));
  }
  c.save();c.lineCap='round';
  band(0,540,'#02b9da','#53e4ed','#c4fff8');
  c.save();c.clip(new Path2D('M0 0H960V308H0Z'));
  c.fillStyle='#0089ab55';
  for(const [ox,oy,len,angle] of [[-50,67,458,.24],[-60,62,334,.7],[-54,55,389,-.21]]){
    c.save();c.translate(ox,oy);c.rotate(angle+.013*sin(t*.55+angle*8));c.scale(len/400,len/400);
    stroke('M0 0Q203 -57 400 42','#0089ab55',3);
    for(let i=0;i<36;i++){
      const u=i/36,x=400*u,y=-114*u+156*u*u,h=(1-u)**.58*(85+rand()*66);
      for(const s of [-1,1]){
        c.save();c.translate(x,y);c.rotate(.66*u-.24);c.scale(h/100,h*s/100);
        c.fill(new Path2D('M0 0Q34 11 72 100Q22 23 -5 0Z'));c.restore();
      }
    }
    c.restore();
  }
  c.restore();
  band(308,9,'#fffde4','#fff6d7');band(317,12,'#49b8c2','#0589a9');
  for(let x=10;x<990;x+=81)stroke(`M${x} 308l${(x-480)/25} 9v11`,'#1b939f61',1);
  band(329,211,'#00b7ce','#10dce3','#00bcd7','#009ac2');
  oval(755,355,116,9,'#006e9f66',.055);
  for(let i=0;i<1550;i++){
    const z=rand()**1.55,x=rand()*1030-35,y=330+z*213;
    const wave=sin(y*.44+t*1.3+sin(x*.049+t*.42)*1.9),w=rand()*(6+24*z);
    oval(x,y+wave*(.7+z*2),w,.3+z*1.3,wave>.6?'#d6fff958':'#007ca723',.032*wave);
  }
  for(let i=0;i<230;i++){
    const z=rand(),x=669+(rand()-.5)*(134-65*z)+17*sin(i+t),y=331+z*z*205;
    oval(x,y,2+rand()*16,.4+rand()*1.4,`rgba(255,248,174,${(.44+.2*sin(i+t*2))*(1-z)})`);
  }
  c.translate(665,225+lift);
  for(const x of [-23,23])stroke(`M${x-13} -63v-9q0 -17 13 -17`,'#086f8b',6);
  const sun=ramp(c.createRadialGradient(-32,-43,7,-12,-16,106),'#ffffed','#fff8bb','#ffda7a','#ff905c');
  oval(0,0,77,77,sun);
  c.save();c.clip(new Path2D('M77 0A77 77 0 1 1 -77 0A77 77 0 1 1 77 0'));
  c.translate(12,9);
  for(const x of [-23,23])stroke(`M${x} -90V80`,'#ce623957',5);
  for(let y=-56;y<=80;y+=22)stroke(`M-23 ${y}h46`,'#ce623957',4);
  c.restore();
  for(let y=-56;y<100;y+=22)
    stroke(`M-23 ${y}h46`,ramp(c.createLinearGradient(0,y-3,0,y+3),'#fff','#dbffff','#167e97','#10506b'),6);
  for(const x of [-23,23]){
    const rail=ramp(c.createLinearGradient(x-4,0,x+4,0),'#297689','#fff','#ecffff','#067998','#114458','#9ffcff');
    stroke(`M${x-4} -89q4 0 4 11V${116-lift}`,rail,8);
    oval(x,116-lift,15+3*sin(t*2+x),1.6,'#dbffffda');
    stroke(`M${x} ${120-lift}l4 6 -8 8 6 10 -3 9`,'#087a9b77',6);
  }
  c.restore();
});
