# WebView calls these methods by reflection through the JavaScript interface.
-keep class com.svstraders.mobileinvoice.MainActivity$MobileBridge {
    @android.webkit.JavascriptInterface <methods>;
}
