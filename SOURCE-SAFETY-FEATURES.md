# Unreleased source: undo, customer ageing and phone backup health

User selected these three features. Implemented on investigate/offline-retry on top of the confirmed working4.95 source. No APK build, signing, installation, production deployment or real-record change was performed. Existing4.95 tag/recovery branch/Drive ZIP remain unchanged. The user has not requested an APK for these features yet.

## Undo recent edits/deletions

Account → Undo & activity (also Settings → Activity history) shows Undo change for eligible edits/deletions saved on this phone after this update. History retains up to100 summaries; undo retains at most20 eligible changes with250k-character per-operation and1M-character aggregate limits. Internal inverse patches are private native journal metadata and are stripped from activity responses. Older summaries and permanent deletions/bulk imports/settings changes/new record creation cannot be undone through this feature.

Undo requires the exact current version produced by the original operation. It refuses newer edits or another account's operation, keeps unrelated records, restores linked bill/ledger rows atomically, validates financial relationships and enqueues a compensating operation. It never removes an already queued original operation or rewrites the cloud audit log. A later remote conflict is still retained for review by the existing sync engine. Already-undone operations cannot be replayed. The existing chunked SQLite reads, durable outbox and constructor keep rules are unchanged.

## Customer ageing

Reports → Customer ageing: choose an as-of date and filter0–30,31–60,61–90 or90+days. Calculations use ledger debits once, without double-counting invoice/bill records. Valid bill allocations are applied first; remaining receipts reduce oldest debit balances. Groups use entry date rather than contractual due date. Future-dated rows and known suppliers are excluded; advances are separate. Invalid dates are disclosed as exclusions; duplicate identities/negative or excessive amounts fail with a review error. Calculations use integer cents and do not modify or allocate any financial row. The method explanation is visible in the screen. Read-only function is in shared API source and generated local engine; no Apps Script deployment is needed by the native app.

## Phone backup health

Account → Backup health opens the existing phone-backup section. Existing file checks verify checksum, matching account, six-table structure and local-photo completeness without restoring. State shows last verified time, snapshot creation time, row/photo counts, whether current records differ, age over7days and linked photos with no saved copy. Sync success is not presented as a backup. Health tracks phone backup files only; it makes no assertion about a Drive spreadsheet's integrity.

New phone backup saves now close the output, re-open the chosen file with a48MB bound, validate it and compare its checksum with the generated snapshot before reporting saved-and-verified. Best-effort persistent URI permission enables later Recheck saved file; unavailable/revoked file access reports failure and asks to choose a file or save again. Account-scoped private preferences contain verification metadata/URI/digest, not financial records or credentials. Remote-only photo copies still require their own backup. Existing JSON backups remain private, unencrypted exports as disclosed by the existing flow.

## Verification

All101 native tests pass, including7 new cases for persistent undo of edit/delete, duplicate undo rejection, preservation of newer/foreign/unrelated records, atomic bill+ledger restoration, undo limits, corruption/wrong-account/missing-file checks, changed-record metadata and exclusion of invoice-PDF links from photo warnings. Lint has0errors/23existing warnings. Router47, bridge9, engine/accounting and RPC57 pass, including new local-only recovery/ageing dispatch and reload after undo. Source syntax/styles/mirrors pass.

New ageing engine suite checks bucket boundaries, integer-cent arithmetic, FIFO and allocated receipts, advances, future/supplier exclusion, invalid-date disclosures, malformed amounts/duplicate IDs and no input mutation. New browser suite checks ageing filtering/date controls,320/390/768px light/dark layouts, undo cancellation/conflict/retry, account navigation and checking a backup without restoring/corruption/account reset. Existing offline/XLSX/PDF/photo-backup workflow, account appearance, black-theme contrast, responsive, polish and prepared-document regression suites pass. Test fixtures are synthetic. Initial fixtures omitted a new party and created a sparse JSON row; corrected without relaxing product validation.

Physical Android17 workflows, document-provider persistent permission behavior and signed optimized release still require a separately authorized APK build/device test. Version remains4.95/build124 in source until that build is requested. Main remains the older fallback runtime with pointers to this branch; do not use main as latest feature source.


Build follow-up: the user subsequently requested the APK. Version advances to4.96/build125; see RELEASE-4.96-TEST.md for final build/signature checks, artifact and phone acceptance limits. The implementation-phase statements above describe work before that request.
