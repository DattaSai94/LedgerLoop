# Live Firestore check — 16 October 2026

Firebase CLI login completed as dattusamudrala@gmail.com. The existing project singular-server-510919-j6 and its default Standard Firestore database in asia-south1 are reachable. The database reports freeTier=true and point-in-time recovery disabled. No configuration or data was changed.

The deployed Firestore rules were read back through Firebase MCP and match the repository rules after normalizing line endings. The Firebase Auth account is email-verified and not disabled; its Firestore profile has enabled=true.

All six expected table documents exist. Their declared chunks are present and contain parseable JSON, are owned by the account, and do not have future revisions. Unchanged chunks legitimately retain earlier revisions under the current Android transaction implementation.

Current live records:

- Tax invoices: 222 active.
- Recycled invoices: 3.
- Active Bills of Supply: 0.
- Sales Bills: 0.
- Customers: 33.
- Ledger entries: 9.
- Ledger parties: 7.
- Settings: 7 key/value entries.

These are current cloud counts, not proof of a complete restore against an original backup. No original backup was compared. Administrator read access does not establish that Google sign-in and client-rule authorization work on a particular phone. Device checks and Apps Script PDF connectivity remain separate and unverified.

No restore, deletion, deployment, billing change or production write was performed. The APK does not need rebuilding for this CLI login or read-only verification.
