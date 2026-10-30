# WebView calls these methods by reflection through the JavaScript interface.
-keep class com.svstraders.mobileinvoice.MainActivity$MobileBridge {
    @android.webkit.JavascriptInterface <methods>;
}

# PDFBox JPEG 2000 support is optional. Statement link annotation reads only
# locally generated Canvas PDFs and never decodes/encodes JPX image streams.
-dontwarn com.gemalto.jp2.JP2Decoder
-dontwarn com.gemalto.jp2.JP2Encoder
