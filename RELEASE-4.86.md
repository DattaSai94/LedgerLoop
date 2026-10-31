# LedgerLoop 4.86 — build 115

Package: `com.svstraders.mobileinvoice`; Android 8.0 / API 26 or later; target SDK 35. Install as an update over the existing app using the original signing identity.

## Included

- Durable account-specific phone records and pending sync outbox, with network-constrained background retry. Independent changes merge; conflicting versions remain for review. A lost acknowledgement does not duplicate a financial write.
- Offline ledger/customer/bill/payment workflows, Tax Invoice and Bill of Supply creation/editing, local invoice PDFs and Sales Bill JPGs. Initial account download is required.
- Offline GST, invoice history, Bill of Supply, Sales Bill history and Ledger Excel generation, with Android file save/share handoff.
- Local activity history and invoice recycle/restore, including older invoices. Legacy Drive archives are retained until explicit cleanup.
- Phone backup/restore for records/settings and saved photos, with integrity/account checks and merge preview. Choose a local folder when offline;48MB limit; keep the unencrypted backup private.
- Prepared statement PDFs can be reused for Download/Share without another fetch. Uncached photo links still need connectivity or the photo-link option turned off.

First sign-in/download, remote-only photos and new shareable photo links, Google Drive operations, cloud sync, account administration, Drive archive permanent cleanup and actual online message delivery require their services. Android can defer background sync. Physical-phone airplane-mode, actual file picker/PDF reader, background timing and real delivery remain acceptance checks. See OFFLINE-WORKFLOWS.md.

## Validation

Before assembly: all 43 non-emulator JavaScript/browser suites; native 44 tests; required router 47 / bridge 9/engine/source/module checks; lintDebug with zero errors/20 retained warnings. RPC 53 checks and a full-page offline test make zero Apps Script calls while testing core records, local PDF calls, actual XLSX generation/save/share and phone-backup UI. Generated XLSX files independently parsed with openpyxl; amounts, balances, tax and row counts checked. New backup tests cover account separation, integrity, required photos, media preservation and activity persistence.

Release assembly/shrinking/lint passed in 3m 40s. Signature verified with original SHA1 `C2:A3:07:E9:4B:B5:A4:A3:D5:02:F5:DF:70:ED:91:0F:1A:4E:C9:16`, v2/v3, 16 KB alignment, package/version/SDK, exact packaged HTML/scripts/font license/PDF resources and unchanged unsigned ZIP contents. No production records, server/rules, billing or backups changed; no phone installation or old-APK deletion performed.

Signed artifact: `outputs/releases/4.86/LedgerLoop-4.86-build115.apk` — 8,455,620 bytes.

SHA256: `0527d1d5f8febd16e74f4547fd5e9dbc799a508f592fbbbf3475ee6597c67733`.

Source implementation checkpoint: `8ba0fb2` (plus earlier durable-storage source `ebb00de`).

Packaged-APK offline workflow, prepared-document and ledger/date-filter suites passed.

Download: https://drive.google.com/file/d/17xZUHd8JLxhOhlsUQYAQYuCImcHISsEy/view?usp=drivesdk

Drive upload/readback verified filename, MIME, byte size, original My Drive parent and URL. Older APKs were retained.
