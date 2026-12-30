export function originals({spots,events}){
 const records=spots.map(s=>{
   const fact=k=>s.facts.find(f=>f[0]===k)?.[1]||''
   return {kind:'spot',id:s.id,visible:true,revision:'',image:s.img,data:{
     name:s.name,area:s.area,type:s.meta.type,student:String(s.meta.student||0),price:s.meta.price,hours:s.meta.hrs,
     ticket:fact('门票')||('¥'+s.meta.price),opening:fact('开放'),closed:s.alert?.closed||'',
     tagline:s.tagline,description:s.intro,
     food:s.food.map(([name,desc],i)=>[name,desc,String(i+1)]),
     stay:s.stay.map(([name,type,desc,price,tags],i)=>[name,type,desc,price,(tags||[]).join('｜'),String(i)])
   }}
 })
 return records.concat(events.map(e=>({kind:'event',id:e.id,visible:true,revision:'',data:{
   name:e.t,category:e.kind,from:e.from,to:e.to,area:e.area,venue:e.v,time:e.time,price:e.price,
   closed:e.closed||'',tags:e.tags.join('，'),description:e.why,source:e.src[0],url:e.src[1].replace(/^http:/,'https:')
 }})))
}
export function merge(base,items){
 const spots=new Map(base.spots.map(s=>[s.id,s])),events=new Map(base.events.map(e=>[e.id,e]))
 let notice=null
 for(const {id,kind,visible,data:d,image,date} of items){
   if(!visible){spots.delete(id);events.delete(id);continue}
   if(kind==='notice'){notice=d;continue}
   if(kind==='event'){
     events.set(id,{id,kind:d.category,t:d.name,v:d.venue,area:d.area,from:d.from,to:d.to,time:d.time,price:d.price,
       closed:d.closed,tags:d.tags.split(/[,，]/).map(x=>x.trim()).filter(Boolean),why:d.description,checked:date,
       src:[d.source||'来源',d.url]})
     continue
   }
   const s=spots.get(id)||{id,no:'新',en:'SHANGHAI',keys:[],shoot:[],tags:[],tips:[],walk:'',img:'assets/river.svg'}
   const facts=new Map(s.facts||[])
   facts.set('门票',d.ticket);facts.set('开放',d.opening)
   if(s.meta?.hrs!==d.hours)facts.set('建议时长',d.hours+' 小时')
   const pd=d.area.startsWith('浦东')
   spots.set(id,{...s,name:d.name,area:d.area,intro:d.description,tagline:d.tagline,facts:[...facts],
     alert:{...s.alert,closed:d.closed},reference:{period:date,source:s.reference?.source},
     meta:{zone:pd?'浦东':'浦西市区',zk:pd?'pd':'px',...s.meta,student:Number(d.student||0),type:d.type,price:d.price,free:Number(!d.price),hrs:d.hours},
     img:image||s.img,photo:image?null:s.photo,customCover:!!image,
     food:d.food.map(([n,desc,k])=>[n,desc,null,k]),
     stay:d.stay.map(([n,t,desc,p,tags,k])=>[n,t,desc,p,tags.split('｜').filter(Boolean),k])})
 }
 return {spots:[...spots.values()],events:[...events.values()],notice}
}
