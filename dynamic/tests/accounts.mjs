import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {community} from '../worker/community.mjs'
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('drizzle/0000_accounts.sql','utf8'))
db.exec(readFileSync('drizzle/0001_email_login.sql','utf8'))
db.exec(readFileSync('drizzle/0002_mail_codes.sql','utf8'))
db.exec(readFileSync('drizzle/0003_lucky_forge.sql','utf8'))
const env={GUIDE_ADMIN_EMAIL:'owner@example.test',DB:{prepare(sql){
 const stmt=db.prepare(sql)
 return {first:()=>stmt.get(),all:()=>({results:stmt.all()}),bind(...params){return {first:()=>stmt.get(...params),all:()=>({results:stmt.all(...params)}),run:()=>({meta:stmt.run(...params)})}}}
}}}
async function call(uid,path,body,status=200){
 const headers=uid?{'oai-authenticated-user-id':uid,'oai-authenticated-user-email':uid+'@example.test','x-guide-account':uid,origin:'https://example.test','content-type':'application/json'}:{}
 const req=new Request('https://example.test/api/'+path,{headers,...body&&{method:'POST',body:JSON.stringify(body)}})
 const res=await community(req,env,new Set(['bund']))
 assert.equal(res.status,status,path)
 return res.json()
}
const feed='reviews?spot=bund'
for(const name of ['owner','visitor','other'])await call(name,'register',{nickname:name})
await call('visitor','save',{version:0,store:{'shspots.fav':'["bund"]'}})
assert.equal((await call('visitor','me')).store['shspots.fav'],'["bund"]')
assert.deepEqual((await call('other','me')).store,{})
await call('visitor','save',{version:0,store:{}},409)
await call(null,'save',{},401)
await call('visitor','admin',null,403)
const post={spot:'bund',score:5,body:'江边的日落很美'}
await call('visitor','review',post)
const {mine}=await call('visitor',feed)
assert.equal((await call(null,feed)).rows.length,0)
await call('other','remove',{id:mine.id},404)
await call('owner','moderate',{...mine,status:'approved'})
assert.equal((await call(null,feed)).rows[0].body,post.body)
await call('visitor','review',{...post,body:'已修改'})
assert.equal((await call(null,feed)).rows.length,0)
await call('owner','mute',{uid:'visitor',muted:true})
await call('visitor','review',post,403)
await call('visitor','remove',{id:mine.id})
assert.equal((await call('owner','admin')).rows.length,0)
console.log('Account isolation, revisions, ownership and moderation OK')
await call(null,'dashboard',null,401)
await call('visitor','dashboard',null,403)
await call('visitor','mute',{uid:'other',muted:true},403)
await call('visitor','moderate',{id:mine.id,status:'hidden',updated:mine.updated},403)
await call('other','save',{version:0,store:{'shspots.fav':'["bund","bund","unknown"]'}})
db.prepare("UPDATE members SET notebook=? WHERE uid='owner'").run(JSON.stringify({'shspots.fav':'broken'}))
const overview=await call('owner','dashboard')
assert.deepEqual(overview.ranking,[{spot:'bund',n:2}])
assert.equal(overview.counts.favorites,2)
assert.equal(overview.counts.reviews,0)
assert.equal(overview.trend.length,7)
assert.equal(overview.trend.reduce((n,r)=>n+r.n,0),3)
assert.ok(!JSON.stringify(overview).includes('visitor'))
await call('owner','mute',{uid:'visitor',muted:false})
await call('visitor','review',post)
const row=(await call('owner','admin')).rows[0]
assert.equal((await call('owner','dashboard')).counts.pending,1)
await call('owner','moderate',{...row,status:'hidden'})
assert.equal((await call('owner','dashboard')).counts.hidden,1)
assert.equal((await call(null,feed)).rows.length,0)
console.log('Dashboard roles, aggregation, malformed favorites and review status OK')
