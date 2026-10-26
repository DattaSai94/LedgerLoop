# LedgerLoop source recovery — 26 October 2026

Original development source recovered from the original computer's Desktop transfer folder. Active source is 4.73/build102, including native image caching/account activity, sync and archive deletion coordination, financial-year numbering with numeric-only display/PDFs, compact UI and tuned 240ms transitions. Apps Script source corresponds to deployed version47; nothing deployed during recovery.

The complete original folder was copied privately and every one of its758 files hash-verified before preparing this commit. Original source was not reset, pulled over, discarded or edited. Local modified/untracked source was compared to GitHub main. Its previous 4.57 baseline is replaced here by the original 4.73 source, while the pre-existing recovery/ledgerloop-4.73 evidence is retained byte-for-byte. Embedded real customer/invoice demo seed arrays were removed from the commit copy only; all remaining UI and accounting code is preserved. Original private release notes remain in the local backup; source-safe technical check notes are included.

Authoritative UI: outputs/Index.deploy.html and outputs/Index.html (identical). API: mobile-apk/api/Code.gs and outputs/Code.gs (identical). Packaged Index adds only the three bridge script tags. Do not regenerate the immutable recovery snapshot. No build/deployment or business-data mutation performed by this recovery.

Signing keystore stays private, outside Git. Certificate SHA-1: C2:A3:07:E9:4B:B5:A4:A3:D5:02:F5:DF:70:ED:91:0F:1A:4E:C9:16. Never generate a replacement key or uninstall the app to bypass signing checks. Billing/free-only constraints and account isolation remain.

Checks for this recovery: see recovery/from-zli-936/SOURCE-REVIEW.md. Device-level smoothness, actual WhatsApp delivery/printing and live PDF latency remain unverified. No claim that source recovery is a new app release.
