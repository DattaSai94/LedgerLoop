// Synthetic overview/profile coverage; shares the existing in-memory report harness.
const fs=require('node:fs'),path=require('node:path');
const base=fs.readFileSync(path.join(__dirname,'test-report-ui.cjs'),'utf8');
const start=base.indexOf("await page.goto('https://ledgerloop.test/')");
const suite=String.raw`
await page.goto('https://ledgerloop.test/');
await page.evaluate(()=>{
 const run=(method,args)=>{const output=LedgerFirestoreEngine.run(method,args,state);for(const change of output.changes)state[change.table]=change.rows;return output.result;};
 for(const [index,name] of ['Sample Stationery','Demo Paper Supplies','Example Book Centre','Sample Retail Store','Demo Wholesale Mart'].entries()){
  run('saveLedgerCustomer',[{name,partyType:'Customer',mobile:'9000000000',address:'12 Demo Road',gstNumber:'33ABCDE1234F1Z5',city:'Test City',state:'Test State'}]);
  run('saveLedgerEntry',[{customer:name,kind:index%2?'got':'gave',amount:(index+1)*1250,date:'2026-10-26'}]);
 }
 run('saveLedgerCustomer',[{name:'Sample Supplier',partyType:'Supplier'}]);
});
await page.locator('[data-shell-tab=ledger]').click();
await page.waitForFunction(()=>document.querySelectorAll('#ledgerPartyList .ledger-party-card').length===5);
if(process.env.LEDGER_SCREENSHOT_DIR){fs.mkdirSync(process.env.LEDGER_SCREENSHOT_DIR,{recursive:true});await page.screenshot({path:process.env.LEDGER_SCREENSHOT_DIR+'/overview.png',animations:'disabled'});}
for(const width of [320,390,768]){
 await page.setViewportSize({width,height:844});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'Overview has no horizontal overflow '+width);
 assert.equal(await page.locator('.ledger-open').first().evaluate(e=>e.getBoundingClientRect().height>=44),true,'Party touch target remains usable');
}
await page.setViewportSize({width:390,height:844});
await page.locator('#ledgerSupplierTab').click();await page.waitForFunction(()=>document.querySelectorAll('#ledgerPartyList .ledger-party-card').length===1);
assert.match(await page.locator('#ledgerPartyList').textContent(),/Sample Supplier/);
await page.locator('#ledgerCustomerTab').click();
await page.locator('.ledger-open[data-name="Sample Stationery"]').click();await page.locator('[data-party-transactions="Sample Stationery"]').click();
await page.locator('#statementViewSettings').click();
const dialog=page.locator('#ledgerCustomerProfile'),form=page.locator('#customerProfileForm');
await dialog.waitFor({state:'visible'});assert.equal(await page.locator('#profileAdditional').evaluate(e=>e.open),false);
assert.equal(await form.locator('[name=name]').inputValue(),'Sample Stationery');
assert.ok(await dialog.evaluate(e=>e.getBoundingClientRect().height)<=440,'Collapsed profile stays compact');
assert.equal(await dialog.locator('#profileShareCard').count(),0,'Business-card sharing is removed from the profile');
assert.equal(await form.locator('button[type=submit]').isVisible(),true,'Save stays visible without opening optional fields');
if(process.env.LEDGER_SCREENSHOT_DIR)await page.screenshot({path:process.env.LEDGER_SCREENSHOT_DIR+'/profile.png',animations:'disabled'});
await page.locator('#profileAdditional summary').click();
assert.equal(await form.locator('[name=address]').inputValue(),'12 Demo Road');assert.equal(await form.locator('[name=gstNumber]').inputValue(),'33ABCDE1234F1Z5');assert.equal(await form.locator('[name=city]').inputValue(),'Test City');
await page.locator('#profileAdditional summary').click();
await form.locator('[name=name]').fill('Sample Stationery Updated');await page.locator('#profileSave').click();await dialog.waitFor({state:'hidden'});
await page.waitForFunction(()=>document.querySelector('#statementName').textContent==='Sample Stationery Updated');
const record=await page.evaluate(()=>state['Ledger Parties'].find(row=>row[0]==='Sample Stationery Updated'));
assert.equal(record[5],'12 Demo Road');assert.equal(record[6],'33ABCDE1234F1Z5');assert.equal(record[7],'Test City');
assert.equal(await page.evaluate(()=>state.Ledger.filter(row=>row[2]==='Sample Stationery Updated').length),1,'Profile rename retains ledger history');
await page.locator('#statementViewSettings').click();await dialog.waitFor({state:'visible'});await page.locator('#profileClose').click();await dialog.waitFor({state:'hidden'});
assert.deepEqual(errors,[]);console.log('PASS: compact overview, supplier/customer tabs, touch targets, profile optional fields, retained address/tax/history and 320–768px layouts');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});`;
eval(base.slice(0,start)+suite);
