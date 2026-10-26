// Runs only against the recovered assets, with synthetic in-memory records.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const assets = path.join(__dirname, 'assets');

test('all recovered JavaScript and inline UI scripts parse', () => {
  for (const name of fs.readdirSync(assets).filter(name => name.endsWith('.js'))) {
    new vm.Script(fs.readFileSync(path.join(assets, name), 'utf8'), { filename: name });
  }
  const html = fs.readFileSync(path.join(assets, 'Index.html'), 'utf8');
  let parsed = 0;
  for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    if (/\bsrc\s*=/.test(match[1])) continue;
    new vm.Script(match[2], { filename: `Index.html script ${++parsed}` });
  }
  assert.ok(parsed > 0);
});

function engine() {
  const context = vm.createContext({ structuredClone, console, crypto: require('node:crypto').webcrypto });
  vm.runInContext(fs.readFileSync(path.join(assets, 'firestore-engine.js'), 'utf8'), context);
  const state = {
    InvoiceData: [Array.from({ length: 25 }, (_, i) => `Column ${i + 1}`)],
    Customers: [], Ledger: [], 'Ledger Parties': [], Bills: [], Settings: []
  };
  const run = (method, args = []) => {
    const output = context.LedgerFirestoreEngine.run(method, args, state);
    for (const change of output.changes) state[change.table] = structuredClone(change.rows);
    return output.result;
  };
  return { state, run };
}

test('financial-year numbering respects April rollover and configured starting number', () => {
  const { run } = engine();
  run('saveSettings', [{ invoiceStartNumber: '42', invoiceSeriesYear: '2026-27' }]);
  assert.equal(run('getNextInvoiceNumber', ['2026-04-01']), '2026-27/42');
  assert.equal(run('getNextInvoiceNumber', ['2027-03-31']), '2026-27/42');
  assert.equal(run('getNextInvoiceNumber', ['2027-04-01']), '2027-28/1');
});

test('partial settings updates preserve newer invoice series settings', () => {
  const { run } = engine();
  run('saveSettings', [{ invoiceStartNumber: '42', invoiceSeriesYear: '2026-27' }]);
  const result = run('saveSettings', [{ businessName: 'Synthetic Business' }]);
  assert.equal(result.invoiceStartNumber, '42');
  assert.equal(result.invoiceSeriesYear, '2026-27');
});

test('invoice deletion and restore tolerate retries and preserve the other document type', () => {
  const { state, run } = engine();
  for (const type of ['Tax Invoice', 'Bill of Supply']) {
    const row = Array(25).fill('');
    row[0] = 'TEST-1'; row[1] = '2026-10-26'; row[2] = 'Synthetic Customer';
    row[16] = type; row[19] = false;
    state.InvoiceData.push(row);
  }
  run('deleteInvoice', ['TEST-1', 'Tax Invoice']);
  assert.equal(run('deleteInvoice', ['TEST-1', 'Tax Invoice']).alreadyRecycled, true);
  assert.equal(state.InvoiceData[2][19], false);
  run('restoreInvoice', ['TEST-1', 'Tax Invoice']);
  assert.equal(run('restoreInvoice', ['TEST-1', 'Tax Invoice']).alreadyRestored, true);
  assert.equal(state.InvoiceData[1][19], false);
});

test('permanent deletion refuses an active invoice', () => {
  const { state, run } = engine();
  const row = Array(25).fill('');
  row[0] = 'TEST-2'; row[16] = 'Tax Invoice'; row[19] = false;
  state.InvoiceData.push(row);
  assert.throws(() => run('permanentlyDeleteInvoice', ['TEST-2', 'Tax Invoice']), /not recycled|changed/i);
  assert.equal(state.InvoiceData.length, 2);
});
