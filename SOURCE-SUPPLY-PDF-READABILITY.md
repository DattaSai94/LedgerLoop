# Bill of Supply readability preview — 3 November2026

User reports the supply PDF is too small, asks to fit the page, explicitly requests a preview before APK, then requests a horizontal line below Sl No across the table.

The old native supply grid used8.3pt body type and ended near567pt on a792pt Letter page. Supply drawing coordinates now use the existing page height through approximately764pt and body type is11.288pt (36% larger), with a15.4pt title and larger business/buyer names. Typeface remains bundled Carlito; app font/theme preferences still do not change exported documents. Letter page size and original formal header, references, bank, declaration and signature sections are preserved. Description/rate/amount columns are wider by reclaiming surplus width from quantity/HSN/unit columns. Unit text stays in the per column. A full-width horizontal rule is added below the two-line Sl No header, before the first item. Financial values/calculations are unchanged.

Tax invoice drawing follows the existing branch. Only supply native cache identity advances to supply-readable-grid-v3; old small cached previews are not reused, tax cache identity remains invoice-original-grid-v2. Original saved PDFs/Drive files remain intact; regenerating a preview will use the new renderer once an APK is approved and installed.

Eight focused native PDF/layout tests pass. Production drawing commands are captured with real bundled-font metrics and tested for readable supply font size (at least10pt including continuation footer), page bounds, unit-column placement, full-width header rule, long supply pagination and large amounts. The long-description fixture initially counted the normal line-item amount as a repeated total; corrected the expectation to retain item amount once plus final total once. Existing tax CGST/SGST/IGST and supply field/value assertions pass. Router47/bridge9/engine and source/style checks also pass.

Synthetic production-command previews are in ignored outputs/previews/Readable_Bill_of_Supply.pdf and .png; captured JSON is tmp/invoice-layout/supply.json, supply-long.json and supply-large.json. Visual review uses reportlab/fitz with the same bundled fonts; it is not an Android PDF-viewer screenshot or a physical print test. No real customer data appears. No APK task, signing, release, deployment, database mutation or file deletion performed; version stays4.96/build125 pending user preview approval/build request.


Approved build follow-up: the user approved this preview and requested the APK. Version advances to4.97/build126; see RELEASE-4.97-TEST.md for final artifact/signature checks. Prior no-build statements describe the preview phase.
