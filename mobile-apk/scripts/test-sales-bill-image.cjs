const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{
 const root=path.resolve(__dirname,'../..'),html=fs.readFileSync(path.join(root,'outputs/Index.deploy.html'),'utf8');
 const a=html.indexOf('  let salesBillFontsReady;'),b=html.indexOf('\n  async function downloadBillJpg',a);assert.ok(a>0&&b>a);
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 try{
  const page=await browser.newPage();await page.goto('about:blank');
  const fonts=html.match(/<style id="sales-bill-roboto-fonts">([\s\S]*?)<\/style>/);assert.ok(fonts,'Offline Roboto faces are bundled');await page.addStyleTag({content:fonts[1]});
  await page.addScriptTag({content:html.slice(a,b)+'\nwindow.renderSalesBill=makeBillImage;window.prepareBillFonts=prepareSalesBillFonts;'});
  await page.evaluate(()=>prepareBillFonts());assert.equal(await page.evaluate(()=>document.fonts.check('400 30px "Ledger Bill Roboto"')&&document.fonts.check('500 30px "Ledger Bill Roboto"')&&document.fonts.check('700 30px "Ledger Bill Roboto"')),true,'App font loader prepares all three bundled weights');
  const sample={party:'Demo Book Centre',billNumber:'SB-0148',date:'2026-10-26',items:[{itemName:'Classic writing slates',itemQuantity:12,itemPcs:10,itemPrice:42.5},{itemName:'Premium ruled writing pads, A4 size — pack of twelve',itemQuantity:6,itemPcs:12,itemPrice:28},{itemName:'Drawing pencils',itemQuantity:3,itemPcs:10,itemPrice:15}],amount:7566,transportLess:166};
  const result=await page.evaluate(data=>{
   window.__accountBusinessName='Sample Traders';window.AndroidBridge={};
   const original=CanvasRenderingContext2D.prototype.fillText,calls=[];
   CanvasRenderingContext2D.prototype.fillText=function(text,x,y,maxWidth){calls.push({text:String(text),x,y,font:this.font,color:this.fillStyle,align:this.textAlign,width:this.measureText(text).width,maxWidth});return original.apply(this,arguments);};
   const before=JSON.stringify(data),canvas=renderSalesBill(data),image=canvas.toDataURL('image/jpeg',0.94);
   CanvasRenderingContext2D.prototype.fillText=original;
   return {width:canvas.width,height:canvas.height,calls,image,unchanged:JSON.stringify(data)===before};
  },sample);
  assert.ok(result.calls.some(c=>c.text==='QTY')&&result.calls.some(c=>c.text==='PCS'),'Qty and PCS have separate headers');
  assert.ok(result.calls.some(c=>c.x===560&&c.text==='12')&&result.calls.some(c=>c.x===650&&c.text==='10'),'Qty and PCS values occupy separate columns');
  assert.equal(result.width,1080);assert.equal(result.unchanged,true);assert.ok(result.height<800,'Three-item formal bill stays compact');
  assert.ok(result.image.startsWith('data:image/jpeg;base64,'));
  assert.ok(result.calls.every(c=>c.font.includes('Ledger Bill Roboto')),'Bill text uses Roboto');
  assert.ok(result.calls.some(c=>c.text==='Thank you for your order'&&c.color==='#28654a'&&c.font.includes('26px')),'Thank-you message is highlighted');
  assert.ok(result.calls.some(c=>c.text==='₹ 7,400.00'&&c.font.includes('32px')),'Total payable is correct and prominent');
  assert.ok(result.calls.some(c=>c.text==='− ₹ 166.00'),'Transport deduction retained');
  assert.ok(result.calls.some(c=>c.text==='Date: 26/10/2026'),'Date remains unambiguous');
  for(const item of sample.items){const names=result.calls.filter(c=>c.x===56&&c.font.includes('30px')).map(c=>c.text).join('').replace(/\s/g,'');assert.ok(names.includes(item.itemName.replace(/\s/g,'')),'Full item name is retained');}
  for(const c of result.calls){assert.equal(c.maxWidth,undefined,'Canvas does not squeeze text into small columns');const left=c.align==='right'?c.x-c.width:c.align==='center'?c.x-c.width/2:c.x;assert.ok(left>=15&&left+c.width<=result.width-15,'Text stays within the image: '+c.text);assert.ok(c.y>=0&&c.y+parseFloat(c.font.match(/(\d+)px/)[1])<=result.height,'Text stays above the bottom');}
  const longName='ExtraLongUnbrokenSyntheticProductName'.repeat(5);
  const long=await page.evaluate(data=>{
   const calls=[],original=CanvasRenderingContext2D.prototype.fillText;
   CanvasRenderingContext2D.prototype.fillText=function(text,x,y){calls.push({text:String(text),x,y,font:this.font});return original.apply(this,arguments);};
   const canvas=renderSalesBill(data);CanvasRenderingContext2D.prototype.fillText=original;
   return {height:canvas.height,calls};
  },{...sample,party:'Synthetic Customer With A Long Account Name '.repeat(3),items:[{itemName:longName,itemQuantity:1,itemPcs:1,itemPrice:1234.5}],amount:1234.5,transportLess:0});
  assert.ok(long.calls.filter(c=>c.x===56&&c.font.includes('30px')).map(c=>c.text).join('')===longName,'Long unbroken item names wrap without truncation');
  assert.ok(long.calls.some(c=>c.text==='₹ 1,234.50'),'No-deduction total retained');
  const out=process.env.LEDGER_SCREENSHOT_DIR;
  if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'sales-bill.jpg'),Buffer.from(result.image.split(',')[1],'base64'));await page.setViewportSize({width:390,height:844});await page.setContent('<style>body{margin:0;background:#eef2ef;padding:12px;box-sizing:border-box}img{display:block;width:100%;height:auto}</style><img alt="Synthetic Sales Bill preview">');await page.locator('img').evaluate((e,src)=>{e.src=src},result.image);await page.locator('img').screenshot({path:path.join(out,'sales-bill-phone.png')});}
  console.log('PASS: larger Sales Bill JPG typography, correct totals/date, full long names, no squeezing/clipping, unchanged bill values and JPEG export');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
