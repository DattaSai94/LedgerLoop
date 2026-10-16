# Security review — 4.55

Verified Firebase UID owns each financial table. Signed-in verified email is required; enabled user profiles are mandatory. Cross-account access is denied. Only the verified enabled administrator can list users or change another user's access. Users cannot enable themselves, change immutable identifiers or remove profiles. Apps Script independently verifies tokens and binds existing Drive workspaces to UID.

Table revisions protect concurrent atomic changes. Fragment sizes, counts, allowed table names, ownership, timestamps and revision increments are bounded in rules. Default-deny protects migration staging. Drive files remain private and attachment retrieval checks account folder ancestry. Export text is escaped to prevent spreadsheet formula interpretation. Sign-out separates local account caches; native operations are gated to the verified UID.

37 emulator cases passed, including unauthenticated and unverified denial, cross-account reads/writes, privilege escalation, disabled users, invalid revisions, fragment access and profile restrictions. These checks do not prove every possible attack is impossible.

Residual limits: financial rows are serialized JSON arrays; rules validate their envelopes, not every accounting field. The application validates ordinary financial operations, but an authenticated owner could intentionally corrupt their own rows with a custom client. Administrator credentials must remain protected. Blocking prevents cloud access but cannot erase data already downloaded onto a device. Device sign-in and cached/offline behavior require physical-phone verification. This release does not use paid Cloud Storage or Functions.
