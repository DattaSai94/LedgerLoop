const fs=require('fs'),path=require('path');const base=fs.readFileSync(path.join(__dirname,'test-report-ui.cjs'),'utf8'),start=base.indexOf("await page.goto('https://ledgerloop.test/')");const suite=String.raw`
await page.goto('https://ledgerloop.test/');await page.evaluate(()=>{
 const run=(m,args)=>{const r=LedgerFirestoreEngine.run(m,args,state);for(const c of r.changes)state[c.table]=c.rows;};run('saveLedgerCustomer',[{name:'Motion Customer',partyType:'Customer'}]);run('saveLedgerEntry',[{customer:'Motion Customer',kind:'gave',amount:500,date:'2026-10-27'}]);
 window.motionCalls=[];const original=Element.prototype.animate;Element.prototype.animate=function(frames,options){motionCalls.push({id:this.id,tag:this.tagName,frames,options});return original.call(this,frames,options);};
});
for(const theme of ['light','dark']){
 await page.locator('[data-shell-tab=account]').click();await page.locator('#manageFontTheme').click();await page.locator('#appThemeChoice').selectOption(theme);await page.locator('#applyAppAppearance').click();await page.locator('#appearanceClose').click();
 await page.locator('[data-shell-tab=ledger]').click();await page.waitForFunction(()=>document.querySelector('.ledger-open[data-name="Motion Customer"]'));
 await page.evaluate(()=>motionCalls=[]);await page.locator('.ledger-open[data-name="Motion Customer"]').click();if(await page.locator('[data-party-transactions="Motion Customer"]').isVisible())await page.locator('[data-party-transactions="Motion Customer"]').click();
 await page.waitForFunction(()=>motionCalls.some(c=>c.id==='ledgerStatementView'));
 const screen=await page.evaluate(()=>motionCalls.find(c=>c.id==='ledgerStatementView'));assert.ok(screen.options.duration<=160);assert.ok(screen.frames.every(f=>!('transform' in f)),'Fixed footer parent never translates');
 const geometry=await page.evaluate(async()=>{const ys=[];for(let i=0;i<10;i++){ys.push(document.querySelector('.statement-bottom').getBoundingClientRect().top);await new Promise(requestAnimationFrame);}return ys;});assert.ok(Math.max(...geometry)-Math.min(...geometry)<1,'Fixed action bar stays stationary throughout screen entry');
 await page.evaluate(()=>motionCalls=[]);await page.locator('#statementGave').click();await page.waitForFunction(()=>motionCalls.some(c=>c.id==='ledgerEntrySheet'));
 const sheet=await page.evaluate(()=>motionCalls.find(c=>c.id==='ledgerEntrySheet'));assert.ok(sheet.options.duration<=190);assert.ok(sheet.frames[0].transform.includes('translateY(8px)'));assert.equal(await page.locator('#ledgerEntryForm [name=amount]').evaluate(e=>e===document.activeElement),true,'Amount focus is ready during sheet entry');
 await page.emulateMedia({reducedMotion:'reduce'});await page.waitForTimeout(40);assert.equal(await page.locator('#ledgerEntrySheet').evaluate(e=>e.getAnimations().length),0,'Reduced-motion change cancels an active sheet');
 await page.locator('#ledgerEntryClose').click();await page.locator('#statementBack').click();await page.evaluate(()=>motionCalls=[]);await page.locator('[data-shell-tab=create]').click();await page.waitForTimeout(30);assert.equal(await page.evaluate(()=>motionCalls.length),0,'Reduced-motion opening has no scripted animation');await page.evaluate(()=>document.querySelector('#appCreateSheet').close());
 await page.emulateMedia({reducedMotion:'no-preference'});await page.evaluate(()=>motionCalls=[]);await page.locator('[data-shell-tab=create]').click();await page.waitForFunction(()=>motionCalls.some(c=>c.id==='appCreateSheet'));const create=await page.evaluate(()=>motionCalls.find(c=>c.id==='appCreateSheet'));assert.ok(create.options.duration<=190);await page.evaluate(()=>document.querySelector('#appCreateSheet').close());
 for(const route of ['home','reports','account','ledger','home','ledger'])await page.locator('[data-shell-tab='+route+']').click();await page.waitForTimeout(240);
 assert.equal(await page.evaluate(()=>document.querySelector('#ledgerPage').getAnimations().length),0,'Rapid navigation leaves no active page animation');
 assert.equal(await page.locator('#ledgerPage').evaluate(e=>getComputedStyle(e).transform),'none');assert.equal(await page.locator('#ledgerPage').evaluate(e=>getComputedStyle(e).opacity),'1');
}
assert.deepEqual(errors,[]);console.log('PASS quick screen/statement entrances, stationary fixed controls, sheet animation/focus, reduced motion, create sheet and rapid navigation in light/black themes');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});`;eval(base.slice(0,start)+suite);
