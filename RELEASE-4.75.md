# LedgerLoop 4.75 (build 104)

Includes the approved tighter ledger home/statement layout, inline plus control, statement bill-item description hiding with View photo retained, and fresh Sales Bill forms with explicit restoration of unfinished drafts. All earlier approved 4.74 changes remain included.

Everyday features requested during the build:

- Customer duplicate warnings for normalized similar names and phone numbers (including +91 formatting) in party creation, profiles and customer manager. Editing excludes the original customer. Cancellation preserves the form and writes nothing; explicit continuation keeps separate customers. No automatic merge.
- Compact sync feedback in the statement and transaction sheet; cloud-confirmed saves show Synced, durable local bill drafts show Saved on phone · draft, and failures expose Retry connection. Retry refreshes the connection without replaying a financial write. Subsequent reads preserve the last confirmed saved state. This does not introduce offline queued financial writes.
- Quick Gave/Got sheet keeps the party/direction preset and optional details collapsed, with amount focus in the initiating gesture and decimal keyboard hints.
- Direct statement search outside Filters supports bill references, amounts with currency/comma/decimal formatting, ISO/numeric/display dates, a live result count and Clear. Existing type/mode filters and pagination still apply. Report date-range behavior is unchanged.

## Artifact and verification

Signed output: `LedgerLoop-4.75-build104.apk`, 2,450,518 bytes.
SHA-256: `609e2b04b078b294d19129c5ac2e809e979e331bd4205856bbb97d86aa006225`.
Application ID: `com.svstraders.mobileinvoice`; minSdk26/targetSdk35.
Original certificate SHA-1: `C2:A3:07:E9:4B:B5:A4:A3:D5:02:F5:DF:70:ED:91:0F:1A:4E:C9:16`.
APK v2/v3 signatures and 16 KB zip alignment verify. All unsigned ZIP entry contents survive signing unchanged. Packaged HTML, bridge/engine/RPC and font license match the source.

Drive: https://drive.google.com/file/d/1LfJub-JAsPFwl3p3vAnsICvKid44NG56/view?usp=drivesdk

## Validation

Source syntax, API router (47), mobile bridge (9), engine/accounting and RPC (32) pass. Synthetic browser checks pass for duplicate match/cancel/allow/self-edit, visible date/amount/reference search and Clear, sync/draft/error feedback and non-replaying retry, Gave/Got focus/collapse/save/edit/retry through 1280px, Sales Bill clear/draft restore/save/edit/JPG/native payloads, ledger page filters/pagination/preferences/supplier states, profiles, entry details/photos and responsive navigation. Release build passes including shrinking and lint. No real customer records were modified. No installation or production deployment performed. Physical-phone keyboard, sharing delivery and live sync latency still require device verification.
