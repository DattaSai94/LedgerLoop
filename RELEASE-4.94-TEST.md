# LedgerLoop 4.94 / build123 — open-app automatic sync

User confirms the app now works offline and PDF layout is restored, but Sync pending / Last sync: Not yet remains online beyond a minute. This build removes the dependency on Android starting a WorkManager job while the app is open: save/read/resume and validated network restoration run the same sync engine on the existing network executor. Durable network-constrained WorkManager remains for background/restart retries. An account-scoped atomic gate prevents overlapping foreground and background sends. Temporarily unavailable Firebase Auth returns Retry rather than completing the durable job without syncing. Account ownership, revision checks, retained conflicts, lost-acknowledgement recovery and local outbox are preserved.

Actual connection/server errors now take precedence over Pending. Running attempts report Syncing. Tap the compact sync status to view/copy app version, Android API, connectivity, last attempt, last successful sync and underlying error, or retry. No financial rows are included in the copied diagnostic. Attempt time is private per-account metadata; successful sync time still advances only on acknowledged completion. No timestamps are fabricated and no queue is reset. Existing offline PDF/JPG/Excel behavior and original invoice layout are retained.

Validation: 94 native tests, lint (zero errors, 23 warnings), source/style synchronization, router47, bridge9, engine, RPC56, everyday ledger/status UI, offline workflow/XLSX, phone PDF caching and invoice-engine suites pass. Added cases cover foreground sync with no WorkManager interaction, concurrent attempts with exactly one cloud write, lost acknowledgement followed by worker recovery, temporary Auth absence and validated reconnect debounce on API28/35. The UI suite opens/copies/closes sync details and verifies retry never replays a transaction. An initial browser test tried to click the page under an open entry modal; the test now closes and reopens that modal for the status-dialog check.

The exact phone blocker has not yet been captured. Scheduler delay is a possible cause; a backend/auth/record error can still need targeted repair and will now be visible. Tests use synthetic stores and browser data, not the user's live cloud records. Physical Android17/API37 automatic-sync acceptance remains pending. Install as an update and retain app storage. If still blocked, tap Sync status and Copy details rather than clearing data.

Final release assembly/R8/lint completed in1m24s. Original signing certificate, v2/v3 signatures,16KB alignment, package4.94/code123/min26/target35, bundled HTML/scripts/fonts/licenses/PDF resources, unchanged unsigned ZIP entries and final DEX WorkDatabase_Impl()/LocalSyncWorker(Context,WorkerParameters) constructors verified. Mapping retained outside Git.

Artifact: outputs/releases/4.94/LedgerLoop-4.94-build123.apk —9,053,863bytes.
SHA256:5989e1152bfc98f35a6175cdaad244fd342b921e623bb658da1c4d452c0f2649.
Download: https://drive.google.com/file/d/1W9MLXnJNjlWxDV-YG9i7MENZss_S9-9x/view?usp=drivesdk

No production records, backups, permissions, rules, backend deployment, billing or older APK deletion. Sharing unchanged. Source retained on investigate/offline-retry and tagged ledgerloop-v4.94-test; main stays fallback source until phone sync acceptance.
