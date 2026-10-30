const fs=require('node:fs'),path=require('node:path');
const base=fs.readFileSync(path.join(__dirname,'test-report-ui.cjs'), 'utf8').replace("if(name==='getInvoice'){","if(name==='getLedgerPictureData'){if(window.failStatementPhoto)throw Error('Synthetic photo failure');return window.statementPhotoData;}if(name==='getInvoice'){");
const start=base.indexOf("await page.goto('https://ledgerloop.test/')");
const suite=String.raw`
await page.goto('https://ledgerloop.test/');
await page.evaluate(()=>{
 window.statementPdfs=[];window.statementSms=[];AndroidBridge.shareLedgerHistoryPdf=s=>statementPdfs.push(JSON.parse(s));AndroidBridge.composeSms=(phone,text)=>statementSms.push({phone,text});
 const run=(name,args)=>{const o=LedgerFirestoreEngine.run(name,args,state);for(const c of o.changes)state[c.table]=c.rows;return o.result;};
 run('saveLedgerCustomer',[{name:'Synthetic Statement',mobile:'9999999999',partyType:'Customer'}]);
 for(const entry of [{date:'2026-09-01',kind:'gave',amount:100},{date:'2026-10-04',kind:'gave',amount:50},{date:'2026-10-05',kind:'got',amount:20},{date:'2026-11-02',kind:'gave',amount:80}])run('saveLedgerEntry',[{customer:'Synthetic Statement',...entry}]);
});
await page.locator('[data-shell-tab=ledger]').click();await page.locator('.ledger-open[data-name="Synthetic Statement"]').click();await page.locator('[data-party-transactions="Synthetic Statement"]').click();await page.waitForFunction(()=>document.querySelectorAll('#statementEntries .statement-entry').length===4);
await page.locator('.statement-period>summary').click();
await page.locator('#statementFrom').fill('2026-10-01');await page.locator('#statementTo').fill('2026-10-31');await page.locator('#statementPeriodApply').click();
await page.waitForFunction(()=>document.querySelectorAll('#statementEntries .statement-entry').length===2);
assert.match(await page.locator('#statementPeriodLabel').textContent(),/2026-10-01/);assert.match(await page.locator('#statementPeriodTotals').textContent(),/You gave ₹50 · You got ₹20/);
assert.ok(await page.locator('#statementPeriodLabel').isVisible());
await page.locator('#statementShareWhatsApp').click();await page.waitForFunction(()=>statementPdfs.length===1);
await page.locator('#statementReport').click();await page.waitForFunction(()=>statementPdfs.length===2);
await page.locator('#statementSms').click();await page.waitForFunction(()=>statementSms.length===1);
const pdfs=await page.evaluate(()=>statementPdfs);assert.equal(pdfs[0].entryCount,2);assert.equal(pdfs[0].action,'share');assert.equal(pdfs[1].action,'open');
for(const payload of pdfs){assert.equal(payload.period,'2026-10-01 to 2026-10-31');assert.equal(payload.summary.openingBalance,100);assert.equal(payload.summary.closingBalance,130);assert.equal(payload.rows.length,2);}
assert.equal(await page.evaluate(()=>statementSms[0].phone),'919999999999');assert.match(await page.evaluate(()=>statementSms[0].text),/Total you got: ₹20.00/);
await page.locator('#statementFrom').fill('2026-12-01');await page.locator('#statementPeriodApply').click();assert.match(await page.locator('#statementPeriodStatus').textContent(),/From date must/);
await page.locator('#statementShareWhatsApp').click();assert.equal(await page.evaluate(()=>statementPdfs.length),2);
await page.locator('#statementPeriodClear').click();await page.waitForFunction(()=>document.querySelectorAll('#statementEntries .statement-entry').length===4);assert.ok(await page.locator('#statementPeriodTotals').isHidden());
await page.locator('#statementShareWhatsApp').click();await page.waitForFunction(()=>statementPdfs.length===3);assert.equal(await page.evaluate(()=>statementPdfs[2].entryCount),4);
for(const width of [320,390,768]){await page.setViewportSize({width,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
await page.evaluate(()=>{
 const canvas=document.createElement('canvas');canvas.width=40;canvas.height=60;const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,40,60);window.statementPhotoData=canvas.toDataURL('image/png');
 const row=state.Ledger[2];row[6]='INV-73';row[9]='https://drive.google.com/file/d/SYNTHETIC_PHOTO_ID/view';
});
await page.locator('#statementReport').click();await page.waitForFunction(()=>statementPdfs.length===4);
assert.equal(await page.evaluate(()=>statementPdfs[3].rows.find(row=>row.reference==='INV-73').photos.length),1);
assert.match(await page.evaluate(()=>statementPdfs[3].rows.find(row=>row.reference==='INV-73').photos[0]),/^data:image\/jpeg;base64,/);
await page.evaluate(()=>window.failStatementPhoto=true);await page.locator('#statementShareWhatsApp').click();await page.waitForFunction(()=>document.querySelector('#statementShareStatus').textContent.includes('Could not include a bill photo'));
assert.equal(await page.evaluate(()=>statementPdfs.length),4);
await page.locator('#statementIncludePhotos').uncheck();await page.locator('#statementShareWhatsApp').click();await page.waitForFunction(()=>statementPdfs.length===5);assert.equal(await page.evaluate(()=>statementPdfs[4].rows.some(row=>row.photos?.length)),false);
assert.deepEqual(errors,[]);console.log('PASS: actual Report/WhatsApp/SMS handlers share the selected period, complete date range, opening/closing and totals; invalid/clear/responsive controls');
`;
eval(base.slice(0,start)+suite+"}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});");
