const fs = require('node:fs')
const path = require('node:path')
process.chdir(__dirname)
const template = fs.readFileSync('picker.template.html','utf8')
const art = fs.readdirSync('art').filter(f=>f.endsWith('.js')).sort().map(file=>
  "id=" + JSON.stringify(path.basename(file,'.js')) + ";\n" + fs.readFileSync('art/'+file,'utf8') + "\n;"
).join('\n')
const html = template.replace('/*ART*/', () => fs.readFileSync('layers.js','utf8')+'\n'+art)
fs.writeFileSync('index.html',html.replace('/*LOCAL*/',
  'body{background:#131416;padding:clamp(14px,3vw,44px);color-scheme:dark}main{max-width:1060px!important}#detail .frame{max-width:960px;margin:auto}'))
if(process.argv[2]){
  const inline = html.replace('/*LOCAL*/','main nav,#pager,#rounds,#count{display:none}header{float:right}#color{line-height:34px}#grid{clear:both}')
    .replace("$('color').textContent=colors[index]", "$('color').textContent='White · Round 2'")
    .replace(/ if\(e.key==='Arrow(Right|Left)'.*/g,'')
    .replace("colors.filter(c=>picks[c])","['White'].filter(c=>picks[c])")
    .replaceAll('Copy picks','Copy pick')
    .replace("const storageKey='wallpaper-color-picks-round2'", "const storageKey='wallpaper-white-round2'")
  fs.writeFileSync(process.argv[2],inline)
}
