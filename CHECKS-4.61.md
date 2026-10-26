# LedgerLoop 4.61 / build 90
19 October 2026, Asia/Calcutta

## Features
- Sync strip shows connection, syncing, saved, offline cache and errors. A failed operation remains visible across successful reads. Retry connection performs a fresh server read; it deliberately does not replay invoice creation or destructive actions. After reconnect, review the failed operation and retry its original screen if necessary. This is operation status, not a durable offline mutation queue or automatic cross-service repair.
- Home and Settings offer Search invoices across all report dates, both document types, customer/number/date/amount text, type, date range, minimum/maximum total and Recycle Bin. Results are read-only; management remains in the existing reports. Refresh requests server records.
- Settings > Find records & activity > Activity history displays the latest100 successful Firestore record transactions for the current account, with actor, server time, operation, reference and affected tables. Native Android adds the event within the same transaction as record changes. Entries begin with 4.61, and old APKs/administrative external edits do not produce these entries. Actor is derived from FirebaseAuth. Events cannot be edited/deleted by the app; this is an app activity history, not a tamper-proof audit of an account owner. Read failures are reported instead of presenting an empty success.
- GST report Excel sharing/download now includes GSTIN in column D. The existing separate invoice Excel export already contained GSTIN. GST values are taken from saved invoice records; no GST numbers were invented or copied from a different customer record. Existing previously exported files are unchanged; regenerate the report using the new APK.

## Rules and operations
Private operational/business details omitted from source recovery notes.

I've set up prototype Security Rules to keep the data in Firestore safe. They are designed to be secure for account activity by restricting access to the verified, enabled account owner and preventing activity entries from being edited or deleted. However, you should review and verify them before broadly sharing your app. If you'd like, I can help you harden these rules.

No paid services enabled. Each changed record transaction adds one small activity write; opening history reads up to100 events. Existing no-cost quotas still apply. History is outside the business backup/restore and is not backfilled.

## Validation
46 API checks,17 RPC checks,9 bridge checks,engine checks,record-tools browser checks and full report UI regression passed.16 emulator rule/atomicity checks passed. Real shared XLSX generated through shareExcelBase64 was parsed: D1=GSTIN,D2=synthetic customer GSTIN. Packaged APK HTML passed report regression. Native lint/assemble passed (0 errors,10 known warnings). Seven packaged assets/UI/API mirrors verified, signing key unchanged (SHA1 C2:A3:07:E9:4B:B5:A4:A3:D5:02:F5:DF:70:ED:91:0F:1A:4E:C9:16). Physical-phone checks remain pending.

APK LedgerLoop-4.61-build90.apk,13,467,089bytes
SHA256 faa14b771c931bebad726051a0b77373777e80969880d8a1e32a03ed1209e127
Drive https://drive.google.com/file/d/168Hov5MuJyxmcWJNvayybxA1UCnPqQya/view?usp=drivesdk

## Khatabook import request
User asked whether all Khatabook data can be imported. Official Khatabook help confirms PDF report exports, but a sample file is required to determine detailed fields, debit/credit conventions, customers, attachments and completeness. Do not promise all data or implement an importer from guessed report formats. Requested one sample export. No Khatabook data has been accessed or imported.
