const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');const c={structuredClone,crypto:require('crypto').webcrypto};vm.createContext(c);vm.runInContext(fs.readFileSync('mobile-apk/app/src/main/assets/firestore-engine.js','utf8'),c);
const asOf='2026-10-31',date=days=>new Date(Date.parse(asOf+'T00:00:00Z')-days*86400000).toISOString().slice(0,10);
const header=['Entry ID','Date','Customer','Description','Debit','Credit','Invoice No.','Created At','Reference','Picture URL','','Allocated Bill ID'];
const row=(id,days,debit,credit=0,name='Synthetic',allocation='')=>[id,date(days),name,'',debit,credit,'','','','',false,allocation];
const run=(rows,extra={})=>{const state={Ledger:[header,...rows],'Ledger Parties':[['Name','Mobile','','','Party Type'],['Synthetic','','','','Customer'],['Supplier','','','','Supplier']],Bills:[['ID']],Customers:[['Name']],InvoiceData:[['ID']],Settings:[],...extra};const before=JSON.stringify(state);const result=c.LedgerFirestoreEngine.run('getCustomerAgeing',[{asOf}],state);assert.equal(JSON.stringify(state),before);assert.equal(result.changes.length,0,'Ageing is read only');return JSON.parse(JSON.stringify(result.result));};
let r=run([row('A',0,1),row('B',30,2),row('C',31,3),row('D',60,4),row('E',61,5),row('F',90,6),row('G',91,7),row('FUTURE',-1,999),row('SUPPLIER',10,999,0,'Supplier')]);assert.deepEqual(r.totals,[3,7,11,7]);assert.equal(r.outstanding,28);
r=run([row('A',100,100),row('B',40,100),row('C',1,100),row('PAY',0,0,150)]);assert.deepEqual(r.totals,[100,50,0,0]);assert.equal(r.outstanding,150);
// A payment allocated to a new bill must leave the old debt in the old group.
const bill=['BILL_NEW','SB-1',date(1),'Synthetic',100,'','','','','',100,'','','NEW'];
r=run([row('OLD',100,100),row('NEW',1,100),row('PAY',0,0,100,'synthetic','BILL_NEW')],{Bills:[['ID'],bill]});assert.deepEqual(r.totals,[0,0,0,100]);assert.equal(r.rows.length,1);
r=run([row('A',100,0.3),row('PAY',0,0,0.1)]);assert.equal(r.outstanding,0.2);
r=run([row('A',100,50),row('PAY',0,0,80)]);assert.equal(r.outstanding,0);assert.equal(r.advance,30);assert.equal(r.rows[0].advance,30);
r=run([['BAD','not-a-date','Synthetic','',10,0]]);assert.equal(r.issues.length,1);assert.equal(r.outstanding,0);
assert.throws(()=>run([row('A',1,-1)]),/Negative/);assert.throws(()=>run([row('A',1,Infinity)]),/invalid/);assert.throws(()=>run([row('A',1,1),row('A',2,2)]),/Duplicate/);
assert.throws(()=>c.LedgerFirestoreEngine.run('getCustomerAgeing',[{asOf:'2026-02-30'}],{}),/valid ageing/);
console.log('PASS: ageing date boundaries, FIFO, bill allocation, advances, cents, future/supplier exclusion, invalid-date warnings, invalid amounts/duplicate identities and read-only input');
