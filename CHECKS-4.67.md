# LedgerLoop 4.67 / build 96 — 22 October 2026

Addresses reported intermittent invoice deletion, GST actions, random PDF filenames, sync delays and sales-bill original-size control.

- Delete/restore validates before the archive operation, then reloads Firestore after it returns and recomputes changes. A changed invoice file/request identity rejects the operation for review. Unrelated edits during archive waits are preserved; archive/network failures still retain Firestore records. Permanent cleanup ordering remains unchanged.
- GST and history Edit/Delete now use a typed, single-flight handler with errors shown in the relevant visible report. Edit loads fresh invoice data before opening the form. Failed delete permits retry. PDF action buttons reject duplicate clicks, and the overflow menu reflects disabled actions.
- PDF preparation no longer blocks the serialized database queue. Per-invoice PDF caching remains. Native table metadata reads are requested concurrently; unchanged revision tables skip fragment transfer. Changed chunk reads are followed by a metadata revision check to reject inconsistent snapshots. Explicit Retry connection still performs a full fresh reload and never replays mutations.
Private operational/business details omitted from source recovery notes.
- Transaction/sales-bill picture viewer no longer includes View original size/Fit picture toggle. Fit, multi-image selection, cache, retry, sharing and downloads remain.

Checks: 28 RPC tests (including slow PDF alongside sync, archive-wait concurrent updates, invoice replacement protection and unchanged-row reads); 9 bridge tests; engine tests; expanded GST UI test covers Preview/Print/Share/Edit/Delete, visible failure status and retry, report Excel GSTIN, supply PDF actions, recycle/restore and Settings backup. Record tools, statement PDF, multi-image and name/back/HSN checks passed. GST regression passed against extracted APK HTML. Native lint/assemble passed (0 errors, 10 existing warnings); all 7 assets/mirrors and original signing certificate verified.

No production business records were changed as tests. Apps Script remains version45; no backend/rules/billing deployment. The user's exact intermittent error was unavailable, so these fixes address reproduced code paths rather than guaranteeing every network/service error is eliminated. Android sync optimization compiled but was not exercised against a physical phone/cloud integration fixture. WhatsApp received filename and live-device behavior require phone confirmation. Cold PDF generation and archive/network operations still take time.

APK: LedgerLoop-4.67-build96.apk, 13,482,751 bytes.
SHA256: 3c09d26ade548370d070237b5ef0e396334eb9593253b223bbb573dff559992b.
Signing SHA1: C2:A3:07:E9:4B:B5:A4:A3:D5:02:F5:DF:70:ED:91:0F:1A:4E:C9:16.
Drive: https://drive.google.com/file/d/1cVvaClWeIw-yJrzBYhkcz7qHRGExa6Gk/view?usp=drivesdk

Final Drive bytes replaced an earlier upload before delivery; earlier hash e3248c74... is superseded.
