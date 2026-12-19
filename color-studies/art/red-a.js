study('Slipstream', 'A scarlet prototype tears through a banked tunnel of red light.', (c,t,wide=false)=>{
  const {sin,PI}=Math
  const sway=sin(.81*t)
  const vx=(wide?346:278)-10*sway, vy=wide?267:275
  const roll=(wide ? -.077 : -.105)+.009*sin(.81*t+.7)
  const wall=558, road=82
  const travel=t*1.16+.46, phase=travel%1
  // Keep the whole silhouette on the right monitor when spanning displays.
  const size=(wide ? 0.66 : 0.94)*(1+.027*sin(t*1.6))
  const left=(wide?187:98)+sway*19
  const ink='#090619', wine='#500923', red='#ec1029', hot='#ff4937', cream='#ffcf9e'
  const gradient=(g,...colors)=>{
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
    return g
  }
  function glow(x,y,w,h,color){
    c.save()
    c.translate(x,y);c.scale(w,h)
    c.fillStyle=gradient(c.createRadialGradient(0,0,0,0,0,1),color,color.slice(0,7)+'00')
    c.fillRect(-1,-1,2,2)
    c.restore()
  }
  function path(color,d){
    c.fillStyle=color
    c.fill(new Path2D(d))
  }
  function oval(x,y,w,h,color){
    c.fillStyle=color
    c.beginPath();c.ellipse(x,y,w,h,0,0,2*PI);c.fill()
  }
  // Inverse distance projects the lane markings, light banks and gantries
  // through the same vanishing point. Clip before they pass the camera.
  function strip(x,y,X,Y,a,b,color){
    c.fillStyle=color
    c.beginPath()
    c.moveTo(x*a,y*a);c.lineTo(X*a,Y*a)
    c.lineTo(X*b,Y*b);c.lineTo(x*b,y*b);c.fill()
  }
  c.save();c.translate(vx,vy);c.rotate(roll)
  c.fillStyle=gradient(c.createRadialGradient(0,0,0,0,0,630),
    '#ff7642','#ed1024','#8f0320','#40061e','#13081b')
  c.fillRect(-800,-500,1600,1000)
  strip(-wall,road,wall,road,0,5,gradient(c.createLinearGradient(0,0,0,305),
    '#fa2432','#780b29','#310b24','#160c23','#09091c'))
  for(const s of [-1,1]){
    const side=(y,Y,color)=>strip(s*wall,y,s*wall,Y,0,3,color)
    const lane=(x,X,color)=>strip(s*x,road,s*X,road,0,5,color)
    side(-214,road,'#400620b0')
    side(-185,-140,'#91041c')
    side(-94,-58,'#fb0b23')
    side(-35,48,'#2008219c')
    side(22,40,'#ec0225')
    side(57,64,'#ff4039')
    side(70,82,'#15091e')
    lane(380,554,'#e9003433')
    lane(464,529,'#ef002c52')
    lane(492,499,'#ff6453')
    lane(531,548,'#ff1039')
    for(const x of [104,245,267]){
      strip(s*x,-322,s*(x+5),-322,0,3,'#42092588')
    }
    strip(s*396,-322,s*wall,-214,0,3,'#4b032379')
    strip(s*396,-322,s*403,-318,0,3,'#ff2441')
  }
  for(let i=17;i>=0;i--){
    const q=f=>1/Math.max(.24,(i-phase+f)*1.23)
    const a=q(1), d=q(0)
    c.globalAlpha=Math.min(1,a*6)
    strip(-396,-322,396,-322,q(.037),d,'#280621')
    for(const s of [-1,1]){
      const side=(y,h,from,to,color)=>strip(s*wall,y,s*wall,y+h,q(from),q(to),color)
      strip(s*396,-322,s*wall,-214,q(.037),d,'#280621')
      side(-214,296,.037,0,'#280621')
      strip(s*173,-322,s*217,-322,q(.93),q(.16),'#ff422e')
      strip(s*178,-322,s*211,-322,q(.89),q(.22),'#ffdfb9')
      strip(s*439,-294,s*461,-279,q(.82),q(.09),'#ff5e44')
      side(-114,42,.91,.1,'#ff142e')
      side(-79,6,.91,.1,'#ffae78')
      side(16,20,.81,.07,'#ff2445')
      side(19,5,.81,.07,'#ffcf91')
      side(59,4,.65,.3,'#ffb779')
      strip(s*wall,road,s*366,road,q(.81),q(.07),'#ff042c41')
    }
    const divider=wide?86:26
    strip(divider,road,divider+7,road,q(.71),q(.23),'#ff8a73')
    strip(-281,road,-274,road,q(.71),q(.23),'#ff8a73')
    // Narrow streaks follow the road instead of sliding across the tires.
    if(i>=5)continue
    for(let j=0;j<22;j++){
      const x=(j*397%1031)-515, f=(j*7%19)/24
      strip(x,road,x+1+(j%3),road,q(f+.19),q(f),'#ff617528')
    }
  }
  // Closer pavement moves faster. Fade the brush strokes at both
  // ends so none of the speed lines pop when they wrap around.
  for(let j=0;j<84;j++){
    const u=(travel*.77+j*.6180339)%1
    const x=495*sin(j*38.31), q=1/(1.24-u)
    c.globalAlpha=.36*sin(PI*u)
    strip(x,road,x+.5+j%2,road,q,q+.18*q*q,j%4?'#fa2342':'#ff9964')
  }
  c.globalAlpha=1
  glow(0,0,156,88,'#ff3d25ee')
  glow(0,0,59,32,'#ff9954fa')
  glow(0,0,291,5,'#ff8b4399')
  glow(0,0,25,9,'#fff6ce')
  // Project the front and rear contact patches back into bay units.
  // The overhead lamp runs from .22 to .89, with its center at .555.
  const rearZ=road/(122*size*1.23), noseZ=road/(72*size*1.23)
  const pass=(phase+(noseZ+rearZ)/2-.555+.5)%1
  const flash=sin(pass*PI)**4
  c.translate(left,-89*size);c.scale(size,size)
  c.globalAlpha=flash
  glow(90,192,270,68,'#ff4a2d47')
  c.globalAlpha=1
  // The near flank opens up as the camera swings out. Keep the rear
  // axle pinned and let the front wheel track with the nose.
  const yaw=.115*sway
  const flank=x=>x+(x-114)*yaw
  // Headlights graze the road ahead and the shadow shortens under each bay.
  c.save();c.translate(flank(0),0)
  const beam=gradient(c.createLinearGradient(0,104,0,159),'#ff3e3300','#ff654820','#ff975373')
  path(beam,'M-98 106H46L155 164L-12 153Z')
  path('#ff987445','M-61 132L49 160L26 159Z')
  c.restore()
  c.transform(1,.045,0,1,0,-5)
  glow(192,182,360,49,'#09031cff')
  c.save()
  c.translate(106,205);c.scale(1.06-.07*flash,1);c.translate(-106,-205)
  path('#0c051bb5','M-26 159L70 144L432 155L505 190L456 199L122 214Z')
  c.restore()
  oval(282,191,193,14,'#070513')
  oval(flank(46),160,41,4,'#090617')
  oval(136,210,44,4,'#090617')
  oval(438,195,43,4,'#090617')
  for(const x of [219,438]){
    glow(x,231,117,126,'#ff003aa8')
    glow(x,208,68,141,'#fa042c91')
    for(let j=0;j<31;j++){
      const f=(j*.618+travel*.8)%1
      const y=204+f*f*160, dx=sin(j*47)*53+f*f*52
      c.globalAlpha=.55*sin(PI*f)
      c.fillStyle=j%4?'#ff0c46':'#ff6556'
      c.fillRect(x+dx,y,5+22*f,1+f)
    }
    c.globalAlpha=1
  }
  function wheel(x,y,r){
    c.save();c.translate(x,y);c.scale(r,r)
    path('#060514','M0 -53H40C70 -53 70 53 40 53H0Z')
    oval(0,0,23,53,'#060514')
    oval(-3,0,17,44,'#72112a')
    oval(-2,0,16,42,ink)
    oval(-3,0,13,37,'#281026')
    oval(-4,0,9,33,ink)
    // Short arcs read as spinning rims even at a low frame limit.
    c.scale(.35,1)
    for(let i=0;i<3;i++){
      const a=t*9+i*PI*2/3
      c.beginPath();c.arc(-10,0,38,a,a+.82)
      c.lineWidth=3;c.strokeStyle=i===0?'#ff6e53':'#ac1531';c.stroke()
    }
    oval(-9,0,7,10,'#bc1334')
    c.restore()
  }
  path('#060514','M398 145H478L470 184Q467 196 456 196H418Q400 196 398 181Z')
  wheel(flank(28),125,.68)
  wheel(114,158,1)
  c.translate(0,sin(t*8)*.64+sin(t*4.65)*.95)
  // Roof, canopy, rear haunches and the left flank form one silhouette.
  path(ink,`M${flank(4)} 127l2 -36Q${flank(10)} 78 ${flank(53)} 68L105 22Q123 5 160 4Q260 -2 308 7Q332 10 391 51L448 55L495 77L500 96L494 151L474 174L397 181L164 192L140 184C139 83 93 76 90 163L89 180L${flank(43)} 154C${flank(46)} 66 ${flank(13)} 74 ${flank(9)} 130Z`)
  path(red,`M${flank(3)} 110l5 -20Q${flank(14)} 80 ${flank(54)} 70L108 22Q123 9 161 6Q259 0 309 9Q331 12 388 52L450 56L493 78L479 91L158 99L132 117Q103 69 89 149L${flank(48)} 136Q${flank(40)} 60 ${flank(12)} 107Z`)
  path(hot,`M${flank(23)} 82L${flank(54)} 69L112 19Q133 2 241 5L141 15L78 72L109 69L176 86L153 94L81 79Z`)
  path(cream,`M${flank(40)} 77L111 19Q131 3 221 6L144 12L118 21L${flank(62)} 71Z`)
  path(ink,`M${flank(65)} 71L116 25L148 16L121 66Z M151 20Q221 6 307 15L370 58L206 66Z`)
  path('#54112d','M77 68L124 24L138 21L103 38Z M174 25L246 15L303 18L340 43L277 26Z')
  path(wine,'M123 65L148 20L206 66L174 66Z')
  path(hot,'M144 23L161 35L196 67L184 62Z M306 14L381 55L362 54Z')
  path(cream,'M146 14L166 28L208 62L178 43Z M312 14L333 23L374 51Z')
  // Side mirror and intake.
  c.save();c.transform(1+yaw,0,0,1,flank(0),0)
  path(ink,'M71 77L56 63Q38 66 38 55Q43 48 64 53L65 62L78 74Z')
  path(hot,'M39 56Q46 48 64 53L63 56Z')
  path('#a60726','M43 93L96 105L84 166L49 146Z')
  path(ink,'M53 103L97 108L84 154L63 145Z')
  path(hot,'M30 84L104 92L87 104L47 97Z M46 144L89 169L88 178L44 153Z')
  path(cream,'M40 90L91 101L87 103L48 96Z M46 147L85 170L51 155Z')
  c.restore()
  path('#fb1b31','M85 151Q95 70 134 107L151 145L137 167Q119 59 85 151Z')
  // Shoulder crease, vented engine cover and integrated lip.
  path('#b10526','M109 73L186 57L362 54L451 56L493 79L155 96Z')
  path(ink,'M161 61L366 54L422 72L207 79Z')
  for(let i=0;i<4;i++){
    const x=167+i*10,y=63+i*4
    path('#a80d29','M'+x+' '+y+'l202 -7 8 2 -206 7Z')
  }
  path(hot,'M80 80Q106 56 146 62L188 79L146 74Z M365 54Q425 40 480 70L437 61L421 68Z')
  path(cream,'M90 74Q114 55 152 64L167 71Q130 60 90 74Z M381 51Q429 44 462 63L430 54Z')
  path('#f32132','M106 81L164 80L486 69L498 76L486 86L159 98Z')
  path(cream,'M114 81L486 69L441 74L162 84Z')
  path(wine,'M136 90L160 92L490 79L483 85L162 103Z')
  // The moving ceiling light is clipped to the painted surfaces and glass.
  c.save()
  c.clip(new Path2D('M65 72L118 20Q152 -3 307 10L384 52L447 55L488 72L154 88Z'))
  c.globalAlpha=.9*flash
  const y=pass*113-15
  c.translate(0,y)
  path('#ff8a664b','M54 0L393 -8L468 2L88 13Z')
  path('#ffd2a2b8','M112 0L187 -2L209 4L132 7Z M292 -6L332 -7L351 0L311 1Z')
  c.restore()
  // The side lights rake across the intake and rear fender as they pass.
  c.save()
  c.clip(new Path2D('M9 89L104 72L158 93L138 118Q104 75 88 136L49 128L35 94Z'))
  c.globalAlpha=sin(PI*pass)
  c.translate(204*pass-50,0)
  path('#ffb58385','M-12 68H20L44 138H31Z M28 68H32L61 138H55Z')
  c.restore()
  path('#990422','M136 119L165 135L486 119L495 110L490 148L477 161L172 178L146 174Z')
  path('#f3162c','M140 129L180 141L491 123L489 133L175 157L144 148Z')
  c.save()
  c.globalAlpha=flash
  path('#ff714966','M144 130L178 141L491 123L489 128L176 149Z')
  c.restore()
  path(ink,'M157 151L216 159L238 149L411 141L427 149L488 137L471 173L161 191Z')
  path('#49102a','M245 154L401 145L422 168L230 180Z')
  for(let i=0;i<6;i++){
    const x=252+i*28
    path('#070613','M'+x+' '+(157-i*1.6)+'l12 25 -15 -1Z')
  }
  for(const [x,y] of [[190,168],[450,154]]){
    oval(x,y,17,8,'#8e2540');oval(x+1,y+1,15,7,ink)
  }
  // A single continuous strip wraps onto the flank. The outer lamps
  // throw a wider pool of red onto the pavement below.
  path('#ff0028','M127 99L161 104L495 89L482 108L412 121L232 129L161 125Z')
  path('#ff7556','M129 100L162 106L493 91L481 102L413 114L235 123L164 120Z')
  path('#fff6ce','M131 101L163 107L491 92L480 98L412 108L233 116L163 114Z')
  path(ink,'M202 119L227 107L425 98L448 107L403 117L235 125Z')
  path('#ff3850','M140 103L166 109L485 93L466 101L172 115Z')
  path('#ffefd5','M149 106L167 110L483 94L462 99L171 114Z')
  glow(194,113,123,38,'#ff0028a0')
  glow(451,101,119,35,'#ff002897')
  path('#fff5d2','M149 106L168 109L485 94L461 98L171 113Z')
  glow(188,112,104,4,'#ffb695ac')
  glow(450,98,130,4,'#ffb695ac')
  c.restore()
})

