// Camera-style finishing on the whole frame: bloom around bright areas, a warm/cool color grade that follows
// the time of day, a vignette, and fine film grain. All of it works on small canvases or single fills.
W.Post = (() => {
  let small, blur, grain, vign;

  function init() {
    const { w, h } = W.L;
    small = W.makeCanvas(w / 8, h / 8); blur = W.makeCanvas(w / 8, h / 8);
    grain = W.makeCanvas(256, 256);
    const gc = grain.getContext('2d'), img = gc.createImageData(256, 256), rnd = W.rng(17);
    for (let i = 0; i < img.data.length; i += 4) { const v = 128 + (rnd() + rnd() + rnd() - 1.5) * 120; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
    gc.putImageData(img, 0, 0);
    vign = W.makeCanvas(w / 4, h / 4);
    const vc = vign.getContext('2d'), vw = vign.width, vh = vign.height;
    const g = vc.createRadialGradient(vw / 2, vh * 0.45, Math.min(vw, vh) * 0.35, vw / 2, vh * 0.45, Math.hypot(vw, vh) * 0.62);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.5)');
    vc.fillStyle = g; vc.fillRect(0, 0, vw, vh);
  }

  function apply(ctx, cv, env) {
    const { w, h } = W.L;
    // Night exposure: add the frame onto itself, which multiplies every pixel (about 1.5x at full night). Detail
    // in the lake, hills and trees gets clearer while true black stays black, with no colour cast.
    if (env.night > 0.01) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = env.night * 0.5; ctx.drawImage(cv, 0, 0, w, h); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
    // Bloom: downscale, square the image twice so only highlights survive, blur, add back.
    const s = small.getContext('2d'), b = blur.getContext('2d');
    s.globalCompositeOperation = 'copy'; s.drawImage(cv, 0, 0, small.width, small.height);
    s.globalCompositeOperation = 'multiply'; s.drawImage(small, 0, 0); s.drawImage(small, 0, 0);
    b.globalCompositeOperation = 'copy'; b.filter = 'blur(4px)'; b.drawImage(small, 0, 0); b.filter = 'none';
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.45 + env.golden * 0.35;
    ctx.drawImage(blur, 0, 0, w, h);
    // Grade: warm at golden hour, cool through twilight and night.
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'soft-light';
    const warm = env.golden * 0.3, cool = env.night * 0.35 + W.smooth(0.3, -0.1, env.sun.e) * (1 - env.night) * 0.25;
    if (warm > 0.01) { ctx.fillStyle = `rgba(255,165,90,${warm})`; ctx.fillRect(0, 0, w, h); }
    if (cool > 0.01) { ctx.fillStyle = `rgba(70,100,170,${cool})`; ctx.fillRect(0, 0, w, h); }
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(vign, 0, 0, w, h);
    // Grain, shifted every frame so it shimmers instead of sitting on the image like a screen door.
    ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.06;
    const ox = (Math.random() * 256) | 0, oy = (Math.random() * 256) | 0;
    ctx.save(); ctx.translate(-ox, -oy); ctx.fillStyle = ctx.createPattern(grain, 'repeat'); ctx.fillRect(0, 0, w + 256, h + 256); ctx.restore();
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  return { init, apply };
})();
