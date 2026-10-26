const fs=require('node:fs'),path=require('node:path');
const base=fs.readFileSync(path.join(__dirname,'test-report-ui.cjs'),'utf8'),start=base.indexOf("await page.goto('https://ledgerloop.test/')");
const suite=String.raw`
await page.goto('https://ledgerloop.test/');await page.evaluate(()=>document.fonts.ready);
async function choice(id,value){await page.evaluate(({id,value})=>{const el=document.getElementById(id);el.value=value;el.dispatchEvent(new Event('change'));},{id,value});await page.waitForTimeout(80);}
await page.locator('[data-shell-tab=account]').click();assert.equal(await page.locator('#accountAppearance').isVisible(),true);
await page.evaluate(()=>{const el=document.createElement('section');el.dataset.exportLayout='true';el.innerHTML='<span style="font-family:serif;font-size:17px;color:rgb(10, 20, 30)">Export sample</span>';document.body.append(el);});
const baseline=await page.locator('[data-export-layout] span').evaluate(el=>{const s=getComputedStyle(el);return [s.fontFamily,s.fontSize,s.color]});
const families=await page.locator('#appFontChoice option').evaluateAll(els=>els.map(e=>e.value));
for(const family of families){await choice('appFontChoice',family);assert.ok(await page.locator('#statementName').evaluate((el,f)=>getComputedStyle(el).fontFamily.includes(f),family),'App-wide font '+family);}
for(const mode of ['light','dark','system']){await choice('appThemeChoice',mode);if(mode==='system'){await page.emulateMedia({colorScheme:'dark'});await page.waitForTimeout(80);}assert.equal(await page.evaluate(()=>document.documentElement.dataset.uiTheme),mode==='light'?'light':'dark');}
for(const size of ['90','115','100','115','100']){await choice('appTextSize',size);assert.deepEqual(await page.locator('[data-export-layout] span').evaluate(el=>{const s=getComputedStyle(el);return [s.fontFamily,s.fontSize,s.color]}),baseline,'Export layout remains untouched');}
await choice('appTextSize','115');const before=await page.locator('#appAppearanceStatus').evaluate(el=>parseFloat(getComputedStyle(el).fontSize));await page.evaluate(()=>document.querySelector('#appAppearanceStatus').append(document.createElement('span')));await page.waitForTimeout(80);assert.equal(await page.locator('#appAppearanceStatus').evaluate(el=>parseFloat(getComputedStyle(el).fontSize)),before,'New content does not compound text scaling');
await page.locator('#resetAppAppearance').click();await page.waitForTimeout(80);assert.equal(await page.locator('#appFontChoice').inputValue(),'Ledger Bill Roboto');assert.equal(await page.locator('#appThemeChoice').inputValue(),'light');
for(const width of [320,390,768]){await page.setViewportSize({width,height:844});for(const mode of ['light','dark']){await choice('appThemeChoice',mode);for(const route of ['home','ledger','reports','account']){await page.locator('[data-shell-tab='+route+']').click();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'No horizontal overflow '+route+'/'+mode+'/'+width);}}}
await choice('appFontChoice','monospace');await choice('appThemeChoice','dark');await page.reload();await page.waitForTimeout(150);assert.equal(await page.locator('#appFontChoice').inputValue(),'monospace');assert.equal(await page.evaluate(()=>document.documentElement.dataset.uiTheme),'dark');
assert.deepEqual(errors,[]);console.log('PASS: all font choices, theme/system switching, text scaling/reset without compounding, preference reload, export isolation and 320–768px primary screens');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});`;
eval(base.slice(0,start)+suite);
