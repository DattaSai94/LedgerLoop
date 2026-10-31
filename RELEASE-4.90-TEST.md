# LedgerLoop4.90 / build119 — offline test APK

User explicitly requested an APK to test the isolated offline fix. This is an experimental retry, not confirmation that the phone's previous sign-in crash is resolved. Working main remains4.89 behavior with the company-heading source change; offline implementation stays on investigate/offline-retry.

Includes bounded SQLite journal/photo reads fixing the native CursorWindow failure reproduced with2,400 synthetic entries; account data/schema preserved. Full archived offline workflows remain included, together with the latest saved-company statement PDF heading. Existing statement sharing creates viewable photo copies while preserving originals; fresh remote links/photos still require connectivity. No production record/photo permission was changed to test this build.

Adds private bounded Java exception capture before Application startup. On reopening after a captured error, native Copy error details and Reopen LedgerLoop controls appear before auth/data initialization. Nothing uploads automatically. Copying is user-initiated; manual Reopen clears only the diagnostic text file. Native process crashes, OS kills and out-of-memory failures may not leave a Java trace; this does not guarantee diagnosis of every failure.

Prepackaging checks:66 native tests pass (including persisted-crash recovery before auth), lint0 errors/23 warnings, source/modules/router47/bridge9/engine/RPC and synthetic PDF/offline workflows pass. Large-record regression includes Unicode, pending write, reopen and account isolation; large-photo read/backup and picture-account isolation pass. Browser fixtures validate PDF preparation/cache/invalidation, company-name payload, settings/customers/ledger/bills/payments/invoices/activity/search/reconciliation and real XLSX generation. No actual signed-in Android17 phone success is claimed.

Install as an update without uninstalling or clearing storage. Keep pending records intact. If it still crashes, reopen once and copy diagnostic details if shown. The confirmed working4.89 source and artifact remain preserved; Android normally blocks installing a lower version code over this test, so a return to pre-offline behavior would need a newer rollback APK, not uninstalling or downgrading with data loss.


Final assembly with shrinking/lint succeeded in1m35s. Original SHA1 C2:A3:07:E9:4B:B5:A4:A3:D5:02:F5:DF:70:ED:91:0F:1A:4E:C9:16, v2/v3 signatures,16KB alignment, package4.90/code119/min26/target35, exact source/scripts/resources and preservation of unsigned ZIP entries verified. Final mapping archived outside Git; it includes StartupDiagnostics and LocalRecordStore. Manifest retains the custom on-demand Application and Firebase/ProfileInstaller providers, without eager WorkManager initialization.

Artifact: outputs/releases/4.90/LedgerLoop-4.90-build119.apk —8,455,620bytes.
SHA256:52471b468f712dd521dd72bb681ffd6b967ba404f5ba53d5451e4a0f01f36792.

Download: https://drive.google.com/file/d/1kNX2wMXtfbYvOOigkpcRKPV7s14bnQz_/view?usp=drivesdk

Drive upload/readback verifies APK name/MIME/size/original parent/URL. Sharing unchanged. No live database, financial record, backup, photo permission, server/rules/billing change or older-APK deletion performed.
