# LedgerLoop 4.87 — build 116

Corrective update for the reported immediate close after installing 4.86. The exact exception on the user's reported Android 17 phone has not been captured. These changes address startup failure paths reproduced in native tests and provide readable diagnostics for other Activity initialization failures.

- Replaces startup OS-broadcast registration with private in-process sync notifications.
- Removes eager WorkManager initialization from the startup provider. LedgerLoopApplication provides configuration on demand, including when Android restarts a system job before the Activity opens.
- Runs guarded scheduling on the executor, with initialization/OS-scheduling exception handling. Pending records remain saved if background scheduling is unavailable.
- An unexpected Activity initialization error shows Copy error details with app/Android/API versions and the stack. Nothing is sent automatically and no data is reset.
- All 4.86 UI/bridge/record-engine/RPC assets are byte-identical, preserving its offline invoices, PDFs/JPGs, Excel and phone backups.

Validation: 57 native tests and lintDebug pass (zero errors,22 retained warnings). Launch/scheduling/diagnostic tests exercise APIs28/35 under Robolectric and assert the real appReady state for normal launch. Forced scheduling failure preserves pending records. The diagnostic screen/copy and on-demand provider contract are tested separately. This is not physical Android17 verification. Required source/module/router47/bridge9/engine checks pass; prior43 JS/browser suites remain applicable because their packaged assets are byte-equivalent.

An initial corrective assembly was not released; after adding the on-demand Application provider, final shrinking/lint/assembly passed in1m47s. Final signed APK verifies original certificate SHA1 C2:A3:07:E9:4B:B5:A4:A3:D5:02:F5:DF:70:ED:91:0F:1A:4E:C9:16, v2/v3,16KB alignment, package/version/min26/target35, exact bundled assets/resources and unchanged unsigned ZIP entries. The final APK manifest uses LedgerLoopApplication, removes only eager WorkManager initialization and retains Firebase/ProfileInstaller providers. Its R8 mapping is archived outside Git under the release folder.

Artifact: outputs/releases/4.87/LedgerLoop-4.87-build116.apk —8,455,620bytes.
SHA256: e3d44f0336c5a2bb4d8cd56bc1097771804caaa23feb046931931c67919c4b39.

Download: https://drive.google.com/file/d/1ubnAoXTCQpdMy-4ie2ZVwq6TLmPulU6y/view?usp=drivesdk

Drive upload/readback verified name/MIME/size/original parent/URL. Install as an update over 4.86 with app storage intact. No phone installation, real-record/backup changes, server/rules/billing action or old-APK deletion performed. Phone confirmation remains necessary.
