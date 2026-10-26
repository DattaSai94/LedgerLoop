# LedgerLoop 4.69 / build 98

Invoice numbers display as 74 in the app and Tax Invoice PDF; filenames use Invoice_74_Customer.pdf. Financial year remains in internal invoice identity, with numbering reset on 1 April. Legacy numeric invoice edits retain their identity. Previously generated year-prefixed PDFs are regenerated on demand using the number-only layout.

Verified: 47 API tests, 28 RPC tests, Firestore engine and financial-year numbering checks; invoice-date/UI serialization checks and report actions against extracted APK; lintDebug and assembleDebug; all 7 packaged assets and source mirrors; APK signing SHA-1 matches office key. Physical phone acceptance remains pending.

Backend: existing Apps Script deployment updated to immutable version 47 and source read back exactly.
APK: LedgerLoop-4.69-build98.apk, 13,285,330 bytes.
SHA256: 49e9d36fc6204b0512458432d088889ed5a8051b970ebce8534091392f491c89
Drive: https://drive.google.com/file/d/1j0Ner9-NoptqFxNgFTGYsVGR2qlqNVTI/view

No production invoice was created or deleted for these checks. Install over the existing app.
