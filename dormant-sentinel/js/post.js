// Camera-style finishing: bloom on the whole canvas (it makes the eye and the amber lines glow), a soft
// vignette per screen, a warm/cool grade on the jungle only, and fine film grain.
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
    const vc = vign.getContext('2d'), vh = vign.height;
    for (const s of W.L.screens) {
      const x0 = s.x / 4, sw = s.w / 4, cx = x0 + sw / 2;
      vc.save(); vc.beginPath(); vc.rect(x0, 0, sw, vh); vc.clip();
      const g = vc.createRadialGradient(cx, vh * 0.45, Math.min(sw, vh) * 0.4, cx, vh * 0.45, Math.hypot(sw, vh) * 0.62);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${s.kind === 'jungle' ? 0.5 : 0.35})`);
      vc.fillStyle = g; vc.fillRect(x0, 0, sw, vh); vc.restore();
    }
    W.persist(vign);
  }

  function apply(ctx, cv, env) {
    const { w, h } = W.L;
    const s = small.getContext('2d'), b = blur.getContext('2d');
    s.globalCompositeOperation = 'copy'; s.drawImage(cv, 0, 0, small.width, small.height);
    s.globalCompositeOperation = 'multiply'; s.drawImage(small, 0, 0); s.drawImage(small, 0, 0);
    b.globalCompositeOperation = 'copy'; b.filter = 'blur(4px)'; b.drawImage(small, 0, 0); b.filter = 'none';
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.4 + env.golden * 0.3;
    ctx.drawImage(blur, 0, 0, w, h);
    const J = W.L.jungle;
    if (J) {
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'soft-light';
      const warm = env.golden * 0.3, cool = env.night * 0.3 + W.smooth(0.3, -0.1, env.sun.e) * (1 - env.night) * 0.2;
      if (warm > 0.01) { ctx.fillStyle = `rgba(255,165,90,${warm})`; ctx.fillRect(J.x, 0, J.w, h); }
      if (cool > 0.01) { ctx.fillStyle = `rgba(70,100,170,${cool})`; ctx.fillRect(J.x, 0, J.w, h); }
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(vign, 0, 0, w, h);
    ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.05;
    const ox = (Math.random() * 256) | 0, oy = (Math.random() * 256) | 0;
    ctx.save(); ctx.translate(-ox, -oy); ctx.fillStyle = ctx.createPattern(grain, 'repeat'); ctx.fillRect(0, 0, w + 256, h + 256); ctx.restore();
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  return { init, apply };
})();
