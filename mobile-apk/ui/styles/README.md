# Maintained app styles

These ten files own the matching named style blocks in `outputs/Index.deploy.html`. Edit them here, then run:

```
node mobile-apk/scripts/sync-ui-styles.cjs
node mobile-apk/scripts/check-source-syntax.cjs
```

The sync command updates the blocks at their original positions and synchronizes `outputs/Index.html` and the Android bundled HTML. This preserves existing cascade order, inline delivery for Apps Script, offline use and the three native bridge tags. The source syntax check rejects stale style modules. Other HTML/scripts and legacy style blocks remain authored in the authoritative HTML.

`ledger-spacing-refinement.css` owns shared compact spacing/control tokens and ledger, home and account spacing. `account-appearance-theme.css` owns font/export exclusions and basic theme rules. Contrast and semantic colour files retain the existing specificity guards; do not remove them without rendered-screen checks. `ledger-period-activity-style.css` owns selected-period gross totals. `app-system.css` owns shared field, dialog, typography, action-icon and loading-state rules; its specificity guards override older form rules while preserving the stronger dark-theme semantic colours. Font families and sizes are still user choices; PDF/JPG layout code is excluded from app appearance changes.

`ink-premium.css` is the last layer: the Ink light palette plus shared layout for home, ledger, statement, entry sheet, cashbook, reports and account. Colour rules exclude the dark theme, which stays neutral black.

No dependency, external stylesheet request or paid service is introduced. Run responsive, appearance, dark contrast and app-polish suites after edits. This is a scoped migration of actively maintained styles, not a claim that all historical app CSS has been consolidated.
