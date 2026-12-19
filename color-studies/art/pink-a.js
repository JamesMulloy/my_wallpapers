study('Hotline', 'A lemon-yellow handset rings off the hook in a hot pink halftone sky.', (ctx,t,wide=false)=>{
  const c=ctx, {sin,cos,PI}=Math, ink='#280f34', paper='#fff8d7', lemon='#ffeb39', orange='#ff8424';
  c.save();
  c.lineCap=c.lineJoin='round';
  const paint=(p,fill,w=0,color=ink)=>{
    if(fill){ c.fillStyle=fill; c.fill(p); }
    if(w){ c.strokeStyle=color; c.lineWidth=w; c.stroke(p); }
  };
  const path=(s,...args)=>paint(new Path2D(s),...args);
  const oval=(x,y,a,b,...args)=>{
    const p=new Path2D();
    p.ellipse(x,y,a,b,0,0,2*PI);
    paint(p,...args);
  };
  c.fillStyle='#ff2889';
  c.fillRect(0,0,960,540);
  const dots=new Path2D();
  for(let j=0;j<47;j++) for(let i=0;i<69;i++){
    const x=i*14+(j%2)*7, y=j*12, r=Math.max(0,Math.abs(x-y-210)*.009-1);
    if(r){ dots.moveTo(x+r,y); dots.arc(x,y,r,0,2*PI); }
  }
  paint(dots,'#da0066');
  if(wide){c.translate(414,127);c.scale(.51,.51)}
  const cord=new Path2D();
  for(let i=0;i<=750;i++){
    const u=i/750, a=u*PI*(wide?71:25);
    cord.lineTo(314-(wide?1180:365)*u+18*sin(a),344-113*sin(PI*u)+93*u+27*cos(a));
  }
  paint(cord,null,11);
  paint(cord,null,3,'#cb51a4');
  const ring=sin(t*9)**7;
  c.save();
  c.translate(505,268+5*sin(2*t));
  c.rotate(-.41+.016*ring);
  const shell='M-251 30 C-250 -76 -166 -114 0 -114 S250 -76 251 30 L134 30 Q126 -35 89 -38 Q0 -46 -89 -38 Q-126 -35 -134 30 Z';
  c.save();
  c.translate(9,19);
  path(shell,ink,12);
  c.restore();
  path(shell,lemon,10);
  path('M-242 20 Q-221 -30 -152 -26 Q-136 -60 -93 -61 Q0 -70 93 -61 Q136 -60 152 -26 Q221 -30 242 20 L140 25 Q129 -40 90 -43 Q0 -51 -90 -43 Q-129 -40 -140 25 Z',orange);
  path('M-197 -53 Q-159 -91 -55 -93 M-33 -94 L39 -94',null,11,paper);
  for(const side of [-1,1]){
    c.save();
    c.scale(side,1);
    c.translate(191,42);
    c.rotate(.33);
    oval(5,33,78,34,ink,8);
    path('M-77 26 L-77 -5 C-77 -57 77 -57 77 -5 L77 26 Z',lemon,9);
    path('M-68 5 Q-63 -15 -32 -18',null,7,paper);
    oval(0,26,77,33,orange,9);
    oval(0,26,56,21,lemon,4);
    for(let j=-1;j<=1;j++) for(let i=-2;i<=2;i++){
      if(Math.abs(i)+Math.abs(j)<3) oval(i*19,26+j*10,6,3.2,ink);
    }
    c.translate(5,78+4*ring);
    path('M-37 0 l-16 25 M0 6 v35 M37 0 l16 25',null,9);
    c.restore();
  }
  c.restore();
  for(const [x,y,r] of [[234,120,39],[287,81,14],[843,341,45],[790,398,19],[553,440,18]]){
    c.save();
    c.translate(x,y);
    const s=r*(1+.13*sin(t*3+x));
    c.scale(s,s);
    path('M0 -1.3 Q.09 -.09 1 0 Q.09 .09 0 1.3 Q-.09 .09 -1 0 Q-.09 -.09 0 -1.3Z',paper);
    c.restore();
  }
  c.restore();
});
