// Icons and overview are presentation only. All account operations stay in admin.html.
window.OrbisConsole=(function(){
 const paths={
 overview:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 users:'M15 21v-2a6 5 0 0 0-12 0v2 M13 7a4 4 0 1 1-8 0a4 4 0 1 1 8 0 M16 4a4 4 0 0 1 0 7 M18 14q4 1 3 7',
 subs:'M5 16V9a7 7 0 0 1 14 0v7l2 2H3z M10 21h4',
 data:'M3 6a9 3.5 0 1 0 18 0a9 3.5 0 1 0-18 0 M3 6v12a9 3.5 0 0 0 18 0V6 M3 12a9 3.5 0 0 0 18 0',
 review:'M8 4H4v17h16V4h-4 M8 2h8v5H8z M8 14l3 3 5-6',
 crawler:'M21 3v6h-6 M3 21v-6h6 M21 9A9 9 0 0 0 4 7 M3 15a9 9 0 0 0 17 2',
 mail:'M2 5h20v14H2z M2 6l10 7L22 6',
 settings:'M3 7h4m4 0h10M3 17h10m4 0h4 M11 7a2 2 0 1 1-4 0a2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0a2 2 0 1 1 4 0',
 sent:'M3 10l18-7-7 18-3-8zM11 13L21 3',
 events:'M2 12h5l3-8 4 16 3-8h5'};
 function icon(key){return '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[key]+'"/></svg>'}
 const el=id=>document.getElementById(id);
Object.assign(paths,{
 split:'M3 4h18v16H3z M9 4v16',
 exit:'M10 4H4v16h6 M9 12h12m-5-5 5 5-5 5',
 arrow:'M4 12h16m-6-6 6 6-6 6',
 external:'M6 18 18 6M6 6h12v12',
 chevron:'M9 6l6 6-6 6',
 account:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 6 0 0 1 16 0',
 compass:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M16 8l-2.5 5.5L8 16l2.5-5.5z',
 world:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M2 12h20 M12 2c6 5 6 15 0 20-6-5-6-15 0-20',
 money:'M5 7h15m-5-5 5 5-5 5M19 17H4l5 5M4 17l5-5',
 shield:'M12 2 3 6v5c0 5 5 9 9 11 4-2 9-6 9-11V6zM12 7v5m0 4v.2',
 eye:'M2 12q10-15 20 0-10 15-20 0z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 hidden:'M3 3l18 18M9 5Q16 3 22 12l-3 4M6 7l-4 5q6 9 14 6',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
 lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3M12 14v3'
});
function init(go){
 document.querySelectorAll('[data-icon]').forEach(node=>node.innerHTML=icon(node.dataset.icon));
 document.querySelectorAll('.orb').forEach(o=>o.innerHTML='<svg viewBox="0 0 46 46" fill="none" stroke="currentColor" stroke-width="1.5"><g transform="rotate(-32 23 23)"><circle cx="23" cy="23" r="17"/><ellipse cx="23" cy="23" rx="8" ry="17"/><ellipse cx="23" cy="23" rx="24" ry="6.4"/><path d="M6 23h34" opacity=".44"/></g><circle cx="39" cy="10" r="3" stroke="#0b1019" fill="#f6d2a7"/></svg>');
 document.querySelectorAll('#nav button').forEach(b=>{
  b.title=b.querySelector('span').textContent;b.setAttribute('aria-label',b.title);
  b.querySelector('i').innerHTML=icon(b.dataset.p);
  const label={overview:'工作空间',data:'数据中心',mail:'系统管理'}[b.dataset.p];
  if(label)b.insertAdjacentHTML('beforebegin','<div class="navGroup">'+label+'</div>');
 });
 el('collapse').onclick=()=>{
   const compact=el('app').classList.toggle('compact');
   el('collapse').title=compact?'展开侧栏':'收起侧栏';
   el('collapse').setAttribute('aria-label',el('collapse').title);
 };
 el('reload').onclick=()=>{
   const b=el('reload');b.disabled=true;
   go(document.querySelector('#nav .on').dataset.p);
   setTimeout(()=>b.disabled=false,650);
 };
 el('pwdSetup').onclick=()=>{go('settings');el('pwOld').focus()};
 el('p-overview').addEventListener('click',e=>{
   const b=e.target.closest('button[data-go]');if(b)go(b.dataset.go)
 });
 el('peek').innerHTML=icon('eye');
 el('peek').onclick=()=>{
   const visible=el('pw').type==='password';
   el('pw').type=visible?'text':'password';
   el('peek').innerHTML=icon(visible?'hidden':'eye');
   el('peek').setAttribute('aria-label',visible?'隐藏密码':'显示密码');
 };
 el('pw').parentElement.appendChild(el('peek'));
 for(const [id,key] of [['user','account'],['pw','lock']])el(id).insertAdjacentHTML('beforebegin',icon(key));
 for(const [input,btn] of [['uq','uSearch'],['sq','sSearch']]){
   el(input).onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)el(btn).click()};
   el(btn).innerHTML=icon('search')+'搜索';
 }
}
function page(id,title){
 el('ptitle').textContent=title[0];
 el('syncTime').hidden=id!=='overview';
 el('app').classList.toggle('home',id==='overview');
 document.querySelectorAll('#nav button').forEach(b=>{
  if(b.dataset.p===id)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
 });
 const head=el('p-'+id).querySelector('.pageHead');
 if(head){
  head.querySelector('h2').textContent=title[0];
  head.querySelector('.eyebrow').textContent=title[1];
 }
 window.scrollTo(0,0);
}
function state(ok){
 el('state').textContent=ok?'服务在线':'数据未就绪';
 document.querySelector('.who .dot').classList.toggle('offline',!ok);
}
function overview(d,s,esc){
 state(s.ok);
 el('warning').hidden=!d.admin_default_password;
 const f=d.fetch||{};
 const time=t=>t?esc(String(t).replace('T',' ').slice(0,16)):'—';
 el('syncTime').textContent=s.server_time?'更新于 '+s.server_time.slice(11,19):'';
 const list=[['注册用户',d.users,'人','users'],['订阅总数',d.subs,'条','subs'],['已发送事件',d.sent,'条','sent'],['发件箱',d.outbox,'封','mail']];
 el('ovCards').innerHTML=list.map(([name,val,unit,id])=>'<button data-go="'+(id==='sent'?'mail':id)+'"><i>'+icon(id)+'</i><span>'+name+'</span><strong>'+esc(val??'—')+'<small>'+unit+'</small></strong>'+icon('external')+'</button>').join('');
 el('yearRange').textContent=s.years?.length?s.years.join('–'):'—';
 el('countryCount').textContent=s.countries??'—';
 el('fxCount').textContent=s.fx?.count??'—';
 function stream(key,title,meta,running,ready){
  return '<div class="stream"><i>'+icon(key)+'</i><div>'+title+'<small>'+meta+'</small></div><span class="'+(running?'busy':ready?'ready':'')+'">'+(running?'抓取中':ready?'空闲':'待更新')+'</span></div>'
 }
 el('ovStatus').innerHTML=stream('world','世界银行','数据日期　'+esc(s.source_updated||'—'),f.fetching,s.ok)+
  stream('money','外汇汇率','数据日期　'+esc(s.fx?.date||'—'),f.fx_fetching,!!s.fx)+
  '<div class="checkline">上次抓取<time>'+time(s.last_fetch)+'</time></div><div class="checkline">最近尝试<time>'+time(f.last_try)+'</time></div>'+
  (f.error?'<div class="fetchError">'+esc(f.error)+'</div>':'');
}
function chart(doc){
 const {countries,years}=doc||{},host=el('bars'),value=el('covValue'),sel=el('metric');
 host.replaceChildren();el('delta').textContent='';el('covYear').textContent='';
 sel.disabled=true;
 if(!years?.length||!countries||!Object.keys(countries).length){value.textContent='暂无覆盖数据';return}
 const rows=Object.values(countries);
 sel.disabled=false;
 function draw(){
  const counts=years.map((_,i)=>rows.reduce((n,c)=>n+Number(Number.isFinite(c[sel.value]?.[i])),0));
  const ratios=counts.map(n=>100*n/rows.length);
  const last=years.length-1, max=100;
  const step=Math.max(2,Math.ceil((100-Math.min(...ratios))/8)*2);
  const min=Math.max(0,max-4*step);
  const x=i=>i/Math.max(1,last)*100;
  const y=i=>100*(max-ratios[i])/(max-min);
  const points=years.map((_,i)=>x(i)+','+y(i)).join(' ');
  // One sample per year. Keep the axis explicit, including when coverage is flat.
  host.innerHTML='<div class="plot"><svg preserveAspectRatio="none" viewBox="0 0 100 100" aria-hidden="true">'+
   '<defs><linearGradient id="mist" x2="0" y2="1"><stop stop-color="#84c7ff" stop-opacity=".32"/><stop offset="1" stop-color="#4579cf" stop-opacity=".015"/></linearGradient></defs>'+
   '<polygon points="0,100 '+points+' 100,100" fill="url(#mist)"/><polyline points="'+points+'" stroke="#91ccff" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke" fill="none"/></svg>'+
   '<div id="cursor"><i></i></div></div>';
  const plot=host.firstChild;
  for(let i=0;i<=4;i++){
   const line=document.createElement('div');line.className='gridline';line.style.top=i*25+'%';
   const label=document.createElement('small');label.textContent=(100-(100-min)*i/4)+'%';line.append(label);plot.append(line);
  }
  years.forEach((year,i)=>{
   if(i!==0&&i!==last&&(year%5||i<2||last-i<2))return;
   const tick=document.createElement('div');tick.className='tick'+(i>0&&i<last&&year%10?' minor':'');tick.style.left=x(i)+'%';tick.textContent=year;plot.append(tick);
  });
  const slider=document.createElement('input');slider.type='range';slider.min=0;slider.max=last;
  slider.setAttribute('aria-label','查看历年覆盖率');plot.append(slider);
  function show(i){
   const diff=i?counts[i]-counts[i-1]:0;
   slider.value=i;
   slider.setAttribute('aria-valuetext',years[i]+' 年覆盖 '+counts[i]+' 个国家和地区');
   value.innerHTML=ratios[i].toFixed(1)+'<small>%</small>';
   el('covYear').textContent=years[i]+' 年　'+counts[i]+' / '+rows.length+' 个国家和地区';
   el('delta').textContent=i?(diff?(diff>0?'↑ ':'↓ ')+Math.abs(diff)+' 个':'与上年持平'):'';
   el('delta').title='相较上年的覆盖数量变化';
   el('delta').className=diff>0?'up':diff<0?'down':'';
   el('cursor').style.left=x(i)+'%';el('cursor').style.setProperty('--y',y(i)+'%');
  }
  slider.oninput=()=>show(+slider.value);
  slider.onpointermove=e=>{
   if(e.pointerType!=='mouse'||e.buttons)return;
   const r=plot.getBoundingClientRect();
   show(Math.max(0,Math.min(last,Math.round((e.clientX-r.left)*last/r.width))));
  };
  slider.onpointerleave=()=>{if(!slider.matches(':focus-visible'))show(last)};
  slider.onblur=()=>show(last);
  show(last);
 }
 sel.onchange=draw;draw();
}
return {init,page,overview,state,chart,icon}
})();
