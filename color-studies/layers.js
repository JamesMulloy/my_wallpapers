// Keep immutable artwork at the display's pixel density. Resizes replace the
// cached surface, and releasing a gallery canvas also releases its layers.
const layerCache = new WeakMap()
function surface(ctx, key, width, height, paint) {
  let layers = layerCache.get(ctx)
  if (!layers) layerCache.set(ctx, layers = new Map())
  let entry = layers.get(key)
  if (!entry || entry.image.width !== width || entry.image.height !== height) {
    const image = typeof OffscreenCanvas === 'function'
      ? new OffscreenCanvas(width, height)
      : typeof document !== 'undefined' ? document.createElement('canvas') : new ctx.canvas.constructor(width, height)
    if (image.width !== width) image.width = width
    if (image.height !== height) image.height = height
    entry = {image, result:paint(image.getContext('2d'))}
    layers.set(key, entry)
  }
  return entry
}
function bake(ctx, key, x, y, w, h, paint, density=ctx.canvas.width/960) {
  const W = Math.ceil(w*density), H = Math.ceil(h*density)
  const entry = surface(ctx,key,W,H,c=>{
    c.scale(W/w,H/h)
    c.translate(-x,-y)
    return paint(c)
  })
  ctx.drawImage(entry.image,x,y,w,h)
  return entry.result
}
