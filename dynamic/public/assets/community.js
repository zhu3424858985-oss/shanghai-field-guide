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
 function passwordForm(mode='login'){
   const signup=mode==='signup',link=mode==='link-password',change=mode==='change-password'
   const title=signup?'注册账号':link?'设置邮箱登录密码':change?'修改密码':'邮箱登录'
   const pass=(label,name,auto)=>'<label>'+label+'<input type="password" name="'+name+'" minlength="10" maxlength="128" autocomplete="'+auto+'" placeholder="10–128 个字符" required></label>'
   const legacy='<a class="quiet" target="_top" href="/signin-with-chatgpt?return_to='+encodeURIComponent('/'+location.hash)+'">旧账号 / 管理员首次登录</a>'
   modal(title,'<form id="emailForm">'+
     (link?'<p>绑定当前已登录账号的邮箱，保留原有收藏和留言。</p>':change?'': '<label>邮箱<input name="email" type="email" autocomplete="username" autocapitalize="none" maxlength="254" required placeholder="name@example.com"></label>')+
     (signup?'<label>公开昵称<input name="nickname" autocomplete="nickname" maxlength="18" required placeholder="如：梧桐树下"></label>':'')+
     (change?pass('当前密码','current','current-password'):'')+
     pass(change||link?'新密码':'密码','password',mode==='login'?'current-password':'new-password')+
     (mode==='login'?'':pass('确认密码','repeat','new-password'))+
     (signup?'<p>邮箱仅作登录名，暂不支持邮件找回密码。请使用自己的邮箱和独立密码。</p>':'')+
     '<p role="alert" id="accountError"></p><button class="cta" type="submit">'+(signup?'注册并登录':mode==='login'?'登录':'保存密码')+'</button></form>'+
     (link||change?'<button id="backAccount">返回账号</button>':'<button id="switchForm">'+(signup?'已有账号，去登录':'没有账号？免费注册')+'</button><br>'+legacy))
   if(change||link)panel.querySelector('#backAccount').onclick=account
   else panel.querySelector('#switchForm').onclick=()=>passwordForm(signup?'login':'signup')
   const form=panel.querySelector('form')
   form.onsubmit=async e=>{
     e.preventDefault()
     const submit=form.querySelector('button'),err=form.querySelector('[role=alert]')
     if(submit.disabled)return
     const fields=Object.fromEntries(new FormData(form))
     if(mode!=='login'&&fields.password!==fields.repeat){err.textContent='两次密码不一致';return}
     delete fields.repeat
     submit.disabled=true;err.textContent='正在处理…'
     try{
       await api(mode,fields)
       const fresh=await api('me')
       if(fresh.method!=='password')throw Error('无法保持登录，请允许本站 Cookie 后重新登录')
       location.reload()
     }catch(e){err.textContent=e.message;submit.disabled=false}
   }
 }
 function account(){
   const exit=me.method==='password'?'<button id="logout">退出登录</button>':'<a class="quiet" target="_top" href="/signout-with-chatgpt?return_to=%2F">退出登录</a>'
   if(!me.authenticated){passwordForm();return}
   if(!me.member){
     modal('设置公开昵称','<form><label>昵称<input name="nick" required maxlength="18" placeholder="如：梧桐树下"></label><p>昵称将随审核通过的留言公开。私人资料仅供自己查看。</p><button class="cta">完成注册</button></form>'+exit)
     panel.querySelector('form').onsubmit=execute(async f=>{await api('register',{nickname:f.elements.nick.value});location.reload()})
     return
   }
   const guest=JSON.parse(localStorage.getItem('shspots.fav')||'[]')
   modal('我的账号','<h3>'+safe(me.member.nickname)+'</h3><p>'+(me.admin?'管理员':'会员')+' · '+(dirty?'未同步':saving?'同步中':'已同步')+'</p><p>收藏、行程和私人评分随账号保存。公开评价可在对应景点修改或删除。</p><a class="cta" id="myTrips" href="#/plan">我的清单</a>'+
     (me.admin?'<button id="desk">后台管理</button>':'')+(guest.length?'<button id="mergeGuest">合并此设备的游客收藏</button>':'')+exit)
   if(me.method==='password'||!me.linked){
     const edit=document.createElement('button')
     edit.textContent=me.method==='password'?'修改密码':'设置邮箱登录密码'
     edit.onclick=()=>passwordForm(me.method==='password'?'change-password':'link-password')
     panel.insertBefore(edit,panel.lastElementChild)
   }
   if(me.method==='password')panel.querySelector('#logout').onclick=execute(async()=>{
     if(dirty||saving)throw Error('请等待同步完成后退出')
     await api('logout',{})
     if(me.hasLegacy)location.assign('/signout-with-chatgpt?return_to=%2F')
     else location.reload()
   })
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
