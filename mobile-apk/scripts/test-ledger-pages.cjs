// End-to-end ledger review with synthetic records and mocked native actions.
const fs=require('node:fs'),path=require('node:path');
const base=fs.readFileSync(path.join(__dirname,'test-report-ui.cjs'),'utf8');
const start=base.indexOf("await page.goto('https://ledgerloop.test/')");
const suite=String.raw`
await page.goto('https://ledgerloop.test/');
await page.evaluate(()=>{
 const run=(method,args)=>{const o=LedgerFirestoreEngine.run(method,args,state);for(const c of o.changes)state[c.table]=c.rows;return o.result;};
 for(const name of ['Audit Customer','Audit Empty',...Array.from({length:11},(_,i)=>'Audit Contact '+i)])run('saveLedgerCustomer',[{name,partyType:'Customer'}]);
 run('saveLedgerCustomer',[{name:'Audit Supplier',partyType:'Supplier'}]);
 for(const f of [{kind:'gave',amount:1000,date:'2026-10-01',reference:'INV-EDGE-1'},{kind:'got',amount:300,date:'2026-10-02',paymentMode:'UPI'},{kind:'gave',amount:500,date:'2026-10-03',reference:'INV-EDGE-2'},...Array.from({length:11},(_,i)=>({kind:'got',amount:10,date:'2026-10-04',paymentMode:'UPI',reference:'PAY-'+i}))])run('saveLedgerEntry',[{customer:'Audit Customer',...f}]);
 run('saveLedgerEntry',[{customer:'Audit Supplier',kind:'got',amount:2000,date:'2026-10-01'}]);
 state.Ledger.forEach((r,i)=>{if(i&&r[2]==='Audit Customer')r[7]='2026-10-04T04:'+String(i).padStart(2,'0')+':00Z';});
 window.printCalls=0;window.print=()=>{printCalls++;};
});
const failures=[];async function check(name,fn){try{await fn();console.log('PASS '+name);}catch(error){failures.push(name+': '+error.message);console.log('FAIL '+name+': '+error.message);}}
async function shot(name){if(process.env.LEDGER_SCREENSHOT_DIR){fs.mkdirSync(process.env.LEDGER_SCREENSHOT_DIR,{recursive:true});await page.screenshot({path:process.env.LEDGER_SCREENSHOT_DIR+'/'+name+'.png',animations:'disabled'});}}
await page.locator('[data-shell-tab=ledger]').click();await page.waitForFunction(()=>document.querySelectorAll('#ledgerPartyList .ledger-party-card').length===13);
await check('Customer list pagination',async()=>assert.equal(await page.locator('#ledgerPartyList .ledger-party-card:visible').count(),10));
await page.locator('#ledgerPartyList + .ll-pagination button').last().click();await check('Customer list second page',async()=>assert.equal(await page.locator('#ledgerPartyList .ledger-party-card:visible').count(),3));
await page.locator('#ledgerPartyList + .ll-pagination button').first().click();
await page.locator('.ledger-open[data-name="Audit Customer"]').click();await page.locator('[data-party-transactions="Audit Customer"]').click();await page.waitForFunction(()=>document.querySelectorAll('#statementEntries .statement-entry').length===14);
await check('Latest date and time first',async()=>{assert.match(await page.locator('#statementEntries .statement-entry').first().textContent(),/PAY-10/);assert.match(await page.locator('#statementEntries .statement-entry-date').first().textContent(),/\d{1,2}:\d{2}/);});
await check('Statement pagination',async()=>assert.equal(await page.locator('#statementEntries .statement-entry:visible').count(),10));
await check('Exactly one statement pager',async()=>{assert.equal(await page.locator('#ledgerPage .ll-pagination:visible').count(),1);assert.equal(await page.locator('#ledgerPage .ll-pagination:visible').getAttribute('data-page-for'),'statementEntries');});
await page.locator('#statementEntries + .ll-pagination button').last().click();await check('Statement second page',async()=>assert.equal(await page.locator('#statementEntries .statement-entry:visible').count(),4));
await page.locator('#statementRefresh').click();await page.waitForFunction(()=>!document.querySelector('#statementRefresh').disabled&&document.querySelector('#statementEntries + .ll-pagination span').textContent.startsWith('Page 1'));await check('Refresh returns to newest records',async()=>assert.match(await page.locator('#statementEntries .statement-entry:visible').first().textContent(),/PAY-10/));
await page.locator('.statement-options>summary').click();await page.locator('#statementSearch').fill('INV-EDGE-1');
await check('Search matches visible cards across pages',async()=>{assert.equal(await page.locator('#statementEntries .statement-entry:visible').count(),1);assert.match(await page.locator('#statementEntries .statement-entry:visible').textContent(),/INV-EDGE-1/);});
await page.locator('#statementType').selectOption('got');await check('Combined filters show zero matches',async()=>assert.equal(await page.locator('#statementEntries .statement-entry:visible').count(),0));
await page.locator('#statementSearch').fill('');await page.locator('#statementType').selectOption('all');await page.locator('#statementMode').selectOption('UPI');
await check('Reference filter paginates matching entries',async()=>{assert.equal(await page.locator('#statementEntries .statement-entry:visible').count(),10);assert.match(await page.locator('#statementEntries + .ll-pagination').textContent(),/12 records/);});
await page.locator('#statementMode').selectOption('all');await page.locator('#statementSearch').fill('INV-EDGE-2');await page.locator('#statementRefresh').click();await page.waitForFunction(()=>!document.querySelector('#statementRefresh').disabled);
await check('Refresh preserves active search',async()=>assert.equal(await page.locator('#statementEntries .statement-entry:visible').count(),1));
await page.locator('#statementSearch').fill('');await page.locator('#statementReminderDate').fill('2026-11-01');assert.equal(await page.evaluate(()=>localStorage.getItem('ledgerReminder:Audit Customer')),'2026-11-01');
for(const width of [320,390,768]){await page.setViewportSize({width,height:844});await check('Expanded filters fit '+width,async()=>{assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.equal(await page.locator('.statement-options button:visible').evaluateAll(buttons=>buttons.every(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth;})),true,'Filter actions remain fully within the phone');});}
await page.setViewportSize({width:390,height:844});await shot('filters');await page.locator('.statement-options>summary').click();await page.locator('#statementReport').click();
await check('Report contains period records and both amount columns',async()=>{assert.equal(await page.evaluate(()=>printCalls),1);assert.equal(await page.locator('#ledgerPrintDocument tbody tr').count(),14);assert.match(await page.locator('#ledgerPrintDocument').textContent(),/1,000/);});await page.evaluate(()=>dispatchEvent(new Event('afterprint')));
await page.locator('#statementViewSettings').click();await page.locator('#profileAdditional summary').click();await page.locator('#profileSmsPrompt').uncheck();await page.locator('#profileClose').click();await check('SMS preference hides statement action',async()=>assert.equal(await page.locator('#statementSms').isVisible(),false));
await page.locator('#statementBack').click();await page.locator('#ledgerSupplierTab').click();await page.locator('.ledger-open[data-name="Audit Supplier"]').click();await page.locator('[data-party-transactions="Audit Supplier"]').click();
await check('Supplier balance and contact state',async()=>{assert.equal(await page.locator('#statementPartyType').textContent(),'Supplier');assert.equal(await page.locator('#statementBalanceLabel').textContent(),'You will give');assert.match(await page.locator('#statementBalance').textContent(),/2,000/);assert.equal(await page.locator('#statementCall').isVisible(),false);});await shot('supplier');
await page.locator('#statementViewSettings').click();await check('Supplier profile identifies account type',async()=>assert.match(await page.locator('#ledgerCustomerProfile h2').textContent(),/Supplier/));await shot('supplier-profile');await page.locator('#profileClose').click();
await page.locator('#statementBack').click();await page.locator('#ledgerCustomerTab').click();await page.locator('.ledger-open[data-name="Audit Empty"]').click();await page.locator('[data-party-transactions="Audit Empty"]').click();
await check('Empty statement has no rows and settled balance',async()=>{assert.equal(await page.locator('#statementEntries .statement-entry').count(),0);assert.match(await page.locator('#statementEntries').textContent(),/No transactions/);assert.equal(await page.locator('#statementBalanceLabel').textContent(),'Settled');});await shot('empty-statement');
await page.locator('#statementViewSettings').click();
if(!await page.locator('#profileAdditional').evaluate(e=>e.open))await page.locator('#profileAdditional summary').click();
await page.locator('#profileDelete').click();await page.locator('#ledgerCustomerProfile').waitFor({state:'hidden'});
await page.waitForFunction(()=>!state['Ledger Parties'].some(row=>row[0]==='Audit Empty'));
await page.locator('#ledgerSupplierTab').click();await page.locator('.ledger-open[data-name="Audit Supplier"]').click();await page.locator('[data-party-transactions="Audit Supplier"]').click();await page.locator('#statementViewSettings').click();
if(!await page.locator('#profileAdditional').evaluate(e=>e.open))await page.locator('#profileAdditional summary').click();
await check('Deleting an empty contact leaves subsequent profile actions enabled',async()=>assert.equal(await page.locator('#profileDelete').isEnabled(),true));
await page.locator('#profileClose').click();
assert.deepEqual(errors,[]);assert.deepEqual(failures,[]);console.log('PASS all ledger page edge cases, filters, pagination, preferences, supplier/empty states and report payload');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});`;
eval(base.slice(0,start)+suite);
