const fs=require('fs');const root=require('path').resolve(__dirname,'../..');
let code=fs.readFileSync(root+'/mobile-apk/scripts/test-report-ui.cjs','utf8');
const start=code.indexOf("await page.locator('[data-shell-tab=ledger]').click()"),end=code.indexOf('}finally{await browser.close()');
code=code.slice(0,start)+`
await page.evaluate(()=>state['Ledger Parties'].push(['R.K.Book Store','9000000000','','2026-10-19T10:00:00Z','Customer','','','','','','']));
await page.locator('[data-shell-tab=ledger]').click();await page.locator('.ledger-open').first().click();await page.locator('[data-party-transactions]').first().click();
await page.evaluate(()=>Promise.all(document.querySelector('#ledgerStatementView').getAnimations({subtree:true}).map(a=>a.finished.catch(()=>{}))));
for(const width of [320,390,412]){
 await page.setViewportSize({width,height:844});
 for(const name of ['R.K.Book Store','Sri Lakshmi Book Store and General Suppliers','VeryLongCustomerNameWithoutSpacesToCheckWrapping']){
  await page.locator('#statementName').evaluate((n,name)=>n.textContent=name,name);
  const b=await page.evaluate(()=>{const r=id=>document.getElementById(id).getBoundingClientRect();const n=r('statementName'),a=r('statementAvatar'),c=r('statementCall'),s=r('statementViewSettings');return {nameWidth:n.width,nameLeft:n.left,avatarRight:a.right,nameRight:n.right,callLeft:c.left,callRight:c.right,viewport:innerWidth,settingsHeight:s.height};});
  assert.ok(b.nameWidth>=140,JSON.stringify(b));assert.ok(b.nameLeft>=b.avatarRight);assert.ok(b.nameRight<=b.callLeft);assert.ok(b.callRight<=b.viewport);assert.ok(b.settingsHeight<=30,'Settings remains single line');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 await page.locator('#statementName').evaluate(n=>n.textContent='R.K.Book Store');
 await page.screenshot({path:'outputs/statement-name-fixed-'+width+'.png',fullPage:true});
}
assert.deepEqual(errors,[]);console.log('PASS statement name layout at320/390/412: short,long,unbroken names; avatar/name/call alignment and settings label');
`+code.slice(end);process.argv[2]=root;eval(code);
