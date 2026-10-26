# LedgerLoop 4.60 — invoice views and confirmed cleanup

16 October 2026 (Asia/Kolkata)

## Spreadsheet changes

Created Tax Invoices (sheet ID 2026101601) and Bills of Supply (2026101602) in the existing linked workbook. Both are formula-based active-invoice views of InvoiceData. They project readable business columns and PDF links, omit blank records, and exclude Recycle Bin records. Legacy blank document types are treated as Tax Invoice, matching the app. Headers are frozen; numeric/date formatting and readable column sizes were verified through the Google-rendered Sheet in Chrome.

Private operational counts omitted from source notes.

## Read-only audit

Private operational/business details omitted from source recovery notes.

The audit does not establish that a historical cleanup request failed. Specific code paths that could cause incomplete cleanup were reproduced with synthetic fixtures. clasp log retrieval was unavailable because the script's linked GCP log project ID is not configured locally.

## Fixes

- Before: Firestore deletion completed first; later archive errors were swallowed. Permanent deletion could incorrectly return alreadyDeleted when the sheet row was still active after a failed recycle sync.
- After: recycle/restore wait for the archive RPC before committing the Firestore change. Server operations tolerate retries of an already recycled/restored record.
- Permanent deletion and Empty Bin validate the selected Firestore recycle records, require an explicit archiveChecked acknowledgement, and commit Firestore removal only after archive/PDF cleanup succeeds.
- A matching saved file URL or request ID permits cleanup of a stale active archive row for the exact selected invoice. A mismatched/replacement record is rejected. Tax and Supply matching stays separate.
- PDF cleanup failure retains the archive row and the new client retains the Firestore recycle record, making retry possible. The legacy server Empty Bin route also retains failed PDF references.
- Empty Bin sends cleanup only for its selected Firestore recycle entries, rather than globally deleting every archived recycled row.

Firestore and Apps Script are separate services, not a distributed atomic transaction. If Firestore changes after archive cleanup but before commit, the retained recycle record can be retried safely. Other users must update to APK 4.60 to receive the new client-side ordering and failure behavior. Older APKs retain their old best-effort behavior.

## Verification and release

46 API tests and 14 Firestore RPC integration tests passed, including network failure, PDF denial, stale active archive, mismatched identity, document-type isolation, partial Empty Bin failure and revision-conflict retries. Firestore engine, 9 bridge tests, syntax checks and the browser regression passed. Native lint and assembleDebug passed. The browser regression also passed on APK-extracted HTML. All seven bundled assets match checked source, and the APK signature matches the original signing key.

Apps Script version 45 is active on the existing deployment ID. Its deployment pointer and immutable version source were read back and match tested source. No new deployment endpoint was created.

APK: LedgerLoop-4.60-build89.apk; package com.svstraders.mobileinvoice; versionCode 89.
SHA-256: 9eeba79c9203bb71c68b38fe250ee37d89b672e89ceb1ceacb84fc3cd5bf1feb
Drive: https://drive.google.com/file/d/1kOPco-Za2tDspsdOBw70LtjKp-xbmL79/view?usp=drivesdk

No real invoice was permanently deleted as a test. A physical phone round-trip remains unverified. No billing features, account permissions or Firestore rules were changed.
