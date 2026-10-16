# LedgerLoop cloud development setup

The private repository contains source and handover context. It does not itself create or publish a Codex cloud environment. A published environment must be selected in Codex before a task can run independently of the local PC.

## Environment configuration

- Name: LedgerLoop
- Repository: DattaSai94/LedgerLoop only; default branch main.
- Access: personal/private. Do not share with a workspace or publish the repository.
- Tools: Node.js 24, Git, JDK 17; Android SDK Platform 36, Build Tools 36.0.0 and platform tools. Use the committed Gradle wrapper.
- Configure JAVA_HOME and ANDROID_HOME for the actual Linux installation paths. Do not carry Windows SDK paths into the cloud.
- Git must treat mobile-apk/gradlew as executable (or invoke it using bash).
- Required dependency destinations include Google's Android/Maven servers, Maven Central, Gradle distribution servers and GitHub. Provision build dependencies without granting production Firebase or Drive access.
- No production credentials are required to run the synthetic tests. google-services.json contains public Android client configuration, not an administrator credential.

## Prompt for the environment setup conversation

Prepare this private LedgerLoop Android project for Codex Cloud. Read AGENTS.md and HANDOVER.md. Install Node.js 24, JDK 17, Android SDK Platform 36, Build Tools 36.0.0 and platform tools. Configure Linux JAVA_HOME and ANDROID_HOME. Use the Gradle wrapper. Run node mobile-apk/scripts/test-mobile-api-router.cjs, node mobile-apk/scripts/test-mobile-bridge.cjs, node mobile-apk/scripts/test-firestore-engine.cjs, and the source syntax checks. Compile the Java source from mobile-apk with bash gradlew :app:compileDebugJavaWithJavac. Use synthetic data only. Do not deploy, enable billing, access business records, create a replacement signing identity, or claim a production-ready APK. Record exact tool versions and passing/failing checks. Save the reusable setup so I can review and publish it. Keep access personal/private.

## Activate and use

In Codex on web or desktop, choose Work in > Cloud > Select environment > Create environment. Select this repository and enter the setup prompt above. Resolve required GitHub access. Review the setup report, save and select Publish. Only Environment published confirms it is ready. Start the LedgerLoop task from that environment and reopen that same cloud task on another device to preserve its cloud conversation context. This older local chat is not automatically migrated.

The original APK signing key must remain outside GitHub. Supply it only through an appropriate private secret mechanism when signing is necessary, and verify the certificate before making an installable update. Builds without the original key are test builds and cannot update existing installations. Firebase/Apps Script deployment credentials are separate and should be supplied only for an explicitly requested deployment.

Cloud environment availability and usage depend on the ChatGPT account/workspace. Preparing these source files does not enable paid Firebase services or guarantee unlimited cloud development time.
