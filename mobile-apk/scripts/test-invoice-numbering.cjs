const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const context={structuredClone,console,crypto:require('node:crypto').webcrypto};vm.createContext(context);vm.runInContext(fs.readFileSync('mobile-apk/app/src/main/assets/firestore-engine.js','utf8'),context);
const rows=[Array(25).fill('')];function invoice(number,type='Tax Invoice',recycled=false){const row=Array(25).fill('');row[0]=number;row[1]='2026-10-22';row[16]=type;row[19]=recycled;return row;}
rows.push(invoice(691),invoice(73),invoice(1),invoice('2026-27/75','Bill of Supply'));
let state={InvoiceData:rows,Settings:[['invoiceStartNumber','74'],['invoiceSeriesYear','2026-27']]};
const next=date=>context.LedgerFirestoreEngine.run('getNextInvoiceNumber',[date],state).result;
assert.equal(next('2026-10-22'),'2026-27/74');rows.push(invoice('2026-27/74'));assert.equal(next('2026-10-22'),'2026-27/75');
rows.push(invoice('2026-27/75','Tax Invoice',true));assert.equal(next('2027-03-31'),'2026-27/75','Deleted/recycled latest Tax Invoice number is released');
rows[rows.length-1]=invoice('2026-27/75','Tax Invoice',false);assert.equal(next('2027-03-31'),'2026-27/76','Active 2026-27/75 advances to 76');
rows.push(invoice('BOS-0001','Bill of Supply',false),invoice('BOS-2028','Bill of Supply',true));
assert.equal(context.LedgerFirestoreEngine.run('getNextBillOfSupplyNumber',[],state).result,'BOS-2027','Deleted/recycled latest Bill of Supply number does not advance past active numbers');
rows[rows.length-1]=invoice('BOS-2028','Bill of Supply',false);
assert.equal(context.LedgerFirestoreEngine.run('getNextBillOfSupplyNumber',[],state).result,'BOS-2029','Active Bill of Supply number advances to next');
assert.equal(next('2027-04-01'),'2027-28/1','April starts at1 with a separate identity from legacy invoice1');
rows.push(invoice('2027-28/1'));assert.equal(next('2027-04-01'),'2027-28/2');assert.equal(next('2028-04-01'),'2028-29/1');
const saved=context.LedgerFirestoreEngine.run('saveSettings',[{businessName:'Synthetic Business'}],state);for(const c of saved.changes)state[c.table]=c.rows;assert.ok(state.Settings.some(r=>r[0]==='invoiceSeriesYear'&&r[1]==='2026-27'));assert.ok(state.Settings.some(r=>r[0]==='invoiceStartNumber'&&r[1]==='74'));
assert.equal(next('2027-03-31'),'2026-27/76');
console.log('PASS FY numbering: current74/75, recycled collision, March31/April1 reset, future years, distinct legacy identity, supply separation and settings preservation');
