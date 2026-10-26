# LedgerLoop 4.68 / build 97 — financial-year tax numbering

User selected financial-year prefix starting now. The next primary-account tax invoice is 2026-27/74; from 1 April 2027 the new series starts 2027-28/1. The invoice's selected date determines its financial year; default date uses Asia/Kolkata. Existing numeric invoice numbers are not renamed. Bills of Supply keep their own BOS series.

The shared getNextInvoiceNumber uses only matching fiscal-prefix tax rows, includes recycled rows to avoid reuse, and advances beyond their highest suffix. It uses the configured starting floor only in the anchored financial year, then starts later years at1. Full prefixed identifiers survive the tax save, form fields, serialization and PDF filenames. Legacy numeric edits remain supported. Business-settings saves preserve omitted fields, including the year anchor. Backups include the new setting.

Primary account changes: Settings invoiceStartNumber1→74, invoiceSeriesYear2026-27 added. Each change used chunk+metadata updateTime preconditions and exact settings readback. Other settings retained. No invoices or ledger data were changed as tests. Read-only audit found today's tax invoice73, historical numeric max691, and no existing74. Backups and commit receipts are in work/number-series-* and work/fy-anchor-*.

Apps Script46 activated on the existing deployment ID, with immutable source and deployment readback matching tested code. Prior version45 backup in work/fy-api-before.json. No billing or rules changes.

Validation:47 API tests,28 RPC tests, engine regression, dedicated FY tests for March31/April1, several years, recycled collisions, legacy identity, supply separation and settings preservation; FY browser test checks date-driven suggestion, text input, serialized full number and switching Supply/Tax. Main report UI regression includes edit/delete retry and export GSTIN. Record tools and image tests passed. FY and main UI tests passed against APK-extracted HTML. Android lint/assemble passed with0errors/10existingwarnings;7assets/mirrors and original certificate verified. Physical phone/real invoice acceptance remains pending; no real invoice was generated to test.

Install4.68 on phones creating/editing prefixed invoices: older APKs contain the old number calculation and numeric-only field. Server update alone does not update bundled app code.

APK13284534bytes; SHA25646ff1a05fc6295288eefd9b6aab4851553b4ad40a7d52a50fb847ac4b572e8d8.
Drive: https://drive.google.com/file/d/1fGKQUZIhDtUA9bESTNVIVnrlyUS9edf9/view?usp=drivesdk
