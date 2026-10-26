# LedgerLoop 4.70 / build 99 — UI responsiveness

Private operational/business details omitted from source recovery notes.

Removed full-screen fade/slide observer: it read computed layout for all hidden/visible pages on every subtree content update. Screen switches now use immediate scroll-to-top rather than smooth scrolling through the previous screen position. Numeric invoice display and Back-control observers process only added/changed subtrees and ignore disconnected nodes; initial scanning remains once at startup. Internal invoice identity and native Back handlers are preserved.

Synthetic browser stress regression: 2,000 customer rows, 30 separate status updates. Previous observers visited 120,060 text nodes and 60,000 button candidates. Updated observers visited no unrelated text nodes or button candidates. Dynamic Back controls remain hidden; numeric display strips FY while data-key retains full identity. This measures work avoided, not phone frame rate or remote request speed.

Verified source and extracted APK: native JS Back routing, tax visible numbering/internal FY serialization, report startup/Add Customer/Supply/GST preview/print/share/edit/delete/restore and backup regression. Android lint and assemble successful; all 7 packaged web assets/mirrors verified and original signing certificate matched. Physical phone not detected; on-device smoothness remains unverified.

Backend remains Apps Script version 47; no backend changes needed.
APK size: 13,285,186 bytes. SHA256: 57c8d669667435095ea2380c5477604737de78c8de0e730fd20ea7f6e0a8a776
Drive: https://drive.google.com/file/d/1qZJbFf2-ylSpg6WmVkAKI_FQ745Ebeg-/view
Install over the existing app; do not uninstall.
