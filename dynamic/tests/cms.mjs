import {Miniflare} from 'miniflare'
import {readFileSync,readdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {originals,merge} from '../public/assets/catalog.mjs'
const input=name=>JSON.parse(readFileSync(new URL((import.meta.url.includes('/dynamic/tests/')?'../../data/':'../public/data/')+name+'.json',import.meta.url),'utf8'))
const base={spots:input('spots'),events:input('events')}
const mf=new Miniflare({
 compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],
 modules:true,modulesRules:[{type:'ESModule',include:['**/*.mjs']}],
 scriptPath:'test-cms.mjs',script:`import {community} from './worker/community.mjs';import {recordView} from './worker/cms.mjs'
 export default {async fetch(r,env){if(new URL(r.url).pathname==='/'){await recordView(env.DB);return new Response('ok')}
 return community(r,env,new Set(${JSON.stringify(base.spots.map(s=>s.id))}))}}`,
 bindings:{GUIDE_ADMIN_EMAIL:'owner@example.test'},d1Databases:['DB'],r2Buckets:['BUCKET']
})
try{
 const db=await mf.getD1Database('DB')
 for(const file of readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())
   for(const sql of readFileSync('drizzle/'+file,'utf8').split('--> statement-breakpoint'))await db.prepare(sql).run()
 async function call(uid,path,body,status=200){
   const headers={'x-guide-account':uid||'','content-type':'application/json',origin:'https://guide.test'}
   if(uid)Object.assign(headers,{'oai-authenticated-user-id':uid,'oai-authenticated-user-email':uid+'@example.test'})
   const r=await mf.dispatchFetch('https://guide.test/api/'+path,{headers,...body&&{method:'POST',body:JSON.stringify(body)}})
   if(status===200&&path.startsWith('cover/')){assert.equal(r.status,200);return Buffer.from(await r.arrayBuffer())}
   const d=await r.json()
   assert.equal(r.status,status,path+' '+body?.data?.name+' '+(d.error||''))
   return d
 }
 const owner=(b,status)=>call('owner','cms',b,status)
 for(const uid of ['owner','user'])await call(uid,'register',{nickname:uid})
 const [spot]=originals(base)
 for(const uid of [null,'user']){
   for(const body of [null,spot])await call(uid,'cms',body,uid?403:401)
 }
 await mf.dispatchFetch('https://guide.test/')
 assert.equal((await owner()).total,1)
 const pub=async()=> (await call(null,'content')).items
 const entry=async id=>(await owner()).items.find(x=>x.id===id)
 const jpeg=Buffer.from('wrong image type')
 await owner({...spot,jpeg:jpeg.toString('base64').slice(0,100)},400)
 const photo=process.env.CMS_TEST_JPEG?readFileSync(process.env.CMS_TEST_JPEG):null
 const rec=await owner({...spot,id:'',data:{...spot.data,name:'测试公园',price:20,ticket:'20 元',opening:'09–18'},jpeg:photo?.toString('base64')})
 const created=await entry(rec.id)
 if(photo)assert.deepEqual(await call(null,created.image.slice(5)),photo)
 assert.equal(merge(base,await pub()).spots.at(-1).meta.price,20)
 await call('user','review',{spot:rec.id,score:5,body:'喜欢'})
 await call('user','save',{version:0,store:{'shspots.fav':JSON.stringify([rec.id])}})
 assert.equal((await call('owner','dashboard')).counts.favorites,1)
 await owner({...created,visible:false})
 await owner(created,409)
 assert.equal((await pub()).find(x=>x.id===rec.id).data,undefined)
 if(photo)await call(null,created.image.slice(5),null,404)
 await call('user','reviews?spot='+rec.id,null,400)
 await owner({...await entry(rec.id),visible:true})
 const next=await entry(rec.id)
 next.data.food=[['新餐厅','本帮菜','c123456789abc']]
 next.data.stay=[['新酒店','经济','地铁旁','¥300','早餐','c123456789abc']]
 await owner(next)
 const edited=merge(base,await pub()).spots.at(-1)
 assert.equal(edited.stay[0][0],'新酒店');assert.equal(edited.food[0][0],'新餐厅')
 const event=originals(base).find(e=>e.kind==='event')
 await owner({...event,id:'',data:{...event.data,to:'2001-01-01'}},400)
 const ev=await owner({...event,id:''})
 assert.equal(merge(base,await pub()).events.length,base.events.length+1)
 await owner({...await entry(ev.id),visible:false})
 assert.equal(merge(base,await pub()).events.length,base.events.length)
 const msg={id:'notice',kind:'notice',revision:'',visible:true,data:{name:'公告',description:'周一闭馆'}}
 await owner(msg)
 assert.equal(merge(base,await pub()).notice.description,'周一闭馆')
 await owner({...await entry('notice'),visible:false})
 assert.equal(merge(base,await pub()).notice,null)
 assert.equal((await owner()).logs.length,8)
 assert.equal((await call(null,'content')).logs,undefined)
 console.log('CMS access, revision, CRUD, publication, metrics, audit and R2',!!photo)
 for(const original of originals(base))await owner(original)
 console.log('All existing spot and event forms saved in isolated D1')
}finally{await mf.dispose()}
