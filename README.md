# LedgerLoop

Current source is **4.73 / build 102**, recovered from ZLI-936 in commit `ca6bc9395e6e8fbb2ffed8efc50a3abf8190ef60`. Native Java, Apps Script, UI, rules and tests are now available together. See [the source recovery review](recovery/from-zli-936/SOURCE-REVIEW.md) and `HANDOVER.md` for validation and remaining device/signing requirements. The original signing keystore remains private on the original computer.

Private Android billing app development project. Read `OFFICE-SETUP.md` to work from another computer, and `HANDOVER.md` for current implementation and unfinished verification.

The repository contains source, not live business records. Firebase and Google Drive keep the business data online independently of the development PC. Signing into ChatGPT alone does not copy this folder or build environment.

Main source: `outputs/Index.deploy.html`, `mobile-apk/app/src/main/java`, `mobile-apk/app/src/main/assets`, `mobile-apk/api/Code.gs`, `mobile-apk/firebase-production/firestore.rules`.

Keep the repository private. Commit and push before leaving either computer, then pull on the other computer before making changes. Do not edit concurrently on two computers without separate branches.
