# LedgerLoop 4.77 (build 106)

Contains the screenshot fixes absent from installed 4.76:

- Exactly one transaction pager in customer statements. Customer-list and hidden legacy-table pagers stay hidden in statement view.
- Account → Manage font and theme groups font, size and theme controls. Selections and Preview defaults affect only an isolated live sample. Apply changes updates and saves app-wide appearance; Cancel preview keeps the applied settings. Applied Follow phone behavior remains active independently of draft selections.
- Generic alphabet/numeral preview replaces the business/ledger/amount/Gave/Got/Sales bill sample wording. Redundant imported Khatabook direction/source labels are hidden on statement cards; original data remains stored.

All earlier 4.76 features remain. PDF/JPG rendering code is unchanged. Backup auto-cleanup still requires the separate Apps Script deployment documented in BACKUP-ROTATION-DEPLOY.md; installing 4.77 does not activate it.

## Validation

Router (47), bridge (9), engine/accounting and source syntax pass. Appearance tests verify no app/storage change before Apply, cancel/default preview, fonts/themes/text sizes, persistence and export isolation. Ledger checks verify exactly one visible statement pager, filtering/pagination, contact/supplier states and bounds. Details tests retain imported descriptions and receipts while hiding redundant labels. Payment/bulk/lock-control UI regression passes. Final Android release build with shrinking and lint succeeds.

## Artifact

Signed APK: LedgerLoop-4.77-build106.apk (2,458,710 bytes).
SHA-256: `4e1ddc2018057385d475d1a44a69fc6457aae25692d7b0c43fe57e089a8ee92d`.
Original certificate SHA-1: `C2:A3:07:E9:4B:B5:A4:A3:D5:02:F5:DF:70:ED:91:0F:1A:4E:C9:16`.
Verified v2/v3 signatures, 16 KB zip alignment, original package ID, version4.77/build106, minSdk26/targetSdk35, packaged source/scripts/license and unchanged unsigned ZIP entries after signing.

Drive: https://drive.google.com/file/d/1Hve57d6ImsdGKtgvZntU0ZJSnM4wRUza/view?usp=drivesdk

No automatic installation, real-record mutation or API deployment occurred. Phone rendering/authentication/sharing still require device verification. Install this APK as an update to receive these changes; source/Git updates alone do not change an installed app.
