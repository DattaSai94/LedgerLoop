const fs=require('node:fs'),path=require('node:path');
const base=fs.readFileSync(path.join(__dirname,'test-report-ui.cjs'),'utf8').replace("if(name==='getInvoice'){","if(name==='prepareLedgerPhotoLinks')return {urls:['https://drive.google.com/file/d/SHARED_PHOTO/view']};if(name==='getInvoice'){");
const start=base.indexOf("await page.goto('https://ledgerloop.test/')");
const suite=String.raw`
await page.addInitScript(()=>{
 window.prepared=[];window.opened=[];AndroidBridge.shareLedgerHistoryPdf=()=>{throw Error('Ready reports must use the prepared PDF.');};
 AndroidBridge.prepareLedgerHistoryPdf=(id,payload)=>{prepared.push(JSON.parse(payload));queueMicrotask(()=>window.__phoneDocumentReady(id,{ok:true,result:{key:'a'.repeat(64),name:'Synthetic-statement.pdf'}}));};
 AndroidBridge.openPreparedPhonePdf=(key,name,action)=>opened.push({key,name,action});
 AndroidBridge.prepareInvoicePdf=(id,payload)=>queueMicrotask(()=>window.__phoneDocumentReady(id,{ok:true,result:{base64:'JVBERi0xLjQ=',name:JSON.parse(payload).name}}));
 AndroidBridge.getCurrentAccountEmail=()=> 'test@example.invalid';
});
await page.goto('https://ledgerloop.test/');
await page.evaluate(()=>{
 const run=(method,args)=>{const o=LedgerFirestoreEngine.run(method,args,state);for(const c of o.changes)state[c.table]=c.rows;return o.result;};
 run('saveLedgerCustomer',[{name:'Synthetic Customer',partyType:'Customer'}]);run('saveLedgerEntry',[{customer:'Synthetic Customer',kind:'gave',amount:50,date:'2026-10-05',reference:'73'}]);run('saveLedgerEntry',[{customer:'Synthetic Customer',kind:'got',amount:20,date:'2026-10-06'}]);state.Ledger[1][9]='https://drive.google.com/file/d/SYNTHETIC_ORIGINAL/view';
});
await page.locator('[data-shell-tab=ledger]').click();await page.locator('.ledger-open[data-name="Synthetic Customer"]').click();await page.locator('[data-party-transactions="Synthetic Customer"]').click();await page.locator('#statementReport').click();
await page.waitForFunction(()=>prepared.length===1&&!document.querySelector('#ledgerReportShare').disabled);
const before=await page.evaluate(()=>calls.length);await page.locator('#ledgerReportShare').click();await page.locator('#ledgerReportDownload').click();
assert.equal(await page.evaluate(()=>opened.length),2);assert.deepEqual(await page.evaluate(()=>opened.map(row=>row.action)),['share','save']);assert.equal(await page.evaluate(()=>calls.length),before,'Ready report clicks perform no record/Drive requests');assert.equal(await page.evaluate(()=>prepared.length),1,'Ready report clicks do not regenerate PDFs');
await page.locator('#ledgerReportPhotos').uncheck();await page.waitForFunction(()=>prepared.length===2&&!document.querySelector('#ledgerReportShare').disabled);assert.equal(await page.evaluate(()=>prepared[1].rows.some(row=>row.photoLinks?.length)),false);
await page.locator('#ledgerReportFrom').fill('2026-10-06');await page.locator('#ledgerReportApply').click();await page.waitForFunction(()=>prepared.length===3&&!document.querySelector('#ledgerReportShare').disabled);assert.equal(await page.evaluate(()=>prepared[2].entryCount),1);
const localPdf=await page.evaluate(()=>preparePhoneInvoicePdf({invoiceNumber:'2026-27/74',invoiceDate:'2026-10-30',documentType:'Tax Invoice',clientName:'Synthetic Customer',amount:100,tax18:18,totalValue:118,quantity:1,rate:100},{businessName:'Synthetic Business'}));assert.equal(localPdf.base64,'JVBERi0xLjQ=');
assert.deepEqual(errors,[]);console.log('PASS: report PDFs are prepared before clicks; Download/Share reuse cached PDF without data/Drive requests, date/photo changes invalidate it, and invoice PDFs use the local service');
`;
eval(base.slice(0,start)+suite+"}finally{await browser.close()}})().catch(error=>{console.error(error);process.exitCode=1});");
