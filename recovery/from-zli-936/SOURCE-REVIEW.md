# Original-computer source recovery

Recovered 26 October 2026 for branch `recovery/from-zli-936`, based on GitHub main `efccb5470ef5bf20f341fe15522105f89b012e0b`.

## Preservation

- The Desktop transfer folder has no `.git` metadata. It was copied in full to a private local backup before preparing any commit copy. All 758 files matched SHA-256, with zero backup mismatches.
- Reviewed every non-generated file: 79 files, comprising 53 raw-byte modifications, 25 files absent from GitHub main, and one unchanged file. Many raw modifications are only CRLF differences. The inventory lists every source path and original blob hash. No source deletion is proposed. Existing repository-only files and immutable recovery evidence remain inherited unchanged.
- Local version is 4.73/build102. All seven original bundled assets match the previously recovered 4.73 APK assets byte-for-byte. Native Java, Apps Script, tests, rules, Gradle configuration, resources and UI are recovered together. The original folder has not been edited, reset, discarded, merged or pulled over.
- The original source mirror pairs match. The bundled Index differs from authoritative UI only by the three bridge script tags. No engine regeneration, APK build or deployment was performed for this recovery.

## Privacy review

Embedded real customer and invoice demo `seed` arrays were found in all three Index copies. Only those two arrays were replaced with empty arrays in the commit copy; source code around them is unchanged. Private historical operational details in notes were omitted from the commit copy. Unredacted originals remain only in the private local original/backup. This is why committed HTML intentionally differs from immutable APK evidence.

Generated build outputs and caches (679 files), APKs, spreadsheets, receipts, raw business snapshots, signing material and credential files are excluded. Test fixtures and token-shaped test values were reviewed as synthetic. Firebase client configuration is existing non-secret application configuration, not a service-account key. No OAuth credentials, access/refresh tokens or private keys are introduced.

The original keystore remains outside the source tree and private. Its certificate SHA-1 matches OFFICE-SETUP.md: `C2:A3:07:E9:4B:B5:A4:A3:D5:02:F5:DF:70:ED:91:0F:1A:4E:C9:16`.

## Checks performed

- Source syntax: API mirrors, UI inline scripts and JavaScript bridge parsed successfully; release bridge keep rules verified.
- 47 API router tests, nine bridge tests, 28 Firestore RPC tests, engine/accounting regressions and financial-year numbering checks passed.
- Synthetic browser suites passed for reports, GST/Supply PDF actions, typed delete/restore, backup, filtered statement payloads, pictures, image quality, search/activity and connection retry.
- Portable copies of the original-computer motion, responsiveness, FY form, native Back, HSN and statement-name regression scripts are preserved. Motion, responsiveness, FY form and Back scripts passed in the export.
- PrivateImageCache JVM tests passed: account isolation, restart persistence, bounds, TTL, LRU, corruption recovery, clearing and concurrency.
- Local current Firestore rules differ from the preserved live-rule reference only in line endings/trailing whitespace, as confirmed by a whitespace-insensitive diff. No rule was deployed.

No physical-phone behavior, WhatsApp delivery, printing or production PDF timings were tested during this recovery. This source preservation commit is not a new release. CLI Git authentication was unavailable; publication uses the connected GitHub account and Git data API with a new branch, preserving main and existing history.
