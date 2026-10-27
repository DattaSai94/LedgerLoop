# LedgerLoop 4.80 (build 109)

The approved black theme, customer reconciliation and app-wide record search, including all earlier app changes.

- Dark theme now uses black backgrounds, distinct charcoal cards/controls, neutral text/icons and black Android bars. Red/green financial meanings remain.
- Header search finds customers/suppliers, ledger transactions, Sales Bills and active tax/supply invoices by names, phone, references, dates and formatted amounts. Record-type filtering, refresh, bounded results, read-only summaries and statement navigation are included; invoice PDF viewing uses the existing native path. Search data is cleared on account changes and no search history is persisted.
- Reconciliation in Reports, Ledger tools and customer statements compares Sales Bills and linked ledger entries, reconstructs balances for a selected period and flags missing, mismatched, duplicate, date and customer links. Optional customer-stated balance comparison is temporary. Uses integer cents; does not alter records. Separate tax/supply invoices are not counted again.
- Existing app-wide font/theme preview and explicit Apply behaviour retained. PDF/JPG generation formatting unchanged.

## Validation

30 non-emulator suites covered during implementation, with the corrected new UI harness passing its final rerun. Required syntax/router47/bridge9/engine and workspace accounting/search checks passed again before the build. Expanded RPC33 verifies local read-only routing and fresh reconciliation reads. New synthetic engine/UI tests cover period/opening/advance balances, wrong/missing/duplicate links, formatted multi-term search, deleted/type filtering, bounded results, navigation, error/refresh/clear and account cleanup. Contrast checks pass 19 screen states, including the new screens. No physical-phone, native PDF-opening or biometric/sharing test is claimed.

Release artifact verification and Drive delivery are recorded below after completion. No installation, real record mutation or production API deployment is part of this release. These two new features run in the bundled account-isolated Firestore engine; previously requested backup auto-cleanup still requires the separately documented Apps Script deployment.

## Verified artifact

LedgerLoop-4.80-build109.apk — 2,466,902 bytes.
SHA-256: `418207919ce5b782a787745e0beecb750ecce0cea537d3ba4f441ca11df56d6c`.
Package `com.svstraders.mobileinvoice`, versionCode109/versionName4.80, minSdk26/targetSdk35.
Original certificate SHA-1: `C2:A3:07:E9:4B:B5:A4:A3:D5:02:F5:DF:70:ED:91:0F:1A:4E:C9:16`.
Release assembly succeeded with lint/shrinking in 1m44s. Verified v2/v3 signatures, original certificate, 16 KB alignment, package/version, exact bundled UI/bridge/engine/RPC/license and unchanged unsigned ZIP entry contents after signing. Logs: ignored tmp/build-4.80.log and tmp/apk480-signature-verification.txt.
Drive: https://drive.google.com/file/d/1Xe8yXLV-dNn0zIuSdN7i6WhyoPyxUgxP/view?usp=drivesdk
