// 共用地球的日间纹理，以大洲视图的经纬度和缩放比例定位。
function atlasTexture(g,img,k,ox,oy,alpha,blend){
  if(!img||!img.width)return;
  var w=360*CV.cos0*k,h=180*k,left=ox-(180+CV.flon)*CV.cos0*k,top=oy-(90-CV.flat)*k;
  left-=Math.ceil(left/w)*w;
  g.save();g.globalAlpha=alpha;g.globalCompositeOperation=blend||'source-over';
  for(var x=left;x<CV.w;x+=w)g.drawImage(img,x,top,w,h);
  g.restore();
}
function atlasOcean(g,k,ox,oy){
  var bg=g.createLinearGradient(0,0,CV.w*.36,CV.h);
  bg.addColorStop(0,'#193e4b');bg.addColorStop(1,'#061d2c');
  g.fillStyle=bg;g.fillRect(0,0,CV.w,CV.h);
  atlasTexture(g,dayTex.image,k,ox,oy,.36,'luminosity');
}
function atlasLand(g,all,focus,k,ox,oy,data){
  g.save();g.clip(all,'evenodd');
  focus.forEach(function(it){
    g.fillStyle=data?FILL[it.o.i]:'#517663';
    g.fill(it.path,'evenodd');
  });
  if(!data){
    atlasTexture(g,dayTex.image,k,ox,oy,.92);
    drawRelief(g,k,ox,oy,.63);
    g.fillStyle='rgba(0,39,37,.18)';g.fillRect(0,0,CV.w,CV.h);
  }else drawRelief(g,k,ox,oy,.12);
  g.restore();
  g.lineWidth=1.8;g.strokeStyle='#05182bb0';g.stroke(all);
  g.lineWidth=.8;g.strokeStyle='#fff1d5d6';g.stroke(all);
}
function atlasOceans(g,k,ox,oy){
  if(CV.zoom>2.8||CV.w<820)return;
  g.save();g.textAlign='center';g.font='italic 15px Georgia,serif';
  g.fillStyle='#abcedb80';
  if('letterSpacing' in g)g.letterSpacing='3px';
  [['Pacific',-98,-20],['Atlantic',-25,-22],['Atlantic',-32,33],['Indian Ocean',77,-18],['Pacific',166,20],['Pacific',-145,25],['Arctic Ocean',60,81],['North Sea',2,56]].forEach(function(o){
    var x=ox+((o[1]-CV.flon+540)%360-180)*CV.cos0*k,y=oy-(o[2]-CV.flat)*k;
    if(x>65&&x<CV.w-65&&y>70&&y<CV.h-92)g.fillText(o[0],x,y);
  });g.restore();
}

/* 大洲概览、图例和地图共享当前视窗与年份，不另存统计数据。 */
var regionTint='', reliefTile=null;
function drawOverview(key){
  var K=CONT[key], accent='#6ec6ab', tint=mixHex(accent,'#ffeece',.33);
  $('#country').style.setProperty('--region',tint);
  $('#country').style.setProperty('--region-rgb',hex2rgb(accent).join(','));
  if(regionTint!==key){
    regionTint=key;
    var g=$('#clocator').getContext('2d');
    g.setTransform(1,0,0,1,74,74);
    g.clearRect(-74,-74,148,148);
    g.save();
    g.beginPath(); g.arc(0,0,63,0,Math.PI*2);
    g.fillStyle='#132a42';g.fill();g.clip();
    var sin=Math.sin(K.lat*RAD), cos=Math.cos(K.lat*RAD);
    function ortho(lon,lat){
      var a=(lon-K.lon)*RAD,b=lat*RAD,x=Math.cos(b)*Math.sin(a),z=Math.cos(b)*Math.cos(a);
      return [63*x,63*(sin*z-cos*Math.sin(b)),sin*Math.sin(b)+cos*z];
    }
    // 缩略地球取正面，外沿只留细淡的经纬线。
    CS.forEach(function(c,i){
      g.fillStyle=c.cn===key?tint:'#456584';
      RINGS[i].forEach(function(ring){
        var started=false;
        g.beginPath();
        for(var j=0;j<ring.length;j+=4){
          var p=ortho(lonOf(ring[j]),latOf(ring[j+1]));
          if(p[2]<0) continue;
          if(started) g.lineTo(p[0],p[1]); else g.moveTo(p[0],p[1]);
          started=true;
        }
        if(started) g.fill();
      });
    });
    g.beginPath();
    for(var lat=-60;lat<90;lat+=30) for(var lon=-180;lon<=180;lon+=4){
      var p=ortho(lon,lat);
      if(p[2]<0||lon===-180) g.moveTo(p[0],p[1]); else g.lineTo(p[0],p[1]);
    }
    for(var lon=-180;lon<180;lon+=30) for(var lat=-90;lat<=90;lat+=4){
      var p=ortho(lon,lat);
      if(p[2]<0||lat===-90) g.moveTo(p[0],p[1]); else g.lineTo(p[0],p[1]);
    }
    g.strokeStyle='rgba(192,224,255,.23)';g.stroke();
    var rim=g.createRadialGradient(-16,-23,16,0,0,64);
    rim.addColorStop(0,'rgba(166,213,255,.12)');rim.addColorStop(.8,'rgba(2,15,36,.06)');rim.addColorStop(1,'rgba(2,16,33,.67)');
    g.fillStyle=rim;g.fillRect(-64,-64,128,128);g.restore();
    g.beginPath();g.arc(0,0,63,0,Math.PI*2);g.strokeStyle='#68899e';g.stroke();
    g.beginPath();g.arc(0,0,69,-1.7,-.27);g.strokeStyle=tint;g.lineWidth=2;g.stroke();g.lineWidth=1;
  }
  var points=YEARS.map(function(_,i){
    return MEMBER[key].reduce(function(sum,id){ return sum+((CS[id].gdp||[])[i]||0); },0);
  });
  var peak=Math.max.apply(null,points)||1;
  function X(i){return 3+194*i/Math.max(1,points.length-1);}
  function Y(i){return 46-40*points[i]/peak;}
  var coords=points.map(function(_,i){return X(i).toFixed(2)+','+Y(i).toFixed(2);}).join(' ');
  var x=X(DS.yi), y=Y(DS.yi);
  $('#ctrend').innerHTML='<div>GDP 总量趋势 <span>美元</span></div>'+
    '<svg viewBox="0 0 200 52" aria-label="按有数据的国家加总，当前年份 '+YEARS[DS.yi]+'">'+
    '<defs><linearGradient id="gdpWash" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".32"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>'+
    '<path d="M3 10H197M3 28H197M3 46H197" stroke="#9cbcdc" stroke-opacity=".18" stroke-dasharray="2 4"/>'+
    '<polygon points="3,50 '+coords+' 197,50" fill="url(#gdpWash)"/>'+
    '<polyline points="'+coords+'" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linejoin="round"/>'+
    '<path d="M'+x+' '+y+'V49" stroke="currentColor" stroke-opacity=".7"/>'+
    '<circle cx="'+x+'" cy="'+y+'" r="3" fill="currentColor" stroke="#ffeed9"/></svg>'+
    '<div><span>'+YEARS[0]+'</span><span>'+YEARS[YEARS.length-1]+'</span></div>';
}
function highlightRegion(idx){
  CV.hov=idx;
  var prev=$('#clist-rows .active');
  if(prev) prev.classList.remove('active');
  var row=$('#clist-rows button[data-i="'+idx+'"]');
  if(row) row.classList.add('active');
  scheduleDraw();
}
function fillRegionList(key){
  var metric=DS.ind==='cont'?'gdp':DS.ind;
  var rows=MEMBER[key].map(function(i){ return {i:i,v:valOf(CS[i],metric)}; });
  rows.sort(function(a,b){
    return (a.v==null)-(b.v==null)||(b.v-a.v)||CS[a.i].n.localeCompare(CS[b.i].n,'zh');
  });
  var peak=Math.max.apply(null,rows.map(function(r){return Math.abs(r.v||0);}))||1;
  $('#clist-n').textContent=IND[metric].n+' · '+IND[metric].u;
  var list=$('#clist-rows');
  list.innerHTML=rows.map(function(r,j){
    var c=CS[r.i],iso=(c.iso3||'').toUpperCase(),dr=isSignedIn()&&iso?' draggable="true" data-drag="c:'+iso+'"':'';
    var percent=100*Math.abs(r.v||0)/peak;
    return '<button data-i="'+r.i+'"'+dr+' title="'+esc(c.n)+'" style="--weight:'+percent.toFixed(2)+'%"'+
      (CV.hov===r.i?' class="active"':'')+'><b>'+String(j+1).padStart(2,'0')+'</b>'+
      (c.fi?'<img src="'+c.fi+'" alt="">':'')+'<span>'+esc(c.n)+'</span>'+
      (c.dep?'<i class="dep">属地</i>':'')+'<em>'+fmtVal(metric,r.v)+'</em><i class="measure'+(r.v<0?' negative':'')+'"></i></button>';
  }).join('');
  list.querySelectorAll('button').forEach(function(b){
    b.onclick=function(e){e.stopPropagation();openCountry(CS[+b.dataset.i]);};
    b.onmouseenter=b.onfocus=function(){hideHover();highlightRegion(+b.dataset.i);};
    b.onblur=function(){highlightRegion(-1);};
  });
  list.onmouseleave=function(){highlightRegion(-1);};
}
function zoomMap(factor){
  if(CV.mode==='c')cZoomAt(CV.centerX,CV.centerY,factor);
  else cZoomAt(CV.ox,CV.oy,factor);
}
$('#mapplus').onclick=function(){ zoomMap(1.3); };
$('#mapminus').onclick=function(){ zoomMap(1/1.3); };
$('#mapfit').onclick=function(){ CV.selected=null; CV.zoom=1; CV.px=CV.py=0; scheduleDraw(); };
ccanvas.addEventListener('pointerleave',function(){
  if(!CV.drag){ hideHover(); if(CV.mode==='k') highlightRegion(-1); else clearCityHover(); }
});
function labelCountryAt(x,y){
  if(CV.mode!=='k') return null;
  for(var i=0;i<LBL.length;i++){
    var a=LBL[i],b=a.box;
    if(x>b[0]&&x<b[2]&&y>b[1]&&y<b[3]) return CS[a.id];
  }
  return null;
}

/* 等距经纬投影：从已有的全球法线图烘焙一次西北向山体晕渲。
   和国界共用投影、平移和缩放，跨日界线重复取样。 */
function drawRelief(g,k,ox,oy,opacity){
  if(!normTex.image) return;
  if(!reliefTile){
    var tile=document.createElement('canvas'), src=normTex.image;
    tile.width=src.width;tile.height=src.height;
    var ctx=tile.getContext('2d');
    ctx.drawImage(src,0,0);
    var img=ctx.getImageData(0,0,tile.width,tile.height), px=img.data;
    for(var i=0;i<px.length;i+=4){
      var shade=(px[i+1]-px[i])*1.75+(px[i+2]-255)*.48;
      px[i]=shade>0?255:12;px[i+1]=shade>0?247:23;px[i+2]=shade>0?223:40;
      px[i+3]=Math.min(178,Math.abs(shade));
    }
    ctx.putImageData(img,0,0);
    reliefTile=tile;
  }
  var width=360*CV.cos0*k, height=180*k;
  var left=ox-(180+CV.flon)*CV.cos0*k, top=oy-(90-CV.flat)*k;
  left-=Math.ceil(left/width)*width;
  g.save();
  g.globalAlpha=opacity*clamp(44/k,.17,1);
  for(var x=left;x<CV.w;x+=width) g.drawImage(reliefTile,x,top,width,height);
  g.restore();
}
function drawSea(g,w,h){
  var bg=g.createRadialGradient(w*.52,h*.48,0,w*.52,h*.48,Math.max(w,h)*.68);
  bg.addColorStop(0,'#143b53');bg.addColorStop(.59,'#0a2236');bg.addColorStop(1,'#040e1d');
  g.fillStyle=bg;g.fillRect(0,0,w,h);
}
function drawGrid(g,k,ox,oy){
  var w=CV.w,h=CV.h, steps=[.01,.02,.05,.1,.2,.5,1,2,5,10,15,30,45,90];
  var step=steps.find(function(v){return v*k*CV.cos0>=72;})||90;
  g.save();
  g.strokeStyle='rgba(138,193,226,.10)';g.lineWidth=.8;g.beginPath();
  g.fillStyle='rgba(168,207,232,.52)';g.font='10px Consolas, monospace';
  g.textAlign='center';
  for(var a=Math.ceil((CV.flon-ox/(CV.cos0*k))/step)*step;a<CV.flon+(w-ox)/(CV.cos0*k);a+=step){
    var x=ox+(a-CV.flon)*k*CV.cos0,t=((a%360+540)%360)-180;
    g.moveTo(x,0);g.lineTo(x,h);g.moveTo(x-3,0);g.lineTo(x-3,5);
    g.fillText(+Math.abs(t).toFixed(2)+'°'+(t>.001?'E':t<-.001?'W':''),x,19);
  }
  g.textAlign='left';
  for(var b=Math.ceil((CV.flat-(h-oy)/k)/step)*step;b<=CV.flat+oy/k;b+=step){
    if(Math.abs(b)>90) continue;
    var y=oy-(b-CV.flat)*k;
    g.moveTo(0,y);g.lineTo(w,y);
    g.fillText(+Math.abs(b).toFixed(2)+'°'+(b>.001?'N':b<-.001?'S':''),8,y-5);
  }
  g.stroke();g.restore();
}
function drawContinentView(){
  var g=cctx,w=CV.w,h=CV.h,k=CV.k*CV.zoom,ox=CV.ox+CV.px,oy=CV.oy+CV.py;
  var dpr=CV.dpr, data=DS.ind!=='cont';
  g.setTransform(dpr,0,0,dpr,0,0);g.save();
  atlasOcean(g,k,ox,oy);
  var all=new Path2D(),focus=[],other=[],world=new DOMMatrix([k,0,0,k,ox,oy]);
  CV.pr.forEach(function(o){
    var bb=o.bb;
    if(bb[2]*k+ox<-25||bb[0]*k+ox>w+25||bb[3]*k+oy<-25||bb[1]*k+oy>h+25) return;
    if(!o.outline){
      o.outline=new Path2D();pathOf(o.outline,o.rings,0,0,1);
    }
    var path=new Path2D();path.addPath(o.outline,world);
    if(!o.c.off&&(o.c.cn||'AS')===CV.key){
      focus.push({o:o,path:path});all.addPath(path);
    }else other.push(path);
  });
  g.lineJoin='round';
  other.forEach(function(p){
    g.fillStyle='#172c3b';g.fill(p,'evenodd');
    g.strokeStyle='#2b4259';g.lineWidth=.85;g.stroke(p);
  });
  drawRelief(g,k,ox,oy,.17);
  drawGrid(g,k,ox,oy);
  atlasOceans(g,k,ox,oy);
  // 统一轮廓投影与侧边，国界不重复投影。
  g.save();g.translate(0,4);
  g.shadowColor='rgba(0,4,14,.86)';g.shadowBlur=15*dpr;
  g.fillStyle='#030d1b';g.fill(all,'evenodd');g.restore();
  atlasLand(g,all,focus,k,ox,oy,data);
  var hot=focus.find(function(it){return it.o.i===CV.hov;});
  if(hot){
    g.save();g.fillStyle='rgba(255,241,204,.19)';g.fill(hot.path,'evenodd');
    g.shadowColor='#f4c884';g.shadowBlur=9*dpr;g.lineWidth=2;g.strokeStyle='#fff5db';g.stroke(hot.path);
    g.restore();
  }
  drawNames(g,focus,k,ox,oy);
  g.restore();
  updateScaleBar(k);
}
function drawNames(g,focus,k,ox,oy){
  var w=CV.w,h=CV.h, font=' "Microsoft YaHei","PingFang SC",sans-serif';
  var placed=[], items=[];
  LBL.length=0;
  // 以投影后的可见区域决定标注优先级，缩放时逐步补出小国。
  focus.forEach(function(it){
    var o=it.o,c=o.c,bb=o.bb, span=(bb[2]-bb[0])*k, high=(bb[3]-bb[1])*k;
    var x=ox+((c.clon-CV.flon+540)%360-180)*CV.cos0*k,y=oy-(c.clat-CV.flat)*k;
    if(x<0||x>w||y<0||y>h||span<10||high<5) return;
    items.push({x:x,y:y,id:o.i,c:c,p:span*high,w:span,h:high});
  });
  items.sort(function(a,b){return b.p-a.p;});
  function hits(bb){
    if(bb[0]<9||bb[2]>w-9||bb[1]<15||bb[3]>h-12) return true;
    return placed.some(function(p){return bb[0]<p[2]&&bb[2]>p[0]&&bb[1]<p[3]&&bb[3]>p[1];});
  }
  g.save();g.textBaseline='middle';g.textAlign='center';g.lineJoin='round';
  items.forEach(function(it){
    var large=it.p>13800,small=it.p<1800||it.w<34;
    var dual=large&&it.w>100&&it.h>72&&it.c.en&&it.c.en.length<16;
    var size=large?15:small?11:12.5,txt=it.c.n;
    if(dual)size=it.p>60000?19:15;
    g.font=(large?'bold ':'500 ')+size+'px'+font;
    var half=g.measureText(txt).width/2, ht=size/2;
    if(dual){
      g.save();g.font='10px Georgia,serif';
      half=Math.max(half,g.measureText(it.c.en.toUpperCase()).width/2);ht+=7;g.restore();
    }
    var tiny=it.w<half*1.65||it.h<15;
    var options=tiny?[[1,0],[-1,0],[0,1],[0,-1],[1,-1],[-1,1],[-1,-1],[1,1]]:[[0,0],[0,-.47],[0,.47],[.37,0],[-.37,0]];
    var inlineCount=options.length;
    if(!tiny&&!dual)options.push([0,-1.25],[0,1.25],[1,0],[-1,0],[1,-1.1],[-1,-1.1]);
    for(var i=0;i<options.length;i++){
      var u=options[i][0],v=options[i][1], x=it.x+u*(half+14), y=it.y+v*(ht+13);
      var box=[x-half-5,y-ht-4,x+half+5,y+ht+4];
      if(hits(box)) continue;
      if(tiny||i>=inlineCount){
        if(hits([it.x-3,it.y-3,it.x+3,it.y+3])) return;
        g.beginPath();g.moveTo(it.x,it.y);g.lineTo(x-u*(half+3),y-v*(ht+1));
        g.strokeStyle='rgba(255,243,217,.76)';g.lineWidth=1;g.stroke();
        g.beginPath();g.arc(it.x,it.y,2.2,0,Math.PI*2);g.fillStyle='#fff2d7';g.fill();
        g.strokeStyle='#192636';g.stroke();
        placed.push([it.x-3,it.y-3,it.x+3,it.y+3]);
      }
      g.save();
      if(dual)y-=5;
      g.shadowColor='#0a1421';g.shadowBlur=2*CV.dpr;g.shadowOffsetY=1;
      g.lineWidth=large?2.4:2;
      g.strokeStyle='rgba(10,20,33,.67)';g.strokeText(txt,x,y);
      g.shadowBlur=0;g.shadowOffsetY=0;
      g.fillStyle=small?'#ecf3fa':'#fffcf7';g.fillText(txt,x,y);
      if(dual){
        g.font='10px Georgia,serif';g.lineWidth=2;
        var en=it.c.en.toUpperCase(),ey=y+size*.5+8;
        g.strokeStyle='#061623b0';g.strokeText(en,x,ey);
        g.fillStyle='#e7eee8';g.fillText(en,x,ey);
      }
      g.restore();
      placed.push(box);
      LBL.push({id:it.id,x:x-half,y:y,n:txt,box:box});
      break;
    }
  });
  g.restore();
}
