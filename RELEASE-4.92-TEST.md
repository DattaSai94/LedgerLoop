# LedgerLoop4.92 / build121 — legacy-record offline compatibility

User confirms4.91 opens, but screenshots show a global Payment allocation changed sync error and Duplicate record identity in InvoiceData when creating an invoice, online and offline. These are journal compatibility/validation errors, not another startup exception.

Invoice journal patches now group all rows sharing an invoice type/number. Existing repeated historical rows remain intact and retain their order; changing one group checks the entire before/after group for concurrent edits. Lost acknowledgements remain idempotent. Older queued flat invoice patches are converted in memory when applied, without rewriting or discarding pending operations. New duplicate invoice creation remains rejected; reviewed phone/spreadsheet backup restore can retain historical repeated rows.

Allocation validation now interprets column12 only when its header is Allocated Bill ID, matching the existing record engine, and normalizes customer spacing/case. New writes compare financial issues before/after rather than rejecting the entire existing workspace for an unchanged historical link. New/changed invalid allocations, overpayments, broken linked debits and new bill-number collisions remain blocked. Nothing reassigns or deletes historical transactions. Fresh cloud snapshots no longer leave an unrelated legacy error banner; manual Retry sync requests a refresh even with no pending write. Portable phone backups retain historical relationships for review; restored financial changes still pass transition checks and amount validation.

Validation before packaging:82 native tests and lint pass; source/modules/router47/bridge9/engine/RPC53 and browser offline-workflow, local invoice engine, PDF cache/header and statement-photo tests pass. New native fixtures cover interleaved repeated invoice rows, one-row edits, concurrent conflicts, old patch compatibility, new duplicate rejection, legacy metadata headers, unchanged versus new/changed orphan allocations, customer normalization, overpayment prevention, backup preservation/reviewed restore, clearing stale status without any cloud write, and offline invoice creation followed by successful sync with legacy rows retained.

Startup/R8 constructor retention, bounded large journal/photo reads, private crash diagnostics and company statement heading remain included. No database schema reset or live records/allocations/backups/server/rules/billing change was performed by tools. No APK/photo original/record was deleted. Phone acceptance of this update remains necessary.


Final R8/lint/assembly succeeded in1m20s. Original certificate/v2/v3,16KB alignment, package4.92/code121/min26/target35, exact bundled assets/resources and unsigned ZIP entries verified. Final signed APK passes the optimized DEX checks for WorkDatabase_Impl() and LocalSyncWorker(Context,WorkerParameters). Final mapping archived outside Git.

Artifact: outputs/releases/4.92/LedgerLoop-4.92-build121.apk —8,504,772bytes.
SHA256:ce71f81dc0034dd09cb9fee4ada0632151d7912f946a50e5656ba92632494e07.
Download: https://drive.google.com/file/d/14O6JvX1QG-ouCvPV7cXfC2EcNlufaJVL/view?usp=drivesdk

Drive upload/readback verifies name/MIME/size/original parent/URL; sharing unchanged. Install as an update without clearing data or uninstalling. Retry sync online, then verify invoice creation/PDF generation in airplane mode. This is a synthetic-test-validated correction awaiting phone acceptance, not a claim of zero bugs.
