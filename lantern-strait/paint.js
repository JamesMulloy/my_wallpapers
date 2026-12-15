'use strict';

// A small set of drawing tools shared by the scenery and the sailmaker.
function painter(width,height,seed) {
  const canvas=document.createElement('canvas');
  canvas.width=width; canvas.height=height;
  const g=canvas.getContext('2d',{willReadFrequently:true});
  const rnd=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  const range=(a,b)=>a+(b-a)*rnd();
  const pick=list=>list[Math.floor(rnd()*list.length)];
  function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h);}
  function gradient(x,y,u,v,...colors) {
    const p=g.createLinearGradient(x,y,u,v);
    colors.forEach((c,i)=>p.addColorStop(i/(colors.length-1),c));
    return p;
  }
  function draw(shape,fill,stroke,weight=1) {
    let p;
    if(typeof shape==='string') p=new Path2D(shape);
    else if(Array.isArray(shape)) {
      p=new Path2D(); p.moveTo(shape[0],shape[1]);
      for(let i=2;i<shape.length;i+=2) p.lineTo(shape[i],shape[i+1]);
      if(fill)p.closePath();
    } else p=shape;
    if(fill){g.fillStyle=fill;g.fill(p);}
    if(stroke){g.strokeStyle=stroke;g.lineWidth=weight;g.stroke(p);}
    return p;
  }
  const line=(x,y,u,v,c,width)=>draw([x,y,u,v],null,c,width);
  function ellipse(x,y,w,h,c) {
    g.beginPath();g.ellipse(x,y,w,h,0,0,2*Math.PI);g.fillStyle=c;g.fill();
  }
  function halo(x,y,w,h,c,opacity=1,blend='lighter') {
    g.save();g.translate(x,y);g.scale(w,h);
    const p=g.createRadialGradient(0,0,0,0,0,1);
    p.addColorStop(0,c);p.addColorStop(.25,c+'9a');p.addColorStop(.6,c+'36');p.addColorStop(1,c+'00');
    g.globalCompositeOperation=blend;
    g.globalAlpha*=opacity;
    rect(-1,-1,2,2,p);g.restore();
  }
  function grain(amplitude) {
    const img=g.getImageData(0,0,width,height), d=img.data;
    for(let i=0;i<d.length;i+=4) {
      const k=(rnd()+rnd()-1)*amplitude;
      d[i]+=k;d[i+1]+=k;d[i+2]+=k;
    }
    g.putImageData(img,0,0);
  }
  return {canvas,g,rnd,range,pick,rect,gradient,draw,line,ellipse,halo,grain};
}
