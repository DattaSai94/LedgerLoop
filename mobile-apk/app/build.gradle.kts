plugins {
    id("com.android.application")
    id("com.google.gms.google-services")
}

android {
    namespace = "com.svstraders.mobileinvoice"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.svstraders.mobileinvoice"
        minSdk = 26
        targetSdk = 35
        versionCode = 140
        versionName = "4.99.12"
        val mobileApiUrl = providers.gradleProperty("mobileApiUrl").orElse("").get()
        buildConfigField("String", "API_URL", "\"$mobileApiUrl\"")
    }

    buildTypes {
        getByName("release") {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    testOptions { unitTests.isIncludeAndroidResources = true }

    buildFeatures {
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    testImplementation("org.robolectric:robolectric:4.16")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.mockito:mockito-core:5.20.0")
    testImplementation("org.json:json:20240303")
    implementation(platform("com.google.firebase:firebase-bom:35.0.0"))
    implementation("com.google.firebase:firebase-auth")
    implementation("com.google.firebase:firebase-firestore")
    implementation("com.tom-roush:pdfbox-android:2.0.27.0")
    implementation("androidx.work:work-runtime:2.10.0")
    implementation("androidx.core:core:1.13.1")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("androidx.credentials:credentials:1.6.0")
    implementation("androidx.credentials:credentials-play-services-auth:1.6.0")
    implementation("com.google.android.libraries.identity.googleid:googleid:1.2.1")
}

val syncMobileWebApp by tasks.registering(Copy::class) {
    val sourceHtml = rootProject.projectDir.parentFile.resolve("outputs/Index.deploy.html")
    val bridgeJs = projectDir.resolve("src/main/assets/mobile-bridge.js")
    inputs.file(sourceHtml)
    inputs.file(bridgeJs)
    outputs.file(projectDir.resolve("src/main/assets/Index.html"))
    from(sourceHtml)
    into(projectDir.resolve("src/main/assets"))
    rename { "Index.html" }
    filteringCharset = "UTF-8"
    filter { line -> line }
    doLast {
        val destination = projectDir.resolve("src/main/assets/Index.html")
        val html = destination.readText()
        val bridgeTag = "<script src=\"mobile-bridge.js\"></script><script src=\"firestore-engine.js\"></script><script src=\"firestore-rpc.js\"></script>"
        if (!html.contains(bridgeTag)) {
            destination.writeText(html.replaceFirst("<head>", "<head>\n$bridgeTag"))
        }
    }
}

tasks.named("preBuild").configure { dependsOn(syncMobileWebApp) }





