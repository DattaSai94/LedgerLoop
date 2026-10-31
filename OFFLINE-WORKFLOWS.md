# Phone storage and background sync — 4.86/build115

The Android app acknowledges a financial save only after its account-specific SQLite record and outbox operation are committed together. It then schedules network-constrained WorkManager sync. “Saved on phone · sync pending” is distinct from cloud confirmation and includes the pending-operation count. Retry sync schedules work; it does not recreate a financial entry from its form.

## Available after an initial account download

- Read and search saved customers, ledger statements, bills, invoice history, reports and reconciliation data.
- Save/edit ledger entries and Sales Bills, including linked ledger rows and payment allocations, through the local record engine.
- Create/edit Tax Invoices and Bills of Supply and generate their PDFs on the phone. Old invoice edits retain their original Drive file reference for subsequent archive cleanup; newly created invoices cannot inherit another invoice's reference.
- Stage entry/bill photos in account-specific phone storage and view them before upload. Previously downloaded pictures remain available from phone storage.
- Recycle/restore both new and older invoices through phone storage and the sync outbox. Firestore is authoritative; legacy spreadsheet/Drive copies remain untouched until an explicit cleanup workflow.
- Generate GST, Tax Invoice history, Bill of Supply, Sales Bill history and Ledger Excel reports locally, using the bundled XLSX writer. Android handles saving and share-sheet handoff, including paths that previously relied on browser blob downloads.
- Read the latest100 changes saved on this phone, including pending-sync status. Cloud-only older activity is not included.
- Save an integrity-checked JSON phone backup of all six record/settings tables and photos available on this phone, using Android’s file picker. Restore is a reviewed merge for the same signed-in account; it preserves newer records and rejects corrupt files, missing pending photos or conflicting media. The limit is48MB. Remote-only photos cannot be downloaded into an offline backup. Backup files are not encrypted; keep them private.
- Prepare statement PDFs locally and reuse prepared files for Download/Share. Changed dates, records and photo-link choices invalidate the prepared report. Exports use their fixed document layout rather than app theme/font preferences.

## Reconnection and preservation

WorkManager runs while network is available, subject to Android background limits. Closing the UI does not erase pending work. Force-stopping the app, signing out or Android restrictions can delay sync; opening the app under the same account schedules it again. This is not a promise of immediate background delivery.

Sync reads fresh cloud tables, applies only changed rows, and uses existing atomic Firestore revision guards. Independent changes from another device are retained. Matching rows already committed after a lost acknowledgement do not produce a second financial write. Same-record conflicts, duplicate identities, colliding invoice/bill numbers and invalid payment allocations stop for review while preserving the saved phone version and cloud version. There is no automatic conflict overwrite or new conflict-resolution editor in this change.

Incomplete/duplicate-table/invalid-revision snapshots are rejected before an operation can be acknowledged or phone records replaced. Account checks guard native calls, background requests and UI callbacks. Tokens are obtained at request time and are not stored in the outbox. Phone photos and documents are account scoped. Android app backup remains disabled.

Photo upload updates local references durably; it does not automatically create a public copy. Shareable photo links are requested explicitly through the existing report action. No public-copy creation blocks a financial sync.

## Operations that require connectivity

First sign-in, the initial complete account download, workspace migration, uncached remote pictures, first-time shareable photo links, Drive backup/restore, access administration and cleanup of existing Drive invoice archives still require their services. Offline cloud actions fail promptly instead of pretending to complete. Permanent deletion retains the online archive verification step. To prepare an offline statement PDF before photo links have been cached, turn off Include photo links. Existing remote photo links need connectivity in the recipient's PDF viewer as well.

Phone-only pending records are not yet a cloud backup. Uninstalling the app or clearing its storage removes its local data. Sync before moving to another device.

## Verification

Synthetic Java tests cover persisted records/outbox after closing and reopening SQLite, private account media, independent cloud additions, lost acknowledgements, same-record conflicts, complete-snapshot guards and media sync without public-copy calls. Native PDF tests use mocked drawing; browser/RPC tests verify local engine saves, local invoice PDF calls, cached document reuse, recycle/restore, retained archive identity, failure visibility, duplicate cancellation and pending-sync controls. These checks do not constitute physical-phone airplane-mode, real Android PDF viewer, WorkManager scheduling, real sharing/delivery or production timing tests.

The user authorized an APK build on31October. Version4.86/build115 packages this source after validation. Physical-phone airplane-mode acceptance remains necessary; automated tests do not measure device scheduling or delivery. No production records, server deployment, rules, billing or backup cleanup were changed.
