// 国家图志。与大洲地图共用投影，30° 分幅的 ETOPO2 阴影按视野读取。
var reliefCache=new Map();
function countryShade(g,k,ox,oy,alpha){
  if(k<7){ drawRelief(g,k,ox,oy,alpha*.55); return; }
  var u=30*CV.cos0*k,v=30*k,left=ox-(180+CV.flon)*CV.cos0*k,top=oy-(90-CV.flat)*k;
  var cells=[];
  for(var r=Math.max(0,Math.floor(-top/v));r<=Math.min(5,Math.floor((CV.h-top)/v));r++){
    for(var c=Math.floor(-left/u);c<=Math.floor((CV.w-left)/u);c++){
      cells.push({key:r+'-'+((c%12+12)%12),x:left+c*u,y:top+r*v});
    }
  }
  if(cells.length>24){ drawRelief(g,k,ox,oy,alpha*.55); return; }
  g.save();
  g.globalAlpha=alpha*clamp(140/k,.12,1);
  g.globalCompositeOperation='overlay';
  function snap(x){return Math.round(x*CV.dpr)/CV.dpr;}
  cells.forEach(function(cell){
    var img=reliefCache.get(cell.key);
    if(!img){
      img=new Image();
      img.onload=function(){if(CV.open&&CV.mode==='c')scheduleDraw();};
      img.src='assets/relief/'+cell.key+'.webp';
    }else reliefCache.delete(cell.key);
    reliefCache.set(cell.key,img);
    if(reliefCache.size>24) reliefCache.delete(reliefCache.keys().next().value);
    if(img.complete&&img.naturalWidth){
      var x=snap(cell.x),y=snap(cell.y);
      g.drawImage(img,x,y,snap(cell.x+u)-x,snap(cell.y+v)-y);
    }
  });
  g.restore();
}

function drawCountryView(){
  var g=cctx,w=CV.w,h=CV.h,k=CV.k*CV.zoom,ox=CV.ox+CV.px,oy=CV.oy+CV.py;
  g.setTransform(CV.dpr,0,0,CV.dpr,0,0);
  g.save();
  g.lineJoin='round';
  atlasOcean(g,k,ox,oy);
  var land=new Path2D(),target=new Path2D(),near=[];
  CV.pr.forEach(function(o){
    var b=o.bb;
    if(o.c===CV.c){pathOf(target,o.rings,ox,oy,k);return;}
    if(b[2]*k+ox<-40||b[0]*k+ox>w+40||b[3]*k+oy<-40||b[1]*k+oy>h+40)return;
    pathOf(land,o.rings,ox,oy,k);
    if(!o.c.off&&(b[2]-b[0])*k>66&&(b[3]-b[1])*k>38)near.push(o.c);
  });
  g.save();
  g.clip(land,'evenodd');
  g.fillStyle='#182e3a';g.fillRect(0,0,w,h);
  atlasTexture(g,dayTex.image,k,ox,oy,.115,'luminosity');
  countryShade(g,k,ox,oy,.44);
  g.restore();
  g.strokeStyle='#93b7bd50';g.lineWidth=.85;g.stroke(land);
  drawGrid(g,k,ox,oy);
  g.fillStyle='#b9d3d7a6';g.textAlign='center';g.font='12px "Microsoft YaHei",sans-serif';
  var neighbors=[];
  near.forEach(function(c){
    var x=ox+((c.clon-CV.flon+540)%360-180)*CV.cos0*k,y=oy+(CV.flat-c.clat)*k;
    var half=g.measureText(c.n).width/2+10;
    if(x<half||x>w-half||y<44||y>h-30||neighbors.some(function(q){return Math.abs(q.y-y)<26&&Math.abs(q.x-x)<half+q.half;}))return;
    g.fillText(c.n,x,y);neighbors.push({x:x,y:y,half:half});
  });

  g.save();g.translate(0,3);
  g.shadowColor='#020d18cc';g.shadowBlur=18*CV.dpr;g.fillStyle='#0a1c25';g.fill(target,'evenodd');g.restore();
  g.save();g.clip(target,'evenodd');
  var base=g.createLinearGradient(w*.35,0,w*.68,h);
  base.addColorStop(0,'#789f82');base.addColorStop(1,'#225750');
  g.fillStyle=base;g.fillRect(0,0,w,h);
  // 小岛或深度放大时逐步降低底图强度，避免把低分辨率像素误读成地物。
  atlasTexture(g,dayTex.image,k,ox,oy,.92*clamp(115/k,.12,1));
  drawRelief(g,k,ox,oy,.32);
  countryShade(g,k,ox,oy,clamp(k/48,.66,.94));
  g.fillStyle='#002a2b27';g.fillRect(0,0,w,h);
  drawCountryWater(g,k,ox,oy);
  if(k>120)drawGrid(g,k,ox,oy);
  g.restore();
  g.lineWidth=3;g.strokeStyle='#0a1e2ec9';g.stroke(target);
  g.lineWidth=1.35;g.strokeStyle='#ffedbd';g.stroke(target);
  g.restore();
  drawCities(g,k,ox,oy);
  updateScaleBar(k);
}

function cityOrder(a,b){
  return (b.cap-a.cap)||(b.adm1-a.adm1)||(b.p-a.p);
}
function syncCityIndex(){
  var hot=CV.hc>=0?CV.cities[CV.hc]:CV.selected;
  var row=hot?document.querySelector('#ccities [data-ci="'+hot.index+'"]'):null;
  if(CV.activeRow===row)return;
  if(CV.activeRow)CV.activeRow.classList.remove('on');
  if(row)row.classList.add('on');
  CV.activeRow=row;
}
function drawCities(g,k,ox,oy){
  var w=CV.w,h=CV.h;
  var hot=CV.hc>=0?CV.cities[CV.hc]:CV.selected;
  // 鼠标掠过地图时保留原有标签位置，以免点击前文字发生移位。
  var featured=CV.fromIndex?hot:CV.selected;
  var list=CV.cities.filter(function(ct){
    var x=ox+ct.x*k,y=oy+ct.y*k;
    return x>-10&&x<w+10&&y>-10&&y<h+10;
  }).sort(function(a,b){return (b===featured)-(a===featured)||cityOrder(a,b);});
  syncCityIndex();
  CV.cityLabels=[];
  g.save();g.lineJoin='round';
  function dot(x,y,r,fill,line,width){
    g.beginPath();g.arc(x,y,r,0,2*Math.PI);
    if(fill){g.fillStyle=fill;g.fill();}
    if(line){g.strokeStyle=line;g.lineWidth=width;g.stroke();}
  }
  list.slice().reverse().forEach(function(ct){
    var x=ox+ct.x*k,y=oy+ct.y*k,r=clamp(2+Math.log10(1+(ct.p||0)/1e5)*1.2,2.1,4.4);
    if(ct.cap){
      dot(x,y,11,'#ffe4a235');
      dot(x,y,7,'#1c2d32','#ffdb86',1.6);
      dot(x,y,3.7,'#ffdf8f');
    }else if(ct.adm1){
      dot(x,y,r+1,'#a4f9df','#122e32',1.5);
    }else dot(x,y,r,'#13313e','#f8faf0',1.3);
    if(ct===hot)dot(x,y,13,'#deffff24','#fff',1.5);
  });
  g.textBaseline='middle';g.textAlign='left';
  var labels=CV.cityLabels;
  list.forEach(function(ct,ix){
    var x=ox+ct.x*k,y=oy+ct.y*k,focus=ct.cap||ct===featured;
    if(!focus&&list.slice(0,ix).some(function(p){return Math.hypot(p.x-ct.x,p.y-ct.y)*k<21;}))return;
    var sub=focus&&w>760&&ct.e&&ct.e!==ct.n?ct.e:'';
    var face=(focus?'600 14':ct.adm1?'600 13':'500 12')+'px "Microsoft YaHei",sans-serif';
    g.font='11px Arial,sans-serif';
    var sw=g.measureText(sub).width;
    g.font=face;
    var tw=Math.max(g.measureText(ct.n).width,sw)+(focus?20:8),th=sub?42:focus?27:21,pad=focus?15:8;
    var opts=[[x+pad,y-th/2],[x-pad-tw,y-th/2],[x-tw/2,y-pad-th],[x-tw/2,y+pad]];
    var box;
    for(var i=0;i<opts.length;i++){
      var l=opts[i][0],t=opts[i][1],r=l+tw,b=t+th;
      if(l<5||r>w-5||t<6||b>h-5)continue;
      if(labels.some(function(q){return l<q.r+3&&r>q.l-3&&t<q.b+2&&b>q.t-2;}))continue;
      var overlaps=list.some(function(p){
        var px=ox+p.x*k,py=oy+p.y*k;
        return p!==ct&&px+5>l&&px-5<r&&py+5>t&&py-5<b;
      });
      if(overlaps&&!focus)continue;
      if(!box||!overlaps)box={l:l,t:t,r:r,b:b,index:ct.index};
      if(!overlaps)break;
    }
    if(!box)return;
    labels.push(box);
    g.save();
    var tx=box.l+(focus?10:4),ty=box.t+(sub?13:th/2);
    if(focus){
      g.beginPath();g.roundRect(box.l,box.t,tw,th,6);
      g.fillStyle='#081f2fef';g.fill();g.strokeStyle=ct.cap?'#ffe2a8b0':'#98ebd999';g.lineWidth=1;g.stroke();
      g.fillStyle=ct.cap?'#ffe3a2':'#c2ffed';
    }else{
      g.shadowColor='#00151f';g.shadowBlur=4;
      g.strokeStyle='#0c1e25b8';g.lineWidth=2.6;g.strokeText(ct.n,tx,ty);
      g.fillStyle='#fffef6';
    }
    g.fillText(ct.n,tx,ty);
    if(sub){g.font='11px Arial,sans-serif';g.fillStyle='#c2d4dc';g.fillText(sub,tx,box.t+29);}
    g.restore();
  });
  g.restore();
}

// Natural Earth 1:10m。路径缓存在经纬度坐标系中，平移和缩放时仅重绘可见部分。
var waterPaths, waterLoading=false;
var waterButton=$('#mapwater');
waterButton.onclick=function(){
  this.setAttribute('aria-pressed',this.getAttribute('aria-pressed')==='true'?'false':'true');
  scheduleDraw();
};
function readWater(buffer){
  var view=new DataView(buffer),paths=[];
  for(var pos=0;pos<view.byteLength;){
    var style=view.getUint8(pos),rank=view.getUint8(pos+1),n=view.getUint16(pos+2,true);
    pos+=4;
    var path=new Path2D(),west=180,east=-180,north=-90,south=90;
    for(var i=0;i<n;i++,pos+=4){
      var x=view.getUint16(pos,true)/180-180,y=view.getUint16(pos+2,true)/180-90;
      west=Math.min(west,x);east=Math.max(east,x);north=Math.max(north,y);south=Math.min(south,y);
      if(!i)path.moveTo(x,-y);else path.lineTo(x,-y);
    }
    paths.push({style:style,rank:rank,path:path,west:west,east:east,north:north,south:south});
  }
  return paths;
}
function drawCountryWater(g,k,ox,oy){
  if(waterButton.getAttribute('aria-pressed')!=='true')return;
  if(!waterPaths){
    if(waterLoading)return;
    waterLoading=true;
    fetch('assets/water.bin').then(function(response){
      if(!response.ok)throw new Error('water');
      return response.arrayBuffer();
    }).then(function(buffer){
      waterPaths=readWater(buffer);
      if(CV.open&&CV.mode==='c')scheduleDraw();
    }).catch(function(){
      waterButton.setAttribute('aria-pressed','false');
      waterButton.title='水系未载入，点击重试';
    }).finally(function(){waterLoading=false;});
    return;
  }
  waterButton.title='显示或隐藏主要河流与湖泊';
  var xk=k*CV.cos0,lon=CV.flon+(CV.w/2-ox)/xk,lat=CV.flat+(oy-CV.h/2)/k;
  var limit=k<12?4:k<24?6:k<43?8:12;
  g.save();
  g.lineCap='round';g.fillStyle='#2e788d';g.strokeStyle='#a2e4ea';
  waterPaths.forEach(function(f){
    if(f.rank>limit||f.south>lat+CV.h/2/k||f.north<lat-CV.h/2/k)return;
    var shift=360*Math.round((lon-(f.west+f.east)/2)/360);
    if(f.east+shift<lon-CV.w/2/xk||f.west+shift>lon+CV.w/2/xk)return;
    g.save();
    g.translate(ox+(shift-CV.flon)*xk,oy+CV.flat*k);g.scale(xk,k);
    if(f.style===1){
      g.globalAlpha=.87;g.fill(f.path);g.lineWidth=.7/k;g.stroke(f.path);
    }else{
      if(f.style===2)g.setLineDash([3/k,3/k]);
      g.globalAlpha=.65;
      g.lineWidth=clamp(1.52-.108*f.rank+Math.log2(k/46)*.22,.55,2.2)/k;
      g.strokeStyle='#1c6885';g.stroke(f.path);
      g.lineWidth*=.52;g.strokeStyle='#b1e6e8';g.stroke(f.path);
    }
    g.restore();
  });
  g.restore();
}
