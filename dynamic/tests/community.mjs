import {Miniflare} from 'miniflare'
import {readFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'

// Local D1 only. The fixture models the site's trusted administrator sign-in.
const mf=new Miniflare({
  compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],
  modules:true,modulesRules:[{type:'ESModule',include:['**/*.mjs']}],
  scriptPath:'community-test.mjs',
  script:`import {community} from './worker/community.mjs'
    export default {fetch(req,env){return community(req,env,new Set(['bund','yuyuan']))}}`,
  bindings:{GUIDE_ADMIN_EMAIL:'owner@example.test'},d1Databases:['DB']
})

function client(owner=false){
  let uid=owner?'owner':null,cookie=''
  return async (path,body,status=200)=>{
    const headers={origin:'https://guide.test','content-type':'application/json','x-guide-account':uid||'null',cookie}
    if(owner)Object.assign(headers,{'oai-authenticated-user-id':'owner','oai-authenticated-user-email':'owner@example.test'})
    const r=await mf.dispatchFetch('https://guide.test/api/'+path,{headers,...body&&{method:'POST',body:JSON.stringify(body)}})
    const data=await r.json()
    assert.equal(r.status,status,path+' '+(data.error||''))
    if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
    if(path==='me')uid=data.uid
    return data
  }
}
const feed='reviews?spot=bund'
const note=(spot,score,text)=>({
  'shspots.fav':JSON.stringify([spot]),
  'shspots.rate':JSON.stringify({bund:{score,text,ts:Date.now()}})
})
const owner=client(true),guest=client(),a=client(),b=client()
async function member(call,nickname,store){
  const login={email:nickname+'@example.test',password:randomUUID()}
  await call('signup',{...login,nickname})
  const me=await call('me')
  assert.equal(me.admin,false)
  assert.deepEqual(me.store,{})
  await call('save',{version:0,store})
  await call('logout',{})
  assert.equal((await call('me')).authenticated,false)
  await call('login',login)
  const fresh=await call('me')
  assert.equal(fresh.uid,me.uid)
  assert.deepEqual(fresh.store,store)
  return fresh.uid
}
try{
  const db=await mf.getD1Database('DB')
  for(const file of ['0000_accounts','0001_email_login','0002_mail_codes'])
    for(const sql of readFileSync('drizzle/'+file+'.sql','utf8').split('--> statement-breakpoint'))await db.prepare(sql).run()
  await owner('register',{nickname:'管理员'})
  assert.equal((await owner('me')).admin,true)
  const one=note('bund',5,'私人笔记甲'),two=note('yuyuan',3,'私人笔记乙')
  const uid=await member(a,'alice',one)
  const other=await member(b,'bob',two)
  assert.notEqual(uid,other)
  assert.deepEqual((await a('me')).store,one)
  await a('save',{version:1,store:{...one,'shspots.fav':'[]'}})
  await a('save',{version:1,store:one},409)
  assert.equal((await a('me')).store['shspots.fav'],'[]')
  assert.deepEqual((await b('me')).store,two)
  assert.deepEqual((await guest('me')).store,{})
  assert.deepEqual((await owner('me')).store,{})
  console.log('PASS independent email logins, private ratings, favorites, removal and stale saves')

  const post={spot:'bund',score:4,body:'外滩夜景很好看'}
  const second={spot:'bund',score:2,body:'周末人多'}
  await guest('review',post,401)
  await guest('save',{version:0,store:one},401)
  await guest('admin',null,401)
  for(const score of [0,6])await a('review',{...post,score},400)
  for(const body of ['  ','字'.repeat(401)])await a('review',{...post,body},400)
  await a('review',post)
  await b('review',second)
  const mine=(await a(feed)).mine,theirs=(await b(feed)).mine
  assert.notEqual(mine.id,theirs.id)
  for(const [row,expected] of [[mine,post],[theirs,second]]){
    assert.equal(row.status,'pending')
    assert.equal(row.body,expected.body)
    assert.equal(row.score,expected.score)
  }
  for(const call of [a,b,guest])assert.deepEqual((await call(feed)).rows,[])
  await b('remove',{id:mine.id},404)
  const approve={id:mine.id,updated:mine.updated,status:'approved'}
  for(const call of [a,b]){
    await call('admin',null,403)
    await call('moderate',approve,403)
    await call('mute',{uid,muted:true},403)
  }
  const admin=await owner('admin')
  assert.equal(admin.rows.length,2)
  assert.ok(admin.rows.every(row=>row.status==='pending'))
  assert.ok(admin.members.every(x=>!x.muted&&!('notebook' in x)&&!('store' in x)))
  assert.doesNotMatch(JSON.stringify(admin),/私人笔记|shspots\./)
  console.log('PASS guest limits, validation, separate pending reviews, ownership and staff-only actions')

  await owner('moderate',approve)
  for(const call of [a,b,guest]){
    const publicRows=(await call(feed)).rows
    assert.deepEqual(publicRows.map(x=>[x.nickname,x.score,x.body]),[['alice',4,post.body]])
  }
  await owner('moderate',{...approve,status:'hidden'})
  assert.deepEqual((await guest(feed)).rows,[])
  assert.equal((await a(feed)).mine.status,'hidden')
  await owner('moderate',approve)
  await a('review',{...post,score:5,body:'补充夜景体验'})
  const edited=(await a(feed)).mine
  assert.equal(edited.id,mine.id)
  assert.equal(edited.status,'pending')
  assert.equal(edited.score,5)
  assert.deepEqual((await guest(feed)).rows,[])
  assert.equal((await owner('admin')).rows.length,2)
  assert.deepEqual((await b(feed)).mine,theirs)
  await owner('moderate',approve,409)
  console.log('PASS approval, hiding, re-review after editing, stale moderation conflict')

  await owner('mute',{uid,muted:true})
  assert.equal((await a('me')).member.muted,1)
  await a('review',post,403)
  await b('review',{...second,score:1})
  assert.equal((await b(feed)).mine.score,1)
  await owner('mute',{uid,muted:false})
  await a('review',post)
  assert.equal((await a(feed)).mine.status,'pending')
  await a('remove',{id:mine.id})
  assert.equal((await a(feed)).mine,null)
  assert.deepEqual((await owner('admin')).rows.map(x=>x.id),[theirs.id])
  assert.deepEqual((await b('me')).store,two)
  console.log('PASS targeted mute, unaffected second member, unmute and owner deletion')
}finally{await mf.dispose()}
