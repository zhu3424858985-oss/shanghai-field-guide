import {createCipheriv,createDecipheriv,createHmac,randomBytes,randomInt} from 'node:crypto'
import {Buffer} from 'node:buffer'
const minute=60000
const sign=(env,context)=>createHmac('sha256',env.GUIDE_MAIL_SECRET).update(context).digest('hex')
const secret=env=>Buffer.from(sign(env,'resend-key-v1'),'hex')
function seal(env,data){
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',secret(env),iv)
 const body=Buffer.concat([cipher.update(JSON.stringify(data),'utf8'),cipher.final()])
 return Buffer.concat([iv,cipher.getAuthTag(),body]).toString('base64')
}
function open(env,value){
 const data=Buffer.from(value,'base64'),cipher=createDecipheriv('aes-256-gcm',secret(env),data.subarray(0,12))
 cipher.setAuthTag(data.subarray(12,28))
 return JSON.parse(Buffer.concat([cipher.update(data.subarray(28)),cipher.final()]).toString('utf8'))
}
const result=(error,status=400)=>Response.json(error?{error}:{ok:true},{status:error?status:200,headers:{'Cache-Control':'private, no-store'}})
export const unavailable=()=>result('邮件服务尚未启用，请联系管理员',503)
export const invalid=()=>result('验证码错误或已失效，请检查邮箱或重新发送',400)
export const mailReady=async q=>!!await q("SELECT updated FROM mail_settings WHERE slot='resend-active'").first()
const keyFor=(env,purpose,email)=>sign(env,JSON.stringify([purpose,email]))
const macFor=(env,key,code,context)=>sign(env,JSON.stringify([key,code,context]))
const validEmail=s=>typeof s==='string'&&s.length<=254&&/^[^\s@<>;,]+@[^\s@<>;,]+\.[^\s@<>;,]+$/.test(s)
async function budget(q,env,ip,email){
 const now=Date.now()
 for(const [name,window,max] of [['ip:'+ip,10*minute,ip?30:100],['cool:'+email,minute,1],['hour:'+email,60*minute,6],['daily',1440*minute,90]]){
   const row=await q(`INSERT INTO attempts(bucket,expires,hits) VALUES(?,?,1)
    ON CONFLICT(bucket) DO UPDATE SET hits=CASE WHEN expires<=? THEN 1 ELSE hits+1 END,
    expires=CASE WHEN expires<=? THEN excluded.expires ELSE expires END RETURNING hits`,sign(env,'mail:'+name),now+window,now,now).first()
   if(row.hits>max)return false
 }
 return true
}
export async function consume(q,env,purpose,email,code,context=''){
 if(!env.GUIDE_MAIL_SECRET||typeof code!=='string'||!/^\d{6}$/.test(code))return false
 const key=keyFor(env,purpose,email),mac=macFor(env,key,code,context)
 // A successful redemption removes the challenge before any further operation.
 const row=await q('DELETE FROM mail_codes WHERE key=? AND mac=? AND expires>? AND tries>0 RETURNING key',key,mac,Date.now()).first()
 if(row)return true
 await q('UPDATE mail_codes SET tries=tries-1 WHERE key=? AND tries>0 AND mac<>?',key,mac).run()
 return false
}
async function deliver(config,email,code,purpose){
 const label={signup:'注册账号',reset:'重置密码',verify:'验证邮箱',setup:config.test?'测试管理员收件':'启用网站发信'}[purpose]
 try{
   if(config.provider==='gmail'){
     const nonce=randomBytes(16).toString('hex')
     const payload=JSON.stringify([Date.now(),nonce,purpose,email,code])
     const signature=createHmac('sha256',config.apiKey).update(payload).digest('base64')
     const signal=AbortSignal.timeout(20000)
     let res=await fetch(config.endpoint,{method:'POST',redirect:'manual',signal,
       headers:{'Content-Type':'application/json'},body:JSON.stringify({payload,signature})})
     if([302,303].includes(res.status)){
       const url=new URL(res.headers.get('location'))
       if(url.origin!=='https://script.googleusercontent.com')return false
       res=await fetch(url.href,{redirect:'manual',signal})
     }
     return res.status===200 && (await res.text())==='sent:'+nonce
   }
   const response=await fetch('https://api.resend.com/emails',{method:'POST',redirect:'manual',signal:AbortSignal.timeout(8000),
    headers:{Authorization:'Bearer '+config.apiKey,'content-type':'application/json',accept:'application/json'},
    body:JSON.stringify({from:'上海 · 一处一处 <'+config.sender+'>',to:[email],
     subject:'上海 · 一处一处｜'+label+'验证码',
     text:'您正在'+label+'，验证码为 '+code+'，10 分钟内有效，仅可使用一次。请勿向任何人透露。若非本人操作，请忽略此邮件。'})})
   return response.status===200 && !!(await response.json()).id
 }catch{return false}
}
export async function mailAction(req,env,q,user,action,b,ctx){
 const setup=action==='mail-setup'||action==='mail-enable'
 if(setup&&!user.admin)return result('仅管理员可配置邮件',403)
 if(!env.GUIDE_MAIL_SECRET)return unavailable()
 if(action==='mail-enable'){
   const pending=await q("SELECT sealed FROM mail_settings WHERE slot='resend-pending'").first()
   if(!pending||!await consume(q,env,'setup',user.email,b.code,pending.sealed))return invalid()
   if(open(env,pending.sealed).test){
     await q("DELETE FROM mail_settings WHERE slot='resend-pending' AND sealed=?",pending.sealed).run()
     return Response.json({ok:true,test:true},{headers:{'Cache-Control':'private, no-store'}})
   }
   await env.DB.batch([q("INSERT OR REPLACE INTO mail_settings(slot,sealed,updated) VALUES('resend-active',?,?)",pending.sealed,Date.now()),
    q("DELETE FROM mail_settings WHERE slot='resend-pending' AND sealed=?",pending.sealed)])
   return result()
 }
 const purpose=setup?'setup':b.purpose
 if(!['signup','reset','verify','setup'].includes(purpose)||!setup&&purpose==='setup')return result('无效用途')
 if(!setup&&(purpose==='verify'?user.method!=='password':!!user.uid))return result('请确认登录状态',403)
 const email=setup||purpose==='verify'?user.email:typeof b.email==='string'?b.email.trim().toLowerCase():''
 if(!validEmail(email))return result('请检查邮箱格式')
 let config,context=''
 if(setup&&b.provider==='gmail'){
   if(typeof b.endpoint!=='string'||!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{30,256}\/exec$/.test(b.endpoint)||
      typeof b.apiKey!=='string'||!/^([a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}){2}$/i.test(b.apiKey))
     return result('请检查 Apps Script 的 /exec 地址和 GUIDE_KEY')
   config={provider:'gmail',endpoint:b.endpoint,apiKey:b.apiKey}
   context=seal(env,config)
 }else if(setup){
   const sender=typeof b.sender==='string'?b.sender.trim().toLowerCase():''
   const test=sender==='onboarding@resend.dev'
   if(!validEmail(sender)||!test&&/@(?:.*\.)?resend\.dev$/.test(sender)||typeof b.apiKey!=='string'||!/^re_[A-Za-z0-9_-]{17,509}$/.test(b.apiKey))return result('请检查 Resend 发件邮箱和 API 密钥')
   config={sender,apiKey:b.apiKey,test}
   // A test challenge never needs a stored sending credential.
   context=seal(env,test?{test,nonce:randomBytes(16).toString('hex')}:config)
 }else{
   const active=await q("SELECT sealed FROM mail_settings WHERE slot='resend-active'").first()
   if(!active)return unavailable()
   config=open(env,active.sealed)
 }
 if(!await budget(q,env,req.headers.get('cf-connecting-ip')||'',email))return result('发送过于频繁，请稍后再试',429)
 // For recovery, acknowledge all valid requests before looking up the account.
 const issue=async()=>{
 if(purpose==='reset'||purpose==='verify'){
   const account=await q('SELECT uid,digest,verified,linked FROM credentials WHERE email=?',email).first()
   if(!account||purpose==='reset'&&!(account.verified||account.linked))return result()
   context=account.digest
 }
 const code=String(randomInt(100000,1000000))
 const key=keyFor(env,purpose,email),mac=macFor(env,key,code,context),now=Date.now()
 if(!await deliver(config,email,code,purpose))return setup?result(config.provider==='gmail'?'Gmail 发信未确认，请检查部署权限、密钥和当日额度':'测试发送失败，请检查 Resend 密钥和发信权限。默认地址仅能发送到 Resend 注册邮箱',502):purpose==='reset'?result():result('邮件未能发送，请稍后重试',502)
 const statements=[q('DELETE FROM mail_codes WHERE expires<=?',now),
   q('INSERT OR REPLACE INTO mail_codes(key,mac,expires,tries,issued) VALUES(?,?,?,?,?)',key,mac,now+10*minute,5,now)]
 if(setup)statements.push(q("INSERT OR REPLACE INTO mail_settings(slot,sealed,updated) VALUES('resend-pending',?,?)",context,now))
 await env.DB.batch(statements)
 return result()
 }
 if(purpose==='reset'&&ctx){
   ctx.waitUntil(issue().catch(()=>{}))
   return result()
 }
 return issue()
}
