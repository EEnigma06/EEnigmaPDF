# Preservar el puente JavaScript ↔ Kotlin (huevos de pascua incluidos)
-keepattributes *JavascriptInterface*
-keepclassmembers class com.eenigma06.eenigmapdf.MainActivity$EEnigmaBridge {
    @android.webkit.JavascriptInterface <methods>;
}