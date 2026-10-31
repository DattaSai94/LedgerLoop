const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx={structuredClone,crypto:require('node:crypto').webcrypto};vm.createContext(ctx);vm.runInContext(fs.readFileSync(require('node:path').resolve(__dirname,'../app/src/main/assets/firestore-engine.js'),'utf8'),ctx);
const fixtures=JSON.parse(fs.readFileSync(require('node:path').resolve(__dirname,'fixtures/records.json'),'utf8'));let state=Object.fromEntries(Object.entries(fixtures).map(([table,rows])=>[table,table==='Settings'?[['businessName','Synthetic business']]:[rows[0]]]));
function run(form){const out=ctx.LedgerFirestoreEngine.run('saveInvoice',[form],state);for(const change of out.changes)state[change.table]=change.rows;return out.result;}
const tax=run({invoiceNumber:'2026-27/74',invoiceDate:'2026-10-30',clientName:'Synthetic Customer',documentType:'Tax Invoice',quantity:3,rate:125.5,nonTaxableAmount:10,hsnSac:'4823',_mobileRequestId:'SYNTHETIC_REQUEST'});
assert.equal(tax.amount,376.5);assert.equal(tax.tax18,67.77);assert.equal(tax.totalValue,454.27);assert.equal(tax.url,'');assert.equal(tax.invoice.invoiceNumber,'2026-27/74');assert.equal(tax.name,'Invoice_74_Synthetic Customer.pdf');
const supply=run({invoiceNumber:'SYNTH-74',invoiceDate:'2026-10-30',clientName:'Synthetic Customer',documentType:'Bill of Supply',items:[{itemName:'Books',quantity:3,rate:10.11},{itemName:'Pads',quantity:2,rate:8.25}]});
assert.equal(supply.amount,46.83);assert.equal(supply.tax18,0);assert.equal(supply.totalValue,46.83);assert.equal(supply.invoice.items.length,2);assert.equal(state.InvoiceData.length,3);
run({invoiceNumber:'2026-27/74',editingInvoiceNumber:'2026-27/74',invoiceDate:'2026-10-30',clientName:'Synthetic Customer',documentType:'Tax Invoice',quantity:4,rate:125.5,hsnSac:'4823'});assert.equal(state.InvoiceData.length,3);assert.equal(state.InvoiceData[1][10],502);
console.log('PASS: native-phone invoice record engine creates Tax/Supply without a server/PDF request, preserves financial-year identity, calculations, multiple items and edits');
// Offline editing must keep the original Drive file identity for later archive cleanup.
state.InvoiceData[1][15]='https://drive.google.com/file/d/SYNTHETIC_ORIGINAL/view';
const edited=run({invoiceNumber:'2026-27/76',editingInvoiceNumber:'2026-27/74',invoiceDate:'2026-10-30',clientName:'Synthetic Customer',documentType:'Tax Invoice',quantity:2,rate:50});
assert.equal(state.InvoiceData[1][15],'https://drive.google.com/file/d/SYNTHETIC_ORIGINAL/view');assert.equal(edited.invoice.fileUrl,state.InvoiceData[1][15]);
const fresh=run({invoiceNumber:'2026-27/77',invoiceDate:'2026-10-30',clientName:'Synthetic Customer',documentType:'Tax Invoice',quantity:1,rate:10});assert.equal(fresh.invoice.fileUrl,'','Previous edit cannot leak its archive URL into a new invoice');
console.log('PASS: offline invoice edits retain original archive identity; new invoices cannot inherit it');
