const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const crypto = require('node:crypto');

const source = fs.readFileSync(path.join(__dirname, '..', 'api', 'Code.gs'), 'utf8');

test('Tax save preserves financial-year invoice identity and legacy numeric edits',()=>{
 const rows=[Array(25).fill('header')];const sheet={getLastRow:()=>rows.length,getRange(row,col,height=1,width=1){return {getValue:()=>rows[row-1]?.[col-1]||'',getValues:()=>rows.slice(row-1,row-1+height).map(r=>r.slice(col-1,col-1+width)),setValue(value){while(rows.length<row)rows.push([]);rows[row-1][col-1]=value;},setValues(values){values.forEach((r,i)=>{while(rows.length<row+i)rows.push([]);r.forEach((v,j)=>rows[row+i-1][col+j-1]=v);});}};},appendRow(row){rows.push(row);}};
 const context={LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},SpreadsheetApp:{openById:()=>({getSheetByName:()=>sheet})}};
 vm.createContext(context);vm.runInContext(source,context);context.getSettings=()=>({});context.createInvoiceFile=data=>({name:context.invoicePdfFileName_(data.invoiceNumber,data.clientName,data.documentType),url:'https://drive.google.com/file/d/synthetic/view'});
 const saved=context.saveInvoice({invoiceNumber:'2026-27/74',invoiceDate:'2026-10-22',documentType:'Tax Invoice',clientName:'Synthetic Customer',quantity:1,rate:100,hsnSac:'4823'});
 assert.equal(saved.invoiceNumber,'2026-27/74');assert.equal(saved.invoice.invoiceNumber,'2026-27/74');assert.equal(rows[1][0],'2026-27/74');assert.equal(saved.name,'Invoice_74_Synthetic Customer.pdf');
 const legacy=context.saveInvoice({invoiceNumber:73,invoiceDate:'2026-10-22',documentType:'Tax Invoice',clientName:'Legacy',quantity:1,rate:100});
 assert.equal(legacy.invoiceNumber,73);const edited=context.saveInvoice({invoiceNumber:73,editingInvoiceNumber:73,invoiceDate:'2026-10-22',documentType:'Tax Invoice',clientName:'Legacy edited',quantity:1,rate:150});assert.equal(edited.invoiceNumber,73);assert.equal(rows.length,3);assert.equal(rows[1][0],'2026-27/74');
});

test('Saved Firestore PDF retrieval checks ownership and skips Sheets for a valid private PDF',()=>{
 const iterator=values=>({hasNext:()=>values.length>0,next:()=>values.shift()});
 const api=createApi();let sheets=0;api.getSettings=()=>{sheets++;throw Error('Should not read settings');};
 api.getTargetFolder_=()=>({getId:()=> 'own-folder'});api.invoicePdfFileName_=()=> 'Invoice.pdf';
 api.Utilities={base64Encode:()=> 'PDFDATA'};
 const file=folder=>({getParents:()=>iterator([{getId:()=>folder,getParents:()=>iterator([])}]),isTrashed:()=>false,getBlob:()=>({getContentType:()=> 'application/pdf',getBytes:()=>Array(5000).fill(0)})});
 api.DriveApp={getFileById:()=>file('own-folder')};
 assert.equal(api.prepareFirestoreInvoicePdf({invoiceNumber:'T-1',documentType:'Tax Invoice',fileUrl:'https://drive.google.com/file/d/testfile/view'},{}).base64,'PDFDATA');assert.equal(sheets,0);
 api.DriveApp={getFileById:()=>file('foreign-folder')};api.getSettings=()=>({});api.getInvoicePdfBase64=()=>{throw Error('No archived record');};api.ensureInvoiceRecycleColumns_=()=>({getLastRow:()=>1});api.saveInvoice=()=>{throw Error('Regeneration required');};
 assert.throws(()=>api.prepareFirestoreInvoicePdf({invoiceNumber:'T-1',documentType:'Tax Invoice',fileUrl:'https://drive.google.com/file/d/foreign/view'},{}),/Regeneration required/);
});

test('Ledger transaction deletion is idempotent and returns both refreshed views', () => {
  const rows=[['LED-one',new Date(),'Test Party'],['LED-two',new Date(),'Test Party']];let deleted=0;
  const context={LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})}};vm.createContext(context);vm.runInContext(source,context);
  // This legacy fixture has no allocated payment rows; payment guards have full-engine coverage in test-bill-payments.cjs.
  context.billPaymentRows_=()=>[];
  context.ensureLedgerSheet=()=>({getLastRow:()=>rows.length+1,getRange:()=>({getValues:()=>rows.slice()}),deleteRow:index=>{rows.splice(index-2,1);deleted++;}});
  context.getLedger=filters=>({customer:filters.customer,rows:rows.map(r=>({entryId:r[0]})),summary:{closingBalance:20}});
  context.getLedgerSnapshot=filters=>({parties:[{name:'Test Party'}],overview:[{name:'Test Party',balance:20}],filters});
  const result=context.deleteLedgerEntry('LED-one',{customer:'Test Party',fromDate:'2026-01-01'},{fromDate:'2026-01-01'});
  assert.equal(result.ledger.rows.length,1);assert.equal(result.ledgerSync.overview[0].balance,20);assert.equal(deleted,1);
  const retried=context.deleteLedgerEntry('LED-one',{customer:'Test Party'},{});assert.equal(retried.alreadyDeleted,true);assert.equal(deleted,1);
});

test('Invoice report filters separate Tax Invoices from Bills of Supply',()=>{
  const make=(no,type,total)=>{const row=Array(26).fill('');row[0]=no;row[1]=new Date('2026-10-14');row[2]='Test Party';row[10]=total;row[12]=total;row[16]=type;return row;};
  const rows=[make('T-1','Tax Invoice',100),make('BOS-1','Bill of Supply',200)];
  const range={getValues:()=>rows,getDisplayValues:()=>rows.map(row=>row.map(v=>v instanceof Date?'2026-10-14':String(v)))};
  const context={SpreadsheetApp:{openById:()=>({getSheetByName:()=>({getLastRow:()=>3,getRange:()=>range})})}};vm.createContext(context);vm.runInContext(source,context);context.ensureInvoiceRecycleColumns_=()=>{};
  const tax=context.listInvoices({documentType:'Tax Invoice'}),supply=context.listInvoices({documentType:'Bill of Supply'});
  assert.equal(tax.length,1);assert.equal(tax[0].invoiceNumber,'T-1');assert.equal(supply.length,1);assert.equal(supply[0].invoiceNumber,'BOS-1');
});

test('Sales Bill deletion removes only its own bill and linked ledger entry and tolerates retry', () => {
  const billRows = [['BILL-test'],['BILL-other']], ledgerRows = [['BILL-test'],['ENTRY-payment']];
  const sheet = rows => ({getLastRow:()=>rows.length+1,getRange:()=>({getValues:()=>rows}),deleteRow:r=>rows.splice(r-2,1)});
  const context={LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})}};
  vm.createContext(context);vm.runInContext(source,context);
  // This legacy fixture has no allocated payment rows; payment guards have full-engine coverage in test-bill-payments.cjs.
  context.billPaymentRows_=()=>[];
  context.isLedgerStandalone_=()=>false;
  context.listLedgerCustomers=()=>[];context.ensureBillsSheet_=()=>sheet(billRows);context.ensureLedgerSheet=()=>sheet(ledgerRows);
  assert.equal(context.deleteBill('BILL-test').deleted,true);
  assert.deepEqual(billRows,[['BILL-other']]);assert.deepEqual(ledgerRows,[['ENTRY-payment']]);
  assert.equal(context.deleteBill('BILL-test').alreadyDeleted,true);
  assert.throws(()=>context.deleteBill(''),/Invalid bill ID/);
});

test('Failed PDF cleanup keeps the spreadsheet row available for retry', () => {
  const row=Array(21).fill('');row[0]='BOS-TEST';row[15]='https://drive.google.com/file/d/gone/view';row[16]='Bill of Supply';row[19]=true;
  const rows=[row],context={console:{warn(){}},LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},DriveApp:{getFileById(){throw Error('File inaccessible');}}};
  vm.createContext(context);vm.runInContext(source,context);
  context.ensureInvoiceRecycleColumns_=()=>({getLastRow:()=>rows.length+1,getRange:()=>({getValues:()=>rows}),deleteRow:r=>rows.splice(r-2,1)});
  const result=context.permanentlyDeleteInvoice('BOS-TEST','Bill of Supply');
  assert.equal(result.deleted,false);assert.equal(result.fileCleanupPending,true);assert.equal(rows.length,1);
  context.DriveApp={getFileById:()=>({setTrashed(){}})};assert.equal(context.permanentlyDeleteInvoice('BOS-TEST','Bill of Supply').deleted,true);assert.equal(rows.length,0);assert.equal(context.permanentlyDeleteInvoice('BOS-TEST','Bill of Supply').alreadyDeleted,true);
});

function createApi() {
  const context = {
    PropertiesService:{getScriptProperties:()=>({getProperty:key=>key==='MOBILE_ALLOWED_EMAIL'?'owner@example.com':null,setProperty(){}})},LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput(text) {
        return { text, mimeType: '', setMimeType(mimeType) { this.mimeType = mimeType; return this; } };
      }
    }
  };
  vm.createContext(context);
  vm.runInContext(source, context, { filename: 'mobile-api/Code.gs' });
  context.verifyMobileIdToken_ = token => {
    if (token !== 'verified-test-token') throw new Error('Google sign-in could not be verified.');
    return { email: 'owner@example.com' };
  };
  context.resolveMobileTenant_ = claims => ({email:claims.email,key:'test-owner',legacy:true,spreadsheetId:'master-test',folderId:'folder-test'});
  return context;
}

function post(api, method, args = [], idToken = 'verified-test-token') {
  const response = api.doPost({ postData: { contents: JSON.stringify({ idToken, method, args }) } });
  assert.equal(response.mimeType, 'application/json');
  return JSON.parse(response.text);
}

test('API GET health check returns JSON without requiring an Index.html file', () => {
  const api = createApi();
  const response = api.doGet();
  assert.equal(response.mimeType, 'application/json');
  assert.deepEqual(JSON.parse(response.text), { ok: true, service: 'LedgerLoop Mobile API', statementPhotoLinksVersion: 1 });
});

test('deleting a ledger party with history hides it and preserves all entries', () => {
  const api = createApi();
  const partyRows = [['Bharahie Book Links'], ['Another party']];
  const ledgerValues = [['entry-1', new Date('2026-10-12'), 'Bharahie Book Links']];
  let deletedPartyRow = false;
  api.ensureLedgerSheet = () => ({ getLastRow: () => 2, getRange: () => ({ getDisplayValues: () => ledgerValues.map(row => [row[2]]) }) });
  api.ensureLedgerPartiesSheet = () => ({
    getLastRow: () => partyRows.length,
    getRange(row, column) {
      return {
        getDisplayValues: () => partyRows.map(party => [party[0]]),
        setValue(value) { partyRows[row - 2][column - 1] = value; }
      };
    },
    deleteRow() { deletedPartyRow = true; }
  });
  const result = api.deleteLedgerCustomer('Bharahie Book Links');
  assert.deepEqual(JSON.parse(JSON.stringify(result)), { deleted: false, hidden: true, preservedEntries: true, name: 'Bharahie Book Links' });
  assert.equal(partyRows[0][10], true);
  assert.equal(deletedPartyRow, false);
  assert.equal(ledgerValues.length, 1);
});

test('Manage Customers deletion succeeds even when ledger cleanup fails', () => {
  const api = createApi();
  const customerRows = [['Test Customer'], ['Keep Customer']];
  const deletedRows = [];
  api.LockService = { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) };
  api.SpreadsheetApp = { flush() {} };
  api.ensureCustomersSheet = () => ({
    getLastRow: () => customerRows.length + 1,
    getRange: () => ({ getDisplayValues: () => customerRows.map(row => [row[0]]) }),
    deleteRow(row) { deletedRows.push(row); customerRows.splice(row - 2, 1); }
  });
  api.listLedgerCustomers = () => { throw new Error('Ledger service unavailable.'); };
  const result = api.deleteCustomer('Test Customer');
  assert.equal(result.deleted, true);
  assert.deepEqual(JSON.parse(JSON.stringify(customerRows)), [['Keep Customer']]);
  assert.deepEqual(deletedRows, [2]);
});

test('ledger saves return the updated ledger and balances in the save response', () => {
  const api = createApi();
  const appended = [];
  let bookFilters, summaryFilters;
  api.Utilities = { formatDate: () => '20261012-123456', getUuid: () => 'synthetic-ledger-uuid' };
  api.Session = { getScriptTimeZone: () => 'Asia/Kolkata' };
  api.listLedgerCustomers = () => [{ name: 'Test Party' }];
  api.saveLedgerPicture_ = () => '';
  api.ensureLedgerSheet = () => ({ appendRow: row => appended.push(row) });
  api.getLedger = filters => { bookFilters = filters; return { customer: filters.customer, rows: [{ entryId: 'LED-1' }] }; };
  api.getLedgerSyncOverview_ = filters => { summaryFilters = filters; return [{ name: 'Test Party', balance: 50 }]; };
  const filters = { fromDate: '2026-10-01', toDate: '2026-10-12' };
  const result = api.saveLedgerEntry({ customer: 'Test Party', kind: 'gave', amount: 50, date: '2026-10-12' }, filters);
  assert.equal(result.entryId.startsWith('LED-'), true);
  assert.deepEqual(JSON.parse(JSON.stringify(result.ledger.rows)), [{ entryId: 'LED-1' }]);
  assert.deepEqual(JSON.parse(JSON.stringify(result.overview)), [{ name: 'Test Party', balance: 50 }]);
  assert.equal(bookFilters.customer, 'Test Party');
  assert.equal(summaryFilters, filters);
  assert.equal(appended.length, 1);
});

test('the authenticated router exposes Recycle Bin reads', () => {
  const api = createApi();
  api.listRecycleBin = () => [{ invoiceNumber: 'BOS-0001' }];
  assert.deepEqual(post(api, 'listRecycleBin').result, [{ invoiceNumber: 'BOS-0001' }]);
});

test('the authenticated router exposes spreadsheet backup selection and restore', () => {
  const api = createApi();
  api.listSpreadsheetBackups = () => [{ id: 'backup-1', name: 'Backup newest' }];
  api.previewSpreadsheetBackup = id => ({ id, missing: 2 });
  api.restoreSpreadsheetBackup = id => ({ id, mode: 'merge', restored: 2 });
  assert.deepEqual(post(api, 'listSpreadsheetBackups').result, [{ id: 'backup-1', name: 'Backup newest' }]);
  assert.deepEqual(post(api, 'previewSpreadsheetBackup', ['backup-1']).result, { id: 'backup-1', missing: 2 });
  assert.deepEqual(post(api, 'restoreSpreadsheetBackup', ['backup-1']).result, { id: 'backup-1', mode: 'merge', restored: 2 });
});

test('spreadsheet restore planner adds only missing keyed rows and retains the live copy', () => {
  const api = createApi();
  const liveRows = [
    ['Number', 'Date', 'Customer', '', '', '', '', '', '', '', '', '', '', '', '', '', 'Type'],
    ['BOS-0001', '2026-10-12', 'Current customer', '', '', '', '', '', '', '', '', '', '', '', '', '', 'Bill of Supply']
  ];
  const backupRows = [
    ['Number', 'Date', 'Customer', '', '', '', '', '', '', '', '', '', '', '', '', '', 'Type'],
    ['BOS-0001', '2026-10-11', 'Older customer', '', '', '', '', '', '', '', '', '', '', '', 'BOS-0001.pdf', 'https://drive.google.com/file/d/pdf-1/view', 'Bill of Supply'],
    ['BOS-0001', '2026-10-10', 'Duplicate saved copy', '', '', '', '', '', '', '', '', '', '', '', '', '', 'Bill of Supply'],
    ['BOS-0002', '2026-10-12', 'Missing customer', '', '', '', '', '', '', '', '', '', '', '', '', '', 'Bill of Supply']
  ];
  const makeSheet = rows => ({
    getLastRow: () => rows.length,
    getLastColumn: () => rows[0].length,
    getRange(row, column, height, width) { return { getValues: () => rows.slice(row - 1, row - 1 + height).map(values => values.slice(column - 1, column - 1 + width)) }; }
  });
  api.liveSheet = makeSheet(liveRows);
  api.backupSheet = makeSheet(backupRows);
  const plan = vm.runInContext('restoreSheetPlan_(liveSheet, backupSheet, RESTORABLE_DATA_SHEETS_[0].key)', api);
  assert.equal(plan.missing, 2);
  assert.equal(plan.enriched, 1);
  assert.equal(plan.updates.length, 2, 'blank PDF fields should be recovered from the backup');
  assert.deepEqual(JSON.parse(JSON.stringify(plan.rows.map(row => row[0]))), ['BOS-0001', 'BOS-0002']);
  assert.equal(liveRows.length, 2, 'planning must not mutate live data');
  assert.equal(liveRows[1][2], 'Current customer', 'current records are not overwritten');
});

test('the authenticated router exposes invoice delete and restore', () => {
  const api = createApi();
  api.deleteInvoice = (number, type) => ({ deleted: true, number, type });
  api.restoreInvoice = (number, type) => ({ restored: true, number, type });
  api.permanentlyDeleteInvoice = (number, type) => ({ deleted: true, permanent: true, number, type });
  assert.deepEqual(post(api, 'deleteInvoice', ['BOS-0001', 'Bill of Supply']).result,
    { deleted: true, number: 'BOS-0001', type: 'Bill of Supply' });
  assert.deepEqual(post(api, 'restoreInvoice', ['BOS-0001', 'Bill of Supply']).result,
    { restored: true, number: 'BOS-0001', type: 'Bill of Supply' });
  assert.deepEqual(post(api, 'permanentlyDeleteInvoice', ['BOS-0001', 'Bill of Supply']).result,
    { deleted: true, permanent: true, number: 'BOS-0001', type: 'Bill of Supply' });
});

test('the authenticated router exposes local invoice PDF retrieval', () => {
  const api = createApi();
  api.getInvoicePdfBase64 = (number, type) => ({ invoiceNumber: number, documentType: type, name: 'Invoice_1.pdf', base64: 'JVBERi0=' });
  assert.deepEqual(post(api, 'getInvoicePdfBase64', ['1', 'Tax Invoice']).result,
    { invoiceNumber: '1', documentType: 'Tax Invoice', name: 'Invoice_1.pdf', base64: 'JVBERi0=' });
});

test('invoice PDF lookup selects the requested document type and returns PDF bytes', () => {
  const sheetRows = [
    ['Invoice Number', 'Date', 'Customer', '', '', '', '', '', '', '', '', '', '', '', 'File', 'URL', 'Type'],
    ['1', new Date('2026-10-01'), 'Tax customer', '', '', '', '', '', '', '', '', '', 100, '', 'Tax.pdf', 'https://drive.google.com/file/d/tax-file/view', 'Tax Invoice'],
    ['1', new Date('2026-10-02'), 'Supply customer', '', '', '', '', '', '', '', '', '', 200, '', 'Supply.pdf', 'https://drive.google.com/file/d/supply-file/view', 'Bill of Supply', '', '', '', '', '', '', 'BOS-ORIGINAL-V6']
  ];
  const context = { Utilities: { base64Encode: bytes => Buffer.from(bytes).toString('base64') } };
  vm.createContext(context);
  vm.runInContext(source, context, { filename: 'mobile-api/Code.gs' });
  context.ensureInvoiceRecycleColumns_ = () => ({ getDataRange: () => ({ getValues: () => sheetRows }) });
  let requestedFile;
  context.DriveApp = { getFileById(id) { requestedFile = id; return { getBlob: () => ({ getContentType: () => 'application/pdf', getBytes: () => id === 'supply-file' ? Buffer.concat([Buffer.from('%PDF-test'), Buffer.alloc(5000)]) : Buffer.from('%PDF-test') }) }; } };
  const pdf = context.getInvoicePdfBase64('1', 'Bill of Supply');
  assert.equal(requestedFile, 'supply-file');
  assert.equal(pdf.clientName, undefined);
  assert.equal(pdf.documentType, 'Bill of Supply');
  assert.equal(pdf.name, 'Bill_of_Supply_1_Supply customer.pdf');
  assert.ok(Buffer.from(pdf.base64, 'base64').toString().startsWith('%PDF-test'));
  assert.equal(context.invoicePdfFileName_('696', 'MahaGurudev Chalk Industries', 'Tax Invoice'), 'Invoice_696_MahaGurudev Chalk Industries.pdf');
  assert.equal(context.invoicePdfFileName_('BOS-1', 'A/B Customer', 'Bill of Supply'), 'Bill_of_Supply_BOS-1_A_B Customer.pdf');
});

test('opening a saved tiny blank Bill of Supply automatically rebuilds it', () => {
  const supplyRow = ['699', new Date('2026-10-12'), 'Kumaran Stores', '', '', '', '', '', 1, 10, 10, 0, 10, '',
    'Blank.pdf', 'https://drive.google.com/file/d/blank-file/view', 'Bill of Supply', '', 0, '', '', 'Goods', '', 'BOS-ORIGINAL-V6', '[]'];
  const rows = [Array(25).fill('Header'), supplyRow];
  const writes = [];
  const sheet = {
    getDataRange: () => ({ getValues: () => rows }),
    getRange(row, col, height, width) { return { setValues(value) { writes.push({ row, col, value }); } }; }
  };
  const smallPdf = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(1058), Buffer.from('\n%%EOF')]);
  const validPdf = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.alloc(5000), Buffer.from('\n%%EOF')]);
  let rebuilt = 0, requestedFile = '';
  const context = {
    Utilities: { base64Encode: bytes => Buffer.from(bytes).toString('base64') },
    DriveApp: { getFileById(id) { requestedFile = id; return { getBlob: () => ({ getContentType: () => 'application/pdf', getBytes: () => id === 'blank-file' ? smallPdf : validPdf }) }; } }
  };
  vm.createContext(context);
  vm.runInContext(source, context, { filename: 'mobile-api/Code.gs' });
  context.ensureInvoiceRecycleColumns_ = () => sheet;
  context.createBillOfSupplyFile_ = () => { rebuilt++; return { name: 'Bill_of_Supply_699_Kumaran Stores.pdf', url: 'https://drive.google.com/file/d/repaired-file/view' }; };
  const result = context.getInvoicePdfBase64('699', 'Bill of Supply');
  assert.equal(rebuilt, 1);
  assert.equal(requestedFile, 'repaired-file');
  assert.equal(writes.length, 1);
  assert.equal(writes[0].row, 2);
  assert.equal(result.invoiceNumber, '699');
  assert.deepEqual(Buffer.from(result.base64, 'base64'), validPdf);
});

test('spreadsheet PDF export rejects tiny blank PDFs and retries incomplete output', () => {
  const blankBytes = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(1058), Buffer.from('\n%%EOF')]);
  assert.equal(blankBytes.length, 1073);
  const validBytes = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.alloc(5000), Buffer.from('\n%%EOF')]);
  let requests = 0;
  const exportUrls = [];
  const context = {
    ScriptApp: { getOAuthToken: () => 'test-token' },
    Utilities: { sleep() {} },
    UrlFetchApp: { fetch(url, options) {
      requests++;
      exportUrls.push(url);
      assert.equal(options.muteHttpExceptions, true);
      assert.match(options.headers['Cache-Control'], /no-cache/);
      const bytes = requests === 1 ? blankBytes : validBytes;
      return {
        getResponseCode: () => 200,
        getBlob: () => ({ getBytes: () => [...bytes], setName(name) { this.name = name; return this; } })
      };
    } }
  };
  vm.createContext(context);
  vm.runInContext(source, context, { filename: 'mobile-api/Code.gs' });
  const blob = context.fetchInvoicePdfBlob_('https://example.test/export', 'bill.pdf');
  assert.equal(requests, 2);
  assert.notEqual(exportUrls[0], exportUrls[1]);
  assert.match(exportUrls[0], /_pdfRetry=/);
  assert.equal(blob.name, 'bill.pdf');

  requests = 0;
  context.UrlFetchApp.fetch = () => { requests++; return { getResponseCode: () => 200,
    getBlob: () => ({ getBytes: () => [...Buffer.from('%PDF-1.4\n')], setName() { return this; } }) }; };
  assert.throws(() => context.fetchInvoicePdfBlob_('https://example.test/export', 'blank.pdf'), /blank or incomplete/i);
  assert.equal(requests, 5);
});

test('previous Bill of Supply layout versions are regenerated to the continuous-grid layout', () => {
  const supplyRow = ['474', new Date('2026-09-17'), 'FB Stationary', 'Veerannapalya Arabic College Road', '8073956008', '29ICRS9210R1Z7', 'Bengaluru', 'Karnataka', 8, 1000, 8000, 0, 8000, '', 'Old.pdf', 'https://drive.google.com/file/d/old-supply/view', 'Bill of Supply', '', 0, '', '', 'Slates', '9610', 'BOS-ORIGINAL-V4'];
  const rows = [Array(24).fill('Header'), supplyRow];
  const writes = [];
  const sheet = { getDataRange: () => ({ getValues: () => rows }), getRange(row, col, height, width) { return { setValues(value) { writes.push({ row, col, value }); } }; } };
  let rebuildCount = 0;
  const context = {
    Utilities: { base64Encode: bytes => Buffer.from(bytes).toString('base64') },
    DriveApp: { getFileById: id => ({ getBlob: () => ({ getContentType: () => 'application/pdf', getBytes: () => Buffer.concat([Buffer.from('%PDF-new'), Buffer.alloc(5000)]) }) }) }
  };
  vm.createContext(context);
  vm.runInContext(source, context, { filename: 'mobile-api/Code.gs' });
  context.ensureInvoiceRecycleColumns_ = () => sheet;
  context.createBillOfSupplyFile_ = data => { rebuildCount++; assert.equal(data.documentType, undefined); assert.equal(data.hsnSac, '9610'); return { name: 'Bill_of_Supply_474.pdf', url: 'https://drive.google.com/file/d/new-supply/view' }; };
  const pdf = context.getInvoicePdfBase64('474', 'Bill of Supply');
  assert.equal(rebuildCount, 1);
  assert.equal(pdf.documentType, 'Bill of Supply');
  assert.ok(Buffer.from(pdf.base64, 'base64').toString().startsWith('%PDF-new'));
  assert.equal(writes[0].row, 2);
  assert.equal(writes[0].col, 15);
  assert.equal(writes[0].value[0][9], 'BOS-ORIGINAL-V6');
});

test('invoice reconciliation lookup cannot cross from Bill of Supply into Tax Invoice', () => {
  const rows = [
    Array(19).fill('Header'),
    ['1', new Date('2026-10-01'), 'Tax customer', '', '', '', '', '', '', '', 100, 18, 118, '', '', '', 'Tax Invoice', 'req-tax'],
    ['1', new Date('2026-10-02'), 'Supply customer', '', '', '', '', '', '', '', 100, 0, 100, '', '', '', 'Bill of Supply', 'req-supply']
  ];
  const context = {
    SpreadsheetApp: { openById: () => ({ getSheetByName: () => ({ getDataRange: () => ({ getValues: () => rows, getDisplayValues: () => rows }) }) }) },
    Utilities: { formatDate: (_date, _zone, pattern) => pattern === 'yyyy-MM-dd' ? '2026-10-02' : '' },
    Session: { getScriptTimeZone: () => 'Asia/Kolkata' }
  };
  vm.createContext(context);
  vm.runInContext(source, context, { filename: 'mobile-api/Code.gs' });
  const result = context.getInvoice('1', 'req-tax', 'Bill of Supply');
  assert.equal(result.clientName, 'Supply customer');
  assert.equal(result.documentType, 'Bill of Supply');
  assert.equal(result.mobileRequestMatched, false);
});

test('invoice reconciliation creates a missing Bill of Supply PDF before returning its saved row', () => {
  const header = Array(25).fill('Header');
  const saved = ['BOS-42', new Date('2026-10-12'), 'Supply customer', 'Address', '123', 'GST', 'City', 'State',
    2, 50, 100, 0, 100, '', '', '', 'Bill of Supply', 'request-42', 0, '', '', 'Goods', '', '', '[{"itemName":"Goods","quantity":2,"rate":50}]'];
  const rows = [header, saved];
  const writes = [];
  const sheet = {
    getDataRange: () => ({ getValues: () => rows, getDisplayValues: () => rows }),
    getRange(row, column, height, width) {
      return {
        getValues: () => [rows[row - 1].slice(column - 1, column - 1 + width)],
        setValues(value) { writes.push({ row, column, value }); value[0].forEach((item, i) => { rows[row - 1][column - 1 + i] = item; }); },
        setValue(value) { writes.push({ row, column, value }); rows[row - 1][column - 1] = value; }
      };
    }
  };
  const context = {
    SpreadsheetApp: { openById: () => ({ getSheetByName: () => sheet }), flush() {} },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Utilities: { formatDate: () => '2026-10-12' },
    Session: { getScriptTimeZone: () => 'Asia/Kolkata' }
  };
  vm.createContext(context);
  vm.runInContext(source, context, { filename: 'mobile-api/Code.gs' });
  let generated = 0;
  context.createInvoiceFile = data => {
    generated++;
    assert.equal(data.documentType, 'Bill of Supply');
    assert.equal(data.items.length, 1);
    return { name: 'Bill_of_Supply_BOS-42.pdf', url: 'https://drive.google.com/file/d/new-bos-pdf/view' };
  };
  const result = context.getInvoice('BOS-42', 'request-42', 'Bill of Supply');
  assert.equal(generated, 1);
  assert.equal(result.fileUrl, 'https://drive.google.com/file/d/new-bos-pdf/view');
  assert.equal(result.mobileRequestMatched, true);
  assert.equal(writes[0].column, 15);
  assert.equal(rows[1][23], 'BOS-ORIGINAL-V6');
});

test('saving a Bill of Supply keeps multiple item rows, omits HSN and keeps zero GST', () => {
  const rows = [Array(25).fill('Header')];
  const dataSheet = {
    getRange(row, column) { return { getValue: () => (rows[row - 1] || [])[column - 1] || '', setValue(value) { const target = rows[row - 1] || (rows[row - 1] = []); target[column - 1] = value; }, setValues(values) { const target = rows[row - 1] || (rows[row - 1] = []); values[0].forEach((value, index) => { target[column - 1 + index] = value; }); } }; },
    getLastRow: () => rows.length,
    appendRow(row) { rows.push(row); }
  };
  let pdfInput;
  const context = {
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    SpreadsheetApp: { openById: () => ({ getSheetByName: () => dataSheet }) }
  };
  vm.createContext(context);
  vm.runInContext(source, context, { filename: 'mobile-api/Code.gs' });
  context.createInvoiceFile = data => { pdfInput = data; return { name: 'Bill_of_Supply_BOS-0002.pdf', url: 'https://drive.google.com/file/d/supply/view' }; };
  const result = context.saveInvoice({
    invoiceNumber: 'BOS-0002', documentType: 'Bill of Supply', invoiceDate: '2026-09-17',
    clientName: 'FB Stationary', hsnSac: '9610', items: [{ itemName: 'Slates', quantity: 8, rate: 1000 }, { itemName: 'Books', quantity: 2, rate: 50 }],
    gstNumber: '29ICRS9210R1Z7', _mobileRequestId: 'req-supply'
  });
  const saved = rows[1];
  assert.equal(result.documentType, 'Bill of Supply');
  assert.equal(saved[16], 'Bill of Supply');
  assert.equal(saved[17], 'req-supply');
  assert.equal(saved[22], '');
  assert.equal(saved[11], 0);
  assert.equal(saved[12], 8100);
  assert.equal(JSON.parse(saved[24]).length, 2);
  assert.equal(rows[1][23], 'BOS-ORIGINAL-V6');
  assert.equal(pdfInput.documentType, 'Bill of Supply');
  assert.equal(pdfInput.hsnSac, '');
  assert.equal(pdfInput.items.length, 2);
});

test('invoice delete is type-specific and permanently removes the matching row', () => {
  const rows = [
    ['Invoice Number', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', 'Document Type'],
    ['1', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', 'Bill of Supply'],
    ['1', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', 'Tax Invoice']
  ];
  const sheet = {
    getDataRange: () => ({ getValues: () => rows }),
    deleteRow(row) { rows.splice(row - 1, 1); },
    getRange(row) { return { setValues(values) { rows[row - 1][19] = values[0][0]; rows[row - 1][20] = values[0][1]; } }; }
  };
  const context = { LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) }, SpreadsheetApp: { flush() {} } };
  vm.createContext(context);
  vm.runInContext(source, context, { filename: 'mobile-api/Code.gs' });
  context.ensureInvoiceRecycleColumns_ = () => sheet;
  const first = context.deleteInvoice('1', 'Tax Invoice');
  assert.equal(first.deleted, true);
  assert.equal(first.permanent, true);
  assert.equal(rows.length, 2);
  assert.equal(rows[1][16], 'Bill of Supply');
  assert.equal(context.deleteInvoice('1', 'Tax Invoice').alreadyDeleted, true);
  context.deleteInvoice('1', 'Bill of Supply');
  assert.equal(rows.length, 1);
});

test('permanent invoice deletion removes the recycle row and trashes its saved PDF', () => {
  const deletedRow = Array(21).fill('');
  deletedRow[0] = 'BOS-0001';
  deletedRow[15] = 'https://drive.google.com/file/d/test-pdf-id/view';
  deletedRow[16] = 'Bill of Supply';
  deletedRow[19] = true;
  const rows = [Array(21).fill('Header'), deletedRow];
  const trashed = [];
  const context = {
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    DriveApp: { getFileById(id) { return { setTrashed(value) { trashed.push([id, value]); } }; } }
  };
  vm.createContext(context);
  vm.runInContext(source, context, { filename: 'mobile-api/Code.gs' });
  context.ensureInvoiceRecycleColumns_ = () => ({
    getLastRow: () => rows.length,
    getRange: () => ({ getValues: () => rows.slice(1) }),
    deleteRow(row) { rows.splice(row - 1, 1); }
  });
  const result = context.permanentlyDeleteInvoice('BOS-0001', 'Bill of Supply');
  assert.equal(result.deleted, true);
  assert.equal(result.permanent, true);
  assert.equal(result.invoiceNumber, 'BOS-0001');
  assert.equal(result.documentType, 'Bill of Supply');
  assert.deepEqual(trashed, [['test-pdf-id', true]]);
  assert.equal(rows.length, 1);
});

test('saving a Sales Bill automatically writes the matching You gave ledger entry', () => {
  const billRows = [], ledgerRows = [];
  const bills = { getLastRow: () => billRows.length + 1, appendRow(row) { billRows.push(row); } };
  const ledger = { getLastRow: () => ledgerRows.length + 1, appendRow(row) { ledgerRows.push(row); } };
  const context = {
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Utilities: { getUuid: () => 'test-bill-id' }
  };
  vm.createContext(context);
  vm.runInContext(source, context, { filename: 'mobile-api/Code.gs' });
  // This legacy fixture has no allocated payment rows; payment guards have full-engine coverage in test-bill-payments.cjs.
  context.billPaymentRows_=()=>[];
  context.isLedgerStandalone_=()=>false;
  context.Session={getScriptTimeZone:()=>'Asia/Kolkata'};context.Utilities={...(context.Utilities||{}),formatDate:date=>date.toISOString().slice(0,10)};context.ensureBillsSheet_ = () => bills;
  context.getCustomers = () => [{ name: 'Test Party', cellNo: '9000000000', address: '', gstNumber: '', city: '', state: '' }];
  context.listLedgerCustomers = () => [{ name: 'Test Party' }];
  context.ensureLedgerSheet = () => ledger;
  context.saveLedgerPicture_ = () => 'https://drive.google.com/file/d/test-jpg/view';
  const result = context.saveBill({
    billId: 'BILL-test-bill-id', billNumber: 'SB-0001', date: '2026-10-09', party: 'Test Party',
    items: [{ itemName: 'Slate', itemQuantity: 2, itemPcs: 3, itemPrice: 50 }],
    transportLess: 10, pictureData: 'data:image/jpeg;base64,/9j/4AAQ'
  });
  assert.equal(result.billId, 'BILL-test-bill-id');
  assert.equal(ledgerRows.length, 1);
  assert.equal(ledgerRows[0][0], 'BILL-test-bill-id');
  assert.equal(ledgerRows[0][2], 'Test Party');
  assert.equal(ledgerRows[0][4], 290);
  assert.equal(ledgerRows[0][6], 'SB-0001');
  assert.equal(ledgerRows[0][8], 'Bill');
  assert.equal(ledgerRows[0][9], 'https://drive.google.com/file/d/test-jpg/view');
  assert.equal(billRows[0][13], 'BILL-test-bill-id');
  assert.equal(result.ledgerSync.parties[0].name, 'Test Party');
  assert.equal(result.ledgerSync.overview[0].balance, 290);
  assert.equal(result.ledgerSync.overview[0].active, true);
});

test('editing a Sales Bill updates the same bill, ledger entry and attached JPG', () => {
  const id = 'BILL-existing-1';
  const billRows = [[id, 'SB-0001', new Date('2026-10-09'), 'Test Party', 300, new Date('2026-10-09'), 'Slate', 2, 3, 10, 290, 50, '[{"itemName":"Slate","itemQuantity":2,"itemPcs":3,"itemPrice":50}]', id]];
  const ledgerRows = [[id, new Date('2026-10-09'), 'Test Party', 'Old details', 290, 0, 'SB-0001', new Date('2026-10-09'), 'Bill', 'https://drive.google.com/file/d/old-jpg/view']];
  function mockSheet(rows, width) {
    return {
      getLastRow: () => rows.length + 1,
      getRange(row, column, height, columns) {
        return {
          getValues: () => rows.slice(row - 2, row - 2 + height).map(value => value.slice(column - 1, column - 1 + columns)),
          setValues(values) { values.forEach((value, offset) => { rows[row - 2 + offset] = [...value]; }); }
        };
      },
      appendRow(row) { rows.push([...row]); }
    };
  }
  const bills = mockSheet(billRows, 14), ledger = mockSheet(ledgerRows, 10);
  const context = {
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Utilities: { getUuid: () => 'unused-id' }
  };
  vm.createContext(context);
  vm.runInContext(source, context, { filename: 'mobile-api/Code.gs' });
  // This legacy fixture has no allocated payment rows; payment guards have full-engine coverage in test-bill-payments.cjs.
  context.billPaymentRows_=()=>[];
  context.isLedgerStandalone_=()=>false;
  context.Session={getScriptTimeZone:()=>'Asia/Kolkata'};context.Utilities={...(context.Utilities||{}),formatDate:date=>date.toISOString().slice(0,10)};context.ensureBillsSheet_ = () => bills;
  context.getCustomers = () => [{ name: 'Test Party', cellNo: '9000000000', address: '', gstNumber: '', city: '', state: '' }];
  context.listLedgerCustomers = () => [{ name: 'Test Party' }];
  context.ensureLedgerSheet = () => ledger;
  context.saveLedgerPicture_ = form => 'https://drive.google.com/file/d/' + form.pictureData + '/view';
  const result = context.saveBill({
    billId: id, billNumber: 'SB-0001', date: '2026-10-12', party: 'Test Party',
    items: [{ itemName: 'Updated slate', itemQuantity: 4, itemPcs: 2, itemPrice: 75 }],
    transportLess: 20, pictureData: 'updated-jpg'
  });
  assert.equal(result.updated, true);
  assert.equal(billRows.length, 1);
  assert.equal(ledgerRows.length, 1);
  assert.equal(billRows[0][0], id);
  assert.equal(billRows[0][4], 600);
  assert.equal(JSON.parse(billRows[0][12])[0].itemName, 'Updated slate');
  assert.equal(ledgerRows[0][0], id);
  assert.equal(ledgerRows[0][4], 580);
  assert.match(ledgerRows[0][3], /Updated slate/);
  assert.equal(ledgerRows[0][9], 'https://drive.google.com/file/d/updated-jpg/view');
  assert.equal(result.ledgerSync.overview[0].balance, 580);
});

test('Bill of Supply keeps its separate layout, full-width seller cells, and original template grid borders', () => {
  const values = [], ranges = [], borders = [], merges = [], numberFormats = [];
  const sheet = {
    getRange(...coordinates) {
      const address = coordinates.join(',');
      ranges.push(address);
      let proxy;
      const range = {
        merge() { merges.push(address); return proxy; }, setNumberFormat(format) { numberFormats.push([address, format]); return proxy; }, setValue(value) { values.push([address, value]); return proxy; },
        setValues(value) { values.push([address, value]); return proxy; },
        setBorder(...args) { borders.push([address, args]); return proxy; }
      };
      proxy = new Proxy(range, { get(target, key) { if (key in target) return target[key]; return () => proxy; } });
      return proxy;
    },
    getSheetId: () => 12, setName() {}, setColumnWidth() {}, setHiddenGridlines() {}, setRowHeight() {}
  };
  let createdSpreadsheet = false, copiedTaxTemplate = false;
  const temp = { getId: () => 'temporary-bos-sheet-id', getSheets: () => [sheet] };
  const context = {
    DriveApp: {
      getFolderById: () => ({ createFile: () => ({ getId: () => 'saved-bos-pdf-id' }) }),
      getFileById: id => ({ makeCopy: () => { copiedTaxTemplate = id === 'template-id'; return { getId: () => 'temporary-sheet-id' }; }, setTrashed() {} })
    },
    SpreadsheetApp: { create: () => { createdSpreadsheet = true; return temp; }, flush() {}, BorderStyle: { SOLID: 'SOLID' } },
    UrlFetchApp: { fetch: () => ({ getResponseCode: () => 200, getBlob: () => ({
      getBytes: () => [...Buffer.concat([Buffer.from('%PDF-1.4\n1 0 obj << /Type /Page >>\n'), Buffer.alloc(5000), Buffer.from('\n%%EOF')])],
      setName() { return this; }
    }) }) },
    ScriptApp: { getOAuthToken: () => 'test-token' },
    Utilities: { formatDate: () => '17-Sep-26', sleep() {} }, Session: { getScriptTimeZone: () => 'Asia/Kolkata' }
  };
  vm.createContext(context);
  vm.runInContext(source, context, { filename: 'mobile-api/Code.gs' });
  context.getSettings = () => ({});
  context.convertNumberToWords = () => 'Eight Thousand Only';
  context.invoicePdfFileName_ = () => 'Bill_of_Supply_474.pdf';
  const file = context.createInvoiceFile({ invoiceNumber: '474', clientName: 'FB Stationary', invoiceDate: new Date('2026-09-17'), quantity: 8, rate: 1000, amount: 8000, totalValue: 8000, itemName: 'Slates', hsnSac: '9610', documentType: 'Bill of Supply' });
  assert.equal(createdSpreadsheet, true);
  assert.equal(copiedTaxTemplate, false);
  assert.ok(values.some(([cell, value]) => cell === 'A1:H1' && value === 'BILL OF SUPPLY'));
  assert.ok(values.some(([cell, value]) => cell === 'A18:H26' && value[0][1] === 'Slates'));
  assert.ok(values.some(([cell, value]) => cell === 'A30:H30' && value === 'WRITING SLATES ARE EXEMPTED UNDER GST HSN Code 9610, 9609'));
  assert.ok(values.some(([cell, value]) => cell === 'A33:C34' && value.includes('bill of supply')));
  assert.ok(values.some(([cell, value]) => cell === 'A11:C11' && value === 'FB STATIONARY'));
  assert.ok(values.some(([cell, value]) => cell === 'D33' && value === 'Bank Name :'));
  assert.ok(['A5:C5','A6:C6','A7:C7','A9:C9'].every(cell => merges.includes(cell)));
  assert.ok(numberFormats.some(([cell, format]) => cell === 'E34:H34' && format === '@'));
  assert.ok(values.some(([cell, value]) => cell === 'E34:H34' && value === '4820135000002940'));
  assert.ok(borders.some(([cell, args]) => cell === 'A1:H40' && args.slice(0, 6).every(side => side === false)));
  assert.ok([0,1,2,3].every(side => borders.some(([cell, args]) => cell === 'A17:H17' && args[side])));
  assert.ok(borders.some(([cell, args]) => cell === 'A18:H26' && args.slice(0, 6).every((side, i) => side === [false, true, false, true, true, false][i])));
  assert.ok(borders.some(([cell, args]) => cell === 'A17:H17' && args[4] === true && args[5] === false));
  assert.ok(borders.some(([cell, args]) => cell === 'A27:H27' && args[4] === true && args[5] === false));
  assert.ok([1,2,3].every(side => borders.some(([cell, args]) => cell === 'A29:H29' && args[side])));
  for (const section of ['A1:H2','A3:C10','A11:C16','D5:E7','F5:H7','A32:C35','D32:H35','A37:D39','E37:H39']) {
    assert.ok(borders.some(([cell,args]) => cell === section && args.slice(0,4).every(Boolean)), section + ' must have an uninterrupted outline');
  }
  assert.ok(values.some(([cell,value]) => cell === 'E34:H34' && value === "'4820135000002940"));
  assert.equal(file.name, 'Bill_of_Supply_474.pdf');
  assert.ok(ranges.includes('A1:H40'));
});

test('GST dashboard report totals include both document types and calculate tax only on tax invoices', () => {
  const context = {
    Utilities: { formatDate: (date, _zone, pattern) => pattern === 'yyyy-MM' ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}` : '' },
    Session: { getScriptTimeZone: () => 'Asia/Kolkata' }
  };
  vm.createContext(context);
  vm.runInContext(source, context, { filename: 'mobile-api/Code.gs' });
  context.listInvoices = () => [
    { documentType: 'Tax Invoice', date: '2026-10-03', amount: 1000, tax18: 180, totalValue: 1180, gstNumber: '37TEST' },
    { documentType: 'Bill of Supply', date: '2026-10-05', amount: 500, tax18: 0, totalValue: 500, gstNumber: '' }
  ];
  const result = context.getDashboard({ fromDate: '2026-10-01', toDate: '2026-10-31' });
  assert.equal(result.summary.count, 2);
  assert.equal(result.summary.taxInvoiceCount, 1);
  assert.equal(result.summary.billOfSupplyCount, 1);
  assert.equal(result.summary.total, 1680);
  assert.equal(result.summary.cgst, 90);
  assert.equal(result.summary.sgst, 90);
  assert.equal(result.months[0].month, '2026-10');
});

test('unknown operations and invalid tokens are rejected', () => {
  const api = createApi();
  assert.match(post(api, 'toString').error, /operation is not available/i);
  assert.match(post(api, 'listRecycleBin', [], 'bad-token').error, /could not be verified/i);
});

test('Google JWT signature and account claims are verified', () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwk = publicKey.export({ format: 'jwk' });
  Object.assign(jwk, { kid: 'test-key', kty: 'RSA', alg: 'RS256' });
  const claims = {
    aud: 'expected-client', iss: 'https://accounts.google.com', exp: Math.floor(Date.now() / 1000) + 300,
    iat: Math.floor(Date.now() / 1000), email_verified: true, email: 'owner@example.com'
  };
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  const input = `${encode({ alg: 'RS256', kid: jwk.kid })}.${encode(claims)}`;
  const token = `${input}.${crypto.sign('RSA-SHA256', Buffer.from(input), privateKey).toString('base64url')}`;
  const cache = new Map();
  const context = {
    BigInt,
    Date,
    Math,
    JSON,
    Object,
    String,
    Array,
    PropertiesService: { getScriptProperties: () => ({ getProperty: key => ({ MOBILE_WEB_CLIENT_ID: 'expected-client', MOBILE_ALLOWED_EMAIL: 'owner@example.com' })[key] }) },
    CacheService: { getScriptCache: () => ({ get: key => cache.get(key) || null, put: (key, value) => cache.set(key, value) }) },
    UrlFetchApp: { fetch: () => ({ getResponseCode: () => 200, getContentText: () => JSON.stringify({ keys: [jwk] }) }) },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'SHA-256' }, Charset: { UTF_8: 'utf8' },
      base64DecodeWebSafe: value => [...Buffer.from(value, 'base64url')],
      newBlob: bytes => ({ getDataAsString: () => Buffer.from(bytes).toString('utf8') }),
      computeDigest: (_algorithm, value) => [...crypto.createHash('sha256').update(value).digest()].map(byte => byte > 127 ? byte - 256 : byte)
    }
  };
  vm.createContext(context);
  vm.runInContext(source, context, { filename: 'mobile-api/Code.gs' });
  assert.equal(context.verifyMobileIdToken_(token).email, 'owner@example.com');
  const sign=value=>{const input=encode({alg:'RS256',kid:jwk.kid})+'.'+encode(value);return input+'.'+crypto.sign('RSA-SHA256',Buffer.from(input),privateKey).toString('base64url');};
  assert.equal(context.verifyMobileIdToken_(sign({...claims,email:'other@example.com'})).email,'other@example.com');
  assert.throws(()=>context.verifyMobileIdToken_(sign({...claims,email:'other@example.com',email_verified:false})),/Verify this email/);
  const parts = token.split('.');
  const badSignature = `${parts[0]}.${parts[1]}.${(parts[2][0] === 'A' ? 'B' : 'A') + parts[2].slice(1)}`;
  const wrongAudience = `${encode({ alg: 'RS256', kid: jwk.kid })}.${encode({ ...claims, aud: 'other-client' })}`;
  const invalidToken = `${wrongAudience}.${crypto.sign('RSA-SHA256', Buffer.from(wrongAudience), privateKey).toString('base64url')}`;
  assert.throws(() => context.verifyMobileIdToken_(badSignature), /could not be verified/i);
  assert.throws(() => context.verifyMobileIdToken_(invalidToken), /could not be verified/i);
});

test('Empty Bin removes only recycled records and is safe to retry',()=>{
 const make=(deleted)=>{const row=Array(21).fill('');row[19]=deleted;return row;};const rows=[make(true),make(false),make('true')];
 const context={LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})}};vm.createContext(context);vm.runInContext(source,context);
 context.ensureInvoiceRecycleColumns_=()=>({getLastRow:()=>rows.length+1,getRange:()=>({getValues:()=>rows.slice()}),deleteRow:index=>rows.splice(index-2,1)});
 assert.equal(context.emptyRecycleBin().deleted,2);assert.equal(rows.length,1);assert.equal(rows[0][19],false);assert.equal(context.emptyRecycleBin().deleted,0);
});

function tenantTestContext(){
 const values={MOBILE_ALLOWED_EMAIL:'owner@example.com'},created=[];
 const props={getProperty:key=>values[key]||null,getProperties:()=>({...values}),setProperty:(key,value)=>values[key]=value,setProperties:entries=>Object.assign(values,entries)};
 function sheet(name){return {getName:()=>name,setName(value){name=value;return this;},getLastColumn:()=>26,getRange:()=>({clearContent(){},getValues:()=>[Array(26).fill('header')],setValues(){}}),getDataRange:()=>({getValues:()=>[['SVS SLATES & ENAMEL TRADERS','Safe label']]}),copyTo(ss){const copy=sheet('copy');ss.sheets.push(copy);return copy;}};}
 const master={getSheetByName:name=>sheet(name)},files={},folders={};
 const context={ContentService:{MimeType:{JSON:'application/json'},createTextOutput:text=>({text,setMimeType(){return this;}})},PropertiesService:{getScriptProperties:()=>props},LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},Utilities:{DigestAlgorithm:{SHA_256:'SHA-256'},computeDigest:(_,value)=>[...crypto.createHash('sha256').update(value).digest()]},SpreadsheetApp:{openById:id=>id==='1nDq-wLGH-6ptl3YPT7YH7xpFLaASrmv76TvOZ31YIqE'?master:files[id].ss,create:()=>{const id='sheet-'+created.length,ss={sheets:[sheet('Sheet1')],getId:()=>id,getSheets(){return this.sheets;}};files[id]={ss,moveTo(folder){this.folder=folder.getId();},setTrashed(){this.trashed=true;}};created.push(id);return ss;}},DriveApp:{createFolder:()=>{const id='folder-'+created.length;return folders[id]={getId:()=>id,setTrashed(){this.trashed=true;}};},getFileById:id=>files[id]}};
 vm.createContext(context);vm.runInContext(source,context);return {context,values,created,props};
}
test('New accounts get blank independent workspaces and primary account keeps its original data',()=>{
 const {context:c,created}=tenantTestContext(),a=c.resolveMobileTenant_({email:'a@example.com'}),b=c.resolveMobileTenant_({email:'b@example.com'}),owner=c.resolveMobileTenant_({email:'owner@example.com'});
 assert.notEqual(a.spreadsheetId,b.spreadsheetId);assert.notEqual(a.folderId,b.folderId);assert.equal(owner.legacy,true);assert.equal(owner.spreadsheetId,'1nDq-wLGH-6ptl3YPT7YH7xpFLaASrmv76TvOZ31YIqE');assert.equal(created.length,2);assert.equal(c.resolveMobileTenant_({email:'A@example.com'}).spreadsheetId,a.spreadsheetId);assert.equal(created.length,2);
 c.a=a;c.b=b;vm.runInContext('mobileTenant_=a;saveSettings({businessName:"Business A"});mobileTenant_=b;',c);assert.equal(c.getSettings().businessName,'Your business');c.saveSettings({businessName:'Business B'});vm.runInContext('mobileTenant_=a;',c);assert.equal(c.getSettings().businessName,'Business A');assert.equal(c.tenantSpreadsheetId_(),a.spreadsheetId);
});
test('Admin directory is restricted and reports actual verified signed-in identities',()=>{
 const {context:c}=tenantTestContext();c.a=c.resolveMobileTenant_({email:'a@example.com'});c.owner=c.resolveMobileTenant_({email:'owner@example.com'});vm.runInContext('mobileTenant_=a;recordMobileSignIn_();',c);assert.equal(c.getAccountInfo().email,'a@example.com');assert.throws(()=>c.getAdminUsers(),/Only the app administrator/);vm.runInContext('mobileTenant_=owner;recordMobileSignIn_();',c);assert.deepEqual(JSON.parse(JSON.stringify(c.getAdminUsers().map(u=>u.email).sort())),['a@example.com','owner@example.com']);assert.equal(c.getAccountInfo().isAdmin,true);
});
test('Router rejects outdated other-account clients and clears account context after every request',()=>{
 const {context:c}=tenantTestContext();c.verifyMobileIdToken_=()=>({email:'a@example.com'});
 const invoke=(version,args=[])=>JSON.parse(c.doPost({postData:{contents:JSON.stringify({idToken:'verified',method:'getSettings',args,workspaceVersion:version})}}).text);
 assert.match(invoke(undefined).error,/Update LedgerLoop/);assert.equal(invoke(1,[{email:'owner@example.com',spreadsheetId:'master'}]).result.businessName,'Your business');assert.equal(vm.runInContext('mobileTenant_',c),null);
});

test('Admin blocks and reallows accounts without deleting their records',()=>{
 const {context:c,created}=tenantTestContext();c.user=c.resolveMobileTenant_({email:'a@example.com'});c.owner=c.resolveMobileTenant_({email:'owner@example.com'});vm.runInContext('mobileTenant_=user;recordMobileSignIn_();',c);assert.throws(()=>c.setAppUserAccess('owner@example.com',false),/Only the app administrator/);vm.runInContext('mobileTenant_=owner;',c);assert.throws(()=>c.setAppUserAccess('owner@example.com',false),/cannot be blocked/);c.setAppUserAccess('a@example.com',false);assert.throws(()=>c.resolveMobileTenant_({email:'a@example.com'}),/blocked/);c.setAppUserAccess('a@example.com',true);assert.equal(c.resolveMobileTenant_({email:'a@example.com'}).spreadsheetId,c.user.spreadsheetId);assert.equal(created.length,1);
});

test('Firebase cutover rejects old data clients without modifying account records',()=>{const api=createApi();api.PropertiesService={getScriptProperties:()=>({getProperty:key=>key==='MOBILE_ALLOWED_EMAIL'?'owner@example.com':key==='firebaseActive:test-owner'?'true':null,setProperty(){}})};let called=false;api.getCustomers=()=>{called=true;return [];};const response=post(api,'getCustomers');assert.match(response.error,/4.55/);assert.equal(called,false);const allowed=JSON.parse(api.doPost({postData:{contents:JSON.stringify({idToken:'verified-test-token',method:'getCustomers',args:[],dataBackend:'firestore'})}}).text);assert.equal(allowed.ok,true);});
test('Untrusted export strings cannot become spreadsheet formulas',()=>{const api=createApi();assert.equal(api.safeFirestoreCell_('=IMPORTXML("https://example.test","//x")').charAt(0),"'");assert.equal(api.safeFirestoreCell_('+123'),"'+123");assert.equal(api.safeFirestoreCell_(-5),-5);});

test('Firebase cutover rejects old data clients without modifying account records',()=>{const api=createApi();api.PropertiesService={getScriptProperties:()=>({getProperty:key=>key==='MOBILE_ALLOWED_EMAIL'?'owner@example.com':key==='firebaseActive:test-owner'?'true':null,setProperty(){}})};let called=false;api.getCustomers=()=>{called=true;return [];};const response=post(api,'getCustomers');assert.match(response.error,/4.55/);assert.equal(called,false);const allowed=JSON.parse(api.doPost({postData:{contents:JSON.stringify({idToken:'verified-test-token',method:'getCustomers',args:[],dataBackend:'firestore'})}}).text);assert.equal(allowed.ok,true);});
test('Untrusted export strings cannot become spreadsheet formulas',()=>{const api=createApi();assert.equal(api.safeFirestoreCell_('=IMPORTXML("https://example.test","//x")').charAt(0),"'");assert.equal(api.safeFirestoreCell_('+123'),"'+123");assert.equal(api.safeFirestoreCell_(-5),-5);});

test('Firestore pictures reject foreign account folders and unsupported content',()=>{
 const api=createApi(),iterator=values=>({hasNext:()=>values.length>0,next:()=>values.shift()});
 api.getTargetFolder_=()=>({getId:()=> 'synthetic-own-folder'});api.Utilities={base64Encode:()=> 'SYNTHETIC'};
 const file=(folder,mime)=>({getParents:()=>iterator([{getId:()=>folder,getParents:()=>iterator([])}]),getBlob:()=>({getContentType:()=>mime,getBytes:()=>[1,2,3]})});
 api.DriveApp={getFileById:()=>file('synthetic-own-folder','image/jpeg')};assert.equal(api.getFirestorePicture('https://drive.google.com/file/d/synthetic/view'),'data:image/jpeg;base64,SYNTHETIC');
 api.DriveApp={getFileById:()=>file('synthetic-foreign-folder','image/jpeg')};assert.throws(()=>api.getFirestorePicture('https://drive.google.com/file/d/synthetic/view'),/does not belong/);
 api.DriveApp={getFileById:()=>file('synthetic-own-folder','text/html')};assert.throws(()=>api.getFirestorePicture('https://drive.google.com/file/d/synthetic/view'),/Unsupported picture/);
 assert.throws(()=>api.getFirestorePicture('https://example.invalid/synthetic'),/Invalid picture/);
});
test('Firestore backup validation rejects missing and unexpected tables',()=>{
 const api=createApi(),snapshot=Object.fromEntries(['InvoiceData','Customers','Ledger','Ledger Parties','Bills','Settings'].map(name=>[name,[]]));
 assert.ok(api.validateFirestoreTables_(snapshot));assert.throws(()=>api.validateFirestoreTables_({...snapshot,Foreign:[]}),/Invalid snapshot tables/);
 delete snapshot.Bills;assert.throws(()=>api.validateFirestoreTables_(snapshot),/Missing snapshot table/);
});

test('Tax rendering copies only the template, preserves locale/timezone, and cleans temporary workbooks',()=>{
 const api=createApi(),writes=[],deleted=[],trashed=[],events=[];let fail=false;
 const sheet={setName(name){assert.equal(name,'InvoiceTemplate');return this;},getRange(range){return {setValue(value){writes.push([range,value]);}};},getSheetId:()=>123};
 const blank={id:'blank'},temp={getId:()=> 'synthetic-temp',getSheets:()=>[blank],deleteSheet(value){deleted.push(value)},setSpreadsheetTimeZone(value){assert.equal(value,'Asia/Calcutta');events.push('timezone')},setSpreadsheetLocale(value){assert.equal(value,'en_US');events.push('locale')}};
 const template={copyTo(target){assert.equal(target,temp);events.push('copy-template');return sheet}};
 api.SpreadsheetApp={openById:()=>({getSheetByName:name=>{assert.equal(name,'InvoiceTemplate');return template},getSpreadsheetTimeZone:()=> 'Asia/Calcutta',getSpreadsheetLocale:()=> 'en_US'}),create:()=>temp,flush(){}};
 api.DriveApp={getFileById:id=>({setTrashed(value){trashed.push([id,value]);},makeCopy(){throw Error('Full workbook copy must not be used')}})};
 api.getTargetFolder_=()=>({createFile:()=>({getId:()=> 'synthetic-pdf'})});api.getSettings=()=>({});api.fetchInvoicePdfBlob_=()=>{if(fail)throw Error('Renderer failed');return {getBytes:()=>[1,2,3]}};api.Utilities={base64Encode:()=> 'SYNTHETIC'};
 const input={invoiceNumber:123,invoiceDate:'2026-10-16',clientName:'Synthetic Customer',quantity:1,rate:100,totalValue:118,tax18:18,documentType:'Tax Invoice',includePdf:true};
 const result=api.createInvoiceFile(input);assert.equal(result.pdf.base64,'SYNTHETIC');assert.deepEqual(events,['timezone','locale','copy-template']);assert.deepEqual(deleted,[blank]);assert.deepEqual(trashed,[['synthetic-temp',true]]);
 assert.ok(!writes.some(([range])=>['H18','H25','H28'].includes(range)),'Calculated cells must remain formulas');
 fail=true;assert.throws(()=>api.createInvoiceFile(input),/Renderer failed/);assert.equal(trashed.length,2,'Temporary workbook cleaned after export failure');
});
test('Inline PDF response is bounded and optional encoding failure does not lose the saved invoice',()=>{
 const api=createApi();api.Utilities={base64Encode:()=> 'PDF'};assert.equal(api.inlineInvoicePdf_({getBytes:()=>[1,2]},'Synthetic.pdf').base64,'PDF');
 assert.equal(api.inlineInvoicePdf_({getBytes:()=>({length:1500001})},'Synthetic.pdf'),null);assert.equal(api.inlineInvoicePdf_({getBytes(){throw Error('Unavailable')}},'Synthetic.pdf'),null);
});

test('Firestore permanent deletion can clean a stale active archive only with its matching identity',()=>{
 const api=createApi(),row=Array(21).fill(''),rows=[row];row[0]='694';row[15]='https://drive.google.com/file/d/synthetic/view';row[16]='Tax Invoice';row[17]='request-original';row[19]=false;let files=0;
 api.ensureInvoiceRecycleColumns_=()=>({getLastRow:()=>rows.length+1,getRange:()=>({getValues:()=>rows}),deleteRow:i=>rows.splice(i-2,1)});api.DriveApp={getFileById:()=>({setTrashed(){files++}})};
 assert.throws(()=>api.permanentlyDeleteInvoice('694','Tax Invoice'),/not recycled/);
 assert.throws(()=>api.permanentlyDeleteInvoice('694','Tax Invoice',{firebaseDelete:true,expectedRequestId:'different'}),/not recycled/);assert.equal(files,0);
 const result=api.permanentlyDeleteInvoice('694','Tax Invoice',{firebaseDelete:true,expectedRequestId:'request-original'});assert.equal(result.archiveChecked,true);assert.equal(rows.length,0);assert.equal(files,1);
 assert.equal(api.permanentlyDeleteInvoice('694','Tax Invoice',{firebaseDelete:true,expectedRequestId:'request-original'}).alreadyDeleted,true);
});
test('Permanent archive deletion cannot cross document types or remove a replacement invoice',()=>{
 const api=createApi(),row=Array(21).fill(''),rows=[row];row[0]='694';row[15]='https://drive.google.com/file/d/replacement/view';row[16]='Bill of Supply';row[17]='replacement';row[19]=true;
 api.ensureInvoiceRecycleColumns_=()=>({getLastRow:()=>2,getRange:()=>({getValues:()=>rows}),deleteRow(){throw Error('Unexpected removal')}});
 assert.equal(api.permanentlyDeleteInvoice('694','Tax Invoice',{firebaseDelete:true,expectedRequestId:'old'}).alreadyDeleted,true);
 assert.throws(()=>api.permanentlyDeleteInvoice('694','Bill of Supply',{firebaseDelete:true,expectedRequestId:'old',expectedFileUrl:'https://drive.google.com/file/d/old/view'}),/has changed/);
});

test('Restoring an already active archive row is safe to retry',()=>{const api=createApi(),row=Array(21).fill('');row[0]='694';row[16]='Tax Invoice';row[19]=false;api.ensureInvoiceRecycleColumns_=()=>({getRange:()=>({getValues:()=>[row]}),getLastRow:()=>2});assert.equal(api.restoreInvoice('694','Tax Invoice').alreadyRestored,true);});
test('Legacy Empty Bin preserves failed PDF references for retry',()=>{const api=createApi(),row=Array(21).fill('');row[0]='694';row[16]='Tax Invoice';row[19]=true;row[15]='https://drive.google.com/file/d/synthetic/view';let deleted=0;api.DriveApp={getFileById(){throw Error('Unavailable')}};api.ensureInvoiceRecycleColumns_=()=>({getLastRow:()=>2,getRange:()=>({getValues:()=>[row]}),deleteRow(){deleted++}});const result=api.emptyRecycleBin();assert.equal(result.fileCleanupPending,true);assert.equal(deleted,0);});
