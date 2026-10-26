(function () {
  if (!window.AndroidBridge) return;

  const callbacks = new Map();
  let nextCallbackId = 1;
  const RPC_TIMEOUT_MS = 140000;
  const rawLocalStorage = window.localStorage;
  let storageAccountKey = typeof window.AndroidBridge.getStorageAccountKey === 'function' ? String(window.AndroidBridge.getStorageAccountKey() || 'guest') : 'guest';
  function scopedStorage(raw) {
    const prefix = 'llAccount:' + storageAccountKey + ':';
    const keys = () => { const values=[]; for(let i=0;i<raw.length;i++){const key=raw.key(i);if(key&&key.startsWith(prefix))values.push(key.slice(prefix.length));}return values; };
    return {getItem:key=>raw.getItem(prefix+key),setItem:(key,value)=>raw.setItem(prefix+key,String(value)),removeItem:key=>raw.removeItem(prefix+key),clear:()=>keys().forEach(key=>raw.removeItem(prefix+key)),key:index=>keys()[index]||null,get length(){return keys().length;}};
  }
  // Set the account namespace before any application script reads cached records.
  Object.defineProperty(window,'localStorage',{configurable:true,value:scopedStorage(rawLocalStorage)});
  Object.defineProperty(window,'sessionStorage',{configurable:true,value:scopedStorage(window.sessionStorage)});
  function acceptStorageAccount(response) {
    const next=response&&response.ok&&response.result&&response.result.accountKey;
    if(!next||String(next)===storageAccountKey)return false;
    if(response.result.legacy){
      for(let i=0;i<rawLocalStorage.length;i++){const key=rawLocalStorage.key(i);if(!key||key.startsWith('llAccount:'))continue;
        const target='llAccount:'+next+':'+key;if(rawLocalStorage.getItem(target)===null)rawLocalStorage.setItem(target,rawLocalStorage.getItem(key));
      }
    }
    callbacks.forEach(clearTimer);callbacks.clear();
    window.location.reload();return true;
  }


  function clearTimer(callback) {
    if (callback && callback.timer) {
      clearTimeout(callback.timer);
      callback.timer = null;
    }
  }

  function startTimeout(callbackId) {
    const callback = callbacks.get(String(callbackId));
    if (!callback) return;
    callback.timer = setTimeout(function () {
      window.__mobileBridgeResult(callbackId, {
        ok: false,
        error: 'The server is taking too long to respond. Check your connection, then try again.'
      });
    }, RPC_TIMEOUT_MS);
  }

  function requestKey(form) {
    return 'mobilePendingInvoice:' + String(form.documentType || 'Tax Invoice') + ':' + String(form.invoiceNumber || '');
  }

  function prepareInvoiceRequest(form) {
    const copy = Object.assign({}, form);
    delete copy._mobileRequestId;
    const fingerprint = JSON.stringify(copy);
    const key = requestKey(form);
    try {
      const pending = JSON.parse(localStorage.getItem(key) || 'null');
      if (pending && pending.fingerprint === fingerprint && pending.id) {
        form._mobileRequestId = pending.id;
        return;
      }
      const id = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
      form._mobileRequestId = id;
      localStorage.setItem(key, JSON.stringify({ id, fingerprint }));
    } catch (_) {
      form._mobileRequestId = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
    }
  }

  function clearInvoiceRequest(form) {
    if (form) try { localStorage.removeItem(requestKey(form)); } catch (_) {}
  }

  window.__mobileBridgeResult = function (callbackId, response) {
    const callback = callbacks.get(String(callbackId));
    if (!callback) return;
    callbacks.delete(String(callbackId));
    clearTimer(callback);
    if (response && response.ok) {
      if(callback.method==='getAccountInfo')window.dispatchEvent(new CustomEvent('mobile-account-info',{detail:response.result}));
      if (typeof callback.success === 'function') {
        if (callback.method === 'saveInvoice') clearInvoiceRequest(callback.args && callback.args[0]);
        try {
          callback.success(response.result, callback.userObject);
        } catch (error) {
          // The server may already have committed the invoice. Never let a
          // rendering/preview error leave the submit button stuck at Creating.
          if (callback.method === 'saveInvoice') {
            const button = document.querySelector('#b');
            const message = document.querySelector('#msg');
            const number = response.result && response.result.invoiceNumber;
            if (button) {
              button.disabled = false;
              button.textContent = 'Create PDF Invoice';
            }
            if (message) message.textContent = 'Invoice ' + String(number || '') +
              ' was saved successfully. Reopen Invoice History if the preview did not load.';
          } else {
            throw error;
          }
        }
      }
    } else if (callback.method === 'saveInvoice' && !callback.reconciled) {
      const form = callback.args && callback.args[0] || {};
      const lookupId = String(nextCallbackId++);
      const originalError = { message: String(response && response.error || 'Invoice save could not be confirmed.') };
      const retryLookup = /timed?\s*out|timeout|connect|taking too long|HTTP 5\d\d/i.test(originalError.message);
      let lookupAttempts = 0;
      function lookUpSavedInvoice() {
        if (!callbacks.has(lookupId)) return;
        lookupAttempts++;
        try {
          window.AndroidBridge.invokeServerCall(lookupId, 'getInvoice', JSON.stringify([
            form.invoiceNumber,
            form._mobileRequestId || '',
            form.documentType || 'Tax Invoice'
          ]));
        } catch (_) {
          const pending = callbacks.get(lookupId);
          callbacks.delete(lookupId);
          clearTimer(pending);
          if (typeof callback.failure === 'function') callback.failure(originalError, callback.userObject);
        }
      }
      let reconciliationCallback;
      function scheduleLookup() {
        setTimeout(function () {
          if (callbacks.has(lookupId)) return;
          callbacks.set(lookupId, reconciliationCallback);
          startTimeout(lookupId);
          lookUpSavedInvoice();
        }, 2500);
      }
      reconciliationCallback = {
        method: 'invoice-reconciliation',
        success: function (invoice) {
          const sameInvoice = invoice
            && String(invoice.invoiceNumber) === String(form.invoiceNumber)
            && String(invoice.clientName || '').trim() === String(form.clientName || '').trim()
            && Math.round(Number(invoice.amount) * 100) === Math.round((Number(form.quantity) || 0) * (Number(form.rate) || 0) * 100)
            && String(invoice.documentType || 'Tax Invoice') === String(form.documentType || 'Tax Invoice')
            && (invoice.mobileRequestMatched === true ||
              Math.round(Number(invoice.totalValue || 0) * 100) === Math.round((
                (Number(form.quantity) || 0) * (Number(form.rate) || 0)
                + (String(form.documentType || 'Tax Invoice') === 'Bill of Supply' ? 0 : (Number(form.nonTaxableAmount) || 0))
                + (String(form.documentType || 'Tax Invoice') === 'Bill of Supply' ? 0 : Math.round((Number(form.quantity) || 0) * (Number(form.rate) || 0) * 18) / 100)
              ) * 100));
          if (sameInvoice && invoice.fileUrl && typeof callback.success === 'function') {
            clearInvoiceRequest(form);
            callback.success({
              invoiceNumber: invoice.invoiceNumber,
              amount: invoice.amount,
              tax18: invoice.tax18,
              totalValue: invoice.totalValue,
              documentType: invoice.documentType || form.documentType || 'Tax Invoice',
              reconciled: true
            }, callback.userObject);
          } else if (sameInvoice && lookupAttempts < 4) {
            scheduleLookup();
          } else if (!invoice && retryLookup && lookupAttempts < 4) {
            scheduleLookup();
          } else if (typeof callback.failure === 'function') {
            const error = sameInvoice && !invoice.fileUrl
              ? { message: 'The invoice was saved, but its PDF is still being prepared. Wait briefly, then retry; the app will safely resume the same invoice.' }
              : originalError;
            callback.failure(error, callback.userObject);
          }
        },
        failure: function () {
          if (retryLookup && lookupAttempts < 4) {
            scheduleLookup();
          } else if (typeof callback.failure === 'function') {
            callback.failure(originalError, callback.userObject);
          }
        }
      };
      callbacks.set(lookupId, reconciliationCallback);
      startTimeout(lookupId);
      lookUpSavedInvoice();
    } else if (typeof callback.failure === 'function') {
      callback.failure({ message: String(response && response.error || 'The request failed.') }, callback.userObject);
    }
  };

  // Native Google sign-in completes outside the normal Apps Script RPC path.
  // Keep the Account screen in sync when a user explicitly reconnects.
  window.__mobileAuthState = function (response) {
    if (acceptStorageAccount(response)) return;
    if(response&&response.ok)window.dispatchEvent(new CustomEvent("mobile-account-info",{detail:response.result}));
    if(response && response.signedOut && storageAccountKey!=="guest"){callbacks.forEach(clearTimer);callbacks.clear();window.location.reload();return;}
    const status = document.querySelector('#accountReconnectStatus');
    const reconnect = document.querySelector('#accountReconnect');
    const email = document.querySelector('#accountEmail');
    const access = document.querySelector('#accountAccess');
    const button = reconnect;
    const ok = !!(response && response.ok);
    const signedOut = !!(response && response.signedOut);
    if (status) status.textContent = ok ? 'Connected' : signedOut ? 'Signed out on this device.' : String(response && response.error || 'Could not reconnect. Please try again.');
    if (reconnect) {
      reconnect.hidden = ok;
      reconnect.textContent = signedOut ? 'Sign in with Google' : 'Reconnect Google';
    }
    if (button) {
      button.disabled = false;
      button.textContent = signedOut ? 'Sign in with Google' : 'Reconnect Google';
    }
    if (ok && response.result) {
      if (email && response.result.email) email.textContent = response.result.email;
      if (access) access.textContent = response.result.access || 'Signed in with Google';
    } else if (signedOut) {
      if (email) email.textContent = 'Not signed in';
      if (access) access.textContent = 'Sign in to sync your business records.';
    }
    if (typeof window.__mobileStartupAuthState === 'function') {
      window.__mobileStartupAuthState(response || {});
    }
  };

  function runner(success, failure, userObject) {
    return new Proxy({}, {
      get: function (_target, property) {
        if (property === 'withSuccessHandler') return handler => runner(handler, failure, userObject);
        if (property === 'withFailureHandler') return handler => runner(success, handler, userObject);
        if (property === 'withUserObject') return value => runner(success, failure, value);
        if (property === 'toJSON') return undefined;
        return function () {
          const callbackId = String(nextCallbackId++);
          const args = Array.from(arguments);
          if (String(property) === 'saveInvoice') {
            try {
              args[0] = Object.assign({}, args[0] || {});
              prepareInvoiceRequest(args[0]);
              window.__mobileLastInvoiceData = args[0];
            } catch (_) {}
          }
          callbacks.set(callbackId, { success, failure, userObject, method: String(property), args });
          startTimeout(callbackId);
          try {
            window.AndroidBridge.invokeServerCall(callbackId, String(property), JSON.stringify(args));
          } catch (error) {
            window.__mobileBridgeResult(callbackId, { ok: false, error: error.message || error });
          }
        };
      }
    });
  }

  window.google = window.google || {};
  window.google.script = window.google.script || {};
  window.google.script.run = runner(null, null, null);

  document.addEventListener('click', function (event) {
    const reconnect = event.target && event.target.closest && event.target.closest('#accountReconnect');
    if (reconnect) {
      event.preventDefault();
      if (!window.AndroidBridge || typeof window.AndroidBridge.reconnect !== 'function') {
        const status = document.querySelector('#accountReconnectStatus');
        if (status) status.textContent = 'Google sign-in is available in the LedgerLoop Android app.';
        return;
      }
      reconnect.disabled = true;
      reconnect.textContent = 'Connecting to Google…';
      const status = document.querySelector('#accountReconnectStatus');
      if (status) status.textContent = 'Opening Google sign-in…';
      window.AndroidBridge.reconnect();
      return;
    }
    if (event.target && event.target.closest && event.target.closest('#appAccountSignOut')) {
      event.preventDefault();
      const button = event.target.closest('#appAccountSignOut');
      if (!window.AndroidBridge || typeof window.AndroidBridge.signOut !== 'function') return;
      button.disabled = true;
      button.textContent = 'Signing out…';
      window.__mobileAuthState({ ok: false, signedOut: true });
      window.AndroidBridge.signOut();
      button.disabled = false;
      button.textContent = 'Sign out';
    }
  }, true);
})();
