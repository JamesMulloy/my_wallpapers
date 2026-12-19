study('The Quiet Hunter','Rain stipples an emerald forest pool. A pair of amber eyes blinks between the leaves.',(ctx,t,wide=false)=>{
  const c=ctx,{sin,cos,PI}=Math;
  let seed=371;
  const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const paint=(g,...stops)=>{stops.forEach((v,i)=>g.addColorStop(i/(stops.length-1),v));return g};
  const path=(d,f,w=0)=>{const p=new Path2D(d);if(w){c.strokeStyle=f;c.lineWidth=w;c.stroke(p)}else{c.fillStyle=f;c.fill(p)}};
  const oval=(x,y,a,b,f)=>{c.fillStyle=f;c.beginPath();c.ellipse(x,y,a,b,0,0,2*PI);c.fill()};
  c.save();c.lineCap='round';
  c.fillStyle=paint(c.createRadialGradient(340,230,3,340,230,560),'#edffaf','#87d880','#23875e','#034433','#011f21');
  c.fillRect(0,0,960,540);
  for(let j=0;j<3;j++)for(let i=0;i<19;i++){
    const x=r()*1000,y=90+r()*220,b=(x-335)*(.16+.26*r()),w=3+r()*12+j*6;
    const f=['#34795d30','#14735657','#07563f99'][j];
    if(Math.abs(x-340)<65*j)continue;
    path(`M${x} 355 q${-b*.4} -155 ${b} -390`,f,w);
    for(let k=0;k<18;k++)oval(x+b*.29+r()*128-64,y*.48+r()*60-60,10+r()*40,6+r()*22,f);
  }
  c.fillStyle=paint(c.createLinearGradient(0,208,0,353),'#b2ff9e00','#88e4938a','#0e6348');c.fillRect(0,208,960,145);
  c.fillStyle=paint(c.createRadialGradient(355,389,5,355,389,290),'#9fe888','#319467','#064837','#012824');c.fillRect(0,345,960,195);
  for(let i=0;i<145;i++){
    const x=r()*960,y=345+r()*190,u=(r()+t*(.75+r()*.55))%1;
    c.beginPath();c.ellipse(x,y,1+u*21, .25+u*3,0,0,2*PI);c.strokeStyle=`rgba(211,255,175,${.53*(1-u)})`;c.lineWidth=.85;c.stroke();
  }
  function leaf(x,y,a,L,f,h){
    c.save();c.translate(x,y);c.rotate(a+.022*sin(t*1.4+x+y));c.scale(L/100,L/100);
    path('M0 0 Q28 -47 100 5 Q30 32 0 0',paint(c.createLinearGradient(40,-20,44,16),h,f,'#001e1c'));
    path('M0 0 Q40 -10 100 5','#caff944f',.85);
    if(L>60){
      c.clip(new Path2D('M0 0 Q28 -47 100 5 Q30 32 0 0'));
      for(let i=1;i<10;i++){
        const u=i/11,m=56*u+44*u*u,n=-20*u+25*u*u;
        path(`M${m} ${n} q7 -7 13 ${-62*u*(1-u)} M${m} ${n} q7 4 13 ${55*u*(1-u)}`,'#c2ff9c26',.6);
      }
      oval(52,-9,2,1.3,'#deffc888');oval(57,-8,1,.7,'#efffd7aa');
    }
    c.restore();
  }
  for(let i=0;i<26;i++){
    const x=r()*960,l=45+r()*105+Math.abs(x-340)*.22;
    for(let y=0;y<l;y+=10){
      const X=v=>x+8*sin(v*.027+x)+v*.02*sin(t+x);
      path(`M${X(y)} ${y} L${X(y+10)} ${y+10}`,'#155a39',1.7);
      leaf(X(y),y,y%20?.89:2.25,10+r()*31,'#0b6339','#9ccf48');
    }
  }
  function spray(x,y,a,L,f,h){
    for(let i=0;i<11;i++)leaf(x,y,a+(i-5)*.23+r()*.17,L*(.53+r()*.55),f,h);
  }
  for(let i=0;i<20;i++)spray(i*57,370+r()*25,-1.6,48+Math.abs(i*57-334)*.28,'#075339','#57b749');
  for(const [x,y,a,L] of [[40,5,.76,228],[262,-30,1.6,163],[657,-50,1,208],[911,10,2,322],[-30,335,-.63,246],[936,390,-2,269],[573,378,-1.6,146]])spray(x,y,a,L,'#043d2b','#389b3b');
  c.save();c.translate(682,253+1.4*sin(t*1.2));
  for(const s of [-1,1]){
    c.save();c.scale(s,1);
    path('M23 -26 Q62 -69 54 -16 L42 3Z','#174933');
    path('M25 -25 Q61 -64 53 -15 L42 3Z','#031d1b');c.restore();
  }
  oval(0,1,55,45,'#021b19');
  for(const s of [-1,1]){
    c.save();c.scale(s,Math.max(.04,Math.min(1,24*(1+cos(t*1.24+.2)))));
    path('M9 1 Q18 -7 32 -6 Q26 11 9 1',paint(c.createLinearGradient(20,-5,20,5),'#bf6c11','#ffce44','#fffbad'));
    oval(21,-1,2.5,5,'#061710');oval(24,-2,1.4,1,'#fffddd');c.restore();
  }
  path('M-10 16 Q0 12 10 16 L0 23Z','#163832');c.restore();
  for(const [x,y,a,L] of [[936,386,-2.84,210],[562,409,-.56,141],[27,523,-.97,324],[345,581,-1.93,193],[724,558,-1.98,232],[975,551,-2.1,302]])spray(x,y,a,L,'#012b22','#198452');
  leaf(911,377,-2.82,253,'#075438','#74bc40');leaf(506,437,-.54,220,'#07462f','#47a835');
  for(let i=0;i<610;i++){
    const v=250+r()*325,y=(r()*590+t*v)%590-35,x=r()*1000-y*.112;
    path(`M${x} ${y} l${-v*.004} ${v*.036}`,i%4?'#dcffde2b':'#edffcf63',.45+r()*.79);
  }
  c.restore();
});
