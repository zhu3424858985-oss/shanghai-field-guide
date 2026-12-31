// 固定的业务接口，原站负责账号校验、D1、邮件、审核和图片存储。
// 不接收客户端指定的服务地址，不转发平台登录头、其他 Cookie 或重定向。
const backend='https://shanghai-field-guide-trips.persistentcrane256.chatgpt.site'
const reads=new Set(['content','me','reviews','dashboard','admin','cms'])
const writes=new Set(['signup','login','send-code','reset','verify-email','logout','change-password','save','review','remove','moderate','mute','cms','mail-setup','mail-enable'])
const fail=(error,status)=>new Response(JSON.stringify({error}),{status,headers:{'Content-Type':'application/json','Cache-Control':'private, no-store'}})
export async function handle(req,send){
  const url=new URL(req.url), h=req.headers
  if(!url.pathname.startsWith('/api/'))return fail('页面不存在',404)
  const action=url.pathname.slice(5), image=/^cover\/[0-9a-f]{32}$/.test(action)
  const post=req.method==='POST'
  if(post?!writes.has(action):req.method!=='GET'||(!reads.has(action)&&!image))return fail('接口不存在',404)
  if(url.protocol!=='https:')return fail('请使用 HTTPS',403)
  const headers=new Headers()
  if(post){
    if(h.get('origin')!==url.origin||h.get('content-type')!=='application/json'||!h.has('x-guide-account'))return fail('请从本站操作',403)
    if(Number(h.get('content-length'))>900000)return fail('内容过长',413)
    headers.set('Origin',backend)
    headers.set('Content-Type','application/json')
    headers.set('X-Guide-Account',h.get('x-guide-account'))
  }
  const sid=(h.get('cookie')||'').split(';').map(s=>s.trim()).find(s=>/^__Host-shguide=[0-9a-f]{64}$/.test(s))
  if(sid)headers.set('Cookie',sid)
  const unavailable=()=>fail('会员服务暂时不可用，请稍后再试',503)
  try{
    const body=post?await req.arrayBuffer():undefined
    if(body&&body.byteLength>900000)return fail('内容过长',413)
    const result=await send(backend+url.pathname+url.search,{method:req.method,body,headers,redirect:'manual'})
    const mime=result.headers.get('Content-Type')||''
    if(result.status>=300&&result.status<400||!(/^application\/json(;|$)/i.test(mime)||image&&mime==='image/jpeg'))return unavailable()
    const out=new Headers({'Content-Type':mime,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'})
    const cookie=result.headers.get('set-cookie')||''
    const match=cookie.match(/(?:^|,\s*)__Host-shguide=([0-9a-f]{64}|);/i)
    if(match&&post)out.set('Set-Cookie','__Host-shguide='+match[1]+'; Secure; HttpOnly; Path=/; SameSite=Lax; Max-Age='+(match[1]?604800:0))
    return new Response(result.body,{status:result.status,headers:out})
  }catch{return unavailable()}
}
export default {async fetch(request){return handle(request,fetch)}}
