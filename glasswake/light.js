// Signals are carried by the animals. A staggered spatial grid couples
// neighboring folds only when they really meet in three dimensions.
function createLight(count, initialSeed) {
  const energy = new Float32Array(count), age = new Float32Array(count).fill(100);
  const charge = new Float32Array(count), cell = new Uint32Array(count);
  const density = new Uint16Array(65536), lit = new Uint16Array(65536);
  let delay = 73 + Math.floor(60 * initialSeed / 4294967296);
  let seed = (initialSeed + 14120) >>> 0;
  const random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  function update(xyz, dt) {
    density.fill(0);
    lit.fill(0);
    // Shift the grid between steps so a cell boundary cannot split a wave.
    const dx = random(), dy = random(), dz = random();
    for (let i=0, p=0; i<count; ++i, p+=3) {
      const x = Math.floor(xyz[p]*16 + dx) + 32;
      const y = Math.floor(xyz[p+1]*16 + dy) + 16;
      const z = Math.floor(xyz[p+2]*16 + dz) + 16;
      const j = cell[i] = x + 64*y + 2048*z;
      density[j]++;
      if (age[i] > .24 && age[i] < 2.9) lit[j]++;
    }
    delay -= dt;
    if (delay <= 0) {
      let chosen = 0;
      for (let i=0; i<40; ++i) {
        const k = Math.floor(random()*count);
        if (density[cell[k]] > density[cell[chosen]]) chosen = k;
      }
      for (let i=0; i<count; ++i) if (cell[i] === cell[chosen]) age[i] = 0;
      delay = 105 + 265*random();
    }
    for (let i=0; i<count; ++i) {
      const j = cell[i];
      let t = age[i] += dt;
      if (t > 45) {
        charge[i] += dt * (lit[j] / (lit[j]+1) - .93*charge[i]);
        if (charge[i] > .075) {
          charge[i] = 0;
          t = age[i] = 0;
        }
      }
      const target = t < 2.8 ? 1 : 0;
      energy[i] += (target-energy[i]) * dt * (target ? 1.35 : .58);
    }
  }
  return {update, energy};
}
