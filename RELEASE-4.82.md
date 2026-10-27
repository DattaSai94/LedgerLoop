# LedgerLoop 4.82 (build 111)

Ledger overview date-filter correction, retaining the 4.81 save optimization, latest date/time ordering and prior approved features.

The compact Filter toolbar removed the hidden date label still used by Apply/Clear, causing an exception before filtering. That label is now retained. The applied period and result count appear in a live status message. Old overview/snapshot responses cannot replace a newer selection, including changing away from a range and back. Saved bills preserve the active filters; failed reads do not silently show unrelated all-date results. Totals follow date, name, balance, customer/supplier and hidden selections. Balances include earlier entries through To for parties active in the selected period, as the existing explanation states.

## Validation

32 final JavaScript/browser suites, six native save tests, PrivateImageCache JVM tests and 16 local security-rule/atomicity checks passed during the full review. Required syntax/router47/bridge9/engine and the new date-filter regression passed again immediately before assembly. The filter regression covers original Apply/Clear behaviour, single/inclusive/open-ended/empty/invalid ranges, cumulative balances, name/balance/type intersections, matching totals, save preserves filter, delayed snapshot/Apply races and failure/retry. See WORKFLOW-REVIEW.md for coverage and device/live-service limits.

No financial records, database backups or production rules/APIs are changed by this release. Backup auto-cleanup remains separately server-deployment pending. Physical phone verification follows installation; actual biometric, sharing/printing and production latency are not claimed as tested here.

## Verified artifact

LedgerLoop-4.82-build111.apk — 2,466,902 bytes.
SHA-256: `f286a5f8a4a63551f52de4bba26047f88b1881df560ce21ed24da72fb43ab22a`.
Package `com.svstraders.mobileinvoice`, versionCode111/versionName4.82, minSdk26/targetSdk35.
Original certificate SHA-1: `C2:A3:07:E9:4B:B5:A4:A3:D5:02:F5:DF:70:ED:91:0F:1A:4E:C9:16`.
Release assembly with lint/shrinking passed in 2m14s. Original certificate, v2/v3 signatures, 16 KB alignment, version/package and exact bundled UI/bridge/engine/RPC/license verified; every unsigned ZIP entry survives signing unchanged. Extracted assets/Index.html from the signed APK and ran the complete overview filter regression against that packaged HTML successfully. Logs: ignored tmp/build-4.82.log, tmp/apk482-signature-verification.txt and tmp/ledger-filter/packaged-482-filter.log.
Drive: https://drive.google.com/file/d/124cz-revOmF9Hxtf4AHIGqANQGMOu-vK/view?usp=drivesdk
