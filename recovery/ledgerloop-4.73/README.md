# LedgerLoop 4.73 recovery snapshot

Captured on 2026-10-26 from the user's installed release, version **4.73 / build 102**. The original development computer is currently offline.

## What is preserved

- `assets/`: every bundled asset, extracted byte for byte from the original APK. Line endings are intentionally preserved by `.gitattributes`.
- `manifest.json`: original APK Drive URL, file digest, verified package/version/signing certificate, and the size and SHA-256 of all 656 APK entries, including compiled native code and resources.
- `firebase/`: a separate read-only snapshot of the live default Firestore rules, including the account activity permissions missing from the older source. `provenance.json` records the release, ruleset and digest. These rules were not extracted from the APK.
- `verify.py`: checks the recovered bytes and live-rule snapshot; optionally verifies the original APK and every entry against the manifest.
- `test-recovered.cjs`: syntax and synthetic accounting regression checks against these recovered assets.

The original, unmodified APK remains in private Drive:
https://drive.google.com/file/d/1LMXJjSrfZay3kyrG-_MIIhOOVcW-BGW9/view

APK SHA-256: `c8063d65b9a5724237491f9cbe48e8a4a3cddbdbeef9d48aa89345c9ac1154a1`.
Signing certificate SHA-1: `C2:A3:07:E9:4B:B5:A4:A3:D5:02:F5:DF:70:ED:91:0F:1A:4E:C9:16`, matching `OFFICE-SETUP.md`.

Compared with the older checked-in assets, this release includes financial-year invoice numbering, sync status and retry handling, account activity calls, picture-cache operations, compact layouts, and revised archive/recycle-bin coordination. This is an inventory, not a complete behavioral audit.

## Recovery boundary

This is **not a complete buildable 4.73 source tree**. The APK contains compiled Android code, not the original Java source, and does not contain the Apps Script server source or private signing key. The existing `mobile-apk/` and `outputs/` source remains at the older 4.57 baseline. It has not been overwritten or mixed with these recovered files, and its build version has not been relabeled as 4.73. Building that tree does not reproduce the installed app.

Do not copy these assets into the older build or run the older Firestore engine generator over them. The newer scripts call native operations and server behavior that the old sources may not implement. Do not deploy the older `mobile-apk/firebase-production/firestore.rules`: it lacks the live activity rules preserved here. No production configuration or records were changed during recovery.

## When the original computer is available

1. Back up its entire source folder and original keystore privately before updating Git. Retain all uncommitted changes and files excluded by Git; do not start with a reset or overwrite.
2. Import the newer source on a separate branch from this recovery commit. Compare its bundled assets against this snapshot and keep any changes newer than 4.73.
3. Reconcile the Java source, build configuration, manifest/resources, Apps Script source, engine generator and current live rules together. Keep `outputs/Index.deploy.html` and `outputs/Index.html`, and both `Code.gs` copies, synchronized in that reconciled source.
4. Run synthetic tests and the UI review, then verify a candidate build's assets, version and original signing certificate before considering a release. Never commit the keystore or credentials.

## Checks

```sh
python3 recovery/ledgerloop-4.73/verify.py
python3 recovery/ledgerloop-4.73/verify.py /private/path/LedgerLoop-4.73-build102.apk
node recovery/ledgerloop-4.73/test-recovered.cjs
```

No physical-phone, WhatsApp delivery, printing or production PDF timing checks were performed during recovery.

Verification on 2026-10-26 passed: all seven recovered asset digests, the live-rule snapshot digest, the original APK digest and all 656 entry hashes; all recovered JavaScript and inline HTML scripts parsed; five recovered-asset tests passed using synthetic records. The unchanged older source's 38 router tests, nine bridge tests and source syntax checks also passed. These older tests do not validate the newer native or server code.
