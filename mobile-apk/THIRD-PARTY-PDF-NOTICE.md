# PDF link annotations

The Android app uses `com.tom-roush:pdfbox-android:2.0.27.0` to add clickable photo-link annotations to the locally generated statement PDF. It is the Android port of Apache PDFBox, distributed under Apache License 2.0. The dependency and its assets are bundled by Gradle; no remote PDF processing service is used.

- Android port source: https://github.com/TomRoush/PdfBox-Android
- Apache PDFBox notices and license: https://pdfbox.apache.org/2.0/faq.html#license
- Apache License 2.0: https://www.apache.org/licenses/LICENSE-2.0

The report retains its fixed export typography. URI actions open separately shared Drive photo copies; the PDF contains no authentication credentials.
