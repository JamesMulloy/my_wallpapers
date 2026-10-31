// Camera-style finishing on the whole frame: bloom around the brightest areas (the Light, the seam, lava),
// a vignette, and fine film grain.
W.Post = (() => {
  let small, blur, grain, vign;

  function init() {
    const w = W.L.vw, h = W.L.h;
    small = W.makeCanvas(w / 8, h / 8); blur = W.makeCanvas(w / 8, h / 8);
    grain = W.makeCanvas(256, 256);
    const gc = grain.getContext('2d'), img = gc.createImageData(256, 256), rnd = W.rng(17);
    for (let i = 0; i < img.data.length; i += 4) { const v = 128 + (rnd() + rnd() + rnd() - 1.5) * 120; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
    gc.putImageData(img, 0, 0);
    // One soft vignette per screen half, so a pair of monitors darkens toward each screen's own corners.
    vign = W.makeCanvas(w / 4, h / 4);
    const vc = vign.getContext('2d'), vw = vign.width, vh = vign.height, halves = w / h > 2.6 ? 2 : 1;
    for (let i = 0; i < halves; i++) {
      const cx = vw / halves * (i + 0.5), hwid = vw / halves;
      vc.save(); vc.beginPath(); vc.rect(hwid * i, 0, hwid, vh); vc.clip();
      const g = vc.createRadialGradient(cx, vh * 0.45, Math.min(hwid, vh) * 0.45, cx, vh * 0.45, Math.hypot(hwid, vh) * 0.62);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.38)');
      vc.fillStyle = g; vc.fillRect(0, 0, vw, vh); vc.restore();
    }
    W.persist(vign);
  }

  function apply(ctx, cv) {
    const w = W.L.vw, h = W.L.h;
    // Bloom: downscale, raise to the 16th power so only real highlights survive, blur, add back.
    const s = small.getContext('2d'), b = blur.getContext('2d');
    s.globalCompositeOperation = 'copy'; s.drawImage(cv, 0, 0, w, h, 0, 0, small.width, small.height);
    s.globalCompositeOperation = 'multiply'; for (let i = 0; i < 4; i++) s.drawImage(small, 0, 0);
    b.globalCompositeOperation = 'copy'; b.filter = 'blur(4px)'; b.drawImage(small, 0, 0); b.filter = 'none';
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.3;
    ctx.drawImage(blur, 0, 0, w, h);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(vign, 0, 0, w, h);
    // Grain, shifted every frame so it shimmers instead of sitting on the image like a screen door.
    ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.05;
    const ox = (Math.random() * 256) | 0, oy = (Math.random() * 256) | 0;
    ctx.save(); ctx.translate(-ox, -oy); ctx.fillStyle = ctx.createPattern(grain, 'repeat'); ctx.fillRect(0, 0, w + 256, h + 256); ctx.restore();
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  return { init, apply };
})();
