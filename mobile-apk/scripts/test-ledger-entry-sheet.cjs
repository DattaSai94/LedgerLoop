// Reuse the synthetic report harness; all records live only in the browser's memory.
const fs=require('node:fs'),path=require('node:path');
let base=fs.readFileSync(path.join(__dirname,'test-report-ui.cjs'),'utf8');
// Model the acknowledged Firestore response without contacting production.
base=base.replace('return result.result;',`if(['saveLedgerEntry','updateLedgerEntry'].includes(name)){result.result.currentBalance=LedgerFirestoreEngine.run('getLedger',[{customer:args[0].customer}],state).result.summary.closingBalance;result.result.ledgerSync=LedgerFirestoreEngine.run('getLedgerSnapshot',[args[1]||{}],state).result;}return result.result;`);
const start=base.indexOf("await page.goto('https://ledgerloop.test/')");
const suite=String.raw`
await page.goto('https://ledgerloop.test/');
await page.evaluate(()=>{
 const run=(name,args)=>{const output=LedgerFirestoreEngine.run(name,args,state);for(const change of output.changes)state[change.table]=change.rows;};
 run('saveLedgerCustomer',[{name:'Sample Stationery',partyType:'Customer',mobile:'9000000000'}]);
 for(const entry of [{kind:'gave',amount:12450,date:'2026-10-24',description:'Goods supplied',reference:'INV-108'},{kind:'got',amount:4000,date:'2026-10-25',description:'Payment received',paymentMode:'UPI'},{kind:'gave',amount:850,date:'2026-10-26',description:'You gave',reference:'INV-112'}])run('saveLedgerEntry',[{customer:'Sample Stationery',...entry}]);
});
await page.locator('[data-shell-tab=ledger]').click();
await page.locator('.ledger-open[data-name="Sample Stationery"]').click();
await page.locator('[data-party-transactions="Sample Stationery"]').click();
await page.waitForFunction(()=>document.querySelectorAll('#statementEntries .statement-entry').length===3);
const sheet=page.locator('#ledgerEntrySheet'),form=page.locator('#ledgerEntryFormInner');
await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(300);
assert.equal(await page.locator('#statementEntries').evaluate(e=>{const bottom=document.querySelector('.statement-bottom').getBoundingClientRect().top;return [...e.querySelectorAll('.statement-entry')].every(row=>row.getBoundingClientRect().bottom<=bottom);}),true,'Three sample transactions fit above the phone action bar');
assert.match(await page.locator('#statementBalance').textContent(),/9,300/);
assert.match(await page.locator('#statementTotalGave').textContent(),/13,300/);
assert.match(await page.locator('#statementTotalGot').textContent(),/4,000/);
if(process.env.LEDGER_SCREENSHOT_DIR){fs.mkdirSync(process.env.LEDGER_SCREENSHOT_DIR,{recursive:true});await page.screenshot({path:process.env.LEDGER_SCREENSHOT_DIR+'/statement.png',fullPage:false,animations:'disabled'});}
for(const [button,kind] of [['statementGave','gave'],['statementGot','got']]){
 await page.waitForTimeout(300);const scrollBefore=await page.evaluate(()=>scrollY);await page.locator('#'+button).click();await sheet.waitFor({state:'visible'});await page.waitForTimeout(200);
 assert.equal(await page.evaluate(()=>scrollY),scrollBefore,'Opening the sheet preserves statement scroll');
 assert.equal(await form.locator('[name=kind]').getAttribute('type'),'hidden');
 assert.equal(await form.locator('[name=kind]').inputValue(),kind);
 assert.equal(await form.locator('[name=customer]').inputValue(),'Sample Stationery');
 await page.waitForFunction(()=>document.activeElement===document.querySelector('#ledgerEntryFormInner [name=amount]'));
 assert.equal(await page.locator('#ledgerEntryDetails').evaluate(e=>e.open),false);
 assert.equal(await sheet.locator('select:visible').count(),0,'No repeated party or transaction dropdown');
 await sheet.evaluate(e=>Promise.all(e.getAnimations().map(a=>a.finished.catch(()=>{}))));
 const fits=await sheet.evaluate(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1&&e.scrollHeight<=e.clientHeight+1;});
 assert.equal(fits,true,'Collapsed entry sheet fits without scrolling');
 assert.ok(await sheet.evaluate(e=>e.getBoundingClientRect().height)<=360,'Phone entry sheet stays compact');
 if(kind==='got'&&process.env.LEDGER_SCREENSHOT_DIR){await form.locator('[name=amount]').fill('250');await page.screenshot({path:process.env.LEDGER_SCREENSHOT_DIR+'/entry-sheet.png',animations:'disabled'});}
 await page.evaluate(()=>mobileInvoiceBack());await sheet.waitFor({state:'hidden'});
 assert.equal(await page.locator('#ledgerPage').evaluate(e=>e.classList.contains('ledger-detail-open')),true);
}
assert.equal(await page.evaluate(()=>state.Ledger.length),4,'Cancel and Back do not save');
const balanceReadsBefore=await page.evaluate(()=>calls.filter(c=>c.name==='getLedger').length);
await page.locator('#statementGot').click();await form.locator('[name=amount]').fill('250');
await form.locator('button[type=submit]').click();await sheet.waitFor({state:'hidden'});
await page.waitForFunction(()=>state.Ledger.length===5);
assert.equal(await page.evaluate(()=>calls.filter(c=>c.name==='saveLedgerEntry').at(-1).args[0].kind),'got');
await page.waitForFunction(()=>document.querySelector('#statementBalance').textContent.includes('9,050'));
assert.equal(await page.evaluate(()=>calls.filter(c=>c.name==='getLedger').length),balanceReadsBefore,'Acknowledged save does not request the balance again');
assert.equal(await page.locator('#ledgerNoticeWhatsApp').count(),0,'No post-save WhatsApp button');
assert.equal(await page.locator('#ledgerNoticeTitle').textContent(),'Entry saved');
if(process.env.LEDGER_SCREENSHOT_DIR)await page.screenshot({path:process.env.LEDGER_SCREENSHOT_DIR+'/save-confirmation.png',animations:'disabled'});
assert.ok(await page.locator('#ledgerTransactionNotice').evaluate(e=>e.getBoundingClientRect().height)<=42,'Confirmation stays compact');
await page.locator('#statementGave').click();await form.locator('[name=amount]').fill('800');
await page.evaluate(()=>window.failMethods=['saveLedgerEntry']);await form.locator('button[type=submit]').click();
await page.waitForFunction(()=>document.querySelector('#ledgerEntryMsg').textContent.includes('Synthetic connection failure'));
assert.equal(await sheet.evaluate(e=>e.open),true,'Failure keeps sheet and values');
assert.equal(await form.locator('[name=amount]').inputValue(),'800');
assert.equal(await page.evaluate(()=>state.Ledger.length),5,'Failure does not add a transaction');
await page.evaluate(()=>window.failMethods=[]);await form.locator('button[type=submit]').click();await sheet.waitFor({state:'hidden'});
await page.waitForFunction(()=>state.Ledger.length===6);
await page.waitForFunction(()=>document.querySelector('#statementBalance').textContent.includes('9,850'));
const entryId=await page.evaluate(()=>state.Ledger.at(-1)[0]);
await page.locator('[data-transaction-edit="'+entryId+'"]').click();await page.locator('#entryDetailsEdit').click();await sheet.waitFor({state:'visible'});
assert.equal(await form.locator('[name=kind]').inputValue(),'gave');
await form.locator('[name=amount]').fill('900');await form.locator('button[type=submit]').click();await sheet.waitFor({state:'hidden'});
await page.waitForFunction(()=>document.querySelector('#statementBalance').textContent.includes('9,950'));
assert.equal(await page.evaluate(()=>state.Ledger.length),6,'Edit updates the existing transaction');
assert.equal(await page.locator('#ledgerNoticeTitle').textContent(),'Entry updated');
await page.waitForFunction(()=>document.querySelector('#ledgerTransactionNotice').hidden,undefined,{timeout:4000});
for(const width of [320,390,768,1280]){
 await page.setViewportSize({width,height:844});await page.locator('#statementGot').click();await sheet.waitFor({state:'visible'});await sheet.evaluate(e=>Promise.all(e.getAnimations().map(a=>a.finished.catch(()=>{}))));
 assert.equal(await sheet.evaluate(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1;}),true,'Sheet fits viewport '+width);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'No horizontal overflow '+width);
 await page.locator('#ledgerEntryClose').click();await sheet.waitFor({state:'hidden'});
}
await page.evaluate(()=>mobileInvoiceBack());
await page.locator('#ledgerAddGot').click();await sheet.waitFor({state:'visible'});
assert.equal(await form.locator('[name=kind]').inputValue(),'got');
assert.equal(await form.locator('[name=customer]').inputValue(),'','Overview does not reuse a previous party silently');
assert.equal(await form.locator('[name=customer]').isVisible(),true);
await form.locator('[name=customer]').selectOption('Sample Stationery');
assert.equal(await page.locator('#ledgerEntryParty').textContent(),'Sample Stationery');
await page.locator('#ledgerEntryClose').click();
assert.deepEqual(errors,[],'No page errors');
console.log('PASS: statement totals, preset Gave/Got, focus, compact sheet, cancel/Back, save, failure/retry, edit and 320–1280px layouts');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});`;
eval(base.slice(0,start)+suite);
