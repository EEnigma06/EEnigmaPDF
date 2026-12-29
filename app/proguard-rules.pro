# ==============================================================================
# Reglas ProGuard / R8 para compilación Release de EEnigmaPDF v3
# Garantiza que el puente JS <-> Kotlin, el ADN forense y ML Kit OCR
# funcionen al 100% con optimización y reducción de código activas.
# ==============================================================================

# 1. Atributos necesarios para anotaciones, genéricos y puente WebView
-keepattributes *Annotation*,*JavascriptInterface*,Signature,InnerClasses,EnclosingMethod

# 2. Preservar completamente el puente JavaScript <-> Kotlin (EEnigmaBridge)
-keep class com.eenigma06.eenigmapdf.MainActivity$EEnigmaBridge {
    *;
}
-keepclassmembers class com.eenigma06.eenigmapdf.MainActivity$EEnigmaBridge {
    @android.webkit.JavascriptInterface <methods>;
}

# 3. Preservar el sello forense y metadatos de autoría en MainActivity
-keepclassmembers class com.eenigma06.eenigmapdf.MainActivity$Companion {
    private static final int[] CORE_SEAL_TABLE;
    private java.lang.String decodeCoreSeal();
}
-keep class com.eenigma06.eenigmapdf.BuildConfig {
    *;
}

# 4. Preservar clases de WebView / WebKit y callbacks
-keepclassmembers class * extends android.webkit.WebViewClient {
    public void *(android.webkit.WebView, java.lang.String, android.graphics.Bitmap);
    public boolean *(android.webkit.WebView, android.webkit.WebResourceRequest);
    public android.webkit.WebResourceResponse *(android.webkit.WebView, android.webkit.WebResourceRequest);
}
-keepclassmembers class * extends android.webkit.WebChromeClient {
    public boolean *(android.webkit.WebView, android.webkit.ValueCallback, android.webkit.WebChromeClient$FileChooserParams);
}

# 5. Evitar advertencias falsas en dependencias de ML Kit OCR (no usadas en offline)
-dontwarn com.google.mlkit.**
-dontwarn com.google.android.gms.**
-dontwarn org.checkerframework.**
-keep class com.google.mlkit.vision.text.** { *; }
