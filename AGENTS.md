# LedgerLoop development instructions

Read HANDOVER.md before changing the project. Read CLOUD-SETUP.md when preparing a cloud environment.

- Original 4.73/build102 Java, Apps Script and UI source has now been recovered from the original computer on recovery/from-zli-936. Read HANDOVER.md and recovery/from-zli-936/SOURCE-REVIEW.md. The older recovery/ledgerloop-4.73 assets remain immutable evidence; never regenerate them. Recovery is not authorization to deploy.

- Preserve the private, account-isolated Firebase data model and original records. Use synthetic test data. Never delete real records as a test.
- Keep the Firebase Spark/free-only requirement. Do not enable billing, Cloud Functions, paid Storage, TTL, PITR or managed backups.
- Never commit signing keys, OAuth tokens, service-account credentials, real business snapshots or attachments.
- UI source is outputs/Index.deploy.html; keep outputs/Index.html synchronized. The nine maintained style blocks are authored in mobile-apk/ui/styles (see its README); run node mobile-apk/scripts/sync-ui-styles.cjs after those CSS edits. Source syntax checks reject stale modules. Gradle bundles this UI and the bridge scripts.
- Apps Script source is mobile-apk/api/Code.gs; keep outputs/Code.gs synchronized. Run node mobile-apk/scripts/build-firestore-engine.cjs after changing shared record functions.
- Run the API router, mobile bridge and Firestore engine tests. Check the changed UI flow using synthetic records. Do not claim physical-phone tests, WhatsApp delivery, printing or production PDF timings unless actually measured.
- Complete checks before the final APK build. Building an update for installed apps requires the original signing certificate SHA-1 in OFFICE-SETUP.md. Do not replace it with an arbitrary generated key or suggest uninstalling to bypass a certificate mismatch.
- Commit and push completed source changes so another device can continue. Explain remaining tests and limitations in HANDOVER.md.
- The user requires explicit confirmation before any APK build, signing, installation or release. Source edits, previews and tests may proceed; do not run APK tasks until they confirm.

- For offline APKs that include WorkManager, run node mobile-apk/scripts/check-release-reflection.cjs against the final signed APK before release. This checks the generated Room database and worker constructors in optimized DEX; unminified unit tests do not cover R8 removal.
