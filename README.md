# LedgerLoop

**Installed version: 4.73 / build 102.** Its exact recoverable web assets and a live Firestore rules snapshot are preserved in [recovery/ledgerloop-4.73](recovery/ledgerloop-4.73/README.md). The original computer is offline; its newer Java and Apps Script source and signing key are not yet available here. The build source below is the older 4.57 baseline and must not be used as a replacement for the installed app or current live rules.

Private Android billing app development project. Read `OFFICE-SETUP.md` to work from another computer, and `HANDOVER.md` for current implementation and unfinished verification.

The repository contains source, not live business records. Firebase and Google Drive keep the business data online independently of the development PC. Signing into ChatGPT alone does not copy this folder or build environment.

Main source: `outputs/Index.deploy.html`, `mobile-apk/app/src/main/java`, `mobile-apk/app/src/main/assets`, `mobile-apk/api/Code.gs`, `mobile-apk/firebase-production/firestore.rules`.

Keep the repository private. Commit and push before leaving either computer, then pull on the other computer before making changes. Do not edit concurrently on two computers without separate branches.
