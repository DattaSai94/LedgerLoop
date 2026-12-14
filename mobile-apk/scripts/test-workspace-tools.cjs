const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const c={structuredClone,console,crypto:require('crypto').webcrypto};vm.createContext(c);vm.runInContext(fs.readFileSync('mobile-apk/app/src/main/assets/firestore-engine.js','utf8'),c);
const template=JSON.parse(fs.readFileSync('mobile-apk/scripts/fixtures/records.json','utf8'));
const blank=()=>Object.fromEntries(Object.entries(template).map(([key,rows])=>[key,key==='Settings'?[]:[rows[0]]]));
let state=blank();const read=(method,args)=>{const before=JSON.stringify(state),out=c.LedgerFirestoreEngine.run(method,args,state);assert.equal(JSON.stringify(state),before);assert.equal(out.changes.length,0,'Discovery must never write data');return JSON.parse(JSON.stringify(out.result));};
const ledger=(id,date,customer,debit,credit,mode='Cash')=>[id,date,customer,'Synthetic record',debit,credit,'REF-'+id,'',mode];
const bill=(id,date,customer,amount,link=id)=>[id,id,date,customer,amount,'','','','','',amount,'','',link];
const invoice=(id,type,deleted=false)=>{const r=Array(25).fill('');r[0]=id;r[1]='2026-10-01';r[2]='Alice';r[12]=12345.67;r[16]=type;r[19]=deleted;return r;};
state.Customers.push(['Alice','','9000000000']);state['Ledger Parties'].push(['Alice','9111111111','','','Customer'],['Bob','','','','Supplier']);
state.Ledger.push(ledger('opening','2026-09-01','Alice',10000,0),ledger('BILL-1','2026-10-01','Alice',5000,0,'Bill'),ledger('receipt','2026-10-15','Alice',0,8000),ledger('future','2026-11-01','Alice',900,0),ledger('bob','2026-10-01','Bob',55,0));state.Bills.push(bill('BILL-1','2026-10-01','Alice',5000));
state.InvoiceData.push(invoice('INV-1','Tax Invoice'),invoice('INV-1','Bill of Supply'),invoice('DELETED','Tax Invoice',true));
let r=read('getCustomerReconciliation',[{customer:'alice',fromDate:'2026-10-01',toDate:'2026-10-31'}]);assert.deepEqual([r.openingBalance,r.sales,r.otherGave,r.receipts,r.expectedClosing,r.ledgerClosing,r.difference],[10000,5000,0,8000,7000,7000,0]);assert.equal(r.issues.length,0,'Unlinked tax/supply invoices must not be double counted');
assert.equal(read('getWorkspaceSearch',[{query:'Alice'}]).rows.filter(x=>x.type==='customer').length,1,'Combine customer sources');assert.equal(read('getWorkspaceSearch',[{query:'₹12,345.67'}]).total,2);assert.equal(read('getWorkspaceSearch',[{query:'Alice ₹12,345.67'}]).total,2);assert.equal(read('getWorkspaceSearch',[{query:'INV-1',type:'invoice'}]).total,2);assert.equal(read('getWorkspaceSearch',[{query:'DELETED'}]).total,0);assert.equal(read('getWorkspaceSearch',[{query:'911111'}]).rows[0].customer,'Alice');assert.equal(read('getWorkspaceSearch',[{query:'REF-receipt'}]).rows[0].id,'receipt');assert.equal(read('getWorkspaceSearch',[{query:''}]).total,0);
state.Bills[1][2]='2026-11-01';r=read('getCustomerReconciliation',[{customer:'Alice',toDate:'2026-10-31'}]);assert.equal(r.difference,5000);assert.ok(r.issues.some(i=>/after the end date/.test(i.message)));state.Bills[1][2]='2026-10-01';
state.Ledger[2][4]=4000;r=read('getCustomerReconciliation',[{customer:'Alice',toDate:'2026-10-31'}]);assert.equal(r.difference,-1000);assert.match(r.issues[0].message,/amount/);
state.Ledger.splice(2,1);r=read('getCustomerReconciliation',[{customer:'Alice',fromDate:'2026-10-10',toDate:'2026-10-31'}]);assert.equal(r.openingBalance,15000);assert.equal(r.ledgerOpeningBalance,10000);assert.equal(r.difference,-5000);assert.match(r.issues[0].message,/missing/);
state.Ledger.push(ledger('BILL-1','2026-10-01','Bob',5000,0,'Bill'));r=read('getCustomerReconciliation',[{customer:'Alice'}]);assert.ok(r.issues.some(i=>/another customer/.test(i.message)));r=read('getCustomerReconciliation',[{customer:'Bob'}]);assert.ok(r.issues.some(i=>/another customer/.test(i.message)));
state.Ledger.push(ledger('BILL-1','2026-10-02','Alice',5000,0,'Bill'));r=read('getCustomerReconciliation',[{customer:'Alice'}]);assert.ok(r.issues.some(i=>/Duplicate/.test(i.message)));assert.ok(r.issues.some(i=>/date/.test(i.message)));
state.Bills.push(bill('BILL-2','2026-10-01','Alice',5000,'BILL-1'));r=read('getCustomerReconciliation',[{customer:'Alice'}]);assert.ok(r.issues.some(i=>/Multiple/.test(i.message)));
state.Ledger.push(ledger('invalid','bad-date','Alice',5,0));r=read('getCustomerReconciliation',[{customer:'Alice'}]);assert.ok(r.issues.some(i=>/incomplete/.test(i.message)));assert.throws(()=>read('getCustomerReconciliation',[{customer:'Alice',fromDate:'2026-02-30'}]),/valid date/);assert.throws(()=>read('getCustomerReconciliation',[{customer:'Alice',fromDate:'2026-10-02',toDate:'2026-10-01'}]),/valid date/);
state=blank();state.Ledger.push(ledger('advance','2026-10-01','Advance',0,15.15));r=read('getCustomerReconciliation',[{customer:'Advance'}]);assert.equal(r.expectedClosing,-15.15);assert.equal(r.difference,0);state.Ledger[1][4]='Infinity';assert.throws(()=>read('getCustomerReconciliation',[{customer:'Advance'}]),/invalid/);
state=blank();assert.equal(read('getWorkspaceSearch',[{query:'Alice'}]).total,0,'No prior-account cached results');for(let i=0;i<70;i++)state.Ledger.push(ledger('many-'+i,'2026-10-01','Many',1,0));r=read('getWorkspaceSearch',[{query:'Many'}]);assert.equal(r.total,70);assert.equal(r.rows.length,60);

// Ledger Summary & Top Customers: read-only customer ledger aggregation, excludes Tax Invoices/Bill of Supply/Suppliers/hidden
state=blank();
state['Ledger Parties'].push(['Alice','9111111111','','','Customer','','','','','','false'],['Bob','9222222222','','','Customer','','','','','','false'],['SupplierX','9333333333','','','Supplier','','','','','','false'],['HiddenCust','9444444444','','','Customer','','','','','','true']);
state.Ledger.push(
  ['LED-1','2026-11-10','Alice','Bill 1',950,0,'','','','', '', '', ''],
  ['LED-2','2026-11-12','Alice','Payment',0,400,'','','UPI','', '', '', ''],
  ['LED-3','2026-11-15','Bob','Bill 2',600,0,'','','Cash','', '', '', ''],
  ['LED-4','2026-12-01','Charlie','Advance',0,150,'','','Cash','', '', '', ''],
  ['LED-SUP','2026-11-18','SupplierX','Purchase',5000,0,'','','','', '', '', ''],
  ['LED-HID','2026-11-19','HiddenCust','Old',800,0,'','','','', '', '', '']
);
const txInv=invoice('INV-2026/1','Tax Invoice');txInv[1]='2026-11-18';txInv[2]='Alice';txInv[12]=1180;
const supInv=invoice('BOS-0001','Bill of Supply');supInv[1]='2026-11-20';supInv[2]='Charlie';supInv[12]=500;
state.InvoiceData.push(txInv,supInv,invoice('DEL-1','Tax Invoice',true));
state.Bills.push(bill('UNLINKED-BILL','2026-11-25','Bob',9000,'UNLINKED-BILL'));
const stats=read('getSalesReportSummary',[{}]);
assert.equal(stats.summary.ledgerGave,1550);
assert.equal(stats.summary.ledgerGot,550);
assert.equal(stats.summary.youWillGet,1150);
assert.equal(stats.summary.youWillGive,150);
assert.equal(stats.summary.netLedgerBalance,1000);
assert.equal(stats.summary.entryCount,4);
assert.equal(stats.summary.customerCount,3);
assert.equal(stats.summary.taxInvoiceCount,undefined);
assert.equal(stats.summary.billOfSupplyCount,undefined);
assert.equal(stats.topCustomers[0].customer,'Alice');
assert.equal(stats.topCustomers[0].balance,550);
assert.equal(stats.topCustomers[1].customer,'Bob');
assert.equal(stats.topCustomers[1].balance,600);
assert.equal(stats.topCustomers[2].customer,'Charlie');
assert.equal(stats.topCustomers[2].balance,-150);
assert.equal(stats.months.length,2);
assert.equal(stats.months[0].month,'2026-11');
assert.equal(stats.months[0].gave,1550);
assert.equal(stats.months[0].got,400);
const aliceStats=read('getSalesReportSummary',[{customer:'alice'}]);
assert.equal(aliceStats.summary.ledgerGave,950);
assert.equal(aliceStats.summary.ledgerGot,400);
assert.equal(aliceStats.summary.youWillGet,550);
const decStats=read('getSalesReportSummary',[{fromDate:'2026-12-01',toDate:'2026-12-31'}]);
assert.equal(decStats.summary.ledgerGave,0);
assert.equal(decStats.summary.ledgerGot,150);
assert.equal(decStats.summary.youWillGet,1150);
assert.equal(decStats.summary.youWillGive,150);
state['Ledger Parties'].push(['SupplierY','9555555555','','','Supplier','','','','','','false']);
state.Ledger.push(['LED-SUP-GOT','2026-11-21','SupplierY','Stock',0,9000,'','','','', '', '', ''],['LED-SUP-GAVE','2026-11-22','SupplierY','Paid',2500,0,'','','UPI','', '', '', '']);
const supStats=read('getSalesReportSummary',[{partyType:'Supplier'}]);
assert.equal(supStats.summary.partyType,'Supplier');
assert.equal(supStats.summary.customerCount,2);
assert.equal(supStats.summary.ledgerGot,9000);
assert.equal(supStats.summary.ledgerGave,7500);
assert.equal(supStats.summary.youWillGive,6500);
assert.equal(supStats.summary.youWillGet,5000);
assert.equal(supStats.topCustomers[0].customer,'SupplierY');
assert.equal(supStats.topCustomers[0].balance,-6500);
assert.equal(supStats.topCustomers[1].customer,'SupplierX');
assert.equal(supStats.topCustomers[1].balance,5000);
assert.throws(()=>read('getSalesReportSummary',[{fromDate:'2026-11-20',toDate:'2026-11-01'}]),/valid date/);
console.log('PASS: read-only search, document types, deleted exclusions, formatted amounts, bounded results, exact-cent reconciliation, periods/opening/advance, missing/mismatched/duplicate links, ledger summary statistics, invalid data and isolated state');
