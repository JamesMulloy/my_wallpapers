'use strict';

// One drawing, two registered textures. The second one records the leadwork,
// a separate glass sample for each pane and the material used by the glazier.
function makeWindow(width, height) {
  const W = Math.max(490, 1000 * width / height);
  const scale = Math.min(1.8, 6200 / W, Math.max(1.24, 1.28 * height / 1000));
  function surface() {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(W * scale);
    canvas.height = Math.round(1000 * scale);
    const c = canvas.getContext('2d', { alpha: false });
    c.scale(canvas.width / W, canvas.height / 1000);
    c.lineJoin = c.lineCap = 'round';
    return c;
  }
  const paint = surface(), foil = surface();
  let seed = 4077, material = 0;
  const random = () => ((seed = (Math.imul(seed, 1664525)+1013904223) >>> 0) / 4294967296);
  const pick = list => list[Math.floor(random()*list.length)];
  const grad = (x,y,u,v,...inks) => {
    const g = paint.createLinearGradient(x,y,u,v);
    inks.forEach((ink,i) => g.addColorStop(i/(inks.length-1), ink));
    return g;
  };
  const path = p => typeof p === 'string' ? new Path2D(p) : p;
  function piece(p, color, lead = 4) {
    const shape = path(p);
    if (color) {
      paint.fillStyle = color;
      paint.fill(shape);
      foil.fillStyle = 'rgb(255,' + Math.floor(12+231*random()) + ',' + material + ')';
      foil.fill(shape);
    }
    if (lead) {
      paint.lineWidth = foil.lineWidth = lead;
      paint.strokeStyle = '#151720';
      foil.strokeStyle = '#000';
      paint.stroke(shape);
      foil.stroke(shape);
    }
    return shape;
  }
  function group(x,y,sx,sy,angle,draw,mask) {
    for (const c of [paint,foil]) {
      c.save();
      c.translate(x,y);
      c.rotate(angle);
      c.scale(sx,sy);
      if (mask) c.clip(path(mask));
    }
    draw();
    paint.restore();
    foil.restore();
  }
  const clip = (shape, draw) => group(0,0,1,1,0,draw,shape);
  const line = (p,lead) => piece(p,null,lead);
  const poly = (coords,ink,lead) => piece('M'+coords.join(' ')+'Z',ink,lead);
  function ellipse(x,y,rx,ry,ink,lead,angle=0) {
    const p = new Path2D();
    p.ellipse(x,y,rx,ry,angle,0,Math.PI*2);
    return piece(p,ink,lead);
  }
  function rect(x,y,w,h,color,lead) {
    const p = new Path2D();
    p.rect(x,y,w,h);
    return piece(p,color,lead);
  }

  const sun = W*(W>2750 ? .606 : W<1100 ? .636 : .569);
  const bird = W*(W>2750 ? .254 : .241);
  const d = { W, sun, bird, random,pick,grad,piece,group,clip,line,poly,ellipse,rect,
    glass: value => { material = value; } };
  if (W>=1510) {
    atitlan(d);
    tikal(d);
    forest(d);
    quetzal(d);
    orchids(d);
  } else {
    // A taller frame has its own arrangement. Keep the feather and petal
    // geometry proportional while stacking the near subjects at two heights.
    const b=Math.min(1,W/1320);
    const a=Math.min(1,W/1160);
    const left=W*(.329-.067*b);
    group(sun-871,0,1,1,0,()=>atitlan({...d,W:1530,sun:871}));
    group(W-1510*b,655*(1-b),b,b,0,()=>tikal({...d,W:1510,base:660+366/b}));
    const bird=left/a;
    group(0,535*(1-a),a,a,0,()=>{
      const detail={...d,W:W/a,bird,scale:a};
      forest(detail);
      quetzal(detail);
    });
    group(W-1510*a,1000*(1-a),a,a,0,()=>orchids({...d,W:1510}));
  }
  // A slender perimeter came and three rows of hand-cut border glass.
  material = 0;
  const trim = ['#ab662e','#ddb764','#8e572c','#c58b42'];
  function border(len) {
    const count = Math.round(len/74);
    rect(0,0,len,23,'#0e242b',3);
    for (let i=0; i<count; i++) {
      const x = i*len/count, l = len/count;
      rect(x,7,l,10,pick(['#00777e','#01535e','#085868','#123d54']),2);
      rect(x,17,l,5,pick(trim),1.8);
      if (i%3===1) poly([x-10,12,x,5,x+10,12,x,19], '#d99d44',2.1);
    }
  }
  border(W);
  group(W,1000,1,1,Math.PI,()=>border(W));
  group(0,1000,1,1,-Math.PI/2,()=>border(1000));
  group(W,0,1,1,Math.PI/2,()=>border(1000));
  for (const x of [16,W-16]) for (const y of [16,984]) {
    ellipse(x,y,13,13,'#b58440',3);
    ellipse(x,y,8,8,'#0ca28b',2.5);
  }
  return { color: paint.canvas, foil: foil.canvas, sun: sun/W, W };
}
