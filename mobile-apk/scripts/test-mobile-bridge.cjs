const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const bridgeSource = fs.readFileSync(
  path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'mobile-bridge.js'),
  'utf8'
);

function createBridge(accountKey="guest", sharedValues) {
  const calls = [];
  const scheduled = [];
  const listeners = {};
  const authCalls = [];
  const values = sharedValues || new Map();
  const window = {
    dispatchEvent() {},
    location:{reload(){window.reloaded=true;}},
    AndroidBridge: {
      getStorageAccountKey(){return accountKey;},
      invokeServerCall(id, method, argsJson) {
        calls.push({ id: String(id), method, args: JSON.parse(argsJson) });
      },
      signOut() { authCalls.push('signOut'); },
      reconnect() { authCalls.push('reconnect'); }
    }
  };
  const ui = {
    button: { disabled: true, textContent: 'Creating…' },
    message: { textContent: '' },
    reconnect: { hidden: false, disabled: false, textContent: 'Reconnect Google' },
    status: { textContent: '' },
    email: { textContent: 'person@example.com' },
    access: { textContent: 'Signed in with Google' },
    signOut: { disabled: false, textContent: 'Sign out' }
  };
  const context = {
    window,
    document: {
      addEventListener(type, listener) { listeners[type] = listener; },
      querySelector(selector) {
        return ({
          '#b': ui.button, '#msg': ui.message,
          '#accountReconnect': ui.reconnect, '#accountReconnectStatus': ui.status,
          '#accountEmail': ui.email, '#accountAccess': ui.access,
          '#appAccountSignOut': ui.signOut
        })[selector] || null;
      }
    },
    localStorage: {
      getItem(key) { return values.has(key) ? values.get(key) : null; },
      setItem(key, value) { values.set(key, String(value)); },
      removeItem(key) { values.delete(key); }
    },
    setTimeout(callback, delay) {
      const item = { callback, delay };
      scheduled.push(item);
      return item;
    },
    clearTimeout() {},
    Map,
    Date,
    Math,
    JSON,
    Proxy,
    String,
    Array,
    Object
  };
  window.localStorage=context.localStorage;window.localStorage.key=i=>[...values.keys()][i]||null;Object.defineProperty(window.localStorage,'length',{get:()=>values.size});window.sessionStorage={getItem:()=>null,setItem(){},removeItem(){},key:()=>null,length:0};
  Object.defineProperty(context,'localStorage',{get:()=>window.localStorage});context.CustomEvent=class {constructor(type,options){this.type=type;this.detail=options.detail;}};
  vm.runInNewContext(bridgeSource, context, { filename: 'mobile-bridge.js' });
  return { window, calls, scheduled, values, ui, listeners, authCalls };
}

test('script.run sends RPC methods and returns a successful result', () => {
  const bridge = createBridge();
  let received;
  bridge.window.google.script.run
    .withSuccessHandler(value => { received = value; })
    .withFailureHandler(error => { throw new Error(error.message); })
    .getCustomers();

  assert.equal(bridge.calls[0].method, 'getCustomers');
  bridge.window.__mobileBridgeResult(bridge.calls[0].id, { ok: true, result: [{ name: 'Customer A' }] });
  assert.equal(received[0].name, 'Customer A');
});

test('invoice timeout reconciliation waits for the PDF before reporting success', () => {
  const bridge = createBridge();
  const form = {
    invoiceNumber: '12', documentType: 'Tax Invoice', clientName: 'Customer A',
    invoiceDate: '2026-10-08', quantity: '2', rate: '50', nonTaxableAmount: '10'
  };
  let received;
  let failed;
  bridge.window.google.script.run
    .withSuccessHandler(value => { received = value; })
    .withFailureHandler(error => { failed = error; })
    .saveInvoice(form);
  const saveCall = bridge.calls[0];

  bridge.window.__mobileBridgeResult(saveCall.id, { ok: false, error: 'The server is taking too long to respond.' });
  const firstLookup = bridge.calls.at(-1);
  assert.equal(firstLookup.method, 'getInvoice');
  assert.equal(firstLookup.args[2], 'Tax Invoice', 'recovery lookup stays within the original document type');

  bridge.window.__mobileBridgeResult(firstLookup.id, {
    ok: true,
    result: {
      invoiceNumber: '12', invoiceDate: '2026-10-08', clientName: 'Customer A',
      amount: 100, nonTaxableAmount: 10, tax18: 18, totalValue: 128,
      documentType: 'Tax Invoice', fileUrl: ''
    }
  });
  assert.equal(received, undefined, 'a sheet row without a PDF is not a completed invoice');
  assert.equal(failed, undefined);

  const retry = bridge.scheduled.at(-1);
  assert.equal(retry.delay, 2500);
  retry.callback();
  const secondLookup = bridge.calls.at(-1);
  assert.equal(secondLookup.method, 'getInvoice');

  bridge.window.__mobileBridgeResult(secondLookup.id, {
    ok: true,
    result: {
      invoiceNumber: '12', invoiceDate: '2026-10-08', clientName: 'Customer A',
      amount: 100, nonTaxableAmount: 10, tax18: 18, totalValue: 128,
      documentType: 'Tax Invoice', fileUrl: 'https://drive.google.com/file/d/id/view'
    }
  });
  assert.equal(received.invoiceNumber, '12');
  assert.equal(received.reconciled, true);
  assert.equal(failed, undefined);
});

test('invoice reconciliation trusts the server request id if date formatting differs', () => {
  const bridge = createBridge();
  const form = {
    invoiceNumber: '13', documentType: 'Tax Invoice', clientName: 'Customer A',
    invoiceDate: '2026-10-08', quantity: '2', rate: '50', nonTaxableAmount: '0'
  };
  let received;
  bridge.window.google.script.run.withSuccessHandler(value => { received = value; }).saveInvoice(form);
  const saveCall = bridge.calls[0];
  bridge.window.__mobileBridgeResult(saveCall.id, { ok: false, error: 'Read timed out' });
  const lookup = bridge.calls.at(-1);
  assert.equal(lookup.method, 'getInvoice');
  assert.ok(lookup.args[0][1], 'the invoice idempotency key is included in reconciliation');
  assert.equal(lookup.args[2], 'Tax Invoice');
  bridge.window.__mobileBridgeResult(lookup.id, {
    ok: true,
    result: {
      invoiceNumber: '13', invoiceDate: '2026-10-07', clientName: 'Customer A',
      amount: 100, nonTaxableAmount: 0, tax18: 18, totalValue: 118,
      documentType: 'Tax Invoice', fileUrl: 'https://drive.google.com/file/d/id/view'
    }
  });
  assert.equal(received.invoiceNumber, '13');
  assert.equal(received.reconciled, true);
});

test('a preview error cannot leave a saved invoice button stuck at Creating', () => {
  const bridge = createBridge();
  let reportError;
  bridge.window.google.script.run
    .withSuccessHandler(() => { throw new Error('preview render failed'); })
    .withFailureHandler(error => { reportError = error; })
    .saveInvoice({ invoiceNumber: '14' });
  bridge.window.__mobileBridgeResult(bridge.calls[0].id, {
    ok: true, result: { invoiceNumber: '14' }
  });
  assert.equal(bridge.ui.button.disabled, false);
  assert.equal(bridge.ui.button.textContent, 'Create PDF Invoice');
  assert.match(bridge.ui.message.textContent, /saved successfully/i);
  assert.equal(reportError, undefined);
});

test('Reconnect Google launches native sign-in and reports a successful session', () => {
  const bridge = createBridge();
  let prevented = false;
  const event = {
    preventDefault() { prevented = true; },
    target: { closest(selector) { return selector === '#accountReconnect' ? bridge.ui.reconnect : null; } }
  };
  bridge.listeners.click(event);
  assert.equal(prevented, true);
  assert.deepEqual(bridge.authCalls, ['reconnect']);
  assert.equal(bridge.ui.reconnect.disabled, true);
  assert.equal(bridge.ui.status.textContent, 'Opening Google sign-in…');

  bridge.window.__mobileAuthState({ ok: true, result: { email: 'person@example.com', access: 'Signed in with Google' } });
  assert.equal(bridge.ui.status.textContent, 'Connected');
  assert.equal(bridge.ui.reconnect.hidden, true);
  assert.equal(bridge.ui.reconnect.disabled, false);
});

test('Sign out clears the visible Account session state', () => {
  const bridge = createBridge();
  const event = {
    preventDefault() {},
    target: { closest(selector) { return selector === '#appAccountSignOut' ? bridge.ui.signOut : null; } }
  };
  bridge.listeners.click(event);
  assert.deepEqual(bridge.authCalls, ['signOut']);
  assert.equal(bridge.ui.email.textContent, 'Not signed in');
  assert.equal(bridge.ui.access.textContent, 'Sign in to sync your business records.');
  assert.equal(bridge.ui.status.textContent, 'Signed out on this device.');
  assert.equal(bridge.ui.reconnect.hidden, false);
  assert.equal(bridge.ui.reconnect.textContent, 'Sign in with Google');
});

test('native auth results are forwarded to the first-launch sign-in screen', () => {
  const bridge = createBridge();
  let received;
  bridge.window.__mobileStartupAuthState = response => { received = response; };
  const response = { ok: false, error: 'Google sign-in was cancelled.' };
  bridge.window.__mobileAuthState(response);
  assert.equal(received, response);
});

test('Account caches are separate and sign-out reloads without deleting saved data',()=>{
 const values=new Map(),a=createBridge('account-a',values);a.window.localStorage.setItem('ledgerCloudSnapshotV1','A records');
 const b=createBridge('account-b',values);assert.equal(b.window.localStorage.getItem('ledgerCloudSnapshotV1'),null);b.window.localStorage.setItem('ledgerCloudSnapshotV1','B records');
 assert.equal(a.window.localStorage.getItem('ledgerCloudSnapshotV1'),'A records');
 a.window.__mobileAuthState({ok:false,signedOut:true});assert.equal(a.window.reloaded,true);assert.equal(values.get('llAccount:account-a:ledgerCloudSnapshotV1'),'A records');
});
test('Only the verified primary account can migrate old unscoped records',()=>{
 const values=new Map([['ledgerCloudSnapshotV1','old owner records']]);const guest=createBridge('guest',values);
 guest.window.__mobileAuthState({ok:true,result:{accountKey:'new-account',legacy:false,email:'new@example.com'}});assert.equal(values.get('llAccount:new-account:ledgerCloudSnapshotV1'),undefined);
 const owner=createBridge('guest',values);owner.window.__mobileAuthState({ok:true,result:{accountKey:'owner-account',legacy:true,email:'owner@example.com'}});assert.equal(values.get('llAccount:owner-account:ledgerCloudSnapshotV1'),'old owner records');
});
