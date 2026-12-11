plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.aiartist.hub"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.aiartist.hub"
        minSdk = 26
        targetSdk = 35
        versionCode = 5
        versionName = "1.4"
    }

    signingConfigs {
        create("hub") {
            storeFile = file("hub.keystore")
            storePassword = "hubhub2026"
            keyAlias = "hub"
            keyPassword = "hubhub2026"
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("hub")
        }
        debug {
            signingConfig = signingConfigs.getByName("hub")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
    lint {
        abortOnError = false
        checkReleaseBuilds = false
    }
    androidResources {
        noCompress += listOf("jpg", "woff2")
    }
}

dependencies {
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("androidx.core:core:1.13.1")
}
