# Firebase migration status

Project: singular-server-510919-j6. Existing Standard (default) database, asia-south1, free-tier eligible. Billing disabled.

Verified source snapshot copied without modifying the source workbook. Firestore snapshot path: users/mioLVVArcCQghSHW5lJpSm774rG2/migrationSource/{sheetName}. Each stored rowsJson value was read back and compared exactly with the source snapshot.

- InvoiceData: 222 nonempty rows (including rows without a usable invoice key; retained for lossless verification)
- Bills: 1 row
- Ledger: 10 rows
- Ledger Parties: 7 rows
- Customers: 33 rows

The default-deny rules make migrationSource inaccessible to app clients. APK 4.55 uses native Firestore reads and atomic writes for invoice records, bills, ledger, parties, customers and settings. Its first verified sign-in imports the latest original Sheets records, then activates the workspace cutover guard. This first-device import has not been executed on a physical phone here; the verified staging copy is already stored. Original Sheets remain preserved.

Firestore rules deployed on 2026-10-14 after 37 emulator security checks passed. Apps Script API version 42 retains private Drive attachments, PDF generation, spreadsheet exports and merge backups. APK 4.55 (versionCode 84) built and signature verified. Browser integration checks cover the bundled UI and Firestore RPC, linked bill/ledger changes, deletion, reports and full-history sharing. Device sign-in, actual WhatsApp attachment delivery and first-login import remain phone verification steps.

All devices should update to 4.55 before editing the migrated workspace. Old clients are rejected after activation to avoid splitting writes between Sheets and Firestore. Billing was confirmed disabled after deployment. No paid Storage, Functions, scheduled backup, TTL or PITR was enabled. Free quota exhaustion can temporarily prevent syncing; this is not an unlimited service.

The connected Drive upload returned 401 Unauthorized. The verified APK is available locally in outputs/LedgerLoop-4.55.apk; no new Drive download was published.
