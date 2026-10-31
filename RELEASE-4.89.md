# LedgerLoop 4.89 — build 118

User-requested rollback of the offline changes introduced in4.86 and the subsequent startup/crash patches. All active application source matches pre-offline4.85 (f0a0909), except version4.89/build118 so this APK can update installed4.88 with the original signing identity. Earlier features, compact reports and deployed server48 photo-link support remain at4.85 behavior. Offline work is preserved on remote branch archive/yesterday-offline-update at63e49e27dec1d7b3fcef284bc8becf16bc208469.

Checks before packaging:18 native tests pass; native lint0 errors/18 warnings; required source/style/router47/bridge9/engine/RPC43 checks pass. The first packaging attempt was interrupted by workspace disconnection; resumed assembly completed in1m37s. Original certificate SHA1 C2:A3:07:E9:4B:B5:A4:A3:D5:02:F5:DF:70:ED:91:0F:1A:4E:C9:16, v2/v3 signatures,16KB alignment, package/version/min26/target35, PDF resources, packaged source and unchanged unsigned ZIP entries all verified. All120 bundled application assets match4.85 byte-exact (generated ART profiles excluded). Offline-only native classes are absent from final mapping, and the manifest has the original Application/providers without WorkManager. Final mapping archived outside Git. No physical Android17/sign-in success has been established for the rebuilt rollback APK.

Install as an update. Do not uninstall or clear app data. Existing offline SQLite/outbox files are not deleted, but the restored4.85 code does not process that offline queue; any unsynced entries need preserving for later recovery. No phone records, cloud records, backups, server deployment, rules, billing or existing Drive APKs were changed by this source rollback/build.


Artifact: outputs/releases/4.89/LedgerLoop-4.89-build118.apk —8,360,679bytes.
SHA256:c0a675f0ef74a6a2309346dcd88319117d3a968f0a31f66545ccdea2f36f5a6f.

Download: https://drive.google.com/file/d/1EE0y0yP-BbbFYafmm8dUUDeOXLMnMh0_/view?usp=drivesdk

Drive upload/readback verified name, APK MIME, size, original parent and URL. Sharing unchanged. The offline archive branch and earlier APKs remain retained. User phone installation/sign-in acceptance remains unverified.
