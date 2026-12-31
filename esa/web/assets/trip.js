const TripTools = (() => {
  const day = 86400000;
  const defaults = ['核对场馆开放日','预约门票','确认车票与住宿','带好证件','备好充电宝','查看天气'];
  function dateAt(start, offset) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) return '';
    const t = Date.parse(start+'T00:00:00Z');
    if (!Number.isFinite(t) || new Date(t).toISOString().slice(0,10)!==start) return '';
    return new Date(t + offset*day).toISOString().slice(0,10);
  }
  function countdown(start, today, days) {
    if (!start) return '选择出发日期';
    const n = (Date.parse(start)-Date.parse(today))/day;
    if (n>0) return '距出发 '+n+' 天';
    if (!n) return '今天出发';
    return -n<days ? '旅程第 '+(1-n)+' 天' : '行程已结束';
  }
  function balance(cap,total,partial) {
    if (!cap) return '人均估算 ¥'+total+(partial?' 起':'');
    const delta=cap-total;
    return (partial?'已知费用 · ':'')+(delta<0?'超出 ¥'+(-delta):delta===0?'刚好用完':'剩余 ¥'+delta);
  }
  function mount(root,st) {
    const panel=document.createElement('section');
    panel.className='trip-prep';
    panel.setAttribute('aria-label','出发准备');
    panel.innerHTML='<label>出发日期<input type="date" min="2000-01-01" max="2099-12-31"><output></output></label>'+
      '<label>人均预算上限（元）<input type="number" min="1" max="9999999" step="1" placeholder="例如 1500" inputmode="numeric"><output></output></label>'+
      '<details><summary>行前清单 <b></b><progress></progress></summary><div class="prep-list"></div>'+
      '<form><input aria-label="自定义待办" placeholder="添加行前事项" maxlength="40" required><button>添加</button></form></details>';
    root.querySelector('.plan-days').after(panel);
    const [start,cap,extra]=panel.querySelectorAll('input');
    const [time,cost]=panel.querySelectorAll('output');
    const today=evToday(), total=planBudget(st).total, partial=st.alloc.flat().some(onlineStop);
    start.value=dateAt(st.startDate,0);
    cap.value=Number.isSafeInteger(st.budgetCap)&&st.budgetCap>0?st.budgetCap:'';
    function updateBudget(){
      if(!cap.validity.valid){
        cost.textContent="请输入 1 到 9999999 的整数";
        cost.classList.add("over");
        return;
      }
      cost.textContent=balance(Number(cap.value),total,partial);
      cost.classList.toggle('over',!!cap.value&&total>Number(cap.value));
    }
    function updateDate(){
      time.textContent=countdown(start.value,today,st.days);
      root.querySelectorAll('.day-h').forEach((h,i)=>{
        const date=dateAt(start.value||today,i);
        h.querySelector('h2').textContent='Day '+(i+1)+(start.value?' · '+date.slice(5).replace('-','/')+' 周'+'日一二三四五六'[new Date(date).getUTCDay()]:'');
        h.querySelector('.wx-mini')?.remove();
        h.querySelector('h2').insertAdjacentHTML('afterend',wxDay(i,date));
      });
    }
    start.onchange=()=>{
      if(!start.reportValidity())return;
      st.startDate=start.value;
      updateDate();
      savePlan(st);
    };
    cap.oninput=updateBudget;
    cap.onchange=()=>{
      updateBudget();
      if(!cap.validity.valid)return;
      st.budgetCap=Number(cap.value);
      savePlan(st);
    };
    updateDate();
    updateBudget();
    const tasks=Array.isArray(st.prep)?st.prep.filter(x=>x&&typeof x.title==='string').slice(0,30):defaults.map(title=>({title,done:false}));
    const list=panel.querySelector('.prep-list'), bar=panel.querySelector('progress'),form=panel.querySelector('form');
    function count(){
      bar.max=tasks.length||1;bar.value=tasks.filter(x=>x.done).length;
      panel.querySelector('summary b').textContent=bar.value+' / '+tasks.length;
      form.hidden=tasks.length>=30;
    }
    function commit(){st.prep=tasks;savePlan(st);count();}
    function draw(){
      list.replaceChildren();
      tasks.forEach((item,i)=>{
        const row=document.createElement('div'),label=document.createElement('label'),box=document.createElement('input');
        box.type='checkbox';box.checked=!!item.done;
        box.onchange=()=>{item.done=box.checked;commit();};
        label.append(box,document.createTextNode(item.title));
        row.append(label);
        if(i>=defaults.length){
          const del=document.createElement('button');
          del.type='button';del.textContent='×';del.setAttribute('aria-label','删除'+item.title);
          del.onclick=()=>{tasks.splice(i,1);commit();draw();};
          row.append(del);
        }
        list.append(row);
      });
      count();
    }
    form.onsubmit=e=>{
      e.preventDefault();
      if(!extra.value.trim()||tasks.length>=30)return;
      tasks.push({title:extra.value.trim(),done:false});extra.value='';commit();draw();extra.focus();
    };
    draw();
  }
  return {mount,dateAt,countdown,balance};
})();
