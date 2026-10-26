# LedgerLoop 4.63 / build 92 — private picture cache
19 October 2026 (Asia/Calcutta).

## Result
Opened ledger receipt pictures are now saved in the Android application's private cache directory. A repeat open checks this local copy before asking Apps Script/Drive. Cache survives page/process restarts and can supply images offline when the user is still signed in and the ledger records are available locally. First opens and cache misses still need the network. Android may remove cache files under storage pressure.

## Limits and isolation
- 100 MB aggregate disk cap across accounts on this installation, evicting least-recently-used entries.
- 30-day maximum lifetime from storing a file. Each image is capped at 8 MB; larger images open normally but are not cached.
Private operational/business details omitted from source recovery notes.
- Cache key includes selected Drive image URL and the transaction's saved timestamp. New file URLs and transaction versions miss the old cache; second attachments have independent keys. Out-of-app edits to the same Drive file are not instantly detected; clearing cache fetches that file again.
- SHA-256 payload checksums, size/signature validation, temporary-file writes and corruption fallback. Cache errors do not make the original picture unavailable when Drive works.
- Settings > Find records & activity > Clear saved picture cache removes this account's local copies only. Originals and business data remain unchanged. Accounts retain isolated cached copies when signing out; they cannot be accessed through another account. Clear them before signing out if desired.
- No pre-download of all receipts. Images are cached as they are opened. No new paid service, Firestore rules or Apps Script deployment.

## Implementation
PrivateImageCache.java holds a synchronized native file cache. MainActivity routes pictureCacheGet/Put/Clear through the existing authenticated bridge. Firestore RPC validates the selected ledger entry/image and tries disk before remote getFirestorePicture. Existing loaded ledger state avoids unnecessary repeat Firestore reads. Existing multi-image attachment selection and per-account session reload behavior remain.

## Verification
Private operational/business details omitted from source recovery notes.

APK: LedgerLoop-4.63-build92.apk
VersionCode:92
Bytes:13,276,230
SHA256:58ee1bfc7546df26874e66118e4f9ee875dedf16bfd19b005c86e225393cfba9
Drive:https://drive.google.com/file/d/1Yq4ii59AurkGdqOiy9lEZJroIF1N9akf/view?usp=drivesdk
Install over the existing app. Cached pictures begin accumulating after this update; earlier opens were not saved by this cache.
