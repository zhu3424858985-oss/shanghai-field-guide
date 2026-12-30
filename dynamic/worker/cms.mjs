const day=ms=>new Date(ms+28800000).toISOString().slice(0,10)
const key=()=>crypto.randomUUID().replaceAll('-','')
const imageURL=id=>id?'/api/cover/'+id:''
function plain(v,max=180,required=true){
 if(typeof v!=='string'||v.length>max||/[<>"\x00-\x1f]/.test(v)||required&&!v.trim())throw Error('请检查必填项和长度，文本不能含尖括号、英文双引号或换行')
 return v.trim()
}
function fields(d,kind){
 const name=plain(d.name,100)
 if(kind==='notice')return {name,description:plain(d.description,400)}
 const area=plain(d.area),description=plain(d.description,2400)
 if(kind==='event'){
   const valid=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\d$/.test(x)&&Number.isFinite(Date.parse(x))&&day(Date.parse(x))===x
   if(!valid(d.from)||!valid(d.to)||d.from>d.to)throw Error('请检查活动起止日期')
   if(typeof d.closed!=='string'||!['show','expo','city'].includes(d.category)||!/^周[一二三四五六日]$|^$/.test(d.closed))throw Error('活动分类或闭馆日有误')
   const url=plain(d.url,1500,false)
   if(url&&(!/^https:\/\//.test(url)||!URL.canParse(url)))throw Error('来源请使用 HTTPS 链接')
   return {name,area,description,from:d.from,to:d.to,venue:plain(d.venue),category:d.category,
     time:plain(d.time),closed:d.closed,price:plain(d.price),tags:plain(d.tags,180,false),url,source:plain(d.source,120,false)}
 }
 if(!Number.isFinite(d.price)||d.price<0||d.price>100000||!Number.isFinite(d.hours)||d.hours<=0||d.hours>24)throw Error('请核对价格和游览时长')
 const rows=(items,n)=>{
   const seen=new Set()
   if(!Array.isArray(items)||items.length>40)throw Error('每类最多 40 条')
   return items.map(row=>{
     if(!Array.isArray(row)||row.length!==n+1||!/^([0-9]{1,4}|c[a-f0-9]{12})$/.test(String(row[n]))||seen.has(String(row[n])))throw Error('推荐条目格式有误')
     seen.add(String(row[n]))
     return [...row.slice(0,n).map((s,i)=>plain(s,650,i!==4)),String(row[n])]
   })
 }
 return {name,area,description,student:d.student==='1'?'1':'0',type:plain(d.type,50),price:d.price,hours:d.hours,opening:plain(d.opening,450),
   ticket:plain(d.ticket,450),tagline:plain(d.tagline,350),closed:plain(d.closed,350,false),
   food:rows(d.food,2),stay:rows(d.stay,5)}
}
export function recordView(db){
 return db.prepare('INSERT INTO cms_views(day,hits) VALUES(?,1) ON CONFLICT(day) DO UPDATE SET hits=hits+1').bind(day(Date.now())).run()
}
export async function audit(q,uid,action,target){
 await q('INSERT INTO cms_audit(id,actor,action,target,at) VALUES(?,?,?,?,?)',key(),uid,action,target,Date.now()).run()
}
export async function activeSpots(all,base){
 const set=new Set(base)
 for(const r of await all("SELECT id,visible FROM cms_content WHERE kind='spot'"))r.visible?set.add(r.id):set.delete(r.id)
 return set
}
export async function content({action,get,q,all,env,uid,admin,member,reply,fail,url}){
 if(get&&action.startsWith('cover/')){
   const ref=action.slice(6)
   if(!/^[a-f0-9]{32}$/.test(ref)||!await q('SELECT id FROM cms_content WHERE image=? AND visible=1',ref).first())return fail('图片不存在',404)
   const file=await env.BUCKET.get('covers/'+ref)
   return file?new Response(file.body,{headers:{'Content-Type':'image/jpeg','X-Content-Type-Options':'nosniff','Cache-Control':'no-cache'}}):fail('图片不存在',404)
 }
 const editing=action==='cms'
 if(editing&&(!admin||!member))return fail('仅管理员可用',uid?403:401)
 const records=await all('SELECT * FROM cms_content ORDER BY updated DESC')
 const items=records.map(r=>!editing&&!r.visible?{id:r.id,kind:r.kind,visible:false}:{
   id:r.id,kind:r.kind,visible:!!r.visible,data:JSON.parse(r.payload),image:imageURL(r.image),date:day(r.updated),
   ...(editing?{revision:r.revision}:{})
 })
 if(!editing)return reply({items})
 const now=Date.now(),offset=Math.min(1000000,Math.max(0,parseInt(url.searchParams.get('offset'))||0))
 const logs=await all('SELECT a.action,a.target,a.at,m.nickname FROM cms_audit a LEFT JOIN members m ON m.uid=a.actor ORDER BY a.at DESC,a.id LIMIT 31 OFFSET ?',offset)
 const views=await all('SELECT day,hits FROM cms_views WHERE day>=?',day(now-6*86400000))
 const total=await q('SELECT COALESCE(SUM(hits),0) AS n FROM cms_views').first()
 return reply({items,logs:logs.slice(0,30),more:logs.length>30,total:total.n,views:Array.from({length:7},(_,i)=>{
   const date=day(now-(6-i)*86400000)
   return {date,n:views.find(r=>r.day===date)?.hits||0}
 })})
}
export async function saveContent({b,uid,q,env,spots,reply,fail}){
 const {kind,visible}=b
 if(!['spot','event','notice'].includes(kind)||typeof visible!=='boolean')return fail('类型或状态有误')
 const id=b.id||(kind==='spot'?'p':'ev-')+key()
 if(typeof id!=='string'||!(kind==='notice'?id==='notice':kind==='spot'?spots.has(id)||/^p[a-f0-9]{32}$/.test(id):/^ev-[a-z0-9-]{1,64}$/.test(id)))return fail('编号无效')
 const old=await q('SELECT * FROM cms_content WHERE id=?',id).first()
 if((old?.revision||'')!==b.revision||old&&old.kind!==kind)return fail('资料已变更，请刷新后再编辑',409)
 let data
 try{data=fields(b.data,kind)}catch(err){return fail(err.message)}
 const payload=JSON.stringify(data)
 if(payload.length>40000)return fail('资料过长，请精简')
 const now=Date.now(),rev=key()
 let image=old?.image||null
 if(b.jpeg){
   if(kind!=='spot'||typeof b.jpeg!=='string'||b.jpeg.length>480000||!b.jpeg.startsWith('/9j/'))return fail('请选择有效的 JPEG 封面')
   let bytes
   try{bytes=Uint8Array.from(atob(b.jpeg),c=>c.charCodeAt(0))}catch{return fail('图片编码有误')}
   if(bytes.length<100||bytes.at(-2)!==255||bytes.at(-1)!==217)return fail('图片格式有误')
   image=key()
   await env.BUCKET.put('covers/'+image,bytes,{httpMetadata:{contentType:'image/jpeg'}})
 }
 const label={spot:'景点',event:'活动',notice:'公告'}[kind]
 const action=(visible?(old?.visible===0?'恢复':'发布'):kind==='spot'?'移入回收区':'下架')+label+(b.jpeg?'并上传封面':'')
 const write=q(`INSERT INTO cms_content(id,kind,visible,payload,image,updated,revision)
 SELECT ?,?,?,?,?,?,? WHERE ?='' OR EXISTS(SELECT 1 FROM cms_content WHERE id=? AND revision=?)
 ON CONFLICT(id) DO UPDATE SET visible=excluded.visible,payload=excluded.payload,image=excluded.image,updated=excluded.updated,revision=excluded.revision WHERE cms_content.revision=?`,
 id,kind,+visible,payload,image,now,rev,b.revision,id,b.revision,b.revision)
 const log=q('INSERT INTO cms_audit(id,actor,action,target,at) SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM cms_content WHERE id=? AND revision=?)',rev,uid,action,data.name,now,id,rev)
 const [result]=await env.DB.batch([write,log])
 if(!result.meta.changes){
   if(b.jpeg)await env.BUCKET.delete('covers/'+image)
   return fail('资料已变更，请刷新后再编辑',409)
 }
 if(b.jpeg&&old?.image)await env.BUCKET.delete('covers/'+old.image).catch(()=>{})
 return reply({ok:true,id})
}
