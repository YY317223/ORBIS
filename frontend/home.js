// 主界面布局共用同一套地图、账户和时间轴状态。
var homeTick;
window.addEventListener('DOMContentLoaded',function(){
  // 先让原有工具栏挂载完成，保留原按钮的动作与键盘事件。
  requestAnimationFrame(mountHome);
});
function mountHome(){
  document.querySelector("#datainfo .di-body").appendChild(document.getElementById("foot"));
  const icons={
    insbtn:'M3 20h18M5 16v-5m6 5V6m6 10V9m-3-5h6v6',
    accbtn:'M12 12a4.2 4.2 0 1 0 0-8.4 4.2 4.2 0 0 0 0 8.4ZM4 21a8 6 0 0 1 16 0',
    uzFull:'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5',
    uzGuide:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM9 9a3 2.7 0 1 1 4.6 2.3c-1.2.7-1.6 1.3-1.6 2.3M12 17v.1',
    uzCmp:'M3 6h13m-4-4 4 4-4 4m9 8H8m4-4-4 4 4 4',
    uzSub:'M3 5h18v14H3zM3 6l9 7 9-7',
    zin:'M5 12h14M12 5v14',zout:'M5 12h14',
    auto:'M21 11A9 9 0 1 0 19 18m2-13v6h-6',
    pol:'M12 3 1 9l11 6 11-6Z M2 14l10 5 10-5',
    zreset:'M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
    info:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 11v5m0-9v.2',
    east:'M9 5l7 7-7 7',down:'M5 9l7 7 7-7',
    gain:'M3 18l7-7 4 4 7-9m-7 0h7v7',
    shrink:'M2 20v-2a6 5 0 0 1 12 0v2M11.5 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M15 10h7',
    life:'M2 12h5l3-8 4 16 3-8h5',
    duel:'M3 20h18M6 16V8h4v8m4 0V4h4v12',
    globe:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M3 12h18M12 3c5 4 5 14 0 18-5-4-5-14 0-18',
    swatch:'M3 4h18v16H3zM3 9h18M9 9v11',
    dial:'M12 2v5m0 10v5M2 12h5m10 0h5M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0'
  };
  function icon(id){return '<svg class="hIcon" viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[id]+'"/></svg>'}
  const label={uzFull:'全屏',uzGuide:'指南',uzCmp:'对比',uzSub:'订阅',zin:'放大',zout:'缩小',auto:'自转',zreset:'复位',pol:'切换卫星与洲别'};
  for(const [id,name] of Object.entries(label)){
    const b=$('#'+id);if(!b)continue;
    b.setAttribute('aria-label',name);b.dataset.tip=name;
    if(id==='pol') b.insertAdjacentHTML('afterbegin',icon(id));
    else b.innerHTML=icon(id)+'<span>'+name+'</span>';
  }
  $('#perf').dataset.tip='画质';
  $('#brand .orb').outerHTML='<svg class="emblem" viewBox="0 0 52 52" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7"><g transform="rotate(-29 26 26)"><circle cx="26" cy="26" r="17.5" stroke-width="2.4"/><ellipse cx="26" cy="26" rx="9" ry="17.5"/><ellipse cx="26" cy="26" rx="27" ry="6.7"/><path d="M10 19q16-10 32 0m-32 14q16 10 32 0" opacity=".6"/></g><circle cx="45" cy="9" r="3" fill="currentColor" stroke="none"/></svg>';
  $('#brand .tag').textContent='世界数据图集';
  $('#infoBtn').innerHTML=icon('info')+'数据说明';
  $('#insbtn .ins-ico').innerHTML=icon('insbtn');
  $('#accbtn').insertAdjacentHTML('afterbegin',icon('accbtn'));
  $('#search').insertAdjacentHTML('beforeend','<kbd>/</kbd>');
  $('#cregion .hd').innerHTML=icon('globe')+'大洲索引<small>国家和地区</small>';
  $('#start .hd b').innerHTML='探索专题';
  $('#startx').innerHTML='<svg class="hIcon" viewBox="0 0 24 24"><path d="M6 6l12 12M6 18 18 6"/></svg>';
  document.querySelectorAll('#start>button').forEach((b,i)=>{
    b.insertAdjacentHTML('afterbegin','<span class="topicIcon">'+icon(b.dataset.go)+'</span><span class="folioNo">0'+(i+1)+'</span>');
    b.insertAdjacentHTML('beforeend',icon('east'));
  });
  // 由项目内的国界环投影成大洲缩略图，避免额外下载 SVG。
  function mini(k){
    const box={AS:[26,148,-11,56],EU:[-18,69,31,73],AF:[-20,55,-36,39],SA:[-83,-32,-58,14],NA:[-169,-36,6,81],OC:[111,180,-49,0]}[k];
    const [lo,hi,s,n]=box,cos=Math.cos((s+n)*.5*RAD);
    const cv=document.createElement('canvas'),g=cv.getContext('2d');
    cv.width=192;cv.height=132;cv.setAttribute('aria-hidden','true');
    const z=Math.min(183/((hi-lo)*cos),124/(n-s));
    g.translate(96,66);
    g.beginPath();g.rect(-(hi-lo)*cos*z/2,-64,(hi-lo)*cos*z,128);g.clip();
    g.fillStyle=CONT[k].c;g.strokeStyle='#040e2690';g.lineWidth=.65;
    MEMBER[k].forEach(i=>{
      g.beginPath();
      for(const pts of RINGS[i]){
        for(let j=0;j<pts.length;j+=2){
          const x=(lonOf(pts[j])-(lo+hi)*.5)*z*cos,y=((s+n)*.5-latOf(pts[j+1]))*z;
          if(j===0)g.moveTo(x,y);else g.lineTo(x,y);
        }
        g.closePath();
      }
      g.fill('evenodd');g.stroke();
    });
    return cv;
  }
  document.querySelectorAll('#cregion-rows button').forEach((b,i)=>{
    const k=CORDER[i],c=CONT[k];
    b.style.setProperty('--mapColor',c.c);
    b.innerHTML='<span class="regionName">'+c.n+'<small>'+c.e+'</small></span><em>'+MEMBER[k].length+'</em>'+icon('east');
    b.prepend(mini(k));
  });
  const sky=$('#homeSky');
  function mountDial(){
    if(sky.firstChild)return;
    let ticks='';
    for(let i=0;i<180;i++){
      ticks+='<path transform="rotate('+2*i+')" d="M0 -484v'+(i%15===0?-13:i%5===0?-7:-3)+'" opacity="'+(i%5===0?.91:.43)+'"/>';
    }
    sky.innerHTML='<svg viewBox="-500 -500 1000 1000" fill="none" stroke="currentColor" stroke-width="1.3"><circle r="478" opacity=".32"/>'+ticks+'<g class="arcMarks"><path d="M-478 0h-21M478 0h21M0 -478v-21M0 478v21" stroke-width="3"/><path d="M-338-338a478 478 0 0 1 85-67M338 338a478 478 0 0 1-85 67" stroke-width="2"/></g><g class="meridian"><circle r="471" stroke-dasharray="1 7"/><circle r="496" opacity=".42"/><path d="M0-457l8-15-8-20-8 20zM0 457l8 15-8 20-8-20z" fill="currentColor"/></g></svg>';
  }
  const compass=$('#homeCompass');
  compass.innerHTML=icon('dial')+'<span></span>';
  const glance=$('#homeGlance');
  let lastYear=-1,lastLabel='',lastSize=0;
  function stats(){
    if(lastYear===DS.yi||homeKey!=='aurora')return;
    lastYear=DS.yi;
    const series=D.world.pop.slice(0,lastYear+1),v=D.world.gdp[lastYear];
    const low=Math.min(...series),gap=Math.max(1,Math.max(...series)-low);
    const line=series.map((n,i)=>(i?'L':'M')+(i/Math.max(1,lastYear)*200).toFixed(1)+' '+(42-38*(n-low)/gap).toFixed(1)).join('');
    glance.innerHTML='<div class="sumHead">全球人口 <span>'+YEARS[lastYear]+' 年</span></div><strong>'+fP(series[lastYear])+'</strong><svg viewBox="0 0 200 46" aria-label="全球人口趋势"><defs><linearGradient id="populationFill" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".36"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs><path d="'+line+'V46H0Z" fill="url(#populationFill)"/><path d="'+line+'" fill="none" stroke="currentColor" stroke-width="1.6"/></svg><div class="sumFoot">全球 GDP<b>'+(v==null?'—':fG(v)+' 美元')+'</b></div>';
  }
  function coord(num,a,b){return Math.abs(num).toFixed(1)+'°'+(num<0?a:b)}
  homeTick=function(){
    if(homeKey!=='orbit'){
      const size=Math.round(innerHeight/(Math.tan(21*RAD)*Math.sqrt(state.r*state.r-1)) * 1.115);
      if(lastSize!==size){sky.style.width=size+'px';sky.style.opacity=size<innerHeight*.97?'1':'0';lastSize=size}
    }
    const lon=((state.theta/RAD+180)%360+360)%360-180;
    const pos=coord(90-state.phi/RAD,'S','N')+'　'+coord(lon,'W','E');
    if(lastLabel!==pos){compass.querySelector('span').textContent=pos;lastLabel=pos}
    stats();
  };
  // 展开图例或时间轴时让横向工具栏跟随数据台上沿。
  const toolbar=$('#zoom'),dock=$('#dock');
  function alignTools(){
    if(!dock.classList.contains('ov')){
      toolbar.style.setProperty('--toolbar-y',Math.round(innerHeight-dock.getBoundingClientRect().top+10)+'px');
    }
  }
  new ResizeObserver(alignTools).observe(dock);
  window.addEventListener('resize',alignTools);
  // 常规入口使用 A 版。仅在带 ui 参数的设计预览中展示切换器。
  if(!previewOptions.has('ui')){
    $('#homeSwitcher').remove();
    homeTick();
    return;
  }
  $('#homeSwitcher').hidden=false;
  const menu=$('#homeMenu'),list=$('#homeChoices');
  list.innerHTML=Object.keys(homeThemes).map((k,i)=>'<button data-layout="'+k+'"><i></i>'+homeThemes[k]+'</button>').join('');
  function close(){list.hidden=true;menu.setAttribute('aria-expanded','false')}
  function choose(k,update){
    homeKey=k;document.documentElement.dataset.ui=k;
    if(k==='orbit') sky.replaceChildren();
    else mountDial();
    menu.innerHTML=icon('swatch')+'<span>'+homeThemes[k]+'</span>'+icon('down');
    list.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.layout===k)));
    if(update){
      previewOptions.set('ui',k);
      history.replaceState(null,'',location.pathname+'?'+previewOptions+location.hash);
      resize();alignTools();placeSubbar();fitCmp();
    }
    homeTick();close();
  }
  menu.onclick=function(){list.hidden=!list.hidden;menu.setAttribute('aria-expanded',String(!list.hidden))};
  list.onclick=e=>{const b=e.target.closest('button');if(b)choose(b.dataset.layout,true)};
  document.addEventListener('pointerdown',e=>{if(!$('#homeSwitcher').contains(e.target))close()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
  choose(homeKey,false);
}
