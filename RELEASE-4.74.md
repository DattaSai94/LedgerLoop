# LedgerLoop 4.74 (build 103)

Approved changes include the compact LedgerLoop statement with metadata, red Gave and green Got amount columns; compact transaction details and preset entry forms; plus-only add-party controls and compact profiles; improved filtering/pagination and contact-action visibility; and smaller save/update feedback.

Sales Bill JPG uses offline Roboto with distinct Qty/PCS columns, highlighted totals and a thank-you symbol. The Sales Bill editor is compact, preserves failed saves for retry, and clears the completed form/draft after an acknowledged save. Existing accounting, receipt and account-isolation contracts remain.

The customer-record merges already applied online are independent of this APK. No migration or clearing of installed app data is required by this UI update.

## Signing and installation

An update of the installed app must retain application ID `com.svstraders.mobileinvoice` and the original certificate SHA-1:

`C2:A3:07:E9:4B:B5:A4:A3:D5:02:F5:DF:70:ED:91:0F:1A:4E:C9:16`

The original signing file is documented as `%USERPROFILE%\.android\debug.keystore` on ZLI-936. It has not been located in the cloud workspace or connected Drive. Do not generate a replacement signing identity or uninstall the existing app to bypass a mismatch.

The cloud release output is unsigned until the original key is supplied privately. An unsigned APK is a signing input, not an installable update. No automatic installation or production deployment is included.

## Validation

API router, mobile bridge, Firestore engine/RPC, Sales Bill image and complete save/edit/preview/download/share flows, ledger edge cases/details/profiles/entry sheets, statement PDF, reports, responsive navigation, transaction images and Back routing pass with synthetic records. No physical-phone keyboard, sharing delivery or production latency claim is made.
