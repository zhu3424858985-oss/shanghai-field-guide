import {cpSync,mkdirSync,readFileSync,existsSync} from 'node:fs'
// 从仓库根目录构建，仅复制公开网页及景点资源。禁止打包 .env、数据库、工作目录。
mkdirSync('dist',{recursive:true})
for(const item of ['assets/photos','assets/river.svg','assets/street.svg','assets/garden.svg','assets/park.svg','assets/museum.svg','data/events.json','data/spots.json','guides','credits.html']){
  cpSync(item,'dist/'+item,{recursive:true})
}
cpSync('esa/web','dist',{recursive:true})
const spots=JSON.parse(readFileSync('dist/data/spots.json'))
for(const s of spots)if(!existsSync('dist/'+s.img))throw Error('Missing cover '+s.id)
console.log('Built',spots.length,'places,',spots.reduce((n,s)=>n+s.shoot.length,0),'shots')

// Netlify 专用。仅带内容指纹的静态文件使用长缓存。HTML、后台模块与接口保持原更新机制。
if (process.env.NETLIFY === 'true') {
  const {writeFileSync} = await import('node:fs')
  const {createHash} = await import('node:crypto')
  mkdirSync('dist/static',{recursive:true})
  function version(path, data=readFileSync('dist/'+path)){
    const id=createHash('sha256').update(data).digest('hex').slice(0,16)
    const target='/static/'+id+'-'+path.split('/').pop()
    writeFileSync('dist'+target,data)
    return target
  }
  const files={}, thumbs={}
  for(const {img} of spots){
    const thumb=img.replace(/^assets\/photos\//,'thumbs/')
    if(thumb!==img && existsSync('dist/'+thumb)) thumbs[img]=version(thumb)
  }
  for(const name of ['spots','events']){
    const path='data/'+name+'.json'
    files[path]=version(path,JSON.stringify(JSON.parse(readFileSync('dist/'+path))))
  }
  for(const path of ['assets/app.js','assets/ui.js','assets/catalog.mjs']) files[path]=version(path)
  const skyline=version('assets/skyline.svg')
  let page=readFileSync('dist/index.html','utf8')
  page=page.replace(/(?:\/)?assets\/(site.css|community.css|trip.css|community.js|trip.js|start.js)\?v=\d+/g,(_,name)=>{
    const path='assets/'+name
    let source=readFileSync('dist/'+path,'utf8')
    if(name==='site.css')source=source.replaceAll('"skyline.svg"',JSON.stringify(skyline))
    if(name==='start.js')source='window.guideBuild='+JSON.stringify({files,thumbs})+';\n'+source
    return version(path,source)
  })
  writeFileSync('dist/index.html',page)
  console.log('Versioned thumbnails:',Object.keys(thumbs).length)
}
