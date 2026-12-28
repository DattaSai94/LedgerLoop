(function(root){
'use strict';
let tables={},dirty=new Set(),settings={},invoiceArchiveUrl="";
const DATE_COLUMNS={InvoiceData:[1,20],Ledger:[1,7],Bills:[2,5],'Ledger Parties':[3]};
function dateValue(value){if(value instanceof Date)return value;if(typeof value==='number'&&value>20000)return new Date(Math.round((value-25569)*86400000)-19800000);if(typeof value==='string'&&/^\d{4}-\d{2}-\d{2}/.test(value))return new Date(value);return value;}
function rowsFor(name){if(!tables[name])tables[name]=[];return tables[name];}
function range(name,row,col,height=1,width=1){const rows=rowsFor(name);return {getValues(){return Array.from({length:height},(_,r)=>Array.from({length:width},(_,c)=>{const v=rows[row+r-1]?.[col+c-1]??'';return DATE_COLUMNS[name]?.includes(col+c-1)?dateValue(v):v;}));},getDisplayValues(){return this.getValues().map(row=>row.map(v=>v instanceof Date?Utilities.formatDate(v,'Asia/Kolkata','yyyy-MM-dd'):String(v??'')));},getValue(){return this.getValues()[0][0];},getDisplayValue(){return this.getDisplayValues()[0][0];},setValues(values){for(let r=0;r<height;r++){while(rows.length<row+r)rows.push([]);for(let c=0;c<width;c++){const next=values[r]?.[c]??'';while(rows[row+r-1].length<col+c-1)rows[row+r-1].push('');if(JSON.stringify(rows[row+r-1][col+c-1]??'')!==JSON.stringify(next))dirty.add(name);rows[row+r-1][col+c-1]=next;}}return this;},setValue(value){return this.setValues(Array.from({length:height},()=>Array(width).fill(value)));},setFontWeight(){return this;},setNumberFormat(){return this;}};}
function sheet(name){return {getName:()=>name,getLastRow:()=>rowsFor(name).length,getLastColumn:()=>Math.max(1,...rowsFor(name).map(r=>r.length)),getRange:(...args)=>range(name,...args),getDataRange:()=>range(name,1,1,Math.max(1,rowsFor(name).length),Math.max(1,...rowsFor(name).map(r=>r.length))),appendRow(row){rowsFor(name).push(row);dirty.add(name);},deleteRow(row){rowsFor(name).splice(row-1,1);dirty.add(name);},setFrozenRows(){}};}
const SpreadsheetApp={openById:()=>({getSheetByName:name=>tables[name]?sheet(name):null,insertSheet:name=>{tables[name]=[];dirty.add(name);return sheet(name);}}),flush(){}};
const LockService={getScriptLock:()=>({waitLock(){},releaseLock(){},hasLock:()=>true})};
const Session={getScriptTimeZone:()=> 'Asia/Kolkata',getActiveUser:()=>({getEmail:()=>''}),getEffectiveUser:()=>({getEmail:()=>''})};
const PropertiesService={getScriptProperties:()=>({getProperties:()=>({...settings}),getProperty:key=>settings[key]||null,setProperties(values){Object.assign(settings,values);dirty.add('Settings');},deleteProperty(key){if(Object.prototype.hasOwnProperty.call(settings,key)){delete settings[key];dirty.add('Settings');}}})};
const Utilities={getUuid:()=>root.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2),formatDate(value,zone,format){const date=dateValue(value);if(!(date instanceof Date)||isNaN(date.getTime()))return '';const iso=new Date(date.getTime()+19800000).toISOString();if(format==='yyyy-MM-dd')return iso.slice(0,10);if(format==='yyyy-MM')return iso.slice(0,7);return iso.replace(/[-:TZ.]/g,'').slice(0,14);}};
const DriveApp={getFileById:()=>({setTrashed(){}})};
const MASTER_TEMPLATE_ID="local-firestore", INVOICE_DATA_SHEET_NAME="InvoiceData"; const C={invoiceNumber:1,invoiceDate:2,clientName:3,clientAddress1:4,cellNo:5,gstNumber:6,city:7,state:8,quantity:9,rate:10,amount:11,tax18:12,totalValue:13,transport:14,fileName:15,fileUrl:16,documentType:17,nonTaxableAmount:19,itemName:22,hsnSac:23,itemsJson:25};let mobileTenant_=null;function tenantSpreadsheetId_(){return MASTER_TEMPLATE_ID;}function tenantProperties_(){return PropertiesService.getScriptProperties();}function createInvoiceFile(data){return {name:invoicePdfFileName_(data.invoiceNumber,data.clientName,data.documentType),url:invoiceArchiveUrl,previewUrl:"",downloadUrl:"",pdf:null};}function saveLedgerPicture_(form){return form._uploadedPictureUrl||"";}const RESTORABLE_DATA_SHEETS_=[{name:"InvoiceData",key:r=>[String(r[16]||"Tax Invoice").toLowerCase(),String(r[0]||"").toLowerCase()]},...[["Customers",0],["Ledger Parties",0],["Ledger",0],["Bills",0]].map(([name,col])=>({name,key:r=>[String(r[col]||"").toLowerCase()]}))];function getNextInvoiceNumber(invoiceDate) {
  const text = /^\d{4}-\d{2}-\d{2}$/.test(String(invoiceDate || '')) ? String(invoiceDate) : Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd');
  const year = Number(text.slice(0, 4)), month = Number(text.slice(5, 7));
  const first = month >= 4 ? year : year - 1;
  const financialYear = first + '-' + String((first + 1) % 100).padStart(2, '0');
  const settings = getSettings();
  const start = !settings.invoiceSeriesYear || settings.invoiceSeriesYear === financialYear ? Math.max(1, Math.floor(Number(settings.invoiceStartNumber) || 1)) : 1;
  const sheet = SpreadsheetApp.openById(tenantSpreadsheetId_()).getSheetByName(INVOICE_DATA_SHEET_NAME);
  const readCols = typeof sheet.getLastColumn === 'function' ? Math.max(C.documentType, Math.min(20, sheet.getLastColumn())) : 20;
  const rows = sheet.getLastRow() > 1 ? sheet.getRange(2, 1, sheet.getLastRow() - 1, readCols).getDisplayValues() : [];
  let next = start;
  rows.forEach(row => {
    if (row[19] === true || String(row[19] || '').toLowerCase() === 'true') return;
    if (row[C.documentType - 1] && row[C.documentType - 1] !== 'Tax Invoice') return;
    const number = String(row[C.invoiceNumber - 1]).trim();
    if (number.indexOf(financialYear + '/') !== 0) return;
    const tail = number.slice(financialYear.length + 1);
    if (/^[1-9]\d*$/.test(tail)) next = Math.max(next, Number(tail) + 1);
  });
  return financialYear + '/' + next;
}

function getNextBillOfSupplyNumber() {
  const sheet = SpreadsheetApp.openById(tenantSpreadsheetId_()).getSheetByName(INVOICE_DATA_SHEET_NAME);
  const readCols = typeof sheet.getLastColumn === 'function' ? Math.max(C.documentType, Math.min(20, sheet.getLastColumn())) : 20;
  const rows = sheet.getLastRow() > 1 ? sheet.getRange(2, 1, sheet.getLastRow() - 1, readCols).getDisplayValues() : [];
  const nums = rows.filter(r => r[C.documentType - 1] === 'Bill of Supply' && !(r[19] === true || String(r[19] || '').toLowerCase() === 'true'))
    .map(r => { const match = String(r[C.invoiceNumber - 1] || '').match(/(?:BOS-)?(\d+)/i); return match ? Number(match[1]) : NaN; })
    .filter(Number.isFinite);
  const next = nums.length ? Math.max.apply(null, nums) + 1 : 1;
  return 'BOS-' + String(next).padStart(4, '0');
}

function getCustomers() {
  const sheet = ensureCustomersSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  return sheet.getRange(2, 1, lastRow - 1, 7).getDisplayValues().filter(r => r[0]).map(r => ({ name:r[0], address:r[1], cellNo:r[2], gstNumber:r[3], city:r[4], state:r[5], photoData:r[6] || '' }));
}

function ensureCustomersSheet() {
  const ss = SpreadsheetApp.openById(tenantSpreadsheetId_());
  let sheet = ss.getSheetByName('Customers');
  if (!sheet) {
    sheet = ss.insertSheet('Customers');
    sheet.getRange(1, 1, 1, 7).setValues([['Customer Name','Address','Mobile','GSTIN','City','State','Profile Photo']]).setFontWeight('bold');
    const source = ss.getSheetByName(INVOICE_DATA_SHEET_NAME);
    if (source && source.getLastRow() > 1) {
      const rows = source.getRange(2, 3, source.getLastRow() - 1, 6).getDisplayValues();
      const seen = {};
      const customers = rows.filter(r => r[0] && !seen[r[0].toLowerCase()] && (seen[r[0].toLowerCase()] = true));
      if (customers.length) sheet.getRange(2, 1, customers.length, 6).setValues(customers);
    }
  }
  if (sheet.getRange(1, 7).getDisplayValue() !== 'Profile Photo') sheet.getRange(1, 7).setValue('Profile Photo');
  return sheet;
}

function saveCustomer(form) {
  const name = String(form.clientName || '').trim();
  if (!name) throw new Error('Customer name is required.');
  const sheet = ensureCustomersSheet();
  const names = sheet.getRange(2, 1, Math.max(sheet.getLastRow() - 1, 1), 1).getDisplayValues();
  const existingIndex = names.findIndex(r => String(r[0]).trim().toLowerCase() === name.toLowerCase());
  const previous = existingIndex >= 0 ? sheet.getRange(existingIndex + 2, 1, 1, 7).getDisplayValues()[0] : [];
  const photoData = form.photoData === undefined ? (previous[6] || '') : String(form.photoData || '');
  if (photoData && (!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(photoData) || photoData.length > 45000)) throw new Error('Contact photo is invalid or too large. Please select the contact again.');
  const details = [name, form.clientAddress1 || '', form.cellNo || '', form.gstNumber || '', form.city || '', form.state || '', photoData];
  if (existingIndex >= 0) sheet.getRange(existingIndex + 2, 1, 1, 7).setValues([details]);
  else sheet.appendRow(details);
  return { name, updated: existingIndex >= 0 };
}

function deleteCustomer(name) {
  const customerName = String(name || '').trim();
  if (!customerName) throw new Error('Customer name is required.');
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sheet = ensureCustomersSheet();
    const lastRow = sheet.getLastRow();
    if (lastRow < 2) throw new Error('Customer not found. Refresh the customer list and try again.');
    const rows = sheet.getRange(2, 1, lastRow - 1, 1).getDisplayValues();
    const index = rows.findIndex(r => String(r[0]).trim().toLowerCase() === customerName.toLowerCase());
    if (index < 0) throw new Error('Customer not found. Refresh the customer list and try again.');

    // Deleting a saved customer must not be blocked by a ledger cleanup error.
    // Remove the saved profile first; retain ledger transactions and best-effort
    // hide/remove the matching Customer party afterwards.
    sheet.deleteRow(index + 2);
    let ledgerHistoryPreserved = false;
    let ledgerPartyUpdated = false;
    try {
      const ledgerParty = listLedgerCustomers().find(p =>
        String(p.name).trim().toLowerCase() === customerName.toLowerCase() &&
        String(p.partyType || 'Customer').trim().toLowerCase() === 'customer');
      if (ledgerParty) {
        const result = deleteLedgerCustomer(customerName);
        ledgerHistoryPreserved = !!(result && (result.hidden || result.preservedEntries));
        ledgerPartyUpdated = !!(result && (result.deleted || result.hidden));
      }
    } catch (cleanupError) {
      console.warn('Customer deleted, but ledger party cleanup failed: ' + cleanupError.message);
    }
    return { deleted: true, name: customerName, ledgerHistoryPreserved, ledgerPartyUpdated };
  } finally {
    lock.releaseLock();
  }
}

function listInvoices(filters) {
  ensureInvoiceRecycleColumns_();
  const sheet = SpreadsheetApp.openById(tenantSpreadsheetId_()).getSheetByName(INVOICE_DATA_SHEET_NAME);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const range = sheet.getRange(2, 1, lastRow - 1, C.hsnSac);
  const values = range.getValues();
  const display = range.getDisplayValues();
  const from = filters && filters.fromDate ? new Date(filters.fromDate + 'T00:00:00+05:30').getTime() : null;
  const to = filters && filters.toDate ? new Date(filters.toDate + 'T23:59:59+05:30').getTime() : null;
  const q = String((filters && filters.customer) || '').trim().toLowerCase();
  return values.map((r, i) => {
    const d = r[1] instanceof Date ? r[1] : new Date(r[1]);
    return { invoiceNumber: r[0], date: display[i][1], dateMs: d.getTime(), clientName: r[2],
      address: r[3], cellNo: r[4], gstNumber: r[5], city: r[6], state: r[7], quantity: r[8],
      rate: r[9], amount: r[10], tax18: r[11], totalValue: r[12], transport: r[C.transport - 1] || '', fileName: r[14], fileUrl: r[15],
      itemName: r[C.itemName - 1] || '', hsnSac: r[C.hsnSac - 1] || '',
      documentType: r[16] || 'Tax Invoice', nonTaxableAmount: Number(r[18]) || 0, deleted: r[19] === true || String(r[19]).toLowerCase() === 'true' };
  }).filter(x => x.invoiceNumber && !x.deleted && (!from || x.dateMs >= from) && (!to || x.dateMs <= to) && (!q || String(x.clientName).toLowerCase().includes(q)))
     .filter(x => !filters || !filters.documentType || filters.documentType === 'All' || x.documentType === filters.documentType)
    .reverse().map(x => { delete x.dateMs; return x; });
}

function ensureInvoiceRecycleColumns_() {
  const sheet = SpreadsheetApp.openById(tenantSpreadsheetId_()).getSheetByName(INVOICE_DATA_SHEET_NAME);
  if (!sheet) throw new Error('InvoiceData sheet was not found.');
  const headers = sheet.getRange(1, 20, 1, 2).getDisplayValues()[0];
  if (headers[0] !== 'Recycle Bin') sheet.getRange(1, 20).setValue('Recycle Bin');
  if (headers[1] !== 'Deleted At') sheet.getRange(1, 21).setValue('Deleted At');
  return sheet;
}

function listRecycleBin() {
  const sheet = ensureInvoiceRecycleColumns_();
  if (sheet.getLastRow() < 2) return [];
  const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, 21).getValues();
  const display = sheet.getRange(2, 1, sheet.getLastRow() - 1, 21).getDisplayValues();
  return values.map((row, i) => ({
    invoiceNumber: row[0], date: display[i][1], clientName: row[2], totalValue: Number(row[12]) || 0,
    documentType: row[16] || 'Tax Invoice', deletedAt: display[i][20] || '',
    deleted: row[19] === true || String(row[19]).toLowerCase() === 'true'
  })).filter(row => row.invoiceNumber && row.deleted).reverse().map(({ deleted, ...row }) => row);
}

function restoreInvoice(invoiceNumber, documentType) {
  const sheet = ensureInvoiceRecycleColumns_();
  const rows = sheet.getRange(2, 1, Math.max(sheet.getLastRow() - 1, 1), 21).getValues();
  // If the same number was deleted more than once, bring back the newest copy.
  const index = rows.reduce((best, row, i) => {
    if (String(row[0]).trim() !== String(invoiceNumber).trim() || (documentType && String(row[16] || 'Tax Invoice') !== String(documentType))
      || !(row[19] === true || String(row[19]).toLowerCase() === 'true')) return best;
    return best < 0 || (new Date(row[20]).getTime() || 0) >= (new Date(rows[best][20]).getTime() || 0) ? i : best;
  }, -1);
  const active = rows.find(row => String(row[0]).trim() === String(invoiceNumber).trim() && (!documentType || String(row[16] || 'Tax Invoice') === String(documentType)) && !(row[19] === true || String(row[19]).toLowerCase() === 'true'));
  if (index < 0) {
    if (active) return { restored: true, alreadyRestored: true, invoiceNumber, documentType: active[16] || 'Tax Invoice' };
    throw new Error('Invoice not found in the Recycle Bin.');
  }
  if (active) throw new Error('Invoice number ' + invoiceNumber + ' is already used by an active invoice.');
  sheet.getRange(index + 2, 20, 1, 2).setValues([[false, '']]);
  return { restored: true, invoiceNumber, documentType: rows[index][16] || 'Tax Invoice' };
}

function permanentlyDeleteInvoice(invoiceNumber, documentType, archiveIdentity) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sheet = ensureInvoiceRecycleColumns_();
    const rows = sheet.getRange(2, 1, Math.max(sheet.getLastRow() - 1, 1), 21).getValues();
    const matchesInvoice = row => String(row[0]).trim() === String(invoiceNumber).trim() && (!documentType || String(row[16] || 'Tax Invoice') === String(documentType));
    const matchesIdentity = row => archiveIdentity && archiveIdentity.firebaseDelete === true && ((archiveIdentity.expectedRequestId && String(row[17] || '') === String(archiveIdentity.expectedRequestId)) || (archiveIdentity.expectedFileUrl && String(row[15] || '') === String(archiveIdentity.expectedFileUrl)));
    const index = rows.findIndex(row => String(row[0]).trim() === String(invoiceNumber).trim()
      && (!documentType || String(row[16] || 'Tax Invoice') === String(documentType))
      && (archiveIdentity && archiveIdentity.firebaseDelete === true ? matchesIdentity(row) : (row[19] === true || String(row[19]).toLowerCase() === 'true')));
    if (index < 0) {
      if (rows.some(matchesInvoice)) throw new Error('The spreadsheet invoice has changed or is not recycled. Refresh before retrying permanent deletion.');
      return { deleted: true, permanent: true, alreadyDeleted: true, archiveChecked: true, invoiceNumber, documentType: documentType || 'Tax Invoice' };
    }
    const fileUrl = String(rows[index][15] || ''), fileId = (fileUrl.match(/(?:\/d\/|[?&]id=)([-\w]+)/) || [])[1];
    const deletedType = rows[index][16] || 'Tax Invoice';
    let fileCleanupPending = false;
    if (fileId) {
      try { DriveApp.getFileById(fileId).setTrashed(true); }
      catch (error) { fileCleanupPending = true; console.warn('PDF cleanup failed for recycled invoice: ' + error.message); }
    }
    if (fileCleanupPending) return { deleted: false, permanent: true, invoiceNumber, documentType: deletedType, fileCleanupPending: true, archiveSyncPending: true, archiveChecked: true };
    sheet.deleteRow(index + 2);
    return { deleted: true, permanent: true, invoiceNumber, documentType: deletedType, fileCleanupPending, archiveChecked: true };
  } finally { lock.releaseLock(); }
}

function getDashboard(filters) {
  const fromDate = String((filters && filters.fromDate) || '').trim();
  const toDate = String((filters && filters.toDate) || '').trim();
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;
  const emptySummary = { count: 0, taxInvoiceCount: 0, billOfSupplyCount: 0, taxable: 0, cgst: 0, sgst: 0, igst: 0, taxInvoiceTotal: 0, billOfSupplyTotal: 0, total: 0 };
  if (!datePattern.test(fromDate) || !datePattern.test(toDate) || fromDate > toDate) {
    return { summary: emptySummary, months: [], needsDateRange: true };
  }
  const rows = listInvoices(filters || {});
  const summary = Object.assign({}, emptySummary);
  const months = {};
  rows.forEach(x => {
    const type = String(x.documentType || 'Tax Invoice').trim() === 'Bill of Supply' ? 'Bill of Supply' : 'Tax Invoice';
    const amount = Number(x.amount) || 0;
    const tax = type === 'Tax Invoice' ? Number(x.tax18) || 0 : 0;
    const total = Number(x.totalValue) || 0;
    const local = String(x.gstNumber || '').trim().startsWith('37');
    summary.count++;
    summary.total += total;
    if (type === 'Bill of Supply') {
      summary.billOfSupplyCount++;
      summary.billOfSupplyTotal += total;
    } else {
      summary.taxInvoiceCount++;
      summary.taxable += amount;
      summary.taxInvoiceTotal += total;
      if (local) { summary.cgst += tax / 2; summary.sgst += tax - tax / 2; }
      else summary.igst += tax;
    }
    const parsedDate = new Date(x.date);
    const key = isNaN(parsedDate.getTime()) ? 'Unknown' : Utilities.formatDate(parsedDate, Session.getScriptTimeZone(), 'yyyy-MM');
    if (!months[key]) months[key] = { month: key, count: 0, taxInvoiceCount: 0, billOfSupplyCount: 0, taxable: 0, cgst: 0, sgst: 0, igst: 0, taxInvoiceTotal: 0, billOfSupplyTotal: 0, total: 0 };
    const m = months[key];
    m.count++;
    m.total += total;
    if (type === 'Bill of Supply') { m.billOfSupplyCount++; m.billOfSupplyTotal += total; }
    else {
      m.taxInvoiceCount++; m.taxable += amount; m.taxInvoiceTotal += total;
      if (local) { m.cgst += tax / 2; m.sgst += tax - tax / 2; }
      else m.igst += tax;
    }
  });
  Object.keys(summary).forEach(k => { if (typeof summary[k] === 'number') summary[k] = Math.round(summary[k] * 100) / 100; });
  return { summary, months: Object.keys(months).sort().reverse().map(k => { const m = months[k]; Object.keys(m).forEach(x => { if (typeof m[x] === 'number') m[x] = Math.round(m[x] * 100) / 100; }); return m; }) };
}

// Read-only account tools: never ensure/create sheets or modify records.
function workspaceRows_(name) {
  const sheet=SpreadsheetApp.openById(tenantSpreadsheetId_()).getSheetByName(name);
  return !sheet||sheet.getLastRow()<2?[]:sheet.getRange(2,1,sheet.getLastRow()-1,sheet.getLastColumn()).getValues();
}
function workspaceDate_(value) {
  if(value instanceof Date||Object.prototype.toString.call(value)==='[object Date]'){const date=new Date(value.getTime());return isNaN(date.getTime())?'':Utilities.formatDate(date,Session.getScriptTimeZone(),'yyyy-MM-dd');}
  if(typeof value==='number')return workspaceDate_(new Date(Math.round((value-25569)*86400000)-19800000));
  const text=String(value||'');
  if(/^\d{4}-\d{2}-\d{2}$/.test(text)){const d=new Date(text+'T12:00:00Z');return !isNaN(d.getTime())&&d.toISOString().slice(0,10)===text?text:'';}
  if(/^\d{4}-\d{2}-\d{2}T/.test(text))return workspaceDate_(new Date(text));
  return '';
}
function workspaceCents_(value) {
  const n=Number(value||0),c=Math.round(n*100);
  if(!Number.isFinite(n)||!Number.isSafeInteger(c))throw new Error('A record contains an invalid or excessive amount. Review it before comparing balances.');
  return c;
}
function getWorkspaceSearch(options) {
  options=options||{};const query=String(options.query||'').trim().slice(0,120),type=String(options.type||'all');
  if(!query)return {rows:[],total:0};
  const norm=v=>String(v==null?'':v).toLowerCase().normalize('NFKC').replace(/[₹,]/g,''),words=norm(query).split(/\s+/),amountText=query.replace(/[₹,\s]/g,''),numeric=/^\d+(\.\d{1,2})?$/.test(amountText)?Math.round(Number(amountText)*100):null;
  const result=[],customers=new Map(),add=row=>{if(type!=='all'&&type!==row.type)return;const text=norm([row.customer,row.id,row.reference,row.date,row.description,row.phone,row.documentType,row.amount===null?'':row.amount,row.amount===null?'':Math.abs(row.amount).toFixed(2)].join(' '));if(words.every(w=>text.includes(w))||numeric!==null&&row.amount!==null&&Number.isFinite(row.amount)&&Math.round(Math.abs(row.amount)*100)===numeric)result.push(row);};
  workspaceRows_('Customers').filter(r=>r[0]).forEach(r=>customers.set(norm(r[0]).trim(),{type:'customer',id:String(r[0]),customer:String(r[0]),phone:String(r[2]||''),description:'Customer',amount:null,date:''}));
  workspaceRows_('Ledger Parties').filter(r=>r[0]).forEach(r=>{const key=norm(r[0]).trim(),old=customers.get(key);customers.set(key,{type:'customer',id:String(r[0]),customer:String(r[0]),phone:[old&&old.phone,r[1]].filter(Boolean).join(' · '),description:String(r[4]||'Customer')+(String(r[10]).toLowerCase()==='true'?' · Hidden':''),amount:null,date:''});});
  customers.forEach(add);
  workspaceRows_('Ledger').filter(r=>r[0]).forEach(r=>add({type:'ledger',id:String(r[0]),customer:String(r[2]||''),date:workspaceDate_(r[1]),description:String(r[3]||'').slice(0,500),reference:String(r[6]||''),amount:Number(r[4]||0)-Number(r[5]||0),direction:Number(r[4])>0?'You gave':'You got'}));
  workspaceRows_('Bills').filter(r=>r[0]).forEach(r=>add({type:'bill',id:String(r[0]),customer:String(r[3]||''),date:workspaceDate_(r[2]),reference:String(r[1]||''),description:'Sales Bill',amount:Number(r[10]!==''&&r[10]!=null?r[10]:r[4])}));
  workspaceRows_('InvoiceData').filter(r=>r[0]&&String(r[19]).toLowerCase()!=='true').forEach(r=>add({type:'invoice',id:String(r[0]),customer:String(r[2]||''),date:workspaceDate_(r[1]),reference:String(r[0]),documentType:String(r[16]||'Tax Invoice'),description:String(r[16]||'Tax Invoice'),amount:Number(r[12]||0)}));
  const cbProps=tenantProperties_().getProperties();
  Object.keys(cbProps).forEach(key=>{if(key.indexOf('cb:')!==0)return;try{const item=JSON.parse(cbProps[key]);if(!item||!item.entryId)return;const kindLabel=item.kind==='in'?'Cash In':'Cash Out';add({type:'cashbook',id:String(item.entryId),customer:String(item.name||item.category||'Cashbook'),date:workspaceDate_(item.date)||String(item.date||''),reference:[item.category||'General',item.paymentMode||'Cash'].filter(Boolean).join(' · '),documentType:kindLabel,description:String(item.note||item.category||kindLabel),amount:Number(item.amount||0),direction:kindLabel,kind:item.kind==='in'?'in':'out'});}catch(ignored){}});
  const rank={customer:0,bill:1,invoice:2,ledger:3,cashbook:4};result.sort((a,b)=>(rank[a.type]??9)-(rank[b.type]??9)||b.date.localeCompare(a.date)||a.id.localeCompare(b.id));
  return {rows:result.slice(0,60),total:result.length};
}
function getHomeActivity(limit) {
  const max = Math.min(20, Math.max(1, Number(limit) || 6));
  const items = [];
  const billLedgerIds = new Set();
  listBills().forEach(b => {
    if (b.billId) billLedgerIds.add(String(b.billId));
    items.push({ activityType:'bill', id:String(b.billId||''), title:'Sales Bill #'+(b.billNumber||''), subtitle:String(b.party||'Customer'), customer:String(b.party||''), billId:String(b.billId||''), billNumber:String(b.billNumber||''), date:String(b.date||''), ts:0, amount:Math.round((Number(b.netAmount??b.amount)||0)*100)/100 });
  });
  workspaceRows_('InvoiceData').filter(r => r[0] && String(r[19]).toLowerCase() !== 'true').forEach(r => {
    const docType = String(r[16] || 'Tax Invoice');
    items.push({ activityType:'invoice', id:String(r[0]), documentType:docType, invoiceNumber:String(r[0]), clientName:String(r[2]||'Customer'), customer:String(r[2]||''), title:docType+' #'+r[0], subtitle:String(r[2]||'Customer'), date:workspaceDate_(r[1]), ts:0, amount:Math.round((Number(r[12]||0))*100)/100, totalValue:Number(r[12]||0) });
  });
  workspaceRows_('Ledger').filter(r => r[0] && String(r[8]||'') !== 'Bill' && !billLedgerIds.has(String(r[0]))).forEach(r => {
    const gave = Number(r[4]) || 0, got = Number(r[5]) || 0, isGave = gave > 0;
    const ts = r[7] instanceof Date ? r[7].getTime() : (Date.parse(String(r[7]||'')) || 0);
    items.push({ activityType:'ledger', id:String(r[0]), kind:isGave?'gave':'got', customer:String(r[2]||'Party'), title:(isGave?'You gave · ':'You got · ')+String(r[2]||'Party'), subtitle:[String(r[8]||'Cash'),String(r[3]||'')].filter(Boolean).join(' · ').slice(0,80), date:workspaceDate_(r[1]), ts:Number.isFinite(ts)?ts:0, amount:Math.round((isGave?gave:got)*100)/100 });
  });
  const props = tenantProperties_().getProperties();
  Object.keys(props).forEach(key => {
    if (key.indexOf('cb:') !== 0) return;
    try {
      const item = JSON.parse(props[key]);
      if (!item || !item.entryId) return;
      const kind = item.kind === 'in' ? 'in' : 'out';
      items.push({ activityType:'cashbook', id:String(item.entryId), kind, customer:String(item.name||item.category||'Cashbook'), title:(kind==='in'?'Cash In':'Cash Out')+(item.name?' · '+item.name:''), subtitle:[item.category||'General',item.paymentMode||'Cash',item.note||''].filter(Boolean).join(' · ').slice(0,80), date:String(item.date||''), ts:Number(item.createdAt)||0, amount:Math.round((Number(item.amount)||0)*100)/100 });
    } catch (ignored) {}
  });
  items.sort((a,b) => String(b.date||'').localeCompare(String(a.date||'')) || (b.ts||0)-(a.ts||0) || String(b.id||'').localeCompare(String(a.id||'')));
  return items.slice(0, max);
}
function getDayBook(dateStr) {
  const today = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Kolkata', 'yyyy-MM-dd');
  const rawDate = String(dateStr || '').trim();
  const targetDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : today;
  const rows = [];
  const billLedgerIds = new Set();
  listBills().forEach(b => {
    if (b.billId) billLedgerIds.add(String(b.billId));
    if (String(b.date || '') !== targetDate) return;
    const amt = Math.round((Number(b.netAmount ?? b.amount) || 0) * 100) / 100;
    rows.push({ activityType:'bill', direction:'in', id:String(b.billId||''), billId:String(b.billId||''), billNumber:String(b.billNumber||''), customer:String(b.party||'Customer'), title:'Sales Bill #'+(b.billNumber||''), subtitle:String(b.party||'Customer'), date:targetDate, ts:0, amount:amt });
  });
  workspaceRows_('InvoiceData').filter(r => r[0] && String(r[19]).toLowerCase() !== 'true' && workspaceDate_(r[1]) === targetDate).forEach(r => {
    const docType = String(r[16] || 'Tax Invoice');
    const amt = Math.round((Number(r[12] || 0)) * 100) / 100;
    rows.push({ activityType:'invoice', direction:'in', id:String(r[0]), documentType:docType, invoiceNumber:String(r[0]), customer:String(r[2]||'Customer'), title:docType+' #'+r[0], subtitle:String(r[2]||'Customer'), date:targetDate, ts:0, amount:amt });
  });
  workspaceRows_('Ledger').filter(r => r[0] && String(r[8]||'') !== 'Bill' && !billLedgerIds.has(String(r[0])) && workspaceDate_(r[1]) === targetDate).forEach(r => {
    const gave = Number(r[4]) || 0, got = Number(r[5]) || 0, isGave = gave > 0;
    const ts = r[7] instanceof Date ? r[7].getTime() : (Date.parse(String(r[7]||'')) || 0);
    rows.push({ activityType:'ledger', direction:isGave?'out':'in', kind:isGave?'gave':'got', id:String(r[0]), customer:String(r[2]||'Party'), title:(isGave?'Gave · ':'Got · ')+String(r[2]||'Party'), subtitle:[String(r[8]||'Cash'),String(r[3]||'')].filter(Boolean).join(' · ').slice(0,80), date:targetDate, ts:Number.isFinite(ts)?ts:0, amount:Math.round((isGave?gave:got)*100)/100 });
  });
  const props = tenantProperties_().getProperties();
  Object.keys(props).forEach(key => {
    if (key.indexOf('cb:') !== 0) return;
    try {
      const item = JSON.parse(props[key]);
      if (!item || !item.entryId || String(item.date || '') !== targetDate) return;
      const isIn = item.kind === 'in';
      rows.push({ activityType:'cashbook', direction:isIn?'in':'out', kind:isIn?'in':'out', id:String(item.entryId), customer:String(item.name||item.category||'Cashbook'), title:(isIn?'Cash In':'Cash Out')+(item.name?' · '+item.name:''), subtitle:[item.category||'General',item.paymentMode||'Cash',item.note||''].filter(Boolean).join(' · ').slice(0,80), date:targetDate, ts:Number(item.createdAt)||0, amount:Math.round((Number(item.amount)||0)*100)/100 });
    } catch (ignored) {}
  });
  rows.sort((a,b) => (b.ts||0)-(a.ts||0) || String(b.id||'').localeCompare(String(a.id||'')));
  let totalInCents = 0, totalOutCents = 0;
  rows.forEach(r => {
    const c = Math.round((Number(r.amount) || 0) * 100);
    if (r.direction === 'out') totalOutCents += c;
    else totalInCents += c;
  });
  return { date: targetDate, totalIn: totalInCents / 100, totalOut: totalOutCents / 100, netFlow: (totalInCents - totalOutCents) / 100, count: rows.length, rows };
}
// Read-only Ledger summary statistics for Customers or Suppliers: excludes Tax Invoices, Bills of Supply and hidden parties.
function getSalesReportSummary(filters) {
  filters = filters && typeof filters === 'object' ? filters : {};
  const from = String(filters.fromDate || '').trim();
  const to = String(filters.toDate || '').trim();
  const norm = v => String(v || '').trim().toLowerCase();
  const isSupplierTarget = norm(filters.partyType) === 'supplier';
  const partyType = isSupplierTarget ? 'Supplier' : 'Customer';
  const customerFilter = norm(filters.customer);
  if ((from && !workspaceDate_(from)) || (to && !workspaceDate_(to)) || (from && to && from > to)) {
    throw new Error('Choose a valid date range.');
  }
  const partyByKey = new Map(), customerNames = new Set(), allCustMap = new Map();
  workspaceRows_('Ledger Parties').filter(r => r[0]).forEach(r => {
    const label = String(r[0]).trim(), key = norm(label);
    const isSupplier = norm(r[4]) === 'supplier';
    const hidden = String(r[10]).toLowerCase() === 'true';
    partyByKey.set(key, { name: label, isSupplier, hidden });
    if ((isSupplierTarget ? isSupplier : !isSupplier) && !hidden) {
      customerNames.add(label);
      if (!customerFilter || key === customerFilter) {
        allCustMap.set(key, { customer: label, gaveCents: 0, gotCents: 0 });
      }
    }
  });

  const periodCustMap = new Map(), monthsMap = new Map();
  let entryCount = 0, gaveCount = 0, gotCount = 0, ledgerGaveCents = 0, ledgerGotCents = 0;

  workspaceRows_('Ledger').filter(r => r[0]).forEach(r => {
    const rawName = String(r[2] || '').trim();
    if (!rawName) return;
    const key = norm(rawName), party = partyByKey.get(key);
    if (party && (party.hidden || (isSupplierTarget ? !party.isSupplier : party.isSupplier))) return;
    if (!party && isSupplierTarget) return;
    const label = party ? party.name : rawName;
    if (!party) customerNames.add(label);
    if (customerFilter && key !== customerFilter) return;

    const date = workspaceDate_(r[1]);
    const debitCents = workspaceCents_(r[4] || 0);
    const creditCents = workspaceCents_(r[5] || 0);

    if (!to || (date && date <= to)) {
      if (!allCustMap.has(key)) allCustMap.set(key, { customer: label, gaveCents: 0, gotCents: 0 });
      const allAcc = allCustMap.get(key);
      allAcc.gaveCents += debitCents;
      allAcc.gotCents += creditCents;
    }

    const inPeriod = (!from || (date && date >= from)) && (!to || (date && date <= to));
    if (!inPeriod) return;

    entryCount++;
    if (debitCents > 0) { gaveCount++; ledgerGaveCents += debitCents; }
    if (creditCents > 0) { gotCount++; ledgerGotCents += creditCents; }

    if (!periodCustMap.has(key)) periodCustMap.set(key, { customer: label, count: 0, gaveCents: 0, gotCents: 0 });
    const pc = periodCustMap.get(key);
    pc.count++;
    pc.gaveCents += debitCents;
    pc.gotCents += creditCents;

    const monthKey = (date || 'Unknown').slice(0, 7) || 'Unknown';
    if (!monthsMap.has(monthKey)) monthsMap.set(monthKey, { month: monthKey, count: 0, gaveCents: 0, gotCents: 0 });
    const mo = monthsMap.get(monthKey);
    mo.count++;
    mo.gaveCents += debitCents;
    mo.gotCents += creditCents;
  });

  let youWillGetCents = 0, youWillGiveCents = 0, dueCustomerCount = 0, advanceCustomerCount = 0, settledCustomerCount = 0;
  allCustMap.forEach(acc => {
    const bal = acc.gaveCents - acc.gotCents;
    if (bal > 0) { youWillGetCents += bal; dueCustomerCount++; }
    else if (bal < 0) { youWillGiveCents += -bal; advanceCustomerCount++; }
    else settledCustomerCount++;
  });

  const activeCustomerCount = periodCustMap.size;
  const primaryTotalCents = isSupplierTarget ? ledgerGotCents : ledgerGaveCents;
  const topCustomers = [...periodCustMap.entries()].map(([key, c]) => {
    const acc = allCustMap.get(key) || { gaveCents: 0, gotCents: 0 };
    const balCents = acc.gaveCents - acc.gotCents;
    const primaryPartyCents = isSupplierTarget ? c.gotCents : c.gaveCents;
    const fallbackPartyCents = isSupplierTarget ? c.gaveCents : c.gotCents;
    return {
      customer: c.customer,
      count: c.count,
      gaveCents: c.gaveCents,
      gotCents: c.gotCents,
      primaryPartyCents,
      fallbackPartyCents,
      balanceCents: balCents,
      gave: c.gaveCents / 100,
      got: c.gotCents / 100,
      periodNet: (c.gaveCents - c.gotCents) / 100,
      balance: balCents / 100,
      total: (primaryPartyCents > 0 ? primaryPartyCents : fallbackPartyCents) / 100,
      share: primaryTotalCents > 0 ? Math.round((primaryPartyCents / primaryTotalCents) * 1000) / 10 : 0
    };
  }).sort((a, b) =>
    b.primaryPartyCents - a.primaryPartyCents ||
    b.fallbackPartyCents - a.fallbackPartyCents ||
    Math.abs(b.balanceCents) - Math.abs(a.balanceCents) ||
    b.count - a.count ||
    a.customer.localeCompare(b.customer)
  ).slice(0, 10).map(({ gaveCents, gotCents, balanceCents, primaryPartyCents, fallbackPartyCents, ...rest }) => rest);

  const netFlowCents = ledgerGaveCents - ledgerGotCents;
  const averagePerCustomerCents = activeCustomerCount ? Math.round(primaryTotalCents / activeCustomerCount) : 0;
  const collectionRate = isSupplierTarget
    ? (ledgerGotCents > 0 ? Math.min(100, Math.round((ledgerGaveCents / ledgerGotCents) * 1000) / 10) : 0)
    : (ledgerGaveCents > 0 ? Math.min(100, Math.round((ledgerGotCents / ledgerGaveCents) * 1000) / 10) : 0);

  return {
    filters: { fromDate: from, toDate: to, customer: String(filters.customer || ''), partyType },
    customers: [...customerNames].sort((a, b) => a.localeCompare(b)),
    summary: {
      partyType,
      customerCount: allCustMap.size,
      activeCustomerCount,
      dueCustomerCount,
      advanceCustomerCount,
      settledCustomerCount,
      entryCount,
      gaveCount,
      gotCount,
      ledgerGave: ledgerGaveCents / 100,
      ledgerGot: ledgerGotCents / 100,
      netFlow: netFlowCents / 100,
      youWillGet: youWillGetCents / 100,
      youWillGive: youWillGiveCents / 100,
      netLedgerBalance: (youWillGetCents - youWillGiveCents) / 100,
      averagePerCustomer: averagePerCustomerCents / 100,
      collectionRate,
      isPeriodFiltered: !!(from || to)
    },
    months: [...monthsMap.values()].sort((a, b) => String(a.month).localeCompare(String(b.month))).slice(-12).map(m => ({
      month: m.month,
      count: m.count,
      gave: m.gaveCents / 100,
      got: m.gotCents / 100,
      net: (m.gaveCents - m.gotCents) / 100
    })),
    topCustomers
  };
}
// Receivable ageing uses the ledger once; bills/invoices are not added again.
function getCustomerAgeing(options) {
  const asOf=String(options&&options.asOf||Utilities.formatDate(new Date(),Session.getScriptTimeZone(),'yyyy-MM-dd'));
  if(!workspaceDate_(asOf))throw new Error('Choose a valid ageing date.');
  const norm=v=>String(v||'').trim().toLowerCase(),groups=new Map(),parties=new Map(workspaceRows_('Ledger Parties').filter(r=>r[0]).map(r=>[norm(r[0]),r]));
  const sheet=SpreadsheetApp.openById(tenantSpreadsheetId_()).getSheetByName('Ledger'),allocCol=ledgerAllocationCol_(sheet,false);
  const bills=new Map(workspaceRows_('Bills').filter(r=>r[0]).map(r=>[String(r[0]),String(r[13]||r[0])]));
  const labels=['0–30 days','31–60 days','61–90 days','90+ days'],totals=[0,0,0,0],issues=[],seenEntries=new Set();
  workspaceRows_('Ledger').filter(r=>r[0]&&r[2]).forEach(r=>{
    const key=norm(r[2]),party=parties.get(key);if(party&&norm(party[4])==='supplier')return;
    const date=workspaceDate_(r[1]);if(!date){issues.push({customer:String(r[2]),id:String(r[0]),message:'Invalid date; excluded from ageing.'});return;}if(date>asOf)return;if(seenEntries.has(String(r[0])))throw new Error('Duplicate ledger identity; review before ageing.');seenEntries.add(String(r[0]));
    const debit=workspaceCents_(r[4]),credit=workspaceCents_(r[5]);if(debit<0||credit<0)throw new Error('Negative ledger amounts need review before ageing.');
    if(!groups.has(key))groups.set(key,{customer:String(party&&party[0]||r[2]),debits:[],payments:[]});const g=groups.get(key);
    if(debit)g.debits.push({id:String(r[0]),date,created:workspaceDate_(r[7])||'',amount:debit});if(credit){const allocs=parseBillAllocations_(allocCol?r[allocCol-1]:'',Number(r[5])||0);g.payments.push({amount:credit,allocs:allocs.map(a=>({target:bills.get(a.billId),amount:Math.round(a.amount*100)}))});}
  });
  const rows=[];let advanceTotal=0;
  groups.forEach(g=>{
    g.debits.sort((a,b)=>a.date.localeCompare(b.date)||a.created.localeCompare(b.created)||a.id.localeCompare(b.id));const byId=new Map();g.debits.forEach(d=>{if(byId.has(d.id))throw new Error('Duplicate ledger identity; review before ageing.');byId.set(d.id,d);});
    let unallocated=0;g.payments.forEach(p=>{let left=p.amount;(p.allocs||[]).forEach(a=>{const target=byId.get(a.target);if(target&&left>0){const applied=Math.min(target.amount,a.amount,left);target.amount-=applied;left-=applied;}});unallocated+=left;});
    const buckets=[0,0,0,0];let oldestDate='';g.debits.forEach(d=>{const applied=Math.min(d.amount,unallocated);d.amount-=applied;unallocated-=applied;if(!d.amount)return;const days=Math.floor((Date.parse(asOf+'T00:00:00Z')-Date.parse(d.date+'T00:00:00Z'))/86400000),bucket=days<=30?0:days<=60?1:days<=90?2:3;buckets[bucket]+=d.amount;if(!oldestDate)oldestDate=d.date;});
    buckets.forEach((v,i)=>totals[i]+=v);advanceTotal+=unallocated;const outstanding=buckets.reduce((n,v)=>n+v,0);if(outstanding||unallocated)rows.push({customer:g.customer,buckets:buckets.map(v=>v/100),outstanding:outstanding/100,advance:unallocated/100,oldestDate});
  });
  if([...totals,advanceTotal,totals.reduce((n,v)=>n+v,0)].some(n=>!Number.isSafeInteger(n)))throw new Error('Ageing totals exceed the supported amount range.');
  rows.sort((a,b)=>b.buckets[3]-a.buckets[3]||b.outstanding-a.outstanding||a.customer.localeCompare(b.customer));
  return {asOf,labels,totals:totals.map(v=>v/100),outstanding:totals.reduce((n,v)=>n+v,0)/100,advance:advanceTotal/100,rows,issues,method:'Allocated bill payments first; remaining payments reduce oldest ledger debits. Age is measured from entry date, not a due date.'};
}

function getCustomerReconciliation(filters) {
  filters=filters||{};const customer=String(filters.customer||'').trim(),from=String(filters.fromDate||''),to=String(filters.toDate||'');
  if(!customer)throw new Error('Choose a customer.');
  if(from&&!workspaceDate_(from)||to&&!workspaceDate_(to)||from&&to&&from>to)throw new Error('Choose a valid date range.');
  const key=v=>String(v||'').trim().toLowerCase(),same=v=>key(v)===key(customer),issues=[],issue=(id,date,message)=>issues.push({id:String(id||''),date:date||'',message});
  const all=workspaceRows_('Ledger').filter(r=>r[0]),bills=workspaceRows_('Bills').filter(r=>r[0]),mine=all.filter(r=>same(r[2])),myBills=bills.filter(r=>same(r[3]));
  const byId=new Map();all.forEach(r=>{const id=String(r[0]);if(!byId.has(id))byId.set(id,[]);byId.get(id).push(r);});
  const mineIds=new Set(mine.map(r=>String(r[0]))),myLinks=new Map(myBills.map(r=>[String(r[13]||r[0]),r])),linked=new Set(),seenLinks=new Set();bills.forEach(r=>{if(same(r[3])||mineIds.has(String(r[13]||r[0])))linked.add(String(r[13]||r[0]));});
  let opening=0,actualOpening=0,sales=0,otherGave=0,receipts=0,ledgerClosing=0,expectedClosing=0,entryCount=0;
  const inside=d=>(!from||d>=from)&&(!to||d<=to),through=d=>!to||d<=to;
  mine.forEach(r=>{
    const date=workspaceDate_(r[1]),id=String(r[0]);if(!date){issue(id,'','Ledger date is invalid; balance comparison is incomplete.');return;}if(!through(date))return;
    const debit=workspaceCents_(r[4]),credit=workspaceCents_(r[5]),net=debit-credit;ledgerClosing+=net;if(from&&date<from)actualOpening+=net;
    if(inside(date))entryCount++;
    if((byId.get(id)||[]).length>1)issue(id,date,'Duplicate ledger entry ID; review the records.');
    if(!linked.has(id)){
      expectedClosing+=net;if(from&&date<from)opening+=net;
      if(inside(date)){otherGave+=debit;receipts+=credit;}
      if(String(r[8]).toLowerCase()==='bill'||/^BILL-/.test(id))issue(id,date,'Ledger bill entry has no matching Sales Bill.');
    }
  });
  myBills.forEach(r=>{
    const date=workspaceDate_(r[2]),id=String(r[13]||r[0]),ref=String(r[1]||r[0]);if(!date){issue(ref,'','Sales Bill date is invalid; balance comparison is incomplete.');return;}if(!through(date))return;
    const amount=workspaceCents_(r[10]!==''&&r[10]!=null?r[10]:r[4]);expectedClosing+=amount;if(from&&date<from)opening+=amount;if(inside(date))sales+=amount;
    if(seenLinks.has(id))issue(ref,date,'Multiple Sales Bills link to the same ledger entry.');seenLinks.add(id);
    const rows=byId.get(id)||[];
    if(!rows.length)issue(ref,date,'Sales Bill is missing its ledger entry.');
    rows.forEach(e=>{if(!same(e[2]))issue(ref,date,'Sales Bill ledger entry belongs to another customer.');if(workspaceCents_(e[4])!==amount||workspaceCents_(e[5])!==0)issue(ref,date,'Sales Bill and linked ledger amount do not match.');if(workspaceDate_(e[1])!==date)issue(ref,date,'Sales Bill and linked ledger date do not match.');});
  });
  mine.filter(r=>linked.has(String(r[0]))).forEach(r=>{const date=workspaceDate_(r[1]);if(!date||!through(date))return;const bill=myLinks.get(String(r[0]));if(!bill)issue(r[0],date,'This customer has a ledger entry linked to another customer’s Sales Bill.');else {const billDate=workspaceDate_(bill[2]);if(billDate&&!through(billDate))issue(bill[1],date,'Sales Bill is dated after the end date but its ledger entry is included.');}});
  const safe=n=>{if(!Number.isSafeInteger(n))throw new Error('Balance exceeds the supported amount range.');return n/100;};
  return {customer,fromDate:from,toDate:to,openingBalance:safe(opening),ledgerOpeningBalance:safe(actualOpening),sales:safe(sales),otherGave:safe(otherGave),receipts:safe(receipts),expectedClosing:safe(expectedClosing),ledgerClosing:safe(ledgerClosing),difference:safe(ledgerClosing-expectedClosing),entryCount,issues,checkedAt:new Date().toISOString()};
}

function getLedger(filters) {
  const sheet = ensureLedgerSheet();
  const requestedName = String((filters && filters.customer) || '').trim();
  if (!requestedName) return { customer: '', summary: { entryCount: 0, openingBalance: 0, gave: 0, got: 0, closingBalance: 0, outstanding: 0 }, rows: [], needsCustomer: true };
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return { customer: requestedName, summary: { entryCount: 0, openingBalance: 0, gave: 0, got: 0, closingBalance: 0, outstanding: 0 }, rows: [] };
  const allocCol = ledgerAllocationCol_(sheet, false);
  const range = sheet.getRange(2, 1, lastRow - 1, allocCol || 10);
  const values = range.getValues(), display = range.getDisplayValues();
  const from = filters && filters.fromDate ? new Date(filters.fromDate + 'T00:00:00+05:30').getTime() : null;
  const to = filters && filters.toDate ? new Date(filters.toDate + 'T23:59:59+05:30').getTime() : null;
  const all = values.map((r, i) => {
    const date = r[1] instanceof Date ? r[1] : new Date(r[1]);
    const createdValue=typeof r[7]==='number'&&r[7]>20000&&r[7]<100000?Math.round((r[7]-25569)*86400000)-19800000:r[7],created=new Date(createdValue||''),createdAtMs=isNaN(created.getTime())?0:created.getTime();
    const allocRaw=allocCol?String(r[allocCol-1]||''):'',allocatedBills=parseBillAllocations_(allocRaw,Number(r[5])||0);
    return { entryId: r[0], createdAtMs, sourceOrder:i, date: display[i][1], dateInput: isNaN(date.getTime()) ? '' : Utilities.formatDate(date, Session.getScriptTimeZone(), 'yyyy-MM-dd'), dateMs: date.getTime(), customer: r[2], description: r[3],
      debit: Number(r[4]) || 0, credit: Number(r[5]) || 0, reference: r[6] || '', paymentMode: r[8] || 'Cash', pictureUrl: r[9] || '', allocatedBillId: allocatedBills.length ? allocatedBills[0].billId : '', allocatedBills };
  }).filter(r => r.entryId && String(r.customer).trim().toLowerCase() === requestedName.toLowerCase())
    .sort((a, b) => a.dateMs - b.dateMs || a.createdAtMs - b.createdAtMs || a.sourceOrder - b.sourceOrder);
  let running = 0, openingBalance = 0, gave = 0, got = 0;
  const filtered = [];
  all.forEach(row => {
    running += row.debit - row.credit;
    row.balance = Math.round(running * 100) / 100;
    if (from && row.dateMs < from) openingBalance += row.debit - row.credit;
    if ((!from || row.dateMs >= from) && (!to || row.dateMs <= to)) {
      gave += row.debit; got += row.credit; filtered.push(row);
    }
  });
  const closingBalance = Math.round((openingBalance + gave - got) * 100) / 100;
  filtered.forEach(r => {delete r.dateMs;delete r.sourceOrder;});
  return { customer: requestedName, summary: { entryCount: filtered.length, openingBalance: Math.round(openingBalance * 100) / 100,
    gave: Math.round(gave * 100) / 100, got: Math.round(got * 100) / 100, closingBalance, outstanding: closingBalance }, rows: filtered };
}

function listLedgerCustomers() {
  const sheet = ensureLedgerPartiesSheet();
  if (sheet.getLastRow() < 2) return [];
  return sheet.getRange(2, 1, sheet.getLastRow() - 1, 11).getDisplayValues().filter(r => r[0]).map(r => ({ name:r[0], mobile:r[1], notes:r[2], partyType:r[4] || 'Customer', address:r[5], gstNumber:r[6], city:r[7], state:r[8], photoData:r[9] || '', hidden:String(r[10]).toLowerCase() === 'true' }));
}

function getLedgerOverview(filters) {
  filters = filters || {};
  const parties = listLedgerCustomers();
  const sheet = ensureLedgerSheet();
  const entries = sheet.getLastRow() < 2 ? [] : sheet.getRange(2, 1, sheet.getLastRow() - 1, 8).getValues();
  return ledgerOverviewFromRows_(parties, entries, filters);
}
function ledgerOverviewFromRows_(parties, entries, filters) {
  filters = filters || {};
  const totals = {}, period = {}, active = {}, lastDate = {}, lastTs = {};
  const from = filters.fromDate || '', to = filters.toDate || '';
  entries.forEach(r => {
    const key=String(r[2]||'').trim().toLowerCase(),date=workspaceDate_(r[1]);if(!key)return;
    const ts = r[7] ? (new Date(r[7]).getTime() || 0) : 0;
    if(date && (!lastDate[key] || date > lastDate[key] || (date === lastDate[key] && ts > (lastTs[key] || 0)))){
      lastDate[key]=date;
      lastTs[key]=ts;
    }
    if(date&&(!from||date>=from)&&(!to||date<=to)){
      active[key]=true;if(!period[key])period[key]={gave:0,got:0};
      period[key].gave+=Math.round((Number(r[4])||0)*100);period[key].got+=Math.round((Number(r[5])||0)*100);
    }
    if(to&&date>to)return;if(!totals[key])totals[key]={gave:0,got:0};
    totals[key].gave+=Number(r[4])||0;totals[key].got+=Number(r[5])||0;
  });
  return parties.map(p => {const key=String(p.name).trim().toLowerCase(),t=totals[key]||{gave:0,got:0},v=period[key]||{gave:0,got:0};return {name:p.name,mobile:p.mobile,notes:p.notes,photoData:p.photoData||'',hidden:!!p.hidden,active:!!active[key],lastDate:lastDate[key]||'',lastTs:lastTs[key]||0,gave:Math.round(t.gave*100)/100,got:Math.round(t.got*100)/100,balance:Math.round((t.gave-t.got)*100)/100,periodGave:v.gave/100,periodGot:v.got/100};}).sort((a,b)=>{
    if(a.lastDate!==b.lastDate)return a.lastDate>b.lastDate?-1:1;
    if(a.lastTs!==b.lastTs)return b.lastTs-a.lastTs;
    return String(a.name||'').localeCompare(String(b.name||''),undefined,{sensitivity:'base'});
  });
}

function getLedgerSnapshot(filters) {
  const parties = listLedgerCustomers(), sheet = ensureLedgerSheet();
  const entries = sheet.getLastRow() < 2 ? [] : sheet.getRange(2,1,sheet.getLastRow()-1,8).getValues();
  return { parties, overview: ledgerOverviewFromRows_(parties,entries,filters || {}), filters: filters || {} };
}

// A lightweight ledger balance snapshot returned with saves so the app can
// refresh the book and party cards without two additional mobile API calls.
function getLedgerSyncOverview_(filters) {
  return getLedgerOverview(filters || {}).map(p => ({ name:p.name, gave:p.gave, got:p.got, balance:p.balance, active:p.active, lastDate:p.lastDate||'', lastTs:p.lastTs||0, periodGave:p.periodGave, periodGot:p.periodGot }));
}

function saveLedgerCustomer(form) {
  const name = String(form.name || '').trim();
  if (!name) throw new Error('Party name is required.');
  const sheet = ensureLedgerPartiesSheet();
  const rows = sheet.getLastRow() < 2 ? [] : sheet.getRange(2, 1, sheet.getLastRow() - 1, 4).getDisplayValues();
  const originalName = String(form.originalName || name).trim();
  const index = rows.findIndex(r => r[0].trim().toLowerCase() === originalName.toLowerCase());
  if (rows.some((r, i) => i !== index && r[0].trim().toLowerCase() === name.toLowerCase())) throw new Error('A party with this name already exists.');
  const previous = index >= 0 ? sheet.getRange(index + 2, 1, 1, 11).getDisplayValues()[0] : [];
  const photoData = form.photoData === undefined ? (previous[9] || '') : String(form.photoData || '');
  if (photoData && (!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(photoData) || photoData.length > 45000)) throw new Error('Contact photo is invalid or too large. Please select the contact again.');
  const record = [name, String(form.mobile || '').trim(), String(form.notes || '').trim(), new Date(), form.partyType === 'Supplier' ? 'Supplier' : 'Customer', form.address === undefined ? previous[5] || '' : String(form.address), form.gstNumber === undefined ? previous[6] || '' : String(form.gstNumber), form.city === undefined ? previous[7] || '' : String(form.city), form.state === undefined ? previous[8] || '' : String(form.state), photoData, form.hidden === undefined ? String(previous[10] || '').toLowerCase() === 'true' : !!form.hidden];
  const standalone = isLedgerStandalone_();
  if (index >= 0) {
    sheet.getRange(index + 2, 1, 1, 11).setValues([record]);
    if (originalName.toLowerCase() !== name.toLowerCase()) {
      if (!standalone) {
        const bills=ensureBillsSheet_();
        if(bills.getLastRow()>1){const names=bills.getRange(2,4,bills.getLastRow()-1,1),values=names.getValues();values.forEach(r=>{if(String(r[0]).trim().toLowerCase()===originalName.toLowerCase())r[0]=name;});names.setValues(values);}
      }
      const ledger = ensureLedgerSheet();
      if (ledger.getLastRow() > 1) {
        const partyCells = ledger.getRange(2, 3, ledger.getLastRow() - 1, 1);
        const partyNames = partyCells.getDisplayValues();
        partyNames.forEach(r => { if (String(r[0]).trim().toLowerCase() === originalName.toLowerCase()) r[0] = name; });
        partyCells.setValues(partyNames);
      }
    }
  } else sheet.appendRow(record);
  if (!standalone && record[4] === 'Customer') syncLedgerCustomerToInvoiceCustomer_(originalName, record);
  return { name, updated: index >= 0 };
}

function syncLedgerCustomerToInvoiceCustomer_(originalName, party) {
  const sheet = ensureCustomersSheet();
  const last = sheet.getLastRow();
  const rows = last < 2 ? [] : sheet.getRange(2, 1, last - 1, 7).getDisplayValues();
  const oldName = String(originalName || party[0]).trim().toLowerCase();
  const newName = String(party[0]).trim().toLowerCase();
  let index = rows.findIndex(row => String(row[0]).trim().toLowerCase() === oldName);
  if (index < 0) index = rows.findIndex(row => String(row[0]).trim().toLowerCase() === newName);
  const customer = [party[0], party[5], party[1], party[6], party[7], party[8], party[9] || ''];
  if (index >= 0) sheet.getRange(index + 2, 1, 1, 7).setValues([customer]);
  else sheet.appendRow(customer);
}

function setLedgerCustomerHidden(name, hidden) {
  const party = String(name || '').trim();
  if (!party) throw new Error('Party name is required.');
  const sheet = ensureLedgerPartiesSheet();
  const names = sheet.getLastRow() < 2 ? [] : sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getDisplayValues().flat();
  const index = names.findIndex(x => x.trim().toLowerCase() === party.toLowerCase());
  if (index < 0) throw new Error('Party not found.');
  sheet.getRange(index + 2, 11).setValue(!!hidden);
  return { name: names[index], hidden: !!hidden };
}

function deleteLedgerCustomer(name) {
  const party = String(name || '').trim();
  if (!party) throw new Error('Party name is required.');
  const ledger = ensureLedgerSheet();
  const entries = ledger.getLastRow() < 2 ? [] : ledger.getRange(2, 3, ledger.getLastRow() - 1, 1).getDisplayValues().flat();
  const sheet = ensureLedgerPartiesSheet();
  const names = sheet.getLastRow() < 2 ? [] : sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getDisplayValues().flat();
  const index = names.findIndex(x => x.trim().toLowerCase() === party.toLowerCase());
  if (index < 0) throw new Error('Party not found.');
  if (entries.some(x => x.trim().toLowerCase() === party.toLowerCase())) {
    sheet.getRange(index + 2, 11).setValue(true);
    return { deleted: false, hidden: true, preservedEntries: true, name: names[index] };
  }
  sheet.deleteRow(index + 2);
  return { deleted: true, name: party };
}

function mergeLedgerCustomers(form, overviewFilters) {
  const opts = form && typeof form === 'object' ? form : {};
  const sourceInput = String(opts.sourceName || opts.fromName || '').trim();
  const targetInput = String(opts.targetName || opts.toName || '').trim();
  if (!sourceInput || !targetInput) throw new Error('Choose both parties to merge.');
  const sourceKey = sourceInput.toLowerCase(), targetKey = targetInput.toLowerCase();
  if (sourceKey === targetKey) throw new Error('Choose two different Ledger parties to merge.');

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const partiesSheet = ensureLedgerPartiesSheet();
    const partyCount = partiesSheet.getLastRow() < 2 ? 0 : partiesSheet.getLastRow() - 1;
    const rawPartyRows = partyCount ? partiesSheet.getRange(2, 1, partyCount, 11).getValues() : [];
    const dispPartyRows = partyCount ? partiesSheet.getRange(2, 1, partyCount, 11).getDisplayValues() : [];
    const targetIndex = dispPartyRows.findIndex(r => String(r[0] || '').trim().toLowerCase() === targetKey);
    if (targetIndex < 0) throw new Error('Target Ledger party not found: ' + targetInput);
    const sourceIndex = dispPartyRows.findIndex(r => String(r[0] || '').trim().toLowerCase() === sourceKey);

    const ledger = ensureLedgerSheet();
    const allocCol = ledgerAllocationCol_(ledger, false);
    const ledgerCount = ledger.getLastRow() < 2 ? 0 : ledger.getLastRow() - 1;
    const ledgerWidth = allocCol || 10;
    const ledgerDisp = ledgerCount ? ledger.getRange(2, 1, ledgerCount, ledgerWidth).getDisplayValues() : [];
    const ledgerNameVals = ledgerCount ? ledger.getRange(2, 3, ledgerCount, 1).getValues() : [];

    const movedEntryIds = new Set(), allocatedBillIds = new Set();
    const targetName = String(dispPartyRows[targetIndex][0] || targetInput).trim();
    const sourceName = sourceIndex >= 0 ? String(dispPartyRows[sourceIndex][0] || sourceInput).trim() : sourceInput;

    ledgerDisp.forEach((r, idx) => {
      if (String(r[2] || '').trim().toLowerCase() === sourceKey) {
        ledgerNameVals[idx][0] = targetName;
        if (r[0]) movedEntryIds.add(String(r[0]).trim());
        const alloc = allocCol ? String(r[allocCol - 1] || '').trim() : '';
        parseBillAllocations_(alloc, 0).forEach(a => allocatedBillIds.add(a.billId));
      }
    });

    if (sourceIndex < 0 && !movedEntryIds.size) {
      throw new Error('Source Ledger party not found: ' + sourceInput);
    }

    const tDisp = dispPartyRows[targetIndex], tRaw = rawPartyRows[targetIndex];
    const sDisp = sourceIndex >= 0 ? dispPartyRows[sourceIndex] : ['', '', '', '', 'Customer', '', '', '', '', '', ''];
    const sRaw = sourceIndex >= 0 ? rawPartyRows[sourceIndex] : [];

    const pick = (a, b) => String(a || '').trim() || String(b || '').trim();
    const mobile = opts.mobile !== undefined ? String(opts.mobile || '').trim() : pick(tDisp[1], sDisp[1]);
    const address = opts.address !== undefined ? String(opts.address || '').trim() : pick(tDisp[5], sDisp[5]);
    const gstNumber = opts.gstNumber !== undefined ? String(opts.gstNumber || '').trim() : pick(tDisp[6], sDisp[6]);
    const city = opts.city !== undefined ? String(opts.city || '').trim() : pick(tDisp[7], sDisp[7]);
    const state = opts.state !== undefined ? String(opts.state || '').trim() : pick(tDisp[8], sDisp[8]);
    const partyType = (opts.partyType || tDisp[4]) === 'Supplier' ? 'Supplier' : 'Customer';
    const photoData = opts.photoData !== undefined ? String(opts.photoData || '') : (tDisp[9] || sDisp[9] || '');
    if (photoData && (!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(photoData) || photoData.length > 45000)) {
      throw new Error('Contact photo is invalid or too large. Please select the contact again.');
    }

    let mergedNotes = '';
    if (opts.notes !== undefined) {
      mergedNotes = String(opts.notes || '').trim();
    } else {
      const seenNotes = new Set(), noteLines = [];
      const addNote = text => {
        String(text || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean).forEach(line => {
          const k = line.toLowerCase();
          if (!seenNotes.has(k)) { seenNotes.add(k); noteLines.push(line); }
        });
      };
      addNote(tDisp[2]);
      addNote(sDisp[2]);
      const tMob = String(tDisp[1] || '').trim(), sMob = String(sDisp[1] || '').trim();
      if (sMob && sMob !== mobile) addNote('Alt mobile: ' + sMob);
      if (tMob && tMob !== mobile) addNote('Alt mobile: ' + tMob);
      const tAddr = String(tDisp[5] || '').trim(), sAddr = String(sDisp[5] || '').trim();
      if (sAddr && sAddr.toLowerCase() !== address.toLowerCase()) addNote('Alt address: ' + sAddr);
      if (tAddr && tAddr.toLowerCase() !== address.toLowerCase()) addNote('Alt address: ' + tAddr);
      const tGst = String(tDisp[6] || '').trim(), sGst = String(sDisp[6] || '').trim();
      if (sGst && sGst.toLowerCase() !== gstNumber.toLowerCase()) addNote('Alt GSTIN: ' + sGst);
      if (tGst && tGst.toLowerCase() !== gstNumber.toLowerCase()) addNote('Alt GSTIN: ' + tGst);
      const tCity = String(tDisp[7] || '').trim(), sCity = String(sDisp[7] || '').trim();
      if (sCity && sCity.toLowerCase() !== city.toLowerCase()) addNote('Alt city: ' + sCity);
      if (tCity && tCity.toLowerCase() !== city.toLowerCase()) addNote('Alt city: ' + tCity);
      const tState = String(tDisp[8] || '').trim(), sState = String(sDisp[8] || '').trim();
      if (sState && sState.toLowerCase() !== state.toLowerCase()) addNote('Alt state: ' + sState);
      if (tState && tState.toLowerCase() !== state.toLowerCase()) addNote('Alt state: ' + tState);
      mergedNotes = noteLines.join('\n');
    }

    const toDate = v => { const d = v instanceof Date ? v : new Date(v || ''); return isNaN(d.getTime()) ? null : d; };
    const tDate = toDate(tRaw[3]), sDate = toDate(sRaw[3]);
    const createdAt = tDate && sDate ? (tDate.getTime() <= sDate.getTime() ? tDate : sDate) : (tDate || sDate || new Date());

    const mergedRecord = [targetName, mobile, mergedNotes, createdAt, partyType, address, gstNumber, city, state, photoData, false];
    partiesSheet.getRange(targetIndex + 2, 1, 1, 11).setValues([mergedRecord]);

    if (movedEntryIds.size) {
      ledger.getRange(2, 3, ledgerCount, 1).setValues(ledgerNameVals);
    }

    const standalone = isLedgerStandalone_();
    const bills = ensureBillsSheet_();
    const billCount = bills.getLastRow() < 2 ? 0 : bills.getLastRow() - 1;
    if (billCount) {
      const billRows = bills.getRange(2, 1, billCount, 14).getValues();
      let billsChanged = false;
      const nextBillNames = billRows.map(b => {
        const bParty = String(b[3] || '').trim().toLowerCase();
        const linkedId = String(b[13] || '').trim(), billId = String(b[0] || '').trim();
        const shouldMove = bParty === sourceKey && (!standalone || movedEntryIds.has(linkedId) || allocatedBillIds.has(billId));
        if (shouldMove) { billsChanged = true; return [targetName]; }
        return [b[3]];
      });
      if (billsChanged) bills.getRange(2, 4, billCount, 1).setValues(nextBillNames);
    }

    if (!standalone && partyType === 'Customer') {
      const cSheet = ensureCustomersSheet();
      const cLast = cSheet.getLastRow();
      const cRows = cLast < 2 ? [] : cSheet.getRange(2, 1, cLast - 1, 7).getDisplayValues();
      const tIdx = cRows.findIndex(r => String(r[0] || '').trim().toLowerCase() === targetKey);
      const sIdx = cRows.findIndex(r => String(r[0] || '').trim().toLowerCase() === sourceKey);
      if (tIdx >= 0 && sIdx >= 0 && tIdx !== sIdx) cSheet.deleteRow(sIdx + 2);
      syncLedgerCustomerToInvoiceCustomer_(sIdx >= 0 && tIdx < 0 ? sourceName : targetName, mergedRecord);
    }

    if (sourceIndex >= 0) {
      partiesSheet.deleteRow(sourceIndex + 2);
    }

    const ledgerSync = getLedgerSnapshot(overviewFilters || {});
    return {
      merged: true,
      sourceName,
      targetName,
      movedCount: movedEntryIds.size,
      party: ledgerSync.parties.find(p => String(p.name || '').trim().toLowerCase() === targetKey) || null,
      parties: ledgerSync.parties,
      overview: ledgerSync.overview,
      ledgerSync
    };
  } finally {
    lock.releaseLock();
  }
}

function ensureLedgerPartiesSheet() {
  const ss = SpreadsheetApp.openById(tenantSpreadsheetId_());
  let sheet = ss.getSheetByName('Ledger Parties');
  if (!sheet) { sheet = ss.insertSheet('Ledger Parties'); sheet.getRange(1, 1, 1, 5).setValues([['Party Name','Mobile','Notes','Created At','Party Type']]).setFontWeight('bold'); sheet.setFrozenRows(1); }
  else if (!sheet.getRange(1, 5).getValue()) sheet.getRange(1, 5).setValue('Party Type');
  sheet.getRange(1, 6, 1, 6).setValues([['Address','GSTIN','City','State','Profile Photo','Hidden']]);
  return sheet;
}

function importLedgerCustomers(names) {
  if (!Array.isArray(names) || !names.length) throw new Error('Select customers to import.');
  const source = getCustomers();
  const existing = listLedgerCustomers().map(p => p.name.toLowerCase());
  let imported = 0, skipped = 0;
  names.forEach(name => {
    const c = source.find(p => p.name === name);
    if (!c) throw new Error('Customer not found: ' + name);
    if (existing.includes(c.name.toLowerCase())) { skipped++; return; }
    saveLedgerCustomer({ name:c.name, mobile:c.cellNo, address:c.address, gstNumber:c.gstNumber, city:c.city, state:c.state, partyType:'Customer' });
    existing.push(c.name.toLowerCase()); imported++;
  });
  return { imported, skipped };
}

function ensureLedgerSheet() {
  const ss = SpreadsheetApp.openById(tenantSpreadsheetId_());
  let sheet = ss.getSheetByName('Ledger');
  if (!sheet) {
    sheet = ss.insertSheet('Ledger');
    sheet.getRange(1, 1, 1, 8).setValues([['Entry ID','Date','Customer','Description','Debit','Credit','Invoice No.','Created At']]).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  sheet.getRange(1, 7).setValue('Invoice No.');
  sheet.getRange(1, 9).setValue('Reference');
  sheet.getRange(1, 10).setValue('Picture URL');
  return sheet;
}

function saveLedgerEntry(form, overviewFilters) {
  const date = form.date ? new Date(form.date + 'T00:00:00+05:30') : new Date();
  const customer = String(form.customer || '').trim();
  const description = form.kind === 'got' ? 'You got' : 'You gave';
  const amount = Math.round((Number(form.amount) || 0) * 100) / 100;
  if (!['gave','got'].includes(form.kind)) throw new Error('Choose You Gave or You Got.');
  const debit = form.kind === 'gave' ? amount : 0;
  const credit = form.kind === 'got' ? amount : 0;
  if (!customer) throw new Error('Select a party first.');
  const party = listLedgerCustomers().find(p => p.name.toLowerCase() === customer.toLowerCase());
  if (!party) throw new Error('Create this party in Ledger before adding entries.');
  if (party.hidden) setLedgerCustomerHidden(customer, false);
  if (!Number.isFinite(amount) || amount <= 0) throw new Error('Enter an amount greater than zero.');
  const id = 'LED-' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyyMMdd-HHmmss') + '-' + Utilities.getUuid();
  const pictureUrl = saveLedgerPicture_(form);
  const billId = String(form.billId || '').trim();
  const isFifo = billId === 'auto' || (form.autoAllocateBills === true && !billId);
  let allocatedBill = null, fifoAlloc = null;
  if (isFifo) {
    if (form.kind !== 'got') throw new Error('Allocated bill payments must remain You Got.');
    fifoAlloc = allocateBillsFifo_(customer, amount, '');
  } else if (billId) {
    if (form.kind !== 'got') throw new Error('Allocated bill payments must remain You Got.');
    allocatedBill = validateBillPayment_(billId, customer, amount, '');
  }
  const ledger = ensureLedgerSheet();
  const autoRef = fifoAlloc && fifoAlloc.allocs.length ? fifoAlloc.allocs.map(a => a.billNumber).filter(Boolean).join(', ') : (allocatedBill ? String(allocatedBill[1] || '') : '');
  const refText = String(form.reference || '').trim() || autoRef;
  const allocCellVal = fifoAlloc ? fifoAlloc.allocValue : (allocatedBill ? String(allocatedBill[0]) : '');
  if (allocCellVal) {
    const allocCol = ledgerAllocationCol_(ledger, true);
    const row = [id, date, customer, description, 0, amount, refText, new Date(), String(form.paymentMode || 'Cash'), pictureUrl];
    while (row.length < allocCol - 1) row.push('');
    row[allocCol - 1] = allocCellVal;
    ledger.appendRow(row);
  } else {
    ledger.appendRow([id, date, customer, description, debit, credit, refText, new Date(), String(form.paymentMode || 'Cash'), pictureUrl]);
  }
  const allocatedList = fifoAlloc ? fifoAlloc.allocs : (allocatedBill ? [{ billId: String(allocatedBill[0]), billNumber: String(allocatedBill[1] || ''), amount }] : []);
  const firstAllocatedId = allocatedList.length ? allocatedList[0].billId : '';
  const out = { entryId: id, allocatedBillId: firstAllocatedId, allocatedBills: allocatedList, ledger: getLedger({ customer, fromDate:overviewFilters && overviewFilters.fromDate, toDate:overviewFilters && overviewFilters.toDate }), overview: getLedgerSyncOverview_(overviewFilters) };
  if (allocatedList.length || isFifo) out.bills = listBills();
  return out;
}

function deleteLedgerEntry(entryId, bookFilters, overviewFilters) {
  const id=String(entryId||'').trim();if(!id)throw new Error('Transaction ID is required.');
  if(billPaidAmount_(id,'')>0)throw new Error('This bill has allocated payments. Delete this bill from Sales Bills or remove its payment allocations first.');
  const lock=LockService.getScriptLock(), alreadyLocked=typeof lock.hasLock==='function'&&lock.hasLock();if(!alreadyLocked)lock.waitLock(30000);
  try {
    const sheet=ensureLedgerSheet(), rows=sheet.getLastRow()<2?[]:sheet.getRange(2,1,sheet.getLastRow()-1,3).getValues();
    const index=rows.findIndex(row=>String(row[0])===id);
    const customer=String(bookFilters&&bookFilters.customer||index>=0&&rows[index][2]||'');
    if(index>=0)sheet.deleteRow(index+2);
    let unlinkedBillId='';
    const ss=typeof SpreadsheetApp!=='undefined'&&typeof tenantSpreadsheetId_==='function'?SpreadsheetApp.openById(tenantSpreadsheetId_()):null;
    const bills=ss&&typeof ss.getSheetByName==='function'?ss.getSheetByName('Bills'):null;
    if(bills&&bills.getLastRow()>=2){
      const billRows=bills.getRange(2,1,bills.getLastRow()-1,14).getValues();
      for(let b=0;b<billRows.length;b++){
        const linkedId=String(billRows[b][13]||'').trim();
        if(linkedId===id||(String(billRows[b][0]||'').trim()===id&&linkedId)){
          bills.getRange(b+2,14).setValue('');
          unlinkedBillId=String(billRows[b][0]||'');
        }
      }
    }
    const result={deleted:true,entryId:id,alreadyDeleted:index<0,unlinkedBillId};
    // Rollback callers only need removal; interactive callers receive the refreshed views.
    if(bookFilters){result.ledger=getLedger({...bookFilters,customer});result.ledgerSync=getLedgerSnapshot(overviewFilters||{});}
    return result;
  } finally {if(!alreadyLocked)lock.releaseLock();}
}

function updateLedgerEntry(form, overviewFilters) {
  const entryId = String(form.entryId || '').trim();
  if (!entryId) throw new Error('Entry ID is required.');
  const customer = String(form.customer || '').trim();
  const amount = Math.round((Number(form.amount) || 0) * 100) / 100;
  const party = listLedgerCustomers().find(p => p.name.toLowerCase() === customer.toLowerCase());
  if (!customer || !party) throw new Error('Select a saved ledger party.');
  if (party.hidden) setLedgerCustomerHidden(customer, false);
  if (!Number.isFinite(amount) || amount <= 0 || !['gave','got'].includes(form.kind)) throw new Error('Choose You Gave or You Got and enter an amount greater than zero.');
  const sheet = ensureLedgerSheet();
  const ids = sheet.getLastRow() < 2 ? [] : sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getDisplayValues().flat();
  const index = ids.findIndex(id => id === entryId);
  if (index < 0) throw new Error('Ledger entry not found.');
  const existingRow = sheet.getRange(index + 2, 1, 1, 10).getValues()[0];
  const existingDesc = String(existingRow[3] || '');
  const existingMode = String(existingRow[8] || '').trim();
  const existingKind = Number(existingRow[4]) > 0 ? 'gave' : 'got';
  const existingAmt = Math.round((Number(existingRow[4]) || Number(existingRow[5]) || 0) * 100) / 100;
  const billsSheet = ensureBillsSheet_();
  const billRows = billsSheet.getLastRow() < 2 ? [] : billsSheet.getRange(2, 1, billsSheet.getLastRow() - 1, 14).getValues();
  const linkedBillRow = billRows.find(b => String(b[0] || '').trim() === entryId || String(b[13] || '').trim() === entryId);
  const isBillEntry = !!linkedBillRow || /^BILL-/.test(entryId) || existingMode.toLowerCase() === 'bill';
  const paidOnEntry = billPaidAmount_(entryId, '');
  const financialsUnchanged = customer.toLowerCase() === String(existingRow[2] || '').trim().toLowerCase() && form.kind === existingKind && Math.round(amount * 100) === Math.round(existingAmt * 100);
  if (paidOnEntry > 0 && !financialsUnchanged) throw new Error('Edit this bill from Sales Bills to keep its allocated payments synchronized.');
  if (isBillEntry && !financialsUnchanged) throw new Error('Edit this bill from Sales Bills to change its customer or amount.');
  const customDesc = String(form.description || '').trim();
  const description = isBillEntry
    ? (existingDesc && !/^You (gave|got)$/i.test(existingDesc) ? existingDesc : (customDesc || (form.kind === 'got' ? 'You got' : 'You gave')))
    : (form.kind === 'got' ? 'You got' : 'You gave');
  let allocCol = ledgerAllocationCol_(sheet, false);
  const allocatedBill = allocCol ? String(sheet.getRange(index + 2, allocCol).getValue() || '') : '';
  const rawNextBillId = form.billId !== undefined ? String(form.billId || '').trim() : (allocatedBill.startsWith('[') ? 'auto' : allocatedBill);
  const isFifo = rawNextBillId === 'auto' || (form.autoAllocateBills === true && !rawNextBillId);
  // Correcting a date, note or photo must not move money between bills. Only a changed
  // customer, amount or direction is allocated again from the oldest open bill.
  const keepAllocation = isFifo && form.kind === 'got' && financialsUnchanged && !!allocatedBill;
  let linkedBill = null, fifoAlloc = null, nextBillCell = '';
  if (keepAllocation) {
    const bills = new Map(billRows.map(b => [String(b[0] || '').trim(), String(b[1] || '')]));
    fifoAlloc = { allocs: parseBillAllocations_(allocatedBill, amount).map(a => ({ billId: a.billId, billNumber: bills.get(a.billId) || '', amount: a.amount })), allocValue: allocatedBill };
    nextBillCell = allocatedBill;
  } else if (form.kind === 'gave') {
    if (rawNextBillId && form.billId !== '') throw new Error('An allocated bill payment must remain You Got.');
    nextBillCell = '';
  } else if (isFifo) {
    fifoAlloc = allocateBillsFifo_(customer, amount, entryId);
    nextBillCell = fifoAlloc.allocValue;
  } else if (rawNextBillId) {
    linkedBill = validateBillPayment_(rawNextBillId, customer, amount, entryId);
    nextBillCell = rawNextBillId;
  }
  const date = form.date ? new Date(form.date + 'T00:00:00+05:30') : new Date();
  const debit = form.kind === 'gave' ? amount : 0, credit = form.kind === 'got' ? amount : 0;
  const pictureUrl = form.pictureData ? saveLedgerPicture_(form) : String(existingRow[9] || '');
  const autoRef = fifoAlloc && fifoAlloc.allocs.length ? fifoAlloc.allocs.map(a => a.billNumber).filter(Boolean).join(', ') : (linkedBill && form.billId !== undefined ? String(linkedBill[1] || '') : '');
  const refText = String(form.reference || '').trim() || autoRef;
  const nextPaymentMode = isBillEntry && existingMode.toLowerCase() === 'bill' ? 'Bill' : String(form.paymentMode || 'Cash');
  sheet.getRange(index + 2, 1, 1, 10).setValues([[entryId, date, customer, description, debit, credit, refText, new Date(), nextPaymentMode, pictureUrl]]);
  if (form.billId !== undefined || form.kind === 'gave' || isFifo) {
    if (!allocCol && nextBillCell) allocCol = ledgerAllocationCol_(sheet, true);
    if (allocCol) sheet.getRange(index + 2, allocCol).setValue(nextBillCell);
  }
  const allocatedList = fifoAlloc ? fifoAlloc.allocs : (linkedBill ? [{ billId: String(linkedBill[0]), billNumber: String(linkedBill[1] || ''), amount }] : []);
  const firstAllocatedId = allocatedList.length ? allocatedList[0].billId : (nextBillCell && !nextBillCell.startsWith('[') ? nextBillCell : '');
  const out = { entryId, updated: true, allocatedBillId: firstAllocatedId, allocatedBills: allocatedList, ledger: getLedger({ customer, fromDate:overviewFilters && overviewFilters.fromDate, toDate:overviewFilters && overviewFilters.toDate }), overview: getLedgerSyncOverview_(overviewFilters) };
  if (allocatedBill || nextBillCell || isFifo) out.bills = listBills();
  return out;
}

function sanitizeSalesBillItemsJson_(raw) {
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw || '[]') : raw;
    if (!Array.isArray(parsed)) return '[]';
    const clean = [];
    for (let i = 0; i < parsed.length && clean.length < 200; i++) {
      const it = parsed[i] || {};
      const name = String(it.name || it.itemName || '').replace(/[ \t\u00A0]+/g, ' ').trim().slice(0, 120);
      if (!name) continue;
      const pcs = Math.max(0, Math.round(Number(it.pcs) || 0));
      const price = Math.max(0, Math.round((Number(it.price) || 0) * 100) / 100);
      clean.push({ name, pcs, price });
    }
    return JSON.stringify(clean);
  } catch (_) {
    return '[]';
  }
}

function isLedgerStandalone_() {
  const p = tenantProperties_().getProperties();
  if (String(p.ledgerStandalonePolicy || '') !== 'v2') return false;
  const raw = p.ledgerStandalone === undefined || p.ledgerStandalone === '' ? 'false' : p.ledgerStandalone;
  return String(raw).trim().toLowerCase() !== 'false';
}

function getSettings() {
  const p = tenantProperties_().getProperties();
  return { businessName:p.businessName || (mobileTenant_ && !mobileTenant_.legacy ? 'Your business' : 'SVS SLATES & ENAMEL TRADERS'), businessAddress:p.businessAddress || '', businessPhone:p.businessPhone || '', businessGstin:p.businessGstin || '', businessEmail:p.businessEmail || '', businessUpiId:p.businessUpiId || '', businessUpiQrData:p.businessUpiQrData || '', salesBillItems:sanitizeSalesBillItemsJson_(p.salesBillItems || '[]'), invoicePrefix:p.invoicePrefix || 'INV', invoiceStartNumber:p.invoiceStartNumber || '1', invoiceSeriesYear:p.invoiceSeriesYear || '', ledgerStandalone:isLedgerStandalone_() ? 'true' : 'false', ledgerStandalonePolicy:String(p.ledgerStandalonePolicy || '') };
}

function saveSettings(settings) {
  const allowed = ['businessName','businessAddress','businessPhone','businessGstin','businessEmail','businessUpiId','businessUpiQrData','salesBillItems','invoicePrefix','invoiceStartNumber','invoiceSeriesYear','ledgerStandalone','ledgerStandalonePolicy'];
  const p = {}; allowed.forEach(k => {
    if (settings[k] === undefined) return;
    if (k === 'businessUpiId') p[k] = String(settings[k] || '').trim().replace(/\s+/g, '');
    else if (k === 'businessUpiQrData') {
      const raw = String(settings[k] || '').trim();
      p[k] = (!raw || (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(raw) && raw.length <= 300000)) ? raw : '';
    } else if (k === 'salesBillItems') {
      p[k] = sanitizeSalesBillItemsJson_(settings[k]);
    } else if (k === 'ledgerStandalone') {
      p[k] = String(settings[k]).trim().toLowerCase() === 'false' ? 'false' : 'true';
      p.ledgerStandalonePolicy = 'v2';
    } else if (k === 'ledgerStandalonePolicy') {
      if (String(settings[k] || '') === 'v2') p[k] = 'v2';
    } else p[k] = String(settings[k] || '').trim();
  });
  tenantProperties_().setProperties(p, false);
  return getSettings();
}

function getCashbook(filters) {
  const f = filters || {};
  const props = tenantProperties_().getProperties();
  const entries = [];
  Object.keys(props).forEach(key => {
    if (key.indexOf('cb:') !== 0) return;
    try {
      const item = JSON.parse(props[key]);
      if (!item || !item.entryId) return;
      entries.push({
        entryId: String(item.entryId),
        date: String(item.date || ''),
        kind: item.kind === 'in' ? 'in' : 'out',
        amount: Math.round((Number(item.amount) || 0) * 100) / 100,
        name: String(item.name || ''),
        invoiceNo: String(item.invoiceNo || ''),
        category: String(item.category || 'General'),
        note: String(item.note || ''),
        paymentMode: String(item.paymentMode || 'Cash'),
        pictureUrl: String(item.pictureUrl || ''),
        ledgerEntryId: String(item.ledgerEntryId || ''),
        createdAt: Number(item.createdAt) || 0,
        updatedAt: Number(item.updatedAt) || 0
      });
    } catch (ignored) {}
  });
  entries.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt - a.createdAt));
  let totalInCents = 0, totalOutCents = 0, periodInCents = 0, periodOutCents = 0;
  const from = String(f.fromDate || '').trim();
  const to = String(f.toDate || '').trim();
  const kind = String(f.kind || '').trim();
  const q = String(f.query || '').trim().toLowerCase();
  const filtered = [];
  entries.forEach(item => {
    const cents = Math.round(item.amount * 100);
    if (item.kind === 'in') totalInCents += cents; else totalOutCents += cents;
    if (from && item.date < from) return;
    if (to && item.date > to) return;
    if (kind && kind !== 'all' && item.kind !== kind) return;
    if (q && ![item.name, item.invoiceNo, item.category, item.note, item.date, item.paymentMode, item.amount.toFixed(2)].join(' ').toLowerCase().includes(q)) return;
    if (item.kind === 'in') periodInCents += cents; else periodOutCents += cents;
    filtered.push(item);
  });
  return {
    entries: filtered,
    summary: {
      totalIn: totalInCents / 100,
      totalOut: totalOutCents / 100,
      balance: (totalInCents - totalOutCents) / 100,
      periodIn: periodInCents / 100,
      periodOut: periodOutCents / 100,
      periodNet: (periodInCents - periodOutCents) / 100,
      count: filtered.length,
      totalCount: entries.length
    }
  };
}

function syncCashbookEntryToSupplierLedger_(record, prevLedgerId) {
  const targetName = String(record.name || '').trim();
  const supplier = targetName ? listLedgerCustomers().find(p =>
    String(p.partyType || 'Customer') === 'Supplier' &&
    String(p.name || '').trim().toLowerCase() === targetName.toLowerCase()
  ) : null;
  const sheet = ensureLedgerSheet();
  const ids = sheet.getLastRow() < 2 ? [] : sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getDisplayValues().flat();
  const existingIdx = prevLedgerId ? ids.findIndex(id => id === prevLedgerId) : -1;
  if (!supplier) {
    if (existingIdx >= 0) sheet.deleteRow(existingIdx + 2);
    return { ledgerEntryId: '', syncedSupplier: '' };
  }
  if (supplier.hidden) setLedgerCustomerHidden(supplier.name, false);
  const ledgerKind = record.kind === 'out' ? 'gave' : 'got';
  const desc = (ledgerKind === 'got' ? 'You got' : 'You gave') + (record.note ? ' · ' + record.note : ' · Cashbook');
  const debit = ledgerKind === 'gave' ? record.amount : 0;
  const credit = ledgerKind === 'got' ? record.amount : 0;
  const ledgerDate = new Date(record.date + 'T00:00:00+05:30');
  const ledgerEntryId = (existingIdx >= 0 && prevLedgerId)
    ? prevLedgerId
    : ('LED-' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyyMMdd-HHmmss') + '-' + Utilities.getUuid());
  const rowValues = [ledgerEntryId, ledgerDate, supplier.name, desc, debit, credit, String(record.invoiceNo || '').trim(), new Date(), String(record.paymentMode || 'Cash'), String(record.pictureUrl || '')];
  if (existingIdx >= 0) sheet.getRange(existingIdx + 2, 1, 1, 10).setValues([rowValues]);
  else sheet.appendRow(rowValues);
  return { ledgerEntryId, syncedSupplier: supplier.name };
}

function saveCashbookEntry(form, filters) {
  const f = form || {};
  const kind = f.kind === 'in' ? 'in' : f.kind === 'out' ? 'out' : '';
  if (!kind) throw new Error('Choose Cash In or Cash Out.');
  const amount = Math.round((Number(f.amount) || 0) * 100) / 100;
  if (!Number.isFinite(amount) || amount <= 0) throw new Error('Enter an amount greater than zero.');
  const date = String(f.date || '').trim() || Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Enter a valid date (YYYY-MM-DD).');
  const name = String(f.name || '').trim().slice(0, 120);
  const invoiceNo = String(f.invoiceNo || '').trim().slice(0, 60);
  const category = String(f.category || '').trim().slice(0, 60) || (kind === 'in' ? 'Cash In' : 'Expense');
  const note = String(f.note || '').trim().slice(0, 240);
  const paymentMode = String(f.paymentMode || 'Cash').trim().slice(0, 32) || 'Cash';
  const existingId = String(f.entryId || '').trim();
  if (existingId && !/^CB-[A-Za-z0-9-]+$/.test(existingId)) throw new Error('Invalid cashbook entry ID.');
  const entryId = existingId || ('CB-' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyyMMdd-HHmmss') + '-' + Utilities.getUuid());
  const props = tenantProperties_();
  let createdAt = Date.now(), prevPictureUrl = '', prevLedgerId = '';
  const prevRaw = props.getProperty('cb:' + entryId);
  if (prevRaw) {
    try {
      const prev = JSON.parse(prevRaw);
      if (prev && Number(prev.createdAt)) createdAt = Number(prev.createdAt);
      if (prev && prev.pictureUrl) prevPictureUrl = String(prev.pictureUrl);
      if (prev && prev.ledgerEntryId) prevLedgerId = String(prev.ledgerEntryId);
    } catch (ignored) {}
  }
  const pictureUrl = f.removePhoto ? '' : (f.pictureData ? saveLedgerPicture_(f) : (prevPictureUrl || String(f.pictureUrl || '')));
  const record = { entryId, date, kind, amount, name, invoiceNo, category, note, paymentMode, pictureUrl, ledgerEntryId: prevLedgerId, createdAt, updatedAt: Date.now() };
  const standalone = isLedgerStandalone_();
  const syncRes = standalone ? { ledgerEntryId: prevLedgerId || '', syncedSupplier: false } : syncCashbookEntryToSupplierLedger_(record, prevLedgerId);
  record.ledgerEntryId = syncRes.ledgerEntryId;
  props.setProperties({ ['cb:' + entryId]: JSON.stringify(record) }, false);
  return { entryId, updated: !!prevRaw, entry: record, syncedSupplier: syncRes.syncedSupplier, standalone, cashbook: getCashbook(filters || {}) };
}

function deleteCashbookEntry(entryId, filters) {
  const id = String(entryId || '').trim();
  if (!/^CB-[A-Za-z0-9-]+$/.test(id)) throw new Error('Invalid cashbook entry ID.');
  const props = tenantProperties_();
  const prevRaw = props.getProperty('cb:' + id);
  const existed = !!prevRaw;
  if (prevRaw) {
    try {
      const prev = JSON.parse(prevRaw);
      if (!isLedgerStandalone_() && prev && prev.ledgerEntryId) {
        const sheet = ensureLedgerSheet();
        if (sheet.getLastRow() >= 2) {
          const ids = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getDisplayValues().flat();
          const idx = ids.findIndex(v => v === prev.ledgerEntryId);
          if (idx >= 0) sheet.deleteRow(idx + 2);
        }
      }
    } catch (ignored) {}
  }
  if (existed) props.deleteProperty('cb:' + id);
  return { deleted: true, entryId: id, alreadyDeleted: !existed, cashbook: getCashbook(filters || {}) };
}

function restoreSheetPlan_(destination, source, keyFn) {
  const sourceLastRow = source.getLastRow(), sourceLastColumn = source.getLastColumn();
  if (sourceLastRow < 2 || sourceLastColumn < 1) return { rows: [], missing: 0 };
  const sourceValues = source.getRange(2, 1, sourceLastRow - 1, sourceLastColumn).getValues().filter(row => row.some(value => value !== '' && value !== null));
  if (!sourceValues.length) return { rows: [], missing: 0 };
  const destinationLastRow = destination.getLastRow(), destinationLastColumn = destination.getLastColumn();
  const width = Math.max(sourceLastColumn, destinationLastColumn, sourceValues.reduce((max, row) => Math.max(max, row.length), 0));
  const current = destinationLastRow > 1 && destinationLastColumn > 0
    ? destination.getRange(2, 1, destinationLastRow - 1, destinationLastColumn).getValues().filter(row => row.some(value => value !== '' && value !== null))
    : [];
  const byKey = Object.create(null);
  current.forEach((row, index) => {
    let keyParts = keyFn(row);
    if (!keyParts.some(Boolean)) keyParts = ['legacy-row', JSON.stringify(row)];
    const key = JSON.stringify(keyParts);
    if (!byKey[key]) byKey[key] = [];
    byKey[key].push({ row: index + 2, values: row.concat(Array(Math.max(0, width - row.length)).fill('')) });
  });
  const updates = [];
  const sourceHeaders = source.getRange(1, 1, 1, sourceLastColumn).getValues()[0];
  const destHeaders = destinationLastRow > 0 && destinationLastColumn > 0 ? destination.getRange(1, 1, 1, destinationLastColumn).getValues()[0] : [];
  for (let column = 0; column < sourceHeaders.length; column++) {
    if ((destHeaders[column] === '' || destHeaders[column] === null || destHeaders[column] === undefined) && sourceHeaders[column] !== '' && sourceHeaders[column] !== null && sourceHeaders[column] !== undefined) {
      updates.push({ row: 1, column: column + 1, value: sourceHeaders[column] });
    }
  }
  const sourceSeen = Object.create(null), missing = [], enrichedRows = Object.create(null);
  sourceValues.forEach(row => {
    let keyParts = keyFn(row);
    if (!keyParts.some(Boolean)) keyParts = ['legacy-row', JSON.stringify(row)];
    const key = JSON.stringify(keyParts), ordinal = (sourceSeen[key] || 0) + 1;
    sourceSeen[key] = ordinal;
    const targets = byKey[key] || [];
    if (ordinal > targets.length) {
      missing.push(row.concat(Array(Math.max(0, width - row.length)).fill('')));
      return;
    }
    const target = targets[ordinal - 1];
    for (let column = 0; column < row.length; column++) {
      if ((target.values[column] === '' || target.values[column] === null) && row[column] !== '' && row[column] !== null) {
        updates.push({ row: target.row, column: column + 1, value: row[column] });
        target.values[column] = row[column];
        enrichedRows[target.row] = true;
      }
    }
  });
  return { rows: missing, missing: missing.length, updates, enriched: Object.keys(enrichedRows).length, width };
}

function saveInvoice(form) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const ss = SpreadsheetApp.openById(tenantSpreadsheetId_());
    const dataSheet = ss.getSheetByName(INVOICE_DATA_SHEET_NAME);
    if (!dataSheet) throw new Error('InvoiceData sheet was not found.');
    if (!dataSheet.getRange(1, C.documentType).getValue()) dataSheet.getRange(1, C.documentType).setValue('Document Type');
    if (!dataSheet.getRange(1, C.nonTaxableAmount).getValue()) dataSheet.getRange(1, C.nonTaxableAmount).setValue('Non-taxable Amount');
    if (!dataSheet.getRange(1, C.itemName).getValue()) dataSheet.getRange(1, C.itemName).setValue('Item Description');
    if (!dataSheet.getRange(1, C.hsnSac).getValue()) dataSheet.getRange(1, C.hsnSac).setValue('HSN/SAC');
    if (!dataSheet.getRange(1, C.itemsJson).getValue()) dataSheet.getRange(1, C.itemsJson).setValue('Bill of Supply Items JSON');
    const documentType = String(form.documentType || 'Tax Invoice') === 'Bill of Supply' ? 'Bill of Supply' : 'Tax Invoice';
    const n = documentType === 'Bill of Supply'
      ? (String(form.invoiceNumber || '').trim() || getNextBillOfSupplyNumber())
      : (/^\d{4}-\d{2}\/[1-9]\d*$/.test(String(form.invoiceNumber || '').trim()) ? String(form.invoiceNumber).trim() : (Number(form.invoiceNumber) || getNextInvoiceNumber(form.invoiceDate)));
    const date = form.invoiceDate ? new Date(form.invoiceDate + 'T00:00:00+05:30') : new Date();
    const billItems = documentType === 'Bill of Supply' && Array.isArray(form.items)
      ? form.items.map(item => ({
          itemName: String(item.itemName || item.description || '').trim(),
          quantity: Number(item.quantity) || 0,
          rate: Number(item.rate) || 0
        })).filter(item => item.itemName && item.quantity > 0)
      : [];
    if (documentType === 'Bill of Supply' && billItems.length > 9) throw new Error('A Bill of Supply can contain up to 9 items.');
    const quantity = documentType === 'Bill of Supply' && billItems.length
      ? billItems.reduce((sum, item) => sum + item.quantity, 0)
      : Number(form.quantity) || 0;
    const amount = documentType === 'Bill of Supply' && billItems.length
      ? Math.round(billItems.reduce((sum, item) => sum + item.quantity * item.rate, 0) * 100) / 100
      : Math.round((Number(form.quantity) || 0) * (Number(form.rate) || 0) * 100) / 100;
    const rate = quantity ? Math.round(amount / quantity * 100) / 100 : Number(form.rate) || 0;
    const tax18 = documentType === 'Bill of Supply' ? 0 : Math.round(amount * 0.18 * 100) / 100;
    const nonTaxableAmount = documentType === 'Bill of Supply' ? 0 : Math.round((Number(form.nonTaxableAmount) || 0) * 100) / 100;
    if (!Number.isFinite(nonTaxableAmount) || nonTaxableAmount < 0) throw new Error('Non-taxable amount cannot be negative.');
    const totalValue = Math.round((amount + nonTaxableAmount + tax18) * 100) / 100;
    const localTax = String(form.gstNumber || '').trim().startsWith('37');
    const row = [];
    row[C.invoiceNumber - 1] = n; row[C.invoiceDate - 1] = date;
    row[C.clientName - 1] = form.clientName || ''; row[C.clientAddress1 - 1] = form.clientAddress1 || '';
    row[C.cellNo - 1] = form.cellNo || ''; row[C.gstNumber - 1] = form.gstNumber || '';
    row[C.city - 1] = form.city || ''; row[C.state - 1] = form.state || '';
    row[C.quantity - 1] = quantity; row[C.rate - 1] = rate; row[C.amount - 1] = amount;
    row[C.tax18 - 1] = tax18; row[C.totalValue - 1] = totalValue;
    row[C.transport - 1] = String(form.transport || '').trim();
    row[C.itemName - 1] = billItems.length ? billItems[0].itemName : String(form.itemName || '').trim();
    row[C.hsnSac - 1] = documentType === 'Bill of Supply' ? '' : String(form.hsnSac || '').trim();
    row[C.itemsJson - 1] = billItems.length ? JSON.stringify(billItems) : '';
    while (row.length < C.itemsJson) row.push('');
    row[C.documentType - 1] = documentType;
    row[C.nonTaxableAmount - 1] = nonTaxableAmount;
    // Keep the mobile save id with its exact document type so a slow PDF export
    // can be reconciled to the Bill of Supply instead of another invoice that
    // happens to use the same number.
    row[17] = String(form._mobileRequestId || '');
    const editNumber = String(form.editingInvoiceNumber || '').trim();
    const isRecycledInv = r => r[19] === true || String(r[19] || '').toLowerCase() === 'true';
    const existingRows = dataSheet.getLastRow() > 1 ? dataSheet.getRange(2, 1, dataSheet.getLastRow() - 1, 21).getValues() : [];
    const normNum = String(n).trim().toLowerCase();
    let targetRow = 0;
    if (editNumber) {
      const isEdited = r => String(r[C.invoiceNumber - 1]).trim() === editNumber && String(r[C.documentType - 1] || 'Tax Invoice') === documentType;
      const activeIndex = existingRows.findIndex(r => isEdited(r) && !isRecycledInv(r));
      const index = activeIndex >= 0 ? activeIndex : existingRows.findIndex(isEdited);
      if (normNum !== editNumber.toLowerCase()) {
        const conflictActive = existingRows.some((r, idx) => idx !== index && String(r[C.invoiceNumber - 1]).trim().toLowerCase() === normNum && String(r[C.documentType - 1] || 'Tax Invoice') === documentType && !isRecycledInv(r));
        if (conflictActive) throw new Error('That invoice number already exists. Choose a new number; existing invoices were kept.');
      }
      if (index >= 0) { targetRow = index + 2; row[17] = String(form._mobileRequestId || dataSheet.getRange(targetRow, 18).getValue() || ''); dataSheet.getRange(targetRow, 1, 1, 19).setValues([row.slice(0, 19)]); dataSheet.getRange(targetRow, C.itemName, 1, 2).setValues([[row[C.itemName - 1], row[C.hsnSac - 1]]]); dataSheet.getRange(targetRow, C.itemsJson).setValue(row[C.itemsJson - 1]); }
    } else {
      const matches = [];
      for (let i = 0; i < existingRows.length; i++) {
        const r = existingRows[i];
        if (String(r[C.invoiceNumber - 1]).trim().toLowerCase() === normNum && String(r[C.documentType - 1] || 'Tax Invoice') === documentType) matches.push(i);
      }
      if (matches.some(i => !isRecycledInv(existingRows[i]))) {
        throw new Error('That invoice number already exists. Choose a new number; existing invoices were kept.');
      }
      if (matches.length) {
        for (let k = matches.length - 1; k >= 1; k--) {
          if (typeof dataSheet.deleteRow === 'function') dataSheet.deleteRow(matches[k] + 2);
        }
        const firstIdx = matches[0];
        const oldUrl = String(existingRows[firstIdx][15] || '');
        const oldFileId = (oldUrl.match(/(?:\/d\/|[?&]id=)([-\w]+)/) || [])[1];
        if (oldFileId && typeof DriveApp !== 'undefined') { try { DriveApp.getFileById(oldFileId).setTrashed(true); } catch (trashErr) {} }
        targetRow = firstIdx + 2;
        const cleanRow = row.slice(0, 25);
        while (cleanRow.length < 25) cleanRow.push('');
        cleanRow[14] = ''; cleanRow[15] = ''; cleanRow[19] = false; cleanRow[20] = '';
        dataSheet.getRange(targetRow, 1, 1, 25).setValues([cleanRow]);
      }
    }
    if (!targetRow) { dataSheet.appendRow(row); targetRow = dataSheet.getLastRow(); }
    const file = createInvoiceFile({ invoiceNumber: n, invoiceDate: date, clientName: form.clientName,
      clientAddress1: form.clientAddress1, cellNo: form.cellNo, gstNumber: form.gstNumber,
      city: form.city, state: form.state, transport: row[C.transport - 1], itemName: row[C.itemName - 1], hsnSac: documentType === 'Bill of Supply' ? '' : form.hsnSac,
      items: billItems, quantity, rate, amount, nonTaxableAmount, tax18, totalValue, localTax, documentType, includePdf: true });
    dataSheet.getRange(targetRow, 15, 1, 2).setValues([[file.name, file.url]]);
    if (!dataSheet.getRange(1, 24).getValue()) dataSheet.getRange(1, 24).setValue('PDF Layout Version');
    dataSheet.getRange(targetRow, 24).setValue(documentType === 'Bill of Supply' ? 'BOS-ORIGINAL-V6' : 'TAX-NUMBERONLY-V2');
    return { invoiceNumber: n, amount, nonTaxableAmount, tax18, totalValue, documentType, name: file.name, url: file.url, previewUrl: file.previewUrl, downloadUrl: file.downloadUrl, pdf: file.pdf || null,
      invoice: { invoiceNumber: n, invoiceDate: form.invoiceDate || Utilities.formatDate(date, Session.getScriptTimeZone(), 'yyyy-MM-dd'), clientName: row[2], clientAddress1: row[3], cellNo: row[4], gstNumber: row[5], city: row[6], state: row[7], transport: row[C.transport - 1] || '', quantity, rate, amount, nonTaxableAmount, tax18, totalValue, documentType, fileUrl: file.url, itemName: row[C.itemName - 1], hsnSac: row[C.hsnSac - 1], items: billItems, pdfLayoutVersion: documentType === 'Bill of Supply' ? 'BOS-ORIGINAL-V6' : 'TAX-NUMBERONLY-V2' } };
  } finally { lock.releaseLock(); }
}

function deleteInvoice(invoiceNumber, documentType) {
  const sheet = ensureInvoiceRecycleColumns_();
  const type = documentType === 'Bill of Supply' ? 'Bill of Supply' : 'Tax Invoice';
  const target = String(invoiceNumber).trim().toLowerCase();
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const values = sheet.getDataRange().getValues();
    const recycled = r => r[19] === true || String(r[19] || '').toLowerCase() === 'true';
    const matches = [];
    for (let i = 1; i < values.length; i++) {
      if (String(values[i][0]).trim().toLowerCase() === target && String(values[i][16] || 'Tax Invoice') === type) matches.push(i);
    }
    const active = matches.filter(i => !recycled(values[i]));
    if (!active.length) {
      const alreadyRecycled = matches.length > 0;
      return { deleted: true, recycled: alreadyRecycled, alreadyRecycled, alreadyDeleted: !alreadyRecycled, invoiceNumber: String(invoiceNumber).trim(), documentType: type };
    }
    // Keep the row and its PDF so the invoice can be restored. saveInvoice and the
    // next-number functions already ignore recycled rows, so the number is free to reuse.
    const deletedAt = new Date();
    active.forEach(i => sheet.getRange(i + 1, 20, 1, 2).setValues([[true, deletedAt]]));
    SpreadsheetApp.flush();
    return { deleted: true, recycled: true, invoiceNumber: values[active[0]][0], documentType: type };
  } finally {
    lock.releaseLock();
  }
}

/** Return the saved PDF through the authenticated API for local app preview/print. */
function invoiceDisplayNumber_(value) { return String(value == null ? '' : value).replace(/^\d{4}-\d{2}\/([1-9]\d*)$/, '$1'); }

function invoicePdfFileName_(invoiceNumber, partyName, documentType) {
  const prefix = documentType === 'Bill of Supply' ? 'Bill_of_Supply' : 'Invoice';
  const safeNumber = invoiceDisplayNumber_(invoiceNumber).trim().replace(/[\\/?%*:|"<>]/g, '_') || '0';
  const safeParty = String(partyName || 'Customer').trim().replace(/[\\/?%*:|"<>]/g, '_').replace(/\s+/g, ' ') || 'Customer';
  return prefix + '_' + safeNumber + '_' + safeParty + '.pdf';
}

/** Export a spreadsheet PDF only after Google returns a real, non-empty PDF page. */
function getLedgerBackup() {
  const parties = listLedgerCustomers();
  const sheet = ensureLedgerSheet();
  const rows = sheet.getLastRow() < 2 ? [] : sheet.getRange(2, 1, sheet.getLastRow() - 1, 10).getValues();
  const entries = rows.filter(r => r[0]).map(r => ({entryId:r[0], date:r[1] instanceof Date ? Utilities.formatDate(r[1], Session.getScriptTimeZone(), 'yyyy-MM-dd') : String(r[1]), customer:r[2], description:r[3], kind:Number(r[4])>0?'gave':'got', amount:Number(r[4])||Number(r[5])||0, reference:r[6]||'', paymentMode:r[8]||'Cash', pictureUrl:r[9]||''}));
  return {version:1, createdAt:new Date().toISOString(), parties, entries};
}

function ensureBillsSheet_() {
  const ss=SpreadsheetApp.openById(tenantSpreadsheetId_());let sheet=ss.getSheetByName('Bills');
  if(!sheet){sheet=ss.insertSheet('Bills');sheet.appendRow(['Bill ID','Bill No.','Date','Name','Amount','Created At']);sheet.setFrozenRows(1);}
  sheet.getRange(1,7,1,6).setValues([['Item Name','Item Quantity','Item PCS','Transport Less','Net Amount','Item Price']]);sheet.getRange(1,13).setValue('Items JSON');sheet.getRange(1,14).setValue('Ledger Entry ID');return sheet;
}
function deleteBill(billId) {
  const id = String(billId || '').trim();
  if (!/^BILL-[A-Za-z0-9-]+$/.test(id)) throw new Error('Invalid bill ID.');
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const bills = ensureBillsSheet_(), standalone = isLedgerStandalone_();
    const billRows = bills.getLastRow() < 2 ? [] : bills.getRange(2,1,bills.getLastRow()-1,14).getValues();
    const billIndex = billRows.findIndex(row => String(row[0]) === id);
    const hadLedgerLink = billIndex >= 0 && !!String(billRows[billIndex][13] || '').trim();
    if (standalone && !hadLedgerLink) {
      if (billIndex >= 0) bills.deleteRow(billIndex + 2);
      return { deleted: true, billId: id, ledgerEntryId: '', alreadyDeleted: billIndex < 0, standalone: true, bills: billRowsToObjects_(billRows.filter(row => String(row[0]) !== id)), ledgerSync: null };
    }
    const ledger = ensureLedgerSheet();
    const allocCol = ledgerAllocationCol_(ledger, false);
    const linkedEntryId = billIndex >= 0 && String(billRows[billIndex][13] || '').trim() ? String(billRows[billIndex][13]).trim() : id;
    let unlinkedPayments = 0;
    if (allocCol) {
      const allPayRows = billPaymentRows_();
      for (let idx = 0; idx < allPayRows.length; idx++) {
        const payRow = allPayRows[idx], rawAlloc = String(payRow[11] || '').trim();
        if (!rawAlloc) continue;
        const parsed = parseBillAllocations_(rawAlloc, Number(payRow[5]) || 0);
        if (!parsed.some(a => a.billId === id)) continue;
        const remaining = parsed.filter(a => a.billId !== id);
        const nextVal = formatBillAllocations_(remaining, Number(payRow[5]) || 0);
        ledger.getRange(idx + 2, allocCol).setValue(nextVal);
        unlinkedPayments++;
      }
    }
    const ledgerRows = ledger.getLastRow() < 2 ? [] : ledger.getRange(2,1,ledger.getLastRow()-1,10).getValues();
    const ledgerParties = listLedgerCustomers();
    const ledgerIndex = ledgerRows.findIndex(row => String(row[0]) === linkedEntryId || String(row[0]) === id);
    // Remove only the ledger transaction owned by this bill; customer receipts remain safely unlinked.
    if (ledgerIndex >= 0) ledger.deleteRow(ledgerIndex + 2);
    if (billIndex >= 0) bills.deleteRow(billIndex + 2);
    const nextLedgerRows = ledger.getLastRow() < 2 ? [] : ledger.getRange(2,1,ledger.getLastRow()-1,10).getValues();
    return { deleted: true, billId: id, ledgerEntryId: linkedEntryId, unlinkedPayments, alreadyDeleted: billIndex < 0 && ledgerIndex < 0, bills: billRowsToObjects_(billRows.filter(row => String(row[0]) !== id)), ledgerSync: { parties: ledgerParties, overview: ledgerOverviewFromRows_(ledgerParties,nextLedgerRows,{}), filters:{} } };
  } finally { lock.releaseLock(); }
}

function ledgerAllocationCol_(sheet, createIfMissing) {
  if (!sheet || sheet.getLastRow() < 1 || (!createIfMissing && typeof sheet.getLastColumn !== 'function')) return createIfMissing ? 12 : 0;
  const lastRow = sheet.getLastRow();
  const lastCol = Math.max(12, typeof sheet.getLastColumn === 'function' ? sheet.getLastColumn() : 12);
  const headers = sheet.getRange(1, 12, 1, lastCol - 12 + 1).getValues()[0];
  for (let i = 0; i < headers.length; i++) {
    if (String(headers[i] || '').trim() === 'Allocated Bill ID') {
      const col = 12 + i;
      if (createIfMissing && String(headers[i] || '') !== 'Allocated Bill ID') {
        sheet.getRange(1, col).setValue('Allocated Bill ID');
      }
      return col;
    }
  }
  const body = lastRow > 1 ? sheet.getRange(2, 12, lastRow - 1, lastCol - 12 + 1).getValues() : [];
  // Self-heal col 12 if its header was omitted while values only hold valid bill allocations.
  if (!String(headers[0] || '').trim()) {
    const col12Values = body.map(r => String(r[0] ?? '').trim()).filter(Boolean);
    if (!col12Values.length) {
      if (!createIfMissing) return 0;
      sheet.getRange(1, 12).setValue('Allocated Bill ID');
      return 12;
    }
    if (col12Values.every(v => /^BILL-[A-Za-z0-9-]+$/.test(v))) {
      const billsSheet = SpreadsheetApp.openById(tenantSpreadsheetId_()).getSheetByName('Bills');
      const billRows = billsSheet && billsSheet.getLastRow() > 1 ? billsSheet.getRange(2, 1, billsSheet.getLastRow() - 1, 11).getValues() : [];
      const billById = new Map(billRows.filter(b => b[0]).map(b => [String(b[0]), { party: String(b[3] || '').trim().toLowerCase(), total: Math.round(Number(b[10] !== '' ? b[10] : b[4]) * 100) }]));
      const ledgerMeta = sheet.getRange(2, 1, lastRow - 1, 6).getValues();
      const paidByBill = new Map();
      const allValid = body.every((r, idx) => {
        const billId = String(r[0] ?? '').trim();
        if (!billId) return true;
        const entry = ledgerMeta[idx], target = billById.get(billId), amtCents = Math.round(Number(entry[5] || 0) * 100);
        if (!target || String(entry[2] || '').trim().toLowerCase() !== target.party || Number(entry[4] || 0) !== 0 || amtCents <= 0) return false;
        const nextPaid = (paidByBill.get(billId) || 0) + amtCents;
        paidByBill.set(billId, nextPaid);
        return nextPaid <= target.total;
      });
      if (allValid) {
        if (createIfMissing) sheet.getRange(1, 12).setValue('Allocated Bill ID');
        return 12;
      }
    }
  }
  if (!createIfMissing) return 0;
  // Column 12 holds existing non-bill user data or a custom header; keep it untouched and place allocations in the next unused column.
  for (let i = 1; i < headers.length; i++) {
    if (!String(headers[i] || '').trim() && body.every(r => !String(r[i] ?? '').trim())) {
      const col = 12 + i;
      sheet.getRange(1, col).setValue('Allocated Bill ID');
      return col;
    }
  }
  const nextCol = lastCol + 1;
  sheet.getRange(1, nextCol).setValue('Allocated Bill ID');
  return nextCol;
}

function billPaymentRows_() {
  const sheet=ensureLedgerSheet(),allocCol=ledgerAllocationCol_(sheet,false),width=Math.max(12,allocCol||10);
  const rows=sheet.getLastRow()<2?[]:sheet.getRange(2,1,sheet.getLastRow()-1,width).getValues();
  return rows.map(r=>{const out=r.slice(0,11);out[11]=allocCol?String(r[allocCol-1]||''):'';return out;});
}
function parseBillAllocations_(rawAlloc, rowCredit) {
  const text = String(rawAlloc || '').trim();
  if (!text) return [];
  if (text.charAt(0) === '[') {
    try {
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed)) {
        return parsed.map(item => ({
          billId: String((item && item.billId) || '').trim(),
          amount: Math.round((Number(item && item.amount) || 0) * 100) / 100
        })).filter(item => item.billId && Number.isFinite(item.amount) && item.amount > 0);
      }
    } catch (ignored) {}
    return [];
  }
  const credit = Math.round((Number(rowCredit) || 0) * 100) / 100;
  return [{ billId: text, amount: credit > 0 ? credit : 0 }];
}
function formatBillAllocations_(allocs, rowCredit) {
  const clean = (Array.isArray(allocs) ? allocs : []).map(a => ({
    billId: String((a && a.billId) || '').trim(),
    amount: Math.round((Number(a && a.amount) || 0) * 100) / 100
  })).filter(a => a.billId && Number.isFinite(a.amount) && a.amount > 0);
  if (!clean.length) return '';
  const totalCreditCents = Math.round((Number(rowCredit) || 0) * 100);
  if (clean.length === 1 && Math.round(clean[0].amount * 100) === totalCreditCents) return clean[0].billId;
  return JSON.stringify(clean);
}
function allocateBillsFifo_(customer, amount, excludeEntryId) {
  const payCents = Math.round((Number(amount) || 0) * 100);
  if (payCents <= 0) return { allocs: [], allocValue: '' };
  const target = String(customer || '').trim().toLowerCase();
  const billsSheet = ensureBillsSheet_(), billRows = billsSheet.getLastRow() < 2 ? [] : billsSheet.getRange(2, 1, billsSheet.getLastRow() - 1, 14).getValues();
  const payRows = billPaymentRows_(), debitIds = new Map(), paidCents = new Map();
  payRows.forEach(r => {
    const id = String(r[0] || '').trim();
    if (!id) return;
    if (Number(r[4] || 0) > 0 && !Number(r[5] || 0)) debitIds.set(id, r);
    if (id !== String(excludeEntryId || '')) {
      parseBillAllocations_(r[11], r[5]).forEach(a => paidCents.set(a.billId, (paidCents.get(a.billId) || 0) + Math.round(a.amount * 100)));
    }
  });
  const open = [];
  billRows.forEach((b, idx) => {
    const billId = String(b[0] || '').trim();
    if (!billId || String(b[3] || '').trim().toLowerCase() !== target) return;
    const totalCents = Math.round((Number(b[10] !== '' && b[10] != null ? b[10] : b[4]) || 0) * 100);
    const debitRow = debitIds.get(String(b[13] || billId).trim());
    if (!debitRow || String(debitRow[2] || '').trim().toLowerCase() !== target || Math.round(Number(debitRow[4] || 0) * 100) !== totalCents) return;
    const remCents = totalCents - (paidCents.get(billId) || 0);
    if (remCents > 0) {
      open.push({ billId, billNumber: String(b[1] || ''), date: workspaceDate_(b[2]) || '', order: idx, remCents });
    }
  });
  open.sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order || a.billId.localeCompare(b.billId));
  let left = payCents;
  const allocs = [];
  for (const bill of open) {
    if (left <= 0) break;
    const apply = Math.min(bill.remCents, left);
    if (apply > 0) {
      allocs.push({ billId: bill.billId, billNumber: bill.billNumber, amount: Math.round(apply) / 100 });
      left -= apply;
    }
  }
  return { allocs, allocValue: formatBillAllocations_(allocs.map(a => ({ billId: a.billId, amount: a.amount })), amount) };
}
function billPaidAmount_(billId,excludeId) {
  const target=String(billId);
  let cents=0;
  billPaymentRows_().forEach(r=>{
    if(String(r[0])===String(excludeId||''))return;
    parseBillAllocations_(r[11],r[5]).forEach(a=>{if(a.billId===target)cents+=Math.round(a.amount*100);});
  });
  return cents/100;
}
function validateBillPayment_(billId,customer,amount,excludeId) {
  const sheet=ensureBillsSheet_(),rows=sheet.getLastRow()<2?[]:sheet.getRange(2,1,sheet.getLastRow()-1,14).getValues();
  const bill=rows.find(r=>String(r[0])===String(billId));if(!bill)throw new Error('The selected Sales Bill no longer exists.');
  if(String(bill[3]).trim().toLowerCase()!==String(customer).trim().toLowerCase())throw new Error('Choose a bill belonging to this customer.');
  const total=Number(bill[10]!==''?bill[10]:bill[4]),paid=billPaidAmount_(billId,excludeId),debit=billPaymentRows_().find(r=>String(r[0])===String(bill[13]||billId));if(!debit||String(debit[2]).trim().toLowerCase()!==String(customer).trim().toLowerCase()||Math.round(Number(debit[4])*100)!==Math.round(total*100)||Number(debit[5]))throw new Error('Bill ledger entry is missing or changed. Edit and resave the Sales Bill before allocating payments.');
  if(!Number.isFinite(amount)||amount<=0||Math.round((paid+amount)*100)>Math.round(total*100))throw new Error('Payment exceeds this bill remaining balance.');
  return bill;
}
function getUnallocatedBillPayments(customer) {
 return billPaymentRows_().filter(r=>r[0]&&!r[11]&&Number(r[5])>0&&!Number(r[4])&&String(r[2]).trim().toLowerCase()===String(customer).trim().toLowerCase()).map(r=>({entryId:String(r[0]),amount:Number(r[5]),date:r[1] instanceof Date?Utilities.formatDate(r[1],Session.getScriptTimeZone(),'yyyy-MM-dd'):String(r[1]),reference:String(r[6]||'')}));
}
function setBillPaymentAllocation(form) {
 const lock=LockService.getScriptLock();lock.waitLock(30000);
 try {
  const sheet=ensureLedgerSheet(),rows=billPaymentRows_(),index=rows.findIndex(r=>String(r[0])===String(form.entryId||''));if(index<0)throw new Error('Received payment not found.');const row=rows[index],billId=String(form.billId||'');
  if(String(row[2]).trim().toLowerCase()!==String(form.customer||'').trim().toLowerCase()||Number(row[4])||!Number.isFinite(Number(row[5]))||Number(row[5])<=0)throw new Error('Choose a received payment belonging to this customer.');
  const fromBillId=String(form.fromBillId||'');
  if(billId){const existingAllocs=parseBillAllocations_(row[11],row[5]);if(existingAllocs.length&&!(existingAllocs.length===1&&existingAllocs[0].billId===billId))throw new Error('This payment is already assigned to another bill.');validateBillPayment_(billId,row[2],Number(row[5]),row[0]);}
  let nextAlloc=billId;
  if(!billId&&fromBillId){const remaining=parseBillAllocations_(row[11],row[5]).filter(a=>a.billId!==fromBillId);nextAlloc=formatBillAllocations_(remaining,row[5]);}
  const allocCol=ledgerAllocationCol_(sheet,true);sheet.getRange(index+2,allocCol).setValue(nextAlloc);
  return {entryId:String(row[0]),bills:listBills(),ledgerSync:getLedgerSnapshot({})};
 }finally{lock.releaseLock();}
}
function getBillPayments(billId) {
  const id=String(billId||'');
  const out=[];
  billPaymentRows_().forEach(r=>{
    const hit=parseBillAllocations_(r[11],r[5]).find(a=>a.billId===id);
    if(hit)out.push({entryId:String(r[0]),date:r[1] instanceof Date?Utilities.formatDate(r[1],Session.getScriptTimeZone(),'yyyy-MM-dd'):String(r[1]),customer:String(r[2]),amount:hit.amount||0,totalReceiptAmount:Number(r[5])||0,reference:String(r[6]||''),paymentMode:String(r[8]||'Cash')});
  });
  return out;
}
function saveBillPayment(form) {
  const id=String(form.paymentId||''),billId=String(form.billId||''),amount=Math.round(Number(form.amount)*100)/100;
  if(!/^PAY-[A-Za-z0-9-]+$/.test(id)||!/^\d{4}-\d{2}-\d{2}$/.test(form.date||'')||!Number.isFinite(new Date(form.date+'T00:00:00+05:30').getTime())||Utilities.formatDate(new Date(form.date+'T00:00:00+05:30'),Session.getScriptTimeZone(),'yyyy-MM-dd')!==form.date)throw new Error('Enter a valid payment date and request ID.');
  const lock=LockService.getScriptLock();lock.waitLock(30000);
  try {
    const ledger=ensureLedgerSheet(),existing=billPaymentRows_().find(r=>String(r[0])===id);
    if(existing){if(String(existing[11])!==billId||Math.round(Number(existing[5])*100)!==Math.round(amount*100)||String(existing[2]).trim().toLowerCase()!==String(form.customer||'').trim().toLowerCase()||Utilities.formatDate(new Date(existing[1]),Session.getScriptTimeZone(),'yyyy-MM-dd')!==form.date||String(existing[8]||'Cash')!==String(form.paymentMode||'Cash'))throw new Error('This payment request was already used for different details. Refresh before retrying.');return {entryId:id,alreadySaved:true,bills:listBills()};}
    const bill=validateBillPayment_(billId,form.customer,amount,'');
    const allocCol=ledgerAllocationCol_(ledger,true);
    const row=[id,new Date(form.date+'T00:00:00+05:30'),String(bill[3]),'You got',0,amount,String(bill[1]),new Date(),String(form.paymentMode||'Cash'),''];
    while(row.length<allocCol-1)row.push('');
    row[allocCol-1]=billId;
    ledger.appendRow(row);
    return {entryId:id,bills:listBills(),ledgerSync:getLedgerSnapshot({})};
  }finally{lock.releaseLock();}
}
function syncLedgerBillPayments(options) {
  const lock=LockService.getScriptLock();lock.waitLock(30000);
  try {
    if(isLedgerStandalone_())return {linkedCount:0,skippedCount:0,standalone:true,bills:listBills(),ledgerSync:null};
    const opts=options&&typeof options==='object'?options:{};
    const targetCustomer=String(opts.customer||'').trim().toLowerCase();
    const settledOnly=!!opts.settledOnly;
    const ledgerSheet=ensureLedgerSheet(),rows=billPaymentRows_(),billsSheet=ensureBillsSheet_();
    const billRows=billsSheet.getLastRow()<2?[]:billsSheet.getRange(2,1,billsSheet.getLastRow()-1,14).getValues();
    if(!rows.length||!billRows.length)return {linkedCount:0,skippedCount:0,bills:billRowsToObjects_(billRows),ledgerSync:getLedgerSnapshot({})};
    const norm=v=>String(v||'').trim().toLowerCase(),entryById=new Map(),paidByBill=new Map(),balanceByCustomer=new Map(),unallocatedByCustomer=new Map();
    rows.forEach((r,idx)=>{
      const id=String(r[0]||'');if(!id)return;
      entryById.set(id,{row:r,rowNum:idx+2});
      const cust=norm(r[2]),debit=Math.round(Number(r[4]||0)*100),credit=Math.round(Number(r[5]||0)*100);
      balanceByCustomer.set(cust,(balanceByCustomer.get(cust)||0)+debit-credit);
      const alloc=String(r[11]||'').trim(),parsedAllocs=parseBillAllocations_(alloc,credit/100);
      if(parsedAllocs.length){parsedAllocs.forEach(a=>paidByBill.set(a.billId,(paidByBill.get(a.billId)||0)+Math.round(a.amount*100)));}
      else if(debit===0&&credit>0){
        if(!unallocatedByCustomer.has(cust))unallocatedByCustomer.set(cust,[]);
        unallocatedByCustomer.get(cust).push({rowNum:idx+2,entryId:id,date:workspaceDate_(r[1])||'',reference:String(r[6]||'').trim().toLowerCase(),amountCents:credit});
      }
    });
    const openBillsByCustomer=new Map();
    billRows.forEach(b=>{
      const billId=String(b[0]||'');if(!billId)return;
      const cust=norm(b[3]);if(targetCustomer&&cust!==targetCustomer)return;
      const totalCents=Math.round(Number(b[10]!==''?b[10]:b[4])*100),debitRow=entryById.get(String(b[13]||billId));
      if(!debitRow||norm(debitRow.row[2])!==cust||Math.round(Number(debitRow.row[4]||0)*100)!==totalCents||Number(debitRow.row[5]||0))return;
      const remainingCents=totalCents-(paidByBill.get(billId)||0);if(remainingCents<=0)return;
      if(!openBillsByCustomer.has(cust))openBillsByCustomer.set(cust,[]);
      openBillsByCustomer.get(cust).push({billId,billNumber:String(b[1]||'').trim().toLowerCase(),date:workspaceDate_(b[2])||'',remainingCents});
    });
    const assignments=[];let skippedCount=0;
    openBillsByCustomer.forEach((bills,cust)=>{
      const closingCents=balanceByCustomer.get(cust)||0;
      if(settledOnly&&closingCents>1)return;
      const receipts=(unallocatedByCustomer.get(cust)||[]).slice().sort((a,b)=>a.date.localeCompare(b.date)||a.rowNum-b.rowNum);
      if(!receipts.length)return;
      bills.sort((a,b)=>a.date.localeCompare(b.date)||a.billId.localeCompare(b.billId));
      const used=new Set();
      receipts.forEach(rec=>{
        if(!rec.reference)return;
        const match=bills.find(b=>b.billNumber&&b.billNumber===rec.reference&&rec.amountCents<=b.remainingCents);
        if(match){used.add(rec.rowNum);match.remainingCents-=rec.amountCents;assignments.push({rowNum:rec.rowNum,billId:match.billId});}
      });
      receipts.forEach(rec=>{
        if(used.has(rec.rowNum))return;
        const match=bills.find(b=>b.remainingCents===rec.amountCents);
        if(match){used.add(rec.rowNum);match.remainingCents-=rec.amountCents;assignments.push({rowNum:rec.rowNum,billId:match.billId});}
      });
      let totalOpenCents=bills.reduce((sum,b)=>sum+b.remainingCents,0);
      receipts.forEach(rec=>{
        if(used.has(rec.rowNum)||totalOpenCents<=0)return;
        if(settledOnly&&closingCents>1)return;
        if(!settledOnly&&closingCents>=totalOpenCents&&rec.date&&bills[0].date&&rec.date<bills[0].date){skippedCount++;return;}
        let left=rec.amountCents;const allocs=[];
        for(const b of bills){
          if(left<=0)break;
          if(b.remainingCents<=0)continue;
          const take=Math.min(b.remainingCents,left);
          if(take>0){allocs.push({billId:b.billId,amount:Math.round(take)/100});b.remainingCents-=take;totalOpenCents-=take;left-=take;}
        }
        if(allocs.length){used.add(rec.rowNum);assignments.push({rowNum:rec.rowNum,allocValue:formatBillAllocations_(allocs,rec.amountCents/100)});}
        else skippedCount++;
      });
    });
    if(assignments.length){
      const allocCol=ledgerAllocationCol_(ledgerSheet,true);
      assignments.forEach(a=>ledgerSheet.getRange(a.rowNum,allocCol).setValue(a.allocValue!==undefined?a.allocValue:a.billId));
    }
    return {linkedCount:assignments.length,skippedCount,bills:billRowsToObjects_(billRows),ledgerSync:getLedgerSnapshot({})};
  }finally{lock.releaseLock();}
}

function listBills() {
  const sheet=ensureBillsSheet_();if(sheet.getLastRow()<2)return [];
  return billRowsToObjects_(sheet.getRange(2,1,sheet.getLastRow()-1,14).getValues());
}
function billRowsToObjects_(rows) {
  const totals={};billPaymentRows_().forEach(r=>parseBillAllocations_(r[11],r[5]).forEach(a=>{if(a.billId)totals[a.billId]=(totals[a.billId]||0)+Math.round(a.amount*100);}));const paid=id=>(totals[String(id)]||0)/100;
  return rows.filter(r=>r[0]).map(r=>({billId:r[0],billNumber:String(r[1]),date:r[2] instanceof Date?Utilities.formatDate(r[2],Session.getScriptTimeZone(),'yyyy-MM-dd'):String(r[2]),party:String(r[3]),amount:Number(r[4])||0,itemName:r[6]||'',itemQuantity:r[7]||'',itemPcs:r[8]||'',transportLess:Number(r[9])||0,netAmount:r[10]!==''?Number(r[10]):Number(r[4])||0,itemPrice:r[11]!==''?Number(r[11]):null,items:r[12]?JSON.parse(r[12]):null,ledgerEntryId:r[13]||'',paidAmount:paid(r[0]),remainingAmount:Math.round(((r[10]!==''?Number(r[10]):Number(r[4]))-paid(r[0]))*100)/100}));
}
function validateBill_(form) {
  const billNumber=String(form.billNumber||'').trim(),party=String(form.party||'').trim();
  const source=Array.isArray(form.items)?form.items:[form];
  if(!source.length||source.length>100)throw new Error('Add between 1 and 100 items.');
  const items=source.map(item=>{const itemName=String(item.itemName||'').trim(),itemQuantity=Number(item.itemQuantity),itemPcs=Number(item.itemPcs),itemPrice=Number(item.itemPrice);if(!itemName||!Number.isFinite(itemQuantity)||itemQuantity<=0||!Number.isInteger(itemPcs)||itemPcs<1||!Number.isFinite(itemPrice)||itemPrice<=0)throw new Error('Each item needs a name, positive quantity, whole PCS and positive price.');const amount=Math.round(itemQuantity*itemPcs*itemPrice*100)/100;if(!Number.isFinite(amount))throw new Error('Item amount is too large.');return {itemName,itemQuantity,itemPcs,itemPrice,amount};});
  const amount=Math.round(items.reduce((total,item)=>total+item.amount,0)*100)/100,transportLess=Math.round(Number(form.transportLess||0)*100)/100;
  if(!billNumber||!party||!/^\d{4}-\d{2}-\d{2}$/.test(form.date||'')||!Number.isFinite(amount)||amount<=0)throw new Error('Enter bill number, date, customer and positive item amounts.');
  if(!Number.isFinite(transportLess)||transportLess<0||transportLess>amount)throw new Error('Transport less must be between zero and the bill amount.');
  return {billNumber,party,amount,items,transportLess,netAmount:Math.round((amount-transportLess)*100)/100};
}
function saveBill(form) {
  const data=validateBill_(form);if(data.netAmount<=0)throw new Error('Net amount must be greater than zero to add this bill to Ledger.');
  const id=String(form.billId||'BILL-'+Utilities.getUuid());if(!/^BILL-[A-Za-z0-9-]+$/.test(id))throw new Error('Invalid bill ID.');
  const lock=LockService.getScriptLock();lock.waitLock(30000);
  try {
    const bills=ensureBillsSheet_(),billRows=bills.getLastRow()<2?[]:bills.getRange(2,1,bills.getLastRow()-1,14).getValues();
    const billIndex=billRows.findIndex(row=>String(row[0])===id);
    const paid=billPaidAmount_(id,'');if(paid>0&&(Math.round(data.netAmount*100)<Math.round(paid*100)||billIndex<0||String(billRows[billIndex][3]).trim().toLowerCase()!==data.party.trim().toLowerCase()))throw new Error('Allocated payments prevent changing this customer or reducing the bill below its paid amount.');
    if(billRows.some((row,index)=>index!==billIndex&&String(row[1]||'').trim().toLowerCase()===data.billNumber.toLowerCase()))throw new Error('That Sales Bill number is already used. Choose a unique number.');
    const customer=getCustomers().find(c=>c.name.toLowerCase()===data.party.toLowerCase());if(!customer)throw new Error('Select a saved customer.');
    const date=new Date(form.date+'T00:00:00+05:30'),oldBill=billIndex>=0?billRows[billIndex]:null,createdAt=oldBill&&oldBill[5]?oldBill[5]:new Date(),first=data.items[0];
    const syncToLedger = form.syncToLedger === undefined
      ? !isLedgerStandalone_()
      : (form.syncToLedger === true || String(form.syncToLedger).trim().toLowerCase() === 'true');
    const hadLedgerLink = !!(oldBill && String(oldBill[13] || '').trim());
    if (!syncToLedger) {
      let ledgerSync = null;
      if (hadLedgerLink) {
        if (billPaidAmount_(id, '') > 0) throw new Error('This bill has allocated payments in Ledger. Remove its payment allocations before unlinking from Ledger.');
        const ledger = ensureLedgerSheet();
        const ledgerRows = ledger.getLastRow() < 2 ? [] : ledger.getRange(2,1,ledger.getLastRow()-1,10).getValues();
        const ledgerIndex = ledgerRows.findIndex(row => String(row[0]) === id);
        if (ledgerIndex >= 0) {
          ledger.deleteRow(ledgerIndex + 2);
          ledgerRows.splice(ledgerIndex, 1);
        }
        const ledgerParties = listLedgerCustomers();
        ledgerSync = { parties: ledgerParties, overview: ledgerOverviewFromRows_(ledgerParties, ledgerRows, {}), filters: {} };
      }
      const billRecord = [id,data.billNumber,date,data.party,data.amount,createdAt,first.itemName,first.itemQuantity,first.itemPcs,data.transportLess,data.netAmount,first.itemPrice,JSON.stringify(data.items),''];
      if (billIndex >= 0) bills.getRange(billIndex+2,1,1,14).setValues([billRecord]); else bills.appendRow(billRecord);
      if (billIndex >= 0) billRows[billIndex] = billRecord; else billRows.push(billRecord);
      return { billId: id, ledgerEntryId: '', standalone: true, updated: billIndex >= 0, bills: billRowsToObjects_(billRows), ledgerSync };
    }
    const ledgerParties=listLedgerCustomers(), linkedParty=ledgerParties.find(p=>p.name.trim().toLowerCase()===data.party.trim().toLowerCase());
    if(!linkedParty){
      const party={name:data.party,mobile:customer.cellNo,address:customer.address,gstNumber:customer.gstNumber,city:customer.city,state:customer.state,partyType:'Customer',hidden:false};
      saveLedgerCustomer(party);ledgerParties.push(party);
    } else if(linkedParty.hidden){setLedgerCustomerHidden(linkedParty.name,false);linkedParty.hidden=false;}
    if(!form.pictureData)throw new Error('Bill picture could not be generated.');
    const pictureUrl=saveLedgerPicture_(form),ledger=ensureLedgerSheet();
    const details='Bill '+data.billNumber+' · '+data.items.map(item=>item.itemName+' (Qty '+item.itemQuantity+', PCS '+item.itemPcs+', Price '+item.itemPrice+')').join('; ')+' · Transport less: '+data.transportLess;
    const ledgerRows=ledger.getLastRow()<2?[]:ledger.getRange(2,1,ledger.getLastRow()-1,10).getValues();
    const ledgerIndex=ledgerRows.findIndex(row=>String(row[0])===id),oldLedger=ledgerIndex>=0?ledgerRows[ledgerIndex]:null;
    const ledgerEntry=[id,date,data.party,details,data.netAmount,0,data.billNumber,oldLedger&&oldLedger[7]?oldLedger[7]:new Date(),'Bill',pictureUrl];
    const billRecord=[id,data.billNumber,date,data.party,data.amount,createdAt,first.itemName,first.itemQuantity,first.itemPcs,data.transportLess,data.netAmount,first.itemPrice,JSON.stringify(data.items),id];
    try {
      if(ledgerIndex>=0)ledger.getRange(ledgerIndex+2,1,1,10).setValues([ledgerEntry]);else ledger.appendRow(ledgerEntry);
      if(billIndex>=0)bills.getRange(billIndex+2,1,1,14).setValues([billRecord]);else bills.appendRow(billRecord);
    } catch(err) {
      try { if(oldLedger)ledger.getRange(ledgerIndex+2,1,1,10).setValues([oldLedger]);else if(ledgerIndex<0)deleteLedgerEntry(id); } catch(rollbackError) {}
      try { if(oldBill)bills.getRange(billIndex+2,1,1,14).setValues([oldBill]); } catch(rollbackError) {}
      throw err;
    }
    if(billIndex>=0)billRows[billIndex]=billRecord;else billRows.push(billRecord);
    if(ledgerIndex>=0)ledgerRows[ledgerIndex]=ledgerEntry;else ledgerRows.push(ledgerEntry);
    return {billId:id,ledgerEntryId:id,updated:billIndex>=0,bills:billRowsToObjects_(billRows),ledgerSync:{parties:ledgerParties,overview:ledgerOverviewFromRows_(ledgerParties,ledgerRows,{}),filters:{}}};
  } finally {lock.releaseLock();}
}

function syncBillsToLedger(options) {
  const opts = options && typeof options === 'object' ? options : {};
  const filterIds = Array.isArray(opts.billIds) && opts.billIds.length ? new Set(opts.billIds.map(v => String(v || '').trim())) : null;
  const pictures = opts.pictures && typeof opts.pictures === 'object' ? opts.pictures : {};
  const uploadedUrls = opts._uploadedPictureUrls && typeof opts._uploadedPictureUrls === 'object' ? opts._uploadedPictureUrls : {};
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const bills = ensureBillsSheet_();
    const billRows = bills.getLastRow() < 2 ? [] : bills.getRange(2, 1, bills.getLastRow() - 1, 14).getValues();
    const ledger = ensureLedgerSheet();
    const ledgerRows = ledger.getLastRow() < 2 ? [] : ledger.getRange(2, 1, ledger.getLastRow() - 1, 10).getValues();
    const ledgerIdSet = new Set(ledgerRows.map(r => String(r[0] || '').trim()).filter(Boolean));
    const customers = getCustomers();
    const ledgerParties = listLedgerCustomers();
    let syncedCount = 0;
    let alreadySyncedCount = 0;
    for (let i = 0; i < billRows.length; i++) {
      const row = billRows[i];
      const id = String(row[0] || '').trim();
      if (!/^BILL-[A-Za-z0-9-]+$/.test(id)) continue;
      if (filterIds && !filterIds.has(id)) continue;
      if (ledgerIdSet.has(id)) {
        alreadySyncedCount++;
        if (String(row[13] || '').trim() !== id) {
          row[13] = id;
          bills.getRange(i + 2, 14).setValue(safeFirestoreCell_(id));
        }
        continue;
      }
      const netAmount = Math.round((row[10] !== '' && row[10] !== null && row[10] !== undefined ? Number(row[10]) : Number(row[4])) * 100) / 100;
      const partyName = String(row[3] || '').trim();
      if (!partyName || !Number.isFinite(netAmount) || netAmount <= 0) continue;
      let linkedParty = ledgerParties.find(p => p.name.trim().toLowerCase() === partyName.toLowerCase());
      if (!linkedParty) {
        const customer = customers.find(c => c.name.trim().toLowerCase() === partyName.toLowerCase()) || {};
        const party = { name: partyName, mobile: customer.cellNo || '', address: customer.address || '', gstNumber: customer.gstNumber || '', city: customer.city || '', state: customer.state || '', partyType: 'Customer', hidden: false };
        saveLedgerCustomer(party);
        ledgerParties.push(party);
      } else if (linkedParty.hidden) {
        setLedgerCustomerHidden(linkedParty.name, false);
        linkedParty.hidden = false;
      }
      let items = [];
      try { items = row[12] ? JSON.parse(row[12]) : []; } catch (_) { items = []; }
      if (!Array.isArray(items) || !items.length) {
        items = [{ itemName: row[6] || 'Item', itemQuantity: row[7] || 1, itemPcs: row[8] || 1, itemPrice: row[11] || netAmount }];
      }
      const billNumber = String(row[1] || '').trim();
      const transportLess = Number(row[9]) || 0;
      const details = 'Bill ' + billNumber + ' · ' + items.map(item => String(item.itemName || 'Item') + ' (Qty ' + (Number(item.itemQuantity) || 0) + ', PCS ' + (Number(item.itemPcs) || 0) + ', Price ' + (Number(item.itemPrice) || 0) + ')').join('; ') + ' · Transport less: ' + transportLess;
      const dateStr = workspaceDate_(row[2]);
      const date = row[2] instanceof Date ? row[2] : (/^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? new Date(dateStr + 'T00:00:00+05:30') : new Date());
      const createdAt = row[5] || new Date();
      let pictureUrl = uploadedUrls[id] || '';
      if (!pictureUrl && pictures[id]) {
        pictureUrl = saveLedgerPicture_({ pictureData: pictures[id], _uploadedPictureUrl: '' });
      }
      const ledgerEntry = [id, date, partyName, details, netAmount, 0, billNumber, createdAt, 'Bill', pictureUrl];
      ledger.appendRow(ledgerEntry);
      ledgerRows.push(ledgerEntry);
      ledgerIdSet.add(id);
      row[13] = id;
      bills.getRange(i + 2, 14).setValue(safeFirestoreCell_(id));
      syncedCount++;
    }
    return {
      syncedCount,
      alreadySyncedCount,
      bills: billRowsToObjects_(billRows),
      ledgerSync: { parties: ledgerParties, overview: ledgerOverviewFromRows_(ledgerParties, ledgerRows, {}), filters: {} }
    };
  } finally { lock.releaseLock(); }
}

function emptyRecycleBin() {
 const lock=LockService.getScriptLock();lock.waitLock(30000);
 try {
 const sheet=ensureInvoiceRecycleColumns_(),count=sheet.getLastRow()-1;if(count<1)return {deleted:0};
 const rows=sheet.getRange(2,1,count,21).getValues();let deleted=0,fileCleanupPending=false;
 for(let i=rows.length-1;i>=0;i--){if(!(rows[i][19]===true||String(rows[i][19]).toLowerCase()==='true'))continue;
 const id=(String(rows[i][15]||'').match(/(?:\/d\/|[?&]id=)([-\w]+)/)||[])[1];if(id){try{DriveApp.getFileById(id).setTrashed(true);}catch(error){fileCleanupPending=true;continue;}}
 sheet.deleteRow(i+2);deleted++;
 }return {deleted,fileCleanupPending};
 }finally{lock.releaseLock();}
}

function safeFirestoreCell_(value){return typeof value==='string'&&/^[=+\-@]/.test(value)?"'"+value:value;}


saveLedgerPicture_=form=>form._uploadedPictureUrl||'';
function mergeFirebaseBackup(snapshot,apply){const report=[];for(const definition of RESTORABLE_DATA_SHEETS_){const name=definition.name,rows=snapshot[name];if(!rows?.length){report.push({sheet:name,missing:0,restored:0,enriched:0});continue;}const sourceSheet={getLastRow:()=>rows.length,getLastColumn:()=>Math.max(...rows.map(r=>r.length)),getRange:(row,col,height,width)=>({getValues:()=>Array.from({length:height},(_,r)=>Array.from({length:width},(_,c)=>rows[row+r-1]?.[col+c-1]??''))})};if(!tables[name])tables[name]=[rows[0]];const plan=restoreSheetPlan_(sheet(name),sourceSheet,definition.key);report.push({sheet:name,missing:plan.missing,restored:plan.missing,enriched:plan.enriched,status:'ready'});if(apply){for(const update of plan.updates||[])sheet(name).getRange(update.row,update.column).setValue(update.value);for(const row of plan.rows||[])sheet(name).appendRow(row);}}let restoredSettings=0,cashbookEntriesInBackup=0,missingCashbookEntries=0;for(const [key,value]of snapshot.Settings||[]){const isCb=String(key||'').indexOf('cb:')===0;if(isCb&&value)cashbookEntriesInBackup++;if(!settings[key]&&value){if(isCb)missingCashbookEntries++;if(apply){settings[key]=value;restoredSettings++;dirty.add('Settings');}}}return {sheets:report,restored:report,restoredSettings,cashbookEntriesInBackup,missingCashbookEntries,mode:'merge'};}
const methods={previewFirebaseBackup:snapshot=>mergeFirebaseBackup(snapshot,false),restoreFirebaseBackup:snapshot=>mergeFirebaseBackup(snapshot,true),saveInvoice,getNextInvoiceNumber,getNextBillOfSupplyNumber,getCustomers,saveCustomer,deleteCustomer,listInvoices,listRecycleBin,restoreInvoice,permanentlyDeleteInvoice,emptyRecycleBin,getDashboard,getWorkspaceSearch,getHomeActivity,getDayBook,getSalesReportSummary,getCustomerAgeing,getCustomerReconciliation,getLedger,listLedgerCustomers,getLedgerOverview,getLedgerSnapshot,saveLedgerCustomer,setLedgerCustomerHidden,deleteLedgerCustomer,mergeLedgerCustomers,importLedgerCustomers,saveLedgerEntry,deleteLedgerEntry,updateLedgerEntry,getSettings,saveSettings,getCashbook,saveCashbookEntry,deleteCashbookEntry,deleteInvoice,getLedgerBackup,listBills,saveBill,syncBillsToLedger,deleteBill,getBillPayments,saveBillPayment,getUnallocatedBillPayments,setBillPaymentAllocation,syncLedgerBillPayments};
root.LedgerFirestoreEngine={names:Object.keys(methods),run(method,args,state){if(!methods[method])throw Error('Unsupported record operation');tables=structuredClone(state);settings=Object.fromEntries(tables.Settings||[]);dirty=new Set();const form=args?.[0];invoiceArchiveUrl=method==='saveInvoice'&&form?.editingInvoiceNumber?String(tables.InvoiceData?.find((row,index)=>index>0&&String(row[0]).trim()===String(form.editingInvoiceNumber).trim()&&String(row[16]||'Tax Invoice')===String(form.documentType||'Tax Invoice'))?.[15]||''):'';const result=methods[method](...(args||[]));tables.Settings=Object.entries(settings);return {result,changes:[...dirty].map(table=>({table,rows:tables[table]}))};}};
})(typeof window==='undefined'?globalThis:window);
