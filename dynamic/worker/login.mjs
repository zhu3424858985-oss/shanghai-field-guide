import {mailAction,mailReady,consume,invalid,unavailable} from './mail.mjs'
import {randomBytes,createHash,scryptSync,timingSafeEqual} from 'node:crypto'
import {Buffer} from 'node:buffer'

const cookieName='__Host-shguide'
const ttl=7*86400
const hex=n=>randomBytes(n).toString('hex')
const hash=value=>createHash('sha256').update(value).digest('hex')
const derive=(password,salt)=>scryptSync(password,salt,32,{N:32768,r:8,p:3,maxmem:48*1024*1024})
const normalize=s=>typeof s==='string'?s.trim().toLowerCase():''
const response=(status,error,token)=>{
 const headers={'Cache-Control':'private, no-store'}
 if(token!==undefined)headers['Set-Cookie']=cookieName+'='+token+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+(token?ttl:0)
 return Response.json(error?{error}:{ok:true},{status,headers})
}
function tokenHash(h){
 const raw=(h.get('cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(cookieName+'='))?.slice(cookieName.length+1)
 return raw&&/^[0-9a-f]{64}$/.test(raw)?hash(raw):null
}
export async function identity(headers,q,env){
 const key=tokenHash(headers)
 const legacyUid=headers.get('oai-authenticated-user-id')
 const legacyEmail=normalize(headers.get('oai-authenticated-user-email'))
 const reserved=normalize(env.GUIDE_ADMIN_EMAIL)
 if(key){
   const row=await q('SELECT c.uid,c.email,c.linked FROM sessions s JOIN credentials c ON c.uid=s.uid WHERE s.tokenHash=? AND s.expires>?',key,Date.now()).first()
   if(row)return {uid:row.uid,email:row.email,method:'password',admin:!!row.linked&&!!reserved&&reserved===row.email}
 }
 if(legacyUid&&legacyEmail)return {uid:legacyUid,email:legacyEmail,method:'legacy',admin:reserved===legacyEmail}
 return {uid:null,method:'guest',admin:false}
}
async function limited(q,ip,email){
 const now=Date.now()
 for(const [key,max] of [['address:'+email,12],['ip:'+ip,ip?80:300]]){
   const row=await q(`INSERT INTO attempts(bucket,expires,hits) VALUES(?,?,1)
     ON CONFLICT(bucket) DO UPDATE SET hits=CASE WHEN expires<=? THEN 1 ELSE hits+1 END,
     expires=CASE WHEN expires<=? THEN excluded.expires ELSE expires END RETURNING hits`,hash(key),now+600000,now,now).first()
   if(row.hits>max)return true
 }
 return false
}
export async function login(req,env,q,user,action,ctx){
 const h=req.headers
 if(req.method!=='POST'||h.get('origin')!==new URL(req.url).origin||h.get('content-type')!=='application/json'||!h.has('x-guide-account'))return response(403,'请从本站操作')
 if(user.uid&&h.get('x-guide-account')!==user.uid)return response(409,'账号已切换，请刷新页面')
 if(action==='logout'){
   const key=tokenHash(h)
   if(key)await q('DELETE FROM sessions WHERE tokenHash=?',key).run()
   return response(200,null,'')
 }
 if(Number(h.get('content-length'))>4096)return response(413,'表单过长')
 const b=await req.json().catch(()=>null)
 if(!b||typeof b!=='object')return response(400,'表单格式有误')
 if(['mail-setup','mail-enable','send-code'].includes(action))return mailAction(req,env,q,user,action,b,ctx)
 if(action==='verify-email'){
   if(user.method!=='password')return response(403,'请先登录')
   const row=await q('SELECT digest FROM credentials WHERE uid=?',user.uid).first()
   if(!row||!await consume(q,env,'verify',user.email,b.code,row.digest))return invalid()
   await q('UPDATE credentials SET verified=1 WHERE uid=? AND digest=?',user.uid,row.digest).run()
   return response(200)
 }
 const link=action==='link-password',change=action==='change-password'
 if(link&&user.method!=='legacy'||change&&user.method!=='password'||!change&&!link&&user.uid)return response(403,'请刷新页面确认登录状态')
 const email=link||change?user.email:normalize(b?.email)
 const pw=b?.password
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254)return response(400,'请填写有效邮箱')
 if(typeof pw!=='string'||pw.length<10||pw.length>128||!pw.trim())return response(400,'密码需为 10–128 个字符')
 if(await limited(q,h.get('cf-connecting-ip')||'',email))return response(429,'操作过于频繁，请 10 分钟后再试')
 const existing=await q('SELECT uid,salt,digest,verified,linked FROM credentials WHERE email=?',email).first()
 if(action==='reset'){
   if(!await mailReady(q))return unavailable()
   if(!(existing?.verified||existing?.linked)||!await consume(q,env,'reset',email,b.code,existing.digest))return invalid()
   const salt=hex(16)
   const changed=await env.DB.batch([
     q('UPDATE credentials SET salt=?, digest=?, verified=1 WHERE uid=? AND digest=?',salt,derive(pw,salt).toString('hex'),existing.uid,existing.digest),
     q('DELETE FROM sessions WHERE uid=?',existing.uid)])
   return changed[0].meta.changes?response(200,null,''):invalid()
 }
 let uid=user.uid
 const statements=[]
 if(action==='login'||change){
   const current=change?b.current:pw
   if(typeof current!=='string'||current.length>128)return response(400,'请填写原密码')
   const actual=derive(current,existing?.salt||hex(16))
   if(!existing||!timingSafeEqual(actual,Buffer.from(existing.digest,'hex'))||change&&existing.uid!==uid)return response(401,'邮箱或密码不正确')
   uid=existing.uid
   if(change){
     const salt=hex(16)
     statements.push(q('UPDATE credentials SET salt=?,digest=? WHERE uid=?',salt,derive(pw,salt).toString('hex'),uid),q('DELETE FROM sessions WHERE uid=?',uid))
   }
 }else{
   const requireCode=!link&&await mailReady(q)
   if(existing||!link&&email===normalize(env.GUIDE_ADMIN_EMAIL))return response(409,'此邮箱不可注册，请登录或使用原账号入口')
   if(link){
     if(!await q('SELECT uid FROM members WHERE uid=?',uid).first())return response(403,'请先设置昵称')
   }else{
     const nick=typeof b.nickname==='string'?b.nickname.trim():''
     if(!nick||nick.length>18||/[<>&\u0000-\u001f]/.test(nick))return response(400,'请填写 1–18 字昵称')
     if(requireCode&&!await consume(q,env,'signup',email,b.code))return invalid()
     uid='mail:'+crypto.randomUUID()
     statements.push(q('INSERT INTO members(uid,nickname,joined) VALUES(?,?,?)',uid,nick,Date.now()))
   }
   const salt=hex(16)
   statements.push(q('INSERT INTO credentials(uid,email,salt,digest,linked,verified) VALUES(?,?,?,?,?,?)',uid,email,salt,derive(pw,salt).toString('hex'),Number(link),Number(link||requireCode)))
 }
 const token=hex(32)
 statements.push(q('DELETE FROM sessions WHERE expires<=?',Date.now()),q('DELETE FROM attempts WHERE expires<=?',Date.now()),
   q('INSERT INTO sessions(tokenHash,uid,expires) VALUES(?,?,?)',hash(token),uid,Date.now()+ttl*1000))
 try{await env.DB.batch(statements)}catch(e){
   if(String(e).includes('UNIQUE constraint'))return response(409,'账号已存在，请直接登录')
   throw e
 }
 return response(200,null,token)
}
