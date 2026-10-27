# Whole-app design and interaction refinement

The user requested a polished look and smooth operation across the complete app. This update uses the previously preferred blue layout and directional navigation as its base. The rejected light-header/home-balance/floating-navigation draft remains archived and is not active.

Implemented:

- Shared 22px page titles, 18px dialog titles, consistent label/field typography, 40px standard fields and 42px form actions. The large ledger amount input keeps its established size, and the collapsed entry sheet remains within its existing compact geometry contract.
- Consistent control corners, focus outlines, dialog headers, table spacing, tabular financial figures and outline action/settings icons. Red Gave, green Got, user-selected fonts, text-size preferences and the established blue/black layouts are retained.
- Stronger helper-text contrast across forms, reports, profiles, statements and navigation. Fixed light search-result titles that could inherit white text on a white background. Fixed the dark invoice-type banner and form wrapper that could retain a pale surface beneath pale text. The strengthened contrast checks now inspect opaque gradient stops too.
- A thin, indeterminate loading line follows the existing sync state, without blocking interaction or adding a request. It stops when the state settles and becomes static with reduced motion. Existing directional content slides, stationary fixed actions, sheet entrances and reduced-motion cancellation remain.
- Prepared statement search text and a row lookup map are rebuilt when statement results change. Repeated typing reuses this index instead of repeating a linear row search and normalizing all records for every card. Filtering, references, dates, pagination and financial values retain their existing semantics.

Reliability found during validation:

The 180-entry search stress fixture exposed collisions in the legacy Ledger ID suffix, which offered only 1,000 random choices within a second. New entries now use the existing Utilities.getUuid mechanism with the LED/date prefix. Source and generated Firestore engine are synchronized. Existing IDs/records are not migrated, rewritten or inspected. The fixed-clock/fixed-random test creates 64 distinct new entries and verifies that editing/deleting one retains every other row and the expected balance. The fix is local source only; no Apps Script deployment occurred.

Validation:

- All 38 JavaScript/browser suites pass in the final run. The timed entry-sheet suite runs after the parallel pool so its existing four-second toast deadline is not distorted by competing headless browsers. An earlier concurrent run hit that deadline and passed when rerun alone; production toast timing remains 2.5 seconds. Coverage includes router47, bridge9, engine/accounting, RPC42, chronology/period totals, payments, search/reconciliation, backups, appearance, reports, exports and motion.
- New light-theme coverage reuses the 19-screen workflow audit used for black theme, with readable text and opaque gradient-stop checks. Both themes pass those checks. The checks do not cover photo backgrounds or every possible composition/native device rendering.
- New interface-quality coverage checks repeated search against 180 entries, refresh invalidation, usable fields at 320/390/768px, both themes and reduced-motion loading feedback. The original entry-sheet layout test now waits for the actual entrance animation to finish before measuring settled bounds; it retains the 360px compact-height limit and immediate focus checks remain in the separate motion suite.
- Stress-test failures were traced to duplicate fixture entry IDs and resolved by the new-entry uniqueness fix. An amount-field exception was narrowed so only the ledger sheet's large amount control is excluded from standard field styling.
- Logs/previews remain ignored under tmp/complete-ui/. Required source/module freshness and mirrored UI/API checks pass. Native storage/authentication code is unchanged; previous native commit/rules/cache coverage still applies.

Preview artifacts contain synthetic records only: a complete workflow MP4 and a standalone gallery with 19 screens in each theme. No APK assembly, signing, installation, upload or release; the installed 4.83 app remains unchanged. Actual phone frame rate, network save latency, hardware authentication and real share/print delivery have not been measured. Backup cleanup remains separately deployment-pending. No production database, backup, API, rules or billing settings changed.
