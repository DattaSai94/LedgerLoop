# Sales Bill JPG: earlier design with larger Roboto text

User supplied the earlier Sales Bill JPG and prefers that layout to the current boxed/green-band design, asking for larger text. Restored a full-width navy company header with BILL below it, customer above bill/date, pale table heading, softly alternating rows without a vertical grid, plain right-aligned totals, bold net amount and blue thank-you line. Qty and PCS remain separate. Image width1280; body36px, customer38px, company42px, net44px, thank-you34px. Explicit bundled Roboto remains independent of app font/theme.

Rows, customer/company names and footer sections wrap and grow instead of clipping or squeezing text. Separate numeric column bounds leave gaps between Qty, PCS, Price and Amount. Arithmetic, original quantities/PCS/rates, bill records, dates and export/share paths are unchanged. Already saved attachment bytes are not rewritten. No PDF/native/offline storage/sync code changed. No real records were used or modified.

User subsequently asked for more themes. Generated four synthetic previews using the same renderer/layout: Classic Navy, Emerald, Charcoal and Burgundy. These are review alternatives, not an implemented app-wide theme setting or an approved colour change. Classic Navy remains the proposed production renderer pending review. Preview helper mobile-apk/scripts/preview-sales-bill-themes.cjs produces individual JPGs, comparison PNG and a local HTML theme switcher under ignored outputs/previews/Sales_Bill_Themes. User-facing sample company/customer/items are synthetic. Helpers and preview instructions are source-controlled; image outputs remain ignored. Production drawing-command preview inspected visually.

Checks: Sales Bill renderer regression verifies JPEG output, bundled fonts, separate Qty/PCS, larger typography, exact totals/deduction/date, full long/unbroken names, text bounds and unchanged input. Source/modules/router47/bridge9/engine and existing offline workflow/XLSX/PDF/backup tests pass. Preview-only changes do not claim physical Android sharing/printing tests. No APK build/signing/release/deployment or live financial data/backup mutation. Version remains4.97/build126. Preserve approved readable supply PDF source and all recovery references.


Classic-layout follow-up: user asked for additional classic layouts beyond colour themes. Added reproducible synthetic preview helper preview-sales-bill-layouts.cjs. It presents Earlier Classic (navy), Traditional Ruled (centred monochrome letterhead with fine table rules) and Simple Letterhead (white compact heading, light row dividers, plain totals). All retain the same larger Roboto, separate Qty/PCS, numbers and synthetic fixture. Source variant rendering asserts unchanged sample input. Output individual JPGs, a comparison PNG and a local HTML switcher under ignored outputs/previews/Sales_Bill_Classic_Layouts; visually inspected. These are layout review alternatives, not a saved user selection or an APK update.


## Emerald selected — 5 November2026

User selected Emerald from the colour previews. Applied the Emerald palette to the earlier-style larger-font JPG renderer: header#145146, accents#24705d, heading#eaf3ed, alternating rows#f3f8f5. Layout, explicit Roboto sizes, separate Qty/PCS, financial values and native/PDF behavior are unchanged. Sales-image regression and source/modules/router47/bridge9/engine pass. Selected synthetic preview: outputs/previews/Sales_Bill_Emerald/sales-bill.jpg (also phone.png), visually inspected. Preview helpers normalize the selected Emerald renderer before generating alternatives, preserving reproducibility. Source choice applied and committed; no new APK request/build/signing/release. Version4.97/build126 remains pending build request.


## Requested34px item columns and thank-you emoji — 5 November2026

User requested Item/Qty/PCS/Price/Amount fixed to34px and a preview, then asked for a thank-you emoji. All five body columns now measure and draw at34px Roboto; row line-height follows the adjusted text. Emerald colours, separate columns, other text sizes and values are retained. Footer reads 🙏 Thank you for your order! at34px bold. Production renderer synthetic preview regenerated at outputs/previews/Sales_Bill_Emerald_34/sales-bill.jpg and phone.png, visually inspected including the rendered emoji. Sales-image regression explicitly checks all five body columns are34px, plus exact totals/date/long names/bounds/unchanged input. Source/modules/router47/bridge9/engine checks pass. No APK build/signing/release or PDF/native/data changes; source version4.97/build126 awaits a build request.


User rejected the folded-hands emoji; replaced it with the business handshake: 🤝 Thank you for your order! The Emerald34px item-column layout is retained. Updated synthetic preview uses the production renderer; image glyph/bounds/value regression and source syntax pass. This supersedes the prior 🙏 footer. No APK build or release.


## Approved final footer refinement — 5 November2026

User said Proceed to the suggested two refinements: reduce gap before thank-you and make the handshake smaller. Footer now draws the emoji separately at28px and message at34px bold, measures both and centres them as one group with10px spacing; emoji is vertically inset3px. Gap after the last net-amount line reduces44→32px. Item/Qty/PCS/Price/Amount stay34px and all other content/colours/values remain. Regression explicitly verifies the smaller emoji, shared centring and32px gap in addition to existing JPG financial/name/bounds assertions. Syntax/modules/router47/bridge9/engine and image tests pass. Synthetic production-rendered preview outputs/previews/Sales_Bill_Emerald_Final/sales-bill.jpg (also phone.png) visually inspected. No APK build/release, PDF/native/data changes. Version4.97/build126 pending build request.


Release follow-up: user approved the final Emerald34px/body,28px handshake and tightened footer preview, then explicitly requested an APK. Version advances4.98/build127. See RELEASE-4.98-TEST.md for final checks, artifact and physical-test limits. Earlier source-only statements above describe the preview phase.
