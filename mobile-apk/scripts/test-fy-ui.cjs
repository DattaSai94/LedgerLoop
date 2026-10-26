const fs=require('fs');const root=require('path').resolve(__dirname,'../..');
let code=fs.readFileSync(root+'/mobile-apk/scripts/test-report-ui.cjs','utf8');
const start=code.indexOf("await page.locator('[data-shell-tab=ledger]').click()"),end=code.indexOf('}finally{await browser.close()');
code=code.slice(0,start)+`
await page.evaluate(()=>{state.Settings=[['businessName','Synthetic business'],['invoiceStartNumber','74'],['invoiceSeriesYear','2026-27']];});
await page.locator('#goGenerate').evaluate(b=>b.click());await page.locator('#f [name=invoiceDate]').fill('2026-10-22');await page.locator('#f [name=invoiceDate]').dispatchEvent('change');
await page.waitForFunction(()=>document.querySelector('#f').elements.invoiceNumber.value==='74');
assert.equal(await page.locator('#f [name=invoiceNumber]').getAttribute('type'),'text');
await page.locator('#f [name=invoiceDate]').fill('2027-04-01');await page.locator('#f [name=invoiceDate]').dispatchEvent('change');await page.waitForFunction(()=>document.querySelector('#f').elements.invoiceNumber.value==='1');
assert.equal(await page.locator('#f [name=invoiceNumber]').evaluate(n=>new FormData(n.form).get('invoiceNumber')),'2027-28/1');
await page.locator('[data-shell-tab=home]').click();await page.locator('#goBillOfSupply').evaluate(b=>b.click());await page.waitForFunction(()=>document.querySelector('#f').elements.documentType.value==='Bill of Supply');
assert.equal(await page.locator('#f [name=invoiceNumber]').getAttribute('type'),'text');
await page.locator('[data-shell-tab=home]').click();await page.locator('#goGenerate').evaluate(b=>b.click());await page.waitForFunction(()=>document.querySelector('#f').elements.invoiceNumber.value==='74');
assert.deepEqual(errors,[]);console.log('PASS FY form: text/full value, invoice-date reset onApril1, serialized prefix and Supply/Tax switch');
`+code.slice(end);process.argv[2]=root;eval(code);

