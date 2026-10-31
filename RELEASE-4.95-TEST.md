# LedgerLoop 4.95 / build124 — recover report Download and Share

User screenshot shows both report PDF actions greyed out after Selection changed. Export preparation compared report dates with hidden statement dates, allowing an unrelated statement refresh to invalidate the report. Overlapping report loads also shared a busy flag: the newer load could stop without preparing its PDF and leave both actions disabled.

Report exports now capture the report's own period and request generation, use its loaded result, and ignore hidden statement date changes. Older preparation completions cannot enable a newer period's buttons or overwrite its status. Independent preparation requests no longer block each other through action busy flags. A preparation error leaves a visible retry action: Download/Share first reload and prepare the current report, then open the prepared native PDF. A failed data load cannot export an earlier report result. Invalid/unapplied date ranges still require Apply dates, and stale-period protection for direct statement sharing remains.

Validation: source/style checks, router47/bridge9/engine, offline workflows including Excel/PDF, statement PDF payload and phone-document browser suites pass with synthetic data. New regression cases hold two native preparations, switch periods, complete the stale request first, modify hidden statement dates, verify only the latest key is downloaded, and retry a genuine native PDF failure through Share. Existing checks confirm cached Download/Share perform no record/Drive requests and photo/date changes regenerate the PDF. An initial broad status suppression broke the direct-statement changed-period warning; it was restricted to stale report requests and both suites then passed. Native sync/PDF renderers and financial records are unchanged from4.94 (94 native tests passed there). Physical Android Download/Share acceptance remains pending.

No production records, backups, permissions, backend/rules/billing or older files changed. Install as an update; retain app storage. All offline, sync and original invoice layout changes remain on investigate/offline-retry. Main remains fallback source.

Final R8/lint/assembly succeeded in1m32s; incremental final UI bundle3s. Original certificate/v2/v3/16KB alignment/package4.95/code124/min26/target35, exact bundled HTML/scripts/fonts/PDF resources, unsigned entries and both final reflected DEX constructors pass. Mapping archived outside Git.

Artifact: outputs/releases/4.95/LedgerLoop-4.95-build124.apk —9,053,863bytes.
SHA256:e55129e63ab4b5926eb2b2b9254ed74a61c0d4b6c62620101919d02deb6ecc47.
Drive upload/readback verified: https://drive.google.com/file/d/1tJpoTxTVg3TqelM72TR94HmNWNaGwEjw/view?usp=drivesdk (original parent, sharing unchanged).
