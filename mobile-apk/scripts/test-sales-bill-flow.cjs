// Full Sales Bill/JPG workflow using synthetic records and mocked native bridges.
const fs=require('node:fs'),path=require('node:path');
let base=fs.readFileSync(path.join(__dirname,'test-report-ui.cjs'),'utf8');
base=base.replace('const result=LedgerFirestoreEngine.run(name,args,state);',"if(name==='saveBill')args[0]._uploadedPictureUrl=args[0].pictureData;const result=LedgerFirestoreEngine.run(name,args,state);");
const start=base.indexOf("await page.goto('https://ledgerloop.test/')");
const suite=String.raw`
await page.goto('https://ledgerloop.test/');
await page.evaluate(()=>{
 const o=LedgerFirestoreEngine.run('saveCustomer',[{clientName:'Synthetic Bill Customer',cellNo:'9000000000'}],state);for(const c of o.changes)state[c.table]=c.rows;
 window.nativeImages=[];window.nativeImageFailure=false;
 for(const name of ['saveImageBase64','shareImageBase64'])AndroidBridge[name]=(...args)=>{if(nativeImageFailure)throw Error('Synthetic image bridge failure');nativeImages.push({name,args});};
 const original=document.fonts.load.bind(document.fonts);window.fontReleases=[];document.fonts.load=(...args)=>new Promise((resolve,reject)=>fontReleases.push(()=>original(...args).then(resolve,reject)));
});
const failures=[];async function check(name,fn){try{await fn();console.log('PASS '+name);}catch(error){failures.push(name+': '+error.message);console.log('FAIL '+name+': '+error.message);}}
async function rowAction(action,scope='#billList'){await page.locator(scope+' [data-invoice-row-more]').first().click();await page.locator('[data-invoice-menu-choice='+action+']').click();}
async function closePreview(){await page.locator('.transaction-picture-dialog [aria-label="Close preview"]').click();await page.locator('.transaction-picture-dialog').waitFor({state:'detached'});}
await page.locator('#goBills').click();await page.locator('#billsAdd').click();
const form=page.locator('#billForm');await form.locator('[name=party]').selectOption('Synthetic Bill Customer');await form.locator('[name=billNumber]').fill('SB-TEST-01');await form.locator('[name=date]').fill('2026-10-26');
async function fillItem(index,item){const row=form.locator('.bill-item').nth(index);for(const [key,value] of Object.entries(item))await row.locator('[data-field='+key+']').fill(String(value));}
await fillItem(0,{name:'Synthetic slate',quantity:12,pcs:10,price:42.5});
for(const width of [320,390,768,1280]){await page.setViewportSize({width,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'Compact bill fits '+width);}
await page.setViewportSize({width:390,height:844});await page.evaluate(()=>scrollTo(0,0));assert.equal(await form.locator('[type=submit]').evaluate(e=>e.getBoundingClientRect().bottom<=document.querySelector('.app-shell-bottom').getBoundingClientRect().top),true,'Save is above the phone navigation');
if(process.env.LEDGER_SCREENSHOT_DIR){fs.mkdirSync(process.env.LEDGER_SCREENSHOT_DIR,{recursive:true});await page.screenshot({path:process.env.LEDGER_SCREENSHOT_DIR+'/compact-sales-form.png',animations:'disabled'});}
await page.locator('#billAddItem').click();await fillItem(1,{name:'Synthetic writing pads',quantity:6,pcs:12,price:28});await form.locator('[name=transportLess]').fill('116');
assert.equal(await form.locator('[name=amount]').inputValue(),'7116.00');assert.match(await page.locator('#billNetAmount').textContent(),/7000.00/);
await page.waitForFunction(()=>!!localStorage.getItem('mobileInvoiceSalesBillDraftV1'));
await page.evaluate(()=>window.failMethods=['saveBill']);await form.locator('[type=submit]').click();await page.waitForFunction(()=>fontReleases.length===3);
assert.equal(await page.evaluate(()=>calls.filter(c=>c.name==='saveBill').length),0,'Saving waits for all three Roboto fonts');assert.equal(await form.locator('[type=submit]').isDisabled(),true);
await page.evaluate(()=>fontReleases.forEach(release=>release()));await page.waitForFunction(()=>document.querySelector('#billStatus').textContent.includes('Synthetic connection failure'));
assert.equal(await form.locator('[type=submit]').isEnabled(),true);assert.equal(await form.locator('[name=amount]').inputValue(),'7116.00');assert.equal(await page.evaluate(()=>state.Bills.length),1,'Failure does not save a bill');
await page.evaluate(()=>window.failMethods=[]);await form.locator('[type=submit]').click();await page.locator('.transaction-picture-dialog').waitFor({state:'visible'});
const id=await page.evaluate(()=>state.Bills[1][0]);assert.equal(await page.evaluate(()=>state.Bills.length),2);assert.equal(await page.evaluate(()=>state.Ledger.length),2);
assert.equal(await page.evaluate(()=>state.Ledger[1][4]),7000);assert.equal(await page.evaluate(()=>calls.filter(c=>c.name==='saveBill')[0].args[0].billId===calls.filter(c=>c.name==='saveBill')[1].args[0].billId),true,'Retry retains request identity');
const firstImage=await page.locator('.transaction-picture-dialog img').getAttribute('src');assert.ok(firstImage.startsWith('data:image/jpeg;base64,'));
assert.equal(await page.locator('.transaction-picture-dialog img').evaluate(async e=>{await e.decode();return e.naturalWidth}),1080);
await page.locator('.transaction-picture-dialog').getByText('Download picture',{exact:true}).click();await page.locator('.transaction-picture-dialog').getByText('Share to WhatsApp',{exact:true}).click();
assert.equal(await page.evaluate(()=>nativeImages.length),2);assert.equal(await page.evaluate(()=>nativeImages[0].args[0]===nativeImages[1].args[0]),true);await closePreview();
assert.equal(await form.locator('[name=party]').inputValue(),'','Saved customer is cleared immediately');assert.equal(await form.locator('[data-field=name]').first().inputValue(),'','Saved items are cleared immediately');assert.equal(await form.locator('[name=billNumber]').inputValue(),'','Saved bill number is cleared');
await check('Successful save clears the draft',async()=>assert.equal(await page.evaluate(()=>localStorage.getItem('mobileInvoiceSalesBillDraftV1')),null));
await page.locator('#billsAdd').click();await check('Next bill starts fresh',async()=>{assert.equal(await form.locator('[data-field=name]').first().inputValue(),'');assert.equal(await page.evaluate(()=>getBillDraftRequestId()),'');});
await page.locator('#billCancel').click();
// A legacy saved draft must never silently refill a new bill after an upgrade.
await page.evaluate(()=>localStorage.setItem('mobileInvoiceSalesBillDraftV1',JSON.stringify({billId:'STALE-DRAFT',billNumber:'OLD-01',party:'Synthetic Bill Customer',date:'2026-10-01',items:[{itemName:'Old item',itemQuantity:2,itemPcs:3,itemPrice:4}]})));
await page.locator('#billsAdd').click();await page.waitForTimeout(600);
assert.equal(await form.locator('[name=party]').inputValue(),'');assert.equal(await form.locator('[data-field=name]').first().inputValue(),'');assert.equal(await page.evaluate(()=>getBillDraftRequestId()),'');
await page.locator('#billRestoreDraft').click();await page.waitForFunction(()=>document.querySelector('#billForm').elements.party.value==='Synthetic Bill Customer');
assert.equal(await form.locator('[data-field=name]').first().inputValue(),'Old item');assert.equal(await page.evaluate(()=>getBillDraftRequestId()),'STALE-DRAFT');
await page.locator('#billDiscardDraft').click();assert.equal(await form.locator('[data-field=name]').first().inputValue(),'');assert.equal(await page.evaluate(()=>localStorage.getItem('mobileInvoiceSalesBillDraftV1')),null);
await page.locator('#billCancel').click();
await rowAction('salesEdit');await form.locator('[name=party]').selectOption('Synthetic Bill Customer');await fillItem(0,{quantity:13});await form.locator('[type=submit]').click();await page.locator('.transaction-picture-dialog').waitFor({state:'visible'});
const updatedImage=await page.locator('.transaction-picture-dialog img').getAttribute('src');assert.notEqual(updatedImage,firstImage);assert.equal(await page.evaluate(()=>state.Bills.length),2);assert.equal(await page.evaluate(()=>state.Ledger.length),2);assert.equal(await page.evaluate(()=>state.Ledger[1][0]),id);assert.equal(await page.evaluate(()=>state.Ledger[1][4]),7425);assert.equal(await page.evaluate(()=>state.Ledger[1][9]),updatedImage);await closePreview();
await rowAction('salesPreview');assert.equal(await page.locator('.transaction-picture-dialog img').getAttribute('src'),updatedImage);await closePreview();
await rowAction('salesDownload');await page.waitForFunction(()=>nativeImages.length===3);await rowAction('salesShare');await page.waitForFunction(()=>nativeImages.length===4);
assert.equal(await page.evaluate(()=>nativeImages[2].args[0]===nativeImages[3].args[0]),true);assert.equal(await page.evaluate(()=>nativeImages[2].args[1]),'Bill-SB-TEST-01.jpg');assert.equal(await page.evaluate(()=>nativeImages[2].args[2]),'image/jpeg');
await page.evaluate(()=>window.nativeImageFailure=true);await rowAction('salesShare');await page.waitForFunction(()=>document.querySelector('#billStatus').textContent.includes('Synthetic image bridge failure'));await page.evaluate(()=>window.nativeImageFailure=false);
await page.evaluate(()=>{delete AndroidBridge.saveImageBase64;delete AndroidBridge.shareImageBase64;Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>false});});
const downloadPromise=page.waitForEvent('download');await rowAction('salesDownload');const download=await downloadPromise;assert.equal(download.suggestedFilename(),'Bill-SB-TEST-01.jpg');const file=fs.readFileSync(await download.path());assert.equal(file.subarray(0,3).toString('hex'),'ffd8ff');
await page.evaluate(()=>{window.browserShares=[];Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true});Object.defineProperty(navigator,'share',{configurable:true,value:async data=>browserShares.push({title:data.title,name:data.files[0].name,type:data.files[0].type,size:data.files[0].size})});});
await rowAction('salesShare');await page.waitForFunction(()=>browserShares.length===1);assert.equal(await page.evaluate(()=>browserShares[0].type),'image/jpeg');assert.ok(await page.evaluate(()=>browserShares[0].size)>1000);
await page.evaluate(()=>Object.defineProperty(navigator,'share',{configurable:true,value:async()=>{throw new DOMException('Cancelled','AbortError');}}));await rowAction('salesShare');await page.waitForTimeout(100);
await page.locator('[data-shell-tab=reports]').click();await page.locator('[data-report-route=history]').click();await page.waitForFunction(()=>document.querySelectorAll('#billHistoryList [data-invoice-row-more]').length===1);await rowAction('salesPreview','#billHistoryList');assert.equal(await page.locator('.transaction-picture-dialog img').getAttribute('src'),updatedImage);
if(process.env.LEDGER_SCREENSHOT_DIR){fs.mkdirSync(process.env.LEDGER_SCREENSHOT_DIR,{recursive:true});await page.screenshot({path:process.env.LEDGER_SCREENSHOT_DIR+'/saved-jpg-preview.png',animations:'disabled'});}await closePreview();
assert.deepEqual(errors,[]);assert.deepEqual(failures,[]);console.log('PASS: font wait, save/failure/retry, exact totals, linked ledger edit without duplicates, preview, native download/share payloads, JPEG browser download, web share/cancel and history preview');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});`;
eval(base.slice(0,start)+suite);
