// The Android host. zero-native's runtime and plugins come from Maven Central as io.github.zero-native:<name>, at the
// same version as the @zeronative/* packages in package.json (app/build.gradle.kts names it).
pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "chat"


include(":app")
// A plugin of the app's own (docs/plugins.md):
// include(":plugin-mine")
// project(":plugin-mine").projectDir = file("../plugins/mine/android")
