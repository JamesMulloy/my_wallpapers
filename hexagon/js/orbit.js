'use strict';

function compileProgram(gl,vertex,fragment) {
  const program=gl.createProgram();
  for (const [kind,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const shader=gl.createShader(kind);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  return program;
}

function createOrbit(gl,images){
  const program=compileProgram(gl,vertex,fragment);
  const loc=name=>gl.getUniformLocation(program,name);
  const size=loc('size'), view=loc('view'), light=loc('light'), clock=loc('clock');
  const scene=loc('scene'),drift=loc('drift'),starLight=loc('starLight');
  let unit=0;
  function texture(name,data,repeatY=false,gray=false) {
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    const target=gl.TEXTURE_2D;
    gl.texImage2D(target,0,gray?gl.R8:gl.RGBA8,gray?gl.RED:gl.RGBA,gl.UNSIGNED_BYTE,data);
    gl.texParameteri(target,gl.TEXTURE_WRAP_T,repeatY?gl.REPEAT:gl.CLAMP_TO_EDGE);
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(target);
    gl.uniform1i(loc(name),unit++);
  }
  let seed=84904;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  texture('saturn',images.sat);
  texture('polar',images.hex,false,true);
  texture('terrain',images.terrain);
  texture('galaxy',images.field);
  const stars=starField(rand);
  texture('stars',stars,true);
  stars.width=images.rhea.width;
  stars.height=images.rhea.height;
  const ctx=stars.getContext('2d');
  ctx.drawImage(images.rhea,0,0);
  const pixels=ctx.getImageData(0,0,stars.width,stars.height);
  for(let i=0;i<pixels.data.length;i+=4)pixels.data[i]=pixels.data[i+1];
  texture('rhea',pixels,false,true);
  stars.width=stars.height=0;
  const frame={};
  const satellites=createSatellites(gl),belt=createBelt(gl,rand);
  return (t,v,s)=>{
    const w=v.w+v.gap;
    const wide=Math.max(0,Math.min(1,(w-1950)/1720));
    const narrow=Math.max(0,Math.min(1,(1660-w)/1030));
    const dx=(v.dx*.49+9*Math.sin(t*.027))*(1-.7*narrow);
    const dy=v.dy*.48+7*Math.sin(.036*t);
    const x=w*(.617+.091*wide-.117*narrow)+dx, y=540+wide+57*narrow+dy;
    const radius=Math.min(250+wide*4,w*.19)*s.zoom*.01;
    Object.assign(frame,{w,dx,dy,x,y,radius,wide,narrow});
    gl.useProgram(program);
    gl.uniform4f(scene,x,y,radius,wide);
    gl.uniform2f(drift,dx,dy);
    gl.uniform1f(starLight,s.stars*.01);
    gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
    gl.uniform3f(size,v.w,v.h,v.h/gl.drawingBufferHeight);
    gl.uniform4f(view,v.dx,v.dy,v.gap,s.moons?1:0);
    gl.uniform2f(light,s.brightness*.01,s.rings*.01);
    gl.uniform1f(clock,t);
    gl.drawArrays(gl.TRIANGLES,0,3);
    belt(t,v,s,frame);
    satellites(t,v,s,frame);
  };
}

function starField(rand) {
  const sky=document.createElement('canvas');
  sky.width=4096; sky.height=1536;
  const c=sky.getContext('2d',{alpha:false});
  c.globalCompositeOperation='lighter';
  const colors=['255,212,200','155,187,255','211,227,255','250,229,255','195,220,255'];
  // A few star-forming knots sit within the faint oblique band.
  for(let i=0;i<26400;i++){
    const m=rand()**9, r=.32+m*.72;
    const x=rand()*4096;
    const y=i<26000 ? rand()*1536 : 145+.5*x+(rand()+rand()+rand()-1.5)*286;
    if(y>1536 || y<0)continue;
    const rgb=colors[Math.floor(rand()*colors.length)];
    c.fillStyle='rgba('+rgb+','+(.24+rand()*.42+.33*m)+')';
    c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fill();
    if(m<.918)continue;
    const power=rand()**6;
    const radius=4+power*25;
    const g=c.createRadialGradient(x,y,0,x,y,radius);
    for(const [t,a] of [[0,.93],[.065,.51],[.19,.113],[.48,.031],[1,0]]) g.addColorStop(t,'rgba('+rgb+','+a+')');
    c.fillStyle=g; c.fillRect(x-radius,y-radius,2*radius,2*radius);
    if(power>.54){
      const length=radius*.56;
      c.save(); c.translate(x,y); c.rotate(.155);
      for(let j=0;j<4;j++){
        c.rotate(Math.PI/2);
        const ray=c.createLinearGradient(0,0,length,0);
        ray.addColorStop(0,'rgba('+rgb+',.76)'); ray.addColorStop(1,'rgba('+rgb+',0)');
        c.fillStyle=ray;
        c.beginPath(); c.moveTo(0,-.86); c.lineTo(length,0); c.lineTo(0,.86); c.fill();
      }
      c.restore();
    }
  }
  return sky;
}
