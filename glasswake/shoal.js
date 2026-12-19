function createShoal(n, seed) {
  const {sin, cos, exp, PI} = Math, tau = 2*PI
  const rand = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296)
  const vec = (m = n) => new Float32Array(m)
  const xyz = vec(3*n), u = new Float64Array(n), v = new Float64Array(n), du = vec(), dv = vec(), pace = vec(), lift = vec()
  const fin = vec(), fringe = vec()
  const start = 105*rand(), bias = tau*rand()
  let time = start + 93, elapsed = 0
  // On a recirculating stream surface, deposit pressure and momentum into
  // neighboring cells. Both coordinates wrap, including through the banked ends.
  const W = 128, H = 16, mass = vec(W*H), flux = vec(W*H)
  function wrap(x, w) {
    // A tiny negative coordinate can round all the way up to w.
    const value = x - w*Math.floor(x/w)
    return value >= w ? 0 : value
  }
  for (let i=0; i<n; i++) {
    u[i] = W*rand()
    v[i] = H*rand()
    pace[i] = du[i] = .87 + .38*rand()
    dv[i] = .14
    lift[i] = (rand()-.5)*(rand()-.5)*.076
  }
  for (let i=0; i<n; i++) {
    fin[i] = rand()*tau
    fringe[i] = (rand()-.5)*rand()**6
  }
  function swim(dt, signal) {
    mass.fill(0)
    flux.fill(0)
    for (let i=0; i<n; i++) {
      const x = u[i]|0, y = v[i]|0, a = u[i]-x, b = v[i]-y
      const j = y*W+x, k = y*W+((x+1)&(W-1)), l = (j+W)&(W*H-1), m = (k+W)&(W*H-1)
      mass[j] += (1-a)*(1-b); mass[k] += a*(1-b); mass[l] += (1-a)*b; mass[m] += a*b
      flux[j] += du[i]*(1-a)*(1-b); flux[k] += du[i]*a*(1-b)
      flux[l] += du[i]*(1-a)*b; flux[m] += du[i]*a*b
    }
    for (let i=0; i<n; i++) {
      const x = u[i]|0, y = v[i]|0, a = u[i]-x, b = v[i]-y
      const j = y*W+x, k = y*W+((x+1)&(W-1)), l = (j+W)&(W*H-1), m = (k+W)&(W*H-1)
      const front = mass[k]*(1-b) + mass[m]*b, rear = mass[j]*(1-b) + mass[l]*b
      const align = ((flux[k]*(1-b)+flux[m]*b)*a + (flux[j]*(1-b)+flux[l]*b)*(1-a))/(front*a+rear*(1-a))
      const answer = signal ? signal[i] : 0
      const speed = pace[i] * (1 + .32*answer - .17*cos(v[i]*tau/H)) + .14*sin(v[i]*(tau*2/H) - time*.113 + u[i]*(tau*2/W))
      du[i] += dt*(.93*(speed-du[i]) + 2*(align-du[i]) + .36*(rear-front)/(front+rear+1))
      dv[i] += dt*(.14 + answer*.45 + .16*sin(u[i]*(tau/W*3)+time*.097) - dv[i]
          + .25*((mass[j]-mass[l])*(1-a)+(mass[k]-mass[m])*a)/(front+rear+1))
      u[i] = wrap(u[i]+dt*du[i], W)
      v[i] = wrap(v[i]+dt*dv[i], H)
    }
  }
  function edge(x, start, span) {
    const d = Math.abs(x)-start
    return d<=0 ? x : Math.sign(x)*(start+span*Math.tanh(d/span))
  }
  // Sample the curved spine once per frame. Interpolate before folding
  // the sheet so even tightly wound turns remain smooth.
  const N = 512, spine = vec((N+1)*6)
  function paint() {
    const t = time, swell = sin(.051*t+bias), yaw = sin(.063*t+1.2)
    const eye = .91+.15*sin(.042*t), rise = -.055+.08*cos(.075*t+bias)
    const tilt = .37*sin(.067*t+bias), strength = 2.44 + 1.15*sin(t*.076) + .54*cos(.045*t)
    const surge = .5+.5*sin(.021327*t+bias+.83*sin(.00371*elapsed))
    // A transverse current catches one side of the sheet for a while.
    const split = (.5+.5*sin(.071*t+1.8*sin(.0143*t)))**2
    const undertow = (.5 + .5*cos(.047*t-.94*sin(.013*t)))**2
    // The back current sometimes pulls a pocket of the shoal out of the fold.
    const tide = .0141*elapsed + .98*sin(.0073*elapsed + bias) + 2*bias
    const ebb = Math.max(0, .76*cos(tide) + .24*sin(.0034*elapsed+2))**2
    const arm = .19*sin(.0271*t) + .13*cos(.0681*t)
    const cleft = .11+.095*cos(.0093*t) + .14*surge**4
    for (let i=0; i<=N; i++) {
      const a = tau*i/N, p = a - .50*sin(a) + .076*sin(a*2+.53*yaw) + .035*sin(3*a+.053*t)
      const s = sin(p), x = -.075 + (1.295+.085*swell)*cos(p) + .085*sin(.036*t) + .07*s
      const roll = 3.7*x+1.14*sin(3.8*x+.095*t) + .066*t + 1.25*s
      const j = 6*i
      spine[j] = x
      spine[j+1] = .056 + .946*exp(-3.75*(x-.94)*(x-.94)) + .36*exp(-5.4*(x+1.05)*(x+1.05))
      spine[j+2] = roll
      spine[j+3] = 1.15+.75*sin(2.6*x+.094*t)
      spine[j+4] = .124*s + .05*cos(x*3+.081*t)
      spine[j+5] = .128*sin(x*2.61 + 1.51 + tilt*3.5) + .062*sin(x*4.53 + .079*t) + (.038 + .072*spine[j+1])*s*cos(roll*.62)
    }
    for (let i=0; i<n; i++) {
      const a = u[i]*(N/W), j = (a|0)*6, f1 = a-(a|0), f0 = 1-f1
      const x = spine[j]*f0 + spine[j+6]*f1, r = spine[j+1]*f0 + spine[j+7]*f1
      const b = v[i]*(tau/H), w = sin(b), h = cos(b)
      const curl = spine[j+2]*f0 + spine[j+8]*f1 + w*(spine[j+3]*f0 + spine[j+9]*f1)
      const span = r*(.246*w + .029*sin(3*b+1.85*x-.156*t))
      // Long outside lanes peel away from the turning inner bank.
      const vane = fin[i] + elapsed*(1.07+.07*fin[i])
      const layer = lift[i] + fringe[i]*.16 + .00125*sin(vane)
      const wing = .5+.5*Math.tanh(9*(h-.6))
      const fork = split*wing*exp(-2.45*(x+.91)*(x+.91))
      const gap = undertow*Math.tanh(6*w-2)*exp(-2.3*(x-.26)*(x-.26))
      const z = .082*gap - .10*fork + spine[j+4]*f0 + spine[j+10]*f1 + .83*span*sin(curl) + .045*r*h + layer*cos(curl) + .12*fringe[i]
      const y = .132*gap + (.26+arm)*fork + spine[j+5]*f0 + spine[j+11]*f1 + span*cos(curl) + .013*r*h + layer*sin(curl)
      // Shear in depth, then roll the advancing face around a moving eddy.
      const xx = x + r*(.35*z+cleft*w) - eye, yy = y - rise
      const f = strength*exp(-2.41*xx*xx - 5.05*yy*yy - 1.8*z*z)
      const X = eye + xx*cos(f) - 1.52*yy*sin(f)
      const Y = rise + yy*cos(f) + .658*xx*sin(f)
      const q = X + .98 + .21*yaw, d = Y + .035
      const g = (.82+.54*swell)*exp(-6*q*q-9*d*d)
      const branch = ebb===0 ? 0 : ebb*(.5+.5*Math.tanh(29*(cos(tau*u[i]/W-.0107*elapsed-bias)-.936)))
      const px = X + .175*Math.tanh(4.7*X)-.12*X + .17*z + fringe[i]*.12 + q*(cos(g)-1) + d*sin(g)
      const py = Y + .043*sin(3*x+time*.026)*h*surge + fringe[i]*.09 + d*(cos(g)-1) - q*sin(g)
      xyz[i*3] = edge(px*(1-.34*branch) - branch*.32,1.41,.27)
      xyz[i*3+1] = edge(py*(1-.6*branch) + branch*(.347+.064*sin(4*x+.04*t)),.317,.121)
      xyz[i*3+2] = z - branch*.12
    }
  }
  function update(dt, signal) {
    dt = Math.min(.25,dt)
    elapsed += dt
    // Slack water slows the large turn more than the small swimming strokes.
    const slack = Math.max(0, .56*sin(.0247*elapsed+3)+.44*sin(.0371*elapsed+1))**3
    time += dt * (.27 + .039*cos(elapsed*.013) - .216*slack)
    swim(dt * (.215 - .14*slack), signal)
    paint()
  }
  paint()
  return {xyz,update}
}
