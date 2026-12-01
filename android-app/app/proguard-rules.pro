# Keep Kotlinx Serialization classes for plugin manifest & ViewResult JSON contracts
-keepattributes *Annotation*, InnerClasses
-dontnote kotlinx.serialization.AnnotationsKt
-keepclassmembers class kotlinx.serialization.json.** {
    *** Companion;
}
-keepclasseswithmembers class kotlinx.serialization.json.** {
    kotlinx.serialization.KSerializer serializer(...);
}
-keep class com.droid.gbooklauncher.plugin.** { *; }
-keep class com.dokar.quickjs.** { *; }
