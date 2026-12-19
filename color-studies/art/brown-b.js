study('The Agate Pass','A lantern crosses a canyon small enough to fit inside a stone.',(ctx,t,wide=false)=>{
  let c=ctx; const  {sin,cos,PI}=Math;
  let seed=281;
  const rnd=()=> (seed=seed*16807%2147483647)/2147483647;
  function fill(path,color){
    c.fillStyle=color;c.fill(typeof path==='string'?new Path2D(path):path);
  }
  function glow(x,y,r,colors){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
  }
  function dot(x,y,r,col){
    const p=new Path2D();p.arc(x,y,r,0,2*PI);fill(p,col);
  }
  const sag=u=>347-11*u+88*u*(1-u);
  const cached=bake(ctx,'agate-'+wide,0,wide?143:0,960,wide?270:540,layer=>{
    c=layer;let opening;
    c.save();c.fillStyle='#211513';c.fillRect(0,0,960,540);
    const bands=['#281913','#382016','#532e1b','#734328','#95603c','#ae7548','#67391e','#48271a','#301b15'];
    for(let n=0;n<=114;n++){
      const p=new Path2D(), u=n/114, r=625-368*u;
      for(let i=0;i<360;i++){
        const a=i*PI/180, w=r*(1+.085*sin(3*a+u)+.053*cos(5*a-2*u)+.016*sin(11*a)+.006*cos(27*a+u))+rnd()*2;
        p.lineTo(430+141*u+w*cos(a)+.26*w*sin(a),316-27*u+w*.745*sin(a));
      }
      p.closePath();fill(p,bands[Math.floor(8.95*u)]);
      c.strokeStyle=n%17===0?'#f9bf766e':rnd()<.45?'#180e0b44':'#ffc18025';
      c.lineWidth=.4+rnd()*2.7;c.stroke(p);
      if(n===114){opening=p;c.clip(p);}
    }
    c.fillStyle=glow(wide?586:497,239,328,['#fff1c6','#e9b67a','#985434','#472417']);
    c.fillRect(0,0,960,540);dot(wide?586:497,239,24,'#fff6d8');
    for(let i=0;i<5;i++){
      const p=new Path2D();p.moveTo(200,540);
      for(let x=200;x<=910;x+=3){
        const h=sin(x*.018+i*4)+.53*sin(x*.051+i)+.2*sin(x*.1);
        p.lineTo(x,294+29*i+h*13-53*Math.max(0,sin(x*.032+i*3))**.17+rnd()*4);
      }
      p.lineTo(910,540);fill(p,['#bc764845','#ac683e66','#93512f88','#793f26aa','#532c1d'][i]);
    }
    c.restore();c.save();
    c.fillStyle=glow(523,264,505,['#33140800','#26100800','#140c0acc']);c.fillRect(0,0,960,540);
    fill('M0 231L99 276L151 271L225 319L319 326L363 345L410 348L398 359L370 368L364 401L328 422L305 519L278 540H0Z','#211310');
    fill('M960 216L883 267L845 271L802 307L741 318L718 333L678 337L693 351L707 356L718 409L752 438L766 540H960Z','#1b100e');
    fill('M0 384L126 366L168 376L215 372L275 422L259 443L242 449L197 540H0Z M960 321L881 332L844 371L805 378L820 408L804 469L779 540H960Z','#120c0b');
    for(let i=0;i<11000;i++){
      c.fillStyle=i%2?'#ffdb9720':'#10070326';c.fillRect(rnd()*960,rnd()*540,rnd()*2,.8);
    }
  
    c.fillStyle=c.strokeStyle='#24140e';
    for(const dy of [-7,0,2]){
      c.lineWidth=dy===0?2:.8;c.stroke(new Path2D(`M399 ${347+dy}q143 38.5 286 -11`));
    }
    for(let i=0;i<=26;i++)c.fillRect(399+11*i,sag(i/26)-7,1,10);
    c.restore();c=ctx;return {opening,seed};
  });
  seed=cached.seed;
  c.save();c.save();c.clip(cached.opening);
  const sun=wide?586:497;
  c.save(); c.globalCompositeOperation='screen';
  for(let i=0;i<12;i++){
    const x=sun+12*sin(i*3+t*.14), slope=.27*i-1.65+.07*cos(t*.21);
    const ray=c.createLinearGradient(x,227,x,411);
    ray.addColorStop(0,'#ffdd9600');ray.addColorStop(.42,'#ffdf9214');ray.addColorStop(1,'#ffc26000');
    fill(`M${x} 227l${slope*174-15} 184h36Z`,ray);
  }
  c.restore();
  for(let i=0;i<7;i++){
    const x=833-((t*8+245-i*11)%530),y=210-13*sin(i*.5)+6*cos(t*.45+i);
    const wing=2.7*sin(t*4+i*1.4)-1;
    fill(`M${x} ${y}q3 -1 5 ${-wing}q2 ${wing-2} 5 ${wing-1}q-3 0 -5 ${3-wing}Z`,'#65361f');
  }
  c.restore();
  const u=(.44+t/54)%1, step=t*5.6, swing=2.1*sin(step);
  c.save(); c.translate(399+286*u,sag(u)-.6*Math.abs(sin(step)));
  c.globalAlpha=Math.min(1,u*15,(1-u)*15);
  c.scale(1.18,1.18);
  const ink='#140b0a';
  const radius=20+1.8*sin(t*4)+sin(t*7);
  dot(10,-6,radius,glow(10,-6,radius,['#fffad7','#ffaf4277','#ff6f0800']));
  fill(`M-1 -15Q-9 ${-11+sin(t*4)} -15 ${-16+2*sin(t*3)}L-12 -12Q-5 -10 -1 -13Z`,'#a94519');
  dot(0,-16,2.2,ink);
  fill('M-2 -14Q-5 -11 -4 -4L2 -5L2 -13Z',ink);
  fill(`M-2 -6L${-2+swing} 0h2L0 -4L${1-swing} 0h2L1 -7Z`,ink);
  fill('M1 -13L4 -10L10 -12V-10L4 -8L1 -10Z',ink);
  c.translate(10,-11);c.rotate(.24*cos(step));
  c.fillStyle=ink;c.fillRect(-.45,0,.9,4);
  dot(0,5,7,glow(0,5,7,['#fffad7','#ffbe5888','#ff6f0800']));
  dot(0,5,1.8,'#ffffcb');c.restore();
  for(let i=0;i<78;i++){
    const x=rnd()*960+12*sin(i+t*.27),y=530-((t*(2+5*rnd())+rnd()*460)%460);
    c.globalAlpha=.16+.15*sin(t*.92+i);
    dot(x,y,.4+1.15*rnd()**3,'#ffdc84');
  }
  c.restore();
});
