const fs=require('fs');const root=require('path').resolve(__dirname,'../..');
let code=fs.readFileSync(root+'/mobile-apk/scripts/test-report-ui.cjs','utf8');
const start=code.indexOf("await page.locator('[data-shell-tab=ledger]').click()"),end=code.indexOf('}finally{await browser.close()');
code=code.slice(0,start)+`
await page.evaluate(()=>{window.motionCalls=[];const animate=Element.prototype.animate;Element.prototype.animate=function(frames,options){motionCalls.push({id:this.id,frames,options});return animate.call(this,frames,options);};});
await page.locator('[data-shell-tab=ledger]').click();
await page.waitForFunction(()=>motionCalls.some(call=>call.id==='ledgerPage'));
assert.ok(await page.evaluate(()=>motionCalls.find(call=>call.id==='ledgerPage').options.duration<=300),'Screen transitions finish within 300ms');
assert.equal(await page.evaluate(()=>motionCalls.filter(call=>call.id==='ledgerPage').every(call=>call.frames.every(frame=>!('transform' in frame)))),true,'Page container does not move fixed controls');
await page.waitForTimeout(300);await page.evaluate(()=>motionCalls=[]);
await page.evaluate(()=>{for(let i=0;i<30;i++)document.querySelector('#ledgerStatus').textContent='Loaded '+i;document.querySelector('#ledgerPage').hidden=false;});
await page.waitForTimeout(30);assert.equal(await page.evaluate(()=>motionCalls.length),0,'Content updates and repeated visibility assignment do not animate');
await page.emulateMedia({reducedMotion:'reduce'});await page.locator('[data-shell-tab=home]').click();await page.waitForTimeout(30);
assert.equal(await page.evaluate(()=>motionCalls.length),0,'Reduced motion prevents page effects');
await page.emulateMedia({reducedMotion:'no-preference'});await page.locator('[data-shell-tab=reports]').click();await page.waitForFunction(()=>motionCalls.some(call=>call.id==='dashboardPage'));
await page.locator('[data-shell-tab=account]').click();await page.locator('[data-shell-tab=ledger]').click();await page.waitForTimeout(300);
assert.equal(await page.evaluate(()=>document.querySelector('#ledgerPage').getAnimations().length),0,'Animations finish without leaving opacity styles');
assert.equal(await page.locator('#ledgerPage').evaluate(n=>getComputedStyle(n).opacity),'1');
assert.deepEqual(errors,[]);console.log('PASS directional content entry with fixed page containers; no content-update restarts; reduced-motion support; rapid navigation cleanup');
`+code.slice(end);process.argv[2]=root;eval(code);

