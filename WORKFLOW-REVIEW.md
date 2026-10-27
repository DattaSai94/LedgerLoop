# Workflow review — ledger filter correction

The screenshot's overview date filter was reproduced as broken: the compact toolbar replaced the summary HTML and removed `overviewPeriodLabel`, while Apply and Clear still tried to update that element. This raised a TypeError before the filter rendered. The original label is now preserved inside the compact button. The applied range and result count appear in the filter status.

Also corrected stale-response handling: overview/snapshot requests retain their own dates, old responses cannot relabel or overwrite a newer range, a Sales Bill sync preserves selected filters, and failed period reads cannot fall back silently to unrelated all-date results. Totals now follow the displayed date/name/balance/party-type/hidden selections. Balances include entries before From and stop at To, as described in the existing UI; From restricts parties to those active in the period.

## Automated results

32 non-emulator JavaScript/browser suites passed on the final source, plus six native save unit tests, the native image-cache JVM suite and 16 local Firestore rules/atomicity checks. Source syntax and mirrored assets passed. All records were synthetic.

| Area | Checked |
|---|---|
| Ledger overview | Inclusive/single-day/open-ended dates, Apply/Clear, empty/invalid ranges, customer/supplier, name/balance filters and matching totals, old snapshot/Apply races (including changing back to the original range), save preserves dates, failure/retry |
| Statements | Latest date/time ordering, running balances, period/search/type/reference filters, pagination reset, profile, entry details and attachments |
| Entry workflows | Gave/Got, save/edit/delete, duplicate warnings, pending confirmation, conflict/failure/account-change handling |
| Sales Bills | Fresh form/draft/restore, save/edit/retry, linked ledger accounting, quantities/PCS, JPG generation and sharing requests |
| Payments | New allocations, linking/unlinking existing receipts, remaining balances, exact-cent/overpayment/customer/delete guards |
| Search/reconciliation | Types, formatted amounts, bounded results, navigation, opening/closing balances, missing/mismatched/duplicate links, dates, failures and account cleanup |
| Invoices/reports | Numbering/financial year, HSN, tax/supply separation, PDF/export actions and payloads, long names, recycle/restore/delete and backup/restore logic |
| Appearance/navigation | Offered fonts, text sizes, preview/Apply/Cancel, light/black/system, export isolation, 19-screen contrast review, Back and responsive layouts |
| Native saves | Batched fragment reads, unchanged fragments, growth/shrink, revision conflicts, failed reads, account switch, legacy inline tables |
| Image cache | Account isolation, persistence, versioning, bounds/TTL/LRU, corruption, clearing and concurrency |
| Security rules | Local emulator: owner-only bounded activity reads, spoofed actor/email/schema/time rejection, blocked/unverified/foreign denial, immutable events, atomic rollback |

Firestore rule tests used a byte-identical temporary copy of current rules under `demo-ledgerloop`, on localhost. No rule was deployed and no production records were accessed.

## Remaining device/service checks

Automated coverage does not prove every possible real-device case. Actual biometric/phone-lock prompts and lifecycle, Android keyboard/system font rendering, real WhatsApp/SMS/PDF/printing delivery and production network timings need physical-device verification. Backup auto-cleanup remains implemented/tested in server source but not deployed. Real account backups/authentication/sharing were not exercised during this review.

Logs: ignored `tmp/ledger-filter/final-regression/`, `native-tests.log`, `image-cache-tests.log` and `activity-rules-emulator.log` in `tmp/ledger-filter/`.

At review completion the filter correction was source-only after 4.81. The user subsequently authorized 4.82/build111; it has now been built, signed, verified and uploaded. The filter regression also passed against HTML extracted from the signed APK. See RELEASE-4.82.md. Installation is still required on the phone; no app installation, production API/rules deployment or live data change was performed here.

## Follow-up: selected-period activity totals

After confirming 4.82 filtering works, the user requested gross amounts given/received during the selected period. The next source update therefore changes date-filtered overview headers and party rows to period-only You gave / You got, with final Total gave / Total got after pagination, across all matching records. Earlier balances are excluded from this activity display; normal balance cards return with Show all dates. Financial balances remain separate. All 33 JavaScript/browser suites pass, including new period accounting/timezone tests, light/black/320–768px layouts, matching-period entry navigation and 17-record multi-page footer totals. The user subsequently approved 4.83/build112: it is now built, signed, verified and uploaded; the period/filter/footer regression also passes against HTML extracted from the signed APK. See RELEASE-4.83.md. Phone installation is still required. Logs/previews: ignored tmp/period-activity/.
