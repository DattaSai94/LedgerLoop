# LedgerLoop 4.79 (build 108)

Full-app dark-theme corrections after a phone screenshot exposed unreadable Account labels and a white identity card. User clarified the scope is the complete APK, not only Account.

- Consistent navy surfaces and borders for identity cards, activity rows, ledger totals, form cards, report tables, settings and dialogs.
- Readable primary/secondary text, medium-weight option titles, visible icons and avatars. Selected font family is preserved. Gave/Get and Got/Give financial colours remain distinct.
- Applied themes also update Android status/navigation bars and WebView/root background through a native bridge. Preview-only selections do not call the native theme setter until Apply.
- PDF/JPG/export rendering code remains unchanged; screen theme rules explicitly exclude export roots and are restricted to screen media.

## Validation

27 existing non-emulator suites passed. The new dark-contrast regression initially found additional light surfaces and was rerun successfully after correction: 17 screen states check visible text against its computed opaque background at a minimum 4.5 ratio, including Account, Home, Ledger, reports, Sales Bill form/list, invoice form, settings, statement, details, entry, profile, customer manager, Appearance, Supply report, recycle bin, bulk statements and payment dialog (form/list states share a route). Browser checks do not establish contrast of images, translucent/gradient compositions or native OS UI. Appearance tests also verify native theme calls do not occur for draft selections, font/text controls and export isolation. Android Java compilation and final release build with shrinking/lint passed.

The original screenshot case is reproduced with synthetic account data in tmp/dark-theme-review/account.png; other screen images/logs are ignored local artifacts. Physical phone rendering/system bars/authentication/sharing still require verification after installation.

## Artifact

LedgerLoop-4.79-build108.apk, 2,458,710 bytes.
SHA-256: `86b07a83a5e50c26ba9f2f91884be27d2eff08efb3d36d4b5d9a104460e4a684`.
Application ID com.svstraders.mobileinvoice; minSdk26/targetSdk35.
Original certificate SHA-1: C2:A3:07:E9:4B:B5:A4:A3:D5:02:F5:DF:70:ED:91:0F:1A:4E:C9:16.
Verified original certificate, v2/v3 signatures, 16 KB zip alignment, package/version and all bundled source/scripts/license. Every unsigned ZIP entry survives signing unchanged.
Drive: https://drive.google.com/file/d/1Yf0uCiKuOMrBRohbNObesLIZgviwA5AK/view?usp=drivesdk

No installation, business-data modification or API deployment occurred. Backup auto-cleanup remains Apps Script deployment pending as documented separately.
