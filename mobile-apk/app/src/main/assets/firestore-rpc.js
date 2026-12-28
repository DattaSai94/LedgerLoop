(function(){
 if(!window.AndroidBridge||typeof AndroidBridge.invokeFirestoreCall!=='function'||!window.LedgerFirestoreEngine)return;
 const remoteRunner=google.script.run, pending=new Map(),names=['InvoiceData','Customers','Ledger','Ledger Parties','Bills','Settings'];let activated=localStorage.getItem('firestoreWorkspaceActive')==='1';const pdfCache=new Map();let counter=0,state=null,revisions={},loadedAt=0,forceRead=false,queue=Promise.resolve(),activeAction=null,lastFailure=null;
 const localFirst=typeof AndroidBridge.isLocalFirstEnabled==='function'&&AndroidBridge.isLocalFirstEnabled()===true;let phoneSync={pendingCount:0,error:''};window.__localFirst=localFirst;
 function phoneInfo(info){if(!localFirst)return;phoneSync={...phoneSync,...info};window.__firestorePendingCount=phoneSync.pendingCount||0;}
 const SYNC_FAILED='Could not reach the cloud. Your records are safe on this phone and will sync when the connection returns.';
 const changedRevisions=new Map();let invalidationVersion=0;
 function hasChangedTables(){return [...changedRevisions].some(([table,revision])=>revision>(revisions[table]||0));}
 // Only immutable, prepared I/O may leave the workspace queue. Mutations stay serialized.
 function deferred(task){task.catch(()=>{});return {deferredResult:task};}
 function syncStatus(status,detail={}){window.ledgerSyncState={status,...(localFirst?{appVersion:phoneSync.appVersion,androidApi:phoneSync.androidApi,lastSync:Number(phoneSync.lastSync)||0,lastAttemptAt:Number(phoneSync.lastAttemptAt)||0,online:networkAvailable()}:{}),...detail};if(window.dispatchEvent&&window.CustomEvent)window.dispatchEvent(new CustomEvent("ledger-sync-status",{detail:window.ledgerSyncState}));}
 function actionInfo(method,args){const first=args?.[0],value=first&&typeof first==="object"?(first.invoiceNumber||first.billNumber||first.entryId||first.billId||(first.sourceName&&first.targetName?first.sourceName+' -> '+first.targetName:'')||first.name||first.clientName||""):(first??"");return {action:method==='saveInvoice'?(first?.editingInvoiceNumber?'updateInvoice':'createInvoice'):method==='saveBill'?(first?.billId?'updateBill':'createBill'):method,reference:String(value).slice(0,120)};}
 window.__firestoreResult=(id,response)=>{const call=pending.get(String(id));if(!call)return;pending.delete(String(id));clearTimeout(call.timer);response.ok?call.resolve(response.result):call.reject(Error(response.error||'Firebase operation failed'));};
 function native(operation,args){return new Promise((resolve,reject)=>{const id=String(++counter),timer=setTimeout(()=>{pending.delete(id);reject(Error('Firebase request timed out. Refresh before retrying.'));},60000);pending.set(id,{resolve,reject,timer});AndroidBridge.invokeFirestoreCall(id,operation,JSON.stringify(args));});}
 function networkAvailable(){return window.navigator?.onLine!==false&&(typeof AndroidBridge.isNetworkAvailable!=='function'||AndroidBridge.isNetworkAvailable());}
 function remote(method,args){if(localFirst&&!networkAvailable())return Promise.reject(Error('Internet connection required for this cloud action. Your phone records are available.'));return new Promise((resolve,reject)=>remoteRunner.withSuccessHandler(resolve).withFailureHandler(error=>reject(Error(error.message||error)))[method](...(args||[])));}
 const headers={InvoiceData:['InvoiceNumber','Invoice Date','ClientName','ClientAddress1','Cell No','Gst','City','State','Quantity','Rate','Amount','Tax18%','Total Value','','File Name','File URL','Document Type','Mobile Request ID','Non-taxable Amount','Recycle Bin','Deleted At','Item Description','HSN/SAC','PDF Layout Version','Bill of Supply Items JSON'],Customers:['Customer Name','Address','Mobile','GSTIN','City','State','Profile Photo'],Ledger:['Entry ID','Date','Customer','Description','Debit','Credit','Invoice No.','Created At','Reference','Picture URL'],'Ledger Parties':['Party Name','Mobile','Notes','Created At','Party Type','Address','GSTIN','City','State','Profile Photo','Hidden'],Bills:['Bill ID','Bill No.','Date','Name','Amount','Created At','Item Name','Item Quantity','Item PCS','Transport Less','Net Amount','Item Price','Items JSON','Ledger Entry ID']};
 function isLedgerStandaloneMode(){const row=state?.Settings?.find?.(r=>String(r?.[0]||'')==='ledgerStandalone');const policy=state?.Settings?.find?.(r=>String(r?.[0]||'')==='ledgerStandalonePolicy');if(String(policy?.[1]||'')!=='v2')return false;const val=row?.[1];return String(val===undefined||val===''?'false':val).trim().toLowerCase()!=='false';}
 async function load(force,requestedTables=names,ledgerOnly=false){
   if(state&&!force&&!forceRead&&!hasChangedTables()&&Date.now()-loadedAt<30000)return;
   const version=invalidationVersion;
   // Warm ledger saves only need fresh account entries and party permissions.
   // First load still verifies the whole workspace; partial reads preserve every other table.
   const tables=state?requestedTables:names,full=tables.length===names.length;
   const result=await native('read',{tables,server:!!force||forceRead||hasChangedTables(),knownRevisions:state?revisions:{},...(ledgerOnly?{ledgerOnly:true}:{})}),next=state?{...state}:{};
   phoneInfo(result);
   if(full&&version===invalidationVersion)forceRead=false;window.__firestoreOffline=!!result.fromCache;
   for(const table of result.tables){if(table.unchanged){if(!state?.[table.table])throw Error('Refresh required: cached table is unavailable.');next[table.table]=state[table.table];}else next[table.table]=table.rows.length?table.rows:(headers[table.table]?[headers[table.table]]:[]);revisions[table.table]=Number(table.revision)||0;}
   state=next;if(full)loadedAt=Date.now();
   if(full&&result.tables.every(table=>Number(table.revision)===0)){const source=await remote('getFirestoreMigrationTables');await commit(names.map(table=>({table,rows:source[table]||state[table]})));}
   if(!state.Settings.length&&!localFirst){const settings=await remote('getSettings');await commit([{table:'Settings',rows:Object.entries(settings||{})}]);}
   if(!activated){if(localFirst){if(full&&result.tables.every(table=>Number(table.revision)===0))remote('enableFirestoreWorkspace').catch(()=>{});}else await remote('enableFirestoreWorkspace');activated=true;localStorage.setItem('firestoreWorkspaceActive','1');}
 }
 async function commit(changes){if(!changes.length)return;for(const change of changes){if(change.table==='Ledger'&&state?.Ledger){const old=new Map(state.Ledger.map(r=>[String(r[0]),r]));change.rows=change.rows.map(r=>{const previous=old.get(String(r[0]));return previous&&previous.length>r.length?r.concat(previous.slice(r.length)):r;});}}try{const result=await native('commit',{changes:changes.map(c=>({...c,revision:revisions[c.table]||0,...(localFirst?{beforeRows:state[c.table]||[]}:{} )})),activity:activeAction||{action:'initializeWorkspace',reference:''}});phoneInfo(result);if(localFirst&&Array.isArray(result.tables)){for(const table of result.tables){state[table.table]=structuredClone(table.rows);const revision=Number(result.recordRevisions?.[table.table]);if(Number.isSafeInteger(revision)&&revision>=0)revisions[table.table]=revision;}}else for(const change of changes)state[change.table]=structuredClone(change.rows);for(const revision of result.revisions)revisions[revision.table]=revision.revision;}catch(error){state=null;throw error;}}
 async function upsertInvoice(form,saved){const invoice=saved.invoice||await remote('getInvoice',[saved.invoiceNumber||form.invoiceNumber,form._mobileRequestId||'',form.documentType||'Tax Invoice']);if(!invoice)throw Error('Invoice saved in Drive but could not be loaded. Refresh invoice history before retrying.');await load(true);const rows=structuredClone(state.InvoiceData),type=invoice.documentType||form.documentType||'Tax Invoice',index=rows.findIndex((r,i)=>i>0&&(String(r[0])===String(invoice.invoiceNumber)||form.editingInvoiceNumber&&String(r[0])===String(form.editingInvoiceNumber))&&String(r[16]||'Tax Invoice')===type),row=index>=0?rows[index].slice():Array(25).fill('');[invoice.invoiceNumber,invoice.invoiceDate,invoice.clientName,invoice.clientAddress1,invoice.cellNo,invoice.gstNumber,invoice.city,invoice.state,invoice.quantity,invoice.rate,invoice.amount,invoice.tax18,invoice.totalValue].forEach((value,i)=>row[i]=value??'');row[13]=invoice.transport||form.transport||'';row[15]=invoice.fileUrl||saved.fileUrl||'';row[16]=type;row[17]=form._mobileRequestId||'';row[18]=invoice.nonTaxableAmount||0;row[19]=false;row[20]='';row[21]=invoice.itemName||'';row[22]=invoice.hsnSac||'';row[23]=invoice.pdfLayoutVersion||'';row[24]=JSON.stringify(invoice.items||[]);if(index>=0)rows[index]=row;else rows.push(row);await commit([{table:'InvoiceData',rows}]);if(saved.pdf?.base64)pdfCache.set(type+'|'+invoice.invoiceNumber+'|'+String(row[15])+'|'+revisions.InvoiceData,Promise.resolve(saved.pdf));return saved;}
 function pictureUrls(row){let extra=[];try{extra=JSON.parse(row[10]||'[]');}catch(error){}return [...new Set([row[9],...(Array.isArray(extra)?extra:[])].filter(url=>typeof url==='string'&&/^(?:https:\/\/drive\.google\.com\/file\/d\/[A-Za-z0-9_-]+|local-photo:\/\/[a-fA-F0-9-]{36})/.test(url)))];}
 function withPictures(value){if(!value||typeof value!=='object')return value;if(value.entryId&&state?.Ledger){const row=state.Ledger.find(r=>String(r[0])===String(value.entryId));if(row)value.pictureUrls=pictureUrls(row);}for(const child of Object.values(value))if(child&&typeof child==='object')withPictures(child);return value;}
 function pictureProgress(entryId,index,stage){if(window.dispatchEvent&&window.CustomEvent)window.dispatchEvent(new CustomEvent('ledger-picture-progress',{detail:{entryId:String(entryId),index,stage}}));}
 function duplicateDate(value){const text=String(value||'');if(/^\d{4}-\d{2}-\d{2}$/.test(text))return text;const time=typeof value==='number'?(value-25569)*86400000:new Date(value).getTime();return Number.isFinite(time)?new Date(time+19800000).toISOString().slice(0,10):'';}
 function warnDuplicate(method,args){
   const preview=LedgerFirestoreEngine.run(method,structuredClone(args||[]),state),id=preview.result.entryId||preview.result.ledgerEntryId,table=preview.changes.find(c=>c.table==='Ledger'),candidate=table?.rows.find(r=>String(r[0])===String(id));if(!candidate)return;
   const excluded=method==='updateLedgerEntry'?String(args[0]?.entryId||''):method==='saveBill'?String(args[0]?.billId||''):'',name=String(candidate[2]).trim().toLowerCase(),date=duplicateDate(candidate[1]),cents=v=>Math.round(Number(v||0)*100);
   const duplicates=state.Ledger.filter((r,i)=>i>0&&r[0]&&String(r[0])!==excluded&&String(r[2]).trim().toLowerCase()===name&&duplicateDate(r[1])===date&&cents(r[4])===cents(candidate[4])&&cents(r[5])===cents(candidate[5]));
   if(!duplicates.length)return;
   const message='Possible duplicate: '+duplicates.length+' existing transaction'+(duplicates.length===1?'':'s')+' match this customer, date, amount and direction.\n\n'+candidate[2]+' · '+date+' · '+(Number(candidate[4])?'You gave':'You got')+' INR '+(Number(candidate[4])||Number(candidate[5])).toFixed(2)+'\nExisting reference: '+duplicates.slice(0,3).map(r=>r[6]||r[0]).join(', ')+'\n\nSave another transaction anyway?';
   if(typeof window.confirm!=='function'||!window.confirm(message)){const error=Error('Save cancelled. No entry or picture was saved.');error.name='DuplicateCancelled';throw error;}
 }
 const methods=new Set(LedgerFirestoreEngine.names.filter(name=>name!=='getInvoice'));
 async function execute(method,args){
   if(['saveBillPayment','getBillPayments','getUnallocatedBillPayments','setBillPaymentAllocation','syncLedgerBillPayments'].includes(method)){await load(method!=='syncLedgerBillPayments'||!state||!isLedgerStandaloneMode());const computed=LedgerFirestoreEngine.run(method,structuredClone(args||[]),state);await commit(computed.changes);return computed.result;}
   if(method==='getActivityHistory')return (await native(localFirst?'localActivity':'activity',{})).events;
   if(method==='undoRecordChange'){if(!localFirst)throw Error('Undo is available for recent changes saved on this phone.');const result=await native('undoLocalChange',{id:String(args[0]||'')});phoneInfo(result);state=null;loadedAt=0;forceRead=true;await load();window.dispatchEvent?.(new CustomEvent('phone-records-updated'));return result;}
   if(['getBackupHealth','checkSavedBackup','checkPhoneBackup'].includes(method)){if(!localFirst)throw Error('Phone backup verification requires the Android app.');return native(method==='getBackupHealth'?'backupHealth':method,{backup:args[0]});}
   if(method==='savePhoneBackup'){await load();return native('phoneBackupSave',{});}
   if(['previewPhoneBackup','restorePhoneBackup'].includes(method)){await load(true);const backup=await native('phoneBackupRead',{backup:args[0]}),computed=LedgerFirestoreEngine.run(method==='restorePhoneBackup'?'restoreFirebaseBackup':'previewFirebaseBackup',[backup.tables],state);if(method==='restorePhoneBackup'){await native('phoneBackupMedia',{key:backup.key});await commit(computed.changes);}return {...computed.result,createdAt:backup.createdAt,pictureCount:backup.pictureCount};}
   if(method==='retrySyncConnection'){if(localFirst){const st=await native('syncNow',{});phoneInfo(st);if(st?.error)throw Error(st.error);if(st?.syncFailed)throw Error(SYNC_FAILED);return {refreshed:true,savedOnPhone:true};}state=null;loadedAt=0;await load(true);return {refreshed:true};}
   if(method==='syncLedgerOnly'){
     if(localFirst){
       const st=await native('syncLedgerOnly',{});phoneInfo(st);
       if(st?.busy)throw Error('Sync is already running; wait a moment and try again.');
       if(st?.error)throw Error(st.error);
       if(st?.syncFailed)throw Error(SYNC_FAILED);
       await load(true,['Ledger','Ledger Parties'],true);
       const filters=args?.[0]&&typeof args[0]==='object'?args[0]:{},snap=LedgerFirestoreEngine.run('getLedgerSnapshot',[filters],state).result;
       return {refreshed:true,syncedLedgerOnly:true,savedOnPhone:true,parties:snap.parties,overview:snap.overview,filters:snap.filters,ledgerSync:snap};
     }
     await load(true,['Ledger','Ledger Parties'],true);
     const filters=args?.[0]&&typeof args[0]==='object'?args[0]:{},snap=LedgerFirestoreEngine.run('getLedgerSnapshot',[filters],state).result;
     return {refreshed:true,syncedLedgerOnly:true,parties:snap.parties,overview:snap.overview,filters:snap.filters,ledgerSync:snap};
   }
   if(method==='getAdminUsers'){if(localFirst&&!networkAvailable())throw Error('Internet connection required for account administration.');const current=(await native('users',{})).users;try{const legacy=await remote('getAdminUsers');for(const user of legacy)if(!current.some(value=>user.uid?value.uid===user.uid:value.email===user.email))current.push(user);}catch(error){}return current.sort((a,b)=>String(b.lastSignInAt||'').localeCompare(String(a.lastSignInAt||'')));}
   if(method==='setAppUserAccess'){const users=await execute('getAdminUsers',[]),user=users.find(user=>String(user.email).toLowerCase()===String(args[0]).toLowerCase()&&(!args[2]||user.uid===args[2]));if(!user?.uid)return remote(method,args);await native('access',{uid:user.uid,email:user.email,lastSignInAt:user.lastSignInAt||'',enabled:args[1]});return remote(method,args);}
   if(['previewSpreadsheetBackup','restoreSpreadsheetBackup'].includes(method)){await load(true);const backup=await remote('readFirestoreBackup',[args[0]]),operation=method==='restoreSpreadsheetBackup'?'restoreFirebaseBackup':'previewFirebaseBackup',computed=LedgerFirestoreEngine.run(operation,[backup.tables],state);await commit(computed.changes);return {...computed.result,backup:backup.metadata,backupName:backup.metadata.name,settingsAvailable:!!backup.tables.Settings?.length};}
   if(method==='backupSpreadsheet'){await load(true);if(localFirst&&JSON.stringify(state).includes('local-photo://'))throw Error('Your data is saved on this phone. Wait for background photo sync before creating a complete Drive backup.');return deferred(remote('backupFirestoreTables',[structuredClone(state)]));}
   if(['exportInvoices','exportLedger'].includes(method)){await load(true);if(localFirst){if(typeof window.preparePhoneExcelExport!=='function')throw Error('Phone Excel service is loading.');return deferred(window.preparePhoneExcelExport(method,structuredClone(args[0]||{}),structuredClone(state)));}return deferred(remote('exportFirestoreRows',[method,structuredClone(args[0]||{}),structuredClone(state)]));}
   if(method==='saveInvoice'){
     if(!localFirst){const saved=await remote(method,args);return upsertInvoice(args[0]||{},saved);}
     await load();const form=structuredClone(args[0]||{}),items=form.documentType==='Bill of Supply'&&Array.isArray(form.items)?form.items:[form];
     if(!String(form.clientName||'').trim()||!/^\d{4}-\d{2}-\d{2}$/.test(form.invoiceDate||'')||items.some(item=>!Number.isFinite(Number(item.quantity))||Number(item.quantity)<=0||!Number.isFinite(Number(item.rate))||Number(item.rate)<0))throw Error('Enter the customer, date, positive quantity and a valid price.');
     const computed=LedgerFirestoreEngine.run('saveInvoice',[form],state);await commit(computed.changes);computed.result.savedOnPhone=true;
     try{if(typeof window.preparePhoneInvoicePdf!=='function')throw Error('Local PDF renderer is loading.');computed.result.pdf=await window.preparePhoneInvoicePdf(computed.result.invoice,Object.fromEntries(state.Settings));}catch(error){computed.result.pdfError=error.message;}
     return computed.result;
   }
   if(method==='clearPictureCache')return native('pictureCacheClear',{});
   if(method==='prepareLedgerPhotoLinks'){await load();const row=state.Ledger.find(row=>String(row[0])===String(args[0]));if(!row)throw Error('Transaction not found.');const urls=pictureUrls(row);if(!urls.length)throw Error('No picture attached.');if(localFirst){const cached=await native('shareLinksGet',{urls});if(cached.urls?.length===urls.length)return cached;if(urls.some(url=>url.startsWith('local-photo:')))throw Error('Photo is saved on your phone and will upload in the background. Wait for photo sync, or turn off photo links for this PDF.');}return deferred(remote('prepareStatementPhotoLinks',[urls]).then(async result=>{if(localFirst)await native('shareLinksPut',{originals:urls,urls:result.urls});return result;}));}
   if(method==='getCashbookPictureData'){const url=String(args[0]||'');if(!url)throw Error('No picture attached.');if(/^data:image\//.test(url))return url;const key=url+'|cb';return deferred((async()=>{if(localFirst){const local=await native('localPictureGet',{url});if(local.data)return local.data;if(url.startsWith('local-photo:'))throw Error('Saved photo is unavailable. Your records are kept.');}try{const cached=await native('pictureCacheGet',{key});if(typeof cached?.data==='string'&&/^data:image\/(jpeg|png|webp);base64,/.test(cached.data))return cached.data;}catch(error){}const data=await remote('getFirestorePicture',[url]);try{await native('pictureCachePut',{key,data});if(localFirst)await native('localPicturePut',{url,data});}catch(error){}return data;})());}
   if(method==='getLedgerPictureData'){if(!state)await load();const row=state.Ledger.find(row=>String(row[0])===String(args[0]));if(!row||!row[9])throw Error('No picture attached.');const urls=pictureUrls(row),index=Number(args[1]||0);if(!Number.isInteger(index)||index<0||index>=urls.length)throw Error('Picture not found.');const key=urls[index]+'|'+String(row[7]||'');return deferred((async()=>{if(localFirst){const local=await native('localPictureGet',{url:urls[index]});if(local.data)return local.data;if(urls[index].startsWith('local-photo:'))throw Error('Saved photo is unavailable. Your records are kept.');}pictureProgress(args[0],index,'cache');try{const cached=await native('pictureCacheGet',{key});if(typeof cached?.data==='string'&&/^data:image\/(jpeg|png|webp);base64,/.test(cached.data)){if(localFirst)try{await native('localPicturePut',{url:urls[index],data:cached.data});}catch(error){}pictureProgress(args[0],index,'ready');return cached.data;}}catch(error){}pictureProgress(args[0],index,'download');let data;try{data=await remote('getFirestorePicture',[urls[index]]);}catch(error){pictureProgress(args[0],index,'error');throw error;}pictureProgress(args[0],index,'save');try{await native('pictureCachePut',{key,data});if(localFirst)await native('localPicturePut',{url:urls[index],data});}catch(error){}pictureProgress(args[0],index,'ready');return data;})());}
   if(['getInvoice','getInvoicePdfBase64'].includes(method)){await load();const type=args[method==='getInvoice'?2:1]||'Tax Invoice',row=state.InvoiceData.find((row,index)=>index>0&&String(row[0])===String(args[0])&&String(row[16]||'Tax Invoice')===type&&row[19]!==true&&String(row[19]).toLowerCase()!=='true');if(!row){if(method==='getInvoice')return null;throw Error('Invoice not found in active Firebase records.');}const date=typeof row[1]==='number'?new Date((row[1]-25569)*86400000).toISOString().slice(0,10):new Date(new Date(row[1]).getTime()+19800000).toISOString().slice(0,10);const invoice={invoiceNumber:row[0],invoiceDate:date,clientName:row[2],clientAddress1:row[3],cellNo:row[4],gstNumber:row[5],city:row[6],state:row[7],transport:row[13]||'',quantity:row[8],rate:row[9],amount:row[10],tax18:row[11],totalValue:row[12],fileUrl:row[15],documentType:type,nonTaxableAmount:row[18]||0,itemName:row[21]||'',hsnSac:row[22]||'',pdfLayoutVersion:row[23]||'',items:row[24]?JSON.parse(row[24]):[]};if(method==='getInvoice')return invoice;if(localFirst){if(typeof window.preparePhoneInvoicePdf!=='function')throw Error('Local PDF renderer is loading.');return deferred(window.preparePhoneInvoicePdf(invoice,Object.fromEntries(state.Settings)));}const key=type+'|'+invoice.invoiceNumber+'|'+String(row[15])+'|'+revisions.InvoiceData;let cached=pdfCache.get(key);if(!cached){cached=remote('prepareFirestoreInvoicePdf',[invoice,Object.fromEntries(state.Settings)]);pdfCache.set(key,cached);cached.catch(()=>pdfCache.delete(key));}return {deferredPdf:cached};}
   if(['deleteInvoice','restoreInvoice'].includes(method)){
     await load(true);LedgerFirestoreEngine.run(method,structuredClone(args||[]),state);
     const find=()=>state.InvoiceData.find((r,i)=>i>0&&String(r[0])===String(args[0])&&String(r[16]||'Tax Invoice')===String(args[1]||'Tax Invoice'));
     const original=find(),identity=original&&JSON.stringify([original[15]||'',original[17]||'']);
     const dropPdfCache=()=>{const prefix=String(args[1]||'Tax Invoice')+'|'+String(args[0])+'|';for(const key of pdfCache.keys())if(key.startsWith(prefix))pdfCache.delete(key);};
     if(localFirst&&original){const computed=LedgerFirestoreEngine.run(method,structuredClone(args||[]),state);await commit(computed.changes);if(method==='deleteInvoice')dropPdfCache();return computed.result;}
     await remote(method,args);
     // The archive may take time; do not overwrite newer unrelated records.
     await load(true);const current=find();
     if(method==='deleteInvoice'){
       if(current&&JSON.stringify([current[15]||'',current[17]||''])!==identity)throw Error('Invoice changed while updating the archive. Refresh and review before retrying.');
       dropPdfCache();
       if(!current)return {deleted:true,permanent:true,recycled:false,invoiceNumber:args[0],documentType:args[1]||'Tax Invoice'};
     }else{
       if(!current||JSON.stringify([current[15]||'',current[17]||''])!==identity)throw Error('Invoice changed while updating the archive. Refresh and review before retrying.');
     }
     const computed=LedgerFirestoreEngine.run(method,structuredClone(args||[]),state);
     await commit(computed.changes);return computed.result;
   }
   if(['permanentlyDeleteInvoice','emptyRecycleBin'].includes(method)){
     await load(true);
     // Validate in memory before touching the archive. Changes are committed only
     // after each selected invoice's server-side cleanup is acknowledged.
     const computed=LedgerFirestoreEngine.run(method,structuredClone(args||[]),state);
     const targets=state.InvoiceData.filter((row,index)=>index>0&&(row[19]===true||String(row[19]).toLowerCase()==='true')&&(method==='emptyRecycleBin'||String(row[0]).trim()===String(args[0]).trim()&&(!args[1]||String(row[16]||'Tax Invoice')===String(args[1]))));
     for(const row of (method==='emptyRecycleBin'?targets:targets.slice(0,1))){
       const result=await remote('permanentlyDeleteInvoice',[row[0],row[16]||'Tax Invoice',{firebaseDelete:true,expectedRequestId:String(row[17]||''),expectedFileUrl:String(row[15]||'')}]);
       if(!result?.archiveChecked||result.fileCleanupPending||result.archiveSyncPending||result.deleted===false)throw Error('Permanent deletion is not complete. The Recycle Bin record is kept so you can retry spreadsheet/PDF cleanup.');
     }
     await commit(computed.changes);return computed.result;
   }
   if(method==='getAccountInfo'&&localFirst){
     const localEmail=typeof AndroidBridge.getCurrentAccountEmail==='function'?String(AndroidBridge.getCurrentAccountEmail()||'').trim():'';
     if(localEmail)return {email:localEmail,access:'Signed in with Google'};
   }
   if(!methods.has(method))return remote(method,args);
   if(method==='syncBillsToLedger'){
     await load(true,names);
     args=structuredClone(args||[]);
     const opts=args[0]&&typeof args[0]==='object'?args[0]:(args[0]={});
     const pics=opts.pictures&&typeof opts.pictures==='object'?opts.pictures:{};
     const uploaded=opts._uploadedPictureUrls&&typeof opts._uploadedPictureUrls==='object'?opts._uploadedPictureUrls:{};
     for(const [billId,dataUrl] of Object.entries(pics)){
       if(!dataUrl||uploaded[billId])continue;
       const payload={pictureData:dataUrl};
       uploaded[billId]=localFirst?(await native('stagePicture',payload)).url:await remote('storeFirestorePicture',[payload]);
     }
     opts._uploadedPictureUrls=uploaded;
     delete opts.pictures;
     const computed=LedgerFirestoreEngine.run('syncBillsToLedger',args,state);
     await commit(computed.changes);
     return computed.result;
   }
   const ledgerSave=['saveLedgerEntry','updateLedgerEntry'].includes(method),isMerge=method==='mergeLedgerCustomers';
   if(method==='saveBill')await load(false,['Bills','Customers','Settings']);
   const standalone=isLedgerStandaloneMode();
   const billSyncToLedger=method==='saveBill'?(args?.[0]?.syncToLedger!==undefined?(args[0].syncToLedger===true||String(args[0].syncToLedger).trim().toLowerCase()==='true'):!standalone):false;
   const billHasLedgerLink=method==='saveBill'&&!billSyncToLedger&&!!args?.[0]?.billId&&(state?.Bills||[]).some(r=>String(r?.[0]||'')===String(args[0].billId)&&String(r?.[13]||'').trim());
   const guarded=ledgerSave||billSyncToLedger;
   if(method!=='saveBill'||billSyncToLedger||billHasLedgerLink)await load(guarded||isMerge||['getCustomerReconciliation','getCustomerAgeing'].includes(method),method==='getSalesReportSummary'?['Ledger','Ledger Parties']:ledgerSave?((args?.[0]?.billId!==undefined&&!standalone)||/^BILL-/.test(String(args?.[0]?.entryId||''))?['Ledger','Ledger Parties','Bills']:['Ledger','Ledger Parties']):isMerge?(standalone?['Ledger','Ledger Parties','Bills','Settings']:names):names);
   args=structuredClone(args||[]);if(guarded)warnDuplicate(method,args);
   if((['saveLedgerEntry','updateLedgerEntry','saveCashbookEntry'].includes(method)||billSyncToLedger)&&args[0]?.pictureData){args[0]._uploadedPictureUrl=localFirst?(await native('stagePicture',args[0])).url:await remote('storeFirestorePicture',[args[0]]);}
   let computed=LedgerFirestoreEngine.run(method,args,state);
   try{await commit(computed.changes);}
   catch(commitErr){
     if(!localFirst||!/Phone records changed/i.test(String(commitErr?.message||'')))throw commitErr;
     state=null;loadedAt=0;await load(false,names);
     computed=LedgerFirestoreEngine.run(method,structuredClone(args||[]),state);
     await commit(computed.changes);
   }
   if(ledgerSave){
     // Only publish these views after the atomic commit has been acknowledged.
     const customer=args[0].customer;
     if(localFirst)computed.result.overview=LedgerFirestoreEngine.run('getLedgerOverview',[args[1]||{}],state).result;
     computed.result.currentBalance=LedgerFirestoreEngine.run('getLedger',[{customer}],state).result.summary.closingBalance;
     if(args[2])computed.result.ledger=LedgerFirestoreEngine.run('getLedger',[{customer,fromDate:args[2].fromDate||'',toDate:args[2].toDate||''}],state).result;
     computed.result.ledgerSync={parties:LedgerFirestoreEngine.run('listLedgerCustomers',[],state).result,overview:computed.result.overview,filters:args[1]||{}};
   }
   if(method==='saveSettings'&&!localFirst)await remote(method,args);
   if(['deleteInvoice','restoreInvoice'].includes(method)){try{await remote(method,args);}catch(error){computed.result.fileCleanupPending=true;computed.result.archiveSyncPending=true;}}
   return computed.result;
 }
 function successStatus(method){
   if(localFirst){
    if(method==='retrySyncConnection'||method==='syncLedgerOnly'||/^(save|delete|restore|permanently|empty|update|import|set|undo|merge)/.test(method))lastFailure=null;
    else if(method==='background'&&!phoneSync.error&&!(phoneSync.pendingCount>0))lastFailure=null;
    else if(lastFailure&&lastFailure.operation===method&&!/^(getAdminUsers|setAppUserAccess)$/.test(method))lastFailure=null;
    if(lastFailure){syncStatus('error',lastFailure);return;}
    const msg=String(phoneSync.error||''),conflict=/review/i.test(msg),transient=/^Saved on phone(?:\s*[·.]\s*|\.)\s*background sync/i.test(msg);
    if(phoneSync.syncRunning)syncStatus('syncing',{operation:'background'});
    else if(conflict)syncStatus('conflict',{message:msg});
    else if(msg&&!transient)syncStatus(!networkAvailable()?'offline':'error',{message:msg});
    else if(phoneSync.pendingCount>0)syncStatus('pending',{pendingCount:phoneSync.pendingCount,message:msg});
    else syncStatus(networkAvailable()?(Number(phoneSync.lastSync)>0?'saved':'connected'):'offline');
    return;
   }
   if(method==='retrySyncConnection'||method==='syncLedgerOnly'){lastFailure=null;syncStatus('refreshed');}
   else if(/^(save|delete|restore|permanently|empty|update|import|set|undo|merge)/.test(method)){lastFailure=null;syncStatus('saved');}
   else if(lastFailure)syncStatus('error',lastFailure);
   else syncStatus(window.__firestoreOffline?'offline':'connected');
 }
 function failureStatus(method,error){
   if(error.name==='DuplicateCancelled'){if(localFirst){successStatus('cancelled');return;}if(lastFailure)syncStatus('error',lastFailure);else syncStatus('connected');return;}
   const msg=String(error?.message||'');
   if(localFirst&&/^(?:Internet connection required for this cloud action|The server is taking too long)/i.test(msg)&&!/^(?:deleteInvoice|restoreInvoice|permanentlyDeleteInvoice|emptyRecycleBin|retrySyncConnection|syncLedgerOnly|previewSpreadsheetBackup|restoreSpreadsheetBackup)$/.test(method)){if(!activeAction)successStatus(method);return;}
   if(localFirst&&/^(?:Enter |Choose |Select |Duplicate|Invalid bill|That Sales Bill|This bill|Bill ledger entry|Allocated|An allocated|Payment exceeds|Cannot |Linked bill|Ledger entry not found|Transaction not found|Sync is already running)/i.test(msg)){if(!activeAction)successStatus(method);return;}
   lastFailure={operation:method,message:error.message};if(!activeAction)syncStatus('error',lastFailure);
 }
 function runner(success,failure,userObject){return new Proxy({}, {get(_,property){
   if(property==='withSuccessHandler')return handler=>runner(handler,failure,userObject);
   if(property==='withFailureHandler')return handler=>runner(success,handler,userObject);
   if(property==='withUserObject')return value=>runner(success,failure,value);
   return (...args)=>{
     const method=String(property),result=queue.then(async()=>{
       activeAction=actionInfo(method,args);const showSyncing=!localFirst||method==='retrySyncConnection'||method==='syncLedgerOnly'||/^(save|delete|restore|permanently|empty|update|import|set|undo|merge)/.test(method);if(showSyncing)syncStatus('syncing',{operation:method});
       try{const value=withPictures(await execute(method,args));if(!value?.deferredResult&&!value?.deferredPdf)successStatus(method);return value;}
       catch(error){activeAction=null;failureStatus(method,error);throw error;}
       finally{activeAction=null;}
     });
     queue=result.catch(()=>{});
     result.then(async value=>{
       const task=value?.deferredResult||value?.deferredPdf;
       if(!task)return value;
       try{const completed=await task;if(!activeAction)successStatus(method);return completed;}
       catch(error){failureStatus(method,error);throw error;}
     }).then(value=>success?.(value,userObject),error=>failure?.({message:error.message},userObject));
   };
 }});}
 google.script.run=runner();
 let phoneRefreshTimer;window.__localSyncChanged=info=>{const changed=JSON.stringify(phoneSync.recordRevisions)!==JSON.stringify(info.recordRevisions);phoneInfo(info);if(!activeAction)successStatus('background');if(changed){const newer=[];for(const [table,rev] of Object.entries(info.recordRevisions||{})){const n=Number(rev);if(names.includes(table)&&Number.isSafeInteger(n)&&n>(revisions[table]||0)){changedRevisions.set(table,n);newer.push([table,n]);}}if(!Object.keys(info.recordRevisions||{}).length){loadedAt=0;forceRead=true;}invalidationVersion++;clearTimeout(phoneRefreshTimer);phoneRefreshTimer=setTimeout(()=>{if(window.dispatchEvent&&window.CustomEvent)window.dispatchEvent(new CustomEvent('phone-records-updated'));if(newer.length)scheduleUiRefresh();else if(!Object.keys(info.recordRevisions||{}).length)window.__firestoreChanged();},150);}};
 window.refreshFirestoreData=()=>{loadedAt=0;forceRead=true;invalidationVersion++;};
 let updateTimer,updateVersion=0;
 window.__firestoreChanged=(table,revision)=>{
   if(names.includes(table)&&Number.isSafeInteger(revision)&&revision>=0){
     if(revision<=Math.max(revisions[table]||0,changedRevisions.get(table)||0))return;
     changedRevisions.set(table,revision);
   }else{loadedAt=0;forceRead=true;invalidationVersion++;}
   scheduleUiRefresh();
 };
 // Phone sync has already recorded its new revisions, so it refreshes the open screen directly.
 function scheduleUiRefresh(){
   const version=++updateVersion;clearTimeout(updateTimer);
   updateTimer=setTimeout(async()=>{
     // An own-write listener can arrive before its acknowledgement. Compare after it settles.
     let observed;do{observed=queue;await observed;}while(observed!==queue);
     if(version!==updateVersion)return;
     if(!forceRead&&!hasChangedTables())return;
     window.refreshAppData?.('firestore');
     if(!document.querySelector('#ledgerPage')?.hidden&&!document.querySelector('#ledgerEntryForm:not([hidden])'))(window.refreshLedgerView||(()=>document.querySelector('#ledgerRefresh')?.click()))();
   },120);
 }
})();
