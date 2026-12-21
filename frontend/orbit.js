/* 主视图。球体在原点，纹理和拾取都以本初子午线为中心。
   着色器在显示色域中合成影像、政区和注记，避免图例颜色被二次编码。 */
var qualityLevels=[
  {label:'流畅', hint:'低采样 · 简化地表与星空'},
  {label:'高清', hint:'地形起伏 · 云影 · 海面反光'},
  {label:'光影', hint:'斜射阳光 · 晨昏交界 · 城市夜灯'}
];
var quality=1;
try{
  var storedQuality=localStorage.getItem('orbis.quality');
  if(/^[012]$/.test(storedQuality)) quality=Number(storedQuality);
}catch(_){}
var previewOptions=new URLSearchParams(location.search);
var qualityNames=['fast','hd','cinematic'];
var requestedQuality=qualityNames.indexOf(previewOptions.get('quality'));
if(requestedQuality>=0) quality=requestedQuality;
function updatePreview(){
  if(!previewOptions.has('view')&&!previewOptions.has('quality')) return;
  previewOptions.set('view',state.pol?'regions':'satellite');
  previewOptions.set('quality',qualityNames[quality]);
  history.replaceState(null,'',location.pathname+'?'+previewOptions+location.hash);
}
perfMode=quality===0;
var reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
function qualityBadge(){
  var btn=$('#perf'), next=qualityLevels[(quality+1)%3];
  btn.dataset.mode=String(quality);
  btn.querySelector('span').textContent=qualityLevels[quality].label;
  btn.title='当前'+qualityLevels[quality].label+' · 点击切换至'+next.label+'（'+next.hint+'）';
  btn.setAttribute('aria-label','画质 · '+qualityLevels[quality].label+'，切换至'+next.label);
}
qualityBadge();
var exposure=quality===2?1:0;
var SDIR=new THREE.Vector3(), lightDir=new THREE.Vector3();
var sceneClock={value:0}, detail={value:quality}, sunAngle={value:exposure};
var pixelScale={value:1}, polVisible={value:1};
var manager=new THREE.LoadingManager(), tloader=new THREE.TextureLoader(manager);
function globeTexture(src){
  var t=tloader.load(src,function(){
    markDirty();
    if(typeof CV!=='undefined' && CV.open) scheduleDraw();
  });
  t.wrapS=THREE.RepeatWrapping;
  t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  return t;
}
var dayTex=globeTexture('__TEX_DAY__');
var normTex=globeTexture('__TEX_NORMAL__');
var specTex=globeTexture('__TEX_SPEC__');
var cloudTex=globeTexture('__TEX_CLOUDS__');
var nightTex=globeTexture('__TEX_LIGHTS__');
drawPolitical();
var polTex=new THREE.CanvasTexture(polCv), edgeTex=new THREE.CanvasTexture(edgeCv);
[polTex,edgeTex].forEach(function(t){
  t.wrapS=THREE.RepeatWrapping;
  t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
});
var globeVertex=`
  varying vec2 atlasUV;
  varying vec3 surface;
  void main(){
    atlasUV=uv;
    surface=position;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;
var earthMat=new THREE.ShaderMaterial({
  uniforms:{
    dayMap:{value:dayTex}, normals:{value:normTex}, waterMask:{value:specTex},
    clouds:{value:cloudTex}, lightsMap:{value:nightTex},
    regions:{value:polTex}, borders:{value:edgeTex}, light:{value:SDIR},
    pastRegions:{value:polTex}, curtain:{value:0}, atlasMode:{value:0},
    political:polVisible, metric:{value:0}, phase:sunAngle, level:detail, time:sceneClock
  },
  vertexShader:globeVertex,
  fragmentShader:`
    varying vec2 atlasUV;
    varying vec3 surface;
    uniform vec3 light;
    uniform float political, metric, phase, level, time;
    uniform sampler2D dayMap, normals, waterMask, clouds, lightsMap, regions, borders;
    uniform sampler2D pastRegions;
    uniform float curtain, atlasMode;
    void main(){
      vec2 uv=atlasUV;
      vec3 n=normalize(surface);
      vec3 eye=normalize(cameraPosition-n);
      float mu=clamp(dot(n,eye),0.,1.);
      float sun=dot(n,light);
      float day=smoothstep(-.14,.23,sun);
      float limb=1.-mu;
      float ocean=smoothstep(.34,.86,texture2D(waterMask,uv).r);
      vec3 ground=texture2D(dayMap,uv).rgb;
      float luma=dot(ground,vec3(.24,.68,.08));
      vec3 land=mix(vec3(luma),ground,1.14);
      vec3 sea=mix(vec3(.022,.095,.21),vec3(.065,.27,.44),smoothstep(.08,.46,luma));
      sea+=max(ground.g-.24,0.)*vec3(.09,.65,.64);
      sea+=clamp(ground-vec3(.115,.23,.46),vec3(-.09),vec3(.27))*.42;
      float terrain=1., vapor=0., shadow=0., ice=0., spec=0., lights=0.;
      if(level>.5){
        vec3 east=normalize(vec3(n.z,0.,-n.x));
        vec3 north=cross(n,east);
        vec2 xy=texture2D(normals,uv).rg*2.-1.;
        vec3 relief=normalize(n+1.45*(east*xy.x+north*xy.y));
        terrain=clamp(1.+.98*(dot(relief,light)-sun),.61,1.34);
        // 将海面的半角反射限制在水域。亮斑周围有更宽的浅蓝色反射。
        float h=max(0.,dot(n,normalize(eye+light)));
        spec=(.28*pow(h,27.)+.57*pow(h,185.))*smoothstep(.01,.45,sun);
        vec2 scale=vec2(.15915/max(.18,length(n.xz)),.31831);
        vec2 viewOffset=vec2(dot(eye,east),dot(eye,north))*scale;
        vec2 lightOffset=vec2(dot(light,east),dot(light,north))*scale;
        // 云层和投影分别按观察方向、太阳方向偏移。云带随纬度缓缓移动。
        vec2 drift=vec2(time*.00046*(.86+.14*cos(n.y*11.)),0.);
        vec2 cloudUV=uv+drift+viewOffset*.0035/max(.24,mu);
        float thick=texture2D(clouds,cloudUV).r;
        float high=texture2D(clouds,cloudUV*vec2(3.,1.6)+vec2(.4+time*.00023,.03)).r;
        vapor=smoothstep(.10,.93,thick)*(.74+.26*high);
        vapor+=.085*high*smoothstep(.14,.6,thick);
        shadow=smoothstep(.12,.86,texture2D(clouds,uv+drift+lightOffset*.0045/max(.21,sun)).r);
        ice=clamp(thick-texture2D(clouds,cloudUV+lightOffset*.007).r,-.33,.33);
        float intensity=texture2D(lightsMap,uv).r;
        lights=pow(max(intensity-.014,0.),.55);
        if(level>1.5){
          vec2 r=vec2(.00052,.00095);
          float glow=texture2D(lightsMap,uv+r).r+texture2D(lightsMap,uv-r).r
                    +texture2D(lightsMap,uv+vec2(-r.x,r.y)).r+texture2D(lightsMap,uv+vec2(r.x,-r.y)).r;
          lights+=.22*glow;
        }
      }
      vec3 albedo=mix(land*terrain,sea+vec3(.68,.84,.92)*spec,ocean);
      vec4 paint=vec4(0.), line=vec4(0.);
      if(political>.5){
        paint=texture2D(regions,uv);
        // Physical framebuffer pixels. Both dates use one projection and one border texture.
        if(curtain>0. && gl_FragCoord.x<curtain) paint=texture2D(pastRegions,uv);
        line=texture2D(borders,uv);
        vec3 tint=paint.rgb*mix(clamp(.94+(luma-.34)*.42+(terrain-1.)*.46,.72,1.22),1.,metric);
        albedo=mix(albedo,tint,clamp(paint.a*1.22,0.,1.));
      }
      float diffuse=.42+.68*sqrt(max(sun,0.));
      vec3 noon=albedo*diffuse*(1.-shadow*mix(.29,.17,political));
      vec3 dark=vec3(.009,.024,.061)+vec3(.11,.15,.21)*albedo;
      dark+=paint.rgb*paint.a*mix(.38,.23,phase);
      vec3 col=mix(dark,noon,day);
      col+=vec3(1.,.66,.29)*lights*(1.-smoothstep(-.09,.13,sun))*(1.-.52*vapor)*1.55;
      float dusk=exp(-abs(sun)*10.);
      vec3 cloudCol=mix(vec3(.055,.089,.15),vec3(.98,.99,1.)*(.58+.48*sqrt(max(0.,sun))+ice*.38),day);
      cloudCol+=dusk*vec3(.30,.105,.018);
      float coverage=vapor*mix(.94,.32,political)*(1.-.86*political*metric);
      col=mix(col,cloudCol,clamp(coverage,0.,1.));
      col=mix(col,paint.rgb,paint.a*metric*.89);
      if(atlasMode>.5){
        vec3 atlas=paint.rgb*clamp(.96+.26*(luma-.38)+.32*(terrain-1.),.80,1.15);
        vec3 deep=mix(vec3(.018,.051,.11),vec3(.045,.174,.29),.33*day+.67*mu);
        col=mix(deep+.08*col,atlas,smoothstep(.01,.7,paint.a));
        if(atlasMode>1.5) col+=.34*vec3(1.,.81,.49)*lights;
      }
      col=mix(col,line.rgb,line.a*mix(.84,.53,limb));
      // 蓝色空气透视、日落暖边与太阳方向同步。夜面保留微弱的轮廓。
      float haze=pow(limb,2.55);
      vec3 air=mix(vec3(.06,.14,.31),vec3(.28,.60,.98),day);
      col=mix(col,air,haze*.49);
      col+=vec3(.23,.45,.61)*pow(limb,10.)*(.32+.68*day);
      col+=dusk*vec3(.23,.081,.022)*(.37+.63*limb)*(1.-metric*political);
      gl_FragColor=vec4(col,1.);
    }`
});
var earth=new THREE.Mesh(new THREE.SphereGeometry(1,192,112),earthMat);
scene.add(earth);
// 视线到球心的最短距离决定大气厚度，缩放时始终贴合球沿。
var atmosphere=new THREE.Mesh(new THREE.SphereGeometry(1.22,128,72),new THREE.ShaderMaterial({
  side:THREE.BackSide, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
  uniforms:{light:{value:SDIR},level:detail},vertexShader:globeVertex,
  fragmentShader:`
    varying vec3 surface;
    uniform vec3 light;
    uniform float level;
    void main(){
      vec3 ray=normalize(surface-cameraPosition);
      vec3 tangent=cameraPosition-dot(cameraPosition,ray)*ray;
      float alt=max(length(tangent)-1.,0.);
      float sun=dot(normalize(tangent),light);
      float lit=smoothstep(-.36,.76,sun);
      vec3 sky=mix(vec3(.075,.22,.51),vec3(.41,.76,1.),lit);
      float glow=.68*exp(-alt*126.)+.22*exp(-alt*30.)+.058*exp(-alt*12.);
      gl_FragColor=vec4(sky,glow*(.45+.7*lit)*(1.-smoothstep(.16,.21,alt)));
    }`
}));
atmosphere.renderOrder=-1;
scene.add(atmosphere);

/* 三档共用视角和拾取几何体，切换光向时做平滑过渡。 */
function applyQuality(){
  perfMode=quality===0;
  detail.value=quality;
  galaxy.visible=!perfMode;
  starField.geometry.setDrawRange(0,perfMode?8500:Infinity);
  if(typeof LINK!=='undefined') LINK.group.visible=!perfMode&&!CV.open;
  qualityBadge();
  markDirty();
}
function stepOrbit(dt,moving){
  var target=quality===2?1:0;
  if(exposure!==target){
    exposure+=(target-exposure)*(1.-Math.exp(-dt*6.8));
    if(reducedMotion.matches||Math.abs(target-exposure)<.002) exposure=target;
    sunAngle.value=exposure;
    markDirty();
  }
  if(moving&&!perfMode&&!reducedMotion.matches) sceneClock.value+=dt;
  pixelScale.value=renderer.getPixelRatio();
  earthMat.uniforms.metric.value=earthMat.uniforms.atlasMode.value || DS.ind!=='cont' ? 1:0;
  camera.updateMatrix();
  lightDir.set(-.67-.28*exposure,.34+.03*exposure,.87-.67*exposure).normalize();
  SDIR.copy(lightDir).transformDirection(camera.matrix);
}

/* 固定种子使星空连续。多尺度尘带先画入静态纹理，星点用着色器处理。 */
var galaxy, starField;
(function buildSky(){
  var seed=31907;
  function rand(){ seed=seed*16807%2147483647; return seed/2147483647; }
  var w=1024,h=256,cv=document.createElement('canvas');
  cv.width=w; cv.height=h;
  var ctx=cv.getContext('2d'), im=ctx.createImageData(w,h);
  var field=new Float32Array(w*h);
  for(var f=8;f<=512;f*=2){
    var grid=new Float32Array(f*(f/4+1)), gain=.42*Math.pow(f/8,-.36);
    for(var i=0;i<grid.length;i++) grid[i]=rand()-.5;
    for(var y=0;y<h;y++){
      var q=y*f/w,j=Math.floor(q)*f,fy=q-Math.floor(q);
      fy=fy*fy*(3-2*fy);
      for(var x=0;x<w;x++){
        var p=x*f/w,k=Math.floor(p),l=(k+1)%f,fx=p-k;
        fx=fx*fx*(3-2*fx);
        field[y*w+x]+=gain*((grid[j+k]*(1-fx)+grid[j+l]*fx)*(1-fy)+(grid[j+f+k]*(1-fx)+grid[j+f+l]*fx)*fy);
      }
    }
  }
  for(var y=0;y<h;y++) for(var x=0;x<w;x++){
    var i=y*w+x, noise=field[i], b=(y/h-.5)*2+noise*.32, z=x/w*6.283;
    var mist=Math.pow(Math.max(.05,.47+noise+rand()*.12),2)*Math.exp(-b*b*11);
    mist*=1-.77*Math.exp(-Math.pow((b+field[y*w+(x+57)%w]*.72)*17,2));
    im.data[4*i]=3+mist*(38+12*Math.sin(4*z));
    im.data[4*i+1]=6+mist*(52+14*Math.cos(z));
    im.data[4*i+2]=15+mist*(89+18*Math.cos(3*z));
    im.data[4*i+3]=255;
  }
  ctx.putImageData(im,0,0);
  var skyMap=new THREE.CanvasTexture(cv);
  skyMap.wrapS=THREE.RepeatWrapping;
  galaxy=new THREE.Mesh(new THREE.SphereGeometry(680,96,56),new THREE.ShaderMaterial({
    side:THREE.BackSide,depthWrite:false,uniforms:{dust:{value:skyMap}},
    vertexShader:globeVertex,
    fragmentShader:`
      uniform sampler2D dust;
      varying vec2 atlasUV;
      void main(){
        vec2 p=vec2(atlasUV.x,clamp(.5+(atlasUV.y-.5)*3.,.002,.998));
        gl_FragColor=vec4(texture2D(dust,p).rgb,1.);
      }`
  }));
  galaxy.rotation.z=.41;
  galaxy.rotation.x=.54;
  galaxy.renderOrder=-5;
  scene.add(galaxy);
  var count=21500, pts=new Float32Array(count*3), info=new Float32Array(count*3);
  for(var i=0;i<count;i++){
    var a=rand()*Math.PI*2, clustered=i>=15000;
    var u=clustered?(rand()+rand()+rand()-1.5)*.235:rand()*2-1;
    var v=Math.sqrt(1-u*u), r=280+160*rand();
    pts[3*i]=r*v*Math.cos(a); pts[3*i+1]=u*r; pts[3*i+2]=r*v*Math.sin(a);
    info[3*i]=Math.pow(rand(),5)*(clustered ? .48 : 1);
    info[3*i+1]=rand(); info[3*i+2]=rand()*6.283;
  }
  var geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(pts,3));
  geometry.setAttribute('stellar',new THREE.BufferAttribute(info,3));
  starField=new THREE.Points(geometry,new THREE.ShaderMaterial({
    transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,
    uniforms:{clock:sceneClock,ratio:pixelScale,level:detail},
    vertexShader:`
      attribute vec3 stellar;
      uniform float clock, ratio, level;
      varying vec3 tone;
      varying float size, mag, energy;
      void main(){
        mag=stellar.x;
        tone=mix(vec3(.59,.76,1.),vec3(.96,.97,1.),smoothstep(0.,.61,stellar.y));
        tone=mix(tone,vec3(1.,.79,.57),smoothstep(.77,1.,stellar.y));
        energy=(.24+.13*stellar.y+.76*mag)*(.93+.07*sin(stellar.z+clock*(.6+stellar.y)));
        size=level<.5?4.:mix(4.,24.,pow(mag,2.));
        gl_PointSize=size*ratio;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 tone;
      varying float size, mag, energy;
      void main(){
        vec2 p=abs(gl_PointCoord-.5)*size;
        float d=length(p), rad=.49+.48*mag;
        float core=exp(-d*d/(rad*rad));
        float bloom=.28*mag*exp(-d/(.8+1.85*mag));
        float rays=.30*smoothstep(.78,1.,mag)*exp(-min(p.x,p.y)*4.-d*.27);
        float a=(core+bloom+rays)*(1.-smoothstep(size*.34,size*.50,d));
        gl_FragColor=vec4(tone+core*.16,a*energy);
      }`
  }));
  starField.rotation.copy(galaxy.rotation);
  starField.renderOrder=-3;
  scene.add(starField);
})();
applyQuality();
