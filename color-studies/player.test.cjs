const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {join} = require('node:path')
const test = require('node:test')
const vm = require('node:vm')

const source = readFileSync(join(__dirname,'player.js'),'utf8')

function player(driftwall) {
  let next
  const times = []
  const ctx = {save(){},restore(){},setTransform(){}}
  const canvas = {style:{},setAttribute(){},getContext:()=>ctx}
  const page = {
    defaultRate:60, cropTop:106, innerWidth:3840, innerHeight:1080, devicePixelRatio:1,
    document:{querySelector:()=>canvas,addEventListener(){}},
    addEventListener(){},
    requestAnimationFrame(cb){ next=cb; return 1 },
    cancelAnimationFrame(){ next=null }
  }
  page.window = page
  if(driftwall)page.__driftwall = {}
  vm.runInNewContext(source,page)
  page.study('','',(_,t)=>times.push(t))
  const settings = page.wallpaperPropertyListener
  settings.applyGeneralProperties({fps:60})
  settings.applyUserProperties({fps:{value:60}})
  return {settings,times,tick:ms=>next(ms)}
}

test('60 FPS on a 144 Hz display draws every Driftwall callback at real elapsed time',()=>{
  const {tick,times} = player(true)
  // Two or three refreshes per callback. Some arrive before the nominal deadline.
  for(const refresh of [0,2,5,7,10,12])tick(refresh*1000/144)
  assert.equal(times.length,6)
  assert.ok(Math.abs(times.at(-1)-12/144)<1e-9)
})

test('a lower wallpaper limit still applies under Driftwall',()=>{
  const {tick,times,settings} = player(true)
  settings.applyUserProperties({fps:{value:15}})
  for(let i=0;i<60;i++)tick(i*1000/60)
  assert.equal(times.length,15)
})

test('without Driftwall the player enforces both limits itself',()=>{
  const {tick,times,settings} = player(false)
  for(let i=0;i<120;i++)tick(i*1000/120)
  assert.equal(times.length,60)
  settings.applyGeneralProperties({fps:10})
  for(let i=120;i<240;i++)tick(i*1000/120)
  assert.equal(times.length,70)
})
