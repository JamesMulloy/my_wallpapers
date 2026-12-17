'use strict';

function createScene(renderer) {
  const { tri, strip, sprite, visible } = renderer;
  const { sin, cos, PI, abs, max, min } = Math;
  const tau = PI * 2;
  const fract = x => x - Math.floor(x);
  const clamp = x => min(1, max(0, x));
  const fade = (p, duration) => clamp(min(p, 1 - p) / duration);
  let seed = 5921;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const gold = [1, .39, .055], flame = [1, .81, .33], pearl = [.67, .87, 1];
  const ink = [.048, .063, .117], wine = [.31, .055, .064], scarlet = [.95, .13, .038];

  const lights = [
    [357,453], [451,454], [527,476], [609,495], [697,510], [793,521],
    [886,527], [973,530], [1056,529], [1133,525], [1208,520], [1279,514],
    [1346,505], [1409,494], [1463,483], [1518,468], [1563,464]
  ];
  const halls = [
    [1678,232,48], [1675,274,55], [1675,316,60], [1674,360,68], [1674,411,84],
    [1803,430,44], [1905,413,54], [1980,400,77], [1870,546,70], [1610,472,48]
  ];
  const stars = Array.from({length: 94}, () => {
    const x = 341 + random()*1500;
    const y = 12 + random() * (x < 670 ? 105 : x < 1280 ? 75 : 96);
    return { x, y, r: .72 + random()*1.35, phase: random()*tau };
  });
  function light(t) {
    sprite(476, 251, 308, 279, gold, .102 + .027*sin(.47*t));
    for (const {x,y,r,phase} of stars) {
      const a = .5 + .5*sin(t*r + phase);
      sprite(x, y, r, r, pearl, a);
      if (r > 1.92) {
        sprite(x, y, 1.25, 7, pearl, a*a*.55);
        sprite(x, y, 5, 1, pearl, a*a*.55);
      }
    }
    for (let i = 0; i < lights.length; i++) {
      const [x,y] = lights[i];
      const wave = .5 + .5*cos(t*.64 - i*.59);
      const flicker = .86 + .09*sin(t*4.8+i*4) + .05*cos(t*9-i);
      sprite(x, y, 39, 36, gold, flicker*(.27+.31*wave));
      sprite(x, y, 7, 12, flame, .57*flicker);
    }
    for (let i = 0; i < halls.length; i++) {
      const [x,y,w] = halls[i];
      sprite(x, y, w*1.7, w*.55, gold, .17 + .06*sin(1.3*t+i) + .028*sin(3*t-i));
      sprite(x + .44*w*sin(.52*t+i*5), y, 25, 12, flame, .11 + .08*sin(2*t+i));
    }
  }

  // Each row traces a waterfall's center and half-width from lip to spray.
  const falls = [
    [[1248,469,28], [1239,473,28], [1232,483,26], [1225,509,25]],
    [[1292,585,22], [1286,592,22], [1279,615,21], [1270,671,26]],
    [[1307,583,6], [1300,599,5], [1292,656,5]],
    [[1641,620,6], [1635,635,6], [1624,694,8]],
    [[856,448,5], [853,460,5], [849,500,6]],
    [[1296,350,5], [1291,361,5], [1287,400,7]],
    [[797,389,3], [791,396,3], [782,426,4]]
  ].map((path,i) => ({path, flow:[path[0][2]*.51, 6.8+i*.41, 0]}));
  const mist = [
    [687,409,215,29,-.14], [974,404,160,32,-.33], [1330,405,181,38,-.21],
    [1121,478,156,28,-.2], [665,464,211,22,-.06], [911,491,196,29,-.04],
    [514,555,157,41,-.19], [815,593,232,49,.12], [1067,574,202,29,-.05],
    [946,649,261,56,.14], [1200,651,243,67,-.12], [1443,667,215,57,-.07],
    [1727,672,233,48,-.21], [393,647,207,42,-.18], [1174,711,228,52,.06]
  ].map(([x,y,w,h,angle],i) => ({x,y,w,h,angle,wind:[i*7.2, i*24.51, .16+random()*.17]}));
  function valley(t, amount, view) {
    for (const {path,flow} of falls) {
      const top = path[0][1], height = path[path.length-1][1] - top;
      for (let i = 1; i < path.length; i++) {
        const [x,y,w] = path[i-1], [xx,yy,ww] = path[i];
        strip(x-w,y,x+w,y,xx-ww,yy,xx+ww,yy,flow,.76,3,(y-top)/height,(yy-top)/height);
      }
    }
    if (amount) for (const {x,y,w,h,angle,wind} of mist) {
      const depth = y>530 ? .55 : -.36;
      sprite(x-depth*view.dx, y-depth*view.dy+4*sin(.21*t+x), w, h, wind, amount*(y>530 ? .006 : .0046), 2, angle);
    }
  }

  // Seed staggered releases in the courtyard, the far garden and near the gate.
  // The closest lanterns rise fastest and drift out of the top of the frame.
  const lanterns = Array.from({length:60}, (_,i) => ({
    id:i, gate:i%5===2, garden:i%5===4, phase:fract(i*.618034 + .32), depth:random()**2,
    period:41+random()*39, wind:random(), spread:random(), heat:[1,0,0]
  })).sort((a,b) => a.depth-b.depth);

  function festival(t, count, view) {
    for (const l of lanterns) {
      if (l.id >= count) continue;
      const {id,gate,garden,depth,period,wind,spread,heat} = l;
      const p = fract(t/period + l.phase);
      const breeze = sin(.32*t + id*7);
      const near = (depth*2.2 - .42)*min(1, 3*p);
      const x = (gate ? 415 : garden ? 1930 : 1480) + (spread-.5)*235 - view.dx*near
        - (gate ? 248 : garden ? 195 : 510+wind*490)*p + (20+wind*50)*sin(5.2*p) + 8*breeze;
      const y = (garden ? 380 : 461) - 537*p + 20*sin(id*3) + 3*cos(t*.64+id) - view.dy*near;
      const r = 1.6 + (1.35+depth*(garden ? 5 : 12)) * (.45 + 1.1*p);
      const a = fade(p,.09) * (.78 + .22*depth);
      const tilt = -.13 + .14*sin(.76*t + id) + .07*breeze;
      heat[0] = .94 + .09*sin(5*t+id) + .05*sin(11*t-id);
      sprite(x, y, r*5.4, r*5.4, gold, .42*a*heat[0]);
      sprite(x, y, r, r*1.34, heat, a, 4, tilt);
      sprite(x, y+r*.59, r*1.49, r*1.23, gold, .55*a*heat[0]);
      if (depth > .42) for (let i=0; i<3; i++) {
        const q = fract(t*.58 + i/3 + id*.7);
        sprite(x + r*(.16 + q*sin(i*33+q*4)), y + r*(1.2+q*2.9),
          .85, 1.5, flame, a*(1-q));
      }
    }
  }

  const sparks = Array.from({length: 156}, () => ({
    x: random()*2250, p: random(), speed: .03 + random()*.059, size: .8+random()*2.1
  }));
  function fireflies(t, view) {
    for (const {x,p,speed,size} of sparks) {
      const life = fract(t*speed + p);
      const xx = x - 88*life + 14*sin(t*.72+x) - view.dx*size*.58;
      const yy = 724 - 301*life + 25*sin(x) + 8*cos(t*.85+x) - view.dy*size*.58;
      const a = fade(life,.27)*(.56+.43*sin(x+t*1.71));
      sprite(xx, yy, size*4, size*4, gold, a*.35);
      sprite(xx, yy, size, size, flame, a);
    }
  }

  // A short flock followed by a long stretch of clear sky. Project two hinged
  // wing sections per side, with the wrists trailing the shoulder stroke.
  function flock(t, view) {
    const p = fract(t/81 + .376);
    if (p > .70) return;
    for (let i = 0; i < 9; i++) {
      const side = i%2 ? 1 : -1;
      const x = 1780 - p*3450 + i*28 + sin(i*3)*10 + view.dx*.48;
      const y = 227 + 42*sin(x*.0048) + side*i*8.2 + 6*sin(i*4+t*.6) + view.dy*.48;
      const a = clamp((1550-x)/175)*clamp((x-150)/170)*.96;
      if (!a) continue;
      const s = .71 + .18*cos(i*5) + .31*cos((x-475)*.004);
      if (!visible(x, y, 21*s, 28*s)) continue;
      const beat = t*(5.7+.06*i)+i*4;
      const flap = clamp(.62 + .54*sin(t*.87+i*2));
      const shoulder = .17 + flap*.94*sin(beat);
      const tip = -.04 + flap*.91*sin(beat-.87);
      const bank = .28*sin(t*.68+i);
      const pitch = .158*cos(x*.0048);
      const body = y + s*1.55*shoulder;
      function feather(ax,ay,bx,by,cx,cy) {
        tri(x+s*ax,body+s*(ay+pitch*ax),x+s*bx,body+s*(by+pitch*bx),
            x+s*cx,body+s*(cy+pitch*cx),ink,a);
      }
      for (let sign=-1; sign<=1; sign+=2) {
        const wx = -1.4 + sign*4*cos(shoulder), wy = -10*sin(shoulder+sign*bank);
        const ex = wx + sign*3.8*cos(tip) + 2.3, ey = wy - 11*sin(tip+sign*bank);
        feather(-3,0,4,0,wx-2.1,wy);
        feather(wx-2.1,wy,wx+3.7,wy,4,0);
        feather(wx-2.1,wy,wx+3.7,wy,ex,ey);
        for (let k=0; k<4; k++) {
          const fx = wx-1.7+1.31*k;
          feather(fx,wy,fx+1.7,wy,ex+k*1.26,ey+(wy-ey)*k*k*.036);
        }
      }
      // Streamlined belly, outstretched neck, bill and trailing legs.
      feather(-6,0,-1,-1.9,7,.5);
      feather(-6,0,.5,1.6,7,.5);
      feather(-14,-1.4,-1,-1.2,-3,.45);
      feather(-15,-1,-12,-2,-11,-.53);
      feather(-18,-.84,-13,-1.28,-13,-.68);
      feather(3,-.67,3,.74,16,1.38);
      feather(3,.05,4,1,15,2.11);
    }
  }

  // Sampled deck height every 40 painting units. Keep the leading foot planted
  // for half a stride, then lift the heel as the body passes over the ankle.
  const deck = [484,495,504,513,521,526,533,539,541,544,546,547,548,548,
    547,545,543,540,537,534,531,524,519,511,504,495];
  const straw = [.76,.35,.102], coat = [.08,.119,.172];
  function traveler(t) {
    const cycle = (t + 25) % 146;
    if (cycle > 125) return;
    const x = 480 + cycle*8;
    const k = cycle/5, j = min(24, Math.floor(k));
    const slope = (deck[j+1]-deck[j])/40;
    const y = deck[j] + slope*(x-480-j*40) - 2.45;
    const a = fade(cycle/125,.033);
    const phase = cycle*.66;
    const b = y - abs(cos(tau*phase))*.76;
    const scale = 1 + .17*((x-974)/500)**2;
    function facet(c, ax,ay, bx,by, cx,cy) {
      tri(x+ax*scale,b+ay*scale, x+bx*scale,b+by*scale, x+cx*scale,b+cy*scale,c,a);
    }
    for (let side=0; side<1; side+=.5) {
      const p = fract(phase+side);
      const foot = p < .5 ? 3-12*p : -3*cos(tau*(p-.5));
      const lift = p < .5 ? 0 : 2.15*sin(tau*(p-.5));
      const ankle = (y-b)/scale + foot*slope - lift;
      const knee = foot*.55 + lift*.95;
      const leg = side ? ink : coat;
      facet(leg,-2,-12,2,-12,knee-1.2,-5);
      facet(leg,knee-1.2,-5,knee+1.3,-5,2,-12);
      facet(leg,knee-1.2,-5,knee+1.3,-5,foot-1,ankle);
      facet(leg,foot-1,ankle,foot+1,ankle,knee+1.3,-5);
      facet(ink,foot-1,ankle,foot+3,ankle+3*slope,foot,-1.7+ankle);
    }
    // Hem, layered cloak and straw traveling hat.
    const hem = -10+1.25*sin(t*3);
    facet(wine,-2,-26,hem,-6,5,-7);
    facet(ink,-3,-28,hem,-8,4,-7);
    facet(coat,-2,-28,4,-26,6,-8);
    facet(ink,-2,-28,6,-8,-6,-9);
    facet(coat,-3,-24,hem,-8,-2,-15);
    facet(wine,2,-27,9,-16,3,-13);
    facet(ink,2,-26,10,-18,6,-14);
    facet(ink,-2,-32,4,-32,2,-23);
    facet(ink,-3,-32,3,-30,-1,-22);
    facet(straw,1,-36,-9,-30,11,-31);
    facet(ink,1,-35,-9,-30,11,-30);
    facet(straw,1,-35,7,-30,10,-30);
    facet(ink,-9,-30,11,-30,2,-28);
    facet(scarlet,-4,-26,4,-27,-2,-23);
    let sx = -2, sy = -25;
    for (let i=1; i<=12; i++) {
      const nx = -2-i*1.98, ny = -25 + i*.35 + i*.19*sin(5*t-i*.56) + i*.21*sin(2*t-i*.23);
      const w = (13-i)*.199;
      strip(x+sx*scale,b+sy*scale,x+sx*scale,b+(sy+w+.2)*scale,
        x+nx*scale,b+ny*scale,x+nx*scale,b+(ny+w)*scale,scarlet,a);
      sx=nx; sy=ny;
    }
    const lx = 12+1.25*cos(tau*phase), ly = -16.8+sin(phase*tau);
    facet(ink,6,-18,lx,-23,8,-16);
    facet(wine,lx,-23,lx+.7,-23,lx,-17);
    sprite(x+lx*scale,b+ly*scale,27,26,gold,a*.73);
    sprite(x+lx*scale,b+ly*scale,3.1,4,flame,a,4);
    sprite(x+lx*scale,b+(ly+1)*scale,5,6,flame,a);
  }

  // A seven-lobed leaf mesh folded about its midrib. The light changes as
  // individual lobes turn over, and the stem follows the same tumbling motion.
  const maple = [[-.24,.26],[-.69,.44],[-.45,.05],[-1,-.1],[-.46,-.23],
    [-.74,-.83],[-.18,-.45],[0,-1.22],[.2,-.48],[.75,-.8],[.47,-.24],
    [1,-.08],[.42,.08],[.68,.47],[.14,.3],[.035,.23],[.12,.9],[-.03,.24],[-.24,.26]];
  const leaves = Array.from({length: 38}, (_,i) => ({
    x: i%3 ? random()*2320 : 2150+random()*235, p: random(), s: 2.4+random()**2*9,
    rate: random()*.8+.7, color:[0,0,0]
  }));
  function autumn(t, view) {
    for (const {x,p,s,rate,color} of leaves) {
      const f = fract(p + t*(.023+s*.0028)*rate);
      const sway = t*rate*1.46 + x;
      const cx = x - 396*f + sin(sway)*18 + sin(7*f+p*52)*52 - view.dx*s*.21;
      const cy = -36 + 806*f + 9*sin(sway*1.9) - view.dy*s*.21;
      if (cx < -18 || cx > 2190 || !visible(cx, cy, 2*s, 2*s)) continue;
      const angle = sway*.64 + sin(sway)*.73;
      const ca = cos(angle)*s, sa = sin(angle)*s, roll = cos(sway*1.78);
      const fold = .26*sin(sway*1.78);
      let lastX, lastY;
      for (let i = 0; i < maple.length; i++) {
        const [u,v] = maple[i];
        const xx = u*roll + abs(u)*fold;
        const px = cx + ca*xx - sa*v, py = cy + sa*xx + ca*v;
        const lum = .61+.26*abs(roll)+.12*sin(i*2+x);
        color[0] = lum; color[1] = lum*(.078+.17*p); color[2] = .055;
        if (i) tri(cx,cy,lastX,lastY,px,py,color,.97);
        lastX = px; lastY = py;
      }
    }
  }

  return function draw(t, view, settings) {
    renderer.begin(view);
    light(t);
    valley(t, settings.mist, view);
    if (settings.birds) flock(t, view);
    if (settings.traveler) traveler(t);
    festival(t, settings.lanterns, view);
    fireflies(t, view);
    if (settings.leaves) autumn(t, view);
    renderer.flush(t, view);
  };
}
