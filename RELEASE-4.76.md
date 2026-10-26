# LedgerLoop 4.76 (build 105)

Includes all 4.75 changes plus Account Appearance (font, text size and Light/Dark/Follow phone), partial Sales Bill payments, bulk customer statements and optional native app lock.

## Payments

Sales Bills → ⋮ → Payments shows total, allocated paid and remaining amounts. Record newly received payments with date/mode, or assign an existing received receipt in full without adding another ledger credit. Unlinking keeps the received money in Ledger. Previous unallocated receipts are never assigned automatically. Payment retry IDs persist privately per account; acknowledged retries do not create duplicate credits. Exact-cent validation blocks overpayments, wrong-customer/direction allocations, edits below already paid amounts and unsafe bill/debit deletion. Customer renames retain bill/payment identity. Edit a paid bill through Sales Bills rather than changing its debit independently in Ledger. Existing unknown extension columns are preserved or cause an allocation collision error rather than being overwritten.

## Statements and lock

Ledger → Tools → Bulk customer statements selects up to 50 customers and a date period, prepares every statement first and opens one combined PDF with a new page for each customer. It does not automatically deliver customer messages. Existing single-customer PDF formatting remains unchanged.

Account → App lock enables optional Android fingerprint/strong biometric authentication with phone screen-lock fallback (screen-lock authentication on older Android versions). Enabling/disabling requires successful phone authentication; cancellation keeps the prior setting. The native cover hides app content on backgrounding and startup, blocks screenshots while enabled, and stays locked after cancelled authentication. No biometric data is read or stored by the app. Account sign-in remains separate.

## Backup rotation — server deployment pending

API source now creates and reads back the complete account snapshot (Invoices, Customers, Ledger, Ledger Parties, Bills, Settings) before moving older matching app backup spreadsheets to Drive Trash. Source/newer/unrelated/foreign/manual files without matching metadata and all receipt/photo files remain intact. Failed verification keeps old backups. This runs in Apps Script, not the APK; no Apps Script deployment login is available here, so automatic cleanup is NOT live. See BACKUP-ROTATION-DEPLOY.md. Installing this APK alone does not activate cleanup. No actual existing backups or business records were deleted during development.

## Artifact

`LedgerLoop-4.76-build105.apk` (2,458,710 bytes)
SHA-256: `eb5ab2fb7dc01f32210de7001db6355f9259e52023b655308cebafe18a195bb8`
Application ID `com.svstraders.mobileinvoice`, minSdk26/targetSdk35.
Original certificate SHA-1: `C2:A3:07:E9:4B:B5:A4:A3:D5:02:F5:DF:70:ED:91:0F:1A:4E:C9:16`.
APK v2/v3 signatures and 16 KB zip alignment verified. Every unsigned ZIP entry is unchanged after signing, and packaged UI/bridge/engine/RPC/font license match source.

Drive: https://drive.google.com/file/d/1FwcQOVuHr2l6OgXAJ1yNHpyUEiebwoeG/view?usp=drivesdk

## Validation and limits

27 non-emulator regression suites passed, including new payment, UI/bulk/lock-control and backup rotation tests; final allocation/unlink, financial-field/balance preservation, customer rename and paid bill-debit guards passed additional checks. Router (47), bridge (9), RPC (32), engine/accounting and source syntax pass. Android Java compile and final release build with shrinking/lint pass. No physical fingerprint/credential, OS lifecycle, actual WhatsApp delivery or live production timing claim is made. Emulator security-rule tests were not run. No automatic installation or API deployment occurred.
