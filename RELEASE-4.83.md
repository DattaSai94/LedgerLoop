# LedgerLoop 4.83 (build 112)

Selected-period amounts given/received and final totals, retaining the 4.82 filter fixes and all prior approved features.

- Selecting dates shows **You gave** and **You got** separately in the overview header and on each party row. Only entries within those dates contribute; opening balances and later transactions are excluded. Equal amounts given/received remain separate and are not netted to zero.
- **Total gave / Total got** appear after the customer list pager and include all matching records across every page. Name, party type, activity type and hidden-party choices affect the same totals.
- View entries opens the selected period. Show all dates restores the normal current-balance overview and hides the period footer. Cumulative accounting balances remain separate and unchanged.
- Read-only derived periodGave/periodGot fields flow through the account-isolated Firestore engine and save snapshots. Older cached snapshots without those fields cannot be displayed as period activity. No database-column migration or production API deployment is required for this client feature.
- PDF/JPG generation formatting unchanged.

## Validation

33 JavaScript/browser suites passed on final implementation. Required syntax/router47/bridge9/engine, exact-cent/timezone period activity and full overview/filter/footer regressions passed again before assembly. Coverage includes prior-balance exclusion, independent gross totals, equal gave/got, inclusive/open-ended/empty dates, customer/supplier/name/activity selections, stale replies, failed reads, clear, matching-period navigation, light/black themes, 320/390/768px layouts, period text contrast and 17-record/two-page footer totals. Previous native save/cache/rules coverage is documented in WORKFLOW-REVIEW.md; no physical-phone, real sharing/biometric or production timing verification is claimed.

No real financial records, database backups or production rules/APIs are changed by this release. Backup auto-cleanup remains separately server-deployment pending.

## Verified artifact

LedgerLoop-4.83-build112.apk — 2,466,902 bytes.
SHA-256: `60e5d1bbcad501d67500577a666487c3c994705e8ccaddb672c14668d92c7f55`.
Package `com.svstraders.mobileinvoice`, versionCode112/versionName4.83, minSdk26/targetSdk35.
Original certificate SHA-1: `C2:A3:07:E9:4B:B5:A4:A3:D5:02:F5:DF:70:ED:91:0F:1A:4E:C9:16`.
Release assembly with lint/shrinking passed in 1m49s. Original certificate, v2/v3 signatures, 16 KB alignment, version/package, exact bundled UI/bridge/engine/RPC/license and unsigned ZIP entry preservation verified. Extracted HTML from the signed APK and ran the overview/period-activity/footer regression against that packaged HTML successfully. Logs: ignored tmp/build-4.83.log, tmp/apk483-signature-verification.txt and tmp/period-activity/packaged-483-filter.log.
Drive: https://drive.google.com/file/d/18J4OMno6pV99Qs1eDnhPJ-Hqb8gCA_rW/view?usp=drivesdk
