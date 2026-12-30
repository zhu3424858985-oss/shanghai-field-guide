// Load the two content files before attaching routes. Static guide links remain available on failure.
(async function start(){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),15000);
  async function dataset(name){
    const response=await fetch('data/'+name+'.json?v=3',{signal:controller.signal});
    if(!response.ok) throw new Error(name);
    const items=await response.json();
    if(!Array.isArray(items)) throw new Error(name);
    return items;
  }
  function load(src){
    return new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.onload=resolve; script.onerror=reject;
      script.src=src+'?v=9';document.body.appendChild(script);
    });
  }
  try{
    const [spots,events]=await Promise.all([dataset('spots'),dataset('events').catch(()=>[])]);
    const {merge}=await import('/assets/catalog.mjs?v=1')
    const response=await fetch('/api/content',{cache:'no-store',signal:controller.signal})
    if(!response.ok)throw Error('内容暂时不可用')
    window.guideBase={spots,events}
    window.guideData=merge(window.guideBase,(await response.json()).items)
    await Community.init();
    await load('assets/app.js');
    await load('assets/ui.js');
  }catch(err){
    const box=document.getElementById('app');
    box.innerHTML='<section class="seo-fallback"><h1>上海旅行指南</h1><p>互动内容暂时加载失败，可以先看下方的景点攻略。</p><button type="button" id="retryLoad">重新加载</button>　<a href="guides/three-days.html">三日游路线</a></section>';
    box.querySelector('button').onclick=()=>location.reload();
  }finally{clearTimeout(timer);}
})();
