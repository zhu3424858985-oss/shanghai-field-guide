import { Miniflare } from 'miniflare'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
const mf=new Miniflare({
 compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],
 modules:true,modulesRules:[{type:'ESModule',include:['**/*.mjs']}],
 scriptPath:'test-worker.mjs',script:`import {community} from './worker/community.mjs';export default {fetch(r,env){return community(r,env,new Set(['bund']))}}`,
 bindings:{GUIDE_ADMIN_EMAIL:'owner@example.test'},d1Databases:['DB']
})
try{
 const db=await mf.getD1Database('DB')
 for(const file of ['0000_accounts','0001_email_login','0002_mail_codes','0003_lucky_forge'])
   for(const sql of readFileSync('drizzle/'+file+'.sql','utf8').split('--> statement-breakpoint'))await db.prepare(sql).run()
 let uid='',cookie='',legacy=false
 async function call(path,body,status=200){
   const headers={origin:'https://guide.test','content-type':'application/json','x-guide-account':uid||'null',cookie}
   if(legacy)Object.assign(headers,{'oai-authenticated-user-id':'verified','oai-authenticated-user-email':'owner@example.test'})
   const r=await mf.dispatchFetch('https://guide.test/api/'+path,{headers,...body&&{method:'POST',body:JSON.stringify(body)}})
   const data=await r.json()
   assert.equal(r.status,status,path+' '+(data.error||''))
   const c=r.headers.get('set-cookie')
   if(c){assert.match(c,/HttpOnly/);cookie=c.split(';')[0]}
   return data
 }
 const email='reader@example.test', password=randomUUID(), nickname='小游客'
 await call('dashboard',null,401)
 await call('signup',{email,password,nickname})
 const user=await call('me')
 assert.equal(user.method,'password');assert.equal(user.admin,false)
 uid=user.uid
 await call('dashboard',null,403)
 await call('admin',null,403)
 await call('save',{version:0,store:{'shspots.fav':'["bund"]'}})
 await call('review',{spot:'bund',score:4,body:'落日很好看'})
 await call('logout',{})
 uid=''
 assert.equal((await call('me')).authenticated,false)
 await call('login',{email:email.toUpperCase(),password})
 const again=await call('me')
 assert.equal(again.store['shspots.fav'],'["bund"]')
 uid=again.uid
 await call('change-password',{current:password,password:randomUUID()})
 assert.equal((await call('me')).uid,uid)
 await call('logout',{});uid=''
 legacy=true;uid='verified'
 await call('register',{nickname:'站长'})
 await call('link-password',{password})
 legacy=false
 assert.equal((await call('me')).admin,true)
 assert.equal((await call('admin')).rows.length,1)
 const stats=await call('dashboard')
 assert.deepEqual(stats.counts,{members:2,reviews:1,pending:1,approved:0,hidden:0,favorites:1})
 assert.equal(stats.trend.length,7)
 assert.equal(stats.trend[6].n,2)
 assert.deepEqual(stats.ranking,[{spot:'bund',n:1}])
 assert.ok(!JSON.stringify(stats).includes(nickname))
 await call('logout',{})
 await call('dashboard',null,401)
 console.log('D1 registration, logout, sign-in, favorites, password change and linked account OK')
}finally{await mf.dispose()}
