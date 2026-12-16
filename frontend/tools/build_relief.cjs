// Input NOAA ETOPO2v2c, little endian signed 16-bit elevation in metres, north to south.
const fs=require('node:fs'),{chromium}=require('playwright-core');
const w=10800,h=5400,n=900;
const a=fs.readFileSync(process.argv[2]);
if(a.length!==w*h*2)throw Error('Expected ETOPO2v2c_i2_LSB.bin');
const z=new Int16Array(a.buffer,a.byteOffset,w*h);
const out='frontend/dist/assets/relief';
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true});
 try{
 const page=await b.newPage();
 for(let r=0;r<6;r++)for(let c=0;c<12;c++){
   const shade=Buffer.alloc(n*n);
   for(let y=0;y<n;y++){
     const lat=r*n+y,scale=1/Math.max(.23,Math.sin(Math.PI*(lat+.5)/h));
     for(let x=0;x<n;x++){
       const lon=c*n+x,i=lat*w+lon;
       let dx=(z[i+(lon===w-1?1-w:1)]-z[i+(lon===0?w-1:-1)])*scale;
       let dy=(z[lat===h-1?i:i+w]-z[lat===0?i:i-w]);
       let sun=(dx*.76+dy*.65)/Math.sqrt(43000+dx*dx+dy*dy);
       let light=128+97*sun-19*Math.min(1,Math.hypot(dx,dy)/700);
       shade[y*n+x]=Math.max(0,Math.min(255,Math.round(light)));
     }
   }
   const bits=await page.evaluate(([n,bits])=>{
    const canvas=document.createElement('canvas');canvas.width=canvas.height=n;
    const ctx=canvas.getContext('2d'),d=ctx.createImageData(n,n),s=atob(bits);
    for(let i=0;i<s.length;i++){
     d.data[4*i]=d.data[4*i+1]=d.data[4*i+2]=s.charCodeAt(i);d.data[4*i+3]=255;
    }
    ctx.putImageData(d,0,0);
    return canvas.toDataURL('image/webp',.84).split(',')[1]
   },[n,shade.toString('base64')]);
   fs.writeFileSync(out+'/'+r+'-'+c+'.webp',Buffer.from(bits,'base64'));
 }
 }finally{await b.close()}
})();
