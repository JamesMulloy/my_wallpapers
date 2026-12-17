'use strict';

// x is measured from the seam in half-screen widths. Heights use screen units.
function fractureMesh() {
  const worlds = [
    // index, x, y, height, width/height, yaw, roll, clockwise outline
    [0,-.177,.308,.255,.83,-.32,-.51, [[0,.03],[.69,.26],[1,.84],[.68,1],[.27,.73]]],
    [1, .195,.728,.254,1.14,.42,-.46, [[0,.44],[.54,.15],[1,0],[.79,.64],[.24,1]]],
    [2, .334,.168,.188,.69,-.29,.65, [[0,.37],[.77,0],[1,.46],[.31,1],[.09,.75]]],
    [3,-.294,.822,.196,.67,.34,.6, [[0,.36],[.67,.01],[1,.11],[.76,.82],[.22,1]]]
  ];
  let state = 2172;
  function random() {
    state = (Math.imul(1664525,state) + 1013904223) >>> 0;
    return state / 4294967296;
  }

  const data = [], indices = [];
  function shard(id,x,y,h,ratio,yaw,roll,outline) {
    const seed = random()*6.28;
    const point = (p,s,z) => [(p[0]-.5)*ratio*s,(p[1]-.5)*s,z];
    const inner = [], ridge = [], base = [], back = [];
    for (const p of outline) {
      inner.push(point(p, id < 0 ? .43 : .68+random()*.29, .027));
      ridge.push(point(p,.993,.009+random()*.01));
      base.push(point(p,1,0));
      back.push(point(p,.986,id < 0 ? -.09 : -.066));
    }
    // Flat shader inputs come from the last vertex of each triangle.
    // Only that corner needs a unique record for the facet's optical offset.
    const shared = new Map();
    function vertex(v,kind,facet) {
      const index = data.length/13;
      data.push(...v, x,y,h,ratio, yaw,roll,seed,id, kind,facet);
      shared.set(v,index);
      return index;
    }
    const frontCenter=[0,0,.027], backCenter=[0,0,-.12];
    function triangle(a,b,c,kind,facet) {
      indices.push(shared.get(a) ?? vertex(a,kind,facet),
                   shared.get(b) ?? vertex(b,kind,facet),
                   vertex(c,kind,facet));
    }
    function edge(a,b,i,j,kind) {
      triangle(a[i],b[i],b[j],kind,random());
      triangle(a[i],b[j],a[j],kind,random());
    }
    for (let i=0; i<outline.length; ++i) {
      const j=(i+1)%outline.length;
      edge(base,back,i,j,3);
      edge(ridge,base,i,j,2);
      edge(inner,ridge,i,j,1);
      triangle(frontCenter,inner[i],inner[j],0,0);
      if (id<0) triangle(backCenter,back[j],back[i],3,seed*.1);
    }
  }
  // Debris sits behind the four windows. Build it once, including motion seeds.
  for (let i=0; i<112; ++i) {
    const x=(i%2 ? -1 : 1)*(.097+.29*random()**1.85);
    const y=random();
    const h=.009+.1*random()**3.4;
    const tilt=Math.atan2(.5-y,-x*1.78)+1.57;
    shard(-1,x,y,h,.09+.37*random(),random()-.5,tilt+random()*1.65-.825,
      [[.12,.05],[1,.26+random()*.32],[.41,1],[0,.61]]);
  }
  const firstWorld = indices.length;
  worlds.forEach(w=>shard(...w));
  const lastWorld = indices.length;
  // Close splinters extend beyond the frame at rest.
  for (const [x,y,h,r] of [[-.42,1.05,.38,.96],[.425,-.12,.43,.97],
    [-.69,-.06,.34,-1.08],[.74,1.06,.34,-1.24],[-.17,.94,.18,.22]]) {
    shard(-2,x,y,h,.29,.22,r,[[0,.18],[.64,0],[1,.92],[.34,.72]]);
  }
  return { vertices:new Float32Array(data), indices:new Uint16Array(indices), firstWorld, lastWorld };
}
