const fs=require('fs'),path=require('path');
const root=require('path').resolve(__dirname,'../..');
let code=fs.readFileSync(root+'/mobile-apk/scripts/test-report-ui.cjs','utf8');
const start=code.indexOf("await page.locator('[data-shell-tab=ledger]').click()");
const end=code.indexOf('}finally{await browser.close()');
code=code.slice(0,start)+`
await page.locator('#goGenerate').evaluate(b=>b.click());
const result=await page.evaluate(async()=>{
 const form=document.querySelector('#f'),field=form.elements.hsnSac,type=form.elements.documentType;
 const hidden=field.type==='hidden'&&getComputedStyle(field.closest('label')).display==='none';
 field.value='';const fresh=new FormData(form).get('hsnSac');
 form.reset();await Promise.resolve();const reset=field.value;
 type.value='Bill of Supply';type.dispatchEvent(new Event('change',{bubbles:true}));const supply=new FormData(form).get('hsnSac');
 type.value='Tax Invoice';type.dispatchEvent(new Event('change',{bubbles:true}));const switched=new FormData(form).get('hsnSac');
 field.value='9999';const edited=new FormData(form).get('hsnSac');
 return {hidden,fresh,reset,supply,switched,edited};
});
assert.deepEqual(result,{hidden:true,fresh:'4823',reset:'4823',supply:'',switched:'4823',edited:'4823'});
assert.deepEqual(errors,[]);console.log('PASS hidden tax HSN4823: initial/new, cleared field, reset, supply switch, edited value and serialized payload');
`+code.slice(end);
process.argv[2]=root;eval(code);
