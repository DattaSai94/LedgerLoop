const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');const c={structuredClone,console,crypto:require('node:crypto').webcrypto};vm.createContext(c);vm.runInContext(fs.readFileSync('mobile-apk/app/src/main/assets/firestore-engine.js','utf8'),c);const fixture=JSON.parse(fs.readFileSync('mobile-apk/scripts/fixtures/records.json','utf8'));let state=Object.fromEntries(Object.entries(fixture).map(([k,v])=>[k,k==='Settings'?[['businessName','Synthetic']]:[v[0]]]));const run=(m,...args)=>{const out=c.LedgerFirestoreEngine.run(m,args,state);for(const change of out.changes)state[change.table]=structuredClone(change.rows);return out.result;};
run('saveCustomer',{clientName:'Standalone Party'});
const explicitStandalone=run('saveBill',{billNumber:'SA-1',party:'Standalone Party',date:'2026-10-26',items:[{itemName:'Slates',itemQuantity:1,itemPcs:1,itemPrice:250}],syncToLedger:false});
assert.equal(explicitStandalone.standalone,true,'syncToLedger:false keeps Sales Bill out of Ledger without requiring pictureData');
assert.equal(explicitStandalone.ledgerEntryId,'');
assert.equal(state.Ledger.length,1,'Standalone Sales Bill does not add Ledger rows');
assert.equal(state['Ledger Parties'].length,1,'Standalone Sales Bill does not add Ledger Parties');
const backfilled=run('syncBillsToLedger',{billIds:[explicitStandalone.billId],_uploadedPictureUrls:{[explicitStandalone.billId]:'https://drive.google.com/file/d/backfill/view'}});
assert.equal(backfilled.syncedCount,1,'syncBillsToLedger adds previously unsynced Sales Bill into Ledger');
assert.equal(state.Ledger.length,2,'Ledger gains synced Sales Bill row');
assert.equal(run('listBills')[0].ledgerEntryId,explicitStandalone.billId,'Bills row links to created Ledger entry');
assert.equal(run('deleteBill',explicitStandalone.billId).ledgerEntryId,explicitStandalone.billId,'Deleting synced bill removes its Ledger row');
assert.equal(state.Ledger.length,1);
console.log('PASS per-bill syncToLedger:false, syncBillsToLedger backfill, and linked deleteBill cleanup');

run('saveSettings',{ledgerStandalone:'true'});
assert.equal(run('syncLedgerBillPayments',{settledOnly:false}).standalone,true);
run('saveSettings',{ledgerStandalone:'false'});
run('saveCustomer',{clientName:'Payment Test'});run('saveLedgerCustomer',{name:'Payment Test',partyType:'Customer'});run('saveLedgerCustomer',{name:'Other',partyType:'Customer'});
const form={billNumber:'PARTIAL-1',party:'Payment Test',date:'2026-10-26',items:[{itemName:'Test goods',itemQuantity:1,itemPcs:1,itemPrice:100}],pictureData:'prepared',_uploadedPictureUrl:'https://drive.google.com/file/d/synthetic/view'};const saved=run('saveBill',form),billId=saved.billId;
const unallocated=run('saveLedgerEntry',{customer:'Payment Test',kind:'got',amount:10,date:'2026-10-26'});assert.equal(run('listBills')[0].paidAmount,0,'Old receipts are not allocated automatically');
run('saveBillPayment',{paymentId:'PAY-DEL-UNLINK',billId,customer:'Payment Test',amount:30,date:'2026-10-26',paymentMode:'UPI'});assert.equal(run('listBills')[0].paidAmount,30);const unlinkedDel=run('deleteBill',billId);assert.equal(unlinkedDel.deleted,true);assert.equal(unlinkedDel.unlinkedPayments,1,'Deleting a bill with allocated payments safely unlinks receipts without losing Ledger money');const keptReceipt=state.Ledger.find(r=>r[0]==='PAY-DEL-UNLINK');assert.ok(keptReceipt&&Number(keptReceipt[5])===30&&!keptReceipt[11],'Customer receipt stays intact in Ledger after bill delete');run('deleteLedgerEntry','PAY-DEL-UNLINK');assert.equal(run('deleteLedgerEntry','PAY-TEST-MISSING').alreadyDeleted,true);
const recreatedBill=run('saveBill',{...form,billNumber:'PARTIAL-1'}),billId2=recreatedBill.billId;
const payment={paymentId:'PAY-TEST-1',billId:billId2,customer:'Payment Test',amount:30,date:'2026-10-26',paymentMode:'UPI'};run('saveBillPayment',payment);assert.equal(run('listBills')[0].paidAmount,30);assert.equal(run('listBills')[0].remainingAmount,70);assert.equal(run('getLedger',{customer:'Payment Test'}).summary.closingBalance,60);
const rows=state.Ledger.length;assert.equal(run('saveBillPayment',payment).alreadySaved,true);assert.equal(state.Ledger.length,rows);assert.throws(()=>run('saveBillPayment',{...payment,amount:31}),/different details/);
for(const amount of [0,-1,'Infinity',70.01])assert.throws(()=>run('saveBillPayment',{...payment,paymentId:'PAY-OTHER',amount}),/balance/);
assert.throws(()=>run('saveBillPayment',{...payment,paymentId:'PAY-OTHER',customer:'Other'}),/belonging/);assert.throws(()=>run('saveBillPayment',{...payment,paymentId:'PAY-OTHER',date:'2026-02-31'}),/valid payment/);
assert.throws(()=>run('deleteLedgerEntry',billId2),/allocated payments/);
assert.throws(()=>run('saveBill',{...form,billId:billId2,items:[{itemName:'Test goods',itemQuantity:1,itemPcs:1,itemPrice:20}]}),/paid amount/);
assert.throws(()=>run('updateLedgerEntry',{entryId:payment.paymentId,customer:'Other',kind:'got',amount:30,date:'2026-10-26'}),/belonging/);assert.throws(()=>run('updateLedgerEntry',{entryId:payment.paymentId,customer:'Payment Test',kind:'gave',amount:30,date:'2026-10-26'}),/remain You Got/);
run('saveBillPayment',{...payment,paymentId:'PAY-TEST-2',amount:70});assert.equal(run('listBills')[0].remainingAmount,0);assert.throws(()=>run('updateLedgerEntry',{entryId:payment.paymentId,customer:'Payment Test',kind:'got',amount:31,date:'2026-10-26'}),/balance/);
run('deleteLedgerEntry','PAY-TEST-1');assert.equal(run('listBills')[0].remainingAmount,30);run('deleteLedgerEntry','PAY-TEST-2');run('deleteBill',billId2);assert.equal(state.Ledger.filter(r=>r[0]===billId2).length,0);
console.log('PASS partial/full payments, explicit allocation, exact cents, retry idempotency, overpayment/date/party guards, edit/delete guards and bill deletion unlinks payments cleanly');
const renamed=run('saveBill',{...form,billNumber:'RENAME-1'});run('saveBillPayment',{...payment,paymentId:'PAY-RENAME-1',billId:renamed.billId,amount:20});run('saveLedgerCustomer',{originalName:'Payment Test',name:'Payment Renamed',partyType:'Customer'});assert.equal(run('listBills')[0].party,'Payment Renamed');assert.equal(run('getBillPayments',renamed.billId)[0].customer,'Payment Renamed');run('saveBillPayment',{...payment,paymentId:'PAY-RENAME-2',billId:renamed.billId,customer:'Payment Renamed',amount:80});assert.equal(run('listBills')[0].remainingAmount,0);console.log('PASS customer rename preserves bill/payment identity and remaining payment allocation');

const paymentBefore=structuredClone(state.Ledger.find(r=>r[0]===unallocated.entryId).slice(0,11)),balanceBefore=run('getLedger',{customer:'Payment Renamed'}).summary.closingBalance;
run('setBillPaymentAllocation',{entryId:'PAY-RENAME-1',customer:'Payment Renamed',billId:''});assert.equal(run('listBills')[0].remainingAmount,20);assert.ok(run('getUnallocatedBillPayments','Payment Renamed').some(r=>r.entryId===unallocated.entryId));
run('setBillPaymentAllocation',{entryId:unallocated.entryId,customer:'Payment Renamed',billId:renamed.billId});assert.equal(run('listBills')[0].remainingAmount,10);assert.deepEqual(Array.from({length:11},(_,i)=>state.Ledger.find(r=>r[0]===unallocated.entryId)[i]??''),Array.from({length:11},(_,i)=>paymentBefore[i]??''));assert.equal(run('getLedger',{customer:'Payment Renamed'}).summary.closingBalance,balanceBefore);
run('setBillPaymentAllocation',{entryId:unallocated.entryId,customer:'Payment Renamed',billId:renamed.billId});assert.equal(run('listBills')[0].remainingAmount,10);assert.throws(()=>run('setBillPaymentAllocation',{entryId:'PAY-RENAME-1',customer:'Payment Renamed',billId:renamed.billId}),/balance/);console.log('PASS assigning/unlinking existing receipts preserves every financial field, balance and retry identity');

assert.throws(()=>run('updateLedgerEntry',{entryId:renamed.billId,customer:'Payment Renamed',kind:'gave',amount:1,date:'2026-10-26'}),/Sales Bills/);console.log('PASS direct bill-debit edit guard protects allocated payments');
const directLinked=run('saveLedgerEntry',{customer:'Payment Renamed',kind:'got',amount:5,date:'2026-10-26',billId:renamed.billId});
assert.equal(directLinked.allocatedBillId,renamed.billId);
assert.equal(run('listBills')[0].remainingAmount,5);
run('updateLedgerEntry',{entryId:directLinked.entryId,customer:'Payment Renamed',kind:'got',amount:3,date:'2026-10-26'});
assert.equal(run('listBills')[0].remainingAmount,7);
console.log('PASS Ledger payment create/update syncs linked Sales Bill balances immediately');

// Case 1: Legacy Ledger has a custom column 12 header + user values in column 12 (user phone scenario on Sri Abhirami Paper Stores Bill 80)
state.Ledger=state.Ledger.filter(r=>!String(r[0]).startsWith('BILL-')||r[0]===renamed.billId).map(r=>r.slice(0,10));
run('saveCustomer',{clientName:'Sri Abhirami Paper Stores'});
run('saveLedgerCustomer',{name:'Sri Abhirami Paper Stores',partyType:'Customer'});
const bill80=run('saveBill',{billNumber:'80',party:'Sri Abhirami Paper Stores',date:'2026-11-21',items:[{itemName:'Slates',itemQuantity:1,itemPcs:1,itemPrice:12598}],pictureData:'prepared',_uploadedPictureUrl:'https://drive.google.com/file/d/b80/view'});
assert.equal(state.Ledger[0][11],undefined);
state.Ledger[0][10]='';
state.Ledger[0][11]='Legacy Notes';
const bill80LedgerIdx=state.Ledger.findIndex(r=>r[0]===bill80.billId);
state.Ledger[bill80LedgerIdx][10]='';
state.Ledger[bill80LedgerIdx][11]='Custom col 12 note';
const paid80=run('saveBillPayment',{paymentId:'PAY-BILL80-1',billId:bill80.billId,customer:'Sri Abhirami Paper Stores',amount:12598,date:'2026-11-21',paymentMode:'Bank transfer'});
assert.equal(paid80.bills.find(b=>b.billId===bill80.billId).remainingAmount,0);
assert.equal(state.Ledger[0][11],'Legacy Notes','Existing column 12 header preserved');
assert.equal(state.Ledger[0][12],'Allocated Bill ID','Allocation moved safely to column 13');
assert.equal(state.Ledger[bill80LedgerIdx][11],'Custom col 12 note','Existing column 12 data untouched');
assert.equal(run('getBillPayments',bill80.billId).length,1);
assert.equal(run('getLedger',{customer:'Sri Abhirami Paper Stores'}).rows.find(r=>r.entryId==='PAY-BILL80-1').allocatedBillId,bill80.billId);

// Case 2: Column 12 has blank header + non-bill text data -> keeps column 12 untouched and uses column 13
state.Ledger=state.Ledger.filter(r=>r[0]===state.Ledger[0][0]||r[0]===bill80.billId).map(r=>r.slice(0,11));
state.Ledger[0][10]='';
state.Ledger[0][11]='';
state.Ledger[1][10]='';
state.Ledger[1][11]='Manual remark without header';
run('saveBillPayment',{paymentId:'PAY-BILL80-2',billId:bill80.billId,customer:'Sri Abhirami Paper Stores',amount:598,date:'2026-11-21',paymentMode:'Cash'});
assert.equal(state.Ledger[0][12],'Allocated Bill ID');
assert.equal(state.Ledger[1][11],'Manual remark without header');
assert.equal(run('listBills').find(b=>b.billId===bill80.billId).remainingAmount,12000);

// Case 3: Restored backup / missing column 12 header where existing rows hold valid BILL-* allocations self-heals cleanly
const payRow=state.Ledger.find(r=>r[0]==='PAY-BILL80-2');
state.Ledger=[state.Ledger[0].slice(0,10),state.Ledger[1].slice(0,10),[...payRow.slice(0,10),'',bill80.billId]];
assert.equal(run('listBills').find(b=>b.billId===bill80.billId).paidAmount,598,'Missing col 12 header still reads valid BILL-* allocations');
run('saveBillPayment',{paymentId:'PAY-BILL80-3',billId:bill80.billId,customer:'Sri Abhirami Paper Stores',amount:12000,date:'2026-11-21',paymentMode:'UPI'});
assert.equal(state.Ledger[0][11],'Allocated Bill ID');
assert.equal(run('listBills').find(b=>b.billId===bill80.billId).remainingAmount,0);

// Case 4: Backup restore merges missing header columns too
const wideBackup=structuredClone(state);
state.Ledger=state.Ledger.slice(0,1).map(r=>r.slice(0,10));
state.Ledger.push(wideBackup.Ledger[1].slice(0,10));
run('restoreFirebaseBackup',wideBackup);
assert.equal(state.Ledger[0][11],'Allocated Bill ID','Backup restore recovers missing column headers');
console.log('PASS occupied/legacy column 12 recovery, self-healing headers and backup header preservation');

// Case 5: syncLedgerBillPayments automatically links settled customers (Sri Velumurugan SB-0004) without changing Ledger balance or overpaying
run('saveCustomer',{clientName:'Sri Velumurugan'});
run('saveLedgerCustomer',{name:'Sri Velumurugan',partyType:'Customer'});
const sb4=run('saveBill',{billNumber:'SB-0004',party:'Sri Velumurugan',date:'2026-11-16',items:[{itemName:'Slates',itemQuantity:1,itemPcs:1,itemPrice:12035}],pictureData:'prepared',_uploadedPictureUrl:'https://drive.google.com/file/d/sb4/view'});
run('saveLedgerEntry',{customer:'Sri Velumurugan',kind:'got',amount:12035,date:'2026-11-17'});
assert.equal(run('getLedger',{customer:'Sri Velumurugan'}).summary.closingBalance,0,'Ledger due is 0');
assert.equal(run('listBills').find(b=>b.billId===sb4.billId).remainingAmount,12035,'Unlinked before sync');

run('saveCustomer',{clientName:'Partial Party'});
run('saveLedgerCustomer',{name:'Partial Party',partyType:'Customer'});
const sbPart=run('saveBill',{billNumber:'SB-0005',party:'Partial Party',date:'2026-11-16',items:[{itemName:'Slates',itemQuantity:1,itemPcs:1,itemPrice:1000}],pictureData:'prepared',_uploadedPictureUrl:'https://drive.google.com/file/d/sb5/view'});
run('saveLedgerEntry',{customer:'Partial Party',kind:'got',amount:400,date:'2026-11-17'});

const settledRes=run('syncLedgerBillPayments',{settledOnly:true});
assert.equal(settledRes.linkedCount,1,'Settled customer SB-0004 linked automatically');
assert.equal(settledRes.bills.find(b=>b.billId===sb4.billId).remainingAmount,0,'SB-0004 now Paid Due 0');
assert.equal(settledRes.bills.find(b=>b.billId===sbPart.billId).remainingAmount,1000,'Partial party stays unallocated on settledOnly');
assert.equal(run('getLedger',{customer:'Sri Velumurugan'}).summary.closingBalance,0,'Ledger due unchanged');

const idempotentRes=run('syncLedgerBillPayments',{settledOnly:true});
assert.equal(idempotentRes.linkedCount,0,'Already synced bills require zero writes');

const fullSyncRes=run('syncLedgerBillPayments',{settledOnly:false});
assert.equal(fullSyncRes.linkedCount,1,'Explicit full sync links Partial Party receipt');
assert.equal(fullSyncRes.bills.find(b=>b.billId===sbPart.billId).remainingAmount,600);
console.log('PASS syncLedgerBillPayments settles due-0 Ledger customers & manual full sync cleanly');

// Case 6: FIFO multi-bill auto-adjustment from oldest bill forward & safe multi-bill delete
run('saveCustomer',{clientName:'FIFO Party'});run('saveLedgerCustomer',{name:'FIFO Party',partyType:'Customer'});
const fifoB1=run('saveBill',{billNumber:'FIFO-1',party:'FIFO Party',date:'2026-11-01',items:[{itemName:'Slate',itemQuantity:1,itemPcs:1,itemPrice:1904}],pictureData:'p',_uploadedPictureUrl:'https://drive.google.com/file/d/f1/view'});
const fifoB2=run('saveBill',{billNumber:'FIFO-2',party:'FIFO Party',date:'2026-11-05',items:[{itemName:'Slate',itemQuantity:1,itemPcs:1,itemPrice:3246}],pictureData:'p',_uploadedPictureUrl:'https://drive.google.com/file/d/f2/view'});
const fifoB3=run('saveBill',{billNumber:'FIFO-3',party:'FIFO Party',date:'2026-11-10',items:[{itemName:'Slate',itemQuantity:1,itemPcs:1,itemPrice:5000}],pictureData:'p',_uploadedPictureUrl:'https://drive.google.com/file/d/f3/view'});
const fifoPay=run('saveLedgerEntry',{customer:'FIFO Party',kind:'got',amount:5000,date:'2026-11-15',billId:'auto'});
assert.equal(fifoPay.allocatedBills.length,2,'5000 auto-adjusts oldest two bills FIFO');
assert.equal(run('listBills').find(b=>b.billId===fifoB1.billId).remainingAmount,0,'Oldest bill FIFO-1 fully settled');
assert.equal(run('listBills').find(b=>b.billId===fifoB2.billId).remainingAmount,150,'Second bill FIFO-2 partially settled by remainder 3096');
assert.equal(run('listBills').find(b=>b.billId===fifoB3.billId).remainingAmount,5000,'Newest bill FIFO-3 untouched');
assert.equal(run('getLedger',{customer:'FIFO Party'}).summary.closingBalance,5150);
run('updateLedgerEntry',{entryId:fifoPay.entryId,customer:'FIFO Party',kind:'got',amount:6000,date:'2026-11-15',billId:'auto'});
assert.equal(run('listBills').find(b=>b.billId===fifoB2.billId).remainingAmount,0,'Updated FIFO-2 now fully settled');
assert.equal(run('listBills').find(b=>b.billId===fifoB3.billId).remainingAmount,4150,'FIFO-3 receives overflow 850');
run('deleteBill',fifoB2.billId);
assert.equal(run('listBills').find(b=>b.billId===fifoB3.billId).remainingAmount,4150,'Deleting one FIFO bill preserves allocations to other bills');
const unpaidBill=run('saveBill',{billNumber:'UNLINK-LED-1',party:'FIFO Party',date:'2026-11-20',items:[{itemName:'Slate',itemQuantity:1,itemPcs:1,itemPrice:400}],pictureData:'p',_uploadedPictureUrl:'https://drive.google.com/file/d/ul1/view'});
assert.equal(run('listBills').find(b=>b.billId===unpaidBill.billId).ledgerEntryId,unpaidBill.billId);
const delLedRes=run('deleteLedgerEntry',unpaidBill.billId,{customer:'FIFO Party'},{});
assert.equal(delLedRes.deleted,true);
assert.equal(delLedRes.unlinkedBillId,unpaidBill.billId,'Deleting unpaid bill debit from Ledger records unlinkedBillId');
assert.equal(run('listBills').find(b=>b.billId===unpaidBill.billId).ledgerEntryId,'','Bills row col 14 is cleared so LocalRecordJournal stays consistent');
run('deleteBill',unpaidBill.billId);
// Case 7: updateLedgerEntry allows photo updates on unpaid and partially-paid Sales Bills while preserving Bill description/mode
const photoBill=run('saveBill',{billNumber:'PHOTO-1',party:'FIFO Party',date:'2026-11-22',items:[{itemName:'Slate',itemQuantity:5,itemPcs:1,itemPrice:200}],pictureData:'p',_uploadedPictureUrl:''});
assert.equal(run('getLedger',{customer:'FIFO Party'}).rows.find(r=>r.entryId===photoBill.billId).pictureUrl,'');
run('updateLedgerEntry',{entryId:photoBill.billId,customer:'FIFO Party',kind:'gave',amount:1000,date:'2026-11-22',reference:'PHOTO-1',paymentMode:'Bill',pictureData:'p',_uploadedPictureUrl:'https://drive.google.com/file/d/photo1/view'});
const afterUnpaidPhoto=run('getLedger',{customer:'FIFO Party'}).rows.find(r=>r.entryId===photoBill.billId);
assert.equal(afterUnpaidPhoto.pictureUrl,'https://drive.google.com/file/d/photo1/view');
assert.ok(afterUnpaidPhoto.description.startsWith('Bill PHOTO-1 · '),'Itemized Bill description preserved on Ledger photo edit');
assert.equal(afterUnpaidPhoto.paymentMode,'Bill');
run('saveLedgerEntry',{customer:'FIFO Party',kind:'got',amount:400,date:'2026-11-23',billId:photoBill.billId});
run('updateLedgerEntry',{entryId:photoBill.billId,customer:'FIFO Party',kind:'gave',amount:1000,date:'2026-11-22',reference:'PHOTO-1',paymentMode:'Bill',pictureData:'p2',_uploadedPictureUrl:'https://drive.google.com/file/d/photo2/view'});
const afterPaidPhoto=run('getLedger',{customer:'FIFO Party'}).rows.find(r=>r.entryId===photoBill.billId);
assert.equal(afterPaidPhoto.pictureUrl,'https://drive.google.com/file/d/photo2/view');
assert.equal(run('listBills').find(b=>b.billId===photoBill.billId).paidAmount,400);
assert.throws(()=>run('updateLedgerEntry',{entryId:photoBill.billId,customer:'FIFO Party',kind:'gave',amount:900,date:'2026-11-22',paymentMode:'Bill'}),/Sales Bills/);
console.log('PASS FIFO multi-bill auto-adjustment from oldest bill forward & safe multi-bill delete');
// Editing a note, date or photo must not move an already linked payment to another bill.
run('saveCustomer',{clientName:'Link Party'});
const mk=(billNumber,date,price)=>run('saveBill',{billNumber,party:'Link Party',date,items:[{itemName:'Slates',itemQuantity:1,itemPcs:1,itemPrice:price}],syncToLedger:true,pictureData:'data:image/jpeg;base64,AA==',_uploadedPictureUrl:'https://drive.google.com/file/d/link/view'}).billId;
const older=mk('LK-1','2026-12-01',500),newer=mk('LK-2','2026-12-10',500),paidOn=id=>run('listBills').find(b=>b.billId===id).paidAmount;
const linked=run('saveLedgerEntry',{customer:'Link Party',kind:'got',amount:300,date:'2026-12-11',billId:newer});
const edit=(amount,date)=>run('updateLedgerEntry',{entryId:linked.entryId,customer:'Link Party',kind:'got',amount,date,billId:'auto',reference:'note'});
assert.equal(paidOn(newer),300);edit(300,'2026-12-12');assert.equal(paidOn(newer),300,'Date edit keeps the chosen bill');assert.equal(paidOn(older),0);
edit(400,'2026-12-12');assert.equal(paidOn(older),400,'A changed amount is allocated from the oldest bill');assert.equal(paidOn(newer),0);
console.log('PASS payment edits keep their bill unless the amount changes');
