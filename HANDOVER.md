# Development handover — 2026-10-16

## Recovery update — 2026-10-26

The user confirmed that their phone runs **4.73 / build 102**, while GitHub main still contained the 4.57 source. The newer source is on their currently inactive computer. See [the 4.73 recovery snapshot](recovery/ledgerloop-4.73/README.md) for exact APK assets, hashes, provenance, verification commands and the safe source-reconciliation procedure. This snapshot supplements the older source; it does not make the older Java/Apps Script tree a complete 4.73 build.

Firebase CLI login, project access and an Android Java compile of the older tree succeeded in this environment. The installed SDK/JDK are under `/workspace/toolchains`; source `/workspace/toolchains/ledgerloop-env.sh` when using them. No original keystore was found. Both Drive APKs 4.72/build101 and 4.73/build102 passed signature verification and match the original certificate recorded in OFFICE-SETUP.md.

Live default Firestore rules contain account activity permissions missing from the repository's deploy configuration. They are saved separately under `recovery/ledgerloop-4.73/firebase/`; do not overwrite production with the older deploy file. Live indexes were empty and matched the old repository configuration. No deployment, billing change or business-record modification was made. Original APKs remain unchanged in private Drive. Source history is retained; do not reset the offline computer's working tree when reconnecting it.

The earlier router/bridge tests (38 + 9), Firestore engine checks, source syntax checks and Java compile passed against the older source. Recovery verification and synthetic tests are recorded with the snapshot; these checks do not establish phone behavior or full native/server parity. The historical release notes below describe the older baseline.

User wants a free-only, secure LedgerLoop app and development continuity on an office computer while the original PC is offline. Do not enable billing, paid Storage, Functions, TTL, PITR or managed backup features.

## Current architecture

Android WebView with bundled HTML/JS, native Firebase Auth and Firestore. Six account-owned tables: InvoiceData, Bills, Ledger, Ledger Parties, Customers, Settings. Atomic revisions/chunks protect linked edits. Apps Script verifies tokens and provides private Drive media, PDF rendering and spreadsheet backups/exports. Other accounts have separate records and Drive folders. Primary verified admin has Block/Allow controls. Blocking does not erase previously downloaded data.

Authoritative UI is `outputs/Index.deploy.html`; keep `outputs/Index.html` in sync. Gradle inserts mobile-bridge, firestore-engine and firestore-rpc scripts when bundling. Update `mobile-apk/api/Code.gs`, keep `outputs/Code.gs` synchronized, and regenerate `firestore-engine.js` with `node mobile-apk/scripts/build-firestore-engine.cjs` when the shared record functions change.

## Current fixes and release status

APK 4.55 was delivered. First verified account import completed in production after live rules were corrected. The Firebase tool previously reported deploy success while old rules remained live; direct CLI deploy and live-rule readback corrected that issue. Always read back live rules.

User reported GST PDF menu failures, slow PDF handling and Bill of Supply deletion error `sheet.getDataRange is not a function`. Fixed the missing getDataRange adapter, added visible GST action status, cached PDF retrieval within a session, and added ownership-checked direct reading of an existing valid Drive PDF before opening Sheets. New PDF generation still uses Apps Script rendering; no zero-latency promise.

Source is now 4.57/versionCode 86. Its candidate assembleDebug succeeded. Do not call it fully released: final broad checks, signature/asset verification and the final APK upload still need completion. A 4.56 APK was uploaded during work but is superseded and should not be recommended. Apps Script version 43 was deployed with the PDF retrieval optimization.

Tests passed: 38 API router checks; pure Firestore engine bill/ledger changes, invoice delete/restore/permanent-delete and merge restore; browser test of actual bundled GST menu called all four native PDF actions and confirmed Firestore deletion. Phone WhatsApp delivery, physical printing and actual PDF creation timing remain device verification. Browser fixture test files under the original tmp folder contain real data snapshots and are intentionally excluded; reproduce them with synthetic fixtures.

## Remaining work

Finish the user-requested all-functions review before the final APK build/release. Verify both Tax and Supply report menus, delete/recycle/restore, linked sales bills and ledger, image uploads, exports, backup/restore, admin restrictions and screen state. Preserve approved compact layouts, WhatsApp icon and transitions. Do not delete actual user records as a test. No account tokens or signing keys are included in this repository.
