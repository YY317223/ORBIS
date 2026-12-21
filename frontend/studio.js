/* 洞察工作台。所有图形由已加载的地理和年度数据生成。 */
var studioIcons={
  movers:'M4 20V10m6 10V6m6 14v-7m-4-3 5-5 4 4m-4-4v11',
  fx:'M3 7h17l-4-4M21 17H4l4 4M4 7l4 4m12 6-4-4',
  twin:'M2 17c5 0 5-10 10-10s5 10 10 10M2 7c5 0 5 10 10 10s5-10 10-10',
  scatter:'M3 3v18h18M7 14h.2m3-5h.2m4 3h.2m1-7h.2m4 3h.2M12 16h.2',
  predict:'M3 18l6-7 4 3 8-10m-6 0h6v6M3 21h18',
  report:'M6 2h8l5 5v15H5V2h1m8 0v6h5M9 12h6m-6 5h4',
  up:'M3 17l7-7 4 4 7-9m-7 0h7v7', down:'M3 7l7 7 4-4 7 9m-7 0h7v-7',
  close:'M5 5l14 14M5 19 19 5',
  mark:'M3 19V9m6 10v-6m6 6V8m6 11V4M2 6l7 4 6-6 6-2'
};
function studioIcon(key){
  return '<svg class="st-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="'+studioIcons[key]+'"/></svg>';
}

function studioHeader(){
  var canvas=$('#studio-sky');
  if(canvas.dataset.ready)return;
  canvas.dataset.ready='1';
  $('#insight .studio-mark').innerHTML=studioIcon('mark');
  $('#insx').innerHTML=studioIcon('close');
  document.querySelectorAll('#insight .ins-tabs button').forEach(function(b){
    b.insertAdjacentHTML('afterbegin',studioIcon(b.dataset.tab));
    b.setAttribute('aria-controls','ins-'+b.dataset.tab);
  });
  // 沿地平线绘制稀疏的点阵陆地，复用主地球的国界环。
  var mask=document.createElement('canvas');
  mask.width=720;mask.height=360;
  var m=mask.getContext('2d');
  RINGS.forEach(function(group){
    m.beginPath();
    group.forEach(function(ring){
      for(var i=0;i<ring.length;i+=4){
        var x=ring[i]/5,y=ring[i+1]/5;
        if(i)m.lineTo(x,y);else m.moveTo(x,y);
      }
      m.closePath();
    });
    m.fill('evenodd');
  });
  var land=m.getImageData(0,0,720,360).data;
  canvas.width=1280;canvas.height=200;
  var g=canvas.getContext('2d');
  g.scale(2,2);
  var cx=367,cy=267,r=250;
  var glow=g.createRadialGradient(cx,cy,0,cx,cy,r+85);
  glow.addColorStop(0,'#0e223d');glow.addColorStop(.61,'#102b50');glow.addColorStop(.733,'#2b639a');
  glow.addColorStop(.747,'#80c8ff');glow.addColorStop(.754,'#37619788');glow.addColorStop(1,'#23456c00');
  g.fillStyle=glow;g.fillRect(0,0,640,100);
  function dot(x,y,size,color){
    g.beginPath();g.arc(x,y,size,0,Math.PI*2);g.fillStyle=color;g.fill();
  }
  for(var lat=-88;lat<=88;lat+=1.05){
    var t=lat*RAD,step=1.05/Math.cos(t);
    for(var lon=-180;lon<180;lon+=step){
      if(!land[(Math.floor((90-lat)*2)*720+Math.floor((lon+180)*2))*4+3])continue;
      var a=(lon-72)*RAD,z=Math.cos(t)*Math.cos(a);
      var h=Math.sin(t)*.84+z*.54;
      if(h<.66||z*.84-Math.sin(t)*.54<0)continue;
      dot(cx+r*Math.cos(t)*Math.sin(a),cy-r*h,.86,'#abdeffab');
    }
  }
  for(var j=0;j<170;j++){
    var sx=(j*433.37)%640,sy=(j*j*17.28)%100;
    if(Math.hypot(sx-cx,sy-cy)>r)dot(sx,sy,j%9?.5:1,'#bcdcff9c');
  }
  [0,1].forEach(function(i){
    g.beginPath();g.ellipse(cx,cy-188,296,33,i?-.19:-.29,0,Math.PI*2);
    g.strokeStyle=i?'#9ccfff44':'#a9d6ff85';g.lineWidth=.7;g.stroke();
  });
  g.shadowBlur=9;g.shadowColor='#80c6ff';
  dot(218,86,2.6,'#e5f7ff');dot(499,22,1.9,'#bfeaff');
}

function studioMeta(){
  var fx=INS.tab==='fx';
  $('#ins-meta').textContent=fx?'按国家和地区统计 · 含共用货币':(DS.sov?'仅主权国家':'含属地')+'  /  '+YEARS[0]+' – '+YEARS[YMAX];
  $('#studio-source').textContent=fx?'汇率来源 · Frankfurter':'数据来源 · 世界银行 WDI 等';
  document.querySelectorAll('#insight .ins-tabs button').forEach(function(b){
    b.setAttribute('aria-pressed',String(INS.tab===b.dataset.tab));
  });
}
function studioCountry(c){
  return (c.fi?'<img loading="lazy" src="'+esc(c.fi)+'" alt="">':'<i></i>')+'<strong>'+esc(c.n)+'</strong>';
}
function studioProfile(c,yi){
  return '<div class="rp-heading">'+studioCountry(c)+'<span>'+YEARS[yi]+' 年度画像</span></div><div class="rp-stats">'+
    ['gdp','pc','pop','le'].map(function(k){
      var v=valOf(c,k,yi);
      return '<div>'+IND[k].n+'<b>'+IND[k].fmt(v)+(v!=null?'<small>'+IND[k].u+'</small>':'')+'</b></div>';
    }).join('')+'</div>';
}
var studioMetric='pc';
function rankSpark(table,index,dir){
  var line='',last=null,dots=table.map(function(t){return t[index];}).filter(Boolean);
  var best=Math.min.apply(null,dots),span=Math.max(1,Math.max.apply(null,dots)-best);
  table.forEach(function(t,i){
    if(!t[index]){last=null;return;}
    last=[(i/(table.length-1)*112).toFixed(1), (2+20*(t[index]-best)/span).toFixed(1)];
    line+=(i&&table[i-1][index]?'L':'M')+last.join(' ');
  });
  return '<svg class="st-spark '+dir+'" viewBox="-3 -2 118 28" aria-hidden="true"><path d="'+line+'" stroke="currentColor" fill="none" stroke-width="1.7"/>'+
    '<circle cx="'+last[0]+'" cy="'+last[1]+'" r="2.6" fill="currentColor"/></svg>';
}
function renderMovers(){
  var k=studioMetric,last=indLastIdx(k);
  if(last<1)last=YMAX;
  var list=movers(k,9,last),box=$('#ins-movers'),table=rankTable(k).slice(0,last+1);
  var maxd=Math.max(1,...list.map(function(o){return Math.abs(o.d);}));
  var h='<div class="st-toolbar"><div><h3>全球排名变动</h3><p>'+YEARS[0]+' – '+YEARS[last]+' 年 · 按名次变动幅度排序</p></div>'+
    '<div class="fx-bar" role="group" aria-label="排名指标">'+['pc','gdp','pop','le'].map(function(key){
      return '<button data-metric="'+key+'" aria-pressed="'+(key===k)+'" class="'+(key===k?'on':'')+'">'+IND[key].n+'</button>';
    }).join('')+'</div></div>';
  h+='<section class="st-table"><div class="mv-row st-cols"><span>#</span><span>国家 / 地区</span><span>名次走势</span><span>'+YEARS[0]+' → '+YEARS[last]+'</span><span>名次变动</span><span>变动幅度</span></div>';
  list.forEach(function(o,i){
    var dir=o.d>0?'up':o.d<0?'down':'flat',idx=CS.indexOf(o.c);
    h+='<button class="mv-row" data-country="'+idx+'" title="查看'+esc(o.c.n)+'"><span class="st-no">'+String(i+1).padStart(2,'0')+'</span>'+
       '<span class="st-name">'+studioCountry(o.c)+'</span>'+rankSpark(table,idx,dir)+
       '<span class="mv-range">'+o.r0+' <i>→</i> <b>'+o.r1+'</b></span>'+
       '<span class="mv-bar '+dir+'"><i style="width:'+Math.abs(o.d)*50/maxd+'%"></i></span>'+
       '<span class="mv-val '+dir+'">'+(o.d>0?'↑ ':o.d<0?'↓ ':'')+Math.abs(o.d)+' 位</span></button>';
  });
  box.innerHTML=h+(list.length?'':'<p class="st-empty">当前区间暂无可比数据</p>')+'</section>'+
    '<p class="st-hint">两端年份均有数据且名次位于收录总数前 70% 的样本 · 走势按各自名次范围绘制</p>';
}
function renderFxBoard(){
  var box=$('#ins-fxout'),intro=$('#fx-intro'),dk=FX_BOARD_D;
  document.querySelectorAll('#ins-fx [data-d]').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.d===dk));});
  if(!FXDATA||!FXDATA.currencies){
    intro.textContent='等待汇率数据';
    box.innerHTML='<p class="st-empty">暂未获取到汇率数据。<button id="fx-retry">重新加载</button></p>';
    $('#fx-retry').onclick=function(){this.disabled=true;this.textContent='加载中…';loadFx().then(function(d){if(!d||!d.currencies)renderFxBoard();});};
    return;
  }
  var arr=[];
  CS.forEach(function(c){
    if(c.off)return;
    var x=fxOf(c);
    if(x&&Number.isFinite(x[dk]))arr.push({c:c,x:x,chg:x[dk]});
  });
  arr.sort(function(a,b){return b.chg-a.chg;});
  var up=arr.filter(o=>o.chg>0),down=arr.filter(o=>o.chg<0).reverse(),flat=arr.length-up.length-down.length;
  intro.textContent=(FXDATA.date||'—')+'  ·  '+arr.length+' 个国家和地区  ·  汇率按 1 美元折算';
  if(!arr.length){box.innerHTML='<p class="st-empty">当前区间暂无汇率变化数据</p>';return;}
  var breadth='<div class="st-breadth"><span class="up">升值 <b>'+up.length+'</b></span>'+
    '<div aria-hidden="true">'+[up.length,flat,down.length].map(function(n){return n?'<i style="flex:'+n+'"></i>':'<i hidden></i>';}).join('')+'</div>'+
    '<span class="down">贬值 <b>'+down.length+'</b></span><span class="flat">持平 <b>'+flat+'</b></span></div>';
  function panel(entries,dir,title){
    var short=entries.slice(0,10);
    var scale=short.length?Math.abs(short[0].chg):1;
    return '<section class="st-table '+dir+'"><h4>'+studioIcon(dir)+title+'<span>'+(dk==='d7'?'7D':'30D')+'</span></h4>'+
      '<div class="fx-line st-cols"><span>#</span><span>国家 / 地区</span><span>货币</span><span>汇率</span><span>变动幅度</span></div>'+
      short.map(function(o,i){
        return '<button class="fx-line" data-country="'+CS.indexOf(o.c)+'" title="查看'+esc(o.c.n)+' · '+esc(o.x.date||FXDATA.date)+'">'+
          '<span class="st-no">'+String(i+1).padStart(2,'0')+'</span><span class="st-name">'+studioCountry(o.c)+'</span>'+
          '<span class="fx-code">'+esc(o.x.ccy)+'</span><span class="fx-rate">'+fmtFx(o.x.rate)+'</span>'+
          '<span class="fx-chg" style="--pct:'+Math.abs(o.chg)*100/scale+'%">'+(dir==='up'?'+':'')+o.chg.toFixed(2)+'%</span></button>';
      }).join('')+(short.length?'':'<p class="st-empty">本期无相关记录</p>')+'</section>';
  }
  box.innerHTML=breadth+'<div class="fx-panels">'+panel(up,'up','升值榜')+panel(down,'down','贬值榜')+'</div>';
}
$('#insight').addEventListener('click',function(e){
  var row=e.target.closest('[data-country]'),metric=e.target.closest('[data-metric]');
  if(row){insClose();openCountry(CS[+row.dataset.country]);}
  if(metric){studioMetric=metric.dataset.metric;renderMovers();$('#ins-movers .on').focus({preventScroll:true});}
});
$('#insight').addEventListener('keydown',function(e){
  if(e.key!=='Tab')return;
  var els=Array.from(this.querySelectorAll('button:not(:disabled),select,[tabindex="0"]')).filter(b=>b.offsetWidth);
  var first=els[0],last=els[els.length-1];
  if(e.shiftKey&&e.target===first){e.preventDefault();last.focus();}
  else if(!e.shiftKey&&e.target===last){e.preventDefault();first.focus();}
});
new ResizeObserver(function(){
  if(INS.open&&INS.tab==='scatter')renderScatter();
}).observe($('#inscv'));

/* 预测前先展示当前选择的历史数据，切换国家时重画，缺测年份断开。 */
function studioHistory(){
  var host=$('#st-history');
  var ids=[$('#ins-pred-country').value,$('#ins-pred-ref').value];
  var list=CS.filter(c=>ids.includes(c.iso3)&&c.pc&&c.pc.some(Number.isFinite))
             .sort((a,b)=>ids.indexOf(a.iso3)-ids.indexOf(b.iso3));
  host.replaceChildren();
  if(!list.length)return;
  var colors=['#86beff','#6edbc5'];
  var ceiling=Math.max(1,...list.flatMap(c=>c.pc.filter(Number.isFinite)));
  var unit=Math.pow(10,Math.floor(Math.log10(ceiling))-1);
  var top=Math.ceil(ceiling/(unit*4))*unit*4;
  var x=i=>62+(i/YMAX)*720,y=v=>232-208*v/top;
  var svg='<svg role="img" aria-label="人均 GDP 历史趋势" viewBox="0 0 810 280">';
  for(var i=0;i<=4;i++){
    var v=i*top/4;
    svg+='<path stroke="#26394f" d="M62 '+y(v)+'H782"/><text x="52" y="'+(y(v)+4)+'" text-anchor="end">'+fC(v)+'</text>';
  }
  YEARS.forEach(function(year,i){
    if(i===YMAX||i%5===0&&YMAX-i>=3)svg+='<text x="'+x(i)+'" y="258" text-anchor="middle">'+year+'</text>';
  });
  var names='';
  list.forEach(function(c,j){
    var line='',last=-1;
    c.pc.forEach(function(v,i){
      if(!Number.isFinite(v))return;
      line+=(i>0&&i-1===last?'L':'M')+x(i)+' '+y(v);last=i;
    });
    svg+='<path stroke="'+colors[j]+'" fill="none" stroke-width="2.4" d="'+line+'"/><circle fill="'+colors[j]+'" cx="'+x(last)+'" cy="'+y(c.pc[last])+'" r="4"/>';
    names+='<span style="color:'+colors[j]+'">● '+esc(c.n)+'　'+fC(c.pc[last])+' 美元（'+YEARS[last]+'）</span>';
  });
  host.innerHTML='<h3>人均 GDP 历史趋势</h3><p>以美元计 · 选择上方「生成预测」查看人口、老龄化与经济趋势</p><div>'+names+'</div>'+svg+'</svg>';
}
