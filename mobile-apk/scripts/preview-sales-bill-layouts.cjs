// Synthetic alternatives only: renderer/layout selections do not change the production app.
const fs=require('fs'),path=require('path'),{chromium}=require('playwright');
(async()=>{
 const root=path.resolve(__dirname,'../..'),html=fs.readFileSync(root+'/outputs/Index.deploy.html','utf8'),a=html.indexOf('  let salesBillFontsReady;'),b=html.indexOf('  async function downloadBillJpg',a),source=html.slice(a,b),renderer=source.slice(source.indexOf('  function makeBillImage')).replaceAll('#145146','#152d50').replaceAll('#24705d','#245da0').replaceAll('#eaf3ed','#eef1e7').replaceAll('#f3f8f5','#f7f7f0');
 const test=fs.readFileSync(root+'/mobile-apk/scripts/test-sales-bill-image.cjs','utf8'),sample=new Function('return '+test.match(/const sample=([\s\S]*?);\n  const result/)[1])();
 const out=process.env.LEDGER_SCREENSHOT_DIR||root+'/outputs/previews/Sales_Bill_Classic_Layouts';fs.mkdirSync(out,{recursive:true});
 const layouts=[{name:'Earlier Classic',file:'earlier-classic',mode:'original'},{name:'Traditional Ruled',file:'traditional-ruled',mode:'ruled'},{name:'Simple Letterhead',file:'simple-letterhead',mode:'letterhead'}];
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true});try{
  const page=await browser.newPage();await page.goto('about:blank');await page.addStyleTag({content:html.match(/<style id="sales-bill-roboto-fonts">([\s\S]*?)<\/style>/)[1]});await page.addScriptTag({content:source+'window.prepareBillFonts=prepareSalesBillFonts;'});await page.evaluate(()=>prepareBillFonts());
  const results=await page.evaluate(({layouts,renderer,sample})=>{
   window.__accountBusinessName='Sample Traders';window.AndroidBridge={};window.billLayoutCanvases=[];
   return layouts.map(layout=>{
    let variant=renderer;
    if(layout.mode!=='original'){
     variant=variant.replace("ctx.fillStyle='#152d50';ctx.fillRect(0,0,width,headerBottom);","ctx.fillStyle='#fff';ctx.fillRect(0,0,width,headerBottom);");
     variant=variant.replace("ctx.fillStyle='#eef1e7'","ctx.fillStyle='#f0f1f2'").replace("text(['ITEM'],60", "text(['ITEM'],60");
     variant=variant.split("'#245da0'").join("'#343b42'").replace("ctx.fillStyle=index%2?'#f7f7f0':'#fffefa'","ctx.fillStyle='#fff'");
     variant=variant.replace('y+=row.height;',"y+=row.height;ctx.strokeStyle='#b9bec4';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(margin,y);ctx.lineTo(right,y);ctx.stroke();");
    }
    if(layout.mode==='ruled'){
     variant=variant.replace("text(brand,margin,brandTop,42,true,'#fff');text(['BILL'],margin,billTitleTop,32,false,'#fff');", "text(brand,width/2,brandTop,42,true,'#252a2d','center');text(['BILL'],width/2,billTitleTop,32,true,'#252a2d','center');ctx.strokeStyle='#4b5158';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(margin,headerBottom-12);ctx.lineTo(right,headerBottom-12);ctx.stroke();");
     variant=variant.replace('text(quantityLines,margin,totalsTop,32);',"ctx.strokeStyle='#a4abb3';ctx.lineWidth=1;ctx.strokeRect(margin,tableTop,1180,tableBottom-tableTop);for(const x of [620,740,860,1030]){ctx.beginPath();ctx.moveTo(x,tableTop);ctx.lineTo(x,tableBottom);ctx.stroke();}text(quantityLines,margin,totalsTop,32);");
    }
    if(layout.mode==='letterhead'){
     variant=variant.replace('wrap(business,1180,42,true)','wrap(business,1000,42,true)').replace('headerBottom=billTitleTop+60','headerBottom=brandTop+brand.length*52+28');
     variant=variant.replace("text(brand,margin,brandTop,42,true,'#fff');text(['BILL'],margin,billTitleTop,32,false,'#fff');", "text(brand,margin,brandTop,42,true,'#152d50');text(['BILL'],right,brandTop+10,32,true,'#152d50','right');ctx.strokeStyle='#152d50';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(margin,headerBottom-8);ctx.lineTo(right,headerBottom-8);ctx.stroke();");
     variant=variant.replace("text(netLines,right,netTop,44", "ctx.strokeStyle='#a4abb3';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(right-580,netTop-12);ctx.lineTo(right,netTop-12);ctx.stroke();text(netLines,right,netTop,44");
    }
    const render=new Function('return ('+variant+')')(),before=JSON.stringify(sample),canvas=render(sample);if(JSON.stringify(sample)!==before)throw Error('Preview mutated its sample');billLayoutCanvases.push(canvas);return {name:layout.name,file:layout.file,width:canvas.width,height:canvas.height,image:canvas.toDataURL('image/jpeg',0.95)};
   });
  },{layouts,renderer,sample});
  for(const result of results)fs.writeFileSync(out+'/'+result.file+'.jpg',Buffer.from(result.image.split(',')[1],'base64'));
  const comparison=await page.evaluate(layouts=>{const c=document.createElement('canvas');c.width=2100;const x=c.getContext('2d'),scale=650/1280;c.height=Math.ceil(Math.max(...billLayoutCanvases.map(v=>v.height))*scale)+106;x.fillStyle='#e9edf1';x.fillRect(0,0,c.width,c.height);layouts.forEach((layout,i)=>{const left=26+i*700;x.fillStyle='#263644';x.font='700 26px "Ledger Bill Roboto"';x.textBaseline='top';x.fillText(String.fromCharCode(65+i)+'. '+layout.name,left,24);x.drawImage(billLayoutCanvases[i],left,72,650,billLayoutCanvases[i].height*scale);});return c.toDataURL('image/png');},layouts);
  fs.writeFileSync(out+'/layout-comparison.png',Buffer.from(comparison.split(',')[1],'base64'));
  fs.writeFileSync(out+'/preview.html','<!doctype html><html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Classic Sales Bill layouts</title><style>body{font:16px Arial;margin:0;background:#edf0f4;color:#203040}nav{position:sticky;top:0;display:flex;flex-wrap:wrap;gap:8px;padding:12px;background:white}button{padding:12px;border:1px solid #ccd5df;border-radius:8px;background:white;cursor:pointer}button[aria-pressed=true]{background:#152d50;color:white}img{display:block;width:min(100%,900px);height:auto;margin:20px auto}p{padding:0 16px}</style><nav>'+results.map((r,i)=>'<button data-src="'+r.file+'.jpg">'+String.fromCharCode(65+i)+'. '+r.name+'</button>').join('')+'</nav><p>Preview alternatives · Synthetic sample · Larger Roboto text; separate Qty and PCS.</p><img src="earlier-classic.jpg" alt="Classic bill layout"><script>document.querySelectorAll("button").forEach((b,i)=>{b.setAttribute("aria-pressed",String(i===0));b.onclick=()=>{document.querySelector("img").src=b.dataset.src;document.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));};});</script></html>');
  console.log(JSON.stringify(results.map(({image,...r})=>r)));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
