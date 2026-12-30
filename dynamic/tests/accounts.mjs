import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {community} from '../worker/community.mjs'
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('drizzle/0000_accounts.sql','utf8'))
db.exec(readFileSync('drizzle/0001_email_login.sql','utf8'))
db.exec(readFileSync('drizzle/0002_mail_codes.sql','utf8'))
const env={GUIDE_ADMIN_EMAIL:'owner@example.test',DB:{prepare(sql){
 const stmt=db.prepare(sql)
 return {first:()=>stmt.get(),bind(...params){return {first:()=>stmt.get(...params),all:()=>({results:stmt.all(...params)}),run:()=>({meta:stmt.run(...params)})}}}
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
