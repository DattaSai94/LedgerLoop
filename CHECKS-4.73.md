# LedgerLoop 4.73 / build102 — relaxed transition tuning

23 October 2026. User says transitions still too fast and do not feel pleasant. Screen opacity entry now240ms (was160), starting at.5 (was.72), with gentler cubic-bezier(.22,.61,.36,1). Tab icon movement220ms with3px lift/1.06 scale. Color feedback160ms. Create sheet240ms/10px entry. No input delay, whole-screen transform, blur, forced layout or subtree animation observer added; reduced-motion support/cancellation retained.

Source regression passed: motion/rapid navigation/no content restarts/reduced motion; ledger same-DOM refresh/changed records/search/20 switches; native JS Back and full report actions. Extracted APK motion and ledger regressions pass. Lint/assemble success; all7 packaged assets/mirrors and original signature verified. Actual phone feel remains user acceptance, not measured device FPS. No data/backend changes; backend47.
APK13,286,070bytes; SHA256 c8063d65b9a5724237491f9cbe48e8a4a3cddbdbeef9d48aa89345c9ac1154a1
Drive https://drive.google.com/file/d/1LMXJjSrfZay3kyrG-_MIIhOOVcW-BGW9/view
Install over existing app.
