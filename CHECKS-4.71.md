# LedgerLoop 4.71 / build 100 — further switching/scrolling improvements

23 October 2026. Removed the older settings-back-and-screen-motion-fix animation observer only, preserving its Settings/Account Back handler. The observer forced page.offsetWidth and restarted 240ms entry animations on screen visibility changes. Removed remaining smooth navigation scroll and set CSS scroll-behavior:auto. Fixed header/nav/statement footer and dialog backdrop no longer blur scrolled pixels; white bottom surfaces remain opaque. Tap feedback uses 70ms color changes without scale/filter effects.

Ledger account lookup now uses a Map instead of repeated scans for each party. Unchanged account markup is retained after a refreshed snapshot rather than replacing card DOM and event handlers; changed data/filters still redraw. Empty-list state resets the markup guard. Refresh still reads current data; no new network caching or financial data changes.

Verified source and extracted APK: unchanged refresh retains exact card and selected state, added party updates list, search filters correctly; 20 Home/Ledger/Reports/Account switches have no script errors; no entry-animation classes or fixed nav blur. Observer stress checks still pass. Native JS Back, FY invoice form display/serialization and full report regression pass. Android lintDebug/assembleDebug successful; all 7 packaged assets/source mirrors and existing signing SHA1 verified. Actual phone FPS/smoothness remains unverified; this is a browser regression check, not a device benchmark.

Private operational/business details omitted from source recovery notes.
APK size: 13,285,350 bytes
SHA256: 07a870bace500cfce09f8b37ae250c085a66c81138d135aee1ac5c1eb5a316dc
Drive: https://drive.google.com/file/d/1PmqUcjQuu4s0wBwhWsKG06IBHLu66bGY/view
Install over current app; do not uninstall.
