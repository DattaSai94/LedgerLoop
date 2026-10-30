# Activate verified complete-backup rotation

The APK stores account records in Firestore, while complete Drive spreadsheet backups run through the existing Apps Script API. The new rotation code is in `mobile-apk/api/Code.gs`, mirrored to `outputs/Code.gs`. It is not live until that API is updated. The original owner signed in for the30October2026 statement-photo update (server version48). Backup rotation remains undeployed. Check the current session before a separately authorized update; see deployment-records/apps-script-v48/README.md.

Use the original deployment account and existing script ID `1DbumftbEOnjxlJITRoxRHc2eOEQI-A7tA7gcb2WjQYVXnByxS0QjdrYd`. Preserve the existing deployment ID/URL in `mobile-apk/gradle.properties`, script properties, authentication allowlist and sharing settings.

1. Authenticate the original account with Apps Script/clasp on the original computer.
2. Fetch the current live script to a separate private backup first. Compare it with this source and preserve any newer live changes before updating; do not overwrite newer code blindly.
3. Apply the reviewed API source and update the existing deployment, keeping its URL unchanged. Do not create a replacement deployment or relax authentication.
4. Create a synthetic complete backup in a test account/workspace first and confirm the new copy is verified before old owned backup spreadsheets move to Drive Trash.

Rotation serializes backups, verifies all five record tables plus settings by readback, retains the new file and source, and only trashes older app-generated spreadsheet backups matching the current tenant folder, source name/ID and backup metadata. Unrelated files, manual copies and foreign-source backups are skipped. Source Spreadsheet ID metadata must match exactly; older copies without that ownership metadata are retained, even when their names match. Failed verification keeps all previous backups. Cleanup errors are reported without deleting the new backup. Receipt/photo files and live Firestore records are untouched. Drive Trash provides recovery; permanent deletion is not used.

No production API deployment or real-backup cleanup has been performed in this task. Do not claim rotation is active based on installing the APK alone.
