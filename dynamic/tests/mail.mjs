import {Miniflare,Response} from 'miniflare'
import {readFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
const messages=[]
const mf=new Miniflare({
 compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],
 modules:true,modulesRules:[{type:'ESModule',include:['**/*.mjs']}],
 scriptPath:'test-mail.mjs',script:`import {community} from './worker/community.mjs';export default {fetch(r,env){return community(r,env,new Set(['bund']))}}`,
 bindings:{GUIDE_ADMIN_EMAIL:'owner@example.test',GUIDE_MAIL_SECRET:randomUUID()},d1Databases:['DB'],
 outboundService:async req=>{
   assert.equal(req.url,'https://api.resend.com/emails')
   const data=await req.json()
   assert.match(req.headers.get('authorization'),/^Bearer re_/)
   assert.match(data.from,/^上海 · 一处一处 </)
   messages.push({email:data.to[0],code:data.text.match(/\d{6}/)[0]})
   return new Response('{"id":"test"}',{status:200})
 }
})
try{
 const db=await mf.getD1Database('DB')
 for(const file of ['0000_accounts','0001_email_login','0002_mail_codes'])
   for(const sql of readFileSync('drizzle/'+file+'.sql','utf8').split('--> statement-breakpoint'))await db.prepare(sql).run()
 let uid='owner',cookie='',legacy=true
 async function call(path,body,status=200){
   const headers={origin:'https://guide.test','content-type':'application/json','x-guide-account':uid||'null',cookie}
   if(legacy)Object.assign(headers,{'oai-authenticated-user-id':'owner','oai-authenticated-user-email':'owner@example.test'})
   const r=await mf.dispatchFetch('https://guide.test/api/'+path,{headers,...body&&{method:'POST',body:JSON.stringify(body)}})
   const data=await r.json()
   assert.equal(r.status,status,path+' '+(data.error||''))
   if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
   return data
 }
 await call('register',{nickname:'管理员'})
 const apiKey='re_'+randomUUID()
 await call('mail-setup',{sender:'onboarding@resend.dev',apiKey,email:'visitor@example.test'})
 assert.equal(messages[0].email,'owner@example.test')
 assert.equal((await call('mail-enable',{code:messages[0].code})).test,true)
 await call('mail-enable',{code:messages[0].code},400)
 assert.equal((await call('me')).mailReady,false)
 legacy=false;uid=''
 await call('send-code',{purpose:'signup',email:'visitor@example.test'},503)
 await call('mail-setup',{sender:'onboarding@resend.dev',apiKey},403)
 assert.equal(messages.length,1)
 legacy=true;uid='owner'
 await db.prepare('DELETE FROM attempts').run()
 messages.length=0
 await call('mail-setup',{sender:'service@example.test',apiKey})
 assert.equal(messages[0].email,'owner@example.test')
 assert.equal((await call('me')).mailReady,false)
 await call('mail-enable',{code:messages[0].code})
 assert.equal((await call('me')).mailReady,true)
 legacy=false;uid=''
 const email='visitor@example.test',password=randomUUID(),nickname='访客'
 const signup={email,password,nickname}
 await call('signup',signup,400)
 await call('send-code',{purpose:'signup',email})
 await call('send-code',{purpose:'signup',email},429)
 await call('signup',{...signup,code:messages.at(-1).code})
 const oldCookie=cookie
 cookie=''
 const reset={email,password:randomUUID()}
 async function send(){
   await db.prepare('DELETE FROM attempts').run()
   await call('send-code',{email,purpose:'reset'})
   return messages.at(-1).code
 }
 const expired=await send()
 await db.prepare('UPDATE mail_codes SET expires=0').run()
 await call('reset',{...reset,code:expired},400)
 const exhausted=await send()
 for(let i=0;i<5;i++)await call('reset',{...reset,code:'000000'},400)
 await call('reset',{...reset,code:exhausted},400)
 const code=await send()
 await call('reset',{...reset,code})
 await call('reset',{...reset,code},400)
 cookie=oldCookie
 assert.equal((await call('me')).authenticated,false)
 cookie=''
 await call('login',reset)
 assert.equal((await call('me')).verified,true)
 console.log('Test mail transport: setup, cooldown, registration, expiry, retries, one-time reset, session revocation OK')
}finally{await mf.dispose()}
