# LedgerLoop4.85 (build114)

Approved update for phone testing of statement reports and photo links, paired with the original Apps Script API now at version48.

- Report opens a compact full-screen report with selected dates, Apply/all dates, search/type preview, net balance, explicit total gave/got, invoice/reference numbers, View photo, Download PDF and Share PDF. Search affects the preview; the PDF includes the entire selected period as stated in the report.
- Shared PDF uses Date / Details / You gave / You got / Balance columns, brief bill/invoice references, clickable View photo links in their matching rows, opening/closing balances and explicit gave/got totals. No separate image pages. PDF typography remains independent of app fonts/themes.
- Include photo links prepares original-resolution shared copies through the authenticated API. Anyone with a shared-copy link can view it; original photos and account records remain private. Sharing failures stop export with retry/turn-off-link guidance. Invalid, changed or unapplied date selections cannot export a stale report.
- SMS opens the phone's SMS composer with the selected-period summary for manual review/sending. Original phone-number/profile preference behavior retained.
- Keeps the existing blue layout, black theme, font controls, responsiveness, sync improvements and earlier features. Existing sales JPG and invoice export formatting retained.

## Verification

Before assembly: source/module freshness; router47, bridge9, engine, RPC43 and three server-photo helper tests passed. Nine browser suites passed: statement payload/actions, ledger pages, light/black contrast, interface quality, responsive motion, overview date filtering and app polish. All18 native unit tests passed, including real PDF link annotation round-trip and matching-row/page/target checks. Original signing certificate verified before signing.

Initial release shrinking reported two absent optional PDFBox JPEG2000 codec classes. Added exact class-scoped dontwarn rules; inspected the optional filter constructor and retained the annotation-only path on locally generated Canvas PDFs. No image decoding/JPX export path is used. Five PDF-native tests passed again after the release-rule adjustment. Shrinking remains enabled; no broad missing-class suppression or optional native codec added.

Server48 is deployed at the existing API URL, with byte-exact source/manifest readback, live health marker and unauthenticated request rejection verified. No real customer photo link, phone installation, SMS/WhatsApp delivery or physical PDF-viewer behavior was tested here. Native photo-viewing from this APK is the next user test. No financial data, originals, backups or older APKs deleted. Backup rotation remains separately undeployed.

## Verified APK

- File: LedgerLoop-4.85-build114.apk, 8,410,030 bytes.
- Package: com.svstraders.mobileinvoice, versionCode114/versionName4.85, minSdk26/targetSdk35.
- SHA256: `9f77dd0e6840d59daf2faf5715b2f0387cb6b4b7f8807c4e1f430ea83d7f96e5`.
- Original certificate SHA1: `C2:A3:07:E9:4B:B5:A4:A3:D5:02:F5:DF:70:ED:91:0F:1A:4E:C9:16`.
- v2/v3 signatures and16KB ZIP alignment verified. Every unsigned ZIP entry is unchanged by signing. Exact bundled HTML/scripts/Roboto license and PDFBox glyph resources verified.
- Final release assembly with lint/shrinking passed in2m36s. Both report/actions and overview/date-filter suites passed against HTML extracted from the signed APK. Bundled HTML mirrors restored byte-exact after Gradle asset normalization.
- APK size increased because the PDF link library and its bundled resources are included.

Drive metadata readback verified ID/name/MIME/size/parent. Download:
https://drive.google.com/file/d/1nz4sviM3u25aPr3xhPpzlJPLAYlB453q/view?usp=drivesdk

Ignored artifact folder: outputs/releases/4.85/. Verification logs and extracted interface: tmp/build-4.85/. No older APK removed. Source and release notes saved privately to Git with restore tag ledgerloop-v4.85.
