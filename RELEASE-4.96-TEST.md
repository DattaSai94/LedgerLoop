# LedgerLoop4.96 / build125 — undo, customer ageing and backup health

User explicitly requested building the APK with the three selected implemented features. This build includes source7072502 plus version4.96/build125. No further suggested features were selected or added.

Account → Undo & activity restores eligible recent edits/deletions made after this update, with strict protection against overwriting newer versions. Up to20 eligible changes are retained within bounded storage. Bill and linked ledger rows restore together; original/compensating operations remain in durable sync history. Permanent deletions, bulk changes and older history are excluded.

Reports → Customer ageing groups receivables into0–30,31–60,61–90 and90+days as of the chosen date. Explicit bill allocations are applied first, then other receipts reduce oldest ledger debits. Entry date determines age; advances are shown separately. The calculation is read-only and does not double-count bills/invoices. The screen explains the method and discloses invalid-date exclusions.

Account → Backup health verifies a phone backup file without restoring it and shows verification/creation time, changed records, age and photo coverage. New phone backup saves read back and validate the actual file before reporting saved-and-verified. Recheck permission depends on the selected Android document provider; choose the file again if access is unavailable. This feature does not claim to verify Drive spreadsheet backups. A successful sync is separate from a backup.

See SOURCE-SAFETY-FEATURES.md for implementation boundaries and feature regression coverage. Offline storage/sync, original PDF/JPG layouts and4.95 Download/Share correction remain included. Install as an update using the original signing certificate; retain app storage. Physical Android17 and document-provider acceptance are still needed. No production record, backup, backend/rules/billing or older-artifact change was performed.


Final versioned checks:101 native tests, lint0errors/23warnings, source/modules, router47, bridge9, engine, ageing engine and recovery UI checks pass. Previous same-feature source checks also passed RPC57, offline/XLSX/PDF/appearance/black-theme/responsive/polish/prepared-document suites. All fixtures synthetic. Release R8/lint/assembly succeeded in1m37s. Original certificate SHA1 C2:A3:07:E9:4B:B5:A4:A3:D5:02:F5:DF:70:ED:91:0F:1A:4E:C9:16, v2/v3 signatures,16KB alignment, package4.96/code125/min26/target35, exact packaged HTML/scripts/fonts/licenses/PDF resources, unchanged unsigned ZIP entries and reflected WorkDatabase_Impl()/LocalSyncWorker(Context,WorkerParameters) constructors verified. Mapping archived outside Git.

Artifact: outputs/releases/4.96/LedgerLoop-4.96-build125.apk —9,057,959bytes.
SHA256:0f49a49a81a9a14b237e5c05cddcd4f47ce00e1c3a57835925f6ba46ec0e2004.
Drive upload/readback verified: https://drive.google.com/file/d/1QmkqwvXDeSDvJgIHZg6HClfoK3kZAhwO/view?usp=drivesdk (original parent, sharing unchanged).

Source committed on investigate/offline-retry and tagged ledgerloop-v4.96-test. Confirmed4.95 source/tag/recovery backup retained. This is a verified build, not a physical Android17 test. Phone acceptance of undo/newer-record refusal, ageing totals and backup-provider save/recheck remains pending.
