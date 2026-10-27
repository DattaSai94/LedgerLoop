# LedgerLoop 4.81 (build 110)

Ledger save performance improvements and newest date/time ordering, with all approved 4.80 features retained.

- Replaces sequential Firestore fragment reads inside the save transaction with one server query per changed table, started in parallel. The transaction still checks every table revision before writing. Conflicting changes or an account switch reject safely; successful saves are reported only after Firebase acknowledges them.
- Writes only changed fragments and commits the table metadata/activity atomically. Existing size limits, legacy inline-table migration and obsolete-fragment cleanup remain.
- Statements show latest transaction date first, then latest saved timestamp within that date. Saved time appears on cards when available. Missing historical times are not invented. Accounting balances use matching chronology; refresh returns to the newest page.
- Black theme, reconciliation, global search and previous features retained. PDF/JPG layout code unchanged.

## Validation

31 non-emulator JavaScript/browser suites and six native production-method tests passed during implementation. Required syntax/router47/bridge9/engine/RPC33 and chronology tests passed again before assembly. Synthetic native tests cover changed-fragment selection, growth/shrink, concurrent revision conflicts, failed reads, account changes and legacy inline tables. In the 620-row/31-fragment test, transactional document reads decrease from 32 to one, plus one server chunk query. This is an operation-count result, not measured phone latency; profile checks, network conditions and queued requests can still affect real save time.

Physical-phone save latency and time rendering remain to be checked after installation. No real financial record modification or production API deployment is part of this release. Backup auto-cleanup remains separately deployment-pending.

## Verified artifact

LedgerLoop-4.81-build110.apk — 2,466,902 bytes.
SHA-256: `1518aba72aca1cc1c8afc9419023e81326b3a90d95a33d48a5ef724a3b4c4137`.
Package `com.svstraders.mobileinvoice`; versionCode110/versionName4.81; minSdk26/targetSdk35.
Original certificate SHA-1: `C2:A3:07:E9:4B:B5:A4:A3:D5:02:F5:DF:70:ED:91:0F:1A:4E:C9:16`.
Release assembly with lint/shrinking passed in 6m2s. Verified original certificate, v2/v3 signatures, 16 KB alignment, version/package and exact bundled source/bridge/engine/RPC/license; every unsigned ZIP entry survives signing unchanged. Logs: ignored tmp/build-4.81.log and tmp/apk481-signature-verification.txt.
Drive: https://drive.google.com/file/d/1D91s-JlXs7_N-IlpRaoJvJoHKm1wJlYH/view?usp=drivesdk
