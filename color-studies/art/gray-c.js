study('The Long Stakeout','Silver light cuts through the blinds as smoke curls past a turned-up collar.',(ctx,t)=>{
  const c=ctx, ink='#101114', {sin,cos}=Math;
  let seed=1947;
  const rnd=()=> (seed=seed*16807%2147483647)/2147483647;
  const rect=(fill,x,y,w,h)=>{c.fillStyle=fill;c.fillRect(x,y,w,h)};
  const shape=(fill,d)=>{c.fillStyle=fill;c.fill(new Path2D(d))};
  const grad=(g,...colors)=>{colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g};
  const light=(x,y,r,...colors)=>grad(c.createRadialGradient(x,y,0,x,y,r),...colors);
  c.save();
  rect(light(402,240,534,'#c6c9c8','#72777a','#33373b','#161719'),0,0,960,540);
  c.save();
  c.transform(1,-.065,0,1,650,0);
  rect('#14161a',-24,0,300,590);
  rect(grad(c.createLinearGradient(0,0,0,490),'#92969b','#fffef6','#9da2a5'),0,0,239,520);
  for(let x=0;x<224;x+=28){
    const y=218+110*rnd();
    rect('#52586066',x,y,28,520-y);
    rect('#52586055',x+6,y-12,14,12);
    for(let j=0;j<20;j++) if(rnd()<.4) rect('#ffffeb85',x+4+j%3*8,y+6+12*(j/3|0),4,6);
  }
  rect('#252629',146,0,13,520);
  for(let i=0;i<16;i++){
    rect('#1e2024',-6,i*33,254,20);
    rect('#63676b',-6,i*33+19,254,1);
  }
  c.restore();
  const ray=grad(c.createLinearGradient(160,0,650,0),'#fffff900','#fffff92b','#fffff96a','#fffff955');
  for(let i=-1;i<13;i++){
    const y=i*33+20;
    shape(ray,`M650 ${y} v13 l-684 277 v-30Z`);
  }
  rect(light(405,255,300,'#fffcf0aa','#e4e7e528','#ffffff00'),0,0,960,540);
  for(let i=0;i<640;i++){
    const x=rnd()*780+155,y=rnd()*550,r=.3+rnd()*1.4;
    rect('#fffff766',x+5*sin(i+t*.2),y+7*cos(i+t*.29),r,r);
  }
  // The crown, ribbon and curled brim lean forward over the eye.
  shape(ink,'M178 221 Q198 181 215 154 Q222 142 243 146 L333 160 Q349 162 350 179 L354 240Z');
  shape('#323438','M208 176 L219 155 Q225 145 248 150 L337 164 Q295 162 273 171 Q238 158 208 176');
  shape('#08090b','M188 196 Q252 218 353 219 L355 241 L174 220Z');
  shape(ink,'M202 223 L344 234 L355 254 L352 263 L368 283 Q370 287 356 288 L357 295 L351 299 L356 303 L352 309 Q357 324 346 327 L311 327 L296 376 L170 329 L215 298 Q197 275 202 223');
  shape('#414347','M336 247 L351 253 L349 265 L365 283 L351 281 L343 272 L347 268 L334 266 L345 262Z');
  shape('#848588','M352 263 L368 284 L365 285Z M353 286 L357 295 L341 292Z M351 309 L353 320 L346 314Z');
  shape('#08090b','M120 193 Q174 227 349 229 Q395 230 416 250 Q362 262 267 249 Q131 231 120 193');
  shape('#77797b','M280 226 Q392 223 416 250 Q390 233 352 232Z');
  shape('#090a0d','M0 540 L0 441 Q46 385 155 356 L133 278 L240 307 L302 365 L323 338 L370 369 L362 389 Q403 430 427 540Z');
  shape('#383b40','M133 278 L244 304 L302 365 L330 451 L239 310Z M302 365 L323 338 L370 369 L329 356 L320 385Z');
  shape('#1e2024','M155 356 L278 404 L214 396 L325 516 L175 409 L198 396 L85 387Z');
  shape('#65676a','M133 278 L242 303 L286 347 L238 308Z M363 389 Q405 430 427 540 Q395 425 363 389');
  shape('#55575b','M350 298 L412 305 L411 310 L349 301Z');
  shape('#e3e2db','M355 298 L406 303 L406 306 L355 300Z');
  rect('#fff',410,305,2,4);
  for(let j=0;j<26;j++){
    c.beginPath();
    for(let i=0;i<=110;i++){
      const f=i/110,a=f*10-t*.54+j*.055;
      c.lineTo(411+f*(59+40*sin(a)+j*1.3),305-175*f+f*14*cos(a*1.5));
    }
    c.strokeStyle='#ffffff0c'; c.lineWidth=1.5; c.stroke();
  }
  rect(light(470,260,548,'#07090b00','#07090b0a','#07090bbf'),0,0,960,540);
  rect(grad(c.createLinearGradient(0,353,0,540),'#090a0c00','#090a0cf5'),0,353,960,187);
  for(let i=0;i<32000;i++) rect(i%2?'#ffffff10':'#00000016',rnd()*960,rnd()*540,1,1);
  c.restore();
});
