import {workbook} from './report.mjs?v=1'

export function openDashboard({panel,modal,execute,api,me,safe,date,labels,mailSetup,spotName}){
 if(!me.admin)return
 let revision=0
 const tabs=['数据概览','会员管理','评价审核']
 const button=(text,attr,active=false)=>`<button ${attr} class="${active?'cta':''}">${text}</button>`
 function overview({counts:c,trend,ranking}){
   const max=Math.max(1,...trend.map(t=>t.n))
   const cards=[['会员总数',c.members],['站内收藏',c.favorites],['全部评价',c.reviews],['待审核',c.pending]]
   return `<div class="metrics">${cards.map(([title,n])=>`<div>${title}<strong>${n}</strong></div>`).join('')}</div>
    <div class="charts"><div><h3>近 7 天新增会员</h3><small>上海时间 · 共 ${trend.reduce((n,t)=>n+t.n,0)} 人</small>
    <div class="bars">${trend.map(t=>`<div><b>${t.n}</b><i style="height:${Math.round(t.n/max*96)}px"></i>${t.date.slice(5).replace('-','/')}</div>`).join('')}</div>
    <div class="review-total">已公开 ${c.approved}　待审核 ${c.pending}　已隐藏 ${c.hidden}</div></div>
    <div><h3>景点收藏排行</h3><small>仅统计会员站内收藏，每人每处计一次</small>
    <div class="ranks">${ranking.map((r,i)=>`<div><span>${i+1}　${safe(spotName(r.spot))}</span><b>${r.n} 人</b><progress max="${ranking[0].n}" value="${r.n}"></progress></div>`).join('')||'<p>还没有站内收藏</p>'}</div></div></div>
    <div class="dash-foot"><small>仅导出汇总数字、每日新增和景点排行</small>${button('导出 Excel','data-export',true)}</div>`
 }
 function members(list){
   return list.map((m,i)=>`<article class="person"><div><b>${safe(m.nickname)}</b><br><small>${date(m.joined)} 加入 · ${m.muted?'已限制留言':'正常'}</small></div>
    ${m.uid===me.uid?'本人':button(m.muted?'恢复留言':'限制留言','data-user="'+i+'"')}</article>`).join('')||'<p>暂无会员</p>'
 }
 function reviews(rows){
   return rows.map((r,i)=>`<section><strong>${safe(spotName(r.spot))}</strong> · ${labels[r.status]}<br>
     <small>${safe(r.nickname)} · ${r.score} / 5 · ${date(r.updated)}</small><p>${safe(r.body)}</p>
     ${r.status==='approved'?'':button('通过','data-approve="'+i+'"',true)}
     ${r.status==='hidden'?'':button('隐藏','data-hide="'+i+'"')}</section>`).join('')||'<p>暂无留言</p>'
 }
 async function render(tab=0,offset=0){
   const rev=++revision
   const data=await api(tab?'admin?offset='+offset:'dashboard')
   if(!panel.open||rev!==revision)return
   const list=tab===1?data.members:data.rows
   if(tab&&offset&&!list.length)return render(tab,offset-50)
   const html=tab?(tab===1?members(list):reviews(list))+
     `<div class="dash-foot">${button('上一页','data-prev'+(offset?'':' disabled'))}第 ${offset/50+1} 页${button('下一页','data-next'+(list.length<50?' disabled':''))}</div>`:overview(data)
   modal('后台管理',`<div class="dash"><div class="dash-nav">${tabs.map((t,i)=>button(t,'data-tab="'+i+'" aria-pressed="'+(tab===i)+'"',tab===i)).join('')}
     ${button('内容管理','data-cms')}${button('刷新','data-refresh')}${button('邮件设置','data-mail')}</div>${html}<small role="status"></small></div>`)
   const root=panel.querySelector('.dash')
   const bind=(sel,fn)=>root.querySelectorAll(sel).forEach(el=>{el.onclick=execute(fn)})
   bind('[data-tab]',el=>render(Number(el.dataset.tab)))
   bind('[data-refresh]',()=>render(tab,offset))
   bind('[data-mail]',mailSetup)
   bind('[data-cms]',async()=>{const {editor}=await import('./editor.mjs?v=1');return editor({panel,modal,api,safe,execute,back:()=>render()})})
   bind('[data-prev]',()=>render(tab,offset-50))
   bind('[data-next]',()=>render(tab,offset+50))
   bind('[data-user]',async el=>{
     const m=list[el.dataset.user]
     await api('mute',{uid:m.uid,muted:!m.muted})
     if(root.isConnected&&rev===revision)await render(tab,offset)
   })
   bind('[data-approve],[data-hide]',async el=>{
     const r=list[el.dataset.approve??el.dataset.hide]
     await api('moderate',{id:r.id,updated:r.updated,status:el.dataset.approve!=null?'approved':'hidden'})
     if(root.isConnected&&rev===revision)await render(tab,offset)
   })
   bind('[data-export]',async()=>{
     const fresh=await api('dashboard')
     if(!root.isConnected||!panel.open)return
     const link=document.createElement('a')
     link.href=URL.createObjectURL(workbook(fresh,spotName))
     link.download='上海旅行统计-'+fresh.trend[6].date+'.xlsx'
     link.click()
     setTimeout(()=>URL.revokeObjectURL(link.href),30000)
     root.querySelector('[role=status]').textContent='已生成最新汇总报表'
   })
 }
 return render()
}
