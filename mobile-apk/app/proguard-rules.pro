# WebView calls these methods by reflection through the JavaScript interface.
-keep class com.svstraders.mobileinvoice.MainActivity$MobileBridge {
    @android.webkit.JavascriptInterface <methods>;
}

# PDFBox JPEG 2000 support is optional. Statement link annotation reads only
# locally generated Canvas PDFs and never decodes/encodes JPX image streams.
-dontwarn com.gemalto.jp2.JP2Decoder
-dontwarn com.gemalto.jp2.JP2Encoder

# Room loads this generated WorkManager database with getDeclaredConstructor().
# R8 full mode must retain the no-argument constructor as well as the class.
-keep class androidx.work.impl.WorkDatabase_Impl {
    public <init>();
}
