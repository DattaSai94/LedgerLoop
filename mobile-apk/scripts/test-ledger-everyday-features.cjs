// Synthetic customer warnings, visible statement search and truthful sync feedback.
const fs=require('node:fs'),path=require('node:path');
const base=fs.readFileSync(path.join(__dirname,'test-report-ui.cjs'),'utf8');
const start=base.indexOf("await page.goto('https://ledgerloop.test/')");
const suite=String.raw`
await page.goto('https://ledgerloop.test/');
await page.evaluate(()=>{
 const run=(m,args)=>{const out=LedgerFirestoreEngine.run(m,args,state);for(const c of out.changes)state[c.table]=c.rows;return out.result;};
 run('saveLedgerCustomer',[{name:'Mohan Book Depot',mobile:'9000000001',partyType:'Customer'}]);
 run('saveLedgerEntry',[{customer:'Mohan Book Depot',kind:'gave',amount:4000,date:'2026-10-24',reference:'INV-101'}]);
 run('saveLedgerEntry',[{customer:'Mohan Book Depot',kind:'got',amount:200,date:'2026-10-25',reference:'INV-102'}]);
 window.confirmations=[];window.confirmResult=false;window.confirm=message=>(confirmations.push(message),confirmResult);
});
const matches=await page.evaluate(()=>{
 const rows=[{name:'Mohan Book Depot',mobile:'9000000001'},{name:'Other Stationery',mobile:'9000000002'}];
 return {name:findCustomerDuplicates({name:'Chittor. Mohan Book Depot'},rows,''),phone:findCustomerDuplicates({name:'Different Person',mobile:'+91 90000 00001'},rows,''),self:findCustomerDuplicates({name:'Mohan Book Depot',mobile:'9000000001'},rows,'Mohan Book Depot'),unrelated:findCustomerDuplicates({name:'Random Books',mobile:'9000000003'},rows,'')};
});assert.equal(matches.name.length,1);assert.equal(matches.phone[0].reason,'same phone number');assert.equal(matches.self.length,0);assert.equal(matches.unrelated.length,0);
await page.locator('[data-shell-tab=ledger]').click();await page.getByRole('button',{name:'Add Customer',exact:true}).click();
const party=page.locator('#ledgerPartyFormInner');await party.locator('[name=name]').fill('Chittor Mohan Book Depot');await party.locator('[type=submit]').click();
assert.equal(await page.evaluate(()=>calls.filter(c=>c.name==='saveLedgerCustomer').length),0,'Cancelling duplicate warning does not save');assert.equal(await party.locator('[name=name]').inputValue(),'Chittor Mohan Book Depot');assert.equal(await page.evaluate(()=>state.Ledger.length),3);
await page.evaluate(()=>window.confirmResult=true);await party.locator('[type=submit]').click();await page.waitForFunction(()=>document.querySelector('#ledgerPartyForm').hidden);assert.equal(await page.evaluate(()=>calls.filter(c=>c.name==='saveLedgerCustomer').length),1,'Explicitly allowed customer saves once');
await page.locator('.ledger-open[data-name="Mohan Book Depot"]').click();await page.locator('[data-party-transactions="Mohan Book Depot"]').click();
const search=page.locator('#statementSearch');assert.equal(await search.isVisible(),true);assert.equal(await page.locator('.statement-options').evaluate(e=>e.open),false);
for(const query of ['₹4,000.00','24/10/2026','24 Oct 26','INV-101']){await search.fill(query);assert.equal(await page.locator('#statementEntries .statement-entry:visible').count(),1,'Search '+query);}
await search.fill('NOT-FOUND');assert.equal(await page.locator('#statementEntries .statement-entry:visible').count(),0);assert.match(await page.locator('#statementFilterCount').textContent(),/^0 /);
await page.locator('#statementSearchClear').click();assert.equal(await page.locator('#statementEntries .statement-entry:visible').count(),2);assert.equal(await page.locator('#statementSearchClear').isVisible(),false);
await page.locator('#statementGot').click();assert.equal(await page.locator('#ledgerEntryDetails').evaluate(e=>e.open),false);assert.equal(await page.locator('#ledgerEntryFormInner [name=amount]').evaluate(e=>e===document.activeElement),true);
async function sync(detail){await page.evaluate(detail=>dispatchEvent(new CustomEvent('ledger-sync-status',{detail})),detail);}
await sync({status:'syncing',operation:'saveLedgerEntry'});assert.match(await page.locator('.entry-sync-status span').textContent(),/^Syncing… · Last sync:/);
await sync({status:'error',message:'Synthetic offline failure'});assert.equal(await page.locator('.entry-sync-status button').isVisible(),true);assert.match(await page.locator('#statementSyncLabel').textContent(),/Sync needs attention/);await page.locator('#ledgerEntryClose').click();await page.locator('#ledgerSyncLabel').click();assert.match(await page.locator('#ledgerSyncDetailsDialog pre').textContent(),/Synthetic offline failure/);await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>window.copiedSyncDetails=text}}));await page.locator('#ledgerSyncDetailsDialog [data-sync-copy]').click();assert.match(await page.evaluate(()=>window.copiedSyncDetails),/Synthetic offline failure/);await page.locator('#ledgerSyncDetailsDialog [data-sync-close]').click();await page.locator('#statementGot').click();
const before=await page.evaluate(()=>calls.filter(c=>c.name==='saveLedgerEntry').length);await page.locator('.entry-sync-status button').click();await page.waitForFunction(()=>calls.some(c=>c.name==='retrySyncConnection'));assert.equal(await page.evaluate(()=>calls.filter(c=>c.name==='saveLedgerEntry').length),before,'Retry connection never replays a transaction');
await sync({status:'pending',pendingCount:3,lastSync:Date.UTC(2026,9,31,12,30)});for(const id of ['#ledgerSyncLabel','#statementSyncLabel']){assert.match(await page.locator(id).textContent(),/^Sync pending · Last sync:/);assert.doesNotMatch(await page.locator(id).textContent(),/Saved on phone|\(3\)/);}assert.equal(await page.locator('.entry-sync-status button').isVisible(),false);await sync({status:'pending',pendingCount:2,online:false,lastSync:Date.UTC(2026,9,31,12,30)});assert.match(await page.locator('#ledgerSyncLabel').textContent(),/^Offline · Last sync:/);
await sync({status:'conflict',message:'Review Ledger record SYNTHETIC_A'});assert.match(await page.locator('#ledgerSyncLabel').getAttribute('title'),/SYNTHETIC_A/);assert.equal(await page.locator('#ledgerSyncRetry').isVisible(),true);
await sync({status:'saved'});await sync({status:'syncing',operation:'getLedger'});await sync({status:'connected'});assert.match(await page.locator('#statementSyncLabel').textContent(),/^Connected · Last sync:/);
await page.evaluate(()=>dispatchEvent(new CustomEvent('ledger-local-draft',{detail:{kind:'bill'}})));assert.doesNotMatch(await page.locator('#ledgerSyncLabel').textContent(),/Saved on phone|draft/);
await page.evaluate(()=>dispatchEvent(new Event('ledger-local-draft-cleared')));assert.match(await page.locator('#statementSyncLabel').textContent(),/^Connected · Last sync:/);
await page.locator('#ledgerEntryClose').click();for(const width of [320,390,768]){await page.setViewportSize({width,height:844});assert.equal(await search.evaluate(e=>e.getBoundingClientRect().right<=innerWidth),true);}
assert.deepEqual(errors,[]);console.log('PASS: duplicate name/phone/self/cancel/allow, visible amount/date/reference search and clear, quick entry focus, truthful draft/sync/error statuses and safe connection retry');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});`;
eval(base.slice(0,start)+suite);
