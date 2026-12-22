import java.io.File
import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    id("com.android.application")
}

base {
    archivesName.set("MyArchive")
}

android {
    namespace = "com.moments.journal"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.moments.journal"
        minSdk = 24
        targetSdk = 35
        versionCode = 9
        versionName = "1.8"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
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
}

androidComponents {
    onVariants { variant ->
        val cap = variant.name.replaceFirstChar { it.uppercase() }
        val apkDirProvider = layout.buildDirectory.dir("outputs/apk/${variant.name}")
        tasks.matching { it.name == "assemble$cap" }.configureEach {
            doLast {
                val apkDir = apkDirProvider.get().asFile
                if (!apkDir.exists()) return@doLast
                val targetName =
                    if (variant.name == "debug") "MyArchive.apk" else "MyArchive-${variant.name}.apk"
                val targetFile = File(apkDir, targetName)
                val sourceApk = apkDir
                    .listFiles { f -> f.isFile && f.extension == "apk" && f.name != targetName }
                    ?.maxByOrNull { it.lastModified() }
                if (sourceApk != null && sourceApk.length() > 0L) {
                    val oldName = sourceApk.name
                    sourceApk.copyTo(targetFile, overwrite = true)
                    if (targetFile.exists() && targetFile.length() == sourceApk.length()) {
                        sourceApk.delete()
                        val metaFile = File(apkDir, "output-metadata.json")
                        if (metaFile.exists()) {
                            val updated = metaFile.readText().replace("\"$oldName\"", "\"$targetName\"")
                            metaFile.writeText(updated)
                        }
                    }
                }
                if (targetFile.exists()) {
                    println("MyArchive APK ready: ${targetFile.absolutePath}")
                }
            }
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget = JvmTarget.JVM_17
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.webkit:webkit:1.12.1")
}
