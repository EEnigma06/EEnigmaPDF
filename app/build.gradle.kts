import java.io.FileInputStream
import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Cargar configuración privada de firma Release (archivo local ignorado por Git)
val keystorePropsFile = rootProject.file("keystore.properties")
val keystoreProps = Properties()
val hasReleaseKeystore = keystorePropsFile.exists()
if (hasReleaseKeystore) {
    FileInputStream(keystorePropsFile).use { keystoreProps.load(it) }
}

android {
    namespace = "com.eenigma06.eenigmapdf"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.eenigma06.eenigmapdf"
        minSdk = 26
        targetSdk = 36
        versionCode = 300          // Lanzamiento oficial v3.0.0 · Release
        versionName = "3.0.1"

        // ── Colofón digital: la firma del artesano cifrada en el binario ──
        buildConfigField("String", "AUTHOR", "\"Edwin Eduardo Platas Gómez\"")
        buildConfigField("String", "ALIAS", "\"EEnigma06\"")
        buildConfigField("int",    "COLOFON_SEAL", "105")   // 1+0+5 = 6 · sello del nombre completo
        buildConfigField("String", "DONATION_URL", "\"https://paypal.me/EEnigmaCeroseis\"")
    }

    signingConfigs {
        if (hasReleaseKeystore) {
            create("release") {
                val sf = keystoreProps.getProperty("storeFile")
                if (!sf.isNullOrBlank()) {
                    storeFile = file(sf)
                }
                storePassword = keystoreProps.getProperty("storePassword")
                keyAlias = keystoreProps.getProperty("keyAlias")
                keyPassword = keystoreProps.getProperty("keyPassword")
                enableV1Signing = true
                enableV2Signing = true
                enableV3Signing = true
            }
        }
    }

    buildTypes {
        debug {
            isMinifyEnabled = false
        }
        release {
            isDebuggable = false
            isMinifyEnabled = true
            isShrinkResources = true
            if (hasReleaseKeystore) {
                signingConfig = signingConfigs.getByName("release")
            }
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    buildFeatures { buildConfig = true }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.android.material:material:1.12.0")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("androidx.core:core-splashscreen:1.0.1")
    implementation("com.google.mlkit:text-recognition:16.0.1")
}
