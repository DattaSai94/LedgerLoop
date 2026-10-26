# LedgerLoop 4.65 / build 94

Built 20 October 2026 after user approval of the compact Blue design.

- Compact home, ledger, forms, reports, account, settings and dialogs.
- Approved flat customer-statement rows and slim search/filter controls; collection reminder moved into existing options.
- Tax invoice HSN field hidden and 4823 enforced in serialized form submissions. Bills of Supply retain blank HSN. Existing cloud records were not rewritten.
- Visible Back/Home-return controls hidden, with original handlers retained for Android back. Back handling prioritizes open forms and includes recycle-bin navigation.

Validation: 23 synthetic-data screen captures at 320px/390px; no document overflow or visible Back controls. UI regression, record tools, statement PDF payload, image viewer/quality, engine, 9 bridge and 24 RPC checks passed. Hidden-HSN and back-routing checks also passed against extracted APK HTML. Android assembleDebug and lint passed (0 errors, 10 existing warnings). All seven APK assets and UI/API mirrors verified. No private keys packaged.

Original signing certificate SHA-1: C2:A3:07:E9:4B:B5:A4:A3:D5:02:F5:DF:70:ED:91:0F:1A:4E:C9:16.

APK size: 13,282,434 bytes.
SHA-256: 48237f562d6d4db4e4e0b28986838f1bc5b760432476b9e0e84056eb56b2e92e.

Drive: https://drive.google.com/file/d/1DYCh1OFBUmvFH_JjztQ3wcH8Ge12qSz8/view?usp=drivesdk

Install over the existing app. No cloud deployment or production business-data changes were performed. Physical phone checks remain pending; browser/native-bridge simulations do not establish device sharing/printing success.
