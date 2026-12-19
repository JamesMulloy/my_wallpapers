study(
  'Ghost Pressing',
  'Overhead bone-porcelain vinyl turntable in crisp morning gallery light, sculptural white-on-white relief with subtle opal groove sheen.',
  (ctx, t, wide = false) => {
    const W = 960;
    const H = 540;

    // Consistent directional morning light from upper-left (~ -140 deg)
    const LX = -0.78;
    const LY = -0.625;
    // Shadow projection direction (down-right)
    const SX = -LX;
    const SY = -LY;
    const LIGHT_ANGLE = Math.atan2(LY, LX);

    // Subtle slow breathing of ambient sun drift & smooth 33 1/3-inspired calm rotation
    const spin = t * 0.42;
    const sunDrift = Math.sin(t * 0.22) * 14;
    const armMicro = Math.sin(t * 1.15) * 0.0022;

    // ------------------------------------------------------------------
    // 1. LUMINOUS WHITE GALLERY PLINTH (Full opaque 960x540)
    // ------------------------------------------------------------------
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, '#fcfbf8');
    bgGrad.addColorStop(0.45, '#f6f7f9');
    bgGrad.addColorStop(1, '#eaedf3');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle matte gallery light pool from upper-left window
    const sunPool = ctx.createRadialGradient(140 + sunDrift, 70, 20, 320, 220, 760);
    sunPool.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
    sunPool.addColorStop(0.45, 'rgba(255, 253, 249, 0.36)');
    sunPool.addColorStop(1, 'rgba(232, 238, 248, 0)');
    ctx.fillStyle = sunPool;
    ctx.fillRect(0, 0, W, H);

    // Architectural plinth recessed hairline seam (ultra-clean minimalist deck division)
    const drawSeamLine = (x1, y1, x2, y2) => {
      ctx.save();
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(164, 177, 199, 0.32)';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.beginPath();
      ctx.moveTo(x1 + 1, y1 + 1);
      ctx.lineTo(x2 + 1, y2 + 1);
      ctx.stroke();
      ctx.restore();
    };

    if (wide) {
      drawSeamLine(146, 110, 146, 430);
      drawSeamLine(610, 110, 610, 430);
    } else {
      drawSeamLine(746, 28, 746, 512);
    }

    // ------------------------------------------------------------------
    // HELPER PRIMITIVES FOR SCULPTURAL WHITE-ON-WHITE RELIEF
    // ------------------------------------------------------------------
    const rrect = (x, y, w, h, r) => {
      const rr = Math.min(r, w * 0.5, h * 0.5);
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.lineTo(x + w - rr, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
      ctx.lineTo(x + w, y + h - rr);
      ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
      ctx.lineTo(x + rr, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
      ctx.lineTo(x, y + rr);
      ctx.quadraticCurveTo(x, y, x + rr, y);
      ctx.closePath();
    };

    const drawDebossedDimple = (x, y, r, depth = 1) => {
      ctx.save();
      const g = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
      g.addColorStop(0, `rgba(148, 162, 188, ${0.42 * depth})`);
      g.addColorStop(0.5, `rgba(236, 240, 246, ${0.5 * depth})`);
      g.addColorStop(1, `rgba(255, 255, 255, ${0.95 * depth})`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();

      // Inner crisp shadow crescent top-left
      ctx.strokeStyle = `rgba(136, 151, 178, ${0.28 * depth})`;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(x, y, Math.max(0.5, r - 0.4), Math.PI * 0.8, Math.PI * 1.85);
      ctx.stroke();
      ctx.restore();
    };

    const drawRecessedWell = (x, y, r, shadowStrength = 1) => {
      ctx.save();
      // Subtle outer lip highlight (bottom-right rim catches sunlight)
      ctx.beginPath();
      ctx.arc(x, y, r + 1.2, 0, Math.PI * 2);
      const lipG = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
      lipG.addColorStop(0, `rgba(155, 170, 196, ${0.38 * shadowStrength})`);
      lipG.addColorStop(0.45, 'rgba(232, 237, 244, 0.25)');
      lipG.addColorStop(1, 'rgba(255, 255, 255, 0.98)');
      ctx.fillStyle = lipG;
      ctx.fill();

      // Well interior
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.clip();

      const wellG = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
      wellG.addColorStop(0, '#dde3ee');
      wellG.addColorStop(0.32, '#ebeff5');
      wellG.addColorStop(0.72, '#f5f6f9');
      wellG.addColorStop(1, '#ffffff');
      ctx.fillStyle = wellG;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);

      // Inner cast shadow from upper-left rim
      const sw = Math.max(4, r * 0.045);
      ctx.strokeStyle = `rgba(132, 148, 178, ${0.42 * shadowStrength})`;
      ctx.lineWidth = sw;
      ctx.shadowColor = `rgba(128, 144, 174, ${0.36 * shadowStrength})`;
      ctx.shadowBlur = Math.max(6, r * 0.06);
      ctx.shadowOffsetX = SX * Math.max(2.5, r * 0.03);
      ctx.shadowOffsetY = SY * Math.max(2.5, r * 0.03);
      ctx.beginPath();
      ctx.arc(x, y, r + sw * 0.45, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
    };

    const drawRaisedDisc = (x, y, r, height, topLight = '#ffffff', topDark = '#eef1f6') => {
      ctx.save();
      // Broad soft gallery shadow
      ctx.shadowColor = 'rgba(138, 154, 184, 0.28)';
      ctx.shadowBlur = height * 2.1;
      ctx.shadowOffsetX = SX * height * 1.15;
      ctx.shadowOffsetY = SY * height * 1.15;
      ctx.fillStyle = '#f3f5f8';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();

      // Tight contact ambient occlusion shadow
      ctx.shadowColor = 'rgba(116, 134, 166, 0.28)';
      ctx.shadowBlur = Math.max(2, height * 0.55);
      ctx.shadowOffsetX = SX * height * 0.35;
      ctx.shadowOffsetY = SY * height * 0.35;
      ctx.fill();
      ctx.restore();

      // Chamfered bevel rim
      ctx.save();
      const rimG = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
      rimG.addColorStop(0, '#ffffff');
      rimG.addColorStop(0.45, '#f6f7fa');
      rimG.addColorStop(0.8, '#dce2ec');
      rimG.addColorStop(1, '#eef2f8');
      ctx.fillStyle = rimG;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();

      // Top face
      const faceR = Math.max(1, r - Math.max(1.5, r * 0.04));
      const faceG = ctx.createLinearGradient(x - faceR, y - faceR, x + faceR, y + faceR);
      faceG.addColorStop(0, topLight);
      faceG.addColorStop(0.55, '#f7f8fa');
      faceG.addColorStop(1, topDark);
      ctx.fillStyle = faceG;
      ctx.beginPath();
      ctx.arc(x, y, faceR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const drawTactileButton = (x, y, r, activeGlow = false) => {
      drawRecessedWell(x, y, r + 4.5, 0.85);
      drawRaisedDisc(x, y, r, 4.5, '#ffffff', '#eaedf4');

      // Subtle concave thumb dish in button center
      const dishR = r * 0.62;
      const dishG = ctx.createLinearGradient(x - dishR, y - dishR, x + dishR, y + dishR);
      dishG.addColorStop(0, 'rgba(176, 189, 212, 0.25)');
      dishG.addColorStop(0.55, 'rgba(246, 248, 252, 0.15)');
      dishG.addColorStop(1, 'rgba(255, 255, 255, 0.92)');
      ctx.fillStyle = dishG;
      ctx.beginPath();
      ctx.arc(x, y, dishR, 0, Math.PI * 2);
      ctx.fill();

      // Minimal geometric icon (vertical bar + ring = start/stop without text)
      ctx.save();
      ctx.strokeStyle = 'rgba(164, 177, 200, 0.52)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.26, 0, Math.PI * 2);
      ctx.stroke();

      if (activeGlow) {
        // Subtle warm alabaster pearl pinhole LED
        const px = x;
        const py = y - r - 10;
        const glow = ctx.createRadialGradient(px, py, 0.5, px, py, 8);
        glow.addColorStop(0, 'rgba(255, 244, 214, 0.95)');
        glow.addColorStop(0.45, 'rgba(255, 232, 185, 0.32)');
        glow.addColorStop(1, 'rgba(255, 232, 185, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(px, py, 8, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fff9ec';
        ctx.beginPath();
        ctx.arc(px, py, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    const drawPitchSlider = (x, yTop, yBot, thumbPos = 0.48) => {
      const len = yBot - yTop;
      const trackW = 5;
      const capW = 24;
      const capH = 40;
      const thumbY = yTop + len * thumbPos;

      // Graduation tick dimples along both sides of fader
      const steps = 11;
      for (let i = 0; i <= steps; i++) {
        const ty = yTop + (len * i) / steps;
        const isCenter = i === Math.floor(steps / 2);
        const tickLen = isCenter ? 8 : i % 2 === 0 ? 5 : 3;
        const offset = 19;
        for (const side of [-1, 1]) {
          const tx1 = x + side * offset;
          const tx2 = x + side * (offset + tickLen);
          ctx.strokeStyle = isCenter ? 'rgba(148, 162, 188, 0.55)' : 'rgba(164, 178, 202, 0.38)';
          ctx.lineWidth = isCenter ? 1.5 : 1;
          ctx.beginPath();
          ctx.moveTo(tx1, ty);
          ctx.lineTo(tx2, ty);
          ctx.stroke();

          ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
          ctx.beginPath();
          ctx.moveTo(tx1, ty + 1);
          ctx.lineTo(tx2, ty + 1);
          ctx.stroke();
        }
      }

      // Recessed fader slot
      ctx.save();
      rrect(x - trackW / 2, yTop - 3, trackW, len + 6, trackW / 2);
      const slotG = ctx.createLinearGradient(x - trackW, yTop, x + trackW, yTop);
      slotG.addColorStop(0, '#cfd7e6');
      slotG.addColorStop(0.55, '#dde3ee');
      slotG.addColorStop(1, '#f4f6fa');
      ctx.fillStyle = slotG;
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + trackW / 2 + 0.6, yTop);
      ctx.lineTo(x + trackW / 2 + 0.6, yBot);
      ctx.stroke();
      ctx.restore();

      // Raised ceramic slider cap with floating cast shadow
      ctx.save();
      ctx.shadowColor = 'rgba(130, 146, 176, 0.34)';
      ctx.shadowBlur = 11;
      ctx.shadowOffsetX = SX * 7;
      ctx.shadowOffsetY = SY * 7;
      ctx.fillStyle = '#f8f9fb';
      rrect(x - capW / 2, thumbY - capH / 2, capW, capH, 4.5);
      ctx.fill();
      ctx.restore();

      ctx.save();
      const capG = ctx.createLinearGradient(
        x - capW / 2,
        thumbY - capH / 2,
        x + capW / 2,
        thumbY + capH / 2
      );
      capG.addColorStop(0, '#ffffff');
      capG.addColorStop(0.45, '#f6f7fa');
      capG.addColorStop(1, '#e1e6f0');
      ctx.fillStyle = capG;
      rrect(x - capW / 2, thumbY - capH / 2, capW, capH, 4.5);
      ctx.fill();

      // Concave finger-scoop on slider cap
      const scoopG = ctx.createLinearGradient(x, thumbY - 12, x, thumbY + 12);
      scoopG.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
      scoopG.addColorStop(0.42, 'rgba(182, 194, 214, 0.28)');
      scoopG.addColorStop(0.58, 'rgba(164, 178, 202, 0.34)');
      scoopG.addColorStop(1, 'rgba(255, 255, 255, 0.96)');
      ctx.fillStyle = scoopG;
      ctx.fillRect(x - capW / 2 + 2.5, thumbY - 10, capW - 5, 20);

      // Center indicator hairline
      ctx.strokeStyle = 'rgba(138, 152, 180, 0.58)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x - capW / 2 + 4, thumbY);
      ctx.lineTo(x + capW / 2 - 4, thumbY);
      ctx.stroke();

      // Crisp top-left edge glint
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.98)';
      ctx.lineWidth = 1;
      rrect(x - capW / 2 + 0.5, thumbY - capH / 2 + 0.5, capW - 1, capH - 1, 4);
      ctx.stroke();
      ctx.restore();
    };

    const drawRotaryDial = (x, y, outerR, knobR) => {
      // Radial debossed perimeter ticks (pure geometry, zero text)
      const tickCount = 24;
      for (let i = 0; i < tickCount; i++) {
        const a = -Math.PI * 0.78 + (i / (tickCount - 1)) * Math.PI * 1.56;
        const r1 = outerR + 6;
        const r2 = outerR + (i % 4 === 0 ? 13 : 9);
        const x1 = x + Math.cos(a) * r1;
        const y1 = y + Math.sin(a) * r1;
        const x2 = x + Math.cos(a) * r2;
        const y2 = y + Math.sin(a) * r2;

        ctx.strokeStyle = i % 4 === 0 ? 'rgba(148, 162, 188, 0.52)' : 'rgba(168, 181, 204, 0.34)';
        ctx.lineWidth = i % 4 === 0 ? 1.4 : 0.9;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
        ctx.beginPath();
        ctx.moveTo(x1 + 0.7, y1 + 0.7);
        ctx.lineTo(x2 + 0.7, y2 + 0.7);
        ctx.stroke();
      }

      drawRecessedWell(x, y, outerR, 0.85);
      drawRaisedDisc(x, y, knobR, 8.5, '#ffffff', '#e6ebf3');

      // Subtle machined fluted knurling around perimeter of knob
      const flutes = 48;
      for (let i = 0; i < flutes; i++) {
        const a = (i / flutes) * Math.PI * 2;
        const facingLight = Math.cos(a - LIGHT_ANGLE);
        const fx = x + Math.cos(a) * (knobR - 2.6);
        const fy = y + Math.sin(a) * (knobR - 2.6);
        ctx.fillStyle =
          facingLight > 0
            ? `rgba(255, 255, 255, ${0.42 * facingLight})`
            : `rgba(142, 158, 186, ${0.26 * -facingLight})`;
        ctx.beginPath();
        ctx.arc(fx, fy, 1.35, 0, Math.PI * 2);
        ctx.fill();
      }

      // Inner satin cap
      const innerR = knobR * 0.78;
      const capG = ctx.createLinearGradient(x - innerR, y - innerR, x + innerR, y + innerR);
      capG.addColorStop(0, '#ffffff');
      capG.addColorStop(0.55, '#f8f9fc');
      capG.addColorStop(1, '#eaedf5');
      ctx.fillStyle = capG;
      ctx.beginPath();
      ctx.arc(x, y, innerR, 0, Math.PI * 2);
      ctx.fill();

      // Tactile indicator dimple on knob face
      const markerAngle = -Math.PI * 0.34;
      const mx = x + Math.cos(markerAngle) * (innerR * 0.64);
      const my = y + Math.sin(markerAngle) * (innerR * 0.64);
      drawDebossedDimple(mx, my, 4.2, 1.15);
    };

    // ------------------------------------------------------------------
    // 2. LAYOUT PARAMETERS (16:9 single vs 32:9 dual-screen split at x=480)
    // ------------------------------------------------------------------
    const cfg = wide
      ? {
          cx: 296,
          cy: 270,
          R: 104,
          platterR: 110,
          wellR: 117,
          labelR: 35,
          gx: 528,
          gy: 194,
          gBaseR: 30,
          styR: 75,
          styDiscAngle: 0.56,
          headLen: 24,
          wandW: 5.2,
          cwDist: 28,
          cwLen: 22,
          cwRad: 10,
          restAngle: 2.12,
          restDist: 66,
          btnX: 80,
          btnY: 334,
          btnR: 19,
          speedX: 80,
          speedY1: 256,
          speedY2: 222,
          sliderX: 664,
          sliderY1: 184,
          sliderY2: 356,
          dialX: 812,
          dialY: 270,
          dialOuterR: 54,
          dialKnobR: 43,
        }
      : {
          cx: 365,
          cy: 276,
          R: 200,
          platterR: 209,
          wellR: 220,
          labelR: 67,
          gx: 656,
          gy: 144,
          gBaseR: 46,
          styR: 146,
          styDiscAngle: 0.44,
          headLen: 36,
          wandW: 7.4,
          cwDist: 44,
          cwLen: 34,
          cwRad: 15,
          restAngle: 1.84,
          restDist: 105,
          btnX: 80,
          btnY: 442,
          btnR: 24,
          speedX: 80,
          speedY1: 356,
          speedY2: 318,
          sliderX: 842,
          sliderY1: 186,
          sliderY2: 432,
          dialX: 0,
          dialY: 0,
          dialOuterR: 0,
          dialKnobR: 0,
        };

    // ------------------------------------------------------------------
    // 3. LEFT-DECK CONTROLS & RIGHT-DECK CONTROLS (Drawn on plinth)
    // ------------------------------------------------------------------
    drawTactileButton(cfg.btnX, cfg.btnY, cfg.btnR, true);

    // Twin speed selector tactile dimples (33 / 45 without text)
    drawDebossedDimple(cfg.speedX, cfg.speedY1, wide ? 6.5 : 8, 1.0);
    drawDebossedDimple(cfg.speedX, cfg.speedY2, wide ? 6.5 : 8, 0.85);
    // Active 33rpm micro pearl pip
    ctx.fillStyle = '#fff8e8';
    ctx.beginPath();
    ctx.arc(cfg.speedX + (wide ? 14 : 17), cfg.speedY1, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(160, 174, 198, 0.45)';
    ctx.lineWidth = 0.7;
    ctx.stroke();

    // Precision pitch slider
    drawPitchSlider(cfg.sliderX, cfg.sliderY1, cfg.sliderY2, 0.46 + Math.sin(t * 0.12) * 0.004);

    // Dual-screen right monitor sculptural volume dial
    if (wide) {
      drawRotaryDial(cfg.dialX, cfg.dialY, cfg.dialOuterR, cfg.dialKnobR);
    } else {
      // Subtle Dieter Rams minimalist acoustic dot-matrix relief in upper-right corner
      const gx0 = 804;
      const gy0 = 76;
      const spacing = 12.5;
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 7; c++) {
          drawDebossedDimple(gx0 + c * spacing, gy0 + r * spacing, 2.3, 0.82);
        }
      }
    }

    // ------------------------------------------------------------------
    // 4. RECESSED PLATTER WELL & MACHINED WHITE ALABASTER PLATTER
    // ------------------------------------------------------------------
    const { cx, cy, R, platterR, wellR, labelR } = cfg;

    drawRecessedWell(cx, cy, wellR, 1.0);

    // Raised aluminum-ceramic platter
    drawRaisedDisc(cx, cy, platterR, wide ? 7 : 10, '#ffffff', '#e6ebf3');

    // Rotating embossed strobe timing dots along the platter's beveled rim
    const strobeCount = wide ? 60 : 84;
    const strobeR = (platterR + R) * 0.5 + 0.8;
    for (let i = 0; i < strobeCount; i++) {
      const a = (i / strobeCount) * Math.PI * 2 + spin;
      const px = cx + Math.cos(a) * strobeR;
      const py = cy + Math.sin(a) * strobeR;
      const lit = Math.cos(a - LIGHT_ANGLE);
      ctx.fillStyle =
        lit > 0
          ? `rgba(255, 255, 255, ${0.75 + 0.25 * lit})`
          : `rgba(154, 168, 196, ${0.32 + 0.18 * -lit})`;
      ctx.beginPath();
      ctx.arc(px, py, wide ? 1.0 : 1.35, 0, Math.PI * 2);
      ctx.fill();
    }

    // ------------------------------------------------------------------
    // 5. THE STAR: BONE-PORCELAIN / MILK-GLASS WHITE VINYL DISC
    // ------------------------------------------------------------------
    ctx.save();
    // Subtle disc drop shadow onto platter
    ctx.shadowColor = 'rgba(128, 144, 174, 0.26)';
    ctx.shadowBlur = wide ? 6 : 9;
    ctx.shadowOffsetX = SX * (wide ? 3 : 4.5);
    ctx.shadowOffsetY = SY * (wide ? 3 : 4.5);
    ctx.fillStyle = '#fbfcfd';
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Base milk-glass vinyl surface
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.clip();

    const vinylBase = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
    vinylBase.addColorStop(0, '#ffffff');
    vinylBase.addColorStop(0.38, '#f8f9fc');
    vinylBase.addColorStop(0.76, '#eef2f8');
    vinylBase.addColorStop(1, '#f4f6fa');
    ctx.fillStyle = vinylBase;
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

    // Distinct musical track bands (subtle tonal shifts make it unmistakably an LP)
    const tracks = [
      { r1: 0.965, r2: 0.805, tint: 'rgba(176, 189, 212, 0.09)' }, // Track 1
      { r1: 0.782, r2: 0.635, tint: 'rgba(164, 179, 206, 0.14)' }, // Track 2 (needle lands here)
      { r1: 0.614, r2: 0.495, tint: 'rgba(178, 191, 214, 0.08)' }, // Track 3
      { r1: 0.474, r2: 0.402, tint: 'rgba(166, 181, 208, 0.13)' }, // Track 4
    ];

    for (const tr of tracks) {
      ctx.beginPath();
      ctx.arc(cx, cy, R * tr.r1, 0, Math.PI * 2);
      ctx.arc(cx, cy, R * tr.r2, 0, Math.PI * 2, true);
      ctx.fillStyle = tr.tint;
      ctx.fill();
    }

    // Concentric micro-grooves with subtle directional 3D embossing (offset highlight/shadow!)
    const grooveCount = wide ? 88 : 138;
    const minGrooveFrac = 0.404;
    const maxGrooveFrac = 0.962;

    for (let i = 0; i < grooveCount; i++) {
      const f = minGrooveFrac + ((maxGrooveFrac - minGrooveFrac) * i) / grooveCount;
      // Leave glossy smooth track-gap dead bands between tracks
      const inGap =
        (f > 0.782 && f < 0.805) ||
        (f > 0.614 && f < 0.635) ||
        (f > 0.474 && f < 0.495);
      if (inGap) continue;

      const gr = R * f;
      // Pseudo-musical modulation pattern along radius
      const mod = 0.55 + 0.45 * Math.sin(i * 1.7 + Math.cos(i * 0.43) * 2.2);

      // Shaded micro-ridge (shifted slightly down-right)
      ctx.strokeStyle = `rgba(148, 164, 192, ${0.14 + 0.16 * mod})`;
      ctx.lineWidth = wide ? 0.55 : 0.72;
      ctx.beginPath();
      ctx.arc(cx + SX * 0.45, cy + SY * 0.45, gr, 0, Math.PI * 2);
      ctx.stroke();

      // Sunlit micro-ridge (shifted slightly up-left)
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.42 + 0.36 * mod})`;
      ctx.lineWidth = wide ? 0.5 : 0.65;
      ctx.beginPath();
      ctx.arc(cx + LX * 0.45, cy + LY * 0.45, gr, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Glossy run-out dead-wax concentric spiral (smoothly rotates with t!)
    ctx.save();
    ctx.strokeStyle = 'rgba(154, 170, 198, 0.28)';
    ctx.lineWidth = wide ? 0.65 : 0.85;
    ctx.beginPath();
    const spiralTurns = 2.4;
    const spiralSteps = 72;
    for (let s = 0; s <= spiralSteps; s++) {
      const u = s / spiralSteps;
      const a = spin + u * spiralTurns * Math.PI * 2;
      const sr = R * (0.398 - u * 0.044);
      const px = cx + Math.cos(a) * sr;
      const py = cy + Math.sin(a) * sr;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();

    // ------------------------------------------------------------------
    // ANISOTROPIC BOW-TIE SPECULAR SHEEN + WHISPER OPAL DIFFRACTION
    // ------------------------------------------------------------------
    // Clip exclusively to grooved vinyl annulus (outside label, inside outer rim)
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.985, 0, Math.PI * 2);
    ctx.arc(cx, cy, labelR * 1.03, 0, Math.PI * 2, true);
    ctx.clip();

    const drawSpecularFan = (centerAngle, spread, colorInner, colorOuter, radScale = 1) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(centerAngle);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, R * radScale, -spread, spread);
      ctx.closePath();

      const fg = ctx.createLinearGradient(0, -R * Math.sin(spread), 0, R * Math.sin(spread));
      fg.addColorStop(0, colorOuter);
      fg.addColorStop(0.5, colorInner);
      fg.addColorStop(1, colorOuter);
      ctx.fillStyle = fg;
      ctx.fill();
      ctx.restore();
    };

    // Main opposing vinyl bow-tie lobes aligned with directional light axis
    const bowAngle = LIGHT_ANGLE + Math.sin(t * 0.22) * 0.025;
    for (const dir of [bowAngle, bowAngle + Math.PI]) {
      // Soft wide satin white sheen
      drawSpecularFan(dir, 0.56, 'rgba(255, 255, 255, 0.58)', 'rgba(255, 255, 255, 0)');
      // Whisper-thin mother-of-pearl / opal groove diffraction fringes
      drawSpecularFan(dir - 0.16, 0.19, 'rgba(202, 238, 255, 0.22)', 'rgba(202, 238, 255, 0)');
      drawSpecularFan(dir + 0.16, 0.19, 'rgba(255, 224, 240, 0.20)', 'rgba(255, 224, 240, 0)');
      drawSpecularFan(dir + 0.06, 0.11, 'rgba(255, 248, 214, 0.22)', 'rgba(255, 248, 214, 0)');
      // Razor-crisp bright pure-white specular core
      drawSpecularFan(dir, 0.14, 'rgba(255, 255, 255, 0.92)', 'rgba(255, 255, 255, 0)');
    }

    // Cool sky-shadow opposing quadrants perpendicular to the specular bow-tie
    for (const dir of [bowAngle + Math.PI * 0.5, bowAngle - Math.PI * 0.5]) {
      drawSpecularFan(dir, 0.52, 'rgba(162, 178, 206, 0.14)', 'rgba(162, 178, 206, 0)');
    }

    // Subtle animated micro-glint arcs catching sunlight along the bow-tie as disc spins
    for (let k = 0; k < 14; k++) {
      const rf = 0.43 + ((k * 0.137) % 0.52);
      const gr = R * rf;
      const phase = (spin * 1.4 + k * 2.13) % (Math.PI * 2);
      const twinkle = Math.max(0, Math.sin(phase));
      if (twinkle < 0.15) continue;
      const side = k % 2 === 0 ? bowAngle : bowAngle + Math.PI;
      const jitter = Math.sin(k * 4.7 + t * 0.6) * 0.08;
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.42 * twinkle})`;
      ctx.lineWidth = wide ? 0.9 : 1.25;
      ctx.beginPath();
      ctx.arc(cx, cy, gr, side + jitter - 0.13, side + jitter + 0.13);
      ctx.stroke();
    }

    ctx.restore(); // end groove-annulus clip

    // Raised lead-in bead rim around the outer edge of the vinyl disc
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.lineWidth = wide ? 1.8 : 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, R - 1.5, Math.PI * 0.72, Math.PI * 1.78);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(154, 170, 198, 0.34)';
    ctx.lineWidth = wide ? 1.5 : 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy, R - 1.2, -Math.PI * 0.22, Math.PI * 0.72);
    ctx.stroke();

    ctx.restore(); // end disc clip

    // ------------------------------------------------------------------
    // 6. BLIND-EMBOSSED COTTON-PORCELAIN CENTER LABEL & SPINDLE
    // ------------------------------------------------------------------
    ctx.save();
    const lblG = ctx.createLinearGradient(cx - labelR, cy - labelR, cx + labelR, cy + labelR);
    lblG.addColorStop(0, '#fffefb');
    lblG.addColorStop(0.55, '#f8f7f3');
    lblG.addColorStop(1, '#eae9e4');
    ctx.fillStyle = lblG;
    ctx.beginPath();
    ctx.arc(cx, cy, labelR, 0, Math.PI * 2);
    ctx.fill();

    // Subtle crisp paper edge shadow
    ctx.strokeStyle = 'rgba(148, 162, 188, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Classic vinyl label concentric pressing ridge
    const pressR = labelR * 0.68;
    ctx.strokeStyle = 'rgba(154, 166, 188, 0.32)';
    ctx.lineWidth = wide ? 1.1 : 1.5;
    ctx.beginPath();
    ctx.arc(cx + SX * 0.6, cy + SY * 0.6, pressR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.lineWidth = wide ? 1.0 : 1.3;
    ctx.beginPath();
    ctx.arc(cx + LX * 0.6, cy + LY * 0.6, pressR, 0, Math.PI * 2);
    ctx.stroke();

    // Rotating blind-embossed geometric celestial emblem on the label (makes spin visibly hypnotic!)
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(spin);

    // Asymmetric embossed crescent arc & orbital pip
    const embR = labelR * 0.44;
    ctx.strokeStyle = 'rgba(158, 170, 192, 0.36)';
    ctx.lineWidth = wide ? 1.2 : 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, embR, -0.4, Math.PI * 1.15);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = wide ? 1.0 : 1.3;
    ctx.beginPath();
    ctx.arc(-0.7, -0.7, embR, -0.4, Math.PI * 1.15);
    ctx.stroke();

    // Tiny orbital registration dot & fine radial balance ticks
    const dotX = Math.cos(Math.PI * 1.55) * (labelR * 0.52);
    const dotY = Math.sin(Math.PI * 1.55) * (labelR * 0.52);
    ctx.fillStyle = 'rgba(156, 168, 192, 0.46)';
    ctx.beginPath();
    ctx.arc(dotX, dotY, wide ? 2.1 : 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.beginPath();
    ctx.arc(dotX + 0.6, dotY + 0.6, wide ? 1.5 : 2.3, 0, Math.PI * 2);
    ctx.fill();

    // Minimalist embossed radial hairlines (12 clock ticks around outer label band)
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const r1 = labelR * 0.80;
      const r2 = labelR * (i % 3 === 0 ? 0.90 : 0.85);
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(154, 166, 188, 0.42)' : 'rgba(168, 178, 198, 0.25)';
      ctx.lineWidth = i % 3 === 0 ? 1.2 : 0.8;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
      ctx.stroke();
    }
    ctx.restore();

    // Raised ceramic center spindle & its crisp long directional cast shadow!
    const spR = wide ? 3.8 : 5.5;
    const spShadowLen = wide ? 14 : 22;

    // Slender conical shadow cast by the vertical spindle pin
    ctx.save();
    const shGrad = ctx.createLinearGradient(cx, cy, cx + SX * spShadowLen, cy + SY * spShadowLen);
    shGrad.addColorStop(0, 'rgba(122, 138, 168, 0.44)');
    shGrad.addColorStop(1, 'rgba(148, 164, 192, 0)');
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.moveTo(cx - SY * spR * 0.85, cy + SX * spR * 0.85);
    ctx.lineTo(cx + SX * spShadowLen - SY * spR * 0.45, cy + SY * spShadowLen + SX * spR * 0.45);
    ctx.lineTo(cx + SX * spShadowLen + SY * spR * 0.45, cy + SY * spShadowLen - SX * spR * 0.45);
    ctx.lineTo(cx + SY * spR * 0.85, cy - SX * spR * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Sunken spindle hole collar
    drawDebossedDimple(cx, cy, spR * 1.45, 0.9);
    // Gleaming white ceramic spindle top
    drawRaisedDisc(cx, cy, spR, 2.5, '#ffffff', '#dce3ef');
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx + LX * spR * 0.28, cy + LY * spR * 0.28, spR * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // ------------------------------------------------------------------
    // 7. SCULPTED WHITE CERAMIC TONEARM ASSEMBLY (Bridges x=480 in wide!)
    // ------------------------------------------------------------------
    const { gx, gy, gBaseR, styR, styDiscAngle, headLen, wandW, cwDist, cwLen, cwRad } = cfg;

    // Exact stylus landing coordinates on Track 2 (with subtle alive micro-tracking)
    const activeDiscAngle = styDiscAngle + armMicro;
    const sx = cx + Math.cos(activeDiscAngle) * styR;
    const sy = cy + Math.sin(activeDiscAngle) * styR;

    // Groove tangent at stylus point (clockwise rotation -> tangent = angle + pi/2)
    const tanAngle = activeDiscAngle + Math.PI * 0.5;
    const tx = Math.cos(tanAngle);
    const ty = Math.sin(tanAngle);

    // Bend / collar point where straight wand meets angled porcelain headshell
    const bx = sx - tx * headLen;
    const by = sy - ty * headLen;

    // Main wand vector from gimbal pivot to headshell bend
    const wdx = bx - gx;
    const wdy = by - gy;
    const wandLen = Math.hypot(wdx, wdy);
    const ux = wdx / wandLen;
    const uy = wdy / wandLen;
    // Perpendicular to wand (pointing roughly toward upper-left light)
    const px = -uy;
    const py = ux;

    // Empty tonearm rest post & cradle (adds authentic industrial realism)
    const restX = gx + Math.cos(cfg.restAngle) * cfg.restDist;
    const restY = gy + Math.sin(cfg.restAngle) * cfg.restDist;
    drawRecessedWell(restX, restY, wide ? 8.5 : 11.5, 0.75);
    drawRaisedDisc(restX, restY, wide ? 5.5 : 7.5, 5, '#ffffff', '#e0e6f0');
    // Tiny U-cradle clip notch
    ctx.save();
    ctx.strokeStyle = 'rgba(156, 170, 196, 0.45)';
    ctx.lineWidth = wide ? 1.5 : 2;
    ctx.beginPath();
    ctx.arc(restX, restY, wide ? 3.2 : 4.2, 0.2, Math.PI * 1.4);
    ctx.stroke();
    ctx.restore();

    // Gimbal sunken mounting collar & tiered porcelain turret base
    drawRecessedWell(gx, gy, gBaseR + (wide ? 5 : 7), 0.92);
    drawRaisedDisc(gx, gy, gBaseR, wide ? 8 : 11, '#ffffff', '#e4e9f2');

    // Stepped inner machined bearing ring
    drawRecessedWell(gx, gy, gBaseR * 0.66, 0.8);
    drawRaisedDisc(gx, gy, gBaseR * 0.48, wide ? 5 : 7, '#ffffff', '#e8edf5');

    // Subtle anti-skate micro-dial tucked cleanly beside gimbal
    const askX = gx + gBaseR * 0.82;
    const askY = gy + gBaseR * 0.62;
    drawRecessedWell(askX, askY, wide ? 8.5 : 12, 0.75);
    drawRaisedDisc(askX, askY, wide ? 6.2 : 9, 4, '#ffffff', '#e3e8f2');
    drawDebossedDimple(askX - 1.5, askY - 1.8, wide ? 1.4 : 2.0, 1.0);

    // ------------------------------------------------------------------
    // FLOATING TONEARM CAST SHADOW (Creates dramatic 3D hover above vinyl!)
    // ------------------------------------------------------------------
    const drawArmShadowPath = (ox, oy, alpha, blur) => {
      ctx.save();
      ctx.strokeStyle = `rgba(122, 138, 170, ${alpha})`;
      ctx.fillStyle = `rgba(122, 138, 170, ${alpha})`;
      ctx.shadowColor = `rgba(122, 138, 170, ${alpha * 0.85})`;
      ctx.shadowBlur = blur;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Counterweight + wand shadow
      const cwTailX = gx - ux * (cwDist + cwLen * 0.5);
      const cwTailY = gy - uy * (cwDist + cwLen * 0.5);

      // Wand tube shadow
      ctx.lineWidth = wandW * 1.05;
      ctx.beginPath();
      ctx.moveTo(gx + ox, gy + oy);
      ctx.lineTo(bx + ox * 0.72, by + oy * 0.72);
      ctx.stroke();

      // Counterweight cylinder shadow
      ctx.lineWidth = cwRad * 1.9;
      ctx.beginPath();
      ctx.moveTo(gx - ux * (cwDist - cwLen * 0.42) + ox * 0.9, gy - uy * (cwDist - cwLen * 0.42) + oy * 0.9);
      ctx.lineTo(cwTailX + ox * 0.9, cwTailY + oy * 0.9);
      ctx.stroke();

      // Headshell shadow (hovers very close to vinyl near stylus tip!)
      ctx.lineWidth = wide ? 10 : 14;
      ctx.beginPath();
      ctx.moveTo(bx + ox * 0.66, by + oy * 0.66);
      ctx.lineTo(sx - tx * 4 + ox * 0.34, sy - ty * 4 + oy * 0.34);
      ctx.stroke();
      ctx.restore();
    };

    const armH = wide ? 13 : 19;
    drawArmShadowPath(SX * armH, SY * armH, 0.24, wide ? 9 : 13);
    drawArmShadowPath(SX * (armH * 0.55), SY * (armH * 0.55), 0.12, wide ? 4 : 6);

    // ------------------------------------------------------------------
    // COUNTERWEIGHT & TONEARM WAND (Cylindrical porcelain shading)
    // ------------------------------------------------------------------
    // Rear tail rod connecting gimbal to counterweight
    const drawCylindricalSegment = (x1, y1, x2, y2, thickness) => {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      if (len < 0.001) return;
      const nx = -dy / len;
      const ny = dx / len;
      // Ensure normal points toward upper-left light
      const sign = nx * LX + ny * LY >= 0 ? 1 : -1;
      const lnx = nx * sign;
      const lny = ny * sign;

      const mx = (x1 + x2) * 0.5;
      const my = (y1 + y2) * 0.5;
      const half = thickness * 0.5;

      const cylG = ctx.createLinearGradient(
        mx + lnx * half,
        my + lny * half,
        mx - lnx * half,
        my - lny * half
      );
      cylG.addColorStop(0, '#ffffff');
      cylG.addColorStop(0.28, '#ffffff');
      cylG.addColorStop(0.58, '#eef2f8');
      cylG.addColorStop(0.86, '#cfd8e8');
      cylG.addColorStop(1, '#e8edf6'); // crisp bounce rim on dark edge

      ctx.save();
      ctx.strokeStyle = cylG;
      ctx.lineWidth = thickness;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Razor-crisp specular glint line along top-left ridge of cylinder
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
      ctx.lineWidth = Math.max(0.8, thickness * 0.16);
      ctx.beginPath();
      ctx.moveTo(x1 + lnx * half * 0.45, y1 + lny * half * 0.45);
      ctx.lineTo(x2 + lnx * half * 0.45, y2 + lny * half * 0.45);
      ctx.stroke();
      ctx.restore();
    };

    // Rear rod
    drawCylindricalSegment(
      gx,
      gy,
      gx - ux * (cwDist + cwLen * 0.62),
      gy - uy * (cwDist + cwLen * 0.62),
      wandW * 0.92
    );

    // Matte porcelain cylindrical counterweight
    ctx.save();
    const cwCx = gx - ux * cwDist;
    const cwCy = gy - uy * cwDist;
    ctx.translate(cwCx, cwCy);
    ctx.rotate(Math.atan2(uy, ux));

    const cwG = ctx.createLinearGradient(0, -cwRad, 0, cwRad);
    cwG.addColorStop(0, '#e3e8f2');
    cwG.addColorStop(0.18, '#cfd8e8');
    cwG.addColorStop(0.52, '#f2f5fa');
    cwG.addColorStop(0.78, '#ffffff');
    cwG.addColorStop(1, '#f8f9fc');
    ctx.fillStyle = cwG;
    rrect(-cwLen * 0.5, -cwRad, cwLen, cwRad * 2, 3.5);
    ctx.fill();

    // Recessed tracking-force ring groove around counterweight
    ctx.strokeStyle = 'rgba(148, 164, 192, 0.48)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cwLen * 0.22, -cwRad + 1);
    ctx.lineTo(cwLen * 0.22, cwRad - 1);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cwLen * 0.22 - 1.2, -cwRad + 1);
    ctx.lineTo(cwLen * 0.22 - 1.2, cwRad - 1);
    ctx.stroke();
    ctx.restore();

    // Main tonearm wand tube from gimbal to headshell collar
    drawCylindricalSegment(gx, gy, bx, by, wandW);

    // Machined collar ring at bend joint
    drawCylindricalSegment(bx - ux * 6, by - uy * 6, bx + ux * 2, by + uy * 2, wandW * 1.38);

    // Sculpted gimbal yoke bridge over pivot (anchors wand to turret cleanly)
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(Math.atan2(uy, ux));
    const yokeW = wide ? 15 : 22;
    const yokeH = wide ? 24 : 34;

    ctx.shadowColor = 'rgba(128, 144, 174, 0.30)';
    ctx.shadowBlur = 7;
    ctx.shadowOffsetX = SX * 3.5;
    ctx.shadowOffsetY = SY * 3.5;

    const yokeG = ctx.createLinearGradient(-yokeW / 2, -yokeH / 2, yokeW / 2, yokeH / 2);
    yokeG.addColorStop(0, '#ffffff');
    yokeG.addColorStop(0.55, '#f6f8fb');
    yokeG.addColorStop(1, '#dce3ef');
    ctx.fillStyle = yokeG;
    rrect(-yokeW / 2, -yokeH / 2, yokeW, yokeH, 5);
    ctx.fill();
    ctx.restore();

    // Crisp pivot cap screw atop gimbal yoke
    drawRaisedDisc(gx, gy, wide ? 4.2 : 6, 2.5, '#ffffff', '#dce2ee');
    drawDebossedDimple(gx, gy, wide ? 1.5 : 2.1, 0.95);

    // ------------------------------------------------------------------
    // 8. PORCELAIN HEADSHELL, FINGER-LIFT FIN & STYLUS CONTACT SPARKLE
    // ------------------------------------------------------------------
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(tanAngle);

    const hsW = wide ? 12 : 17;
    const hsL = headLen + (wide ? 2 : 3);

    // Slender curved white finger-lift fin projecting from outer edge of headshell
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = wide ? 2.0 : 2.8;
    ctx.lineCap = 'round';
    ctx.shadowColor = 'rgba(130, 146, 176, 0.35)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetX = 3;
    ctx.shadowOffsetY = 3;
    ctx.beginPath();
    ctx.moveTo(hsL * 0.45, -hsW * 0.42);
    ctx.quadraticCurveTo(hsL * 0.56, -hsW * 1.15, hsL * 0.84, -hsW * 1.38);
    ctx.stroke();
    ctx.restore();

    // Sculpted chamfered headshell body
    ctx.beginPath();
    ctx.moveTo(-2, -hsW * 0.34);
    ctx.lineTo(hsL * 0.24, -hsW * 0.52);
    ctx.lineTo(hsL - 3, -hsW * 0.44);
    ctx.quadraticCurveTo(hsL + 2, -hsW * 0.42, hsL + 2, 0);
    ctx.quadraticCurveTo(hsL + 2, hsW * 0.42, hsL - 3, hsW * 0.44);
    ctx.lineTo(hsL * 0.24, hsW * 0.52);
    ctx.lineTo(-2, hsW * 0.34);
    ctx.closePath();

    const hsG = ctx.createLinearGradient(0, -hsW * 0.55, hsL, hsW * 0.55);
    hsG.addColorStop(0, '#ffffff');
    hsG.addColorStop(0.5, '#f7f8fb');
    hsG.addColorStop(1, '#dce3f0');
    ctx.fillStyle = hsG;
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Twin precision recessed cartridge mounting screws on headshell top
    drawDebossedDimple(hsL * 0.58, -hsW * 0.2, wide ? 1.4 : 2.0, 1.0);
    drawDebossedDimple(hsL * 0.58, hsW * 0.2, wide ? 1.4 : 2.0, 1.0);

    // Subtle frosted crystal cantilever nose peeking forward to the exact groove
    const noseTip = hsL + (wide ? 4.5 : 6);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.lineWidth = wide ? 1.1 : 1.4;
    ctx.beginPath();
    ctx.moveTo(hsL, 0);
    ctx.lineTo(noseTip, 0);
    ctx.stroke();
    ctx.restore();

    // Crisp micro-glint right where the diamond stylus tip meets the sunlit white vinyl groove
    const tipX = bx + tx * noseTip;
    const tipY = by + ty * noseTip;
    const glintPulse = 0.65 + 0.35 * Math.sin(t * 2.4);
    const styGlow = ctx.createRadialGradient(tipX, tipY, 0.5, tipX, tipY, wide ? 8 : 11);
    styGlow.addColorStop(0, `rgba(255, 255, 255, ${0.95 * glintPulse})`);
    styGlow.addColorStop(0.35, `rgba(225, 245, 255, ${0.42 * glintPulse})`);
    styGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = styGlow;
    ctx.beginPath();
    ctx.arc(tipX, tipY, wide ? 8 : 11, 0, Math.PI * 2);
    ctx.fill();

    // ------------------------------------------------------------------
    // 9. SOFT MORNING WINDOW-LIGHT CAUSTIC VEIL (Gallery atmosphere)
    // ------------------------------------------------------------------
    ctx.save();
    ctx.translate(sunDrift * 0.8, 0);
    for (let b = 0; b < 3; b++) {
      const bx0 = -120 + b * 320;
      const bw = 130 + b * 24;
      const bandG = ctx.createLinearGradient(bx0, 0, bx0 + bw, bw * 0.72);
      bandG.addColorStop(0, 'rgba(255, 255, 255, 0)');
      bandG.addColorStop(0.5, 'rgba(255, 254, 250, 0.14)');
      bandG.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = bandG;
      ctx.beginPath();
      ctx.moveTo(bx0, 0);
      ctx.lineTo(bx0 + bw, 0);
      ctx.lineTo(bx0 + bw + 340, H);
      ctx.lineTo(bx0 + 340, H);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
);
