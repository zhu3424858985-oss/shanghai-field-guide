// Load the two content files before attaching routes. Static guide links remain available on failure.
(async function start(){
  const files=window.guideBuild?.files||{};
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),15000);
  async function dataset(name){
    const response=await fetch(files['data/'+name+'.json']||'data/'+name+'.json?v=3',{signal:controller.signal});
    if(!response.ok) throw new Error(name);
    const items=await response.json();
    if(!Array.isArray(items)) throw new Error(name);
    return items;
  }
  function load(src){
    return new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.onload=resolve; script.onerror=reject;
      script.src=files[src]||src+'?v=11';document.body.appendChild(script);
    });
  }
  try{
    const [spots,events]=await Promise.all([dataset('spots'),dataset('events').catch(()=>[])]);
    const {merge}=await import(files['assets/catalog.mjs']||'/assets/catalog.mjs?v=1')
    // 会员服务故障时仍可看内置资料和规划路线。旧账号内容不写入游客存储。
    window.guideBase={spots,events}
    const read=async name=>{
      const r=await fetch('/api/'+name,{cache:'no-store',signal:controller.signal})
      if(!r.ok)throw Error(name)
      return r.json()
    }
    const initial=window.guideBuild ? await read('bootstrap').catch(()=>null) : null
    const [content,user]=initial ? [initial.content,initial.user] :
      await Promise.all([read('content').catch(()=>null),read('me').catch(()=>null)])
    const live=Array.isArray(content?.items)
    window.guideData=merge(window.guideBase,live?content.items:[])
    await Community.init(live&&typeof user?.authenticated==='boolean'?user:{offline:true})
    if(!live)document.querySelector('#syncNote').textContent='当前显示内置攻略，未连接实时内容。游客收藏仅存本机，请稍后重试。'
    await load('assets/app.js');
    await load('assets/ui.js');
  }catch(err){
    const box=document.getElementById('app');
    box.innerHTML='<section class="seo-fallback"><h1>上海旅行指南</h1><p>互动内容暂时加载失败，可以先看下方的景点攻略。</p><button type="button" id="retryLoad">重新加载</button>　<a href="guides/three-days.html">三日游路线</a></section>';
    box.querySelector('button').onclick=()=>location.reload();
  }finally{clearTimeout(timer);}
})();
