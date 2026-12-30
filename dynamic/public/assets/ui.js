
/* =========================================================
   Shanghai Field Guide — UI refresh runtime
   Runs after the original application script. It reuses all
   original data, state, router and feature functions.
   ========================================================= */
(function(){
  'use strict';


  const oldRenderDetail = window.renderDetail;


  function safeText(v){
    return esc(v == null ? '' : v);
  }

  function isFree(m){
    return Number(m && m.free) === 1 || Number(m && m.price) === 0;
  }

  function priceText(m){
    if(isFree(m)) return '免费';
    if(m && Number(m.price) > 0) return (m.student ? '学生票 ¥' : '¥') + m.price + (m.student ? '' : ' 起');
    return '票价见详情';
  }

  function tripPriceText(m){
    if(isFree(m)) return '免费';
    if(m && Number(m.price) > 0) return '学生票 ¥' + m.price;
    return '现场购票';
  }

  /* Rebuild the home screen with the editorial hero and compact discovery tools. */
  window.renderHome = function renderHomeV2(){
    document.body.classList.remove('is-detail');
    document.body.classList.add('home-v2');

    const appEl = document.getElementById('app');
    const spotsCount = SPOTS.length;
    const shotCount = SPOTS.reduce(function(total, s){ return total + s.shoot.length; }, 0);
    const message=window.guideData.notice
    const announcement=message?'<aside class="city-notice"><b>'+esc(message.name)+'</b><span>'+esc(message.description)+'</span></aside>':''
    if(!spotsCount){appEl.innerHTML=announcement+'<p>暂无上架景点</p><a href="#/events">查看活动</a>';return}
    const heroMain = SPOTS.find(function(s){ return s.id === 'bund'; }) || SPOTS[0];
    const heroSide = SPOTS.find(function(s){ return s.id === 'wukang'; }) || SPOTS[2] || SPOTS[0];

    appEl.innerHTML =
      '<div class="home-v2">' + announcement +
        '<section class="hero home-hero">' +
          '<div class="hero-copy">' +
            '<p class="eyebrow"><i class="eyebrow-dot"></i>Shanghai Field Guide</p>' +
            '<h1>上海，<br><span>一处一处</span>看明白。</h1>' +
            '<p class="sub">找景点、挑机位，排一份自己的上海行程。</p>' +
            '<div class="hero-actions">' +
              '<button type="button" class="hero-btn primary" id="heroExplore">开始探索 <span>↘</span></button>' +
              '<a class="hero-btn secondary" href="#/plan">规划行程 →</a>' +
            '</div>' +
            '<div class="hero-stats" aria-label="收录数据">' +
              '<div><b>' + spotsCount + '</b><span>上海地点</span></div>' +
              '<div><b>' + shotCount + '</b><span>拍照机位</span></div>' +
              '<div><b>' + upcomingCount() + '</b><span>演出展览</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="hero-collage" aria-label="上海精选画面">' +
            '<a class="hero-photo main" href="#/spot/' + heroMain.id + '">' +
              imgTag(heroMain.img, heroMain.name + '精选画面', true) +
              '<small><b>' + heroMain.no + ' · ' + heroMain.name + '</b>' + safeText(heroMain.en) + '</small>' +
            '</a>' +
            '<a class="hero-photo side" href="#/spot/' + heroSide.id + '">' +
              imgTag(heroSide.img, heroSide.name + '精选画面', false) +
              '<small><b>' + heroSide.no + ' · ' + heroSide.name + '</b>' + safeText(heroSide.en) + '</small>' +
            '</a>' +
            '<div class="hero-stamp">SHANGHAI<b>FIELD NOTES · 26/27</b></div>' +
            '<div class="hero-float">' +
              '<span>本季推荐 · CITYWALK</span>' +
              '<b>'+esc(heroSide.name)+'</b>' +
              '<a href="#/spot/'+heroSide.id+'">看散步攻略 →</a>' +
            '</div>' +
          '</div>' +
          '<div class="hero-tools">' +
            '<div class="search-panel">' +
              '<div class="search-label-row"><span>搜索地点、机位、美食或住宿</span><em>按 / 快速聚焦</em></div>' +
              '<div class="search">' +
                '<input id="q" type="search" autocomplete="off" placeholder="试试：外滩 / 古镇 / 夜景 / 免费" aria-label="搜索上海地点" aria-controls="sug" aria-expanded="false">' +
                '<button type="button" class="q-clear" id="clearQ" aria-label="清空搜索">×</button>' +
                '<svg class="ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7"/><line x1="16.5" y1="16.5" x2="21" y2="21"/></svg>' +
                '<kbd class="search-kbd">/</kbd>' +
                '<div class="sug" id="sug" hidden role="listbox" aria-label="搜索建议"></div>' +
              '</div>' +
            '</div>' +
            '<div class="tag-panel" id="tags">' +
              '<div class="tag-row"><span class="tag-g">出行预算</span>' + TAGS.filter(function(t){ return t[2] === 'money'; }).map(tagHTML).join('') + '</div>' +
              '<div class="tag-row"><span class="tag-g">拍摄偏好</span>' + TAGS.filter(function(t){ return t[2] === 'shot'; }).map(tagHTML).join('') + '</div>' +
            '</div>' +
          '</div>' +
        '</section>' +

        evStrip() +

        '<section class="results-head" id="discover">' +
          '<div><small class="eyebrow" style="margin:0">Explore</small><span class="lead">探索上海</span></div>' +
          '<span class="count" id="count" aria-live="polite" aria-atomic="true">收录 ' + SPOTS.length + ' 处</span>' +
        '</section>' +
        '<div class="sortrow">' +
          '<div class="sortbtns">' +
            [['def','编辑推荐'],['hrs','用时最短'],['price','学生票低'],['rate','我的高分']].map(function(o){
              return '<button type="button" data-sort="' + o[0] + '" class="' + (state.sort === o[0] ? 'on' : '') + '">' + o[1] + '</button>';
            }).join('') +
          '</div>' +
          '<button type="button" id="resetFilters" hidden>清除筛选</button>' +
        '</div>' +
        '<details class="wx-fold" id="forecast"><summary>上海天气与日落时间</summary><div id="wxBar" class="wx-bar">'+(wxData()?wxBarInner():'正在读取上海天气…')+'</div></details>'+
        '<div id="webBox" class="web-box" hidden></div>' +
        '<div class="grid" id="grid"></div>' +
        '<div class="data-tools">' +
          '<span>'+(Community.member()?'收藏、私人评分和行程随账号同步。':'游客数据只保存在此浏览器。')+'</span>' +
          '<button type="button" id="expData">导出备份</button>' +
          '<label class="imp">导入景点收藏<input type="file" id="impData" accept="application/json,.json"></label>' +
        '</div>' +
      '</div>';

    bindDataTools();

    const input = document.getElementById('q');
    const clear = document.getElementById('clearQ');
    input.value = state.q;
    bindSearch(input);

    function syncClear(){
      if(clear) clear.classList.toggle('show', !!input.value.trim());
    }

    input.addEventListener('input', syncClear);
    if(clear){
      clear.addEventListener('click', function(){
        state.q = '';
        input.value = '';
        const sug = document.getElementById('sug');
        if(sug) sug.hidden = true;
        syncClear();
        updateGrid();
        input.focus();
      });
    }
    syncClear();
    const reset=document.getElementById('resetFilters');
    reset.onclick=function(){
      state.tags=[]; state.q=''; state.sort='def'; input.value='';
      document.getElementById('mq').value='';
      document.getElementById('sug').hidden=true;
      document.querySelectorAll('[data-sort]').forEach(b=>b.classList.toggle('on',b.dataset.sort==='def'));
      updateGrid();syncClear();input.focus();
    };

    Array.prototype.forEach.call(document.querySelectorAll('.chip'), function(c){
      c.addEventListener('click', function(){
        state.q = c.dataset.name;
        input.value = state.q;
        syncClear();
        updateGrid();
      });
    });

    Array.prototype.forEach.call(document.querySelectorAll('.tag'), function(c){
      c.addEventListener('click', function(){
        const k = c.dataset.tag;
        const i = state.tags.indexOf(k);
        if(i > -1) state.tags.splice(i, 1);
        else state.tags.push(k);
        updateGrid();
      });
    });

    const explore = document.getElementById('heroExplore');
    if(explore){
      explore.addEventListener('click', function(){
        const discover = document.getElementById('discover');
        if(discover) discover.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }


    updateGrid();
    syncPlanCount();
    syncChrome();
  };

  /* Richer cards while retaining the original click/favourite delegation. */
  window.cardHTML = function cardHTMLV2(s){
    const m = META[s.id] || {};
    const metaBits = [];
    if(m.hrs) metaBits.push(m.hrs + ' 小时');
    metaBits.push(priceText(m));
    metaBits.push(s.shoot.length + ' 个机位');

    return '<article class="card" data-id="' + s.id + '">' +
      '<div class="ph">' +
        imgTag(s.img, s.name+(s.photo||s.customCover?"":" · 主题插画")) +
        '<span class="card-no">' + s.no + '</span>' +
        '<span class="card-type">' + safeText(m.type || '上海') + '</span>' +
        '<button type="button" class="fav'+(isFav(s.id)?' on':'')+'" data-fav="'+s.id+'" aria-label="收藏'+esc(s.name)+'" aria-pressed="'+isFav(s.id)+'">★</button>' +
      '</div>' +
      '<div class="card-body">' +
        '<div class="card-kicker">' + metaBits.map(function(x){ return '<span>' + x + '</span>'; }).join('') + '</div>' +
        '<h3><a href="#/spot/'+s.id+'">'+esc(s.name)+'<i aria-hidden="true">↗</i></a></h3>' +
        (hitText(s, state.q) ? '<p class="hit">命中 ' + esc(hitText(s, state.q)) + '</p>' : '') +
        '<div class="card-foot"><span>' + safeText(s.area.split(' · ')[0]) + '</span><span>查看攻略</span></div>' +
      '</div>' +
    '</article>';
  };

  /* Add a sticky in-page navigator to long detail pages after the original renderer finishes. */
  window.renderDetail = function renderDetailV2(id, focus){
    oldRenderDetail.call(this, id, focus);
    enhanceDetailPage();
  };

  function enhanceDetailPage(){
    const detail = document.querySelector('#' + 'app .detail');
    if(!detail) return;
    document.body.classList.remove('home-v2');

    const sectionDefs = [
      ['overview', '这是什么地方', '概览'],
      ['day', '照着走的一天', '一日路线'],
      ['shots', '出片机位', '机位'],
      ['food', '附近吃什么', '美食'],
      ['stay', '可以住哪儿', '住宿'],
      ['tips', '先知道这些', '避坑']
    ];
    const sections = Array.prototype.slice.call(detail.querySelectorAll(':scope > .block'));
    const navItems = [];

    sections.forEach(function(sec){
      const heading = sec.querySelector(':scope > h2');
      if(!heading) return;
      const txt = heading.textContent;
      const def = sectionDefs.find(function(item){ return txt.indexOf(item[1]) > -1; });
      if(!def) return;
      if((def[0]==='shots'&&!sec.querySelector('.shots li'))||
         (['food','stay','tips'].includes(def[0])&&!sec.querySelector('li'))){sec.remove();return}
      const fold=document.createElement('details');
      fold.id='sec-'+def[0];
      fold.className='spot-fold';
      const summary=document.createElement('summary');
      sec.before(fold);
      heading.textContent=def[0]==='overview'?'景点介绍':txt;
      summary.append(heading);
      fold.append(summary,sec);
      navItems.push({id:fold.id,label:def[2]});
    });

    const anchor = detail.querySelector('.facts');
    if(anchor && navItems.length){
      const nav = document.createElement('nav');
      nav.className = 'detail-jump';
      nav.setAttribute('aria-label', '页内导航');
      nav.innerHTML = navItems.map(function(item, idx){
        return '<button type="button" data-jump="' + item.id + '"' + (idx === 0 ? ' class="on"' : '') + '>' + item.label + '</button>';
      }).join('');
      anchor.insertAdjacentElement('afterend', nav);

      Array.prototype.forEach.call(nav.querySelectorAll('[data-jump]'), function(btn){
        btn.addEventListener('click', function(){
          const target = document.getElementById(btn.dataset.jump);
          if(target){target.open=true;target.scrollIntoView({behavior:'smooth',block:'start'});}
          Array.prototype.forEach.call(nav.querySelectorAll('button'), function(x){ x.classList.toggle('on', x === btn); });
        });
      });
    }

    syncChrome();
  }

  /* Persistent progress, compact mobile navigation, keyboard shortcut and route state. */
  function installChrome(){
    if(document.querySelector('.mobile-dock')) return;

    let progress = document.querySelector('.scroll-progress');
    if(!progress){
      progress = document.createElement('div');
      progress.className = 'scroll-progress';
      progress.innerHTML = '<span id="scrollProgress"></span>';
    }

    const toTop = document.createElement('button');
    toTop.type = 'button';
    toTop.className = 'to-top';
    toTop.setAttribute('aria-label', '回到顶部');
    toTop.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 14 6-6 6 6"/></svg>';
    toTop.addEventListener('click', function(){ window.scrollTo({ top: 0, behavior: 'smooth' }); });

    const dock = document.createElement('nav');
    dock.className = 'mobile-dock';
    dock.setAttribute('aria-label', '移动端导航');
    dock.innerHTML =
      '<a href="#/" data-dock="home">' +
        '<svg viewBox="0 0 24 24"><path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9h13v-9"/><path d="M9.5 19v-5h5v5"/></svg><span>发现</span>' +
      '</a>' +
      '<a href="#/events" data-dock="events">' +
        '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/><path d="M8 14h3M8 17h6"/></svg><span>演出</span>' +
      '</a>' +
      '<a href="#/stay" data-dock="stay">' +
        '<svg viewBox="0 0 24 24"><path d="M3 18V8M21 18v-7a2 2 0 0 0-2-2H9v9"/><path d="M3 14h18M6 8V6"/><path d="M12 10h3"/></svg><span>住宿</span>' +
      '</a>' +
      '<a href="#/plan" data-dock="plan">' +
        '<svg viewBox="0 0 24 24"><path d="M6 4h12v17l-6-4-6 4z"/><path d="M9 9h6M9 13h4"/></svg><span>清单</span><b id="dockCount">0</b>' +
      '</a>';

    if(!progress.parentNode) document.body.appendChild(progress);
    document.body.appendChild(toTop);
    document.body.appendChild(dock);

    let ticking = false;
    window.addEventListener('scroll', function(){
      if(ticking) return;
      ticking = true;
      requestAnimationFrame(function(){
        const top = window.scrollY || document.documentElement.scrollTop || 0;
        const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        const bar = document.getElementById('scrollProgress');
        if(bar) bar.style.width = Math.max(0, Math.min(100, top / max * 100)) + '%';
        toTop.classList.toggle('show', top > 760);
        ticking = false;
      });
    }, { passive: true });

    document.addEventListener('keydown', function(e){
      const tag = (e.target && e.target.tagName || '').toLowerCase();
      const editing = tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable);
      if(document.querySelector('.place-sheet[open]')) return;
      if(e.key === '/' && !editing && document.body.classList.contains('home-v2')){
        const q = document.getElementById('q');
        if(q){
          e.preventDefault();
          q.focus();
          q.select();
        }
      }
    });

    document.addEventListener('error', function(e){
      const img = e.target;
      if(!img || img.tagName !== 'IMG') return;
      if(img.dataset.fallback) return;
      img.dataset.fallback='1';
      img.alt='上海城市主题插画';
      img.src='assets/river.svg';
    }, true);

    const appNode = document.getElementById('app');
    if(appNode && window.MutationObserver){
      new MutationObserver(function(){
        requestAnimationFrame(syncChrome);
      }).observe(appNode, { childList: true });
    }

    const planCountNode = document.getElementById('planCount');
    if(planCountNode && window.MutationObserver){
      new MutationObserver(function(){
        requestAnimationFrame(syncChrome);
      }).observe(planCountNode, { childList: true, characterData: true, subtree: true });
    }
  }

  function syncChrome(){
    const hash = location.hash || '#/';
    let route = 'home';
    if(hash.indexOf('#/events') === 0) route = 'events';
    else if(hash.indexOf('#/stay') === 0) route = 'stay';
    else if(hash.indexOf('#/plan') === 0) route = 'plan';

    const inHome = !!document.querySelector('#app .home-v2');
    document.body.classList.toggle('home-v2', inHome);

    Array.prototype.forEach.call(document.querySelectorAll('[data-dock]'), function(a){
      a.classList.toggle('on', a.dataset.dock === route);
    });
    Array.prototype.forEach.call(document.querySelectorAll('.main-nav a[data-route]'), function(a){
      a.classList.toggle('on', a.dataset.route === route);
    });

    const count = document.getElementById('planCount');
    const dockCount = document.getElementById('dockCount');
    const n = count ? count.textContent : '0';
    if(dockCount) dockCount.textContent = n;
  }

  /* Mobile mini-search should stay usable even if the original script bound it first. */
  function installMiniSearchEnhancement(){
    const mq = document.getElementById('mq');
    if(!mq) return;
    mq.setAttribute('enterkeyhint', 'search');
  }

  window.addEventListener('hashchange', function(){
    requestAnimationFrame(function(){
      syncChrome();
      window.scrollTo({ top: 0, behavior: 'auto' });
    });
  });

  installChrome();
  installMiniSearchEnhancement();

  route();
  syncChrome();
})();

