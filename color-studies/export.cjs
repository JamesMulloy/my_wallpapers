// Run with Node and @napi-rs/canvas. Each exported folder is independent.
const fs = require('node:fs')
const {createCanvas, Path2D} = require('@napi-rs/canvas')
process.chdir(__dirname)
const choices = ['black-b','white-d','brown-b','pink-c','red-a','orange-a','yellow-c','green-b','cyan-c','blue-c','purple-a','gray-a']
const origins = {'orange-a':91,'brown-b':143,'purple-a':106}
const rates = {'purple-a':60,'red-a':30,'blue-c':24}
const save = (path,data)=>{
  if(fs.existsSync(path) && fs.readFileSync(path).equals(Buffer.from(data)))return
  fs.writeFileSync(path+'.new',data)
  fs.renameSync(path+'.new',path)
}
const slider = (order,text,min,max,value)=>({order,type:'slider',text,min,max,value,fraction:false})
const stills = 'collection/Stills'
const live = 'collection/Live'
for(const dir of [stills,live])fs.mkdirSync(dir,{recursive:true})
for(const id of choices){
  if(process.argv.includes('--only') && !process.argv.includes(id))continue
  const source=fs.readFileSync('layers.js','utf8')+'\n'+fs.readFileSync('art/'+id+'.js','utf8')
  const color=id[0].toUpperCase()+id.split('-')[0].slice(1)
  const top=origins[id]??135
  new Function('study','Path2D',source)((name,description,draw)=>{
    const title=color+' - '+name
    const dir=live+'/'+title
    fs.mkdirSync(dir,{recursive:true})
    const onlyLive=process.argv.includes('--live-only') && fs.existsSync(dir+'/preview.jpg')
    for(const wide of onlyLive?[]:[false,true]){
      const width=wide?3840:1920, height=1080
      const canvas=createCanvas(width,height)
      const ctx=canvas.getContext('2d')
      const offset=wide?top:0
      ctx.scale(width/960,width/960)
      ctx.translate(0,-offset)
      draw(ctx,0,wide,{width,height,top:offset})
      const pixels=ctx.getImageData(0,0,width,height).data
      for(let i=3;i<pixels.length;i+=4) if(pixels[i]!==255)throw Error(title+' has transparent pixels at '+i)
      save(stills+'/'+title+' - '+width+'x1080.png',canvas.toBuffer('image/png'))
      if(!wide){
        const thumb=createCanvas(800,450)
        thumb.getContext('2d').drawImage(canvas,0,0,800,450)
        save(dir+'/preview.jpg',thumb.toBuffer('image/jpeg',94))
      }
    }
    const rate=rates[id]??15
    save(dir+'/project.json',JSON.stringify({title,description,type:'web',file:'index.html',preview:'preview.jpg',tags:['Color Studies',color],
      contentrating:'Everyone',general:{supportsaudioprocessing:false,properties:{
        speed:slider(1,'Speed (%)',0,160,100),
        brightness:slider(2,'Brightness (%)',25,130,100),
        fps:slider(3,'Frame limit',5,60,rate),
        quality:slider(4,'Render scale (%)',50,100,100)
      }}},null,2)+'\n')
    save(dir+'/index.html','<!doctype html>\n<head><meta charset="utf-8">\n<title>'+title+'</title>\n'+
      '<style>body{margin:0;background:#090909;overflow:hidden}canvas{display:block;width:100vw;height:100vh;object-fit:cover}</style></head>\n'+
      '<canvas></canvas>\n<script>const cropTop='+top+', defaultRate='+rate+'</script>\n'+
      (id==='pink-c'?'<script src="silk.js"></script>\n':'')+
      '<script src="player.js"></script>\n<script src="scene.js"></script>\n')
    if(id==='pink-c')save(dir+'/silk.js',fs.readFileSync('silk.js'))
    save(dir+'/player.js',fs.readFileSync('player.js'))
    save(dir+'/scene.js',source)
    console.log(title)
  },Path2D)
}
