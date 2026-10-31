# LedgerLoop4.91 / build120 — phone crash correction

The user's4.90 Android17/API37 diagnostic identifies the sign-in failure: NoSuchMethodException for androidx.work.impl.WorkDatabase_Impl.<init>(). Inspection of the actual signed4.90 APK confirms that the generated class exists but has no constructor. R8 full mode retained the class under Room2.6.1 consumer rules while removing its no-argument constructor. This establishes the reported phone failure; the earlier oversized SQLite journal defect was separate.

Add an explicit keep rule for that generated database and its public no-argument constructor. Guard sync scheduling against Exception as well as LinkageError, because Room's unchecked propagation of NoSuchMethodException bypassed the previous RuntimeException guard. Native regression injects that exact checked reflection error and confirms appReady plus pending-record retention. Existing runtime-failure case remains. Java crash diagnostics now record their build number; traces from earlier builds are privately archived rather than blocking a corrected update's startup. Current-build errors still show Copy error details and manual Reopen.

Prepackaging validation:70 native tests pass across the existing API28/35 startup matrix and store/PDF/backup suites; native lint passes. Required source/module/router47/bridge9/engine checks pass. Financial storage/schema, offline features, company PDF heading and photo-link behavior are unchanged from4.90. No live records/backup/server/rules/billing change or older-APK deletion.

New check-release-reflection.cjs inspects constructors in final APK DEX, including the WorkManager database and LocalSyncWorker(Context,WorkerParameters). It rejects the actual4.90 APK. A successful optimized4.91 check is required before upload. This closes the specific gap in earlier unminified/mock-based startup tests. Physical-phone acceptance still follows the update.


Final R8/lint/assembly succeeded in1m22s. Final signed4.91 passes full-class DEX checks for public WorkDatabase_Impl.<init>() and LocalSyncWorker(Context,WorkerParameters); corrected checker rejects signed4.90 because its class has no constructor. Original signing SHA1/v2/v3,16KB alignment, package4.91/code120/min26/target35, exact bundled source/resources, unsigned ZIP entries and startup manifest verified. Mapping archived outside Git. No dependency replacement or database migration/reset.

Artifact: outputs/releases/4.91/LedgerLoop-4.91-build120.apk —8,504,772bytes.
SHA256:f5b0bc3736ad2ba5dc17489910e812a1d0a18866fa9f35be443dffe66ab6a49d.
Download: https://drive.google.com/file/d/15k-NbjLaes57HUvWbzFB9EeR8MJJmac0/view?usp=drivesdk

Drive upload/readback verifies name/MIME/size/original parent/URL; sharing unchanged. Install as an update, never uninstall or clear app storage. Old4.90 error text is archived automatically; if a current-build diagnostic screen appears, copy its details. Phone startup/sync acceptance remains pending.
