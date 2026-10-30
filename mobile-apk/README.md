# LedgerLoop for Android

The Android shell displays a bundled copy of outputs/Index.deploy.html in a local WebView, so navigation stays inside the app and it does not display the Apps Script banner. Google sign-in uses Android Credential Manager; financial records use native Firebase Firestore; Drive files and PDF/export services use a separate, token-verified Apps Script API. The existing live web app remains unchanged.

The launcher name is LedgerLoop. The package is com.svstraders.mobileinvoice. OAuth client IDs and the debug signing SHA-1 are listed in api/README.md. The OAuth consent screen is in testing mode and the configured Google account is its test user.

## Current setup status

- The Android and Web OAuth clients have been created in Cloud project singular-server-510919-j6.
- The Web client ID is configured in app/src/main/res/values/strings.xml.
- The token-verified API source is in api/Code.gs.
- The standalone Apps Script API is deployed as Version48 (30 October2026), preserving backup listing/restore behavior and adding statement-photo sharing. Other newer API source changes remain undeployed; see deployment-records/apps-script-v48/README.md.
Private operational/business details omitted from source recovery notes.

## Current build

- App name: LedgerLoop
- Current workspace version: 4.55 (versionCode 84)
- Current installable debug APK: `../outputs/LedgerLoop-4.55.apk`
- The APK uses the same Android debug signing certificate as the earlier 1.9 APK, so it can be installed as an update without uninstalling and clearing local app data.
- Device sign-in and an on-device restore round-trip still need a connected Android phone; none was attached during this build.
- Release builds enable R8 code shrinking and resource shrinking. The WebView JavaScript bridge is kept for reflective calls.

## Compile check

Compile the Java source without assembling an APK:

```powershell
$env:JAVA_HOME = (Get-ChildItem .\tools\jdk17 -Directory | Select-Object -First 1).FullName
$env:ANDROID_HOME = (Resolve-Path .\tools\android-sdk).Path
$env:Path = "$env:JAVA_HOME\bin;$env:Path"
.\gradlew.bat :app:compileDebugJavaWithJavac
```

To rebuild the APK, assemble using the configured endpoint:

```powershell
.\gradlew.bat assembleDebug
```

The APK will be written to app/build/outputs/apk/debug/app-debug.apk. For a release APK, register that signing key's SHA-1 as another Android OAuth client.

## Security protections

- The mobile API verifies Google ID tokens, including audience, issuer, verified email and expiry, and permits only the configured account through an explicit RPC allowlist.
- The Android app encrypts its cached ID token with Android Keystore; Android app-data backup is disabled.
- Cleartext network traffic is disabled. WebView Safe Browsing is enabled, automatic JavaScript popups are disabled, and navigation is restricted to the local bundled app or secure HTTPS links opened outside the app.
- Excel and PDF sharing uses Android's document/share intents and a non-exported FileProvider.
- Invoice deletes move records to the in-app Recycle Bin; restores retain the original invoice number and PDF. Deleted invoice numbers remain reserved by the sequence logic.
- Invoice preview and print fetch the PDF through the authenticated API, then open or print it locally; they do not open Google Drive links. Sharing sends the PDF attachment through Android's share sheet.
- PDF and Excel exports save directly into Downloads rather than opening a document-provider account picker.
- Contact import requests contacts access only after the user taps Choose from phone contacts. It reads the selected contact and optional photo; the compressed photo is stored in the account-backed Customers or Ledger Parties sheet and is returned on later sync.
- If a navigation transition leaves the app with no visible content page, it recovers to Home, including when returning from an external PDF viewer.

This is a single-account debug build, not a production Play Store release. Keep the Apps Script allowlist limited to your account and use a release signing key for public distribution.

