# Keep JavascriptInterface methods
-keepclassmembers class com.moments.journal.MainActivity$AndroidBridge {
    @android.webkit.JavascriptInterface <methods>;
}
