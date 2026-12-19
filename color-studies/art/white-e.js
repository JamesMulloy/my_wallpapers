study('Loop de Papier', 'A folded white glider unwinds a single curl of cobalt satin.', (ctx, t, wide = false) => {
  const c = ctx;
  c.save();
  function wash(x, y, u, v, stops) {
    const g = c.createLinearGradient(x, y, u, v);
    for (const [at, color] of stops) g.addColorStop(at, color);
    return g;
  }
  function face(points, paint, edge, width = 0.8) {
    c.beginPath();
    for (let i = 0; i < points.length; i++) {
      const [x, y] = points[i];
      if (i) c.lineTo(x, y);
      else c.moveTo(x, y);
    }
    c.closePath();
    c.fillStyle = paint;
    c.fill();
    if (edge) {
      c.strokeStyle = edge;
      c.lineWidth = width;
      c.stroke();
    }
  }
  function haze(x, y, rx, ry, ink) {
    c.save();
    c.translate(x, y);
    c.scale(rx, ry);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, ink);
    g.addColorStop(1, 'rgba(62,76,105,0)');
    c.fillStyle = g;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }

  c.fillStyle = wash(340, 0, 590, 540, [
    [0, '#ffffff'], [.54, '#f6f7fa'], [1, '#e9edf3']
  ]);
  c.fillRect(0, 0, 960, 540);
  c.lineJoin = 'round';
  const unit = c.getTransform ? Math.hypot(c.getTransform().a, c.getTransform().b) : 1;
  const lift = 5 * Math.sin(t * .68);
  const sway = 6 * Math.sin(t * .46);
  const y = wide ? 378 : 418;
  haze(671, y, 201, 29 - lift * .45, 'rgba(46,59,86,.14)');
  haze(646, y - 3, 112, 13, 'rgba(43,52,79,.09)');

  // Cut each turn of the ribbon at the point where it rolls edge-on.
  c.save();
  c.translate(0, 270);
  c.scale(1, wide ? .89 : 1);
  c.translate(0, -270);
  function ribbon(start, curves, paint, shadow) {
    c.save();
    c.beginPath();
    c.moveTo(...start);
    for (const curve of curves) c.bezierCurveTo(...curve);
    c.closePath();
    if (shadow) {
      c.shadowOffsetY = 12 * unit;
      c.shadowBlur = 10 * unit;
      c.shadowColor = 'rgba(22,46,105,.18)';
    }
    c.fillStyle = paint;
    c.fill();
    c.restore();
  }
  const a = 333 + sway, b = 170 + sway * .6;
  ribbon([-15, 230], [
    [65, 235, 92, 340, 195, 313],
    [269, 294, a + 3, 220, a, 203],
    [a + 7, 242, 277, 311, 198, 327],
    [94, 348, 46, 235, -15, 232]
  ], wash(0, 0, 340, 0, [
    [0, '#708fff'], [.24, '#164aff'], [.45, '#1135ce'],
    [.63, '#09269a'], [.77, '#041660'], [1, '#5079ff']
  ]), true);
  ribbon([a, 204], [
    [a - 3, 140, 198, b - 22, 196, 231],
    [196, 237, 197, 245, 201, 251],
    [177, 184, a - 22, b - 15, a, 204]
  ], wash(194, 220, 331, 183, [
    [0, '#0924aa'], [.25, '#245aff'], [.62, '#628aff'], [1, '#0d34dc']
  ]), true);
  ribbon([200, 248], [
    [222, 291, 308, 337 + sway, 383, 333 + sway],
    [453, 330 + sway, 510, 281 + lift, 598, 272 + lift],
    [510, 283 + lift, 463, 349 + sway, 384, 353 + sway],
    [299, 357 + sway, 217, 303, 200, 248]
  ], wash(203, 253, 579, 315, [
    [0, '#071976'], [.14, '#113de7'], [.33, '#316cff'],
    [.48, '#184cff'], [.67, '#0c29b4'], [.76, '#092296'], [1, '#527eff']
  ]), true);
  ribbon([202, 253], [
    [245, 314, 325, 337 + sway, 383, 333 + sway],
    [321, 340 + sway, 238, 311, 202, 253],
  ], 'rgba(196,222,255,.55)', false);
  c.restore();

  // Folds meet at the nose. Adjacent faces share an edge under the highlight.
  c.save();
  c.translate(0, lift);
  const nose = [856, 153], far = [501, 210], spine = [578, 270];
  const keel = [573, 373], tuck = [642, 318], root = [603, 298], tip = [716, 357];
  face([far, nose, tip, tuck, keel, spine], '#9daabd', '#a9b4c8', 1.2);
  face([far, nose, spine], wash(666, 174, 689, 237, [
    [0, '#fff'], [.42, '#fafbff'], [.85, '#e0e6f0'], [1, '#c0cbdd']
  ]), '#e0e5ef');
  face([spine, nose, root, keel], wash(673, 226, 690, 264, [
    [0, '#7586a5'], [.26, '#95a5c0'], [.64, '#647592'], [1, '#364560']
  ]));
  face([spine, keel, root], wash(574, 308, 603, 314, [
    [0, '#c5cfdf'], [.52, '#a3b0c6'], [1, '#74839f']
  ]));
  face([keel, root, tuck], wash(590, 358, 618, 304, [
    [0, '#aebbd0'], [.66, '#73839e'], [1, '#45536d']
  ]));
  face([root, tip, nose], wash(687, 232, 752, 331, [
    [0, '#fff'], [.45, '#fcfdff'], [.88, '#edf0f7'], [1, '#d5ddeb']
  ]), '#fff', 1);
  // A pair of inky stripes wraps the near wingtip.
  function along(p, q, f) {
    return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
  }
  for (const [i, j] of [[.12, .195], [.222, .239]]) {
    face([along(tip, root, i), along(tip, nose, i * .58),
      along(tip, nose, j * .58), along(tip, root, j)],
      wash(693, 342, 734, 333, [[0, '#1437c2'], [.58, '#2354fa'], [1, '#6589ff']]));
  }
  face([spine, [578, 268.6], nose], '#fff');
  face([root, [605, 300], nose], '#fff');
  face([tip, [716, 358.2], [603, 299], root], '#bdc8db');
  c.restore();
  c.restore();
});
