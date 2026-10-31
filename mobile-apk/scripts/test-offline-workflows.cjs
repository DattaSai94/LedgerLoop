const fs=require('node:fs'),path=require('node:path');
const base=fs.readFileSync(path.join(__dirname,'test-report-ui.cjs'),'utf8'),start=base.indexOf("await page.goto('https://ledgerloop.test/')");
const suite=String.raw`
await page.addInitScript(()=>{
 window.nativeCalls=[];window.pendingCount=0;window.revisions=Object.fromEntries(Object.keys(state).map(name=>[name,1]));window.localEvents=[];window.stagedPhotos=new Map();
 AndroidBridge.isLocalFirstEnabled=()=>true;AndroidBridge.isNetworkAvailable=()=>false;
 AndroidBridge.prepareInvoicePdf=(id,payload)=>queueMicrotask(()=>__phoneDocumentReady(id,{ok:true,result:{base64:'JVBERi0xLjQ=',name:JSON.parse(payload).name}}));AndroidBridge.getCurrentAccountEmail=()=> 'test@example.invalid';
 AndroidBridge.invokeFirestoreCall=(id,method,json)=>{const request=JSON.parse(json);nativeCalls.push({method,request});queueMicrotask(()=>{try{let value;
  if(method==='read')value={tables:request.tables.map(table=>request.knownRevisions?.[table]===revisions[table]?{table,revision:revisions[table],unchanged:true}:{table,revision:revisions[table],rows:structuredClone(state[table])}),fromCache:true,pendingCount};
  else if(method==='commit'){for(const change of request.changes){state[change.table]=structuredClone(change.rows);revisions[change.table]++;}pendingCount++;localEvents.unshift({id:String(pendingCount),...request.activity,createdAt:Date.now(),actorEmail:'test@example.invalid',tables:request.changes.map(c=>c.table),pending:true});value={savedOnPhone:true,pendingCount,recordRevisions:revisions,tables:Object.entries(state).map(([table,rows])=>({table,rows})),revisions:request.changes.map(c=>({table:c.table,revision:revisions[c.table]}))};}
  else if(method==='localActivity')value={events:localEvents};
  else if(method==='stagePicture'){const url='local-photo://00000000-0000-0000-0000-000000000001';stagedPhotos.set(url,request.pictureData);value={url};}
  else if(method==='localPictureGet')value={data:stagedPhotos.get(request.url)};
  else if(method==='phoneBackupSave')value={saveRequested:true};
  else if(method==='phoneBackupRead')value={tables:request.backup.tables,createdAt:1793420000000,pictureCount:0,key:'synthetic-backup-key'};
  else if(method==='phoneBackupMedia')value={restored:true};
  else if(method==='syncNow')value={pendingCount};
  else throw Error('Unexpected native call '+method);
  __firestoreResult(id,{ok:true,result:structuredClone(value)});
 }catch(error){__firestoreResult(id,{ok:false,error:error.message});}});};
});
await page.addInitScript(fs.readFileSync(root+'/mobile-apk/app/src/main/assets/firestore-rpc.js','utf8'));
await page.goto('https://ledgerloop.test/');
await page.evaluate(async()=>{
 window.offlineRpc=(method,...args)=>new Promise((resolve,reject)=>google.script.run.withSuccessHandler(resolve).withFailureHandler(e=>reject(Error(e.message)))[method](...args));
 await offlineRpc('saveSettings',{businessName:'Offline Synthetic Business'});
 await offlineRpc('saveLedgerCustomer',{name:'Offline Customer',partyType:'Customer'});
 const entry=await offlineRpc('saveLedgerEntry',{customer:'Offline Customer',kind:'gave',amount:25,date:'2026-10-31',pictureData:'data:image/jpeg;base64,AQ=='});window.offlineEntryId=entry.entryId;
 await offlineRpc('saveLedgerEntry',{customer:'Offline Customer',kind:'got',amount:5,date:'2026-10-31'});
 const bill=await offlineRpc('saveBill',{billNumber:'OFFLINE-1',pictureData:'data:image/jpeg;base64,AQ==',party:'Offline Customer',date:'2026-10-31',items:[{itemName:'Books',itemQuantity:2,itemPcs:3,itemPrice:5}]});
 await offlineRpc('saveBillPayment',{customer:'Offline Customer',billId:bill.billId,paymentId:'PAY-SYNTHETIC-OFFLINE',amount:5,date:'2026-10-31',paymentMode:'Cash'});
 await offlineRpc('saveInvoice',{invoiceNumber:'2026-27/75',invoiceDate:'2026-10-31',clientName:'Offline Customer',documentType:'Tax Invoice',quantity:2,rate:100});
 await offlineRpc('saveInvoice',{invoiceNumber:'BOS-OFFLINE',invoiceDate:'2026-10-31',clientName:'Offline Customer',documentType:'Bill of Supply',items:[{itemName:'Books',quantity:1,rate:100}]});
 await offlineRpc('deleteInvoice','SYNTH-1','Tax Invoice');await offlineRpc('restoreInvoice','SYNTH-1','Tax Invoice');
});
assert.equal(await page.evaluate(async()=> (await offlineRpc('getLedgerPictureData',offlineEntryId,0))), 'data:image/jpeg;base64,AQ==');
assert.ok((await page.evaluate(async()=>offlineRpc('getActivityHistory'))).length>=8);
assert.equal((await page.evaluate(async()=>offlineRpc('getInvoicePdfBase64','2026-27/75','Tax Invoice'))).base64,'JVBERi0xLjQ=');
assert.equal((await page.evaluate(async()=>offlineRpc('getInvoicePdfBase64','BOS-OFFLINE','Bill of Supply'))).base64,'JVBERi0xLjQ=');
const exports=await page.evaluate(async()=>({ledger:await offlineRpc('exportLedger',{customer:'Offline Customer',fromDate:'2026-10-31',toDate:'2026-10-31'}),invoices:await offlineRpc('exportInvoices',{documentType:'Tax Invoice',fromDate:'2026-10-31',toDate:'2026-10-31'})}));
assert.equal(exports.ledger.count,4);assert.equal(exports.invoices.count,1);
for(const [kind,value] of Object.entries(exports)){const bytes=Buffer.from(value.base64,'base64');assert.equal(bytes.subarray(0,2).toString(),'PK');assert.ok(bytes.includes(Buffer.from('Offline Customer')));fs.mkdirSync(root+'/tmp/offline-all',{recursive:true});fs.writeFileSync(root+'/tmp/offline-all/'+kind+'.xlsx',bytes);}
const info=await page.evaluate(async()=>({settings:await offlineRpc('getSettings'),search:await offlineRpc('getWorkspaceSearch','Offline'),reconciliation:await offlineRpc('getCustomerReconciliation',{customer:'Offline Customer'})}));assert.equal(info.settings.businessName,'Offline Synthetic Business');assert.ok(info.reconciliation);
await page.evaluate(async()=>{const file=new File([await createAuditorWorkbook([{name:'Synthetic',rows:[['Name','Amount'],['Offline Customer',25]]}])],'offline.xlsx');await deliverPhoneExcelFile(file,false);await deliverPhoneExcelFile(file,true);});assert.deepEqual(await page.evaluate(()=>exportCalls.map(c=>c.name)),['saveExcelBase64','shareExcelBase64']);
await page.evaluate(()=>openAccountSettings());await page.locator('#phoneBackupSave').click();await page.waitForFunction(()=>document.querySelector('#phoneBackupStatus').textContent.includes('Choose a local folder'));
await page.evaluate(()=>dispatchEvent(new CustomEvent('phone-backup-saved',{detail:{saved:true}})));assert.match(await page.locator('#phoneBackupStatus').textContent(),/backup saved/);
const backup=await page.evaluate(()=>({tables:structuredClone(state)}));await page.locator('#phoneBackupFile').setInputFiles({name:'Synthetic-backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});await page.waitForFunction(()=>document.querySelector('#phoneBackupStatus').textContent.includes('backup merged'));
assert.equal(await page.evaluate(()=>calls.length),0,'No Apps Script call is made by offline workflows');assert.deepEqual(errors,[]);
console.log('PASS: offline settings/customers/ledger/photos/bills/payments/invoices/PDF calls/activity/search/reconciliation/real XLSX exports/native save+share and phone-backup UI; zero Apps Script calls');
`;
eval(base.slice(0,start)+suite+"}finally{await browser.close()}})().catch(error=>{console.error(error);process.exitCode=1});");
