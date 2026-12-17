window.W = (() => {
  const S = { palette: 'ultraviolet', petals: 5, speed: 75, reactive: false, quality: 'medium' };
  const colors = {
    ultraviolet: ['#75fff5', '#15a8ff', '#8054ff', '#ff428f', '#ffc19a'],
    coral: ['#ff6480', '#b0247e', '#ff3908', '#ff9534', '#fff3a2'],
    bio: ['#d6ff80', '#21d78f', '#10d9dc', '#1159e5', '#8d95ff']
  };
  const { sin, cos, PI } = Math;
  const turn = 2 * PI;
  const panels = [];
  const samples = 20;
  let count, steps, petals, glow, spectrum, x, y, dot, registered = false;
  let petalX, petalY, ripple, depth;
  let audioTime = -1000, low = 0, high = 0, bass = 0, treble = 0;
  function listen(bins) {
    if (!S.reactive) return;
    low = high = 0;
    for (let i = 0; i < 48; i++) {
      const power = Math.max(bins[i], bins[64 + i]);
      if (i < 6) low += power;
      else if (i >= 16) high += power;
    }
    low = Math.min(1, low / 3);
    high = Math.min(1, high / 4);
    audioTime = performance.now();
  }

  function init(c, w, h, wide, stacked, wake, rebuild) {
    if (S.reactive && !registered && window.wallpaperRegisterAudioListener) {
      registered = true;
      window.wallpaperRegisterAudioListener(bins => {
        listen(bins);
        if (S.reactive && (low || high)) wake();
      });
    }
    if (!S.reactive) bass = treble = 0;
    const pw = wide ? w / 2 : w, ph = stacked ? h / 2 : h;
    const scale = Math.min(Math.min(pw, ph) / 1000, Math.max(pw, ph) / 1460);
    panels.length = 0;
    panels.push({ x: pw / 2, y: ph / 2, scale, portrait: pw < ph });
    if (wide || stacked) panels.push({ x: w - pw / 2, y: h - ph / 2, scale });
    count = S.quality === 'high' ? 148 : S.quality === 'low' ? 60 : 100;
    if (panels.length > 1) count = Math.round(count * .68);
    petals = Math.min(8, Math.max(3, Math.round(S.petals)));
    steps = petals * samples;
    petalX = Float64Array.from({ length: petals }, (_, i) => cos(turn * i / petals));
    petalY = Float64Array.from({ length: petals }, (_, i) => sin(turn * i / petals));
    ripple = new Float64Array(steps);
    depth = new Float64Array(steps);
    x = new Float32Array(steps);
    y = new Float32Array(steps);
    const palette = colors[S.palette] || colors.ultraviolet;
    spectrum = c.createLinearGradient(-500, -235, 500, 235);
    palette.forEach((color, i) => spectrum.addColorStop(i / 4, color));
    glow = c.createRadialGradient(0, 0, 0, 0, 0, 720);
    glow.addColorStop(0, palette[2] + '19');
    glow.addColorStop(.43, palette[2] + '29');
    glow.addColorStop(1, palette[2] + '00');
    dot = document.createElement('canvas');
    dot.addEventListener('contextrestored', rebuild);
    dot.width = dot.height = 48;
    const d = dot.getContext('2d');
    const falloff = d.createRadialGradient(24, 24, 0, 24, 24, 24);
    falloff.addColorStop(0, '#fff');
    falloff.addColorStop(.1, '#fff');
    falloff.addColorStop(.22, palette[1] + '80');
    falloff.addColorStop(1, palette[1] + '00');
    d.fillStyle = falloff;
    d.fillRect(0, 0, 48, 48);
  }

  function draw(c, t, dt) {
    const active = S.reactive && performance.now() - audioTime < 450;
    bass += ((active ? low : 0) - bass) * (1 - Math.exp(-dt * 5));
    treble += ((active ? high : 0) - treble) * (1 - Math.exp(-dt * 8));
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    c.resetTransform();
    c.fillStyle = '#050711';
    c.fillRect(0, 0, c.canvas.width, c.canvas.height);
    for (let i = 0; i < panels.length; i++) {
      const { x, y, scale, portrait } = panels[i];
      // The second bloom turns the other way and opens at a different time.
      c.setTransform(i ? -scale : scale, 0, 0, scale, x, y);
      if (portrait) c.rotate(PI / 2);
      bloom(c, t + i * 12.5);
    }
    return S.reactive && ((active && (low || high)) || bass > .00001 || treble > .00001);
  }

  function bloom(c, t) {
    c.globalAlpha = 1;
    c.globalCompositeOperation = panels.length > 1 ? 'lighter' : 'source-over';
    c.fillStyle = glow;
    c.fillRect(-720, -720, 1440, 1440);
    c.globalCompositeOperation = 'lighter';
    c.strokeStyle = spectrum;
    const twist = .74 + .21 * sin(t * .16);
    const tilt = .42 * sin(t * .11 + .95);
    for (let i = 0; i < steps; i++) {
      const angle = turn * i / steps;
      ripple[i] = 28 * cos(2 * angle + t * .22);
      depth[i] = 58 * sin(3 * angle + t * .13);
    }
    // A cross-section of a twisted ribbon at each azimuth. Each line
    // traces a fixed position on the ribbon as it curls through space.
    for (let j = 0; j < count; j++) {
      const v = j / (count - 1), u = 2 * v - 1;
      const phase = u * 1.52 + t * .03;
      const a0 = t * .055 + twist * u + .34;
      for (let s = 0; s < samples; s++) {
        const lobe = turn * s / samples + phase;
        const radius = 265 + (100 + bass * 30) * sin(lobe) + 67 * u;
        const lift = 102 * cos(lobe + u);
        const a = turn * s / steps + a0 + .16 * cos(lobe);
        const dx = cos(a), dy = sin(a);
        for (let p = 0, i = s; p < petals; p++, i += samples) {
          const r = radius + ripple[i], z = lift + depth[i];
          const k = 1 + z * .0009;
          x[i] = 1.44 * r * (dx * petalX[p] - dy * petalY[p]) * k + z * .25;
          y[i] = .92 * r * (dy * petalX[p] + dx * petalY[p]) * k + z * tilt;
        }
      }
      c.beginPath();
      c.moveTo((x[steps - 1] + x[0]) * .5, (y[steps - 1] + y[0]) * .5);
      for (let i = 0; i < steps; i++) {
        const n = (i + 1) % steps;
        c.quadraticCurveTo(x[i], y[i], (x[i] + x[n]) * .5, (y[i] + y[n]) * .5);
      }
      c.closePath();
      c.lineWidth = .74 + .42 * u * u;
      c.globalAlpha = (.40 + .15 * cos(u * 9 + t * .32) + treble * .23) * Math.sqrt(100 / count);
      c.stroke();
      for (let p = 0; p < 4; p++) {
        const i = Math.floor(steps * ((j * .618034 + p * .39) % 1));
        const pulse = .5 + .5 * sin(j * 17 + p * 12 + t * .8);
        const size = 4 + 10 * pulse * pulse + treble * 8;
        c.globalAlpha = (.18 + .68 * pulse) * (1 - p * .18);
        c.drawImage(dot, x[i] - size * .5, y[i] - size * .5, size, size);
      }
    }
  }

  return { S, init, draw };
})();
