# Mobile OAuth and API setup

This is the API-only Apps Script source for the Android app. Its GET handler returns a small JSON health response; the existing live web app remains separate and unchanged. The API deployment must run as the app owner and accept requests from anyone at the transport layer because Android sends a Google ID token in each HTTPS POST. doPost verifies the Google ID-token signature against Google's cached JWKS keys, checks audience, issuer, expiry, verified email and the single-account allowlist, then dispatches an explicit RPC allowlist. Delete, recycle-bin listing, restore, permanent delete and saved-PDF retrieval are included. The API methods in this workspace do not become live until the separate Apps Script project is updated and redeployed.

The dedicated Google Cloud project is Account Management Mobile API, project ID singular-server-510919-j6. It was created without enabling a billing account or starting the free trial.

The separate Apps Script project has Script ID 1DbumftbEOnjxlJITRoxRHc2eOEQI-A7tA7gcb2WjQYVXnByxS0QjdrYd. Its active API deployment is Version 48 (30 October 2026). It adds verified, separately shared statement-photo copies to the preserved version47 base. Backup rotation and other newer source-only API changes remain undeployed; see deployment-records/apps-script-v48/README.md. Prior Bill of Supply PDF repair and layout behavior is retained. The script properties are MOBILE_WEB_CLIENT_ID and MOBILE_ALLOWED_EMAIL.

OAuth is configured in testing mode for dattusamudrala@gmail.com. The Web client ID used as the ID-token audience is 674609073282-tk3smdgl6cei2m9l2kkbo2guvute0bda.apps.googleusercontent.com. The Android client ID is 674609073282-deqm6p91pri2sogt6h3nkglkvtqosuui.apps.googleusercontent.com, registered for package com.svstraders.mobileinvoice and the workspace debug SHA-1 below. No OAuth client secret is used by or included in the Android app.

## Deployment details

The active deployment runs as the owner and has transport access set to Anyone, as required for native Android HTTPS requests. The API checks the ID token's audience, issuer, verified email and expiry, and only allows dattusamudrala@gmail.com. This is an allowlist for this single-user app, not a general public API. The endpoint is stored in mobile-apk/gradle.properties as mobileApiUrl.

## Android configuration

Set google_server_client_id in app/src/main/res/values/strings.xml to the same Web client ID. The endpoint is already configured in gradle.properties. Compile with these PowerShell commands from the mobile-apk folder:

$env:JAVA_HOME = (Get-ChildItem .\tools\jdk17 -Directory | Select-Object -First 1).FullName
$env:ANDROID_HOME = (Resolve-Path .\tools\android-sdk).Path
$env:Path = "$env:JAVA_HOME\bin;$env:Path"
.\gradlew.bat :app:compileDebugJavaWithJavac

This compile task does not assemble an APK.

## OAuth clients

In Google Cloud Console, create an OAuth consent screen and add the allowed Google account as a test user. Create:
- A Web application OAuth client. The Android Credential Manager requests an ID token whose audience is this client ID; the API verifies that audience.
- An Android OAuth client for package com.svstraders.mobileinvoice using the signing certificate SHA-1 of the build being tested.

Debug signing SHA-1 for this workspace:
C2:A3:07:E9:4B:B5:A4:A3:D5:02:F5:DF:70:ED:91:0F:1A:4E:C9:16

For a release APK, register its release signing SHA-1 separately. Do not put private keys or client secrets into the APK; the Web client ID is a public identifier, not a secret.

The local API router tests cover signature validation, account claims, invoice PDF retrieval, backup listing, restore preview and restore routes, and rejection of unknown methods. A signed-in Android restore round-trip still needs verification on a connected phone.


Verified account workspaces: the primary MOBILE_ALLOWED_EMAIL retains the original sheet and acts as administrator. Other verified accounts use separate private folders, spreadsheets and settings stored in the deployment owner's Drive. Account > Admin lists verified app sign-ins and supports Allow/Block. Blocking denies subsequent backend requests without deleting records or remotely wiping device caches. Other-account clients require workspaceVersion 1 (APK 4.54 or newer).
