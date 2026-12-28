const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),test=require('node:test'),path=require('node:path');
const assets=path.join(__dirname,'../app/src/main/assets');
function harness(responses={},cacheStore=new Map(),options={}){
 const template=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/records.json'),'utf8'));
 let state=Object.fromEntries(Object.entries(template).map(([k,v])=>[k,k==='Settings'?[['businessName','Synthetic business']]:[v[0]]]));
 const invoice=type=>{const row=Array(25).fill('');Object.assign(row,{0:'SYNTH-1',1:'2026-10-14',2:'Synthetic Customer',8:1,9:100,10:100,11:type==='Tax Invoice'?18:0,12:type==='Tax Invoice'?118:100,15:'https://drive.google.com/file/d/synthetic/view',16:type,23:'BOS-ORIGINAL-V6'});return row;};
 state.InvoiceData.push(invoice('Tax Invoice'),invoice('Bill of Supply'));
 const staged=new Map(),shared=new Map();let pendingPhone=0;const localFirst=!!options.localFirst;
 const calls=[],revisions=Object.fromEntries(Object.keys(state).map(k=>[k,1]));let failCommit=false,failUpload=false,failCache=false,commitGate=null,readGate=null;
 const c={confirm:()=>true,console,structuredClone,setTimeout,clearTimeout,crypto:require('node:crypto').webcrypto,localStorage:{getItem:()=> '1',setItem(){}},document:{querySelector:()=>null}};c.window=c;
 function remote(ok,fail){return new Proxy({},{get(_,method){if(method==='withSuccessHandler')return fn=>remote(fn,fail);if(method==='withFailureHandler')return fn=>remote(ok,fn);return(...args)=>{calls.push({kind:'remote',method,args});queueMicrotask(()=>{if(method==='storeFirestorePicture'&&failUpload){fail({message:'Upload failed'});return;}const result=responses[method]?responses[method](args):method==='prepareFirestoreInvoicePdf'?{base64:'SYNTHETICPDF',name:'Synthetic.pdf'}:method==='storeFirestorePicture'?'https://drive.google.com/file/d/synthetic-image/view':method==='readFirestoreBackup'?{tables:backup,metadata:{name:'Synthetic backup'}}:method==='getAdminUsers'?[]:{saved:true};if(result?.__error)fail?.({message:result.__error});else Promise.resolve(result).then(value=>ok?.(structuredClone(value)),error=>fail?.({message:error.message}));});};}})}
 let backup;
 c.google={script:{run:remote()}};
 c.preparePhoneInvoicePdf=async invoice=>{calls.push({kind:'localPdf',method:'invoice',args:[structuredClone(invoice)]});return {base64:'JVBERi0xLjQ=',name:'Synthetic.pdf'};};
 c.AndroidBridge={isLocalFirstEnabled:()=>localFirst,isNetworkAvailable:()=>!options.offline,invokeFirestoreCall(id,method,json){const args=JSON.parse(json);calls.push({kind:'native',method,args});queueMicrotask(async()=>{let response;try{if(options.native?.[method])response=await options.native[method](args);else if(method==='stagePicture'){const url='local-photo://00000000-0000-0000-0000-'+String(staged.size+1).padStart(12,'0');staged.set(url,args.pictureData);response={url};}else if(method==='localPictureGet')response={data:staged.get(args.url)};else if(method==='shareLinksGet')response={urls:args.urls.every(url=>shared.has(url))?args.urls.map(url=>shared.get(url)):[]};else if(method==='shareLinksPut'){args.originals.forEach((url,i)=>shared.set(url,args.urls[i]));response={saved:true};}else if(method.startsWith('pictureCache')&&failCache)throw Error('Cache unavailable');if(method==='pictureCacheGet')response=cacheStore.has(args.key)?{data:cacheStore.get(args.key)}:{};else if(method==='pictureCachePut'){cacheStore.set(args.key,args.data);response={cached:true};}else if(method==='pictureCacheClear'){cacheStore.clear();response={cleared:true};}else if(method==='read'){response={tables:Object.entries(state).filter(([table])=>args.tables.includes(table)).map(([table,rows])=>(args.knownRevisions?.[table]===revisions[table]?{table,unchanged:true,revision:revisions[table]}:{table,rows,revision:revisions[table]}))};response=structuredClone(response);if(localFirst)Object.assign(response,{localFirst:true,pendingCount:pendingPhone,fromCache:true});if(readGate&&!localFirst)await readGate;}else if(method==='commit'){if(commitGate&&!localFirst)await commitGate;if(failCommit)throw Error('Revision conflict');for(const change of args.changes){assert.equal(change.revision,revisions[change.table]);state[change.table]=structuredClone(change.rows);revisions[change.table]++;}response={revisions:args.changes.map(x=>({table:x.table,revision:revisions[x.table]}))};if(localFirst)Object.assign(response,{localFirst:true,savedOnPhone:true,pendingCount:++pendingPhone,recordRevisions:{...revisions},tables:Object.entries(state).map(([table,rows])=>({table,rows:structuredClone(rows)}))});}else if(method==='users')throw Error('Administrator access required');if(localFirst&&['read','commit','syncNow'].includes(method))response.lastSync=options.lastSync||0;c.__firestoreResult(id,{ok:true,result:structuredClone(response)});}catch(e){c.__firestoreResult(id,{ok:false,error:e.message});}})}};
 vm.createContext(c);for(const file of ['firestore-engine.js','firestore-rpc.js'])vm.runInContext(fs.readFileSync(path.join(assets,file),'utf8'),c,{filename:file});
 return {c,calls,reload(){c.google.script.run=remote();vm.runInContext(fs.readFileSync(path.join(assets,'firestore-rpc.js'),'utf8'),c);},get state(){return state},call:(method,...args)=>new Promise((resolve,reject)=>c.google.script.run.withSuccessHandler(resolve).withFailureHandler(e=>reject(Error(e.message)))[method](...args)),externalUpdate(table,change){change(state[table]);revisions[table]++;},snapshot(){backup=structuredClone(state);},failCommit(value){failCommit=value},failUpload(value){failUpload=value},failCache(value){failCache=value},holdRead(){let release;readGate=new Promise(resolve=>release=resolve);return ()=>{readGate=null;release();};},holdCommit(){let release;commitGate=new Promise(resolve=>release=resolve);return ()=>{commitGate=null;release();};}};
}
test('PDF cache separates Tax and Supply and rejects recycled records',async()=>{const h=harness();await h.call('getInvoicePdfBase64','SYNTH-1','Tax Invoice');await h.call('getInvoicePdfBase64','SYNTH-1','Tax Invoice');assert.equal(h.calls.filter(c=>c.method==='prepareFirestoreInvoicePdf').length,1);await h.call('getInvoicePdfBase64','SYNTH-1','Bill of Supply');assert.equal(h.calls.filter(c=>c.method==='prepareFirestoreInvoicePdf').length,2);await h.call('deleteInvoice','SYNTH-1','Bill of Supply');await assert.rejects(h.call('getInvoicePdfBase64','SYNTH-1','Bill of Supply'),/not found/);assert.equal((await h.call('listInvoices',{documentType:'Tax Invoice'})).length,1);await h.call('restoreInvoice','SYNTH-1','Bill of Supply');await h.call('getInvoicePdfBase64','SYNTH-1','Bill of Supply');assert.equal(h.calls.filter(c=>c.method==='prepareFirestoreInvoicePdf').length,3);});
test('Image upload precedes atomic linked bill and ledger commit',async()=>{const h=harness();await h.call('saveSettings',{ledgerStandalone:'false'});await h.call('saveLedgerCustomer',{name:'Synthetic Customer',partyType:'Customer'});const saved=await h.call('saveBill',{billNumber:'SYNTH-BILL',party:'Synthetic Customer',date:'2026-10-14',items:[{itemName:'Item',itemQuantity:2,itemPcs:1,itemPrice:5}],pictureData:'synthetic'});const upload=h.calls.findIndex(c=>c.method==='storeFirestorePicture');const commit=h.calls.findIndex((c,i)=>i>upload&&c.method==='commit');assert.ok(commit>upload);assert.deepEqual(h.calls[commit].args.changes.map(c=>c.table).sort(),['Bills','Ledger']);assert.equal((await h.call('getLedger',{customer:'Synthetic Customer'})).summary.closingBalance,10);await h.call('deleteBill',saved.billId);assert.equal((await h.call('getLedger',{customer:'Synthetic Customer'})).summary.closingBalance,0);});
test('Failed image upload does not write a bill or ledger record',async()=>{const h=harness();await h.call('saveSettings',{ledgerStandalone:'false'});await h.call('saveLedgerCustomer',{name:'Synthetic Customer',partyType:'Customer'});const before=h.calls.filter(c=>c.method==='commit').length;h.failUpload(true);await assert.rejects(h.call('saveBill',{billNumber:'FAIL-UPLOAD',party:'Synthetic Customer',date:'2026-10-19',items:[{itemName:'Book',itemQuantity:1,itemPcs:1,itemPrice:10}],pictureData:'synthetic'}),/Upload failed/);assert.equal(h.calls.filter(c=>c.method==='commit').length,before);});
test('Backup and export use refreshed Firebase records; restore preview is read-only',async()=>{const h=harness();h.snapshot();await h.call('backupSpreadsheet');await h.call('exportInvoices',{documentType:'Bill of Supply'});assert.ok(h.calls.find(c=>c.method==='backupFirestoreTables').args[0].InvoiceData.length===3);assert.equal(h.calls.find(c=>c.method==='exportFirestoreRows').args[0],'exportInvoices');const commits=h.calls.filter(c=>c.method==='commit').length;await h.call('previewSpreadsheetBackup','synthetic-backup');assert.equal(h.calls.filter(c=>c.method==='commit').length,commits);h.externalUpdate('InvoiceData',rows=>{rows[2][19]=true;rows[2][20]=new Date().toISOString();});await h.call('restoreSpreadsheetBackup','synthetic-backup');assert.equal((await h.call('listRecycleBin')).length,1,'Merge preserves newer recycled status');});
test('Revision failure discards local state and next call reloads records',async()=>{const h=harness();await h.call('listInvoices',{});h.failCommit(true);await assert.rejects(h.call('deleteInvoice','SYNTH-1','Tax Invoice'),/Revision conflict/);h.failCommit(false);const reads=h.calls.filter(c=>c.method==='read').length;assert.equal((await h.call('listInvoices',{documentType:'Tax Invoice'})).length,1);assert.equal(h.calls.filter(c=>c.method==='read').length,reads+1);});
test('Admin native denial propagates without granting access',async()=>{const h=harness();await assert.rejects(h.call('getAdminUsers'),/Administrator access required/);assert.equal(h.calls.filter(c=>c.method==='getAdminUsers').length,0);});

function savedInvoiceFixture(){return {invoiceNumber:'SYNTH-NEW',invoiceDate:'2026-10-16',clientName:'Synthetic Customer',documentType:'Tax Invoice',quantity:1,rate:100,amount:100,tax18:18,totalValue:118,fileUrl:'https://drive.google.com/file/d/synthetic-new/view',pdfLayoutVersion:'TAX-ORIGINAL-V1'};}
test('Slow PDF preparation does not block fresh database reads and sync',async()=>{
 let finish;const delayed=new Promise(resolve=>finish=resolve),h=harness({prepareFirestoreInvoicePdf:()=>delayed});
 const pdf=h.call('getInvoicePdfBase64','SYNTH-1','Tax Invoice');
 while(!h.calls.some(c=>c.method==='prepareFirestoreInvoicePdf'))await new Promise(resolve=>setImmediate(resolve));
 try{const result=await Promise.race([h.call('retrySyncConnection'),new Promise((_,reject)=>setTimeout(()=>reject(Error('PDF blocked sync')),150))]);assert.equal(result.refreshed,true);}finally{finish({base64:'PDF',name:'Invoice_SYNTH-1.pdf'});}
 assert.equal((await pdf).name,'Invoice_SYNTH-1.pdf');
});
test('Delete reloads after archive wait and retains other-device invoice changes',async()=>{
 let h;h=harness({deleteInvoice:()=>{h.externalUpdate('InvoiceData',rows=>{rows[2][2]='Updated on another device';});return {deleted:true};}});
 await h.call('deleteInvoice','SYNTH-1','Tax Invoice');assert.equal(h.state.InvoiceData[1][19],true);assert.equal(h.state.InvoiceData[2][2],'Updated on another device');
});
test('Delete refuses replacement invoice identity after archive wait',async()=>{
 let h;h=harness({deleteInvoice:()=>{h.externalUpdate('InvoiceData',rows=>{rows[1][15]='https://drive.google.com/file/d/replacement/view';});return {deleted:true};}});
 await assert.rejects(h.call('deleteInvoice','SYNTH-1','Tax Invoice'),/Invoice changed/);assert.notEqual(h.state.InvoiceData[1][19],true);
});
test('Revision-only read response preserves unchanged table rows',async()=>{
 const h=harness();await h.call('listInvoices',{});h.c.refreshFirestoreData();assert.equal((await h.call('listInvoices',{})).length,2);const reads=h.calls.filter(c=>c.method==='read');assert.equal(reads.at(-1).args.knownRevisions.InvoiceData,1);
});
test('New save response avoids a follow-up invoice lookup and PDF retrieval',async()=>{const invoice=savedInvoiceFixture(),h=harness({saveInvoice:()=>({invoiceNumber:invoice.invoiceNumber,invoice,pdf:{base64:'NEWPDF',name:'New.pdf'}})});await h.call('saveInvoice',{invoiceNumber:'SYNTH-NEW',documentType:'Tax Invoice'});assert.equal(h.calls.filter(c=>c.method==='getInvoice').length,0);assert.equal((await h.call('getInvoicePdfBase64','SYNTH-NEW','Tax Invoice')).base64,'NEWPDF');assert.equal(h.calls.filter(c=>c.method==='prepareFirestoreInvoicePdf').length,0);assert.equal(h.state.InvoiceData.find(r=>r[0]==='SYNTH-NEW')[23],'TAX-ORIGINAL-V1');});
test('Older save response retains invoice and PDF lookup fallback',async()=>{const invoice=savedInvoiceFixture(),h=harness({saveInvoice:()=>({invoiceNumber:invoice.invoiceNumber}),getInvoice:()=>invoice});await h.call('saveInvoice',{invoiceNumber:'SYNTH-NEW',documentType:'Tax Invoice'});assert.equal(h.calls.filter(c=>c.method==='getInvoice').length,1);await h.call('getInvoicePdfBase64','SYNTH-NEW','Tax Invoice');assert.equal(h.calls.filter(c=>c.method==='prepareFirestoreInvoicePdf').length,1);});
test('An edited invoice replaces the session PDF cache after commit',async()=>{let saved=0;const invoice=savedInvoiceFixture(),h=harness({saveInvoice:()=>({invoiceNumber:invoice.invoiceNumber,invoice,pdf:{base64:'VERSION'+(++saved),name:'New.pdf'}})});await h.call('saveInvoice',{invoiceNumber:'SYNTH-NEW'});assert.equal((await h.call('getInvoicePdfBase64','SYNTH-NEW','Tax Invoice')).base64,'VERSION1');await h.call('saveInvoice',{invoiceNumber:'SYNTH-NEW',editingInvoiceNumber:'SYNTH-NEW'});assert.equal((await h.call('getInvoicePdfBase64','SYNTH-NEW','Tax Invoice')).base64,'VERSION2');assert.equal(h.state.InvoiceData.filter(r=>r[0]==='SYNTH-NEW').length,1);});

test('Permanent deletion keeps Firestore recycle record on network failure and retries safely',async()=>{let fail=true;const h=harness({permanentlyDeleteInvoice:()=>fail?{__error:'Network unavailable'}:{deleted:true,archiveChecked:true}});h.externalUpdate('InvoiceData',rows=>{rows[1][19]=true;rows[1][20]=new Date().toISOString();});await assert.rejects(h.call('permanentlyDeleteInvoice','SYNTH-1','Tax Invoice'),/Network unavailable/);assert.equal((await h.call('listRecycleBin')).length,1);fail=false;const before=h.calls.length;await h.call('permanentlyDeleteInvoice','SYNTH-1','Tax Invoice');assert.equal((await h.call('listRecycleBin')).length,0);const calls=h.calls.slice(before),remote=calls.findIndex(c=>c.method==='permanentlyDeleteInvoice'),commit=calls.findIndex(c=>c.method==='commit');assert.ok(remote<commit);assert.equal(calls[remote].args[2].expectedFileUrl,'https://drive.google.com/file/d/synthetic/view');assert.equal((await h.call('listInvoices',{documentType:'Bill of Supply'})).length,1);});
test('Unconfirmed or failed PDF cleanup does not commit permanent deletion',async()=>{for(const response of [{deleted:true},{deleted:false,archiveChecked:true,fileCleanupPending:true}]){const h=harness({permanentlyDeleteInvoice:()=>response});h.externalUpdate('InvoiceData',rows=>{rows[1][19]=true;rows[1][20]=new Date().toISOString();});const before=h.calls.filter(c=>c.method==='commit').length;await assert.rejects(h.call('permanentlyDeleteInvoice','SYNTH-1','Tax Invoice'),/not complete/);assert.equal(h.calls.filter(c=>c.method==='commit').length,before);assert.equal((await h.call('listRecycleBin')).length,1);}});
test('Empty Bin targets only selected Firestore recycle records and keeps retry state on partial failure',async()=>{const h=harness({permanentlyDeleteInvoice:args=>args[1]==='Tax Invoice'?{deleted:true,archiveChecked:true}:{__error:'Drive denied'}});h.externalUpdate('InvoiceData',rows=>{rows[1][19]=true;rows[1][20]=new Date().toISOString();rows[2][19]=true;rows[2][20]=new Date().toISOString();});await assert.rejects(h.call('emptyRecycleBin'),/Drive denied/);assert.equal((await h.call('listRecycleBin')).length,2);assert.equal(h.calls.filter(c=>c.kind==='remote'&&c.method==='emptyRecycleBin').length,0);});

test('Delete and restore archive failures do not commit a misleading Firestore change',async()=>{const h=harness({deleteInvoice:()=>({__error:'Archive unavailable'})});await assert.rejects(h.call('deleteInvoice','SYNTH-1','Tax Invoice'),/Archive unavailable/);assert.equal((await h.call('listRecycleBin')).length,0);assert.equal((await h.call('listInvoices',{documentType:'Tax Invoice'})).length,1);const restore=harness({restoreInvoice:()=>({__error:'Archive unavailable'})});restore.externalUpdate('InvoiceData',rows=>{rows[1][19]=true;rows[1][20]=new Date().toISOString();});await assert.rejects(restore.call('restoreInvoice','SYNTH-1','Tax Invoice'),/Archive unavailable/);assert.equal((await restore.call('listRecycleBin')).length,1);});
test('Firestore conflict after archive cleanup leaves a record that can be retried',async()=>{const h=harness({permanentlyDeleteInvoice:()=>({deleted:true,archiveChecked:true,alreadyDeleted:true})});h.externalUpdate('InvoiceData',rows=>{rows[1][19]=true;rows[1][20]=new Date().toISOString();});h.failCommit(true);await assert.rejects(h.call('permanentlyDeleteInvoice','SYNTH-1','Tax Invoice'),/Revision conflict/);h.failCommit(false);assert.equal((await h.call('listRecycleBin')).length,1);await h.call('permanentlyDeleteInvoice','SYNTH-1','Tax Invoice');assert.equal((await h.call('listRecycleBin')).length,0);});

test('Successful commits carry compact activity metadata and saved sync state',async()=>{const h=harness();await h.call('saveLedgerCustomer',{name:'Synthetic party',pictureData:'DO-NOT-LOG'});const commit=h.calls.find(c=>c.method==='commit');assert.equal(commit.args.activity.action,'saveLedgerCustomer');assert.equal(commit.args.activity.reference,'Synthetic party');assert.equal(JSON.stringify(commit.args.activity).includes('DO-NOT-LOG'),false);assert.equal(h.c.ledgerSyncState.status,'saved');});
test('Retry connection reloads from server and never replays a failed mutation',async()=>{const h=harness();h.failCommit(true);await assert.rejects(h.call('deleteInvoice','SYNTH-1','Tax Invoice'),/Revision conflict/);assert.equal(h.c.ledgerSyncState.status,'error');h.failCommit(false);const writes=h.calls.filter(c=>c.method==='commit').length,deletes=h.calls.filter(c=>c.kind==='remote'&&c.method==='deleteInvoice').length;await h.call('retrySyncConnection');assert.equal(h.calls.filter(c=>c.method==='commit').length,writes);assert.equal(h.calls.filter(c=>c.kind==='remote'&&c.method==='deleteInvoice').length,deletes);assert.equal(h.calls.filter(c=>c.method==='read').at(-1).args.server,true);assert.equal(h.c.ledgerSyncState.status,'refreshed');});
test('A successful read cannot hide a prior failed operation',async()=>{const h=harness({deleteInvoice:()=>({__error:'Archive unavailable'})});await assert.rejects(h.call('deleteInvoice','SYNTH-1','Tax Invoice'));await h.call('listInvoices',{});assert.equal(h.c.ledgerSyncState.status,'error');assert.equal(h.c.ledgerSyncState.operation,'deleteInvoice');});

test('Imported multi-image rows retain attachments/source details across edits and select exact image',async()=>{const urls=['https://drive.google.com/file/d/first/view','https://drive.google.com/file/d/second/view'],h=harness({getFirestorePicture:args=>args[0]});await h.call('saveLedgerCustomer',{name:'Synthetic Customer',partyType:'Customer'});const saved=await h.call('saveLedgerEntry',{customer:'Synthetic Customer',kind:'gave',amount:10,date:'2026-10-19'});const row=h.state.Ledger.find(r=>r[0]===saved.entryId);row[9]=urls[0];row[10]=JSON.stringify(urls);row[11]=JSON.stringify({source:'khatabook',originalName:'Original alias'});await h.call('retrySyncConnection');const record=(await h.call('getLedger',{customer:'Synthetic Customer'})).rows[0];assert.deepEqual(Array.from(record.pictureUrls),urls);assert.equal(await h.call('getLedgerPictureData',saved.entryId,1),urls[1]);await assert.rejects(h.call('getLedgerPictureData',saved.entryId,2),/not found/);await h.call('updateLedgerEntry',{entryId:saved.entryId,customer:'Synthetic Customer',kind:'gave',amount:12,date:'2026-10-19'});const updated=h.state.Ledger.find(r=>r[0]===saved.entryId);assert.equal(updated[10],JSON.stringify(urls));assert.equal(JSON.parse(updated[11]).originalName,'Original alias');});

function cacheFixture(h,version='v1'){h.state.Ledger.push(['CACHE-1','2026-10-19','Synthetic Customer','Receipt',10,0,'',version,'Cash','https://drive.google.com/file/d/cache-first/view',JSON.stringify(['https://drive.google.com/file/d/cache-first/view','https://drive.google.com/file/d/cache-second/view'])]);}
test('Disk cache skips repeat Drive fetches and persists across page reload/offline source',async()=>{const store=new Map(),data='data:image/jpeg;base64,/9j/',h=harness({getFirestorePicture:()=>data},store);cacheFixture(h);assert.equal(await h.call('getLedgerPictureData','CACHE-1',0),data);const reads=h.calls.filter(c=>c.method==='read').length;assert.equal(await h.call('getLedgerPictureData','CACHE-1',0),data);assert.equal(h.calls.filter(c=>c.method==='getFirestorePicture').length,1);assert.equal(h.calls.filter(c=>c.method==='read').length,reads);const reload=harness({getFirestorePicture:()=>({__error:'Offline'})},store);cacheFixture(reload);assert.equal(await reload.call('getLedgerPictureData','CACHE-1',0),data);assert.equal(reload.calls.filter(c=>c.method==='getFirestorePicture').length,0);});
test('Changed image version and second attachment use independent cache entries',async()=>{const h=harness({getFirestorePicture:args=>'data:image/jpeg;base64,'+(args[0].includes('second')?'SECOND':'FIRST')});cacheFixture(h);await h.call('getLedgerPictureData','CACHE-1',0);assert.equal(await h.call('getLedgerPictureData','CACHE-1',1),'data:image/jpeg;base64,SECOND');assert.equal(h.calls.filter(c=>c.method==='getFirestorePicture').length,2);h.state.Ledger.find(r=>r[0]==='CACHE-1')[7]='v2';await h.call('retrySyncConnection');await h.call('getLedgerPictureData','CACHE-1',0);assert.equal(h.calls.filter(c=>c.method==='getFirestorePicture').length,3);});
test('Cache storage failures preserve normal picture opening; clearing removes only local copies',async()=>{const h=harness({getFirestorePicture:()=> 'data:image/jpeg;base64,/9j/'});cacheFixture(h);h.failCache(true);assert.equal(await h.call('getLedgerPictureData','CACHE-1',0),'data:image/jpeg;base64,/9j/');h.failCache(false);await h.call('getLedgerPictureData','CACHE-1',0);const remote=h.calls.filter(c=>c.method==='getFirestorePicture').length;await h.call('clearPictureCache');await h.call('getLedgerPictureData','CACHE-1',0);assert.equal(h.calls.filter(c=>c.method==='getFirestorePicture').length,remote+1);assert.equal(h.state.Ledger.filter(r=>r[0]==='CACHE-1').length,1);});

test('Duplicate ledger warning can cancel before upload/commit or explicitly allow another entry',async()=>{const h=harness();await h.call('saveLedgerCustomer',{name:'Synthetic Customer',partyType:'Customer'});const form={customer:'Synthetic Customer',kind:'gave',amount:50,date:'2026-10-19'};await h.call('saveLedgerEntry',form);let prompt='';h.c.confirm=message=>(prompt=message,false);const writes=h.calls.filter(c=>c.method==='commit').length;await assert.rejects(h.call('saveLedgerEntry',{...form,pictureData:'synthetic'}),/Save cancelled/);assert.ok(prompt.includes('Possible duplicate'));assert.equal(h.calls.filter(c=>c.method==='storeFirestorePicture').length,0);assert.equal(h.calls.filter(c=>c.method==='commit').length,writes);assert.equal(h.c.ledgerSyncState.status,'connected');h.c.confirm=()=>true;await h.call('saveLedgerEntry',form);assert.equal((await h.call('getLedger',{customer:form.customer})).rows.length,2);});
test('Duplicate guard excludes the edited entry and distinguishes dates and debit/credit direction',async()=>{const h=harness();await h.call('saveLedgerCustomer',{name:'Synthetic Customer',partyType:'Customer'});let prompts=0;h.c.confirm=()=>{prompts++;return false;};const first=await h.call('saveLedgerEntry',{customer:'Synthetic Customer',kind:'gave',amount:20,date:'2026-10-19'});await h.call('updateLedgerEntry',{entryId:first.entryId,customer:'Synthetic Customer',kind:'gave',amount:20,date:'2026-10-19'});await h.call('saveLedgerEntry',{customer:'Synthetic Customer',kind:'got',amount:20,date:'2026-10-19'});await h.call('saveLedgerEntry',{customer:'Synthetic Customer',kind:'gave',amount:20,date:'2026-10-18'});assert.equal(prompts,0);});
test('Sales bill duplicate warning compares its net ledger amount before uploading its picture',async()=>{const h=harness();await h.call('saveSettings',{ledgerStandalone:'false'});await h.call('saveLedgerCustomer',{name:'Synthetic Customer',partyType:'Customer'});const form={billNumber:'FIRST',party:'Synthetic Customer',date:'2026-10-19',items:[{itemName:'Book',itemQuantity:2,itemPcs:1,itemPrice:10}],transportLess:5,pictureData:'synthetic'};const bill=await h.call('saveBill',form);const uploads=h.calls.filter(c=>c.method==='storeFirestorePicture').length;h.c.confirm=()=>false;await assert.rejects(h.call('saveBill',{...form,billNumber:'SECOND'}),/Save cancelled/);assert.equal(h.calls.filter(c=>c.method==='storeFirestorePicture').length,uploads);await h.call('saveBill',{...form,billId:bill.billId});assert.equal(h.state.Bills.length,2);});


test('Warm ledger saves refresh only entries and parties and preserve the other cached tables',async()=>{
 const h=harness();await h.call('saveLedgerCustomer',{name:'Synthetic Customer',partyType:'Customer'});
 const before=h.state.InvoiceData.length;
 const result=await h.call('saveLedgerEntry',{customer:'Synthetic Customer',kind:'gave',amount:35,date:'2026-10-19'});
 const read=h.calls.filter(c=>c.method==='read').at(-1);
 assert.deepEqual(Array.from(read.args.tables),['Ledger','Ledger Parties']);assert.equal(read.args.server,true);
 assert.equal(result.currentBalance,35);assert.equal(result.ledger.summary.closingBalance,35);
 assert.equal(result.ledgerSync.overview.find(x=>x.name==='Synthetic Customer').balance,35);
 assert.equal((await h.call('listInvoices',{})).length,before-1,'Partial read keeps invoice records');
 assert.equal(h.calls.filter(c=>c.kind==='remote'&&c.method==='getLedger').length,0);
 const cold=harness();await cold.call('getSettings');assert.equal(cold.calls.find(c=>c.method==='read').args.tables.length,6,'First load still verifies all six tables');
});

test('Save result separates current balance, selected statement period and overview period',async()=>{
 const h=harness();await h.call('saveLedgerCustomer',{name:'Synthetic Customer',partyType:'Customer'});
 for(const form of [{kind:'gave',amount:100,date:'2026-10-18'},{kind:'got',amount:20,date:'2026-10-19'}])await h.call('saveLedgerEntry',{customer:'Synthetic Customer',...form});
 const result=await h.call('saveLedgerEntry',{customer:'Synthetic Customer',kind:'got',amount:10,date:'2026-10-20'},{fromDate:'2026-10-20',toDate:'2026-10-20'},{fromDate:'2026-10-19',toDate:'2026-10-19'});
 assert.equal(result.currentBalance,70);assert.equal(result.ledger.rows.length,1);assert.equal(result.ledger.summary.closingBalance,80);
 const overview=result.ledgerSync.overview.find(x=>x.name==='Synthetic Customer');assert.equal(overview.balance,70,'Cumulative balance remains separate from period activity');assert.equal(overview.periodGave,0);assert.equal(overview.periodGot,10,'Only the October 20 receipt belongs to this overview period');
});

test('Pending Firebase commit does not report success or change the confirmed balance',async()=>{
 const h=harness();await h.call('saveLedgerCustomer',{name:'Synthetic Customer',partyType:'Customer'});
 const release=h.holdCommit();let completed=false;
 const save=h.call('saveLedgerEntry',{customer:'Synthetic Customer',kind:'gave',amount:25,date:'2026-10-19'}).then(value=>{completed=true;return value;});
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(completed,false);assert.equal(h.state.Ledger.length,1);assert.equal(h.c.ledgerSyncState.status,'syncing');
 release();const result=await save;assert.equal(result.currentBalance,25);assert.equal(h.c.ledgerSyncState.status,'saved');
});

test('An external change invalidates a warm cache and a partial save cannot hide it',async()=>{
 const h=harness();await h.call('saveLedgerCustomer',{name:'Synthetic Customer',partyType:'Customer'});
 h.externalUpdate('InvoiceData',rows=>{rows[1][2]='Synthetic Remote Customer';});h.c.__firestoreChanged();
 await h.call('saveLedgerEntry',{customer:'Synthetic Customer',kind:'gave',amount:25,date:'2026-10-19'});
 const reads=h.calls.filter(c=>c.method==='read').length;
 const rows=await h.call('listInvoices',{});assert.ok(rows.some(row=>row.clientName==='Synthetic Remote Customer'));
 assert.equal(h.calls.filter(c=>c.method==='read').length,reads+1,'Other tables are refreshed after invalidation');
});

test('Search and reconciliation run locally with fresh reconciliation reads and no commits',async()=>{const h=harness();const before=h.calls.filter(c=>c.method==='commit').length;const search=await h.call('getWorkspaceSearch',{query:'SYNTH-1'});assert.equal(search.total,2);h.externalUpdate('Ledger',rows=>{rows.push(['read-check','2026-10-01','Synthetic Customer','Read only',1.25,0]);});const report=await h.call('getCustomerReconciliation',{customer:'Synthetic Customer'});assert.equal(report.ledgerClosing,1.25);assert.equal(report.difference,0);assert.equal(h.calls.filter(c=>c.method==='commit').length,before);assert.equal(h.calls.filter(c=>c.kind==='remote'&&['getWorkspaceSearch','getCustomerReconciliation'].includes(c.method)).length,0);});

function seedParty(h){h.state['Ledger Parties'].push(['Synthetic Customer','','','2026-10-27','Customer']);}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const waitRefresh=()=>new Promise(resolve=>setTimeout(resolve,170));
async function untilCall(h,method){for(let i=0;i<40&&!h.calls.some(c=>c.method===method);i++)await tick();assert.ok(h.calls.some(c=>c.method===method),method+' must start');}
async function responsive(promise){let timer;try{return await Promise.race([promise,new Promise((_,reject)=>timer=setTimeout(()=>reject(Error('Independent download blocked records')),500))]);}finally{clearTimeout(timer);}}

test('Slow photo opening leaves ledger reads and acknowledged saves responsive',async()=>{
 let finish;const slow=new Promise(resolve=>finish=resolve),h=harness({getFirestorePicture:()=>slow});seedParty(h);cacheFixture(h);
 const picture=h.call('getLedgerPictureData','CACHE-1',0);await untilCall(h,'getFirestorePicture');
 try{assert.equal((await responsive(h.call('getLedger',{customer:'Synthetic Customer'}))).rows.length,1);const save=await responsive(h.call('saveLedgerEntry',{customer:'Synthetic Customer',kind:'got',amount:3,date:'2026-10-27'}));assert.equal(save.currentBalance,7);assert.equal(h.c.ledgerSyncState.status,'saved');}finally{finish('data:image/jpeg;base64,PHOTO');}
 assert.equal(await picture,'data:image/jpeg;base64,PHOTO');assert.equal((await h.call('getLedger',{customer:'Synthetic Customer'})).summary.closingBalance,7);
});

test('Prepared backups and exports do not block saves and retain their captured snapshot',async()=>{
 for(const method of ['backupSpreadsheet','exportLedger','exportInvoices']){
  let finish;const slow=new Promise(resolve=>finish=resolve),remote=method==='backupSpreadsheet'?'backupFirestoreTables':'exportFirestoreRows',h=harness({[remote]:()=>slow});
  seedParty(h);const work=h.call(method,{});await untilCall(h,remote);const payload=h.calls.find(c=>c.method===remote).args.at(-1);
  try{await responsive(h.call('saveLedgerEntry',{customer:'Synthetic Customer',kind:'gave',amount:8,date:'2026-10-27'}));assert.equal(payload.Ledger.length,1,'Captured records precede later save');assert.equal(h.state.Ledger.length,2);}finally{finish({url:'synthetic-output'});}
  assert.equal((await work).url,'synthetic-output');
 }
});

test('Detached download failure reaches caller and does not hide or replay financial actions',async()=>{
 let fail;const slow=new Promise((_,reject)=>fail=reject),h=harness({getFirestorePicture:()=>slow});seedParty(h);cacheFixture(h);
 const picture=assert.rejects(h.call('getLedgerPictureData','CACHE-1',0),/Synthetic download failed/);await untilCall(h,'getFirestorePicture');
 await h.call('saveLedgerEntry',{customer:'Synthetic Customer',kind:'got',amount:2,date:'2026-10-27'});
 const writes=h.calls.filter(c=>c.method==='commit').length;fail(Error('Synthetic download failed'));await picture;
 assert.equal(h.c.ledgerSyncState.status,'error');assert.equal(h.c.ledgerSyncState.operation,'getLedgerPictureData');
 await h.call('getLedger',{customer:'Synthetic Customer'});assert.equal(h.c.ledgerSyncState.status,'error');assert.equal(h.calls.filter(c=>c.method==='commit').length,writes);
});

test('Own-write notifications before acknowledgement do not redraw or reread the saved screen',async()=>{
 const h=harness();seedParty(h);await h.call('getLedger',{});let refreshes=0;h.c.refreshAppData=()=>refreshes++;
 const release=h.holdCommit(),save=h.call('saveLedgerEntry',{customer:'Synthetic Customer',kind:'gave',amount:4,date:'2026-10-27'});await untilCall(h,'commit');
 h.c.__firestoreChanged('Ledger',2);await waitRefresh();assert.equal(refreshes,0,'Wait until pending write settles');release();await save;await tick();
 assert.equal(refreshes,0);const reads=h.calls.filter(c=>c.method==='read').length;
 await h.call('getLedger',{});assert.equal(h.calls.filter(c=>c.method==='read').length,reads);
 h.c.__firestoreChanged('Ledger',1);h.c.__firestoreChanged('Ledger',2);await waitRefresh();assert.equal(refreshes,0,'Old and duplicate notifications do not redraw');
});

test('External changes coalesce and cannot be hidden by a partial ledger save',async()=>{
 const h=harness();seedParty(h);await h.call('getLedger',{});let refreshes=0;h.c.refreshAppData=()=>refreshes++;
 h.externalUpdate('InvoiceData',rows=>{rows[1][2]='New external name';});h.c.__firestoreChanged('InvoiceData',2);h.c.__firestoreChanged('InvoiceData',2);
 await waitRefresh();assert.equal(refreshes,1);
 await h.call('saveLedgerEntry',{customer:'Synthetic Customer',kind:'gave',amount:5,date:'2026-10-27'});
 const reads=h.calls.filter(c=>c.method==='read').length;assert.ok((await h.call('listInvoices',{})).some(r=>r.clientName==='New external name'));assert.equal(h.calls.filter(c=>c.method==='read').length,reads+1);
 h.c.__firestoreChanged('InvoiceData',2);await waitRefresh();assert.equal(refreshes,1,'Acknowledged external revision is not redrawn again');
});

test('A newer external revision during a queued save still triggers a refresh',async()=>{
 const h=harness();seedParty(h);await h.call('getLedger',{});let refreshes=0;h.c.refreshAppData=()=>refreshes++;
 const release=h.holdCommit(),save=h.call('saveLedgerEntry',{customer:'Synthetic Customer',kind:'gave',amount:4,date:'2026-10-27'});await untilCall(h,'commit');
 h.c.__firestoreChanged('Ledger',3);await waitRefresh();release();await save;await tick();assert.equal(refreshes,1,'Revision 3 must survive own revision 2 acknowledgement');
});

test('Repeated notifications while a write is pending produce only one later refresh',async()=>{
 const h=harness();seedParty(h);await h.call('getLedger',{});let refreshes=0;h.c.refreshAppData=()=>refreshes++;
 const release=h.holdCommit(),save=h.call('saveLedgerEntry',{customer:'Synthetic Customer',kind:'gave',amount:4,date:'2026-10-27'});await untilCall(h,'commit');
 h.c.__firestoreChanged('InvoiceData',2);await waitRefresh();h.c.__firestoreChanged('Customers',2);await waitRefresh();assert.equal(refreshes,0);
 release();await save;await tick();assert.equal(refreshes,1);
});

test('Invalidation during an in-flight full read is retained for the following read',async()=>{
 const h=harness();await h.call('listInvoices',{});h.c.refreshFirestoreData();const reads=h.calls.filter(c=>c.method==='read').length,release=h.holdRead();
 const old=h.call('listInvoices',{});for(let i=0;i<40&&h.calls.filter(c=>c.method==='read').length===reads;i++)await tick();
 h.externalUpdate('InvoiceData',rows=>{rows[1][2]='Changed during read';});h.c.__firestoreChanged();release();await old;
 const before=h.calls.filter(c=>c.method==='read').length;assert.ok((await h.call('listInvoices',{})).some(r=>r.clientName==='Changed during read'));assert.equal(h.calls.filter(c=>c.method==='read').length,before+1);
});

test('Financial writes remain ordered and a queued save cannot run ahead of acknowledgement',async()=>{
 const h=harness();seedParty(h);await h.call('getLedger',{});const release=h.holdCommit();
 const first=h.call('saveLedgerEntry',{customer:'Synthetic Customer',kind:'gave',amount:4,date:'2026-10-27'});await untilCall(h,'commit');
 const second=h.call('saveLedgerEntry',{customer:'Synthetic Customer',kind:'got',amount:1,date:'2026-10-27'});await tick();assert.equal(h.calls.filter(c=>c.method==='commit').length,1);assert.equal(h.state.Ledger.length,1);
 release();assert.equal((await first).currentBalance,4);assert.equal((await second).currentBalance,3);assert.equal(h.state.Ledger.length,3);
});

test('Statement photo sharing resolves only the requested active account transaction pictures',async()=>{
 const h=harness({prepareStatementPhotoLinks:args=>({urls:args[0].map(()=> 'https://drive.google.com/file/d/SHARED_COPY/view')})});seedParty(h);
 const saved=await h.call('saveLedgerEntry',{customer:'Synthetic Customer',kind:'gave',amount:4,date:'2026-10-27'});
 h.externalUpdate('Ledger',rows=>{rows[1][9]='https://drive.google.com/file/d/OWN_ORIGINAL/view';});const row=h.state.Ledger[1];
 h.c.refreshFirestoreData();const shared=await h.call('prepareLedgerPhotoLinks',row[0]);assert.equal(shared.urls[0],'https://drive.google.com/file/d/SHARED_COPY/view');
 assert.equal(JSON.stringify(h.calls.find(c=>c.method==='prepareStatementPhotoLinks').args),JSON.stringify([[row[9]]]));
 await assert.rejects(h.call('prepareLedgerPhotoLinks','FOREIGN-ID'),/Transaction not found/);
});


test('Phone-first ledger/photo save does not wait for cloud upload or commit acknowledgement',{timeout:3000},async()=>{
 const h=harness({storeFirestorePicture:()=>new Promise(()=>{})},new Map(),{localFirst:true});seedParty(h);const release=h.holdCommit();
 const saved=await h.call('saveLedgerEntry',{customer:'Synthetic Customer',kind:'gave',amount:25,date:'2026-10-30',pictureData:'data:image/jpeg;base64,AQ=='});
 assert.equal(saved.currentBalance,25);assert.equal(h.calls.filter(call=>call.method==='storeFirestorePicture').length,0);assert.match(h.state.Ledger[1][9],/^local-photo:/);assert.equal(h.c.ledgerSyncState.status,'pending');
 const picture=await h.call('getLedgerPictureData',saved.entryId,0);assert.equal(picture,'data:image/jpeg;base64,AQ==');release();
});
test('Phone-first records are visible after client reload without a cloud read',{timeout:3000},async()=>{
 const h=harness({},new Map(),{localFirst:true});seedParty(h);await h.call('saveLedgerEntry',{customer:'Synthetic Customer',kind:'gave',amount:30,date:'2026-10-30'});h.reload();
 const release=h.holdRead();const result=await h.call('getLedger',{customer:'Synthetic Customer'});assert.equal(result.summary.closingBalance,30);assert.equal(h.c.ledgerSyncState.status,'pending');release();
});
test('Invoices and supply PDFs are generated locally after durable record save',{timeout:3000},async()=>{
 const h=harness({saveInvoice:()=>new Promise(()=>{}),prepareFirestoreInvoicePdf:()=>new Promise(()=>{})},new Map(),{localFirst:true});
 const saved=await h.call('saveInvoice',{invoiceNumber:'2026-27/74',invoiceDate:'2026-10-30',clientName:'Synthetic Customer',documentType:'Tax Invoice',quantity:3,rate:100,hsnSac:'4823'});
 assert.equal(saved.savedOnPhone,true);assert.equal(saved.totalValue,354);assert.equal(saved.pdf.name,'Synthetic.pdf');assert.equal(h.calls.filter(call=>call.kind==='remote'&&['saveInvoice','prepareFirestoreInvoicePdf'].includes(call.method)).length,0);
 await h.call('getInvoicePdfBase64','2026-27/74','Tax Invoice');assert.equal(h.calls.filter(call=>call.kind==='localPdf').length,2);
});
test('Shared photo links are cached on phone across client reloads',async()=>{
 const h=harness({prepareStatementPhotoLinks:()=>({urls:['https://drive.google.com/file/d/SHARED/view']})},new Map(),{localFirst:true});seedParty(h);const saved=await h.call('saveLedgerEntry',{customer:'Synthetic Customer',kind:'gave',amount:4,date:'2026-10-30'});h.externalUpdate('Ledger',rows=>rows[1][9]='https://drive.google.com/file/d/ORIGINAL/view');h.c.refreshFirestoreData();
 await h.call('prepareLedgerPhotoLinks',saved.entryId);h.reload();await h.call('prepareLedgerPhotoLinks',saved.entryId);assert.equal(h.calls.filter(call=>call.method==='prepareStatementPhotoLinks').length,1);
});

test('Phone-created invoice can be recycled and restored without an archive request',async()=>{
 const h=harness({deleteInvoice:()=>({__error:'Offline archive'}),restoreInvoice:()=>({__error:'Offline archive'})},new Map(),{localFirst:true});
 await h.call('saveInvoice',{invoiceNumber:'2026-27/75',invoiceDate:'2026-10-30',clientName:'Synthetic Customer',documentType:'Tax Invoice',quantity:1,rate:10});
 await h.call('deleteInvoice','2026-27/75','Tax Invoice');assert.equal((await h.call('listRecycleBin')).length,1);
 await assert.rejects(h.call('getInvoicePdfBase64','2026-27/75','Tax Invoice'),/not found/);
 await h.call('restoreInvoice','2026-27/75','Tax Invoice');assert.equal((await h.call('listRecycleBin')).length,0);
 assert.equal((await h.call('getInvoice','2026-27/75','','Tax Invoice')).totalValue,11.8);
 assert.equal(h.calls.filter(call=>call.kind==='remote'&&['deleteInvoice','restoreInvoice'].includes(call.method)).length,0);
});
test('Phone-first reads cannot hide a failed administration operation',async()=>{
 const h=harness({},new Map(),{localFirst:true});
 await assert.rejects(h.call('getAdminUsers'),/Administrator access/);
 await h.call('listInvoices',{});assert.equal(h.c.ledgerSyncState.status,'error');assert.equal(h.c.ledgerSyncState.operation,'getAdminUsers');
});
test('Cancelling a duplicate phone save retains pending-sync status',async()=>{
 const h=harness({},new Map(),{localFirst:true});seedParty(h);
 await h.call('saveLedgerEntry',{customer:'Synthetic Customer',kind:'gave',amount:25,date:'2026-10-30'});h.c.confirm=()=>false;
 await assert.rejects(h.call('saveLedgerEntry',{customer:'Synthetic Customer',kind:'gave',amount:25,date:'2026-10-30'}),/cancelled/);
 assert.equal(h.c.ledgerSyncState.status,'pending');assert.equal(h.state.Ledger.length,2);
});

test('A phone commit adopts independent background changes from all returned tables',async()=>{
 const h=harness({},new Map(),{localFirst:true});seedParty(h);await h.call('listInvoices',{});
 h.externalUpdate('InvoiceData',rows=>{rows[1][2]='Updated while ledger form was open';});
 await h.call('saveLedgerEntry',{customer:'Synthetic Customer',kind:'gave',amount:7,date:'2026-10-30'});
 assert.equal((await h.call('getInvoice','SYNTH-1','','Tax Invoice')).clientName,'Updated while ledger form was open');
});

test('Legacy recycled invoice restore works offline while retaining Drive archives',async()=>{
 const h=harness({},new Map(),{localFirst:true,offline:true});const url=h.state.InvoiceData[1][15];
 h.externalUpdate('InvoiceData',rows=>{rows[1][19]=true;rows[1][20]=new Date().toISOString();});
 assert.equal((await h.call('listRecycleBin')).length,1);
 await h.call('restoreInvoice','SYNTH-1','Tax Invoice');assert.equal((await h.call('listRecycleBin')).length,0);assert.equal(h.state.InvoiceData[1][15],url);assert.equal(h.calls.filter(c=>c.kind==='remote').length,0);
});
test('Offline cloud actions fail promptly without a network request or lost records',async()=>{
 const h=harness({},new Map(),{localFirst:true,offline:true});h.externalUpdate('InvoiceData',rows=>{rows[1][19]=true;rows[1][20]=new Date().toISOString();});const before=JSON.stringify(h.state);
 await assert.rejects(h.call('permanentlyDeleteInvoice','SYNTH-1','Tax Invoice'),/Internet connection required/);
 await assert.rejects(h.call('getAdminUsers'),/Internet connection required/);assert.equal(JSON.stringify(h.state),before);assert.equal(h.calls.filter(c=>c.kind==='remote').length,0);
});

test('Offline sync status retains the last successful timestamp through a queued save',async()=>{
 const h=harness({},new Map(),{localFirst:true,offline:true,lastSync:12345000});seedParty(h);await h.call('listInvoices',{});assert.equal(h.c.ledgerSyncState.status,'offline');assert.equal(h.c.ledgerSyncState.lastSync,12345000);assert.equal(h.c.ledgerSyncState.online,false);
 await h.call('saveLedgerEntry',{customer:'Synthetic Customer',kind:'gave',amount:7,date:'2026-10-31'});assert.equal(h.c.ledgerSyncState.status,'pending');assert.equal(h.c.ledgerSyncState.lastSync,12345000);assert.equal(h.c.ledgerSyncState.online,false);
});
test('An online phone snapshot is not called synced before a successful sync timestamp exists',async()=>{
 const h=harness({},new Map(),{localFirst:true});await h.call('listInvoices',{});assert.equal(h.c.ledgerSyncState.status,'connected');assert.equal(h.c.ledgerSyncState.lastSync,0);
 h.c.__localSyncChanged({localFirst:true,pendingCount:0,error:'',lastSync:12345000,recordRevisions:{}});assert.equal(h.c.ledgerSyncState.status,'saved');assert.equal(h.c.ledgerSyncState.lastSync,12345000);
});

test('A failed background attempt is visible as an error even with pending records',async()=>{
 const h=harness({},new Map(),{localFirst:true});await h.call('listInvoices',{});h.c.__localSyncChanged({localFirst:true,pendingCount:1,error:'PERMISSION_DENIED: synthetic error',lastSync:0,lastAttemptAt:12345,syncRunning:false});assert.equal(h.c.ledgerSyncState.status,'error');assert.match(h.c.ledgerSyncState.message,/PERMISSION_DENIED/);assert.equal(h.c.ledgerSyncState.lastAttemptAt,12345);
 h.c.__localSyncChanged({localFirst:true,pendingCount:1,error:'older error',lastSync:0,lastAttemptAt:23456,syncRunning:true});assert.equal(h.c.ledgerSyncState.status,'syncing');
});

test('Offline ageing and recovery operations stay local and refresh records after undo',async()=>{
 const seen=[];const h=harness({},new Map(),{localFirst:true,native:{backupHealth:()=>({verifiedAt:123,canRecheck:false}),checkPhoneBackup:args=>(seen.push(args.backup),{verifiedAt:456}),undoLocalChange:args=>(seen.push(args.id),{undone:true,pendingCount:1})}});
 const health=await h.call('getBackupHealth');assert.equal(health.verifiedAt,123);assert.equal((await h.call('checkPhoneBackup',{format:'synthetic'})).verifiedAt,456);
 await h.call('saveLedgerCustomer',{name:'Ageing',partyType:'Customer'});await h.call('saveLedgerEntry',{customer:'Ageing',kind:'gave',amount:50,date:'2026-07-01'});const aged=await h.call('getCustomerAgeing',{asOf:'2026-10-31'});assert.equal(aged.totals[3],50);
 const reads=h.calls.filter(c=>c.method==='read').length;assert.equal((await h.call('undoRecordChange','CHANGE_SYNTH')).undone,true);assert.ok(h.calls.filter(c=>c.method==='read').length>reads);assert.equal(seen[1],'CHANGE_SYNTH');assert.equal(h.calls.filter(c=>c.kind==='remote').length,0);
});

test('Cashbook saves into Settings cleanly and transient retry warnings do not flash error status',async()=>{
 const h=harness({},new Map(),{localFirst:true});
 const saved=await h.call('saveCashbookEntry',{kind:'in',amount:250,date:'2026-11-26',invoiceNo:'INV-55',category:'Cash Sale',note:'Opening',pictureData:'data:image/jpeg;base64,QUJD'});
 assert.equal(saved.cashbook.summary.balance,250);
 assert.equal(saved.entry.invoiceNo,'INV-55');
 assert.match(saved.entry.pictureUrl,/^local-photo:\/\//);
 assert.equal(await h.call('getCashbookPictureData',saved.entry.pictureUrl),'data:image/jpeg;base64,QUJD');
 assert.equal(h.state.Settings.some(([k])=>k==='cb:'+saved.entryId),true);
 h.c.__localSyncChanged({localFirst:true,pendingCount:1,error:'Saved on phone · background sync will retry. Timeout',lastSync:0,syncRunning:false});
 assert.equal(h.c.ledgerSyncState.status,'pending');
});

test('getInvoice and getInvoicePdfBase64 preserve transport field for Tax Invoice and Bill of Supply',async()=>{
 const h=harness({},new Map(),{localFirst:true});
 h.c.preparePhoneInvoicePdf=async(inv)=>({base64:'AA==',invoice:inv});
 const saved=await h.call('saveInvoice',{invoiceNumber:'2026-27/810',invoiceDate:'2026-11-27',documentType:'Tax Invoice',clientName:'Alpha',transport:'ARC Parcel',quantity:1,rate:100});
 assert.equal(saved.invoice.transport,'ARC Parcel');
 const got=await h.call('getInvoice',saved.invoiceNumber,'','Tax Invoice');
 assert.equal(got.transport,'ARC Parcel');
 const pdfRes=await h.call('getInvoicePdfBase64',saved.invoiceNumber,'Tax Invoice');
 assert.equal(pdfRes.invoice.transport,'ARC Parcel');
});
test('Default linked saveBill syncs to Ledger, syncToLedger:false stays standalone, syncBillsToLedger stages images and syncLedgerOnly only reads Ledger tables',async()=>{
 const h=harness({},new Map(),{localFirst:true,native:{syncLedgerOnly:()=>{h.externalUpdate('Ledger',rows=>rows.push(['REMOTE-L1','2026-12-05','Synthetic Customer','Remote note',500,0,'','2026-12-05','Cash','']));return {localFirst:true,pendingCount:1,error:'',syncedLedgerOnly:true,busy:false};}}});
 await h.call('saveCustomer',{clientName:'Synthetic Customer'});
 const defaultBill=await h.call('saveBill',{billNumber:'LINK-DEF-1',party:'Synthetic Customer',date:'2026-12-05',items:[{itemName:'Slate',itemQuantity:1,itemPcs:1,itemPrice:150}],pictureData:'data:image/jpeg;base64,QUJD'});
 assert.equal(defaultBill.ledgerEntryId,defaultBill.billId,'Default saveBill adds directly to Ledger');
 assert.equal(h.calls.filter(c=>c.method==='stagePicture').length,1,'Default linked bill stages its JPG');
 const billRes=await h.call('saveBill',{billNumber:'SA-RPC-1',party:'Synthetic Customer',date:'2026-12-05',items:[{itemName:'Slate',itemQuantity:2,itemPcs:1,itemPrice:100}],pictureData:'data:image/jpeg;base64,QUJD',syncToLedger:false});
 assert.equal(billRes.standalone,true);
 assert.equal(h.calls.filter(c=>c.method==='stagePicture').length,1,'syncToLedger:false bill skips photo staging');
 const lastCommit=h.calls.filter(c=>c.method==='commit').at(-1);
 assert.deepEqual(lastCommit.args.changes.map(c=>c.table),['Bills'],'Unlinked bill commits only Bills');
 const pushRes=await h.call('syncBillsToLedger',{billIds:[billRes.billId],pictures:{[billRes.billId]:'data:image/jpeg;base64,QUJD'}});
 assert.equal(pushRes.syncedCount,1,'syncBillsToLedger pushes prior unlinked Sales Bill into Ledger');
 assert.equal(h.calls.filter(c=>c.method==='stagePicture').length,2,'syncBillsToLedger stages picture for pushed bill');
 h.externalUpdate('Settings',()=>[['ledgerStandalone','true']]);
 h.calls.length;
 const afterLegacyRes=await h.call('saveBill',{billNumber:'LINK-LEGACY-1',party:'Synthetic Customer',date:'2026-12-06',items:[{itemName:'Slate',itemQuantity:1,itemPcs:1,itemPrice:200}],pictureData:'data:image/jpeg;base64,QUJD'});
 assert.equal(afterLegacyRes.ledgerEntryId,afterLegacyRes.billId,'Legacy v4.99.10 Settings row without policy v2 does not block Sales Bill sync');
 const beforeCalls=h.calls.length;
 const syncRes=await h.call('syncLedgerOnly',{});
 assert.equal(syncRes.syncedLedgerOnly,true);
 const recent=h.calls.slice(beforeCalls);
 assert.equal(recent.some(c=>c.method==='syncNow'),false,'syncLedgerOnly never calls full syncNow');
 const ledgerRead=recent.find(c=>c.method==='read');
 assert.deepEqual(Array.from(ledgerRead.args.tables),['Ledger','Ledger Parties']);
 assert.equal(ledgerRead.args.ledgerOnly,true);
 const led=await h.call('getLedger',{customer:'Synthetic Customer'});
 assert.ok(led.rows.some(r=>r.entryId==='REMOTE-L1'));
 assert.ok(led.rows.some(r=>r.entryId===billRes.billId),'Synced prior Sales Bill appears in Ledger');
 assert.equal((await h.call('listBills')).some(b=>b.billNumber==='SA-RPC-1'),true,'Bills stay preserved during syncLedgerOnly');
});
test('mergeLedgerCustomers commits only Ledger tables when standalone and combines entries without loss',async()=>{
 const h=harness({},new Map(),{localFirst:true});
 await h.call('saveSettings',{ledgerStandalone:'true'});
 await h.call('saveLedgerCustomer',{name:'Merge Src',mobile:'9000000001',gstNumber:'GST1',notes:'Note A',partyType:'Customer'});
 await h.call('saveLedgerCustomer',{name:'Merge Tgt',mobile:'9000000002',address:'Main Rd',notes:'Note B',partyType:'Customer'});
 await h.call('saveLedgerEntry',{customer:'Merge Src',kind:'gave',amount:400,date:'2026-12-05',reference:'REF-A'});
 await h.call('saveLedgerEntry',{customer:'Merge Tgt',kind:'got',amount:150,date:'2026-12-06',reference:'REF-B'});
 const commitsBefore=h.calls.filter(c=>c.method==='commit').length;
 const res=await h.call('mergeLedgerCustomers',{sourceName:'Merge Src',targetName:'Merge Tgt'});
 assert.equal(res.merged,true);
 assert.equal(res.movedCount,1);
 const mergeCommit=h.calls.filter(c=>c.method==='commit').slice(commitsBefore)[0];
 assert.deepEqual(mergeCommit.args.changes.map(c=>c.table).sort(),['Ledger','Ledger Parties'],'Standalone merge touches only Ledger and Ledger Parties');
 assert.equal(mergeCommit.args.activity.action,'mergeLedgerCustomers');
 assert.equal(mergeCommit.args.activity.reference,'Merge Src -> Merge Tgt');
 assert.equal(h.c.ledgerSyncState.status,'pending');
 const led=await h.call('getLedger',{customer:'Merge Tgt'});
 assert.equal(led.rows.length,2);
 assert.equal(led.summary.closingBalance,250);
 const party=res.parties.find(p=>p.name==='Merge Tgt');
 assert.equal(party.gstNumber,'GST1');
 assert.ok(party.notes.includes('Note B')&&party.notes.includes('Note A')&&party.notes.includes('Alt mobile: 9000000001'));
 await assert.rejects(h.call('mergeLedgerCustomers',{sourceName:'Merge Tgt',targetName:'Merge Tgt'}),/different/);
});
test('getSalesReportSummary loads only Ledger tables and returns Ledger-only customer and supplier totals',async()=>{
 const h=harness({},new Map(),{localFirst:true});
 await h.call('saveLedgerCustomer',{name:'Led Cust',partyType:'Customer'});
 await h.call('saveLedgerCustomer',{name:'Led Sup',partyType:'Supplier'});
 await h.call('saveLedgerEntry',{customer:'Led Cust',kind:'gave',amount:1200,date:'2026-12-05'});
 await h.call('saveLedgerEntry',{customer:'Led Cust',kind:'got',amount:300,date:'2026-12-06'});
 await h.call('saveLedgerEntry',{customer:'Led Sup',kind:'got',amount:4000,date:'2026-12-06'});
 await h.call('saveLedgerEntry',{customer:'Led Sup',kind:'gave',amount:1500,date:'2026-12-07'});
 const beforeCalls=h.calls.length;
 const res=await h.call('getSalesReportSummary',{});
 assert.equal(res.summary.ledgerGave,1200);
 assert.equal(res.summary.ledgerGot,300);
 assert.equal(res.summary.youWillGet,900);
 const supRes=await h.call('getSalesReportSummary',{partyType:'Supplier'});
 assert.equal(supRes.summary.partyType,'Supplier');
 assert.equal(supRes.summary.ledgerGot,4000);
 assert.equal(supRes.summary.ledgerGave,1500);
 assert.equal(supRes.summary.youWillGive,2500);
 assert.equal(supRes.topCustomers[0].customer,'Led Sup');
 const readCall=h.calls.slice(beforeCalls).find(c=>c.method==='read');
 if(readCall)assert.deepEqual(Array.from(readCall.args.tables),['Ledger','Ledger Parties']);
});
test('deleteLedgerEntry unlinks unpaid Sales Bill cleanly and clean background sync clears transient failure',async()=>{
 const h=harness({},new Map(),{localFirst:true});
 await h.call('saveLedgerCustomer',{name:'Del Party',partyType:'Customer'});
 const bill=await h.call('saveBill',{billNumber:'DEL-1',party:'Del Party',date:'2026-12-10',items:[{itemName:'Slate',itemQuantity:1,itemPcs:1,itemPrice:300}],pictureData:'p'});
 const delRes=await h.call('deleteLedgerEntry',bill.billId,{customer:'Del Party'},{});
 assert.equal(delRes.deleted,true);
 assert.equal(delRes.unlinkedBillId,bill.billId);
 assert.equal(h.state.Bills.find(r=>String(r[0])===bill.billId)[13],'');
 h.c.__localSyncChanged({localFirst:true,pendingCount:0,error:'',lastSync:Date.now(),recordRevisions:{}});
 assert.equal(h.c.ledgerSyncState.status,'saved');
});
test('updateLedgerEntry stages and returns photos for normal entries and paid/unpaid Sales Bills',async()=>{
 const h=harness({},new Map(),{localFirst:true});
 await h.call('saveLedgerCustomer',{name:'Photo Party',partyType:'Customer'});
 const led=await h.call('saveLedgerEntry',{customer:'Photo Party',kind:'gave',amount:500,date:'2026-12-10'});
 const ledUp=await h.call('updateLedgerEntry',{entryId:led.entryId,customer:'Photo Party',kind:'gave',amount:500,date:'2026-12-10',pictureData:'data:image/jpeg;base64,/9j/'});
 const ledRow=ledUp.ledger.rows.find(r=>r.entryId===led.entryId);
 assert.ok(/^local-photo:\/\//.test(ledRow.pictureUrl),'Existing ledger entry stores staged photo');
 const bill=await h.call('saveBill',{billNumber:'PH-BILL-1',party:'Photo Party',date:'2026-12-10',items:[{itemName:'Slate',itemQuantity:2,itemPcs:1,itemPrice:300}],pictureData:'data:image/jpeg;base64,/9j/'});
 await h.call('saveLedgerEntry',{customer:'Photo Party',kind:'got',amount:100,date:'2026-12-11',billId:bill.billId});
 const billUp=await h.call('updateLedgerEntry',{entryId:bill.billId,customer:'Photo Party',kind:'gave',amount:600,date:'2026-12-10',reference:'PH-BILL-1',paymentMode:'Bill',pictureData:'data:image/jpeg;base64,/9j/2'});
 const billRow=billUp.ledger.rows.find(r=>r.entryId===bill.billId);
 assert.ok(/^local-photo:\/\//.test(billRow.pictureUrl),'Paid Sales Bill entry accepts photo upload from Ledger');
 assert.notEqual(billRow.pictureUrl,bill.ledgerEntryId&&h.state.Ledger.find(r=>r[0]===bill.billId)?.[9]+'_old');
 assert.ok(billRow.description.startsWith('Bill PH-BILL-1 · '));
});
test('Offline cloud read/backup listing does not poison phone-first ledgerSyncState with error banner',async()=>{
 const h=harness({},new Map(),{localFirst:true,offline:true,lastSync:12345000});
 await h.call('listInvoices',{});
 assert.equal(h.c.ledgerSyncState.status,'offline');
 await assert.rejects(()=>h.call('listSpreadsheetBackups'),/Internet connection required/);
 assert.equal(h.c.ledgerSyncState.status,'offline','Optional remote call while offline keeps calm offline status instead of locking into error');
});
test('Background sync from another device refreshes the open screen once',async()=>{
 const h=harness({},new Map(),{localFirst:true});let refreshes=0;h.c.refreshAppData=()=>refreshes++;await h.call('listInvoices',{});
 h.externalUpdate('Ledger',()=>{});const info={localFirst:true,pendingCount:0,error:'',lastSync:Date.now(),recordRevisions:{Ledger:2}};
 h.c.__localSyncChanged(info);h.c.__localSyncChanged(info);await new Promise(resolve=>setTimeout(resolve,450));assert.equal(refreshes,1);
});
test('A manual sync that cannot reach the cloud says so and recovers',async()=>{
 let syncFailed=true;const h=harness({},new Map(),{localFirst:true,native:{syncNow:()=>({localFirst:true,pendingCount:0,error:'',syncFailed}),syncLedgerOnly:()=>({localFirst:true,pendingCount:0,error:'',busy:false,syncFailed})}});
 await assert.rejects(h.call('retrySyncConnection'),/Could not reach the cloud/);assert.equal(h.c.ledgerSyncState.status,'error');
 await assert.rejects(h.call('syncLedgerOnly',{}),/Could not reach the cloud/);
 syncFailed=false;assert.equal((await h.call('retrySyncConnection')).refreshed,true);assert.notEqual(h.c.ledgerSyncState.status,'error');
});
