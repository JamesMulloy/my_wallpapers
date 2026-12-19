'use strict';

// Individual lancet cuts follow a central rib. A cluster uses adjacent shades
// from the same family so the foliage frames the window without flattening it.
function leaf(d,x,y,angle,length,width,palette) {
  const { group,piece,line,pick,grad }=d;
  const bend=width*.62;
  group(x,y,1,1,angle,()=>{
    const l=length, w=width;
    const rib=`M0 0 Q${l*.45} ${bend} ${l} 0`;
    piece(rib+` Q${l*.48} ${-w*1.48} 0 0Z`,grad(0,0,l,0,palette[0],pick(palette),palette[2]),3.4);
    piece(rib+` Q${l*.59} ${w*1.63} 0 0Z`,grad(0,0,l,0,palette[0],palette[1]),3.6);
    if(l>163) line(`M${l*.3} ${-.47*w} Q${l*.25} 0 ${l*.16} ${.12*w} M${l*.68} ${.24*w} l${l*.135} ${.21*w}`,2.1);
  });
}

function forest(d) {
  const { W,bird,group,piece,line,grad,pick,ellipse,random,glass }=d;
  glass(8);
  const dark=['#061e31','#0a3c46','#0c6a61','#243e44'];
  const jade=['#0b3342','#13674e','#89ac53','#388354'];
  const teal=['#092436','#085557','#149282','#076269'];
  const grove=(x,y,a,n,l)=>{
    group(x,y,1,1,a,()=>{
      for(let j=0;j<n;j++){
        const turn=(j/(n-1)-.5)*2.86;
        const length=l*(1.01+random()*.4-.23*Math.abs(turn));
        leaf(d,0,0,turn,length,length*(.142+random()*.062),pick([dark,teal,jade]));
      }
    });
  };
  for (const flip of [false,true]) group(flip?W:0,0,flip?-1:1,1,0,()=>{
    const span=W*(flip ? .21 : .337);
    const extra=1/(d.scale||1)-1;
    group(0,-535*extra,1,flip || W>2250 ? .87 : .62,0,()=>{
      // Canopy built around a bronze vine.
      piece(`M0 -20 H${span} Q${span*.61} 36 ${span*.32} 134 T-20 406Z`, '#0a2639',6);
      for(let i=0;i<7;i++) {
        const u=i/7;
        const x=span*u, y=172*(1-u)*(1-u);
        leaf(d,x,y,1.07+.32*Math.sin(i),110+random()*142,31+random()*29,pick([teal,dark]));
        leaf(d,x,y,.45+random()*.6,104+random()*96,28+random()*24,pick([teal,jade,dark]));
      }
      const b=span*.82;
      piece(`M-10 259 C${b*.27} 72 ${b*.35} 157 ${b} 6 Q${b*.51} 89 ${b*.27} 79 Q58 86 -10 164Z`,
        grad(90,60,130,206,'#90603a','#443135','#112235'),5);
      for (let i=0;i<8;i++) {
        const u=(i+.5)/8;
        leaf(d,b*u,135-110*u,random()*.67-.76,104+random()*74,30+random()*14,pick([jade,teal]));
      }
      for(let i=0;i<3;i++) {
        const x=b*(.22+i*.31), y=159-i*44;
        line(`M${x} ${y-56} Q${x+41} ${y} ${x+31} ${y+39}`,6);
        for (let j=0;j<i+3;j++) {
          const a=x+(j%2)*22+7+Math.sin(j*2+i)*7,b=y+Math.floor(j/2)*23+random()*13;
          ellipse(a,b,14,16,grad(a-9,b-12,a+5,b+14,'#ffe89a','#e99522','#9b4319'),3.7);
        }
      }
    });
    grove(-45,362,.45,7,221);
    grove(-36,623,-.23,8,212);
    grove(-15,921+465*extra,-.6,10,307);
    for(let i=0;i<7;i++) {
      const x=i*W*.051;
      grove(x,1039+465*extra,-1.32,7,(1.1-i*.09)*(192+random()*135));
    }
  });
  // Tucked behind the branch, the pale paired rectrices contrast with the train.
  group(bird,269,1,1,0,()=>{
    piece('M-139 247 L-221 488 Q-219 520 -195 508 L-68 299Z','#122d3c',5);
    piece('M-124 259 Q-211 424 -212 487 Q-195 513 -177 475 L-65 278Z','#b3d0c5',4);
    piece('M-82 252 Q-175 463 -166 485 Q-145 504 -131 463 L-34 282Z',
      grad(-180,485,-104,367,'#849ba3','#eee4c6','#a1bcbc'),4);
  });
  // The perch disappears into both the trunk and a spray of new growth.
  const end=bird+168;
  piece(`M-20 479 Q${bird*.48} 685 ${bird-240} 620 Q${bird+40} 565 ${end} 648
    C${bird+49} 628 ${bird-46} 670 ${bird-167} 694 Q${bird*.41} 785 -21 638Z`,
    grad(0,550,0,715,'#ae6830','#634334','#241e2b'),6);
  line(`M-20 567 Q${bird*.6} 739 ${bird-185} 652 Q${bird-30} 595 ${end} 648`,4);
  grove(end-58,638,-.24,5,105);
  grove(21,646,.25,6,201);
}

function orchids(d) {
  const { W,group,piece,ellipse,line,grad,glass }=d;
  glass(10);
  const x=W*.851;
  const leaves=['#073344','#146557','#99b950','#368057'];
  for(let j=0;j<13;j++) {
    const a=-3.18+j*.264;
    leaf(d,x+60,1035,a,330+129*Math.cos(j*7.56),51+17*Math.sin(j*8.7),leaves);
  }
  piece(`M${x-3} 1009 q-61 -102 -18 -219 l23 8 q-36 91 23 211Z`, '#44754a',5);
  // Lycaste virginalis alba: three splayed sepals, two rounded inner petals
  // and a scalloped, hooded lip with a warm yellow throat.
  function bloom(x,y,s,a) {
    glass(235);
    group(x,y,s,s,a,()=>{
      const ivory=grad(-89,-139,68,116,'#c2dddb','#fffae7','#fff3ca','#d8c39e');
      const side=grad(3,0,12,143,'#cbc099','#fffae6','#b8cccb');
      piece('M-43 18 C-77 -67 -60 -154 -11 -195 Q5 -206 21 -192 C60 -158 78 -97 43 14Z',ivory,5);
      piece('M-43 3 C-132 -5 -202 65 -222 136 Q-182 169 -86 132 Q-34 110 8 52Z',side,5);
      piece('M39 -1 C133 -17 202 59 218 131 Q134 173 54 101 L-10 51Z',side,5);
      line('M-219 134 Q-145 113 -82 60 M218 130 Q135 114 77 55 M-8 -195 Q-19 -160 -14 -109',2.2);
      piece('M1 -66 C-16 -93 -78 -104 -94 -49 Q-110 19 -66 74 Q-40 94 -21 58 L7 -13Z',
        grad(-103,0,6,0,'#a1babf','#fffef4','#fae8bb'),4.7);
      piece('M-12 -53 C18 -99 72 -93 88 -51 C105 -9 99 50 69 70 Q34 84 15 49Z',
        grad(7,0,100,0,'#ccb692','#fffce6','#fcffef'),4.7);
      piece('M-39 11 C-57 -45 -33 -70 -2 -70 Q44 -68 42 1 C61 57 48 99 2 110 Q-52 96 -39 11Z',
        grad(0,-71,0,108,'#ffffee','#fbeac3','#fff9d8','#cbc1bc'),4);
      piece('M-28 11 C-25 -33 33 -38 31 -3 L25 24 Q17 45 -6 45 Q-10 22 -28 11Z',
        grad(0,-22,0,44,'#f1d180','#c98232','#ffdf79'),2.6);
      piece('M-17 -17 Q-12 -54 11 -46 Q28 -39 24 -8 Q10 -25 -17 -17Z','#fff8e4',2.4);
      piece('M-39 9 Q-26 -1 -19 17 L-5 35 Q4 38 14 27 Q28 1 40 10 C44 25 31 42 39 50 Q55 64 33 72 Q21 68 17 80 Q8 94 -7 80 Q-18 70 -27 78 Q-47 79 -37 55 Q-27 39 -39 9Z',
        grad(0,8,0,83,'#ffdf94','#fffdf0','#e9ded0'),3.6);
      line('M-18 31 Q-10 45 -13 57 M15 32 Q8 43 13 53',1.7);
      for(const [a,b] of [[-17,12],[19,7],[-9,20],[12,19]]) ellipse(a,b,2.1,3.8,'#994d33',0);
    });
  }
  bloom(x+Math.min(W*.065,266),674,Math.min(.49,W/3860),.63);
  bloom(x-22,783,Math.min(.94,W/2180),.226);
}
