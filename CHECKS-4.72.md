# LedgerLoop 4.72 / build101 — gentle transitions

23 October 2026. User wants pleasant effects restored while retaining responsiveness work.

Added 160ms opacity-only screen entry (.72 to1, ease-out) with observers attached only to known screens' own hidden attributes. No subtree child observers, forced layout measurement, page transforms, persistent will-change or animation timeout. Repeated hidden=false and background content updates do not restart effects; rapid switches cancel earlier animation; reduced-motion disables/cancels motion. Page opacity does not relocate fixed statement controls. Bottom nav icons lift2px/scale1.04 when selected and compress slightly on press. Create sheet opens with a short6px slide/fade. Reduced-motion CSS disables icon/sheet effects. Opaque fixed surfaces, localized display observers and unchanged-ledger DOM retention remain.

Verified source and extracted APK: actual screen animation160ms/opacity-only, no update restarts, reduced-motion handling, rapid navigation finishes without residual opacity; 20 tab switches and unchanged/changed ledger refresh/search checks; native JS Back and FY numbering tests; full report regression. Android lintDebug/assembleDebug pass; all7 packaged assets/mirrors and original signingSHA1 verified. Phone feel/frame rate unverified.

No financial data changes or backend deployment. Backend remains47.
APK13,286,062bytes
SHA256 b1764b6521362e5a3f80553a86dfbf0f46e6c3c385b46133ffdbe005a17d6a63
Drive https://drive.google.com/file/d/1pHHw9AALIqvqNof3WHyLLDTq98napyU3/view
Install over existing app; do not uninstall.
