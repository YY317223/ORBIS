// 同一颗地球、独立的探索状态。查看历史或贸易时不改写主图的年份、对比组及分享链接。
var explore = (function(){
  const trade = __BILATERAL__;
  const past = __HISTORY__;
  // 仅扩展探索时间轴，不影响原有的排名、订阅和预测口径。
  const before=Array.from({length:Math.max(0,YEARS[0]-past.first)},(_,i)=>past.first+i);
  let years=before.concat(YEARS),lastIndex=years.length-1;
  function latest(k){
    const end=indLastIdx(k);
    return end<0?lastIndex:before.length+end;
  }
  function calendar(){
    if(years[lastIndex]===LASTY)return;
    const atEnd=xp.right===lastIndex;
    years=before.concat(YEARS);
    lastIndex=years.length-1;
    if(atEnd)xp.right=lastIndex;
  }
  const byIso = new Map(CS.filter(c=>!c.off && c.iso3 && c.clat!=null && c.clon!=null).map(c=>[c.iso3,c]));
  const countries = Array.from(byIso.values()).sort((a,b)=>a.n.localeCompare(b.n,'zh-CN'));
  const cn = byIso.get('CHN') || countries[0];
  // IMF 统计经济体与主地图的可选区域不完全相同。只补充贸易端点，不改变国界或主图排名。
  // Natural Earth 1:10m populated places, NRU uses admin_0 LABEL_X/Y.
  const tradeLocations=new Map(byIso);
  for(const [iso3,n,clon,clat] of [
    ['HKG','中国香港',114.183064,22.306927],['MAC','中国澳门',113.544375,22.189135],
    ['TWN','中国台湾',121.568333,25.035833],['GIB','直布罗陀',-5.346014,36.128342],
    ['XKX','科索沃',21.165984,42.66671],['NRU','瑙鲁',166.932644,-.520261],
    ['VAT','梵蒂冈',12.453387,41.903282]
  ]){
    if(!tradeLocations.has(iso3))tradeLocations.set(iso3,{iso3,n,clon,clat});
  }
  const economies=[...tradeLocations.values()].sort((a,b)=>a.n.localeCompare(b.n,'zh-CN'));
  const world = {n:'全球',iso3:'WLD'};
  const paths = {
    split:'M12 2v20M9 4a8.5 8.5 0 0 0 0 16M15 4a8.5 8.5 0 0 1 0 16M5 12h3m8 0h3',
    life:'M3 4v6h6M3 10a9 9 0 1 1 1 7M12 7v5l3 2',
    trade:'M3 8h17l-4-4M21 16H4l4 4',
    focus:'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5',
    close:'M6 6l12 12M6 18 18 6', down:'m6 9 6 6 6-6', play:'M7 4v16l12-8z',
    pause:'M8 5v14m8-14v14', replay:'M4 4v6h6M4 10a8.5 8.5 0 1 1 .6 6',
    grip:'M8 8l-4 4 4 4m8-8 4 4-4 4', plus:'M5 12h14M12 5v14', minus:'M5 12h14',
    reset:'M12 1v4m0 14v4M1 12h4m14 0h4M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0M12 11v2',
    sound:'M3 9v6h4l5 4V5L7 9zM16 8q4 4 0 8M19 5q7 7 0 14',
    mute:'M3 9v6h4l5 4V5L7 9zM16 10l5 5M16 15l5-5'
  };
  const ico = k=>'<svg viewBox="0 0 24 24" class="hIcon" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
  const iconButton = (id,k,name)=>'<button id="'+id+'" title="'+name+'" aria-label="'+name+'">'+ico(k)+'</button>';
  const modes = {split:'双时空地球',life:'出生那年',trade:'贸易流向'};
  const metrics = ['pc','gdp','pop','le'];
  const U = earthMat.uniforms;
  const root = document.createElement('section');
  root.id='explorer';
  root.hidden=true;
  root.setAttribute('aria-label','时空探索');
  root.innerHTML = `
    <canvas id="xp-arcs" aria-hidden="true"></canvas>
    <header><nav aria-label="探索模式">${Object.keys(modes).map(k=>'<button data-xmode="'+k+'">'+ico(k)+modes[k]+'</button>').join('')}</nav>
      <div class="xp-actions">${iconButton('xp-focus','focus','专注模式 (H)')}${iconButton('xp-close','close','退出探索 (Esc)')}</div>
    </header>
    <aside>
      <div id="xp-kicker"></div>
      <label class="xp-name"><span id="xp-name"></span>${ico('down')}<select id="xp-place" aria-label="选择国家或地区"></select></label>
      <div id="xp-detail"></div>
      <div id="xp-notes"></div>
    </aside>
    <div id="xp-curtain" role="slider" aria-label="左右拖动对照年份" aria-valuemin="0" aria-valuemax="100" tabindex="0"><i>${ico('grip')}</i></div>
    <div id="xp-zoom">${iconButton('xp-motion','pause','暂停流向动画')}${iconButton('xp-more','plus','放大')}${iconButton('xp-less','minus','缩小')}${iconButton('xp-reset','reset','回到所选地区')}</div>
    <footer id="xp-deck"></footer>
    <div id="xp-source"></div>
    <button id="xp-restore" title="退出专注模式 (H)">${ico('focus')}<span>退出专注</span></button>`;
  document.body.appendChild(root);
  const el = id=>root.querySelector('#xp-'+id);
  const arcs = el('arcs'), ctx = arcs.getContext('2d');
  const small = matchMedia('(max-width: 760px) and (orientation: portrait), (max-width: 580px)');
  const xp = {
    mode:'',focus:false,selected:cn,birthPlace:world,metric:'pc',left:before.length,right:lastIndex,ratio:.5,
    birth:Math.max(0,years.indexOf(2005)),year:0,playing:false,lastStep:0,
    dir:'out',chosen:null,routes:[],saved:null,centerX:0,centerY:0,fit:0
  };
  let layers=[], needsLayout=false, rulerDirty=true,lastPaint=0, lastRadius=0;
  const current = ()=>xp.mode==='life'?xp.birthPlace:xp.selected;
  const rec = c=>c===world ? (D.world||{}) : c;
  const value = (c,k,i)=>{
    const v=i<before.length ? past.countries[c.iso3]?.[k]?.[i] : rec(c)[k]?.[i-before.length];
    return Number.isFinite(v)?v:null;
  };
  function format(k,v){
    if(v==null) return '暂无数据';
    if(k==='le') return v.toFixed(1)+' 岁';
    if(k==='pop') return fP(v)+'人';
    if(k==='gdp') return fG(v)+'美元';
    return Math.round(v).toLocaleString('zh-CN')+' 美元';
  }
  function change(k,a,b){
    if(a==null||b==null||!a) return '缺少可比数据';
    const delta=k==='le'?b-a:100*(b/a-1);
    const digits=Math.abs(delta)<.1 && delta!==0 ? 2:1;
    return (delta>0?'+':'')+delta.toFixed(digits)+(k==='le'?' 岁':'%');
  }
  function layer(idx){
    if(!layers[idx]){
      const cv=document.createElement('canvas');
      cv.width=small.matches?1536:2304;cv.height=cv.width/2;
      const tex=new THREE.CanvasTexture(cv);
      tex.wrapS=THREE.RepeatWrapping;
      tex.anisotropy=polTex.anisotropy;
      layers[idx]={ctx:cv.getContext('2d'),tex};
    }
    return layers[idx];
  }
  function colorLayer(idx,colors){
    const map=layer(idx);
    paintRegions(map.ctx,colors);
    map.tex.needsUpdate=true;
    return map.tex;
  }
  function metricLayer(idx,k,i){
    const key=k+':'+i, map=layer(idx);
    if(map.key!==key){
      colorLayer(idx,CS.map(c=>{
        const t=tOf(value(c,k,i),k);
        return t==null?'#4b5867':rampAt(t,false);
      }));
      map.key=key;
    }
    return map.tex;
  }
  function paint(){
    if(xp.mode==='focus')return;
    const dual=xp.mode==='split';
    polVisible.value=1;
    U.atlasMode.value=xp.mode==='trade'?2:1;
    if(xp.mode==='trade'){
      const partners=new Set(xp.chosen?[xp.chosen]:xp.routes.map(r=>r.other));
      U.regions.value=colorLayer(0,CS.map(c=>{
        if(c===xp.selected)return xp.dir==='out'?'#146b7a':'#854f30';
        if(partners.has(c)) return xp.chosen===c?'#617a99':'#335372';
        return '#18354f';
      }));
      layers[0].key=null;
    }else{
      U.regions.value=dual?metricLayer(0,xp.metric,xp.right):metricLayer(0,'pop',xp.year);
      if(dual) U.pastRegions.value=metricLayer(1,xp.metric,xp.left);
    }
    U.curtain.value=0;
    rulerDirty=true;
    markDirty();
  }
  function yearSelect(id,low,high,i,name){
    return '<label class="xp-date"><small>'+name+'</small><span>'+years[i]+ico('down')+'</span><select id="xp-'+id+'" aria-label="'+name+'">'+
      years.map((y,j)=>j<low||j>high?'':'<option value="'+j+'"'+(j===i?' selected':'')+'>'+y+' 年</option>').join('')+'</select></label>';
  }
  function picker(){
    const c=current(), list=xp.mode==='life'?[world,...countries]:xp.mode==='trade'?economies:countries;
    el('place').innerHTML=list.map(o=>'<option value="'+esc(o.iso3)+'"'+(c===o?' selected':'')+'>'+esc(o.n)+' '+esc(o.iso3)+'</option>').join('');
    el('name').innerHTML=studioCountry(c);
    el('kicker').textContent= xp.mode==='life'?'人生刻度  /  '+years[xp.birth]+' — '+LASTY:
      xp.mode==='trade'?trade.year+'  /  货物贸易':'时间对照  /  '+xp.selected.iso3;
  }
  function trend(c,k,start,end){
    const pts=years.map((_,j)=>value(c,k,j)), data=pts.filter(v=>v!=null);
    if(!data.length) return '';
    const min=Math.min(...data),max=Math.max(...data);
    const x=j=>5+246*j/Math.max(lastIndex,1), y=v=>64-54*(v-min)/Math.max(1e-8,max-min);
    let d='', marks='';
    pts.forEach((v,j)=>{
      if(v==null)return;
      d+=(pts[j-1]==null?'M':'L')+x(j).toFixed(1)+' '+y(v).toFixed(1);
      if(j===start||j===end) marks+='<circle cx="'+x(j)+'" cy="'+y(v)+'" r="4" fill="'+(j===start?'#77d7f6':'#ffcd88')+'" stroke="#0c1e33" stroke-width="2"/>';
    });
    return `<svg class="xp-spark" viewBox="0 0 256 74" role="img" aria-label="${IND[k].n}历年趋势">
      <path d="M5 10H251M5 37H251M5 64H251" stroke="#92aec633" stroke-dasharray="3 4"/>
      <rect x="${x(start)}" width="${x(end)-x(start)}" y="5" height="64" fill="#72c5ff10"/>
      <path d="${d}" stroke="#89b5e7" fill="none" stroke-width="1.8" stroke-linejoin="round"/>${marks}</svg>`;
  }
  function splitPanel(){
    const {metric:k,selected:c,left:a,right:b}=xp;
    const v=value(c,k,a), w=value(c,k,b), peak=latest(k);
    el('detail').innerHTML=`
      <div class="xp-summary"><span>${IND[k].n}</span><b>${change(k,v,w)}</b></div>
      ${trend(c,k,a,b)}
      <div class="xp-values"><div><span>${years[a]}</span><b>${format(k,v)}</b></div>
      <div><span>${years[b]}</span><b>${format(k,w)}</b></div></div>`;
    const ceiling=peak>0?peak:lastIndex;
    const metric=IND[k], bounds=metric.log?metric.log.map(n=>Math.pow(10,n)):metric.lin;
    el('deck').innerHTML=`
      <div class="xp-compare">
        ${yearSelect('left',0,b-1,a,'左侧年份')}
        <div class="xp-metrics">${metrics.map(m=>'<button data-m="'+m+'" aria-pressed="'+(k===m)+'">'+IND[m].n+'</button>').join('')}</div>
        ${yearSelect('right',a+1,ceiling,b,'右侧年份')}
      </div>
      <div class="xp-gradient"><span>${format(k,bounds[0])}</span><i style="background:linear-gradient(90deg,${RAMP.map(([x,col])=>col+' '+(100*x)+'%').join(',')})"></i><span>${format(k,bounds[1])}</span><small>灰色 · 缺测</small></div>`;
    el('notes').textContent='拖动中线对照两年 · 点选地球查看数值';
    el('source').textContent='世界银行 WDI · 现代国界 · '+(k==='pc'||k==='gdp'?'现价美元 · ':'')+(metric.log?'对数色阶':'线性色阶')+(ceiling<lastIndex?' · 数据覆盖至 '+years[ceiling]+' 年':'');
  }
  function boundDates(){
    const end=latest(xp.metric);
    xp.right=clamp(xp.right,1,end>0?end:lastIndex);
    xp.left=clamp(xp.left,0,xp.right-1);
    xp.birth=clamp(xp.birth,0,Math.max(lastIndex-1,0));
    xp.year=clamp(xp.year,xp.birth,lastIndex);
  }
  function ruler(){
    if(xp.mode!=='split')return;
    const radius=innerHeight/(2*Math.tan(21*RAD)*Math.sqrt(state.r*state.r-1));
    const lo=Math.max(20,xp.centerX-radius),hi=Math.min(innerWidth-20,xp.centerX+radius);
    const x=lo+xp.ratio*(hi-lo);
    if(rulerDirty||lastRadius!==radius){
      const bar=el('curtain');
      bar.style.left=x+'px';
      bar.style.top=xp.centerY+'px';
      bar.style.height=Math.min(2*radius+38,2*Math.min(xp.centerY-40,innerHeight-xp.centerY-45))+'px';
      bar.setAttribute('aria-valuenow',Math.round(100*xp.ratio));
      xp.lo=lo;xp.hi=hi;
      lastRadius=radius;rulerDirty=false;
    }
    U.curtain.value=x*renderer.domElement.width/innerWidth;
  }
  function moveDivider(event){
    xp.ratio=clamp((event.clientX-xp.lo)/Math.max(1,xp.hi-xp.lo),0,1);
    rulerDirty=true;markDirty();
  }
  const handle=el('curtain');
  handle.onpointerdown=e=>{handle.setPointerCapture(e.pointerId);moveDivider(e);};
  handle.onpointermove=e=>{if(handle.hasPointerCapture(e.pointerId))moveDivider(e);};
  handle.ondblclick=()=>{xp.ratio=.5;rulerDirty=true;markDirty();};
  handle.onkeydown=e=>{
    const ratio={Home:0,End:1,ArrowLeft:xp.ratio-.025,ArrowRight:xp.ratio+.025}[e.key];
    if(ratio!=null){e.preventDefault();xp.ratio=clamp(ratio,0,1);rulerDirty=true;ruler();markDirty();}
  };
  // 只在明确开启声音后合成轻柔的和弦。切换视图、暂停或隐藏页面时淡出。
  let audio, sound=false, voice;
  function hush(){
    if(!voice)return;
    voice.gain.setTargetAtTime(0,audio.currentTime,.06);
    const old=voice;setTimeout(()=>old.disconnect(),600);voice=null;
  }
  function chime(){
    if(!sound||!audio||!xp.playing||document.hidden)return;
    if(!voice){voice=audio.createGain();voice.gain.value=.033;voice.connect(audio.destination);}
    const seq=[0,7,12,16,14,7,4,9,12,19,16,7];
    const offset=(xp.year-xp.birth)%seq.length,now=audio.currentTime;
    [seq[offset],offset%4===0?-12:null].forEach(n=>{
      if(n==null)return;
      const osc=audio.createOscillator(),vol=audio.createGain();
      osc.frequency.value=220*Math.pow(2,n/12);
      vol.gain.setValueAtTime(.0001,now);
      vol.gain.exponentialRampToValueAtTime(.65,now+.14);
      vol.gain.exponentialRampToValueAtTime(.0001,now+3.5);
      osc.connect(vol);vol.connect(voice);osc.start(now);osc.stop(now+3.6);
    });
  }
  function updatePlay(){
    const btn=el('play');
    if(!btn)return;
    const done=xp.year===lastIndex;
    btn.setAttribute('aria-label',xp.playing?'暂停回放':done?'重新回放':'播放回放');
    btn.innerHTML=ico(xp.playing?'pause':done?'replay':'play')+(xp.playing?'暂停':done?'再看一次':xp.year===xp.birth?'开始回放':'继续');
  }
  function pause(){
    xp.playing=false;hush();updatePlay();
  }
  function lifeStats(){
    const i=xp.year,c=xp.birthPlace,y=years[i],elapsed=y-years[xp.birth];
    const base=value(c,'pop',xp.birth),pop=value(c,'pop',i);
    const diff=base&&pop?pop-base:0;
    const phrase=elapsed===0?'这一年，你来到了这个世界。':diff?
      '这 '+elapsed+' 年，'+c.n+'人口'+(diff>0?'增加':'减少')+'了 '+fP(Math.abs(diff))+' 人':
      '从你出生那年起，已过去 '+elapsed+' 年';
    const rows=['pop','gdp','le'].map(k=>{
      let at=i;
      while(at>xp.birth && value(c,k,at)==null)at--;
      const v=value(c,k,at),a=value(c,k,xp.birth);
      const year=v!=null&&at!==i?' · '+years[at]:'';
      const detail=v==null?'该年缺测':i===xp.birth?'':at===xp.birth?'仅起点有值':change(k,a,v);
      return '<div><span>'+IND[k].n+year+'</span><b>'+format(k,v)+'</b><small>'+detail+'</small></div>';
    }).join('');
    el('detail').innerHTML='<div class="xp-epoch">'+y+'</div><p>'+esc(phrase)+'</p><div class="xp-life-stats">'+rows+'</div>';
    el('scrub').value=i;
    el('scrub').setAttribute('aria-valuetext',y+' 年');
    el('scrub').style.setProperty('--pct',100*(i-xp.birth)/Math.max(1,lastIndex-xp.birth)+'%');
    el('current').textContent=y;
    updatePlay();
  }
  function lifePanel(){
    el('deck').innerHTML=`
      <div class="xp-player">
        ${yearSelect('birth',0,Math.max(0,lastIndex-1),xp.birth,'出生年份')}
        <button id="xp-play"></button>
        <div class="xp-time"><span><b id="xp-current"></b><small>${LASTY}</small></span>
        <input id="xp-scrub" type="range" aria-label="回放年份" min="${xp.birth}" max="${lastIndex}" step="1"></div>
        ${iconButton('xp-audio',sound?'sound':'mute','回放配乐')}</div>`;
    el('notes').textContent='与出生年份相比 · 点选地球切换国家';
    el('source').textContent='世界银行 WDI · 按人口着色 · 现价美元 · 现代国界';
    el('audio').setAttribute('aria-pressed',sound);
    el('audio').onclick=()=>{
      const AC=window.AudioContext||window.webkitAudioContext;
      if(!AC){toast('浏览器不支持配乐');return;}
      if(!audio)audio=new AC();
      audio.resume().catch(()=>{});
      sound=!sound;
      el('audio').setAttribute('aria-pressed',sound);
      el('audio').innerHTML=ico(sound?'sound':'mute');
      if(!sound)hush();else chime();
    };
    el('play').onclick=()=>{
      if(xp.playing){pause();return;}
      if(xp.year===lastIndex){xp.year=xp.birth;paint();}
      xp.playing=true;xp.started=xp.lastStep=performance.now();lifeStats();chime();
    };
    el('scrub').oninput=e=>{pause();xp.year=+e.target.value;lifeStats();paint();};
    lifeStats();
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&xp.playing)pause();});
  // 货物交换按有向出口记录索引。反向查询是伙伴出口镜像，不混用进口 CIF。
  const outbound=new Map(),inbound=new Map();
  function addPair(index,src,dst,usd){
    if(!index.has(src))index.set(src,[]);
    index.get(src).push({other:dst,usd});
  }
  for(const [from,to,usd] of trade.rows){
    const a=tradeLocations.get(from), b=tradeLocations.get(to);
    if(!a||!b||a===b||!Number.isFinite(usd)||usd<=0)continue;
    addPair(outbound,a,b,usd);addPair(inbound,b,a,usd);
  }
  for(const map of [outbound,inbound])for(const list of map.values())list.sort((a,b)=>b.usd-a.usd);
  function money(v){
    const [unit,div]=v>=1e12?['万亿',1e12]:v>=1e8?['亿',1e8]:v>=1e4?['万',1e4]:['',1];
    return (v/div).toLocaleString('zh-CN',{maximumFractionDigits:2})+unit;
  }
  function route(a,b){
    const start=llv(a.clat,a.clon,1), end=llv(b.clat,b.clon,1);
    const axis=new THREE.Vector3().crossVectors(start,end);
    if(axis.lengthSq()<1e-10)axis.crossVectors(start,new THREE.Vector3(0,1,0));
    axis.normalize();
    const angle=start.angleTo(end), height=Math.min(.085,.088*angle);
    // 沿大圆略向侧面弯曲，避免以起点为视角中心时所有线条退化为直线。
    const bend=Math.min(.20,.17*angle);
    const pts=[];
    for(let j=0;j<=100;j++){
      const t=j/100;
      const arc=Math.sin(t*Math.PI);
      pts.push(start.clone().applyAxisAngle(axis,t*angle).addScaledVector(axis,bend*arc)
        .normalize().multiplyScalar(1.003+height*arc));
    }
    return pts;
  }
  // 动画时间只在贸易视图中累积。暂停时可继续转动地球、查看单条流向。
  const flow={running:previewOptions.get('flow')==='play'||!reducedMotion.matches,elapsed:0,last:0,hover:null};
  document.addEventListener('visibilitychange',()=>{flow.last=0;});
  function updateMotion(){
    const button=el('motion');
    const title=flow.running?'暂停流向动画':'播放流向动画';
    button.title=title;
    button.setAttribute('aria-label',title);
    button.innerHTML=ico(flow.running?'pause':'play');
    button.disabled=!xp.routes.length;
    flow.last=0;
    markDirty();
  }
  el('motion').onclick=()=>{flow.running=!flow.running;updateMotion();};
  reducedMotion.addEventListener('change',()=>{
    flow.running=!reducedMotion.matches;
    flow.elapsed=0;
    if(xp.mode==='trade')updateMotion();
  });
  function tradePanel(){
    const out=xp.dir==='out',index=out?outbound:inbound;
    const all=index.get(xp.selected)||[],top=all.slice(0,6);
    // 切换方向时保留原伙伴，即便另一方向排在前六之外或没有记录。
    const rank=xp.chosen?all.findIndex(r=>r.other===xp.chosen):-1;
    if(xp.chosen&&(rank<0||rank>=top.length))top.push(all[rank]||{other:xp.chosen,usd:null});
    const peak=top[0]?.usd||1;
    xp.routes=top.filter(r=>r.usd&&(!xp.chosen||xp.chosen===r.other)).map(r=>{
      const pts=route(xp.selected,r.other);
      const duration=1650+625*pts[0].distanceTo(pts.at(-1))+(xp.chosen?520:0);
      return {...r,pts:out?pts:pts.reverse(),weight:Math.sqrt(r.usd/peak),duration};
    });
    flow.hover=null;
    flow.elapsed=0;
    updateMotion();
    root.dataset.flow=xp.dir;
    el('detail').innerHTML=`
      <div class="xp-summary"><span>${out?'主要出口去向':'主要进口来源'}</span><small>现价美元</small></div>
      <div class="xp-partners">${top.map(({other:c,usd},i)=>`
        <button data-pair="${esc(c.iso3)}" aria-pressed="${xp.chosen===c}" title="${esc(c.n)} · ${usd?usd.toLocaleString('zh-CN')+' 美元':'暂无记录'}">
          <em>${!usd?'—':i<6?i+1:rank+1}</em>${studioCountry(c)}<b>${usd?money(usd):'暂无记录'}</b>
          <i style="width:${usd?Math.max(1,100*usd/peak):0}%"></i></button>`).join('')}
      ${top.length?'':'<p>该地区暂无可用的双边记录。请换一个国家或方向。</p>'}</div>`;
    el('deck').innerHTML=`
      <div class="xp-flow-switch"><button data-dir="out" aria-pressed="${out}">出口去向</button><button data-dir="in" aria-pressed="${!out}">进口来源</button></div>
      <div class="xp-route"><span>${esc(out?xp.selected.n:xp.chosen?.n||'贸易伙伴')}</span><i></i><span>${esc(out?xp.chosen?.n||'贸易伙伴':xp.selected.n)}</span></div>
      <button id="xp-all" ${xp.chosen?'':'disabled'}>全部流向</button>`;
    el('notes').textContent=xp.chosen?(rank<0?'该方向暂无记录，可切换方向':'切换进出口可查看反向贸易'):'线宽表示金额 · 点伙伴看单线';
    el('source').innerHTML='<a href="'+esc(trade.url)+'" target="_blank" rel="noopener noreferrer">'+esc(trade.source)+' ↗</a> · '+trade.year+' 年 · '+(out?'出口离岸价':'进口按伙伴出口估算')+' · 流向示意';
    el('source').title=trade.note;
  }
  function highlightPartner(c){
    if(xp.mode!=='trade'||xp.chosen||flow.hover===c)return;
    flow.hover=c;
    const labels=el('deck').querySelectorAll('.xp-route span');
    labels[xp.dir==='out'?1:0].textContent=c?.n||'贸易伙伴';
    markDirty();
  }
  const detail=el('detail');
  detail.addEventListener('pointerover',e=>{
    if(e.pointerType==='mouse')highlightPartner(tradeLocations.get(e.target.closest('[data-pair]')?.dataset.pair));
  });
  detail.addEventListener('pointerleave',()=>highlightPartner(null));
  detail.addEventListener('focusin',e=>{
    if(e.target.matches('[data-pair]:focus-visible'))highlightPartner(tradeLocations.get(e.target.dataset.pair));
  });
  detail.addEventListener('focusout',()=>highlightPartner(null));
  // 逐点投影并做地球遮挡测试。弧线可越过球缘，不透过地球显示背面的点。
  const viewPoint=new THREE.Vector3(),ray=new THREE.Vector3();
  function project(p){
    ray.subVectors(p,camera.position);
    const t=clamp(-camera.position.dot(ray)/ray.lengthSq(),0,1);
    if(viewPoint.copy(camera.position).addScaledVector(ray,t).lengthSq()<.9999)return null;
    viewPoint.copy(p).project(camera);
    if(viewPoint.z>1||viewPoint.z< -1)return null;
    return [(1+viewPoint.x)*innerWidth/2,(1-viewPoint.y)*innerHeight/2];
  }
  function dot(pos,r,fill){
    if(!pos)return;
    ctx.beginPath();ctx.arc(pos[0],pos[1],r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();
  }
  // 以投影后的弧长插值，速度不会随采样间距跳变。地平线两侧分段，绝不跨过被遮挡的弧段。
  function projectRoute(pts){
    const runs=[];
    let line=null;
    for(const p of pts){
      const xy=project(p);
      if(!xy){line=null;continue;}
      if(!line){line=[];runs.push(line);}
      const prev=line.at(-1),[x,y]=xy;
      const s=prev?prev.s+Math.hypot(x-prev.x,y-prev.y):0;
      if(!prev||s>prev.s)line.push({x,y,s});
    }
    return runs;
  }
  function sample(line,s){
    if(s<=0)return line[0];
    if(s>=line.at(-1).s)return line.at(-1);
    let lo=0,hi=line.length-1;
    while(hi-lo>1){
      const mid=(lo+hi)>>1;
      if(line[mid].s<s)lo=mid;else hi=mid;
    }
    const a=line[lo],b=line[hi],f=(s-a.s)/(b.s-a.s);
    return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,s};
  }
  function trace(line,a,b){
    ctx.beginPath();ctx.moveTo(a.x,a.y);
    for(const p of line)if(p.s>a.s&&p.s<b.s)ctx.lineTo(p.x,p.y);
    ctx.lineTo(b.x,b.y);
  }
  function stroke(width,color){
    ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
  }
  function beam(a,b,colors){
    const grad=ctx.createLinearGradient(a.x,a.y,b.x,b.y);
    colors.forEach((c,i)=>grad.addColorStop(i/(colors.length-1),c));
    return grad;
  }
  function arrow(line,tip,size,color){
    const back=sample(line,tip.s-size*.55);
    ctx.save();
    ctx.translate(tip.x,tip.y);
    ctx.rotate(Math.atan2(tip.y-back.y,tip.x-back.x));
    ctx.scale(size,size);
    ctx.beginPath();
    ctx.moveTo(0,0);ctx.lineTo(-1,.42);ctx.lineTo(-.76,0);ctx.lineTo(-1,-.42);ctx.closePath();
    stroke(1.6/size,'#062035bb');
    ctx.fillStyle=beam({x:-1,y:0},{x:0,y:0},[color,'#ffffff','#ffffff']);
    ctx.fill();ctx.restore();
  }
  function drawFlow(line,width,color,phase,atStart,atEnd){
    const a=line[0],b=line.at(-1),len=b.s;
    if(len<2)return;
    const faded=!(atStart&&atEnd);
    const tint=alpha=>faded?beam(a,b,[color+(atStart?alpha:'00'),color+alpha,color+(atEnd?alpha:'00')]):color+alpha;
    // 底线先交代路线，初次进入时由箭头逐步描亮。后续循环保留整条线。
    trace(line,a,b);
    stroke(width+4,tint('1c'));stroke(width+1.6,'#01192946');stroke(width,tint('6c'));
    if(phase<0||len<10)return;
    const t=phase%1.19,progress=Math.min(t,1),pos=progress*len;
    const head=sample(line,pos);
    if(phase<1)trace(line,a,head);
    stroke(width,tint('a8'));
    if(pos>1&&t<1){
      const size=Math.min(len*.27,(small.matches?7.5:10)+width*1.5);
      const tail=sample(line,pos-Math.min(len*.44,xp.chosen?164:95));
      ctx.save();
      ctx.globalAlpha*=clamp(Math.min(pos,len-pos)/Math.min(size,len*.17),0,1);
      trace(line,tail,head);
      stroke(width+6,beam(tail,head,[color+'00',color+'32',color+'85']));
      stroke(width+1,beam(tail,head,[color+'00',color,'#ffffff']));
      arrow(line,head,size,color);
      ctx.restore();
    }
    if(atEnd&&t>.94){
      const ripple=(t-.94)/.25;
      ctx.save();ctx.globalAlpha*=(1-ripple)*.96;
      ctx.beginPath();ctx.arc(b.x,b.y,5+14*ripple,0,Math.PI*2);stroke(1.6,color);
      ctx.restore();
    }
  }
  function drawRoutes(now,reproject){
    const w=innerWidth,h=innerHeight,out=xp.dir==='out';
    if(flow.running&&flow.last)flow.elapsed+=now-flow.last;
    flow.last=now;
    camera.updateMatrixWorld();
    ctx.clearRect(0,0,w,h);
    ctx.lineCap='round';ctx.lineJoin='round';
    const color=out?'#63edff':'#ffc57d',captions=[],labels=[],occupied=[];
    const home=project(llv(xp.selected.clat,xp.selected.clon,1.003));
    if(home)labels.push([home,xp.selected.n,true]);
    xp.routes.forEach((r,i)=>{
      const {pts,other,usd,weight,duration}=r;
      if(reproject||!r.runs)r.runs=projectRoute(pts);
      const far=project(out?pts.at(-1):pts[0]);
      const muted=flow.hover&&flow.hover!==other;
      const width=(.85+2.6*weight+(xp.chosen||flow.hover===other ? .8:0))*(small.matches ? .78:1);
      let phase=(flow.elapsed-120-i*115)/duration;
      // 初始静态视图或正好在两轮之间暂停时，仍给出清晰的方向。
      if(!flow.running&&(phase%1.19<.1||phase%1.19>.92))phase=1.19+.58;
      ctx.globalAlpha=muted ? .15:1;
      for(const line of r.runs){
        const start=out?home:far,end=out?far:home;
        drawFlow(line,width,color,phase,start&&line===r.runs[0],end&&line===r.runs.at(-1));
        if(!muted)for(let j=0;j<line.length;j+=3)occupied.push(line[j]);
      }
      ctx.globalAlpha=1;
      if(muted)return;
      if(far){
        const amount=xp.chosen||flow.hover===other?' · '+money(usd)+'美元':'';
        labels.push([far,other.n+amount,false]);
      }else if(home&&r.runs.length){
        const line=out?r.runs[0]:r.runs.at(-1),len=line.at(-1).s;
        if(len>24){
          const p=sample(line,(out ? .86:.14)*len);
          labels.push([[p.x,p.y],(out?'往 ':'来自 ')+other.n,false,true]);
        }
      }
    });
    ctx.textBaseline='middle';ctx.font='600 '+(small.matches?11:13)+'px "Microsoft YaHei",sans-serif';
    const {top,bottom,left}=xp.labelBounds;
    for(const [p,name,source,behind] of labels){
      const r=source?5:3;
      if(!behind){dot(p,r+6,color+'40');dot(p,r+2,'#0b253d');dot(p,r,source?'#fff':color);}
      const tw=ctx.measureText(name).width+16;
      // 优先选择不挡箭头、不压住其他地名的位置。
      let best=null,cost=Infinity;
      for(const [start,y] of [[p[0]-tw/2,p[1]-38],[p[0]+11,p[1]-11],[p[0]-tw-11,p[1]-11],[p[0]-tw/2,p[1]+12]]){
        const x=clamp(start,left+4,w-tw-4);
        if(Math.abs(start-x)>tw*.6||y<top||y+23>bottom||captions.some(([a,b,l])=>a<x+tw+3&&a+l>x-3&&b<y+26&&b>y-26))continue;
        if(small.matches&&!xp.focus&&y<top+36&&x+tw>w-50)continue;
        let n=0;
        for(const q of occupied)if(q.x>x-6&&q.x<x+tw+6&&q.y>y-6&&q.y<y+29)n++;
        if(n<cost){best=[x,y,tw];cost=n;}
        if(!cost)break;
      }
      if(!best)continue;
      captions.push(best);
      const [x,y]=best;
      ctx.fillStyle='#051426e8';ctx.beginPath();
      if(ctx.roundRect)ctx.roundRect(x,y,tw,23,6);else ctx.rect(x,y,tw,23);
      ctx.fill();ctx.fillStyle=source?'#ffffff':color;ctx.fillText(name,x+8,y+12);
    }
  }
  function layout(){
    if(!xp.mode)return;
    const w=innerWidth,h=innerHeight;
    const solo=xp.mode==='focus'||xp.focus;
    const phone=small.matches;
    const sidebar=root.querySelector('aside').getBoundingClientRect();
    const deck=el('deck').getBoundingClientRect();
    const left=solo||phone?0:sidebar.right+6;
    const top=solo?0:root.querySelector('header').getBoundingClientRect().bottom+10;
    const bottom=solo?h:phone?sidebar.top:deck.top-10;
    xp.labelBounds={top,bottom,left};
    xp.centerX=Math.round((left+w-(solo||phone?0:44))/2);
    xp.centerY=Math.round((top+bottom)/2);
    const diameter=Math.max(110,Math.min((bottom-top)*(xp.mode==='trade' ? .86:.93),(w-left)*(solo ? .86:phone ? .88:.87)));
    xp.diameter=diameter;
    xp.fit=clamp(Math.hypot(1,h/(Math.tan(21*RAD)*diameter)),2.4,12);
    if(!solo){
      camera.setViewOffset(w,h,Math.round(w/2-xp.centerX),Math.round(h/2-xp.centerY),w,h);
      if(state.anim)state.anim.to.r=targetRadius();
      else state.r=targetRadius();
    }else camera.clearViewOffset();
    root.style.setProperty('--xp-mid',xp.centerX+'px');
    root.style.setProperty('--xp-axis',xp.centerY+'px');
    if(xp.mode==='trade'){
      const factor=Math.min(devicePixelRatio||1,2);
      arcs.width=Math.round(w*factor);arcs.height=Math.round(h*factor);
      ctx.setTransform(factor,0,0,factor,0,0);
    }
    rulerDirty=true;needsLayout=false;markDirty();
  }
  function targetRadius(){
    if(xp.mode!=='trade'||!xp.chosen)return xp.fit;
    // 短途伙伴之间适度拉近镜头，给箭头留出可辨认的行程。
    const a=xp.selected,b=xp.chosen;
    const angle=llv(a.clat,a.clon,1).angleTo(llv(b.clat,b.clon,1))/2;
    const r=Math.cos(angle)+Math.sin(angle)*innerHeight/(Math.tan(21*RAD)*xp.diameter*.52);
    return clamp(r,1.65,xp.fit);
  }
  function center(instant){
    let c=current(),lon=c===world?START.lon:c.clon,lat=c===world?START.lat:c.clat;
    if(xp.mode==='trade' && xp.chosen){
      const other=xp.chosen;
      const mid=llv(lat,lon,1).add(llv(other.clat,other.clon,1)).normalize();
      lon=Math.atan2(-mid.z,mid.x)/RAD;lat=Math.asin(clamp(mid.y,-1,1))/RAD;
    }
    flyTo(lon,lat,targetRadius(),instant||reducedMotion.matches?1:1060);
  }
  function refresh(){
    if(!xp.mode||xp.mode==='focus')return;
    calendar();boundDates();
    picker();
    if(xp.mode==='split')splitPanel();
    if(xp.mode==='life')lifePanel();
    if(xp.mode==='trade')tradePanel();
    layers.forEach(l=>l.key=null);
    paint();
    needsLayout=true;
  }
  function selectCountry(c){
    if(!c||c.off||xp.mode==='focus')return;
    if(xp.mode==='life')xp.birthPlace=c;
    else xp.selected=c;
    xp.chosen=null;
    if(xp.mode==='split'){xp.ratio=.5;rulerDirty=true;}
    picker();
    if(xp.mode==='life')lifeStats();
    if(xp.mode==='trade'){tradePanel();paint();needsLayout=true;}
    if(xp.mode==='split')splitPanel();
    center(false);
  }
  function open(mode){
    if(CV.open||(!modes[mode]&&mode!=='focus'))return;
    if(!xp.mode){
      const view=state.anim?.to||state;
      xp.saved={home:Math.abs(view.r-START.r)<.01,r:view.r,theta:view.theta,phi:view.phi,auto:state.autoOn,links:LINK.group.visible,play:DS.play};
      stopPlay();hideHover();setHoverContinent(null);
      $('#accpanel').classList.remove('on');
      sugg.classList.remove('on');
      state.autoOn=mode==='focus'&&state.autoOn;
      LINK.group.visible=false;
      state.anim=null;state.vT=state.vP=0;
      document.body.classList.add('exploring');
      root.hidden=false;
    }
    pause();
    xp.mode=mode;
    xp.focus=mode==='focus';
    root.classList.toggle('is-quiet',xp.focus);
    root.dataset.mode=mode;
    root.querySelectorAll('[data-xmode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.xmode===mode));
    if(mode==='focus'){
      el('restore').focus({preventScroll:true});
      return;
    }
    if(mode==='life')xp.year=xp.birth;
    if(mode==='trade')xp.chosen=null;
    if(mode==='split'&&!byIso.has(xp.selected.iso3))xp.selected=cn;
    xp.ratio=.5;
    refresh();layout();center(false);
    root.querySelector('[data-xmode="'+mode+'"]').focus({preventScroll:true});
  }
  function close(){
    if(!xp.mode)return;
    pause();
    const saved=xp.saved;
    if(xp.mode!=='focus'){
      state.theta=saved.theta;state.phi=saved.phi;state.r=saved.home?START.r:saved.r;
    }
    state.autoOn=saved.auto;state.anim=null;state.vT=state.vP=0;state.last=performance.now();
    LINK.group.visible=saved.links;
    camera.clearViewOffset();
    U.curtain.value=0;U.atlasMode.value=0;
    U.regions.value=polTex;U.pastRegions.value=polTex;
    layers.forEach(l=>l.tex.dispose());layers=[];
    arcs.width=arcs.height=1;
    root.hidden=true;
    document.body.classList.remove('exploring');
    xp.mode='';xp.focus=false;xp.chosen=null;xp.routes=[];
    setPolVis();
    if(saved.play&&!DS.play)togglePlay();
    $('#exploreBtn').focus({preventScroll:true});
  }
  function quiet(){
    if(!xp.mode){open('focus');return;}
    if(xp.mode==='focus'){close();return;}
    xp.focus=!xp.focus;
    root.classList.toggle('is-quiet',xp.focus);
    layout();
    if(xp.focus)state.r=targetRadius();
    (xp.focus?el('restore'):el('focus')).focus({preventScroll:true});
  }
  function drift(now,dt){
    // 仅全球回放时缓慢西移，手动拖动或滚轮操作立即接管镜头。
    if(!xp.playing||xp.birthPlace!==world||state.last>xp.started||reducedMotion.matches)return false;
    const ease=clamp((now-xp.started)/1200,0,1);
    state.theta-=dt*.06*ease*ease*(3-2*ease);
    return true;
  }
  function tick(now,moving){
    if(xp.mode==='focus')return;
    if(needsLayout)layout();
    if(xp.mode==='split')ruler();
    if(xp.mode==='life'&&xp.playing && now-xp.lastStep>clamp(15600/Math.max(1,lastIndex-xp.birth),510,1650)){
      xp.lastStep=now;
      xp.year=Math.min(lastIndex,xp.year+1);
      lifeStats();paint();chime();
      if(xp.year>=lastIndex){xp.playing=false;updatePlay();}
    }
    if(xp.mode==='trade'&&(moving||dirty||(flow.running&&xp.routes.length&&now-lastPaint>=1000/60-1))){
      drawRoutes(now,moving||dirty);lastPaint=now;
    }
  }
  $('#exploreBtn').onclick=()=>open('split');
  el('place').onchange=e=>selectCountry(e.target.value==='WLD'?world:tradeLocations.get(e.target.value));
  el('close').onclick=close;
  el('focus').onclick=el('restore').onclick=quiet;
  el('more').onclick=()=>{state.anim=null;state.r=Math.max(1.6,state.r/1.16);markDirty();};
  el('less').onclick=()=>{state.anim=null;state.r=Math.min(Math.max(7,xp.fit*1.2),state.r*1.16);markDirty();};
  el('reset').onclick=()=>{xp.chosen=null;xp.ratio=.5;refresh();center(false);};
  root.addEventListener('change',e=>{
    const b=e.target;
    if(b===el('left')||b===el('right')){
      xp[b===el('left')?'left':'right']=+b.value;
      splitPanel();paint();el(b.id.slice(3)).focus({preventScroll:true});
    }else if(b===el('birth')){
      pause();xp.year=xp.birth=+b.value;refresh();el('birth').focus({preventScroll:true});
    }
  });
  root.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.dataset.xmode){if(xp.mode!==b.dataset.xmode)open(b.dataset.xmode);return;}
    if(b.dataset.m){
      const follow=xp.right===latest(xp.metric);
      xp.metric=b.dataset.m;
      if(follow)xp.right=lastIndex;
      boundDates();splitPanel();paint();
      root.querySelector('[data-m="'+xp.metric+'"]').focus({preventScroll:true});
    }else if(b.dataset.dir||b.dataset.pair||b.id==='xp-all'){
      const c=tradeLocations.get(b.dataset.pair);
      if(!b.dataset.dir)xp.chosen=c&&c!==xp.chosen?c:null;
      if(b.dataset.dir)xp.dir=b.dataset.dir;
      tradePanel();paint();center(false);needsLayout=true;
      if(b.dataset.pair)root.querySelector('[data-pair="'+b.dataset.pair+'"]')?.focus({preventScroll:true});
      if(b.dataset.dir)root.querySelector('[data-dir="'+xp.dir+'"]')?.focus({preventScroll:true});
    }
  });
  document.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.repeat)return;
    if(e.key==='Escape'&&xp.mode){
      e.preventDefault();e.stopImmediatePropagation();
      if(xp.focus)quiet();else close();
    }else if(e.key.toLowerCase()==='h' && !e.target.matches('input,select,textarea,[contenteditable]')){
      if(!$('#authgate').classList.contains('gone')||CV.open||INS.open||document.querySelector('#guide.on,#datainfo.on,#addpick.on,#preview.on,#psnap.on,#accpanel.on'))return;
      e.preventDefault();quiet();
    }
  },true);
  window.addEventListener('hashchange',close);
  // 深链接仍经过正常登录或访客选择。
  const requested=previewOptions.get('explore');
  if(Object.hasOwn(modes,requested)){
    const gate=$('#authgate');
    const observe=new MutationObserver(launch);
    function launch(){
      if(!gate.classList.contains('gone'))return;
      observe.disconnect();open(requested);
    }
    observe.observe(gate,{attributes:true,attributeFilter:['class']});launch();
  }
  return {get active(){return !!xp.mode;},
    get zoomLimit(){return xp.mode?Math.max(7,xp.fit*1.2):7;},
    pick:selectCountry,layout,refresh,tick,drift};
})();
