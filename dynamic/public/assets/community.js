window.Community=(()=>{
 const button=document.querySelector('#account'),panel=document.querySelector('#memberPanel'),note=document.querySelector('#syncNote')
 let me,dirty=false,saving=false
 const safe=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
 const date=t=>new Date(t).toLocaleDateString('zh-CN',{timeZone:'Asia/Shanghai'})
 const labels={pending:'待审核',approved:'已公开',hidden:'未公开'}
 async function api(path,body){
   const res=await fetch('/api/'+path,{cache:'no-store',signal:AbortSignal.timeout(25000),...body&&{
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
 function codeField(){
   return '<label>邮箱验证码<div class="otp"><input name="code" autocomplete="one-time-code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" placeholder="6 位数字" required><button type="button" class="sendCode">发送验证码</button></div></label><small role="status" class="mailStatus">10 分钟内有效，请勿向他人透露。</small>'
 }
 function bindCode(form,purpose){
   const button=form.querySelector('.sendCode')
   if(!button)return
   button.onclick=async()=>{
     const email=form.elements.email,status=form.querySelector('.mailStatus')
     if(email&&!email.reportValidity())return
     button.disabled=true
     status.textContent='正在请求发送…'
     try{
       await api('send-code',{purpose,email:email?.value})
       status.textContent=purpose==='reset'?'如邮箱已验证，请查收邮件并检查垃圾箱。':'请查收验证码，10 分钟内有效。'
       form.elements.code.focus()
       let left=60
       button.textContent=left+' 秒'
       const timer=setInterval(()=>{
         if(!button.isConnected||!--left){clearInterval(timer);button.disabled=false;button.textContent='重新发送'}
         else button.textContent=left+' 秒'
       },1000)
     }catch(e){status.textContent=e.message;button.disabled=false}
   }
 }
 function verifyEmail(){
   modal('验证账号邮箱','<form id="emailForm">'+codeField()+'<button class="cta">确认验证</button></form>')
   const form=panel.querySelector('form')
   bindCode(form,'verify')
   form.onsubmit=execute(async f=>{
     await api('verify-email',{code:f.elements.code.value})
     me.verified=true;account()
   })
 }
 function mailSetup(){
   modal('邮件设置','<p>公众发信 · '+(me.mailReady?'已启用，更换配置前旧配置继续使用':'未启用')+'</p>'+
   '<form autocomplete="off"><label>发送方式<select name="provider"><option value="gmail">Gmail · Apps Script</option><option value="resend">Resend</option></select></label>'+
   '<p id="mailHelp">在私有 <a href="https://script.google.com/home" target="_blank" rel="noopener noreferrer">Apps Script</a> 项目中运行 initialize，部署为以本人身份执行、所有人可访问的 Web 应用。<a href="/assets/guide-mail.txt" target="_blank" rel="noopener">查看脚本</a></p>'+
   '<label><span id="endpointLabel">Web 应用网址</span><input name="endpoint" type="url" autocomplete="off" required></label><label><span id="keyLabel">GUIDE_KEY</span><input name="apiKey" type="password" autocomplete="new-password" minlength="20" maxlength="512" required></label><button class="cta">发送测试邮件</button></form>'+
   '<form><label>管理员收到的验证码<input name="code" autocomplete="one-time-code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required></label><button class="cta">确认验证码</button></form><p role="status" id="mailStatus"></p>')
   const [setup,enable]=panel.querySelectorAll('form')
   const status=panel.querySelector('#mailStatus')
   const help=panel.querySelector('#mailHelp'),initial=help.innerHTML
   setup.elements.provider.onchange=()=>{
     const gmail=setup.elements.provider.value==='gmail'
     help.innerHTML=gmail?initial:'默认地址仅测试管理员收件，正式启用需已验证的域名。'
     panel.querySelector('#endpointLabel').textContent=gmail?'Web 应用网址':'发件邮箱'
     panel.querySelector('#keyLabel').textContent=gmail?'GUIDE_KEY':'Resend API 密钥'
     setup.elements.endpoint.type=gmail?'url':'email'
     setup.elements.endpoint.value=gmail?'':'onboarding@resend.dev'
     setup.elements.apiKey.value=''
   }
   setup.onsubmit=execute(async f=>{
     status.textContent='正在发送…'
     try{
       await api('mail-setup',{provider:f.elements.provider.value,endpoint:f.elements.endpoint.value.trim(),sender:f.elements.endpoint.value.trim(),apiKey:f.elements.apiKey.value.trim()})
       status.textContent='请在 10 分钟内输入收到的验证码。'
       enable.elements.code.focus()
     }catch(e){status.textContent=e.message}finally{f.elements.apiKey.value=''}
   })
   enable.onsubmit=execute(async f=>{
     const result=await api('mail-enable',{code:f.elements.code.value})
     if(result.test)return modal('管理员收件测试通过','<p>测试密钥未保存，公众发信设置保持不变。</p>')
     me.mailReady=true
     modal('邮件服务已启用','<p>新用户注册时需验证邮箱，已验证的会员可以通过邮件重置密码。</p>')
   })
 }
 function passwordForm(mode='login'){
   const signup=mode==='signup',link=mode==='link-password',change=mode==='change-password'
   const reset=mode==='reset',needsCode=reset||signup&&me.mailReady
   if(reset&&!me.mailReady){
     modal('找回密码','<p>管理员尚未启用邮件服务，暂时无法发送重置验证码。若仍在其他设备登录且记得当前密码，可在「我的账号」中修改。</p><button id="goLogin">返回登录</button>')
     panel.querySelector('#goLogin').onclick=()=>passwordForm()
     return
   }
   const title=reset?'找回密码':signup?'注册账号':link?'设置邮箱登录密码':change?'修改密码':'邮箱登录'
   const pass=(label,name,auto)=>'<label>'+label+'<input type="password" name="'+name+'" minlength="10" maxlength="128" autocomplete="'+auto+'" placeholder="10–128 个字符" required></label>'
   const legacy='<a class="quiet" target="_top" href="/signin-with-chatgpt?return_to='+encodeURIComponent('/'+location.hash)+'">旧账号 / 管理员首次登录</a>'
   modal(title,'<form id="emailForm">'+
     (link?'<p>绑定当前已登录账号的邮箱，保留原有收藏和留言。</p>':change?'': '<label>邮箱<input name="email" type="email" autocomplete="username" autocapitalize="none" maxlength="254" required placeholder="name@example.com"></label>')+
     (signup?'<label>公开昵称<input name="nickname" autocomplete="nickname" maxlength="18" required placeholder="如：梧桐树下"></label>':'')+
     (needsCode?codeField():'')+
     (change?pass('当前密码','current','current-password'):'')+
     pass(reset||change||link?'新密码':'密码','password',mode==='login'?'current-password':'new-password')+
     (mode==='login'?'':pass('确认密码','repeat','new-password'))+
     (signup&&!me.mailReady?'<p>邮件服务尚未启用，启用后请在「我的账号」验证邮箱。</p>':'')+
     '<p role="alert" id="accountError"></p><button class="cta" type="submit">'+(reset?'重置密码':signup?'注册并登录':mode==='login'?'登录':'保存密码')+'</button></form>'+
     (link||change?'<button id="backAccount">返回账号</button>':'<button id="switchForm">'+(signup||reset?'返回登录':'没有账号？免费注册')+'</button>'+(mode==='login'?'<button id="forgot">忘记密码？</button>':'')+'<br>'+legacy))
   if(change||link)panel.querySelector('#backAccount').onclick=account
   else panel.querySelector('#switchForm').onclick=()=>passwordForm(signup||reset?'login':'signup')
   if(mode==='login')panel.querySelector('#forgot').onclick=()=>passwordForm('reset')
   const form=panel.querySelector('form')
   if(needsCode)bindCode(form,mode)
   form.onsubmit=async e=>{
     e.preventDefault()
     const submit=form.querySelector('[type=submit]'),err=form.querySelector('[role=alert]')
     if(submit.disabled)return
     const fields=Object.fromEntries(new FormData(form))
     if(mode!=='login'&&fields.password!==fields.repeat){err.textContent='两次密码不一致';return}
     delete fields.repeat
     submit.disabled=true;err.textContent='正在处理…'
     try{
       await api(mode,fields)
       if(reset){
         passwordForm()
         panel.querySelector('#accountError').textContent='密码已重置，请重新登录。'
         panel.querySelector('[name=email]').value=fields.email
         return
       }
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
   if(me.method==='password'&&!me.verified&&me.mailReady){
     const verify=document.createElement('button')
     verify.textContent='验证邮箱以便找回密码';verify.onclick=verifyEmail
     panel.insertBefore(verify,panel.lastElementChild)
   }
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
   modal('后台管理','<button id="mailSetup">邮件设置</button><p>第 '+(offset/50+1)+' 页 · 待审优先</p><button id="backPage">上一页</button><button id="nextPage">下一页</button><h3>评价审核</h3>'+
     (data.rows.map((r,i)=>'<section><b>'+safe(SPOTS.find(s=>s.id===r.spot)?.name)+' · '+labels[r.status]+'</b>'+entry(r)+'<button data-approve="'+i+'">通过</button><button data-hide="'+i+'">隐藏</button></section>').join('')||'<p>暂无留言</p>')+
     '<h3>会员管理</h3>'+data.members.map((m,i)=>'<article>'+safe(m.nickname)+' · '+date(m.joined)+(m.uid===me.uid?' · 本人':'<button data-user="'+i+'">'+(m.muted?'恢复留言':'限制留言')+'</button>')+'</article>').join(''))
   panel.querySelector('#mailSetup').onclick=mailSetup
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
