import {activeSpots,content,saveContent,audit} from './cms.mjs'
import {dashboard} from './dashboard.mjs'
import {mailReady} from './mail.mjs'
import {identity,login} from './login.mjs'
const keys=new Set(['fav','rate','ratefood','web','plan','planPrev','favPrev'].map(k=>'shspots.'+k))
function reply(data,status=200){
 return Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})
}
const fail=(message,status=400)=>reply({error:message},status)
const clean=(s,max)=>typeof s==='string'&&s.trim()&&s.length<=max&&!/[\u0000-\u0008\u000b-\u001f]/.test(s)?s.trim():''
export async function community(req,env,spots,ctx){
 const url=new URL(req.url), action=url.pathname.slice(5), h=req.headers
 const q=(sql,...args)=>args.length?env.DB.prepare(sql).bind(...args):env.DB.prepare(sql)
 const user=await identity(h,q,env)
 const {uid,admin,method}=user
 const authenticated=!!uid
 if(['mail-setup','mail-enable','send-code','reset','verify-email','signup','login','logout','link-password','change-password'].includes(action)){
   const result=await login(req,env,q,user,action,ctx)
   if(admin&&result.ok&&['mail-enable','mail-setup'].includes(action))await audit(q,uid,action==='mail-enable'?'启用发信':'测试发信','邮件设置')
   return result
 }
 const all=async(...a)=>(await q(...a).all()).results
 const get=req.method==='GET'
 const member=authenticated?await q('SELECT nickname,muted,version FROM members WHERE uid=?',uid).first():null
 if(get&&(action==='content'||action==='cms'||action.startsWith('cover/')))return content({action,get,q,all,env,uid,admin,member,reply,fail,url})
 if(['reviews','review','dashboard'].includes(action))spots=await activeSpots(all,spots)
 if(get&&action==='me'){
   const data=member?await q('SELECT notebook,version FROM members WHERE uid=?',uid).first():null
   const linked=method==='legacy'&&!!await q('SELECT uid FROM credentials WHERE uid=?',uid).first()
   const ready=await mailReady(q)
   const verified=method==='legacy'||!!(authenticated&&await q('SELECT uid FROM credentials WHERE uid=? AND (verified=1 OR linked=1)',uid).first())
   return reply({mailReady:ready,verified,authenticated,admin,method,linked,hasLegacy:!!h.get('oai-authenticated-user-id'),uid:authenticated?uid:null,member:member&&{...member,version:data.version},store:data?JSON.parse(data.notebook):{}})
 }
 const fields='r.id,r.spot,r.score,r.body,r.status,r.updated,m.nickname'
 if(get&&action==='reviews'){
   const spot=url.searchParams.get('spot')
   if(!spots.has(spot))return fail('未知景点')
   const rows=await all('SELECT '+fields+' FROM reviews r JOIN members m ON m.uid=r.author WHERE r.spot=? AND r.status=? ORDER BY r.updated DESC LIMIT 60',spot,'approved')
   const mine=member?await q('SELECT id,score,body,status,updated FROM reviews WHERE author=? AND spot=?',uid,spot).first():null
   return reply({rows,mine})
 }
 if(!authenticated)return fail('请先登录',401)
 if(get&&action==='dashboard'){
   if(!admin||!member)return fail('仅管理员可用',403)
   return reply(await dashboard(all,spots))
 }
 if(get&&action==='admin'){
   if(!admin)return fail('仅管理员可用',403)
   const offset=Math.max(0,parseInt(url.searchParams.get('offset'))||0)
   return reply({members:await all('SELECT uid,nickname,muted,joined FROM members ORDER BY joined DESC,uid LIMIT 50 OFFSET ?',offset),
    rows:await all("SELECT "+fields+" FROM reviews r JOIN members m ON m.uid=r.author ORDER BY (status='pending') DESC,updated DESC,r.id LIMIT 50 OFFSET ?",offset)})
 }
 if(req.method!=='POST')return fail('请求方式不支持',405)
 if(h.get('origin')!==url.origin||h.get('content-type')!=='application/json'||h.get('x-guide-account')!==uid)return fail('账号已切换，请刷新',403)
 if(Number(h.get('content-length'))>900000)return fail('内容太长',413)
 const raw=await req.text()
 if(raw.length>700000)return fail('内容太长',413)
 let b
 try{b=JSON.parse(raw)}catch{return fail('格式错误')}
 if(!b||typeof b!=='object')return fail('格式错误')
 if(action==='register'){
   const nick=clean(b.nickname,18)
   if(!nick||/[<>&]/.test(nick))return fail('请填写 1–18 字的昵称')
   await q('INSERT INTO members(uid,nickname,joined) VALUES(?,?,?) ON CONFLICT(uid) DO NOTHING',uid,nick,Date.now()).run()
   return reply({ok:true})
 }
 if(!member)return fail('先完成注册',403)
 if(action==='save'){
   if(!Number.isSafeInteger(b.version)||!b.store||Array.isArray(b.store)||typeof b.store!=='object')return fail('资料格式有误')
   for(const [key,val] of Object.entries(b.store)){
     if(!keys.has(key)||typeof val!=='string')return fail('不支持的数据')
     try{if(val)JSON.parse(val)}catch{return fail('数据格式错误')}
   }
   const result=await q('UPDATE members SET notebook=?, version=version+1 WHERE uid=? AND version=?',JSON.stringify(b.store),uid,b.version).run()
   return result.meta.changes?reply({version:b.version+1}):fail('其他页面已保存新版本，请刷新后再编辑',409)
 }
 if(action==='review'){
   if(member.muted)return fail('该账户已被限制留言',403)
   if(!spots.has(b.spot)||!Number.isInteger(b.score)||b.score<1||b.score>5||!clean(b.body,400))return fail('请选择星级，填写 1–400 字体验')
   await q(`INSERT INTO reviews(id,author,spot,score,body,updated) VALUES(?,?,?,?,?,?)
    ON CONFLICT(author,spot) DO UPDATE SET score=excluded.score,body=excluded.body,updated=excluded.updated,
    status='pending',moderator=NULL,moderated=NULL`,crypto.randomUUID(),uid,b.spot,b.score,b.body.trim(),Date.now()).run()
   return reply({ok:true})
 }
 if(action==='remove'&&typeof b.id==='string'){
   const r=await q('DELETE FROM reviews WHERE id=? AND author=?',b.id,uid).run()
   return r.meta.changes?reply({ok:true}):fail('未找到你的留言',404)
 }
 if(!admin)return fail('仅管理员可用',403)
 if(action==='cms')return saveContent({b,uid,q,env,spots,reply,fail})
 if(action==='moderate'&&['approved','hidden'].includes(b.status)&&typeof b.id==='string'&&Number.isSafeInteger(b.updated)){
   const r=await q('UPDATE reviews SET status=?,moderator=?,moderated=? WHERE id=? AND updated=?',b.status,uid,Date.now(),b.id,b.updated).run()
   if(r.meta.changes)await audit(q,uid,b.status==='approved'?'通过评价':'隐藏评价','评价 '+b.id.slice(0,8))
   return r.meta.changes?reply({ok:true}):fail('留言已变更，请刷新',409)
 }
 if(action==='mute'&&typeof b.uid==='string'&&uid!==b.uid&&typeof b.muted==='boolean'){
   const target=await q('SELECT nickname FROM members WHERE uid=?',b.uid).first()
   if(!target)return fail('未找到会员',404)
   await q('UPDATE members SET muted=? WHERE uid=?',Number(b.muted),b.uid).run()
   await audit(q,uid,b.muted?'限制留言':'恢复留言',target.nickname)
   return reply({ok:true})
 }
 return fail('无效操作')
}
