import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// La clé de signature reste hors du dépôt (keystore/, ignoré par git).
val signing = Properties().apply { rootProject.file("keystore/keystore.properties").takeIf { it.exists() }?.inputStream()?.use { load(it) } }

android {
    namespace = "fr.koda.balades"
    compileSdk = 34
    defaultConfig {
        applicationId = "fr.koda.balades"
        minSdk = 26
        targetSdk = 34
        versionCode = 1
        versionName = "1.0"
    }
    signingConfigs {
        create("release") {
            if (signing.isNotEmpty()) {
                storeFile = rootProject.file("keystore/koda.jks")
                storePassword = signing.getProperty("password")
                keyAlias = "koda"
                keyPassword = signing.getProperty("password")
            }
        }
    }
    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName(if (signing.isNotEmpty()) "release" else "debug")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    lint { abortOnError = false; checkReleaseBuilds = false }
}

dependencies {
    implementation("com.google.android.gms:play-services-location:21.3.0")
}
