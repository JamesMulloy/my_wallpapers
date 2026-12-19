study('The Swiss Alps','A mouse pilots a paper glider through a mountain range of Swiss cheese.',(ctx,t)=>{
  const c=ctx, {sin,cos,PI}=Math, ink='#392136', paper='#fffdf0';
  let seed=794;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const fill=(p,col)=>{ c.fillStyle=col; c.fill(typeof p==='string'?new Path2D(p):p); };
  const oval=(x,y,w,h,col,a=0)=>{
    const p=new Path2D(); p.ellipse(x,y,w,h,a,0,2*PI); fill(p,col);
  };
  const gradient=(y,h,a,b)=>{
    const g=c.createLinearGradient(0,y,0,h); g.addColorStop(0,a); g.addColorStop(1,b); return g;
  };
  c.save();
  c.fillStyle=gradient(0,370,'#ffda27','#fff9ae'); c.fillRect(0,0,960,540);
  oval(617,211,112,112,'#fff8aa77'); oval(617,211,91,91,'#fffdd9');
  for(let i=0;i<18;i++){
    const x=rand()*960+14*sin(t*.09+i), y=45+rand()*235;
    oval(x,y,18+rand()*104,1+rand()*3,'#fffde470');
  }
  for(let i=0;i<17;i++){
    const x=i*65-40, y=220+rand()*143, w=18+rand()*81;
    fill(`M${x-w} 506 q0 -${506-y} ${w} -${506-y} q${w} 0 ${w} ${506-y}`,gradient(y,425,'#ffe362','#fff5a2'));
  }
  function cliff(d,x,y,w,h,r,top,base,shade,light){
    const p=new Path2D(d); fill(p,gradient(y,y+h,top,base));
    c.save(); c.clip(p); c.lineWidth=r*.19; c.strokeStyle=light; c.stroke(p);
    const holes=[];
    for(let i=0;i<130;i++){
      const u=x+rand()*w, v=y+rand()*h, s=r*(.06+.94*rand()**3);
      if(holes.some(([a,b,k])=>Math.hypot(u-a,v-b)<k+s+5)) continue;
      holes.push([u,v,s]);
      oval(u,v+s*.08,s,s*.83,light,-.35);
      oval(u,v,s,s*.81,shade,-.35);
      oval(u-s*.14,v+s*.14,s*.79,s*.62,'#ffce334d',-.35);
    }
    c.restore();
  }
  cliff('M-20 540V61 Q155 97 176 148 T197 304 Q210 362 282 377 L495 540Z',
    0,65,300,460,40,'#fff058','#ffbb10','#efa414','#fff897');
  cliff('M398 550 Q439 401 551 373 T673 283 Q681 243 771 222 L960 161V550Z',
    422,200,540,340,29,'#ffe747','#ffbd0c','#ef9e0e','#fff38b');
  cliff('M686 550 Q794 371 792 267 T847 106 L971 27V550Z',
    735,40,235,510,57,'#ffe626','#f49109','#d87c0a','#fff471');
  cliff('M-10 275 Q67 291 118 382 T287 464 L440 550H-10Z',
    0,288,390,270,52,'#ffca0a','#ee840b','#c65c10','#ffe449');
  for(let i=0;i<42;i++){
    const x=(rand()*1050+1050-t*9%1050)%1050-45, y=rand()*540+6*cos(i+t*.7), r=1+rand()*2;
    oval(x,y,r,r*.7,'#fffde4ce',t*.4+i);
  }
  c.translate(350+12*sin(t*.37),270+8*sin(t*.91)); c.rotate(-.085+.045*cos(t*.91));
  fill('M-64 -25 L88 0 L-9 19Z','#fff4ca');
  fill('M-64 -25 L88 0 L-23 4Z','#eab664');
  c.lineCap='round'; c.lineWidth=2; c.strokeStyle=ink;
  c.stroke(new Path2D('M-12 -3 C-39 -3 -28 -36 -54 -32 S-73 -13 -91 -23'));
  oval(-7,-9,15,13,ink); oval(5,-22,9,10,ink);
  fill('M0 -18 Q7 -33 24 -16 Q18 -8 4 -10Z',ink);
  oval(-3,-25,9,9,ink); oval(-3,-25,5.7,5.7,'#ff9380');
  oval(14,-19,1.6,1.6,paper); oval(24,-16,2.1,2.1,ink);
  const f=5*sin(t*2.4);
  fill(`M6 -10 Q-3 -20 -18 -17 T-49 ${-24+f} L-45 ${-16+f} Q-38 -10 -21 -12 T3 -6Z`,'#e73428');
  fill('M-25 3 L88 0 L-12 29Z','#bd7338');
  fill('M-69 9 L88 0 L-12 29Z',paper);
  fill('M-12 29 L88 0 L-36 13Z','#ffebaf');
  oval(4,0,4,2.5,ink); oval(14,0,3.5,2.5,ink);
  c.restore();
});
