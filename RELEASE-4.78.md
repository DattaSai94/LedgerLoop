# LedgerLoop 4.78 (build 107)

Adds the latest Account Appearance navigation change absent from 4.77. Account now shows one Appearance row (subtitle Font, text size and theme), matching the other icon/text/chevron options, and opens a dedicated full-height view. Closing returns to Account and discards unapplied control choices. Live preview, Apply changes, Cancel preview and Preview defaults retain their tested behavior. Earlier pager, statement-label, payment, bulk statement, app lock and theme/font changes remain included.

Router (47), bridge (9), engine/accounting and source syntax checks pass. Appearance browser tests cover option navigation, preview-only selections, explicit Apply, cancel/defaults, themes/fonts/sizes, persistence and export isolation at 320–768px. Back-routing checks pass. Final release build with shrinking and lint succeeded. Original certificate/v2/v3 signatures, 16 KB zip alignment, package/version and every packaged source/script/license and unsigned ZIP entry verified. Physical-phone rendering/authentication/sharing remains device verification.

Signed artifact: LedgerLoop-4.78-build107.apk, 2,458,710 bytes.
SHA-256: `14138b6fd7519b58abb4769352f7544adb7a5df369c4451fa368ff54d40380a7`.
Original certificate SHA-1: `C2:A3:07:E9:4B:B5:A4:A3:D5:02:F5:DF:70:ED:91:0F:1A:4E:C9:16`.
Application ID com.svstraders.mobileinvoice; minSdk26/targetSdk35.
Drive: https://drive.google.com/file/d/1SO6If80W4QQ7iOb0H1ZgVbOGizndwe3o/view?usp=drivesdk

Install this APK as an update to receive the new Appearance option. No installation, financial-data mutation or API deployment was performed. Backup auto-cleanup still requires the separate Apps Script deployment documented in BACKUP-ROTATION-DEPLOY.md.
