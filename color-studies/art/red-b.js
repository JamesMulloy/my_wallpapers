study('The Ninth Tail', 'A shrine fox unfurls nine ink-black tails beneath a harvest moon.', (ctx,t,wide=false)=>{
  const c=ctx, ink='#200f19', red='#e4331c', gold='#ffd68a', {sin,cos,PI}=Math;
  const path=(d,color=ink)=>{c.fillStyle=color;c.fill(new Path2D(d))};
  const disk=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,PI*2);c.fill()};
  let seed=415;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  c.save();
  c.fillStyle=red;c.fillRect(0,0,960,540);
  if(wide){c.translate(338,138);c.scale(.5,.5)}
  const moonY=202+3*sin(.28*t);
  disk(614,moonY,151,'#fa6a34');disk(614,moonY,149,red);disk(614,moonY,142,gold);
  for(let i=0;i<35;i++){
    const x=wide?rand()*2050-810:rand()*1220-220+12*sin(t*.17+i),y=rand()*365+32,w=rand()*225+30;
    path(`M${x} ${y}l${w} -2 -${w*.68} 4z`,i%3?'#ba1b1b44':'#ff975133');
  }
  path('M-800 381L-480 278 -225 409 0 379L128 341 295 416 416 366 611 403 812 301 853 325 960 266 1350 388V540H-800Z','#be201b');
  path('M-800 475L-450 388 -240 450 0 413L190 390 407 445 682 408 752 374 805 384 960 320 1340 401V540H-800Z','#97171c');
  const tails=[
    [465,434,214,398,48,452,25],[345,401,227,325,87,360,28],
    [292,347,157,273,15,293,30],[328,350,290,222,68,214,32],
    [322,330,259,158,27,112,37],[338,310,393,174,155,57,36],
    [398,337,383,136,275,31,35],[456,314,473,133,377,23,31],
    [471,288,455,208,496,68,29]
  ];
  tails.forEach(([a,b,d,e,x,y,r],i)=>{
    const ribbon=(start,end,offset,width,color)=>{
      const pts=[];
      for(let side of [1,-1])for(let j=0;j<=36;j++){
        const u=start+(end-start)*(side===1?j:36-j)/36,v=1-u;
        const dx=v*v*(a-510)+2*u*v*(d-a)+u*u*(x-d),dy=v*v*(b-437)+2*u*v*(e-b)+u*u*(y-e);
        const q=(offset+side*width*sin(PI*j/36))*r*sin(PI*u)**.7/Math.hypot(dx,dy);
        pts.push([510*v**3+3*a*v*v*u+3*d*v*u*u+x*u**3-dy*q+6*u*u*sin(t*.55+i),
          437*v**3+3*b*v*v*u+3*e*v*u*u+y*u**3+dx*q+4*u*u*cos(t*.45+i)]);
      }
      c.beginPath();for(const p of pts)c.lineTo(...p);c.fillStyle=color;c.fill();
    };
    ribbon(0,1,0,1.1,ink);
    ribbon(.16,.82,.53,.046,red);
    ribbon(.59,.985,-.08,.23,red);
    ribbon(.67,.9,-.31,.038,gold);
  });
  path('M420 460Q408 388 490 327Q557 280 556 220L522 226L554 201L532 196L566 179L549 99Q586 119 604 151L636 107L639 172L663 196L718 207L704 220L643 237L626 253L641 298L626 289L634 332L617 318L601 360L596 447L619 459L612 466L555 463L552 358L532 434L564 461Z');
  path('M562 120L592 157L575 169ZM631 128L631 161L621 156ZM600 183L644 189L626 201ZM645 222L696 217L651 227Z',red);
  path('M612 187L642 189L627 195Z',gold);disk(631,191,2.5,ink);
  path('M607 235L589 272L605 263L577 327L583 290L568 301ZM579 342L568 437L577 447ZM442 419Q457 368 515 349Q463 378 442 419Z',red);
  for(let j=0;j<16;j++){
    const x=559+j*2,y=210+j*3;
    path(`M${x} ${y}l${-12-rand()*17} 19 14 -14Z`,'#b4241a');
  }
  path('M-800 530L-570 474 -250 503 0 506L165 479 284 486 419 447 625 451 710 467 655 478 825 505 960 491 1300 465V540H-800Z');
  for(let i=0;i<180;i++){
    const x=rand()*960,y=512-54*Math.exp(-(((x-508)/226)**2))+rand()*32;
    const h=rand()*(x>380&&x<640?10:52);
    path(`M${x} ${y}l${-rand()*h} ${-h}l${h+7} ${h+4}Z`);
  }
  for(let i=0;i<85;i++){
    const x=rand()*960,y=519-46*Math.exp(-(((x-508)/192)**2))+rand()*32;
    path(`M${x} ${y}l${rand()*68} -5 -25 4Z`,'#a4221b');
  }
  if(wide)c.setTransform(1,0,0,1,0,0);
  for(let i=0;i<22000;i++){
    c.fillStyle=i%2?'#ffce8030':'#470b161f';c.fillRect(rand()*960,rand()*540,rand()*2+.4,1);
  }
  c.restore();
});
