import {originals} from './catalog.mjs?v=1'
const categories={spot:'景点',event:'演出展览',notice:'首页公告',traffic:'访问统计',logs:'操作日志'}
const controls={
 spot:[['name','景点名称'],['type','类型'],['area','区域与地址'],['hours','游览小时数','number'],['price','预算用票价（元）','number'],['student','价格口径',{'0':'普通参考价','1':'学生票'}],['ticket','票价说明'],['opening','开放时间'],['closed','闭馆提醒（选填）'],['tagline','一句话推荐'],['description','景点简介','textarea']],
 notice:[['name','标题'],['description','公告内容','textarea']],
 event:[['name','活动名称'],['category','分类',{show:'演出',expo:'展览',city:'城市活动'}],['venue','场馆'],['area','区域与地址'],['from','开始日期','date'],['to','结束日期','date'],['time','场次时间'],['price','票价'],['closed','固定闭馆日',{'':'无',周一:'周一',周二:'周二',周三:'周三',周四:'周四',周五:'周五',周六:'周六',周日:'周日'}],['tags','标签（选填，逗号分隔）'],['description','活动介绍','textarea'],['source','来源名称（选填）'],['url','HTTPS 来源链接（选填）','url']]
}
async function compress(file){
 if(file.size>12*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('请选择 12 MB 以内的 JPG、PNG 或 WebP')
 const img=await createImageBitmap(file)
 try{
   const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
   for(const width of [1280,960,720,480]){
     const ratio=Math.min(1,width/Math.max(img.width,img.height))
     canvas.width=Math.max(1,Math.round(img.width*ratio));canvas.height=Math.max(1,Math.round(img.height*ratio))
     ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height)
     ctx.drawImage(img,0,0,canvas.width,canvas.height)
     const data=canvas.toDataURL('image/jpeg',.82).split(',')[1]
     if(data.length<=480000)return data
   }
   throw Error('请换一张更小的图片')
 }finally{img.close()}
}
export function editor({panel,modal,api,safe,execute,back}){
 let tab='spot',query='',page=0,request=0
 const menu=()=>`<div class="dash-nav"><button data-back>← 后台</button>${Object.entries(categories).map(([k,t])=>`<button data-menu="${k}" class="${k===tab?'cta':''}">${t}</button>`).join('')}</div>`
 const btn=(text,attr,strong=false)=>`<button type="button" ${attr} class="${strong?'cta':''}">${text}</button>`
 function show(html){
   modal('内容管理',`<div class="dash cms">${html}</div>`)
   return panel.querySelector('.cms')
 }
 function edit(item){
   const {id,kind,data:d}=item
   const field=([key,label,type])=>{
     const value=safe(d[key]??''),attrs=`name="${key}" ${label.includes('选填')||key==='closed'?'':'required'}`
     const input=typeof type==='object'?`<select ${attrs}>${Object.entries(type).map(([k,t])=>`<option value="${k}" ${k===d[key]?'selected':''}>${t}</option>`).join('')}</select>`:
      type==='textarea'?`<textarea ${attrs} rows="4" maxlength="${kind==='notice'?400:2400}">${value}</textarea>`:
      `<input ${attrs} type="${type||'text'}" value="${value}" ${type==='number'?'step="0.01" min="0"':''}>`
     return `<label class="${type==='textarea'||key==='tagline'?'wide':''}">${label}${input}</label>`
   }
   const root=show(`${btn('← 返回列表','data-cancel')}<h3>${id&&item.data.name?'编辑':'新增'}${categories[kind]}</h3>
    <form><div class="cms-grid">${controls[kind].map(field).join('')}</div>
    ${kind==='spot'?`<div class="cms-cover"><img alt="景点封面预览" src="${safe(item.image||'assets/river.svg')}"><label>上传封面（选填）<input type="file" accept="image/jpeg,image/png,image/webp"><small>最大 12 MB，发布时自动压缩。请使用有权发布的图片。</small></label></div>
    <div data-block="food"></div><div data-block="stay"></div>`:''}
    <p role="status">发布后，访客刷新动态站即可看到更新。</p>
    <button class="cta" type="submit">保存并发布</button>${btn('取消','data-cancel')}</form>`)
   const form=root.querySelector('form')
   root.querySelectorAll('[data-cancel]').forEach(el=>el.onclick=execute(()=>list()))
   const fields={food:['餐厅名称','推荐菜与说明'],stay:['住宿名称','类型','简介','参考价格（如 ¥350 起）','设施（选填，用｜分隔）']}
   let jpeg='',loading=false
   const submit=form.querySelector('[type=submit]'),status=form.querySelector('[role=status]')
   if(kind==='spot'){
     const file=form.querySelector('[type=file]')
     file.onchange=async()=>{
       jpeg=''
       const selected=file.files[0]
       form.querySelector('img').src=item.image||'assets/river.svg'
       if(!selected)return
       file.disabled=submit.disabled=loading=true
       try{
         jpeg=await compress(selected)
         form.querySelector('img').src='data:image/jpeg;base64,'+jpeg
         status.textContent='封面预览已更新，保存后生效'
       }catch(e){file.value='';status.textContent=e.message}
       finally{file.disabled=submit.disabled=loading=false}
     }
     for(const key of ['food','stay']){
       const block=form.querySelector('[data-block="'+key+'"]')
       const title=key==='food'?'餐厅':'住宿'
       block.innerHTML=`<h3>${title}推荐</h3><div></div>${btn('＋ 添加'+title,'data-add')}`
       function add(values){
         const row=document.createElement('div')
         row.className='cms-row'
         row.dataset.key=values?values.at(-1):'c'+crypto.randomUUID().replaceAll('-','').slice(0,12)
         row.innerHTML=fields[key].map((label,i)=>`<label>${label}<input maxlength="650" ${i===4?'':'required'} value="${safe(values?.[i]||'')}"></label>`).join('')+btn('移除'+title,'data-remove')
         row.querySelector('button').onclick=()=>row.remove()
         block.querySelector('div').append(row)
         if(!values)row.querySelector('input').focus()
       }
       ;(d[key]||[]).forEach(add)
       block.querySelector('[data-add]').onclick=()=>add()
     }
   }
   form.onsubmit=execute(async()=>{
     if(loading)return
     const data=Object.fromEntries(new FormData(form))
     if(kind==='spot'){
       data.hours=Number(data.hours);data.price=Number(data.price)
       for(const k of ['food','stay'])data[k]=Array.from(form.querySelectorAll('[data-block="'+k+'"] .cms-row'),row=>[...Array.from(row.querySelectorAll('input'),i=>i.value),row.dataset.key])
     }
     submit.disabled=true;status.textContent='正在发布…'
     try{
       await api('cms',{id,kind,data,visible:true,revision:item.revision,jpeg})
       query=''
       if(root.isConnected)await list('已发布。刷新网站查看更新。')
     }catch(e){status.textContent=e.message;status.scrollIntoView({block:'nearest'})}
     finally{submit.disabled=false}
   })
 }
 async function list(message=''){
   const n=++request
   const data=await api('cms?offset='+page*30)
   if(n!==request||!panel.open)return
   const records=new Map(originals(window.guideBase).map(r=>[r.id,r]))
   for(const r of data.items)records.set(r.id,{...r,image:r.image||records.get(r.id)?.image})
   const rows=[...records.values()].filter(r=>r.kind===tab).sort((a,b)=>(b.date||'').localeCompare(a.date||''))
   let html=''
   if(tab==='traffic'){
     const max=Math.max(1,...data.views.map(d=>d.n))
     html=`<div class="metrics"><div>累计访问<strong>${data.total}</strong></div><div>近七天<strong>${data.views.reduce((n,v)=>n+v.n,0)}</strong></div><div>今日<strong>${data.views[6].n}</strong></div></div><h3>近七天访问量</h3>
      <div class="bars">${data.views.map(t=>`<div><b>${t.n}</b><i style="height:${Math.round(t.n/max*96)}px"></i>${t.date.slice(5)}</div>`).join('')}</div>
      <small>从功能上线开始按上海时间统计首页请求。刷新会重复计数，站内切换不计，可能含爬虫。</small>`
   }else if(tab==='logs'){
     html=data.logs.map(l=>`<article><strong>${safe(l.action)}</strong>　${safe(l.target)}<br><small>${safe(l.nickname||'管理员')}　${new Date(l.at).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'})}</small></article>`).join('')||'<p>还没有操作记录</p>'
     html+=btn('上一页','data-prev '+(!page?'disabled':''))+btn('下一页','data-next '+(!data.more?'disabled':''))
   }else{
     html=`<div class="cms-tools"><input type="search" aria-label="搜索内容" placeholder="搜索名称、区域或餐厅住宿" value="${safe(query)}">${tab==='notice'&&rows.length?'':btn('新增'+categories[tab],'data-new',true)}</div><small>${tab==='spot'?'打开「编辑」可管理票价、开放时间、图片、餐厅和住宿。删除后可在列表中恢复。':'下架后仍可编辑或重新发布。'}</small><div data-rows></div>`
   }
   const root=show(menu()+'<p role="status">'+safe(message)+'</p>'+html)
   root.querySelector('[data-back]').onclick=execute(back)
   root.querySelectorAll('[data-menu]').forEach(el=>el.onclick=execute(()=>{tab=el.dataset.menu;query='';page=0;return list()}))
   if(tab==='logs'){
     root.querySelector('[data-prev]').onclick=execute(()=>{page--;return list()})
     root.querySelector('[data-next]').onclick=execute(()=>{page++;return list()})
   }
   const create=root.querySelector('[data-new]')
   if(create)create.onclick=()=>edit({id:tab==='notice'?'notice':'',kind:tab,revision:'',data:tab==='spot'?{hours:2,price:0}:{}})
   const input=root.querySelector('[type=search]')
   if(!input)return
   function draw(){
     const out=root.querySelector('[data-rows]')
     out.innerHTML=rows.map((r,i)=>{
       if(!JSON.stringify(Object.values(r.data)).toLowerCase().includes(query.trim().toLowerCase()))return ''
       const hidden=tab==='spot'?'已删除':'已下架'
       return `<article class="person"><div><b>${safe(r.data.name)}</b><br><small>${r.visible?'已发布':hidden}　${safe(r.data.area||r.date||'')}</small></div><div>${btn('编辑','data-edit="'+i+'"')}${btn(r.visible?(tab==='spot'?'删除':'下架'):'恢复发布','data-toggle="'+i+'"')}</div></article>`
     }).join('')||'<p>暂无匹配内容</p>'
     out.querySelectorAll('[data-edit]').forEach(el=>el.onclick=()=>edit(rows[el.dataset.edit]))
     out.querySelectorAll('[data-toggle]').forEach(el=>el.onclick=execute(async()=>{
       const r=rows[el.dataset.toggle]
       if(!confirm('确认'+el.textContent+'「'+r.data.name+'」？'))return
       await api('cms',{id:r.id,kind:r.kind,data:r.data,visible:!r.visible,revision:r.revision})
       await list('状态已更新。刷新网站查看变化。')
     }))
   }
   input.oninput=()=>{query=input.value;draw()}
   draw()
 }
 return list()
}
