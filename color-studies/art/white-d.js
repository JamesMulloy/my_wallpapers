study('High Tide', 'A white canvas unzips to reveal a lone red sail on a turquoise sea.', (ctx, t, wide = false) => {
  let c = ctx; const end = 632, horizon = 274, tau = Math.PI * 2
  const scale = c.getTransform().a
  let seed = 872312
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296)
  function gradient(x, y, X, Y, ...colors) {
    const g = c.createLinearGradient(x, y, X, Y)
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
    return g
  }
  function fill(color) {
    c.fillStyle = color
    c.fill()
  }
  function line(color, width) {
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  }
  function shadow(blur = 0, y = 0, color = '#15314a50') {
    c.shadowColor = blur ? color : 'transparent'
    c.shadowBlur = blur * scale
    c.shadowOffsetY = y * scale
  }
  function pill(x, y, w, h, r, color) {
    c.beginPath()
    c.roundRect(x, y, w, h, r)
    fill(color)
  }
  function edge(x, side) {
    const u = Math.min(1, Math.max(0, 1 - x / end))
    const spread = u * u * (3 - 2 * u)
    return horizon + (wide ? 0.72 : 1) * (14 * Math.sin(tau * u) * spread +
      side * (133 * spread + 19 * Math.sin(Math.PI * u) ** 2)) + side * 5
  }
  function rail(side, offset = 0) {
    c.beginPath()
    for (let x = -12; x <= 976; x += 4) c.lineTo(x, edge(x, side) + offset * side)
  }
  c.save()
  c.lineJoin = c.lineCap = 'round'
  bake(ctx,'fabric',0,0,960,540,c=>{
    c.fillStyle = gradient(300, 0, 480, 540, '#f5f6f8', '#fff', '#fafbfd', '#eff1f4')
    c.fillRect(0, 0, 960, 540)
    // Two fine opposing threads give the white fabric a visible weave up close.
    for(const sign of [-1,1]){
      c.beginPath()
      for(let i=-200;i<1160;i+=1.8){
        c.moveTo(i,0)
        c.lineTo(i+sign*168,540)
      }
      c.strokeStyle=sign>0?'#7997b30d':'#627da30a';c.lineWidth=.34;c.stroke()
    }
  },2)
  // The recess under the two turned hems.
  c.save()
  rail(-1)
  for (let x = 976; x >= -12; x -= 4) c.lineTo(x, edge(x, 1))
  c.closePath()
  c.clip()
  c.fillStyle = gradient(32, 360, 411, 171, '#91eade', '#2cc2cf', '#078eb5', '#03689d', '#034770', '#032f53')
  c.fillRect(0, 0, 960, 540)
  for (let i = 0; i < 95; i++) {
    const x = rand() * 630, y = 130 + rand() * 290
    const r = 15 + rand() * 78
    const g = c.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, i % 2 ? '#72fff425' : '#00295025')
    g.addColorStop(1, '#17afcc00')
    c.fillStyle = g
    c.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  c.save()
  c.globalCompositeOperation='screen'
  for(let j=0;j<34;j++){
    const phase=j*2.4+t*.67
    c.beginPath()
    for(let y=115;y<430;y+=3){
      const x=j*8+(y-275)*.31+8*Math.sin(phase+y*.056)+3*Math.sin(y*.14-phase)
      c.lineTo(x,y)
    }
    line('#a2ffff18',.5+Math.sin(phase)**2)
  }
  c.restore()
  seed=bake(ctx,'sea-texture',0,116,635,308,c=>{
    for (let i = 0; i < 4200; i++) {
      const x = rand() * 630, y = 124 + rand() * 300, l = rand() ** 3 * 9 + 0.6
      const glint = Math.sin(x * 0.18 + y * 0.48)
      c.globalAlpha = (0.09 + 0.08 * glint) * (0.3 + rand())
      c.beginPath()
      c.moveTo(x, y)
      c.quadraticCurveTo(x + l * 0.55, y + 0.8, x + l, y - l * 0.12)
      c.strokeStyle=i%3?'#bcfbff':'#012344';c.lineWidth=.35+rand()*.95;c.stroke()
      if(i%7===0 && glint>.85){
        c.globalAlpha=(glint-.85)*4
        c.fillStyle='#fffde7'
        c.fillRect(x,y,1+l*.5,.72)
      }
    }
    return seed
  },2)
  for(let j=0;j<520;j++){
    const x=(j*173.51)%590,y=125+(j*29.13)%302
    const light=Math.sin(t*1.64+j*13.97)
    if(light<.61)continue
    c.globalAlpha=(light-.61)**2*3
    c.fillStyle='#ccfbff';c.fillRect(x+2*Math.sin(j+t),y,2+j%4,.7)
  }
  c.globalAlpha = 1
  // Broken crests over a shallow reef.
  function surf(y, n) {
    return 60 + 0.54 * (y - 255) + 15 * Math.sin(y * 0.047) +
      4 * Math.sin(y * 0.123 + n) + n * 35 + 7 * Math.sin(t * 0.76 + y * 0.04 + n*.9)
  }
  for (let n = 0; n < 3; n++) {
    c.beginPath()
    c.moveTo(-140, 100)
    for (let y = 100; y <= 427; y++) c.lineTo(surf(y, n), y)
    c.lineTo(-140, 427)
    fill('#cbfff725')
    for (let i = 0; i < 1550; i++) {
      const y = 122 + 302 * rand(), d = 24 * rand() ** 3
      const x = surf(y, n) - d + 3 * rand()
      c.globalAlpha = (1 - d / 27) * (0.85 - n * 0.23) * rand()
      c.fillStyle = '#fff'
      c.fillRect(x, y, rand() * 2 + 0.4, rand() * 2.1 + 0.4)
    }
    c.globalAlpha = 1
  }
  for (const side of [-1, 1]) {
    rail(side)
    line('#00193236', 40)
    line('#00193241', 23)
    line('#00193287', 12)
  }

  // A single lateen sail and jib, viewed from above.
  c.save()
  c.translate(287 + 24 * Math.sin(t * 0.16), 274 - 9 * Math.sin(t * 0.16)+2*Math.cos(t*.72))
  c.rotate(-0.36 + 0.055 * Math.sin(t * 0.58))
  for (const side of [-1, 1]) {
    for (let i = 0; i < 650; i++) {
      const u = (rand() + 0.135 * t) % 1
      const x = 19 - 135 * u
      const y = side * (Math.min(6, u * 32) + u * (13 + 11 * rand()) + 1.9 * rand())
      c.globalAlpha = rand() * (1 - u) ** 1.3
      c.fillStyle = '#f4ffff'
      c.fillRect(x, y, rand() * 3, 0.4 + rand())
    }
  }
  c.globalAlpha = 1
  shadow(4, 4, '#00283b99')
  c.beginPath()
  c.moveTo(-21, -6)
  c.quadraticCurveTo(5, -11, 26, 0)
  c.quadraticCurveTo(7, 11, -21, 6)
  c.closePath()
  fill('#fffefa')
  shadow()
  pill(-18, -4.5, 13, 9, 2, '#bd7444')
  pill(-15, -3, 9, 6, 1, '#2b455d')
  shadow(3, 3)
  c.beginPath()
  c.moveTo(3, -1)
  c.quadraticCurveTo(-11, -23, -32, -19)
  c.lineTo(-19, -9)
  c.closePath()
  fill(gradient(-14, -21, -20, -4, '#ff9061', '#ff3d1d', '#c6180b'))
  line('#ffece3', 0.7)
  c.beginPath()
  c.moveTo(24, 0)
  c.quadraticCurveTo(15, -11, 0, -13)
  c.lineTo(5, -1)
  c.closePath()
  fill('#ff4a21')
  line('#fff', 0.7)
  c.restore()
  c.restore()

  bake(ctx,'zipper-'+wide,0,72,960,404,layer=>{
    c=layer;c.lineCap=c.lineJoin='round'
    // Subtle ridges, piping and stitches around the opening.
    for (const side of [-1, 1]) {
      for (let k = 35; k >= 1; k--) {
        rail(side, k)
        const a = (1 - k / 36) ** 3
        line('rgba(77,98,121,' + 0.15 * a + ')', 2.2)
      }
      rail(side, 19)
      line('#ffffffc9', 2)
      rail(side, 21)
      line('#99a1ae38', 0.9)
      c.setLineDash([4, 3])
      rail(side, 14)
      line('#909aa95e', 1.3)
      rail(side, 13.4)
      line('#ffffffed', 1)
      c.setLineDash([])
      rail(side, 2)
      line('#8594a6', 5)
      line('#e8eaef', 3)
      rail(side, 4)
      line('#fff', 1.3)
    }
    // Alternating rounded metal teeth.
    for (const side of [-1, 1]) {
      for (let x = side < 0 ? 0 : 4.5; x < 970;) {
        const slope = (edge(x + 1, side) - edge(x - 1, side)) / 2
        c.save()
        c.translate(x, edge(x, side))
        c.rotate(Math.atan(slope))
        c.scale(1, -side)
        c.beginPath()
        c.moveTo(-3.5, -4)
        c.lineTo(3.5, -4)
        c.lineTo(3, 2)
        c.lineTo(1.65, 3)
        c.lineTo(2.05, 6.1)
        c.quadraticCurveTo(0, 7, -2.05, 6.1)
        c.lineTo(-1.65, 3)
        c.lineTo(-3, 2)
        c.closePath()
        fill(gradient(-3.5, -1, 3, 0, '#a5b3c2', '#ffffff', '#e5ebef', '#8999aa'))
        line('#586c826b', 0.55)
        c.restore()
        x += 9 / Math.sqrt(1 + slope * slope)
      }
    }
    c=ctx
  })
  // Cast slider, bridge and freely hinged pull.
  c.save()
  c.translate(end, horizon)
  shadow(10, 6, '#12203963')
  c.beginPath()
  c.moveTo(-20, -19)
  c.bezierCurveTo(-6, -20, 5, -12, 21, -12)
  c.quadraticCurveTo(28, -12, 28, -5)
  c.lineTo(28, 5)
  c.quadraticCurveTo(28, 12, 21, 12)
  c.bezierCurveTo(5, 12, -6, 20, -20, 19)
  c.bezierCurveTo(-31, 18, -31, -18, -20, -19)
  c.closePath()
  fill(gradient(0, -19, 0, 20, '#fff', '#abb7c2', '#eef4fb', '#fff', '#8597a8', '#556475'))
  shadow()
  line('#758696', 1)
  c.save()
  c.translate(7, 1)
  c.rotate(0.67 + 0.035 * Math.sin(t * 0.6))
  shadow(8, 6, '#15253c66')
  c.beginPath()
  c.moveTo(-4, -9)
  c.quadraticCurveTo(1, -12, 18, -9)
  c.lineTo(76, -14)
  c.bezierCurveTo(92, -15, 92, 15, 76, 14)
  c.lineTo(18, 9)
  c.quadraticCurveTo(1, 12, -4, 9)
  c.closePath()
  c.roundRect(32, -5.7, 43, 11.4, 5)
  c.fillStyle = gradient(0, -14, 0, 14, '#899bad', '#fff', '#c3ced8', '#f8fbfd', '#fff', '#77889a')
  c.fill('evenodd')
  shadow()
  line('#708397', 1.1)
  c.clip('evenodd')
  const shine=45+67*Math.sin(t*.47)
  c.fillStyle=gradient(shine-12,5,shine+12,-5,'#ffffff00','#ffffffa0','#ffffff00')
  c.fillRect(-10,-18,112,36)
  c.restore()
  shadow(3, 2)
  pill(-16, -7, 32, 14, 5, gradient(0, -7, 0, 7, '#fff', '#d5dde6', '#fff', '#8193a6', '#506177'))
  shadow()
  line('#798799', 0.7)
  c.restore()
  c.restore()
})
