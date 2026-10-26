const fs=require('fs');const root=require('path').resolve(__dirname,'../..');
let code=fs.readFileSync(root+'/mobile-apk/scripts/test-report-ui.cjs','utf8');
const start=code.indexOf("await page.locator('[data-shell-tab=ledger]').click()"),end=code.indexOf('}finally{await browser.close()');
code=code.slice(0,start)+`
await page.evaluate(()=>{state['Ledger Parties'].push(['Synthetic Smooth Customer','9999999999','','','Customer']);});
await page.locator('[data-shell-tab=ledger]').click();await page.waitForFunction(()=>document.querySelector('#ledgerPartyList .ledger-party-card'));
await page.evaluate(()=>window.savedCard=document.querySelector('#ledgerPartyList .ledger-party-card'));
await page.locator('#ledgerPartyList .ledger-open').click();
await page.locator('#ledgerRefresh').click();await page.waitForFunction(()=>!document.querySelector('#ledgerRefresh').disabled);
assert.equal(await page.evaluate(()=>savedCard===document.querySelector('#ledgerPartyList .ledger-party-card')),true,'Unchanged refresh retains DOM');
assert.equal(await page.locator('#ledgerPartyList .ledger-party-card').evaluate(e=>e.classList.contains('is-selected')),true,'Selection retained');
await page.evaluate(()=>state['Ledger Parties'].push(['Another Smooth Customer','','','','Customer']));
await page.locator('#ledgerRefresh').click();await page.waitForFunction(()=>document.querySelectorAll('#ledgerPartyList .ledger-party-card').length===2);
assert.equal(await page.evaluate(()=>savedCard===document.querySelector('#ledgerPartyList .ledger-party-card')),false,'Changed refresh updates DOM');
await page.locator('#ledgerSearch').fill('Another');await page.waitForFunction(()=>document.querySelectorAll('#ledgerPartyList .ledger-party-card').length===1);
assert.ok((await page.locator('#ledgerPartyList').textContent()).includes('Another Smooth Customer'));
for(let i=0;i<5;i++){for(const tab of ['home','ledger','reports','account']){await page.locator('[data-shell-tab='+tab+']').click();}}
assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('.app-shell-bottom')).backdropFilter),'none');
assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).scrollBehavior),'auto');
assert.equal(await page.evaluate(()=>document.querySelectorAll('.app-screen-enter').length),0);
assert.deepEqual(errors,[]);console.log('PASS unchanged Ledger refresh preserves card/selection; changed records and search update; 20 tab switches; no legacy layout animation or fixed-nav blur');
`+code.slice(end);process.argv[2]=root;eval(code);

