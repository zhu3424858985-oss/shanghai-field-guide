// Run node build-guides.cjs after editing the trusted SPOTS data in index.html.
const fs = require('node:fs');
const vm = require('node:vm');
const base = 'https://zhu3424858985-oss.github.io/shanghai-field-guide/';
let home = fs.readFileSync('index.html','utf8');
const data = home.match(/const U = [\s\S]*?const SPOTS = \[[\s\S]*?\n\];/)[0];
const spots = vm.runInNewContext(data+'\nSPOTS', {}, {timeout:2000});
const esc = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const json = obj => '<script type="application/ld+json">'+JSON.stringify(obj).replaceAll('<','\\u003c')+'</script>';
const brand = '上海 · 一处一处';
const path = id => 'guides/'+id+'.html';
const urls = [base];
const name = s => s.id==='museum'?'上海博物馆（东馆与人民广场馆）':s.name;
const links = list => list.map(s=>'<a href="'+s.id+'.html">'+esc(name(s))+'</a>').join('');
const title = '上海旅游攻略｜景点、拍照机位与自由行路线 · 一处一处';
const desc = '上海自由行怎么安排？查阅'+spots.length+'个景点的交通、游览时长、拍照机位和附近美食，参考三日游路线，或按兴趣和预算生成 1 至 5 天行程。';
function metadata(title,desc,url,type){
 return `<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:locale" content="zh_CN">
<meta property="og:type" content="${type}">
<meta property="og:site_name" content="${brand}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">`;
}
fs.mkdirSync('guides',{recursive:true});
function page(id,title,description,body,extra={}){
 const url = base+path(id);
 urls.push(url);
 const article = {'@context':'https://schema.org','@type':'Article',headline:title,description,url,inLanguage:'zh-CN',...extra};
 fs.writeFileSync(path(id),`<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
${metadata(title+'｜'+brand,description,url,'article')}
<link rel="stylesheet" href="guide.css">
${json(article)}
</head><body>
<header><a href="../">${brand}</a><a href="../#/plan">规划行程 ↗</a></header>
<main><article>${body}</article>
<aside>本文沿用站内攻略资料。开放时间、预约要求及价格可能变化，出发前请查阅场馆最新公告。</aside>
<nav aria-label="更多攻略"><a href="../">返回上海旅游首页</a>${id==='three-days'?'':'<a href="three-days.html">上海三日游路线</a>'}<a href="../#/plan">定制我的行程 →</a></nav></main>
</body></html>\n`);
}
for(const [i,s] of spots.entries()){
 const label = name(s);
 const title = label+'游玩攻略';
 const intro = [s.area,s.tagline,'交通、游览时长和'+s.shoot.length+'个拍照机位。'].join(' ');
 const related = spots.filter(t=>t.id!==s.id).sort((a,b)=>Number(b.area.split('区')[0]===s.area.split('区')[0])-Number(a.area.split('区')[0]===s.area.split('区')[0])).slice(0,4);
 const rows = items=>items.map(([k,v])=>`<h3>${esc(k)}</h3><p>${esc(v)}</p>`).join('');
 page(s.id,title,intro,`
<p class="kicker">上海旅游攻略　/　${esc(s.area)}</p>
<h1>${esc(title)}</h1><p class="lead">${esc(s.tagline)}</p>
<dl>${s.facts.map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>').join('')}</dl>
<p>${esc(s.intro)}</p>
<a class="cta" href="../#/spot/${s.id}">查看图文攻略与收藏入口 →</a>
<h2>在哪里拍照</h2>${rows(s.shoot)}
${s.food.length?'<h2>附近吃什么</h2>'+rows(s.food.slice(0,3)):''}
<h2>继续探索上海</h2><nav>${links(related)}</nav>`,
 {about:{'@type':'TouristAttraction',name:label,description:s.tagline}});
}
const routeTitle='上海三日游自由行攻略';
const routeDesc='第一次来上海，三天怎么玩？从豫园走到外滩，沿武康路逛到徐家汇，再去陆家嘴看天际线。每天安排两个主要地点，留出吃饭和休息的时间。';
const days = [
 ['豫园到外滩',['yuyuan','bund'],'上午先逛豫园，沿曲折的廊道看假山和水面。中午在老城厢吃饭，下午再往外滩走。想拍两岸灯光，可以把江边这段留到傍晚。','如果当天到上海已是下午，就只留外滩，把豫园放到返程前的空档。'],
 ['武康路到徐家汇',['wukang','xujiahui'],'上午从武康路的街角和老建筑开始，选一家咖啡馆歇脚。午后再去徐家汇，看看教堂外观，到书院读一会儿书。','遇到雨天，可以缩短户外散步，先确认书院的开放安排，再决定出发时间。'],
 ['陆家嘴看浦东天际线',['lujiazui','shanghaizhongxin'],'先从滨江步道回望第一天走过的外滩，再到上海中心附近看高楼。如果能见度好、预算允许，可留一段时间登高。','要赶车或赶飞机，可以取消登高，把排队和往返酒店取行李的时间留出来。']
];
page('three-days',routeTitle,routeDesc,`<p class="kicker">上海自由行　/　第一次来上海</p><h1>${routeTitle}</h1>
<p class="lead">${routeDesc}</p>
${days.map(([area,ids,plan,tip],i)=>`<section><h2>第${'一二三'[i]}天 · ${area}</h2><p>${plan}</p><aside>${tip}</aside><nav>${links(ids.map(id=>spots.find(s=>s.id===id)))}</nav></section>`).join('')}
<h2>想调整路线？</h2><p>打开景点图文攻略，收藏想去的地方，再到“我的清单”里安排天数和顺序。如果清单还是空的，也可以直接按兴趣生成一份新行程。</p>
<a class="cta" href="../#/plan">打开我的清单 →</a>`);
const index = `<!-- guides:start --><nav class="guide-directory wrap" aria-label="上海旅游攻略目录">
<a href="guides/three-days.html">第一次来上海？看三日游路线 →</a>
<details><summary>按地点查攻略（${spots.length} 处）</summary><div>${spots.map(s=>'<a href="'+path(s.id)+'">'+esc(name(s))+'</a>').join('')}</div></details>
</nav><!-- guides:end -->`;
home=home.replace(/<!-- meta:start -->[\s\S]*?<!-- meta:end -->|<meta name="description"[^>]*>/,'<!-- meta:start -->'+metadata(title,desc,base,'website')+'<!-- meta:end -->')
.replace(/\n  <title>上海 · 一处一处｜[^<]*<\/title>/,'')
.replace(/<!-- guides:start -->[\s\S]*?<!-- guides:end -->\n?/,'')
.replace('<footer class="foot">',index+'\n<footer class="foot">')
.replace(/<main id="app" class="wrap">[\s\S]*?<\/main>/,`<main id="app" class="wrap"><div class="seo-fallback"><h1>上海旅游攻略与自由行路线</h1><p>${desc}</p></div></main>`)
.replace(/<script type="application\/ld\+json">.*?<\/script>/,json({'@context':'https://schema.org','@type':'ItemList',name:'上海景点攻略',itemListElement:spots.map((s,i)=>({'@type':'ListItem',position:i+1,name:name(s),url:base+path(s.id)}))}));
if(!home.includes('.guide-directory{')) home=home.replace('  </style>',`
.guide-directory{margin:36px auto;font-size:14px;color:#823a24}
.guide-directory summary{cursor:pointer;padding:12px 0;color:var(--ink)}
.guide-directory div{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px}
.guide-directory a:hover{text-decoration:underline}
@media print{.guide-directory{display:none}}
  </style>`);
fs.writeFileSync('index.html',home);
fs.writeFileSync('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+urls.map(url=>'  <url><loc>'+url+'</loc></url>').join('\n')+'\n</urlset>\n');
