# LedgerLoop 4.64 / build 93
19 October 2026, Asia/Calcutta.

## Duplicate-entry warning (feature 3)
Ledger creates/edits and Sales Bill saves refresh current records and compare the candidate ledger entry against existing entries by customer, India-local date, debit and credit rounded to cents. The edited entry/linked bill is excluded. Amount/direction/date differences do not trigger a warning. Sales Bills compare their validated net amount after transport deductions. A native confirmation shows the matching reference(s); Save anyway allows legitimate repetitions, Cancel stops before picture upload or record commit. Cancellation does not mark the connection as failed. No historical entries are automatically deleted/merged. This is a warning, not a unique-key guarantee or Tax Invoice duplicate detector; existing invoice numbering/request-ID checks remain.

## Date-filtered customer PDF (feature 4)
Ledger > open customer > Statement options > choose From/To > Share statement PDF. The PDF includes the customer, selected period, opening balance, dated transactions (both directions), descriptions/references/modes, totals and closing balance. It queries fresh ledger data for the period instead of sharing a stale screen snapshot. Screen text/type/mode filters are intentionally excluded: the PDF contains every ledger transaction in its date period. Empty periods still show carried-forward balance. Reversed dates are rejected. Existing WhatsApp full-history PDF remains All dates. Android native PDF headings, footer and filename now accept the period/title. Other browsers show an instruction to use the Android app or Excel rather than pretending to share a PDF.

## Picture loading and Retry (feature 5)
Each picture dialog has an indeterminate loading indicator and stages for checking the private cache, downloading and saving. There is no invented percentage: the Apps Script response does not expose byte-progress. Failure hides progress and offers Retry picture. Sharing/downloading are disabled while loading; retries retain the correct attachment index. Old callbacks and stage listeners are ignored/removed when switching/closing pictures. Existing account-scoped cache and multiple attachments remain.

## Image quality
- Supported original JPEG/PNG/WebP files up to 2 MB are uploaded without resizing/re-encoding, preserving their bytes.
- New selections up to 12 MB can be optimized: start with maximum long edge 3200 pixels and JPEG quality 0.94/0.90/0.86, reducing dimensions only when required to stay within the unchanged 2 MB server limit. Images are never upscaled.
- View original size / Fit picture allows scrolling through original image pixels instead of only a reduced preview. It handles clicks before decode completes without forcing a one-pixel width.
- Existing JPEG receipt shares/downloads retain their original image data; non-JPEG conversion for the native JPEG sharing route uses quality 0.98. Downloads preserve original MIME/data.
- Existing imported originals and stored pictures were not modified. Quality already missing from a blurry/compressed source cannot be restored by these changes. Contact avatars/profile thumbnails are outside this change.

## Validation
24 Firestore-RPC checks passed, including cancellation before upload/commit, explicit duplicate override, self-edit exclusion, opposite direction/different date and Sales Bill net matching. Date-filtered statement payload tests use the actual engine: opening/closing balances, both directions, excluded dates, empty range, invalid range and failures. Picture browser tests cover stages, offline failure/retry, attachment selection, zoom/fit and close. Quality tests verify exact original JPEG/PNG data preservation; a 6,984,371-byte synthetic PNG optimizes to 1,849,606-byte JPEG at its original1400x1600 dimensions and remains within the server cap. 9 bridge checks,engine regression,record-tools UI and full report UI regression passed. Final UI assets/mirrors verified; Android lint/assemble passed with0 errors/10 known warnings; original signing certificate verified. Device-level PDF rendering/chooser/WhatsApp and real photo upload remain unverified without a phone run.

No production business records or source images were changed, and no Apps Script/Firestore-rule deployment was needed. Apps Script remains45. Cache/source preservation and the previous Khatabook import remain intact.

APK: LedgerLoop-4.64-build93.apk
Bytes:13,527,315
SHA256:170164a72c261bad3e7ee5af3fb664d4d6789743c675ed81f00323b12cdf8401
Drive:https://drive.google.com/file/d/1AHVRHD0-OAJZ9xoKsL6sGOLX42mmWqek/view?usp=drivesdk
Install over the existing app; do not uninstall.
