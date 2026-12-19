const fs=require('node:fs')
process.chdir(__dirname)
const dir='collection/Live/'
const order='Black White Brown Pink Red Orange Yellow Green Cyan Blue Purple Gray'.split(' ')
const folders=fs.readdirSync(dir)
const scenes=order.map(color=>{
  const folder=folders.find(name=>name.startsWith(color+' - '))
  const html=fs.readFileSync(dir+folder+'/index.html','utf8')
  const top=Number(html.match(/cropTop=(\d+)/)[1])
  return 'color="'+color+'";offset='+top+';\n{\n'+fs.readFileSync(dir+folder+'/scene.js','utf8')+'\nitems.at(-1).release=ctx=>layerCache.delete(ctx)\n};'
}).join('\n')
const html=fs.readFileSync('gallery.template.html','utf8').replace('/*SCENES*/',()=>scenes)
const style='body{padding:clamp(12px,2.2vw,38px);background:#131415;color-scheme:dark}#open{display:inline-block}'
save('collection/Gallery.html',html.replace('/*LOCAL*/',style))
if(process.argv[2])save(process.argv[2],html)

function save(file,data){
  fs.writeFileSync(file+'.new',data)
  fs.renameSync(file+'.new',file)
}
