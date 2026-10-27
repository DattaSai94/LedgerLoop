// Verifies intentional spacing changes and shared styles with synthetic records only.
const fs=require('fs'),path=require('path');const base=fs.readFileSync(path.join(__dirname,'test-report-ui.cjs'),'utf8'),start=base.indexOf("await page.goto('https://ledgerloop.test/')");const suite=String.raw`
await page.goto('https://ledgerloop.test/');await page.evaluate(()=>{const run=(m,args)=>{const r=LedgerFirestoreEngine.run(m,args,state);for(const c of r.changes)state[c.table]=c.rows;};run('saveLedgerCustomer',[{name:'Polish Customer',partyType:'Customer'}]);for(let i=0;i<15;i++)run('saveLedgerEntry',[{customer:'Polish Customer',kind:i%2?'gave':'got',amount:10+i,date:'2026-10-26'}]);});
assert.equal(await page.locator('#homePage .classic-hero h1').textContent(),'Business overview');assert.equal(await page.locator('#llHomeCloudStatus').textContent(),'Account connected');
for(const theme of ['light','dark']){
 await page.locator('[data-shell-tab=account]').click();await page.locator('#manageFontTheme').click();await page.locator('#appThemeChoice').selectOption(theme);await page.locator('#applyAppAppearance').click();await page.locator('#appearanceClose').click();
 for(const width of [320,390,768]){
  await page.setViewportSize({width,height:844});await page.locator('[data-shell-tab=ledger]').click();await page.waitForFunction(()=>document.querySelectorAll('#ledgerPartyList .ledger-party-card').length===1);
  assert.equal(await page.locator('#ledgerPage').evaluate(e=>getComputedStyle(e).minHeight),'0px');assert.equal(await page.locator('#ledgerPage').evaluate(e=>getComputedStyle(e).paddingBottom),'8px');
  const action=page.locator('.ledger-bottom-actions');assert.ok(await action.evaluate(e=>e.getBoundingClientRect().height>=44));assert.ok(await page.locator('#ledgerAddGave').evaluate(e=>e.getBoundingClientRect().height>=44));
  if(theme==='dark')assert.notEqual(await action.evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(255, 255, 255)');
  await page.locator('.ledger-open[data-name="Polish Customer"]').click();if(await page.locator('[data-party-transactions="Polish Customer"]').isVisible())await page.locator('[data-party-transactions="Polish Customer"]').click();
  await page.waitForFunction(()=>document.querySelectorAll('#statementEntries .statement-entry').length===15);
  assert.equal(await page.locator('#ledgerPage').evaluate(e=>getComputedStyle(e).paddingBottom),'0px');
  const entries=page.locator('#statementEntries .statement-entry:visible');await entries.last().scrollIntoViewIfNeeded();await page.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));
  assert.ok(await entries.last().evaluate(e=>e.getBoundingClientRect().bottom<=document.querySelector('.statement-bottom').getBoundingClientRect().top+1),'Last record remains reachable above actions');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'No horizontal overflow');
  await page.locator('#statementBack').click();
 }
}
assert.deepEqual(errors,[]);console.log('PASS compact home, truthful connection status, ledger spacing, shared action sizes, dark surfaces, reachable final records and 320/390/768px layouts');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});`;eval(base.slice(0,start)+suite);
