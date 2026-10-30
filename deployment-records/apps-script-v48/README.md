# Apps Script version 48 — immutable deployment snapshot

Deployed30 October2026 using the original owner account and existing API deployment. `Code.gs` and `appsscript.json` are the byte-exact readback of the uploaded project. `deployment.json` records source hashes, script/deployment IDs and verification. No credential or business record data is stored here.

This is a deployment snapshot, not an additional source directory to include in clasp uploads. Authoritative ongoing development remains `mobile-apk/api/Code.gs` mirrored to `outputs/Code.gs`.

The live server remains based on version47 with only the two statement-photo-sharing methods, authenticated router entries and a health capability marker added. Other pending source features, including backup rotation and later accounting changes, were deliberately not deployed by this task. Preserve those newer local changes during future updates; do not replace the authoritative source with this older snapshot.

Verified: existing API deployment is version48, manifest unchanged (owner execution/transport access preserved), source readback byte-exact, live GET returns statementPhotoLinksVersion1 and an unauthenticated sharing POST is rejected. Three photo-helper synthetic tests passed against the exact deployed source. All required local router/bridge/engine checks passed after updating the health-response assertion.

Not measured: anonymous opening of a real shared bill photo, native-device PDF clicks or WhatsApp delivery. Apps Script Execution API is unavailable for direct CLI function execution (NOT_FOUND), so no live synthetic photo/copy was created. New Android UI/links require a separately approved APK update; installed4.84 is unchanged.

Rollback: redeploy existing deployment ID from deployment.json at version47. No new web-app URL/deployment was created. Original backup is also retained privately under ignored `tmp/server-deploy-20261030/live-backup/`.
