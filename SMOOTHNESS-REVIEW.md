# Working-flow improvements after 4.83 — source only

The user reported that everyday operation feels rough and approved improving it, then asked to check the earlier spacing, design consistency, style maintenance and backup-cleanup suggestions too.

Implemented:

- Native reads start changed-table fragment queries together, then verify the affected roots together after every fragment query finishes. Previously, each table's fragment query and root verification waited before the next table started. Query counts are unchanged; independent network waits overlap. Unchanged tables still skip fragments, missing fragments or changed roots reject the whole result, and account/profile/source-cache checks remain.
- Opening an attachment, transferring a prepared complete backup and generating an export no longer occupy the workspace mutation queue for their full remote wait. Preparation still reads the appropriate records first; backups/exports capture an independent snapshot before later writes can proceed. Uploads, invoice writes, deletions, restores and all other mutations remain serialized. Firebase acknowledgement is still required for save success. These operations may still wait for network or Apps Script.
- Native table notifications include the table and revision. The client coalesces notifications, waits for queued work to finish, and skips a refresh when the committed/read state already contains that revision. Later other-device revisions still invalidate records. Partial ledger reads cannot hide changes to other tables. Manual/legacy invalidations arriving during a full read remain pending for the next read.
- Detached download errors still reach their caller, preserve error feedback and cannot replay financial writes or replace an active save's pending status.

Validation:

- All 33 non-emulator JavaScript/browser suites passed, including ledger/save/filter/order, sales/drafts, payments, exports, search/reconciliation, font preview/apply/cancel, responsive layouts, and black-theme contrast over 19 screen states. The last expanded RPC run passes 42 checks, including stalled photo/backup/export alongside reads and saves, captured snapshot consistency, own-write and external notification races, in-flight read invalidation, errors and write ordering. Initial new fixtures omitted their synthetic ledger party; fixture setup was corrected. Mock native reads now copy snapshots to match the real bridge rather than sharing backend arrays with client state.
- Thirteen native production-method tests pass: the previous six commit cases plus phased changed-table reads, unchanged/mixed revisions, conflict/missing fragment rejection, blocked/account-switch rejection, network/fragment limits and cache-origin reporting. Initial new mocks needed an explicitly enabled synthetic profile and separate changed-root snapshot; corrected before the passing run.
- Required router47, bridge9, engine/accounting and source syntax checks pass. Source mirrors are byte-exact after restoring Gradle's asset line-ending normalization.
- Logs remain ignored under tmp/smooth-flow/. Only synthetic data was used. No production database, API, rules, backup file or access settings were changed.

Earlier suggestions checked:

- Spacing and design: existing compact/responsive, appearance, black-theme and export regressions pass. No fresh visual redesign or measured phone-layout claim is included in this change.
- Style maintenance: the UI contains 66 style blocks and 76 script blocks with many specificity overrides. Broad consolidation is a separate refactor requiring visual comparisons; removing overrides indiscriminately would risk already approved screens. This update expands the modified RPC scheduling into readable functions instead of adding another UI override.
- Backup rotation: source is implemented and its synthetic regression passes, but it remains NOT LIVE until the original Apps Script deployment is safely updated. Follow BACKUP-ROTATION-DEPLOY.md, including preserving any newer live source. An APK alone does not activate rotation.

No APK assembly, signing, installation, upload or release occurred. Version remains 4.83/build112; the installed app is unchanged. A new APK requires explicit approval. Physical-device responsiveness, keyboard, real authentication, sharing and production network timings are unmeasured; these changes demonstrate less blocking and fewer redundant refreshes, not a promised duration.
