# LedgerLoop

LedgerLoop is an open-source Android billing application designed to help manage billing workflows reliably with cloud-backed storage and sync.

## Tech Stack
- **Android / UI:** Native Java (`mobile-apk/app/src/main/java`), web/assets (`outputs/index.deploy.html`, `mobile-apk/app/src/main/assets`)
- **Backend & Storage:** Firebase Firestore (`mobile-apk/firebase-production/firestore.rules`), Google Apps Script (`mobile-apk/api/Code.gs`), Google Drive integration

## Development Status
- Current source: **4.73 / build 102**
- The repository contains source code only—no live business records, credentials, or private signing keystores are included.

## Getting Started
1. Clone this repository.
2. Configure your own Firebase project, Firestore rules, and Google Drive/Apps Script endpoints.
3. Open `mobile-apk` in Android Studio to build and run locally.

## License
Distributed under the MIT License. See `LICENSE` for more information.
