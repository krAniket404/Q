# CentiQ Security & Obfuscation ProGuard Rules

# React Native Core
-keep class com.facebook.react.** { *; }
-keep class com.facebook.hermes.** { *; }

# Android Biometrics & Cryptography
-keep class androidx.biometric.** { *; }
-keep class javax.crypto.** { *; }
-keep class java.security.** { *; }

# Firebase & Google Services
-keep class com.google.firebase.** { *; }

# Keep Custom Native Modules
-keep class com.centiq.** { *; }

# Suppress warnings
-dontwarn javax.annotation.**

# Methods JavaScript calls on the native modules, and the modules themselves, are looked up by name at run time
-keepclassmembers class * { @com.facebook.react.bridge.ReactMethod *; }
-keep class * extends com.facebook.react.bridge.ReactContextBaseJavaModule { *; }
-keep class * implements com.facebook.react.ReactPackage { *; }
-keep @com.facebook.proguard.annotations.DoNotStrip class *
-keepclassmembers class * { @com.facebook.proguard.annotations.DoNotStrip *; }

# Hermes and the JS engine bridges
-keep class com.facebook.jni.** { *; }
-dontwarn com.facebook.react.**
-dontwarn okhttp3.**
-dontwarn okio.**
