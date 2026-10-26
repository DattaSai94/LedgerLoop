// LedgerLoop themed ledger preview and interaction checks with synthetic data only.
const fs=require('node:fs'),path=require('node:path');
const base=fs.readFileSync(path.join(__dirname,'test-report-ui.cjs'),'utf8');
const start=base.indexOf("await page.goto('https://ledgerloop.test/')");
const suite=String.raw`
await page.goto('https://ledgerloop.test/');
await page.evaluate(()=>{
 const run=(method,args)=>{const output=LedgerFirestoreEngine.run(method,args,state);for(const change of output.changes)state[change.table]=change.rows;return output.result;};
 const canvas=document.createElement('canvas');canvas.width=80;canvas.height=100;const ctx=canvas.getContext('2d');ctx.fillStyle='#e8e9e6';ctx.fillRect(0,0,80,100);ctx.fillStyle='#667268';ctx.font='12px Arial';ctx.fillText('Sample',14,32);ctx.fillText('receipt',14,50);
 const receipt=canvas.toDataURL('image/jpeg');
 run('saveLedgerCustomer',[{name:'Sample Stationery',partyType:'Customer',mobile:'9000000000'}]);
 for(const form of [{kind:'gave',amount:12450,date:'2026-10-24',reference:'INV-108',paymentMode:'Bill',description:'Bill INV-108 · Synthetic items (Qty 3, PCS 80, Price 32)',_uploadedPictureUrl:receipt},{kind:'got',amount:4000,date:'2026-10-25',paymentMode:'UPI'},{kind:'gave',amount:850,date:'2026-10-26',reference:'INV-112'}])run('saveLedgerEntry',[{customer:'Sample Stationery',...form}]);
 state.Ledger.find(row=>Number(row[5])===4000)[3]='Khatabook: You got';window.receiptEntryId=state.Ledger.find(row=>row[9]===receipt)[0];state.Ledger.find(row=>row[0]===receiptEntryId)[state.Ledger[0].indexOf('Description')]='Bill INV-108 · Synthetic items (Qty 3, PCS 80, Price 32)';window.entryShares=[];AndroidBridge.shareLedgerHistoryPdf=payload=>entryShares.push(JSON.parse(payload));
});
await page.locator('[data-shell-tab=ledger]').click();await page.locator('.ledger-open[data-name="Sample Stationery"]').click();await page.locator('[data-party-transactions="Sample Stationery"]').click();
await page.waitForFunction(()=>document.querySelectorAll('#statementEntries .statement-entry').length===3);await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(300);
assert.equal(await page.locator('#statementBack').isVisible(),true);
assert.equal(await page.locator('#statementEntries .statement-entry-title:visible').count(),0,'Redundant imported direction titles stay hidden');assert.equal(await page.evaluate(()=>state.Ledger.find(row=>Number(row[5])===4000)[3]),'Khatabook: You got','Saved imported description is preserved');
assert.equal(await page.locator('.statement-entry-title.is-bill-description').isVisible(),false,'Bill item details stay out of the statement card');assert.equal(await page.locator('[data-statement-picture]').count(),1,'Bill photo remains accessible');assert.equal(await page.evaluate(()=>state.Ledger.find(row=>row[0]===receiptEntryId)[state.Ledger[0].indexOf('Description')]),'Bill INV-108 · Synthetic items (Qty 3, PCS 80, Price 32)','Original description remains saved');
assert.equal(await page.locator('.statement-options .statement-reminder').count(),1,'Collection reminder remains available in filters');
assert.equal(await page.locator('.statement-flow-summary').isVisible(),false,'The marked totals row is removed from the statement');
assert.equal(await page.locator('.ledger-native-theme .statement-brand-line').textContent(),'LedgerLoopAccount ledger');
assert.equal(await page.locator('.statement-entry').first().evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length),3,'Details, Gave and Got use separate columns');
assert.equal(await page.locator('.statement-columns span').nth(1).isVisible(),false,'No copied three-column table headings');
for(const width of [320,390,768]){
 await page.setViewportSize({width,height:844});
 const positions=await page.locator('.statement-entry').evaluateAll(cards=>cards.map(card=>{const amount=[...card.querySelectorAll('.statement-entry-amount')].find(e=>e.textContent.trim()),info=card.querySelector('.statement-entry-info').getBoundingClientRect(),box=card.getBoundingClientRect(),r=amount.getBoundingClientRect();return {gave:amount.classList.contains('gave'),left:r.left,right:r.right,detailsRight:info.right,cardRight:box.right};}));
 assert.ok(positions.every(p=>p.left>p.detailsRight&&(p.gave?p.right<p.cardRight-70:p.right>p.cardRight-20)),'Details stay left, red amounts sit in the middle and green amounts stay right at '+width);
}
await page.setViewportSize({width:390,height:844});
if(process.env.LEDGER_SCREENSHOT_DIR){fs.mkdirSync(process.env.LEDGER_SCREENSHOT_DIR,{recursive:true});await page.screenshot({path:process.env.LEDGER_SCREENSHOT_DIR+'/statement.png',animations:'disabled'});}
const id=await page.evaluate(()=>receiptEntryId);await page.locator('[data-transaction-edit="'+id+'"]').click();
const details=page.locator('#ledgerEntryDetailsView');await details.waitFor({state:'visible'});
assert.match(await page.locator('#entryDetailsAmount').textContent(),/12,450/);assert.equal(await page.locator('#entryDetailsKind').textContent(),'You gave');assert.match(await page.locator('#entryDetailsBalance').textContent(),/12,450/);
assert.equal(await page.locator('#entryDetailsPhotos').isVisible(),true);assert.equal(await details.getByText('Entry is backed up',{exact:true}).count(),0);assert.equal(await details.getByText('100% Safe and Secure',{exact:true}).count(),0);
if(process.env.LEDGER_SCREENSHOT_DIR)await page.screenshot({path:process.env.LEDGER_SCREENSHOT_DIR+'/entry-details.png',animations:'disabled'});
await page.locator('#entryDetailsPhoto').click();await page.locator('.transaction-picture-dialog').waitFor({state:'visible'});await page.evaluate(()=>mobileInvoiceBack());await page.locator('.transaction-picture-dialog').waitFor({state:'detached'});assert.equal(await details.evaluate(e=>e.open),true,'Back closes the receipt viewer first');
await page.locator('#entryDetailsShare').click();const payload=await page.evaluate(()=>entryShares[0]);assert.equal(payload.entryCount,1);assert.equal(payload.customer,'Sample Stationery');assert.ok(payload.lines.some(line=>line.includes('12,450')));
await page.locator('#entryDetailsEdit').click();const form=page.locator('#ledgerEntryFormInner');await page.locator('#ledgerEntrySheet').waitFor({state:'visible'});
assert.equal(await form.locator('[name=entryId]').inputValue(),id);assert.equal(await form.locator('[name=kind]').inputValue(),'gave');assert.equal(await form.locator('[name=amount]').inputValue(),'12450');assert.equal(await form.locator('[name=date]').inputValue(),'2026-10-24');assert.equal(await form.locator('select:visible').count(),0);assert.equal(await page.locator('#ledgerEntryDetails').evaluate(e=>e.open),true,'Existing receipt is visible while editing');
if(process.env.LEDGER_SCREENSHOT_DIR)await page.screenshot({path:process.env.LEDGER_SCREENSHOT_DIR+'/edit-entry.png',animations:'disabled'});
await form.locator('[name=amount]').fill('12500');await form.locator('button[type=submit]').click();await page.locator('#ledgerEntrySheet').waitFor({state:'hidden'});
await page.waitForFunction(()=>document.querySelector('#statementBalance').textContent.includes('9,350'));assert.equal(await page.evaluate(()=>state.Ledger.filter(row=>row[0]===receiptEntryId).length),1);assert.ok(await page.evaluate(()=>state.Ledger.find(row=>row[0]===receiptEntryId)[9].startsWith('data:image/jpeg')),'Editing retains the receipt');
for(const width of [320,390,768]){await page.setViewportSize({width,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'No horizontal overflow '+width);assert.equal(await page.locator('#statementGave').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight),true,'Gave button remains fully visible '+width);}
await page.locator('[data-transaction-edit="'+id+'"]').click();await details.waitFor({state:'visible'});await page.locator('#entryDetailsDelete').click();await details.waitFor({state:'hidden'});await page.waitForFunction(()=>state.Ledger.length===3);await page.locator('#statementBack').click();assert.equal(await page.locator('#ledgerPage').evaluate(e=>e.classList.contains('ledger-detail-open')),false);
assert.deepEqual(errors,[]);console.log('PASS: LedgerLoop theme/activity rows/reminder, details, nested Back, single-entry PDF payload, edit/receipt retention, delete, visible footer and 320–768px layouts');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});`;
eval(base.slice(0,start)+suite);
