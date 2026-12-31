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
