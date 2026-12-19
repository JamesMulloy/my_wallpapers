W.Head = (() => {
  const out = {};
  function init() {
    const { bw: w, h } = W.L;
    const compact = w / h < 1.32;
    const scale = compact ? Math.min(h / 1220, w / 945) : Math.min(h / 1080, w / 1550);
    const x = w * (compact ? 0.47 : 0.41) - 776 * scale;
    const y = h * (compact ? 0.485 : 0.46) - 502 * scale;
    const at = (u, v) => [x + u * scale, y + v * scale];
    Object.assign(out, { x, y, scale, compact, at, eyePx: at(963, 548), eyeR: 26 * scale,
      eye2Px: at(1109, 539),
      anchors: { ear: at(545, 523), crown: at(856, 213), jaw: at(997, 748), neck: at(499, 766) } });
  }
  function draw(c, color) {
    if (color) geometry(c, color);
    else W.Material.cast(c, geometry);
  }

  // The drafting pen and the relief map share all their contours.
  function geometry(c, color) {
    const wire = !!color, rnd = W.rng(704);
    const parts = W.Material.parts;
    let part = parts.neck;
    const mat = (z, light, id = part) => 'rgb(' + z + ',' + light + ',' + id * 20 + ')';
    // Palette entries describe height and reflectance in the casting.
    const ink = [28,45], abyss = [28,45], dark = [75,88], iron = [114,113];
    const shade = [135,135], stone = [156,173], light = [185,178], rust = [156,132];
    const sun = light;
    c.save();
    c.lineJoin = 'round'; c.lineCap = 'round';

    const path = (d, fill, stroke = ink, weight = 3) => {
      const p = typeof d === 'string' ? new Path2D(d) : d;
      if (fill) {
        if (wire) {
          c.fillStyle = '#101316'; c.fill(p);
          c.fillStyle = color(fill === abyss ? 0.01 : fill === dark ? 0.05 : 0.105);
        } else c.fillStyle = mat(fill[0], fill[1]);
        c.fill(p);
      }
      if (stroke) {
        // Wire pens: edges and ink contours stay heavy; thick vents and accents go slim.
        const slim = wire && !fill && weight >= 3 && !(stroke === ink && weight <= 3.6);
        if (wire) c.strokeStyle = color(slim ? 0.6 : weight >= 3 ? 0.98 : 0.68);
        else if (stroke === ink) c.strokeStyle = mat(fill ? 67 : 102, 85);
        else c.strokeStyle = stroke === iron ? mat(102,106) : mat(151,143);
        c.lineWidth = wire ? (slim ? 1.25 : weight * 0.42 + 0.55) : weight * (weight<8 ? .74 : 1); c.stroke(p);
      }
      return p;
    };
    const line = (d, col = ink, w = 1.7) => path(d, null, col, w);
    function ring(x, y, r, f, s = ink, w = 2.5) {
      const p = new Path2D(); p.arc(x, y, r, 0, Math.PI * 2); path(p, f, s, w);
    }
    function bolt(x, y, r = 5) {
      ring(x, y, r, dark, ink, 1.4);
      if (!wire) ring(x,y,r*.63,shade,ink,.7);
      line(`M${x-r*0.58} ${y+r*0.3}l${r*1.16} ${-0.6*r}`, stone, 1.4);
    }
    // Section hatching appears only on the drafting sheet.
    function hatch(mask, x, y, w, h) {
      if (!wire) return;
      c.save(); c.clip(mask);
      const t = c.getTransform(), px = Math.hypot(t.a, t.b) || 1;
      const step = Math.max(8, 4.5 / px), lines = new Path2D();
      for (let i = -h; i < w; i += step * (0.9 + rnd() * 0.35)) {
        lines.moveTo(x+i, y+h); lines.lineTo(x+i+h, y);
      }
      c.strokeStyle = color(0.4); c.lineWidth = Math.max(0.5, 0.6 / px); c.stroke(lines);
      c.restore();
    }
    // Buried neck and the loose bundle feeding the auditory unit.
    for (const [d, w] of [['M564 594C532 823 226 637 211 839',45],
      ['M538 619C488 757 362 663 240 808',20], ['M658 615C572 808 337 679 312 888',58],
      ['M604 604C614 791 405 682 395 871',27], ['M600 621C633 793 439 715 452 915',16]]) {
      if (wire) {
        // Dark jacket core between two fine amber edges, with occasional ribs.
        const p = new Path2D(d);
        c.strokeStyle = color(0.85); c.lineWidth = w + 2.6; c.stroke(p);
        c.strokeStyle = '#101316'; c.lineWidth = w; c.stroke(p);
        c.strokeStyle = color(0.05); c.stroke(p);
        c.lineCap = 'butt'; c.setLineDash([1.2, 15 + w * 0.25]);
        c.strokeStyle = color(0.38); c.lineWidth = w - 3; c.stroke(p);
        c.setLineDash([]); c.lineCap = 'round';
        continue;
      }
      line(d, abyss, w+7); line(d, iron, w);
      c.lineCap = 'butt';
      c.setLineDash([2, 9]); line(d, ink, w); c.setLineDash([]); c.lineCap = "round";
      c.save(); c.translate(0,-w*0.24); line(d, shade, w*0.12); c.restore();
    }
    path('M418 501L792 464 996 755 920 856 755 899 465 859 437 780Z', abyss);
    for (let i = 0; i < 7; i++) {
      c.save(); c.translate(i*31, i*6);
      path('M438 608L458 626 494 835 471 839Z', iron, ink, 2);
      line('M444 623L479 831', shade); c.restore();
    }
    part = parts.bridge;
    // Face cavity, far temple and cheek.
    path('M751 383L1114 421 1130 492 1120 569 1129 654 1076 801 944 851 798 798Z', abyss, ink, 6);
    path('M1108 572L1129 559 1140 585 1141 680 1090 771 1066 764Z', stone);
    part = parts.shell;
    // The armored dome is made of overlapping castings, with a broken ridge.
    const shell = path('M399 480Q390 368 462 270Q528 177 650 156L692 140Q845 126 944 186L973 210Q1070 259 1099 393L1122 435 1097 487 847 511 727 672 518 651Z', stone, ink, 6);
    c.save(); c.clip(shell);
    if (!wire) { c.fillStyle = mat(156,173,parts.shellPaint); c.fill(new Path2D('M654 157C801 157 879 253 905 397L944 397Q888 153 722 143Z')); }
    hatch(shell, 393,139,735,491);
    line('M501 235Q628 167 745 225L759 246 793 259Q843 319 855 399L842 421 759 464 725 538', ink, 3.6);
    line('M568 210Q681 191 741 229L754 250 789 263Q833 319 849 395', sun, 2);
    line('M391 386L443 348 469 351 521 319 608 318 645 337 753 357 768 384 832 416', ink, 3);
    line('M518 313L607 312 648 330 751 351M768 388L818 412',light);
    line('M950 197Q1034 264 1056 389M958 199Q1039 263 1061 388',iron,2);
    // Inspection hatch and counterbored screws on the blind side.
    path('M550 294Q584 253 634 252L682 261 695 276 686 303 660 313 609 301 553 303Z',shade,ink,2.3);
    line('M571 288Q603 255 639 261L675 269 682 280 675 298 662 302 616 292 571 294Z',ink,1);
    for (let j = 0; j < 4; j++) line('M'+(615+10*j)+' '+(271+j)+'l-8 12',ink,4);
    bolt(584,287,3); bolt(666,285,3);
    c.restore();
    // Crown handle projects beyond the shell, so it stays outside the clip.
    path('M657 174L682 139 712 129 783 133 827 150 840 168 834 184 799 186 765 168 693 165 672 180Z', shade);
    line('M703 169L723 149 780 151 830 177');
    c.save(); c.clip(shell);
    path('M641 344L745 365 763 400 669 380Z',dark,ink,2);
    for(let i=0;i<7;i++) line(`M${657+i*13} ${351+i*2.7}l12 23`, shade,4);
    // Fractures taper into the plate instead of following the panel seams.
    line('M853 171L863 207 852 224 867 244 862 268 876 290M855 220L834 217 822 204 801 199M1034 308L1013 330 1017 349 999 361 1008 393', iron,2.4);
    line('M861 209L850 225 864 246M1010 330L1014 347',sun,1.4);
    line('M866 243L884 248 890 265 902 270 911 286 925 288M893 267L895 282 886 297 885 313M1013 331L989 315 978 316 963 300', ink,1.4);
    for(const [x,y] of [[637,310],[787,372],[819,396],[877,361],[1037,374],[934,245],[826,170]]) bolt(x,y);
    if (wire) {
      for(let i=0;i<5;i++) line(`M${433+i*26} ${335-i*28} Q${769+i*14} ${257-i*38} ${1096-i*14} ${393-i*31}`, ink,0.7);
    }
    c.restore();
    part = parts.lens;
    // Independent optics in the deep recess below the brow.
    function optic(x,y,aspect,size) {
      c.save(); c.translate(x,y); c.transform(aspect,-0.055,0.055,1,0,0); c.scale(size,size);
      for (const [r,f] of [[80,dark],[72,iron],[67,abyss],[57,shade],[52,ink],[46,abyss],[38,abyss],[32,abyss]]) ring(0,0,r,f);
      for(let i=0;i<24;i++) { c.rotate(Math.PI/12); line('M0 -67V-60',i%3 ? iron : light, i%3 ? 2 : 4); }
      for (let i=0;i<4;i++) {c.rotate(Math.PI/2); line('M-12 -42L10 -42', light, 3);}
      c.restore();
    }
    optic(1109,539,0.47,0.77); optic(963,548,0.87,1);
    part = parts.bridge;
    // Nose bridge, vented muzzle and chin.
    path('M1023 472L1088 459 1097 561 1118 661 1098 727 1042 752 984 681 1028 586Z', iron);
    path('M1046 485L1084 477 1090 565 1113 661 1091 682 1052 681 1021 652 1045 584Z',stone);
    line('M1028 644L1056 664 1105 655M1071 567L1087 647');
    part = parts.grille;
    path('M874 636L950 623 1018 647 1048 689 1112 672 1085 780 1009 838 897 843 856 766Z',dark);
    const grille = path('M908 671L992 682 1031 706 1088 690 1071 766 1003 806 921 791Z',abyss);
    hatch(grille,903,667,190,148);
    for(let i=0;i<7;i++) {
      c.save(); c.translate(922+i*15,681+i*3.4); c.rotate(0.16);
      path('M0 0L9 2 7 102 0 99Z',shade,ink,1.3); line('M7 6L5 96',stone,1); c.restore();
    }
    for(let i=0;i<4;i++) line(`M${1041+i*12} ${710-i*4}l-15 ${77-i*4}`,stone,5);
    path('M871 764L1002 813 1078 769 1071 807 1016 852 895 865 853 836Z',shade);
    part = parts.cheek;
    const cheek = path('M815 553L864 532 897 591 924 609 986 617 1005 650 916 668 902 757 877 826 814 859 726 816 735 686Z',stone,ink,4);
    hatch(cheek,730,542,280,319);
    line('M866 566L880 606 916 637 969 637M898 666L869 755 876 782 848 818M886 680L861 756 868 779');
    bolt(880,635); bolt(953,648);
    part = parts.temple;
    const side = path('M615 441L713 401 806 422 880 467 876 506 829 571 817 649 784 700 769 798 733 848 631 827 597 732 559 650Z',iron,ink,5);
    hatch(side,596,404,284,433);
    path('M700 466L786 481 813 507 782 609 754 642 732 717 679 765 650 714Z',dark);
    line('M799 502L770 601 746 628 721 711 692 734',shade,3);
    for(let i=0;i<5;i++) line(`M${742-i*4} ${513+i*17}l34 6`,ink,7);
    path('M696 634L715 611 740 616 721 682 692 705 681 701Z',iron,ink,2);
    bolt(720,628,5); bolt(698,682,5);
    line('M808 544L831 516 849 510 815 563 809 596 793 614Z', ink,2);
    path('M677 740L720 711 756 726 740 794 720 819 666 803Z',iron);
    bolt(708,762,14);bolt(746,458);bolt(804,479);
    part = parts.visor;
    // Projecting visor, with a deep dark lip.
    path('M785 400L884 385 1026 375 1099 391 1157 435 1146 482 1063 503 934 508 868 536 824 500Z',dark,ink,5);
    const brow=path('M783 397L858 381 1017 369 1100 386 1156 429 1148 463 1062 479 961 479 883 501 836 478Z',light,ink,4);
    c.save(); c.clip(brow);
    if (!wire) { c.fillStyle = mat(185,178,parts.visorPaint); c.fill(new Path2D('M889 380L914 378 950 441 944 479 917 488 924 444Z')); }
    c.restore();
    line('M791 412L878 464 948 444 1080 430 1156 435M878 465L882 500M1061 478L1073 431 1030 373',ink,2.6);
    line('M886 469L950 450 1067 437M1080 436L1146 441',sun,2);
    hatch(brow,789,368,370,140);
    bolt(903,475,4); bolt(1048,457,4); bolt(1094,451,4);
    part = parts.drive;
    // Concentric drive housing. Work in circular coordinates before foreshortening.
    c.save(); c.translate(545,523); c.transform(0.87,-0.06,0.065,1,0,0);
    ring(32,-6,167,abyss,ink,6);ring(17,-3,166,iron);ring(0,0,161,shade,ink,5);
    ring(0,0,150,iron);ring(0,0,136,abyss);
    for(let i=0;i<12;i++) {
      c.rotate(Math.PI/6);
      path('M-32 -151Q0 -159 32 -151L26 -133Q0 -137 -26 -133Z',i%4===2 ? rust : stone,ink,2);
      bolt(0,-143,3.8);
      for(let j=0;j<4;j++) line(`M${-19+j*10} -131v10`,shade,3);
    }
    ring(0,0,118,dark,ink,4);ring(-6,1,110,stone);
    const hub = new Path2D();hub.arc(-6,1,103,0,Math.PI*2);
    path(hub,shade,ink,2);
    ring(-6,1,78,null,ink,1.1);
    hatch(hub,-110,-105,210,210);
    for (let i=0;i<6;i++) { c.rotate(Math.PI/3); bolt(0,-88,6); }
    c.save();c.rotate(0.13); c.translate(-9,-3);
    if (!wire) c.scale(.83,.83);
    // Cut stencil numerals, independent of installed fonts.
    const mark = wire ? color(1) : mat(135,135,parts.stencil);
    for(const d of ['M-29 -36L-45 -36 -58 -22 -58 23 -46 36 -29 36 -29 21 -38 21 -41 17 -41 -18 -37 -22 -29 -22Z',
      'M-24 -36L-10 -36 2 -23 2 23 -10 36 -24 36 -24 21 -18 21 -15 17 -15 -18 -18 -22 -24 -22Z',
      'M11 -36H65V-23L38 36H18L46 -20H11Z']) { c.fillStyle=mark;c.fill(new Path2D(d)); }
    c.restore();c.restore();
    c.restore();
  }
  return { out, init, draw };
})();
