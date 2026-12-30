window.Community=(()=>{
 const button=document.querySelector('#account'),panel=document.querySelector('#memberPanel'),note=document.querySelector('#syncNote')
 let me,dirty=false,saving=false
 const safe=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
 const date=t=>new Date(t).toLocaleDateString('zh-CN',{timeZone:'Asia/Shanghai'})
 const labels={pending:'待审核',approved:'已公开',hidden:'未公开'}
 async function api(path,body){
   const res=await fetch('/api/'+path,{cache:'no-store',signal:AbortSignal.timeout(12000),...body&&{
     method:'POST',headers:{'Content-Type':'application/json','X-Guide-Account':me.uid},body:JSON.stringify(body),keepalive:JSON.stringify(body).length<15000}})
   const data=await res.json()
   if(!res.ok)throw Error(data.error||'请求失败')
   return data
 }
 function notice(message){note.textContent=message;note.hidden=!message}
 async function sync(){
   if(saving||!dirty)return
   saving=true
   try{
     while(dirty){
       dirty=false
       me.member.version=(await api('save',{store:me.store,version:me.member.version})).version
     }
     notice('')
   }catch(e){
     dirty=true;notice('尚未同步 · '+e.message+' ')
     const retry=document.createElement('button');retry.textContent='重试';retry.onclick=sync;note.append(retry)
   }finally{saving=false}
 }
 function change(k,v){
   if(v===null)delete me.store[k];else me.store[k]=String(v)
   dirty=true;queueMicrotask(sync)
 }
 const cloud={getItem:k=>me.store[k]??null,setItem:change,removeItem:k=>change(k,null)}
 window.addEventListener('beforeunload',e=>{if(saving||dirty){e.preventDefault();e.returnValue=true}})
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
 function modal(title,body){
   panel.innerHTML='<button class="closePanel" aria-label="关闭">×</button><h2 id="panelTitle">'+title+'</h2>'+body
   panel.querySelector('.closePanel').onclick=()=>panel.close()
   if(!panel.open)panel.showModal()
   panel.scrollTop=0
 }
 function execute(fn){return async e=>{
   e.preventDefault();const el=e.currentTarget
   if(el.working)return
   el.working=true
   try{await fn(el)}catch(err){alert(err.message)}finally{el.working=false}
 }}
 function account(){
   const exit='<a class="quiet" target="_top" href="/signout-with-chatgpt?return_to=%2F">退出登录</a>'
   if(!me.authenticated){
     modal('登录或注册','<p>登录后可以跨设备查看收藏、私人评分和行程，也可以为景点留言。</p><a class="cta" target="_top" href="/signin-with-chatgpt?return_to='+encodeURIComponent('/'+location.hash)+'">使用 ChatGPT 继续</a><p>首次登录后请设置昵称。游客数据不会自动上传。</p>');return
   }
   if(!me.member){
     modal('设置公开昵称','<form><label>昵称<input name="nick" required maxlength="18" placeholder="如：梧桐树下"></label><p>昵称将随审核通过的留言公开。私人资料仅供自己查看。</p><button class="cta">完成注册</button></form>'+exit)
     panel.querySelector('form').onsubmit=execute(async f=>{await api('register',{nickname:f.elements.nick.value});location.reload()})
     return
   }
   const guest=JSON.parse(localStorage.getItem('shspots.fav')||'[]')
   modal('我的账号','<h3>'+safe(me.member.nickname)+'</h3><p>'+(me.admin?'管理员':'会员')+' · '+(dirty?'未同步':saving?'同步中':'已同步')+'</p><p>收藏、行程和私人评分随账号保存。公开评价可在对应景点修改或删除。</p><a class="cta" id="myTrips" href="#/plan">我的清单</a>'+
     (me.admin?'<button id="desk">后台管理</button>':'')+(guest.length?'<button id="mergeGuest">合并此设备的游客收藏</button>':'')+exit)
   panel.querySelector('#myTrips').onclick=()=>panel.close()
   if(me.admin)panel.querySelector('#desk').onclick=execute(()=>desk(0))
   if(guest.length)panel.querySelector('#mergeGuest').onclick=()=>{
     cloud.setItem('shspots.fav',JSON.stringify([...new Set([...favList(),...guest.filter(id=>SPOTS.some(s=>s.id===id))])]))
     panel.close();route()
   }
 }
 function entry(r){
   return '<article><b>'+safe(r.nickname)+'</b> · <strong>'+r.score+' / 5</strong> · '+date(r.updated)+'<p>'+safe(r.body)+'</p></article>'
 }
 async function desk(offset){
   const data=await api('admin?offset='+offset)
   modal('后台管理','<p>第 '+(offset/50+1)+' 页 · 待审优先</p><button id="backPage">上一页</button><button id="nextPage">下一页</button><h3>评价审核</h3>'+
     (data.rows.map((r,i)=>'<section><b>'+safe(SPOTS.find(s=>s.id===r.spot)?.name)+' · '+labels[r.status]+'</b>'+entry(r)+'<button data-approve="'+i+'">通过</button><button data-hide="'+i+'">隐藏</button></section>').join('')||'<p>暂无留言</p>')+
     '<h3>会员管理</h3>'+data.members.map((m,i)=>'<article>'+safe(m.nickname)+' · '+date(m.joined)+(m.uid===me.uid?' · 本人':'<button data-user="'+i+'">'+(m.muted?'恢复留言':'限制留言')+'</button>')+'</article>').join(''))
   const prev=panel.querySelector('#backPage'),next=panel.querySelector('#nextPage')
   prev.disabled=!offset;next.disabled=Math.max(data.rows.length,data.members.length)<50
   prev.onclick=execute(()=>desk(offset-50));next.onclick=execute(()=>desk(offset+50))
   panel.querySelectorAll('[data-approve],[data-hide]').forEach(el=>el.onclick=execute(async()=>{
     const r=data.rows[el.dataset.approve??el.dataset.hide]
     await api('moderate',{id:r.id,updated:r.updated,status:el.dataset.approve!=null?'approved':'hidden'});await desk(offset)
   }))
   panel.querySelectorAll('[data-user]').forEach(el=>el.onclick=execute(async()=>{
     const m=data.members[el.dataset.user];await api('mute',{uid:m.uid,muted:!m.muted});await desk(offset)
   }))
 }
 async function reviews(spot){
   const anchor=document.querySelector('#rateBlock')
   let box=document.querySelector('#community')
   if(!box){box=document.createElement('section');box.id='community';anchor.after(box)}
   box.innerHTML='<h2>旅行者留言</h2>'
   try{
     const {rows,mine}=await api('reviews?spot='+encodeURIComponent(spot))
     if(!box.isConnected)return
     box.innerHTML+='<p>'+(rows.length?'最近 '+rows.length+' 条公开评价':'还没有公开评价，分享你的第一手体验吧。')+'</p>'+
       (mine?'<p>我的留言 · '+labels[mine.status]+' <button id="removeMine">删除</button></p>':'')+
       (!me.member?'<button id="reviewLogin">登录并留言</button>':me.member.muted?'<p>当前账号无法留言</p>':
       '<form><label>公开评分<select name="score" required><option value="">选择星级</option>'+[5,4,3,2,1].map(n=>'<option value="'+n+'" '+(mine?.score===n?'selected':'')+'>'+n+' 星</option>').join('')+'</select></label><textarea name="body" aria-label="公开留言" placeholder="有什么值得去？哪些时间人少？" required maxlength="400">'+safe(mine?.body)+'</textarea><button class="cta">'+(mine?'修改并重新送审':'提交评价')+'</button><small>审核通过后公开昵称与内容</small></form>')+rows.map(entry).join('')
     if(!me.member)box.querySelector('#reviewLogin').onclick=account
     const form=box.querySelector('form')
     if(form)form.onsubmit=execute(async f=>{
       await api('review',{spot,score:Number(f.elements.score.value),body:f.elements.body.value})
       if(box.isConnected)await reviews(spot)
     })
     if(mine)box.querySelector('#removeMine').onclick=execute(async()=>{
       if(!confirm('删除自己的这条留言？'))return
       await api('remove',{id:mine.id});if(box.isConnected)await reviews(spot)
     })
   }catch{box.innerHTML+='<p>留言加载失败，请刷新重试。</p>'}
 }
 async function init(){
   me=await api('me')
   button.textContent=me.member?'我的账号':'登录 / 注册'
   button.onclick=account
   if(me.authenticated&&!me.member)account()
 }
 return {init,reviews,member:()=>!!me.member,get storage(){return me.member?cloud:localStorage}}
})()
