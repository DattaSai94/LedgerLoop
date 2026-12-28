package com.svstraders.mobileinvoice;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.content.Intent;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.ActivityNotFoundException;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.provider.ContactsContract;
import android.provider.MediaStore;
import android.print.PageRange;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintDocumentInfo;
import android.print.PrintManager;
import android.view.Gravity;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.JsResult;
import android.widget.FrameLayout;
import android.widget.ProgressBar;
import android.widget.Toast;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.credentials.ClearCredentialStateRequest;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.ClearCredentialException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.webkit.WebViewAssetLoader;
import androidx.core.content.FileProvider;
import androidx.core.graphics.Insets;
import androidx.core.view.WindowCompat;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;

import com.google.android.libraries.identity.googleid.GetGoogleIdOption;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.GoogleAuthProvider;
import com.google.firebase.auth.FirebaseUser;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import java.util.Locale;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collections;
import android.util.Base64;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class MainActivity extends Activity {
    private static final int FILE_CHOOSER_REQUEST = 4101;
    private static final int STORAGE_PERMISSION_REQUEST = 4102;
    private static final int PDF_SAVE_REQUEST = 4103;
    private static final int EXCEL_SAVE_REQUEST = 4104;
    private static final int CONTACT_PICK_REQUEST = 4105;
    private static final int CONTACT_PERMISSION_REQUEST = 4106;
    private static final int LOCAL_SAVE_PERMISSION_REQUEST = 4107;
    private static final String ASSET_HOST = "appassets.androidplatform.net";
    private volatile String verifiedFirestoreUid = "";
    private volatile int accountGeneration = 0;
    private static final String AUTH_CHECK_CALLBACK = "__MOBILE_AUTH_CHECK__";
    // Keep these stable across app updates so an existing encrypted session survives.
    private static final String AUTH_KEY_ALIAS = "BillingManagementSessionKey";
    private static final String AUTH_PREFS = "billing_management_session";
    private WebView webView;
    private AppLockController appLock;
    private ProgressBar progressBar;
    private ValueCallback<Uri[]> fileChooserCallback;
    private Uri pendingCameraUri;
    private String pendingDownloadUrl;
    private String pendingDownloadName;
    private String pendingDownloadMime;
    private volatile String idToken;
    private final Object authLock = new Object();
    private final ArrayDeque<PendingServerCall> callsWaitingForSignIn = new ArrayDeque<>();
    private final ArrayList<com.google.firebase.firestore.ListenerRegistration> firestoreListeners = new ArrayList<>();
    private String firestoreWatchUid = "";
    private final ArrayDeque<PendingServerCall> firestoreWaitingForSignIn = new ArrayDeque<>();
    private boolean signInInProgress;
    private boolean interactiveSignInRequested;
    private boolean silentSessionRefreshInProgress;
    private byte[] pendingPdfBytes;
    private byte[] pendingExcelBytes;
    private String pendingExcelName;
    private byte[] pendingLocalSaveBytes;
    private String pendingLocalSaveName;
    private CredentialManager credentialManager;
    private FirebaseAuth firebaseAuth;
    private ExecutorService networkExecutor;
    private WebViewAssetLoader assetLoader;

    private static final class PendingServerCall {
        final String callbackId;
        final String method;
        final String argsJson;
        PendingServerCall(String callbackId, String method, String argsJson) {
            this.callbackId = callbackId;
            this.method = method;
            this.argsJson = argsJson;
        }
    }

    private boolean appReady;
    private android.net.ConnectivityManager.NetworkCallback syncNetworkCallback;
    private volatile boolean syncNetworkValidated;
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        String previousCrash=StartupDiagnostics.read(this);
        if(!previousCrash.isEmpty()){showStartupProblem(new IllegalStateException("Previous app failure:\n"+previousCrash));return;}
        try{createApp();appReady=true;}catch(RuntimeException|LinkageError error){showStartupProblem(error);}
    }

    private void showStartupProblem(Throwable error){ showStartupProblem(error, "LedgerLoop could not start.\n\nYour saved records are kept. Copy the error details to help identify the problem."); }

    private void showStartupProblem(Throwable error, String explanation){
        android.util.Log.e("LedgerLoopStartup","App initialization failed. Saved records are retained.",error);
        android.widget.LinearLayout layout=new android.widget.LinearLayout(this);layout.setOrientation(android.widget.LinearLayout.VERTICAL);layout.setPadding(dp(24),dp(40),dp(24),dp(24));layout.setBackgroundColor(0xFFF4F7FB);
        android.widget.TextView message=new android.widget.TextView(this);message.setText(explanation);message.setTextColor(0xFF17202A);message.setTextSize(18);layout.addView(message);
        android.widget.Button copy=new android.widget.Button(this);copy.setText("Copy error details");copy.setOnClickListener(view->{java.io.StringWriter trace=new java.io.StringWriter();error.printStackTrace(new java.io.PrintWriter(trace));String details="LedgerLoop "+BuildConfig.VERSION_NAME+" | Android "+Build.VERSION.RELEASE+" | API "+Build.VERSION.SDK_INT+"\n"+trace;android.content.ClipboardManager clipboard=(android.content.ClipboardManager)getSystemService(CLIPBOARD_SERVICE);if(clipboard!=null){clipboard.setPrimaryClip(android.content.ClipData.newPlainText("LedgerLoop startup error",details));Toast.makeText(this,"Error details copied",Toast.LENGTH_SHORT).show();}});layout.addView(copy);
        android.widget.Button reopen=new android.widget.Button(this);reopen.setText("Reopen LedgerLoop");reopen.setOnClickListener(view->{StartupDiagnostics.clear(this);recreate();});layout.addView(reopen);setContentView(layout);
    }

    private boolean recoverRenderer(WebView failed, boolean crashed) {
        // Android requires every affected WebView to be detached and destroyed.
        // Returning false would deliberately terminate the whole app process.
        if (failed != webView) return true;
        appReady = false;
        webView = null; // Late native callbacks must not address the destroyed view.
        if (appLock != null) { appLock.destroy(); appLock = null; }
        if (failed.getParent() instanceof android.view.ViewGroup)
            ((android.view.ViewGroup) failed.getParent()).removeView(failed);
        failed.destroy();
        String explanation = crashed
                ? "Android WebView stopped unexpectedly. Saved entries remain on this phone. Reopen LedgerLoop; if this repeats, update Android System WebView in Play Store."
                : "Android closed the screen renderer to free memory. Saved entries remain on this phone. Reopen LedgerLoop to continue.";
        showStartupProblem(new IllegalStateException(explanation), explanation);
        return true;
    }

    private void createApp() {
        com.tom_roush.pdfbox.android.PDFBoxResourceLoader.init(getApplicationContext());
        WindowCompat.setDecorFitsSystemWindows(getWindow(), true);
        getWindow().setStatusBarColor(0xFF1E2358);
        getWindow().setNavigationBarColor(0xFFFFFFFF);
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);

        // Several screens load independent lists/totals on entry. A small pool
        // prevents one slow Apps Script call from holding every other screen open.
        networkExecutor = Executors.newFixedThreadPool(4);
        credentialManager = CredentialManager.create(this);
        firebaseAuth = FirebaseAuth.getInstance();
        phoneRecords=new LocalRecordStore(this);
        localSyncListener=this::publishPhoneSync;
        LocalRecordStore.addListener(localSyncListener);
        verifiedFirestoreUid=authPreferences().getString("verifiedFirestoreUid","");
        idToken = loadAuthToken();
        assetLoader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(0xFFFFFFFF);
        ViewCompat.setOnApplyWindowInsetsListener(root, (view, windowInsets) -> {
            Insets bars = windowInsets.getInsets(WindowInsetsCompat.Type.systemBars());
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            return windowInsets;
        });
        webView = new WebView(this);
        webView.setBackgroundColor(0xFFFFFFFF);
        progressBar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progressBar.setIndeterminate(false);
        progressBar.setMax(100);
        progressBar.setProgressTintList(android.content.res.ColorStateList.valueOf(0xFF244A78));
        progressBar.setProgressBackgroundTintList(android.content.res.ColorStateList.valueOf(0xFFE3EAF3));

        root.addView(webView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        FrameLayout.LayoutParams progressParams = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, dp(3), Gravity.TOP);
        root.addView(progressBar, progressParams);
        setContentView(root);
        appLock=new AppLockController(this,root,webView,new AppLockController.Listener(){
            public void changed(boolean enabled,String error){if(webView!=null){try{JSONObject result=new JSONObject().put("enabled",enabled).put("error",error);webView.evaluateJavascript("window.dispatchEvent(new CustomEvent('app-lock-changed',{detail:"+result.toString()+"}));",null);}catch(JSONException ignored){}}}
            public void unlocked(){if(webView!=null)webView.evaluateJavascript("window.refreshAppData&&window.refreshAppData('unlock');",null);}
        });

        webView.getSettings().setJavaScriptEnabled(true);
        webView.getSettings().setDomStorageEnabled(true);
        webView.getSettings().setAllowFileAccess(false);
        // The native photo picker returns a temporary content:// URI. WebView
        // must be allowed to read that user-selected file for FileReader to
        // prepare an optional receipt image; file:// access stays disabled.
        webView.getSettings().setAllowContentAccess(true);
        webView.getSettings().setJavaScriptCanOpenWindowsAutomatically(false);
        webView.getSettings().setSafeBrowsingEnabled(true);
        webView.getSettings().setSupportMultipleWindows(false);
        webView.addJavascriptInterface(new MobileBridge(), "AndroidBridge");

        webView.setWebViewClient(new android.webkit.WebViewClient() {
            @Override
            public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail detail) {
                return recoverRenderer(view, detail.didCrash());
            }

            @Override
            public android.webkit.WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if ("https".equalsIgnoreCase(uri.getScheme()) && ASSET_HOST.equalsIgnoreCase(uri.getHost())) {
                    android.webkit.WebResourceResponse asset = assetLoader.shouldInterceptRequest(uri);
                    if (asset != null) return asset;
                }
                return new android.webkit.WebResourceResponse("text/plain", "UTF-8", 403,
                        "Blocked by app security policy", Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase(Locale.ROOT);
                String path = uri.getPath() == null ? "" : uri.getPath();
                if ("https".equalsIgnoreCase(uri.getScheme()) && ASSET_HOST.equals(host)
                        && path.startsWith("/assets/")) return false;
                if ("sms".equalsIgnoreCase(uri.getScheme()) || "smsto".equalsIgnoreCase(uri.getScheme())) {
                    try { startActivity(new Intent(Intent.ACTION_SENDTO, uri)); }
                    catch (Exception noHandler) { Toast.makeText(MainActivity.this, "No SMS app is available.", Toast.LENGTH_LONG).show(); }
                } else if ("tel".equalsIgnoreCase(uri.getScheme())) {
                    try { startActivity(new Intent(Intent.ACTION_DIAL, uri)); }
                    catch (Exception noHandler) { Toast.makeText(MainActivity.this, "No phone app is available.", Toast.LENGTH_LONG).show(); }
                } else if ("https".equalsIgnoreCase(uri.getScheme()) && !host.isEmpty()) openExternal(uri);
                return true;
            }

            @Override
            public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                progressBar.setVisibility(View.VISIBLE);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                progressBar.setVisibility(View.GONE);
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int newProgress) {
                progressBar.setProgress(newProgress);
                progressBar.setVisibility(newProgress >= 100 ? View.GONE : View.VISIBLE);
            }

            @Override
            public boolean onJsConfirm(WebView view, String url, String message, JsResult result) {
                new AlertDialog.Builder(MainActivity.this)
                        .setMessage(message)
                        .setPositiveButton(message != null && message.startsWith("Possible duplicate:") ? "Save anyway" : message != null && message.startsWith("Restore phone backup") ? "Restore" : "Delete", (dialog, which) -> result.confirm())
                        .setNegativeButton("Cancel", (dialog, which) -> result.cancel())
                        .setOnCancelListener(dialog -> result.cancel())
                        .show();
                return true;
            }

            private boolean wantsImageCapture(FileChooserParams params) {
                if (params == null) return false;
                if (params.isCaptureEnabled()) return true;
                String[] types = params.getAcceptTypes();
                if (types == null) return false;
                for (String t : types) {
                    if (t != null && t.toLowerCase(Locale.ROOT).contains("image")) return true;
                }
                return false;
            }

            private Intent createCameraCaptureIntent() {
                try {
                    File dir = new File(getCacheDir(), "camera-captures");
                    if (!dir.exists() && !dir.mkdirs()) return null;
                    File photo = new File(dir, "cam-" + java.util.UUID.randomUUID() + ".jpg");
                    Uri uri = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".fileprovider", photo);
                    Intent cam = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                    cam.putExtra(MediaStore.EXTRA_OUTPUT, uri);
                    cam.setClipData(ClipData.newUri(getContentResolver(), "Captured Photo", uri));
                    cam.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    if (cam.resolveActivity(getPackageManager()) == null) return null;
                    pendingCameraUri = uri;
                    return cam;
                } catch (Exception ignored) {
                    pendingCameraUri = null;
                    return null;
                }
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                             FileChooserParams params) {
                if (fileChooserCallback != null) fileChooserCallback.onReceiveValue(null);
                fileChooserCallback = callback;
                pendingCameraUri = null;
                try {
                    Intent baseIntent = params.createIntent();
                    Intent targetIntent = baseIntent;
                    if (wantsImageCapture(params)) {
                        Intent camIntent = createCameraCaptureIntent();
                        if (camIntent != null) {
                            if (params.isCaptureEnabled()) {
                                targetIntent = camIntent;
                            } else {
                                Intent chooser = Intent.createChooser(baseIntent, "Select or take photo");
                                chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, new android.os.Parcelable[]{ camIntent });
                                targetIntent = chooser;
                            }
                        }
                    }
                    startActivityForResult(targetIntent, FILE_CHOOSER_REQUEST);
                } catch (Exception noPicker) {
                    fileChooserCallback = null;
                    pendingCameraUri = null;
                    callback.onReceiveValue(null);
                    Toast.makeText(MainActivity.this, "No file picker or camera is available.", Toast.LENGTH_SHORT).show();
                    return false;
                }
                return true;
            }
        });

        webView.setDownloadListener((url, userAgent, contentDisposition, mimeType, contentLength) -> {
            if (Build.VERSION.SDK_INT < 29
                    && checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
                pendingDownloadUrl = url;
                pendingDownloadName = contentDisposition;
                pendingDownloadMime = mimeType;
                requestPermissions(new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE}, STORAGE_PERMISSION_REQUEST);
                return;
            }
            enqueueDownload(url, contentDisposition, mimeType);
        });

        webView.loadUrl("https://" + ASSET_HOST + "/assets/Index.html");
        try{
            android.net.ConnectivityManager connectivity=(android.net.ConnectivityManager)getSystemService(CONNECTIVITY_SERVICE);
            if(connectivity!=null){syncNetworkCallback=new android.net.ConnectivityManager.NetworkCallback(){
                @Override public void onCapabilitiesChanged(android.net.Network network,android.net.NetworkCapabilities capabilities){
                    boolean validated=capabilities.hasCapability(android.net.NetworkCapabilities.NET_CAPABILITY_VALIDATED),restored=validated&&!syncNetworkValidated;syncNetworkValidated=validated;
                    if(appReady&&restored&&firebaseAuth!=null){lastPassiveSyncScheduleAt=0;FirebaseUser user=firebaseAuth.getCurrentUser();if(user!=null)schedulePhoneSync(user.getUid(),false);}
                }
                @Override public void onLost(android.net.Network network){syncNetworkValidated=false;}
            };connectivity.registerDefaultNetworkCallback(syncNetworkCallback);}
        }catch(Exception unavailable){android.util.Log.w("LedgerLoopSync","Network callback unavailable; resume/save and durable jobs still retry.");}
    }

    @Override
    protected void onResume() {
        super.onResume();
        if(!appReady)return;
        if(firebaseAuth!=null&&firebaseAuth.getCurrentUser()!=null){schedulePhoneSync(firebaseAuth.getCurrentUser().getUid(),false);publishPhoneSync();}
        if(appLock!=null&&appLock.locked()){appLock.resume();return;}
        if (webView != null) {
            WebView resumed = webView;
            resumed.post(() -> { if (webView == resumed && appReady) resumed.evaluateJavascript(
                    "if (window.recoverBlankAppPage) window.recoverBlankAppPage(); if (window.refreshAppData) window.refreshAppData('resume');", null); });
        }
    }

    @Override
    protected void onPause(){if(appLock!=null)appLock.pause();super.onPause();}

    private File phonePdfFile(String key)throws Exception{
        FirebaseUser user=firebaseAuth.getCurrentUser();if(user==null||!user.getUid().equals(verifiedFirestoreUid)||!key.matches("[a-f0-9]{64}"))throw new IllegalStateException("Sign in to open this account's saved PDF.");
        File directory=new File(getFilesDir(),"phone-documents/"+phoneDigest(user.getUid()));if(!directory.exists()&&!directory.mkdirs())throw new java.io.IOException("Could not open phone document storage.");return new File(directory,key+".pdf");
    }
    private String phoneDigest(String text)throws Exception{byte[] bytes=java.security.MessageDigest.getInstance("SHA-256").digest(text.getBytes(StandardCharsets.UTF_8));StringBuilder out=new StringBuilder();for(byte value:bytes)out.append(String.format(Locale.ROOT,"%02x",value&255));return out.toString();}
    private void deliverPhoneDocument(String callbackId,JSONObject response,int generation){runOnUiThread(()->{if(webView!=null&&generation==accountGeneration)webView.evaluateJavascript("window.__phoneDocumentReady&&window.__phoneDocumentReady("+JSONObject.quote(callbackId)+","+response+");",null);});}
    private void preparePhoneInvoice(String callbackId,String payload){
        final int generation=accountGeneration;networkExecutor.execute(()->{try{
            if(generation!=accountGeneration)throw new IllegalStateException("Account changed. Saved documents were kept.");
            JSONObject request=new JSONObject(payload);String key=phoneDigest(("Bill of Supply".equals(request.getJSONObject("invoice").optString("documentType"))?"supply-readable-grid-v4|":"invoice-original-grid-v3|")+payload);File file=phonePdfFile(key);
            FirebaseUser user=firebaseAuth.getCurrentUser();if(user==null)throw new IllegalStateException("Sign in to this account first.");
            byte[] bytes;if(file.isFile())bytes=java.nio.file.Files.readAllBytes(file.toPath());else{bytes=PhoneInvoicePdf.render(request,"dattusamudrala@gmail.com".equalsIgnoreCase(user.getEmail()),getApplicationContext());File temporary=new File(file.getPath()+"."+java.util.UUID.randomUUID()+".tmp");try(FileOutputStream output=new FileOutputStream(temporary)){output.write(bytes);output.getFD().sync();}java.nio.file.Files.move(temporary.toPath(),file.toPath(),java.nio.file.StandardCopyOption.REPLACE_EXISTING);}
            JSONObject pdf=new JSONObject().put("base64",Base64.encodeToString(bytes,Base64.NO_WRAP)).put("name",safePdfName(request.optString("name","Invoice.pdf"))).put("key",key);
            deliverPhoneDocument(callbackId,new JSONObject().put("ok",true).put("result",pdf),generation);
        }catch(Exception error){deliverPhoneDocument(callbackId,failure(error.getMessage()),generation);}});
    }
    private void preparePhoneStatement(String callbackId,String payload){
        final int generation=accountGeneration;networkExecutor.execute(()->{try{
            if(generation!=accountGeneration)throw new IllegalStateException("Account changed. Saved documents were kept.");
            JSONObject request=new JSONObject(payload);request.remove("action");String key=phoneDigest("statement-direct-photo-v2|"+request);File file=phonePdfFile(key);
            if(!file.exists()){byte[] bytes=LedgerStatementPdf.render(request);File temporary=new File(file.getPath()+"."+java.util.UUID.randomUUID()+".tmp");try(FileOutputStream output=new FileOutputStream(temporary)){output.write(bytes);output.getFD().sync();}java.nio.file.Files.move(temporary.toPath(),file.toPath(),java.nio.file.StandardCopyOption.REPLACE_EXISTING);}
            deliverPhoneDocument(callbackId,new JSONObject().put("ok",true).put("result",new JSONObject().put("key",key).put("name",safePdfName(request.optString("fileName","Statement.pdf")))),generation);
        }catch(Exception error){deliverPhoneDocument(callbackId,failure(error.getMessage()),generation);}});
    }
    private void openPhoneDocument(String key,String name,String action){
        final int generation=accountGeneration;networkExecutor.execute(()->{try{if(generation!=accountGeneration)return;File file=phonePdfFile(key);byte[] bytes=java.nio.file.Files.readAllBytes(file.toPath());String data=Base64.encodeToString(bytes,Base64.NO_WRAP);runOnUiThread(()->{if(generation!=accountGeneration)return;if("save".equals(action))savePdfAndOpen(data,name);else if("share".equals(action))sharePdf(data,name);else openPdf(data,name);});}catch(Exception error){runOnUiThread(()->Toast.makeText(this,"Could not open the saved PDF. Prepare the report again.",Toast.LENGTH_LONG).show());}});
    }
    private void savePdfAndOpen(String base64,String name){try{saveToDownloads(decodePdf(base64),safePdfName(name),"application/pdf");openPdf(base64,name);}catch(Exception error){Toast.makeText(this,"Could not save PDF: "+error.getMessage(),Toast.LENGTH_LONG).show();}}

    private LocalRecordStore phoneRecords;
    private static final int PHONE_BACKUP_SAVE_REQUEST=7415;
    private byte[] pendingPhoneBackupBytes;private String pendingPhoneBackupUid;private int pendingPhoneBackupGeneration;
    private JSONObject selectedPhoneBackup;private String selectedPhoneBackupKey,selectedPhoneBackupUid;private int selectedPhoneBackupGeneration;
    private void phoneBackupResult(JSONObject result,int generation){runOnUiThread(()->{if(webView!=null&&generation==accountGeneration)webView.evaluateJavascript("window.dispatchEvent(new CustomEvent('phone-backup-saved',{detail:"+result+"}));",null);});}
    private void requestPhoneBackupSave(String uid)throws Exception{
        final int generation=accountGeneration;JSONObject backup=phoneRecords.backup(uid);byte[] bytes=backup.toString().getBytes(StandardCharsets.UTF_8);if(generation!=accountGeneration||firebaseAuth.getCurrentUser()==null||!uid.equals(firebaseAuth.getCurrentUser().getUid()))throw new IllegalStateException("Account changed. Choose this account again before saving a backup.");
        synchronized(authLock){if(pendingPhoneBackupBytes!=null)throw new IllegalStateException("Finish the current backup save first.");pendingPhoneBackupBytes=bytes;pendingPhoneBackupUid=uid;pendingPhoneBackupGeneration=generation;}
        String name="LedgerLoop-Phone-Backup-"+new java.text.SimpleDateFormat("yyyyMMdd-HHmmss",Locale.ROOT).format(new java.util.Date())+".json";
        runOnUiThread(()->{if(generation!=accountGeneration){pendingPhoneBackupBytes=null;return;}try{Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json").putExtra(Intent.EXTRA_TITLE,name);startActivityForResult(intent,PHONE_BACKUP_SAVE_REQUEST);}catch(Exception error){pendingPhoneBackupBytes=null;try{phoneBackupResult(new JSONObject().put("error","No file picker is available. Backup was not saved."),generation);}catch(Exception ignored){}}});
    }
    private Runnable localSyncListener;
    private JSONObject executePhoneRecords(String operation,String input)throws Exception{
        FirebaseUser user=firebaseAuth.getCurrentUser();if(user==null||!user.isEmailVerified()||!user.getUid().equals(verifiedFirestoreUid))throw new IllegalStateException("Sign in to this account first.");
        String uid=user.getUid();JSONObject request=new JSONObject(input==null?"{}":input);
        if(operation.equals("localStatus"))return phoneRecords.status(uid);
        if(operation.equals("localActivity"))return new JSONObject().put("events",phoneRecords.activity(uid));
        if(operation.equals("undoLocalChange")){JSONObject result=phoneRecords.undo(uid,request.getString("id"),user.getEmail()==null?"":user.getEmail());phoneRecords.notifyChanged();schedulePhoneSync(uid,true);return result;}
        if(operation.equals("backupHealth"))return BackupHealth.health(getApplicationContext(),uid,phoneRecords.journal(uid));
        if(operation.equals("checkSavedBackup")){BackupHealth.recheck(getApplicationContext(),uid);return BackupHealth.health(getApplicationContext(),uid,phoneRecords.journal(uid));}
        if(operation.equals("checkPhoneBackup")){BackupHealth.verified(getApplicationContext(),uid,request.getJSONObject("backup"),null);return BackupHealth.health(getApplicationContext(),uid,phoneRecords.journal(uid));}
        if(operation.equals("phoneBackupSave")){requestPhoneBackupSave(uid);return new JSONObject().put("saveRequested",true);}
        if(operation.equals("phoneBackupRead")){selectedPhoneBackup=PhoneBackup.validate(uid,request.getJSONObject("backup"));selectedPhoneBackupUid=uid;selectedPhoneBackupGeneration=accountGeneration;selectedPhoneBackupKey=java.util.UUID.randomUUID().toString();return new JSONObject().put("tables",selectedPhoneBackup.getJSONObject("tables")).put("createdAt",selectedPhoneBackup.getLong("createdAt")).put("pictureCount",selectedPhoneBackup.getJSONArray("pictures").length()).put("key",selectedPhoneBackupKey);}
        if(operation.equals("phoneBackupMedia")){if(selectedPhoneBackup==null||!uid.equals(selectedPhoneBackupUid)||selectedPhoneBackupGeneration!=accountGeneration||!request.getString("key").equals(selectedPhoneBackupKey))throw new IllegalStateException("Choose this account's phone backup again.");phoneRecords.restoreBackupPictures(uid,selectedPhoneBackup);selectedPhoneBackup=null;return new JSONObject().put("restored",true);}
        if(operation.equals("syncNow")){boolean alreadyRunning=LocalSyncWorker.isRunning(uid);androidx.work.ListenableWorker.Result syncResult=LocalSyncWorker.synchronize(getApplicationContext(),uid,true,()->isDestroyed()||Thread.currentThread().isInterrupted());if(syncResult instanceof androidx.work.ListenableWorker.Result.Retry||phoneRecords.status(uid).optInt("pendingCount")>0){try{LocalSyncWorker.schedule(getApplicationContext(),uid,false);}catch(Exception|LinkageError ignored){}}return phoneRecords.status(uid).put("syncFailed",!alreadyRunning&&syncResult instanceof androidx.work.ListenableWorker.Result.Retry);}
        if(operation.equals("syncLedgerOnly")){
            if(phoneRecords.journal(uid)==null){
                JSONObject bootstrap=new JSONObject().put("tables",new JSONArray(LocalRecordJournal.TABLES)).put("expectedUid",uid).put("cacheOnly",true);JSONObject read;
                try{read=new FirebaseRecordStore(firebaseAuth).execute("read",bootstrap.toString());}catch(Exception unavailable){bootstrap.remove("cacheOnly");read=new FirebaseRecordStore(firebaseAuth).execute("read",bootstrap.toString());}
                if(firebaseAuth.getCurrentUser()==null||!uid.equals(firebaseAuth.getCurrentUser().getUid()))throw new IllegalStateException("Account changed; phone data was kept.");phoneRecords.initialize(uid,read);
            }
            boolean alreadyRunning=LocalSyncWorker.isRunning(uid);
            androidx.work.ListenableWorker.Result syncResult=LocalSyncWorker.synchronizeLedgerOnly(getApplicationContext(),uid,()->isDestroyed()||Thread.currentThread().isInterrupted());
            boolean retry=syncResult instanceof androidx.work.ListenableWorker.Result.Retry,busy=retry&&alreadyRunning;JSONObject status=phoneRecords.status(uid);
            return status.put("syncedLedgerOnly",!retry&&status.optString("error").isEmpty()).put("busy",busy).put("syncFailed",retry&&!busy);
        }
        if(operation.equals("stagePicture"))return new JSONObject().put("url",phoneRecords.stagePicture(uid,request));
        if(operation.equals("localPictureGet")){JSONObject value=phoneRecords.picture(uid,request.getString("url"));return value==null?new JSONObject():new JSONObject().put("data",value.getJSONObject("form").getString("pictureData"));}
        if(operation.equals("localPicturePut")){phoneRecords.rememberPicture(uid,request.getString("url"),request.getString("data"));return new JSONObject().put("saved",true);}
        if(operation.equals("shareLinksGet"))return new JSONObject().put("urls",phoneRecords.sharedLinks(uid,request.getJSONArray("urls")));
        if(operation.equals("shareLinksPut")){phoneRecords.rememberLinks(uid,request.getJSONArray("originals"),request.getJSONArray("urls"));return new JSONObject().put("saved",true);}
        if(!operation.equals("read")&&!operation.equals("commit"))return new FirebaseRecordStore(firebaseAuth).execute(operation,input);
        if(phoneRecords.journal(uid)==null){
            JSONObject bootstrap=new JSONObject().put("tables",new JSONArray(LocalRecordJournal.TABLES)).put("expectedUid",uid).put("cacheOnly",true);JSONObject read;
            try{read=new FirebaseRecordStore(firebaseAuth).execute("read",bootstrap.toString());}catch(Exception unavailable){bootstrap.remove("cacheOnly");read=new FirebaseRecordStore(firebaseAuth).execute("read",bootstrap.toString());}
            if(firebaseAuth.getCurrentUser()==null||!uid.equals(firebaseAuth.getCurrentUser().getUid()))throw new IllegalStateException("Account changed; phone data was kept.");phoneRecords.initialize(uid,read);
        }
        if(operation.equals("commit")){request.put("actorEmail",user.getEmail()==null?"":user.getEmail());JSONObject result=phoneRecords.commit(uid,request);try{schedulePhoneSync(uid,true);}catch(Exception delayed){result.put("error","Saved on phone. Background sync will resume when the app can schedule it.");}return result;}
        JSONObject result=phoneRecords.read(uid,request);if(!request.optBoolean("ledgerOnly")&&(request.optBoolean("server")||result.optInt("pendingCount")>0||System.currentTimeMillis()-result.optLong("lastSync")>120000))schedulePhoneSync(uid,false);return result;
    }
    private volatile long lastPassiveSyncScheduleAt = 0;
    private void schedulePhoneSync(String uid,boolean appended){
        if(networkExecutor==null||networkExecutor.isShutdown()||uid==null||uid.isEmpty())return;
        try{networkExecutor.execute(()->{
            if(firebaseAuth==null||firebaseAuth.getCurrentUser()==null||!uid.equals(firebaseAuth.getCurrentUser().getUid()))return;
            try{LocalSyncWorker.schedule(getApplicationContext(),uid,appended);}
            catch(Exception|LinkageError error){android.util.Log.e("LedgerLoopSync","Could not schedule sync; phone records are retained.",error);try{if(phoneRecords.head(uid)!=null){phoneRecords.error(uid,"Saved on phone. Background sync could not start; retry sync when available.");publishPhoneSync();}}catch(Exception ignored){}}
            long now=System.currentTimeMillis();
            if(!appended&&lastPassiveSyncScheduleAt>0&&now-lastPassiveSyncScheduleAt<45000)return;
            if(!appended)lastPassiveSyncScheduleAt=now;
            // An open app should not wait for Android/Samsung's job scheduler.
            // WorkManager remains the durable fallback when this Activity closes.
            try{if(new MobileBridge().isNetworkAvailable())LocalSyncWorker.synchronize(getApplicationContext(),uid,!appended,()->isDestroyed()||Thread.currentThread().isInterrupted());}
            catch(Exception|LinkageError error){
                boolean hasPending=false;
                try{hasPending=phoneRecords.head(uid)!=null;}catch(Exception ignored){}
                LocalSyncWorker.recordBackgroundError(getApplicationContext(),uid,hasPending,error);
                publishPhoneSync();
            }
        });}catch(java.util.concurrent.RejectedExecutionException closing){/* Activity is closing. Durable pending records remain. */}
    }
    private void publishPhoneSync(){
        if(firebaseAuth==null||phoneRecords==null||webView==null)return;FirebaseUser user=firebaseAuth.getCurrentUser();if(user==null||!user.getUid().equals(verifiedFirestoreUid))return;final String uid=user.getUid();final int generation=accountGeneration;
        networkExecutor.execute(()->{try{JSONObject status=phoneRecords.status(uid);runOnUiThread(()->{if(webView!=null&&generation==accountGeneration)webView.evaluateJavascript("window.__localSyncChanged&&window.__localSyncChanged("+status+");",null);});}catch(Exception ignored){}});
    }

    private final class MobileBridge {
        @JavascriptInterface public boolean isLocalFirstEnabled(){return true;}
        @JavascriptInterface public boolean isNetworkAvailable(){android.net.ConnectivityManager manager=(android.net.ConnectivityManager)getSystemService(CONNECTIVITY_SERVICE);android.net.NetworkCapabilities capabilities=manager==null?null:manager.getNetworkCapabilities(manager.getActiveNetwork());return capabilities!=null&&(capabilities.hasCapability(android.net.NetworkCapabilities.NET_CAPABILITY_VALIDATED)||capabilities.hasCapability(android.net.NetworkCapabilities.NET_CAPABILITY_INTERNET));}
        @JavascriptInterface public String getCurrentAccountEmail(){FirebaseUser user=firebaseAuth.getCurrentUser();return user==null||user.getEmail()==null?"":user.getEmail();}
        @JavascriptInterface public void prepareInvoicePdf(String callbackId,String payload){preparePhoneInvoice(callbackId,payload);}
        @JavascriptInterface public void prepareLedgerHistoryPdf(String callbackId,String payload){preparePhoneStatement(callbackId,payload);}
        @JavascriptInterface public void openPreparedPhonePdf(String key,String name,String action){openPhoneDocument(key,name,action);}
        @JavascriptInterface
        public boolean isAppLockEnabled(){return appLock!=null&&appLock.enabled();}
        @JavascriptInterface
        public void setAppLockEnabled(boolean enabled){runOnUiThread(()->{if(appLock!=null)appLock.setEnabled(enabled);});}

        @JavascriptInterface
        public String getAvailableFontFamilies() {
            java.util.LinkedHashSet<String> families = new java.util.LinkedHashSet<>();
            java.util.Collections.addAll(families,"sans-serif","sans-serif-condensed","serif","monospace","casual","cursive");
            for(String path:new String[]{"/system/etc/fonts.xml","/product/etc/fonts_customization.xml"}) {
                try(java.io.InputStream input=new java.io.FileInputStream(path)) {
                    org.xmlpull.v1.XmlPullParser parser=android.util.Xml.newPullParser();parser.setInput(input,"UTF-8");
                    for(int event=parser.getEventType();event!=org.xmlpull.v1.XmlPullParser.END_DOCUMENT;event=parser.next()) {
                        if(event==org.xmlpull.v1.XmlPullParser.START_TAG && ("family".equals(parser.getName())||"alias".equals(parser.getName()))) {
                            String name=parser.getAttributeValue(null,"name");
                            if(name!=null && name.matches("[a-zA-Z0-9 _-]{1,80}"))families.add(name);
                        }
                    }
                }catch(Exception unavailable){ /* Keep generic fallback choices on devices without readable font metadata. */ }
            }
            return new JSONArray(families).toString();
        }

        @JavascriptInterface
        public void setAppThemeMode(boolean dark) {
            runOnUiThread(()->{
                int color=dark?0xff000000:0xffffffff;
                getWindow().setStatusBarColor(dark?color:0xff1e2358);getWindow().setNavigationBarColor(color);
                View decor=getWindow().getDecorView();int flags=decor.getSystemUiVisibility();
                int lightFlags=View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;flags&=~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                decor.setSystemUiVisibility(dark?(flags&~lightFlags):(flags|lightFlags));
                if(webView!=null){webView.setBackgroundColor(color);if(webView.getParent() instanceof View)((View)webView.getParent()).setBackgroundColor(color);}
            });
        }

        @JavascriptInterface
        public void setAppTextZoom(int percent) {
            if(percent!=90 && percent!=100 && percent!=115)return;
            runOnUiThread(()->{if(webView!=null)webView.getSettings().setTextZoom(percent);});
        }

        @JavascriptInterface
        public boolean requiresInitialSignIn() {
            return (idToken == null || idToken.isEmpty()) && !hasSignedInBefore();
        }

        @JavascriptInterface
        public void rememberSession() {
            authPreferences().edit().putBoolean("hasSignedIn", true).apply();
        }

        @JavascriptInterface
        public void invokeFirestoreCall(String callbackId, String operation, String argsJson) {
            boolean needsAuth;
            synchronized(authLock) { needsAuth = (signInInProgress && !silentSessionRefreshInProgress) || !hasSignedInBefore() || firebaseAuth.getCurrentUser() == null || !firebaseAuth.getCurrentUser().getUid().equals(verifiedFirestoreUid); if(needsAuth)firestoreWaitingForSignIn.addLast(new PendingServerCall(callbackId,operation,argsJson)); }
            if(needsAuth) { if(!signInInProgress)signIn(); return; }
            if(firebaseAuth.getCurrentUser()!=null)runOnUiThread(()->{if(firebaseAuth.getCurrentUser()!=null)watchFirestoreTables(firebaseAuth.getCurrentUser().getUid());});
            final int generation = accountGeneration;
            networkExecutor.execute(() -> {
                JSONObject response;
                try { if(generation != accountGeneration)return;response = new JSONObject().put("ok", true).put("result", operation.startsWith("pictureCache") ? executePictureCache(operation,argsJson) : executePhoneRecords(operation, argsJson)); }
                catch (Exception error) { response = failure(error.getMessage() == null ? "Firebase data operation failed." : error.getMessage()); }
                if (generation != accountGeneration) return;
                final JSONObject result = response;
                runOnUiThread(() -> { if (webView != null && generation == accountGeneration) webView.evaluateJavascript("window.__firestoreResult && window.__firestoreResult(" + JSONObject.quote(callbackId) + "," + result.toString() + ");", null); });
            });
        }

        @JavascriptInterface
        public void invokeServerCall(String callbackId, String method, String argsJson) {
            if (idToken == null || idToken.isEmpty()) {
                boolean waitingForSignIn;
                boolean refreshSavedSession = false;
                synchronized (authLock) {
                    waitingForSignIn = signInInProgress && (interactiveSignInRequested || silentSessionRefreshInProgress);
                    if (waitingForSignIn) {
                        callsWaitingForSignIn.addLast(new PendingServerCall(callbackId, method, argsJson));
                    } else if (hasSignedInBefore() && !signInInProgress) {
                        signInInProgress = true;
                        silentSessionRefreshInProgress = true;
                        callsWaitingForSignIn.addLast(new PendingServerCall(callbackId, method, argsJson));
                        waitingForSignIn = true;
                        refreshSavedSession = true;
                    }
                }
                if (refreshSavedSession) runOnUiThread(MainActivity.this::refreshSavedGoogleSession);
                if (!waitingForSignIn) {
                    deliver(callbackId, failure("Your Google session needs to be renewed. Tap Sign in with Google to reconnect."));
                }
                return;
            }
            postAppsScript(callbackId, method, argsJson, idToken);
        }

        @JavascriptInterface
        public void signOut() {
            verifiedFirestoreUid="";
            runOnUiThread(MainActivity.this::stopFirestoreListeners);
            accountGeneration++;
            authPreferences().edit().putString("storageAccountKey", "guest").remove("verifiedFirestoreUid").apply();
            idToken = null;
            clearAuthToken();
            firebaseAuth.signOut();
            ArrayList<PendingServerCall> cancelled = new ArrayList<>();
            synchronized (authLock) {
                signInInProgress = false;
                interactiveSignInRequested = false;
                silentSessionRefreshInProgress = false;
                while (!callsWaitingForSignIn.isEmpty()) cancelled.add(callsWaitingForSignIn.removeFirst());
                while(!firestoreWaitingForSignIn.isEmpty())notifyFirestoreFailure(firestoreWaitingForSignIn.removeFirst().callbackId,failure("You are signed out."));
            }
            authPreferences().edit().remove("hasSignedIn").apply();
            for (PendingServerCall call : cancelled) deliver(call.callbackId, failure("You are signed out."));
            try {
                notifyAccountAuthState(new JSONObject().put("ok", false).put("signedOut", true));
            } catch (JSONException ignored) { }
            credentialManager.clearCredentialStateAsync(new ClearCredentialStateRequest(), null,
                    androidx.core.content.ContextCompat.getMainExecutor(MainActivity.this), new androidx.credentials.CredentialManagerCallback<Void, ClearCredentialException>() {
                        @Override public void onResult(@NonNull Void result) { }
                        @Override public void onError(@NonNull ClearCredentialException error) { }
            });
        }

        @JavascriptInterface
        public void signIn() {
            boolean startSignIn = false;
            boolean verifyExistingToken = false;
            String tokenToVerify = null;
            synchronized (authLock) {
                interactiveSignInRequested = true;
                if (!signInInProgress && idToken != null && !idToken.isEmpty()) {
                    signInInProgress = true;
                    verifyExistingToken = true;
                    tokenToVerify = idToken;
                } else if (!signInInProgress) {
                    signInInProgress = true;
                    startSignIn = true;
                }
            }
            if (verifyExistingToken) postAppsScript(AUTH_CHECK_CALLBACK, "getAccountInfo", "[]", tokenToVerify);
            else if (startSignIn) runOnUiThread(MainActivity.this::beginGoogleSignIn);
        }

        @JavascriptInterface
        public void signInWithEmail(String email, String password) {
            runOnUiThread(() -> {
                synchronized (authLock) {
                    if (signInInProgress) return;
                    signInInProgress = true;
                    interactiveSignInRequested = true;
                }
                firebaseAuth.signInWithEmailAndPassword(email == null ? "" : email.trim(), password == null ? "" : password)
                        .addOnCompleteListener(MainActivity.this, task -> {
                            if (!task.isSuccessful()) {
                                finishSignInFailure(authMessage(task.getException()));
                                return;
                            }
                            completeFirebaseSignIn();
                        });
            });
        }

        @JavascriptInterface
        public void createEmailAccount(String email, String password) {
            runOnUiThread(() -> {
                synchronized (authLock) {
                    if (signInInProgress) return;
                    signInInProgress = true;
                    interactiveSignInRequested = true;
                }
                firebaseAuth.createUserWithEmailAndPassword(email == null ? "" : email.trim(), password == null ? "" : password)
                        .addOnCompleteListener(MainActivity.this, task -> {
                            if (!task.isSuccessful()) {
                                finishSignInFailure(authMessage(task.getException()));
                                return;
                            }
                            FirebaseUser user = firebaseAuth.getCurrentUser();
                            if (user == null) {
                                finishSignInFailure("Account created, but Firebase could not load the new user. Try signing in.");
                                return;
                            }
                            user.sendEmailVerification().addOnCompleteListener(MainActivity.this, verification -> {
                                firebaseAuth.signOut();
                                finishSignInFailure(verification.isSuccessful()
                                        ? "Account created. Check your email and verify it, then sign in."
                                        : "Account created. Sign-in requires a verified email; use Firebase's verification email and try again.");
                            });
                        });
            });
        }

        @JavascriptInterface
        public void reconnect() {
            accountGeneration++;
            verifiedFirestoreUid="";
            authPreferences().edit().putString("storageAccountKey","guest").remove("verifiedFirestoreUid").remove("hasSignedIn").apply();
            runOnUiThread(MainActivity.this::stopFirestoreListeners);
            try { notifyAccountAuthState(new JSONObject().put("ok",false).put("signedOut",true)); }catch(JSONException ignored){}

            boolean startSignIn = false;
            idToken = null;
            // Do not let a rejected but locally unexpired token be restored if
            // the user cancels the account picker or Google rejects the retry.
            clearAuthToken();
            synchronized (authLock) {
                interactiveSignInRequested = true;
                if (!signInInProgress) {
                    signInInProgress = true;
                    startSignIn = true;
                }
            }
            if (startSignIn) runOnUiThread(MainActivity.this::beginGoogleSignIn);
        }

        @JavascriptInterface
        public String getStorageAccountKey() {
            return authPreferences().getString("storageAccountKey", "guest");
        }

        @JavascriptInterface
        public void savePdfBase64(String base64, String name) {
            runOnUiThread(() -> savePdf(base64, name));
        }

        @JavascriptInterface
        public void sharePdfBase64(String base64, String name) {
            runOnUiThread(() -> sharePdf(base64, name));
        }

        @JavascriptInterface
        public void composeSms(String phone, String message) {
            if (phone == null || !phone.matches("[0-9]{7,15}") || message == null || message.length() > 12000) return;
            runOnUiThread(() -> {
                try {
                    Intent intent = new Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:+" + phone));
                    intent.putExtra("sms_body", message);
                    startActivity(intent);
                } catch (Exception noHandler) { Toast.makeText(MainActivity.this, "No SMS app is available.", Toast.LENGTH_LONG).show(); }
            });
        }

        @JavascriptInterface
        public void shareLedgerHistoryPdf(String payload) {
            networkExecutor.execute(() -> createAndShareLedgerHistory(payload));
        }

        @JavascriptInterface
        public void shareImageBase64(String base64, String name, String text) {
            runOnUiThread(() -> shareImage(base64, name, text));
        }

        @JavascriptInterface
        public void saveImageBase64(String base64, String name, String mimeType) {
            runOnUiThread(() -> saveImage(base64, name, mimeType));
        }

        @JavascriptInterface
        public void openPdfBase64(String base64, String name) {
            runOnUiThread(() -> openPdf(base64, name));
        }

        @JavascriptInterface
        public void printPdfBase64(String base64, String name) {
            runOnUiThread(() -> printPdf(base64, name));
        }

        @JavascriptInterface
        public void saveExcelBase64(String base64, String name) {
            runOnUiThread(() -> saveExcel(base64, name));
        }

        @JavascriptInterface
        public void shareExcelBase64(String base64, String name) {
            runOnUiThread(() -> shareExcel(base64, name));
        }

        @JavascriptInterface
        public void shareVCardBase64(String base64, String name) {
            runOnUiThread(() -> shareVCard(base64, name));
        }

        @JavascriptInterface
        public void pickContact() {
            runOnUiThread(MainActivity.this::openContactPicker);
        }
    }

    /** Opens Android's single-contact picker; access is limited to the chosen contact. */
    private JSONObject executePictureCache(String operation,String input) throws Exception {
        FirebaseUser user=firebaseAuth.getCurrentUser();
        if(user==null||!user.isEmailVerified()||!user.getUid().equals(verifiedFirestoreUid))throw new IllegalStateException("Sign in with your verified account first.");
        String uid=user.getUid();JSONObject request=new JSONObject(input==null?"{}":input);
        PrivateImageCache cache=new PrivateImageCache(new File(getCacheDir(),"account-images"));
        if("pictureCacheClear".equals(operation)){cache.clear(uid);return new JSONObject().put("cleared",true);}
        String key=request.getString("key");
        if("pictureCacheGet".equals(operation)){PrivateImageCache.Entry entry=cache.get(uid,key);return entry==null?new JSONObject():new JSONObject().put("data","data:"+entry.mime+";base64,"+Base64.encodeToString(entry.bytes,Base64.NO_WRAP));}
        if(!"pictureCachePut".equals(operation))throw new IllegalArgumentException("Unsupported picture cache operation.");
        String value=request.getString("data");if(value.length()>11200000)return new JSONObject().put("cached",false);
        int comma=value.indexOf(',');if(comma<0||!value.substring(0,comma).matches("data:image/(jpeg|png|webp);base64"))return new JSONObject().put("cached",false);
        String mime=value.substring(5,value.indexOf(';'));byte[] bytes=Base64.decode(value.substring(comma+1),Base64.DEFAULT);
        return new JSONObject().put("cached",cache.put(uid,key,mime,bytes));
    }

    private void openContactPicker() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
                && checkSelfPermission(Manifest.permission.READ_CONTACTS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.READ_CONTACTS}, CONTACT_PERMISSION_REQUEST);
            return;
        }
        try {
            Intent intent = new Intent(Intent.ACTION_PICK);
            intent.setType(ContactsContract.Contacts.CONTENT_TYPE);
            startActivityForResult(intent, CONTACT_PICK_REQUEST);
        } catch (Exception error) {
            deliverPickedContactFailure("No contacts app is available on this device.");
        }
    }

    private void deliverPickedContactFailure(String message) {
        if (webView == null) return;
        runOnUiThread(() -> {
            if (webView == null) return;
            webView.evaluateJavascript("window.onMobileContactPickError&&window.onMobileContactPickError(" + JSONObject.quote(message) + ");", null);
        });
    }

    private String readContactPhoto(Uri contactUri, long contactId, String lookupKey) {
        Uri lookupUri = lookupKey == null ? null : ContactsContract.Contacts.getLookupUri(contactId, lookupKey);
        Bitmap bitmap = null;
        try (InputStream stream = ContactsContract.Contacts.openContactPhotoInputStream(
                getContentResolver(), lookupUri != null ? lookupUri : contactUri, false)) {
            if (stream != null) bitmap = BitmapFactory.decodeStream(stream);
        } catch (Exception ignored) { }
        if (bitmap == null && lookupUri != null) {
            try (InputStream stream = ContactsContract.Contacts.openContactPhotoInputStream(getContentResolver(), contactUri, false)) {
                if (stream != null) bitmap = BitmapFactory.decodeStream(stream);
            } catch (Exception ignored) { }
        }
        if (bitmap == null) return "";
        try {
            int edge = 128;
            float scale = Math.min(1f, edge / (float) Math.max(bitmap.getWidth(), bitmap.getHeight()));
            int width = Math.max(1, Math.round(bitmap.getWidth() * scale));
            int height = Math.max(1, Math.round(bitmap.getHeight() * scale));
            Bitmap thumbnail = (width == bitmap.getWidth() && height == bitmap.getHeight())
                    ? bitmap : Bitmap.createScaledBitmap(bitmap, width, height, true);
            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            thumbnail.compress(Bitmap.CompressFormat.JPEG, 72, bytes);
            if (thumbnail != bitmap) thumbnail.recycle();
            bitmap.recycle();
            return "data:image/jpeg;base64," + Base64.encodeToString(bytes.toByteArray(), Base64.NO_WRAP);
        } catch (Exception ignored) {
            if (!bitmap.isRecycled()) bitmap.recycle();
            return "";
        }
    }

    private JSONObject readPickedContact(Uri contactUri) throws Exception {
        JSONObject result = new JSONObject();
        String name = "", lookupKey = "", phone = "";
        long contactId = -1;
        String[] projection = {ContactsContract.Contacts._ID, ContactsContract.Contacts.DISPLAY_NAME, ContactsContract.Contacts.LOOKUP_KEY};
        try (Cursor cursor = getContentResolver().query(contactUri, projection, null, null, null)) {
            if (cursor == null || !cursor.moveToFirst()) throw new IllegalStateException("The selected contact could not be read.");
            contactId = cursor.getLong(0);
            name = cursor.getString(1) == null ? "" : cursor.getString(1).trim();
            lookupKey = cursor.getString(2);
        }
        String[] phoneProjection = {ContactsContract.CommonDataKinds.Phone.NUMBER};
        try (Cursor cursor = getContentResolver().query(ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
                phoneProjection, ContactsContract.CommonDataKinds.Phone.CONTACT_ID + "=?",
                new String[]{String.valueOf(contactId)}, ContactsContract.CommonDataKinds.Phone.IS_PRIMARY + " DESC, "
                        + ContactsContract.CommonDataKinds.Phone.IS_SUPER_PRIMARY + " DESC")) {
            if (cursor != null && cursor.moveToFirst() && cursor.getString(0) != null) phone = cursor.getString(0).trim();
        }
        result.put("name", name);
        result.put("phone", phone);
        result.put("photoData", readContactPhoto(contactUri, contactId, lookupKey));
        return result;
    }

    private void beginGoogleSignIn() {
        String serverClientId = getString(R.string.google_server_client_id).trim();
        if (serverClientId.isEmpty() || serverClientId.startsWith("REPLACE_")) {
            finishSignInFailure("Google sign-in setup is not finished. Create the OAuth client and add its Web client ID to the app.");
            return;
        }
        requestGoogleCredential(true);
    }

    private void refreshSavedGoogleSession() {
        if (firebaseAuth.getCurrentUser() != null) {
            completeFirebaseSignIn();
            return;
        }
        String serverClientId = getString(R.string.google_server_client_id).trim();
        if (serverClientId.isEmpty() || serverClientId.startsWith("REPLACE_")) {
            finishSignInFailure("Google sign-in setup is not finished. Tap Reconnect Google to continue.");
            return;
        }
        // Auto-select an already-authorized Google account without opening the
        // account picker. If that is unavailable, keep the app open offline and
        // let the user explicitly reconnect from Account.
        requestGoogleCredential(true);
    }

    private void requestGoogleCredential(boolean silentFirst) {
        String serverClientId = getString(R.string.google_server_client_id).trim();
        try {
            GetCredentialRequest.Builder requestBuilder = new GetCredentialRequest.Builder();
            if (silentFirst) {
                GetGoogleIdOption googleOption = new GetGoogleIdOption.Builder()
                        .setServerClientId(serverClientId)
                        .setFilterByAuthorizedAccounts(true)
                        .setAutoSelectEnabled(true)
                        .build();
                requestBuilder.addCredentialOption(googleOption);
            } else {
                requestBuilder.addCredentialOption(new GetSignInWithGoogleOption.Builder(serverClientId).build());
            }
            GetCredentialRequest request = requestBuilder.build();
            credentialManager.getCredentialAsync(this, request, null, androidx.core.content.ContextCompat.getMainExecutor(this),
                    new androidx.credentials.CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                        @Override
                        public void onResult(@NonNull GetCredentialResponse response) {
                            Credential credential = response.getCredential();
                            if (!(credential instanceof CustomCredential)
                                    || !GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(credential.getType())) {
                                finishSignInFailure("Google returned an unsupported sign-in response.");
                                return;
                            }
                            try {
                                GoogleIdTokenCredential googleCredential = GoogleIdTokenCredential.createFrom(credential.getData());
                                String token = googleCredential.getIdToken();
                                if (token == null || token.isEmpty()) {
                                    finishSignInFailure("Google did not return an account token. Please try again.");
                                    return;
                                }
                                firebaseAuth.signInWithCredential(GoogleAuthProvider.getCredential(token, null))
                                        .addOnCompleteListener(MainActivity.this, task -> {
                                            if (!task.isSuccessful()) {
                                                finishSignInFailure("Firebase sign-in failed. Check the Google provider setup, then try again.");
                                                return;
                                            }
                                            completeFirebaseSignIn();
                                        });
                            } catch (Exception error) {
                                finishSignInFailure("Could not read the Google sign-in response.");
                            }
                        }

                        @Override
                        public void onError(@NonNull GetCredentialException error) {
                            boolean userRequestedPicker;
                            synchronized (authLock) { userRequestedPicker = interactiveSignInRequested; }
                            if (silentFirst && userRequestedPicker) {
                                requestGoogleCredential(false);
                            } else if (error instanceof androidx.credentials.exceptions.NoCredentialException) {
                                finishSignInFailure("No Google account is available for sign-in on this device.");
                            } else {
                                finishSignInFailure(error.getMessage() == null ? "Google sign-in was cancelled." : error.getMessage());
                            }
                        }
                    });
        } catch (Exception error) {
            boolean userRequestedPicker;
            synchronized (authLock) { userRequestedPicker = interactiveSignInRequested; }
            if (silentFirst && userRequestedPicker) requestGoogleCredential(false);
            else finishSignInFailure(error.getMessage() == null ? "Could not start Google sign-in." : error.getMessage());
        }
    }

    private void completeFirebaseSignIn() {
        FirebaseUser user = firebaseAuth.getCurrentUser();
        if (user == null) {
            finishSignInFailure("Firebase could not load the signed-in account. Please try again.");
            return;
        }
        user.getIdToken(true).addOnCompleteListener(this, task -> {
            if (!task.isSuccessful() || task.getResult() == null || task.getResult().getToken() == null) {
                finishSignInFailure("Firebase could not verify this sign-in. Please try again.");
                return;
            }
            String token = task.getResult().getToken();
            idToken = token;
            saveAuthToken(token, false);
            postAppsScript(AUTH_CHECK_CALLBACK, "getAccountInfo", "[]", token);
        });
    }

    private String authMessage(Exception error) {
        String message = error == null ? "" : error.getMessage();
        String lower = message == null ? "" : message.toLowerCase(Locale.ROOT);
        if (lower.contains("invalid credential") || lower.contains("password is invalid")) return "Email or password is incorrect.";
        if (lower.contains("email address is already in use")) return "This email already has an account. Sign in instead.";
        if (lower.contains("badly formatted")) return "Enter a valid email address.";
        if (lower.contains("at least 6 characters")) return "Use a password with at least 6 characters.";
        return message == null || message.trim().isEmpty() ? "Firebase sign-in failed. Check your connection and try again." : message;
    }

    private byte[] decodePdf(String base64) {
        if (base64 == null || base64.length() > 8_500_000) throw new IllegalArgumentException("PDF is too large to handle.");
        byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
        if (bytes.length < 5 || bytes[0] != '%' || bytes[1] != 'P' || bytes[2] != 'D' || bytes[3] != 'F')
            throw new IllegalArgumentException("The invoice PDF could not be read.");
        return bytes;
    }

    private String safePdfName(String name) {
        String safe = name == null ? "Invoice.pdf" : name.replaceAll("[^a-zA-Z0-9._ -]", "_").trim();
        if (safe.isEmpty()) safe = "Invoice.pdf";
        if (!safe.toLowerCase(Locale.ROOT).endsWith(".pdf")) safe += ".pdf";
        return safe;
    }

    private void savePdf(String base64, String name) {
        try {
            saveToDownloads(decodePdf(base64), safePdfName(name), "application/pdf");
        } catch (Exception error) {
            Toast.makeText(this, error.getMessage() == null ? "Could not save invoice PDF." : error.getMessage(), Toast.LENGTH_LONG).show();
        }
    }

    private void saveToDownloads(byte[] bytes, String name, String mimeType) throws Exception {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ContentValues values = new ContentValues();
            values.put(MediaStore.Downloads.DISPLAY_NAME, name);
            values.put(MediaStore.Downloads.MIME_TYPE, mimeType);
            values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
            values.put(MediaStore.Downloads.IS_PENDING, 1);
            Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
            if (uri == null) throw new java.io.IOException("Could not create the file in Downloads.");
            try (OutputStream output = getContentResolver().openOutputStream(uri)) {
                if (output == null) throw new java.io.IOException("Could not open the file in Downloads.");
                output.write(bytes);
            } catch (Exception error) {
                getContentResolver().delete(uri, null, null);
                throw error;
            }
            ContentValues ready = new ContentValues();
            ready.put(MediaStore.Downloads.IS_PENDING, 0);
            getContentResolver().update(uri, ready, null, null);
            Toast.makeText(this, "Saved to Downloads: " + name, Toast.LENGTH_LONG).show();
            return;
        }
        if (checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
            pendingLocalSaveBytes = bytes;
            pendingLocalSaveName = name;
            requestPermissions(new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE}, LOCAL_SAVE_PERMISSION_REQUEST);
            return;
        }
        writeLegacyDownload(bytes, name);
    }

    private void writeLegacyDownload(byte[] bytes, String name) throws Exception {
        File directory = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
        if (!directory.exists() && !directory.mkdirs()) throw new java.io.IOException("Could not open Downloads.");
        File file = new File(directory, name);
        try (FileOutputStream output = new FileOutputStream(file)) { output.write(bytes); }
        Toast.makeText(this, "Saved to Downloads: " + name, Toast.LENGTH_LONG).show();
    }

    private android.graphics.pdf.PdfDocument.Page startLedgerHistoryPage(android.graphics.pdf.PdfDocument document, int number, String customer, String title, String period) {
        android.graphics.pdf.PdfDocument.Page page = document.startPage(new android.graphics.pdf.PdfDocument.PageInfo.Builder(595,842,number).create());
        android.graphics.Paint heading = new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG);
        heading.setColor(android.graphics.Color.rgb(23,57,87));heading.setTextSize(17);
        heading.setTypeface(android.graphics.Typeface.create(android.graphics.Typeface.DEFAULT,android.graphics.Typeface.BOLD));
        page.getCanvas().drawText(title,36,43,heading);
        heading.setTextSize(11);page.getCanvas().drawText(customer,36,64,heading);
        heading.setColor(android.graphics.Color.GRAY);heading.setTextSize(9);
        page.getCanvas().drawText(period+" · Page " + number,36,819,heading);
        return page;
    }

    private void createAndShareLedgerHistory(String payload) {
        android.graphics.pdf.PdfDocument document = new android.graphics.pdf.PdfDocument();
        try {
            JSONObject request = new JSONObject(payload);
            if(request.optJSONArray("rows")!=null && request.optJSONObject("summary")!=null) {
                byte[] pdf=LedgerStatementPdf.render(request);
                String encoded=android.util.Base64.encodeToString(pdf,android.util.Base64.NO_WRAP);
                String name=request.optString("fileName","Ledger_Statement.pdf");
                runOnUiThread(()->{if("save".equals(request.optString("action")))savePdfAndOpen(encoded,name);else if("open".equals(request.optString("action")))openPdf(encoded,name);else sharePdf(encoded,name);});
                return;
            }
            JSONArray statements=request.optJSONArray("statements");
            if(statements==null)statements=new JSONArray().put(request);
            if(statements.length()<1||statements.length()>50)throw new IllegalArgumentException("Select between 1 and 50 customers.");
            int number=1;
            for(int section=0;section<statements.length();section++){
            JSONObject statement=statements.getJSONObject(section);
            String customer = statement.optString("customer", "Customer");
            String title=statement.optString("title","Complete transaction history"),period=statement.optString("period","All dates");
            JSONArray lines = statement.getJSONArray("lines");
            android.graphics.Paint text = new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG);
            text.setColor(android.graphics.Color.rgb(34,51,74));text.setTextSize(10);
            float y=91;
            android.graphics.pdf.PdfDocument.Page page=startLedgerHistoryPage(document,number,customer,title,period);
            for(int i=0;i<lines.length();i++) {
                for(String logicalLine:lines.optString(i, "").split("\\n",-1)) {
                    String remaining=logicalLine;
                    do {
                        if(y>782){document.finishPage(page);page=startLedgerHistoryPage(document,++number,customer,title,period);y=91;}
                        int count=remaining.isEmpty()?0:text.breakText(remaining,true,523,null);
                        if(count==0&&!remaining.isEmpty())count=1;
                        if(count<remaining.length()){int space=remaining.lastIndexOf(' ',count);if(space>0)count=space;}
                        page.getCanvas().drawText(remaining.substring(0,count),36,y,text);y+=15;
                        remaining=remaining.substring(count).trim();
                    } while(!remaining.isEmpty());
                }
            }
            document.finishPage(page);number++;
            }
            java.io.ByteArrayOutputStream bytes=new java.io.ByteArrayOutputStream();document.writeTo(bytes);
            String base64=android.util.Base64.encodeToString(bytes.toByteArray(),android.util.Base64.NO_WRAP);
            String name=request.optString("fileName","Ledger_Statements.pdf");
            runOnUiThread(()->sharePdf(base64,name));
        } catch(Exception error) {
            runOnUiThread(()->Toast.makeText(this,"Could not prepare statement: "+error.getMessage(),Toast.LENGTH_LONG).show());
        } finally { document.close(); }
    }

    private void sharePdf(String base64, String name) {
        try {
            byte[] bytes = decodePdf(base64);
            File dir = new File(getCacheDir(), "shared-docs");
            if (!dir.exists() && !dir.mkdirs()) throw new java.io.IOException("Could not prepare invoice sharing.");
            File shareDir = new File(dir, java.util.UUID.randomUUID().toString());
            if (!shareDir.mkdirs()) throw new java.io.IOException("Could not prepare invoice sharing.");
            File file = new File(shareDir, safePdfName(name));
            try (FileOutputStream output = new FileOutputStream(file)) { output.write(bytes); }
            Uri uri = FileProvider.getUriForFile(this, getPackageName() + ".fileprovider", file);
            Intent intent = new Intent(Intent.ACTION_SEND);
            intent.setType("application/pdf");
            intent.putExtra(Intent.EXTRA_STREAM, uri);
            intent.setClipData(ClipData.newUri(getContentResolver(), "Invoice PDF", uri));
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            intent.setPackage("com.whatsapp");
            try {
                startActivity(intent);
            } catch (ActivityNotFoundException noWhatsApp) {
                intent.setPackage("com.whatsapp.w4b");
                try {
                    startActivity(intent);
                } catch (ActivityNotFoundException noWhatsAppBusiness) {
                    intent.setPackage(null);
                    startActivity(Intent.createChooser(intent, "Share invoice PDF"));
                }
            }
        } catch (Exception error) {
            Toast.makeText(this, error.getMessage() == null ? "Could not share invoice PDF." : error.getMessage(), Toast.LENGTH_LONG).show();
        }
    }

    private String safeSharedImageName(String name) {
        String safe = name == null ? "Sales-Bill.jpg" : name.replaceAll("[^a-zA-Z0-9._ -]", "_").trim();
        if (safe.isEmpty()) safe = "Sales-Bill.jpg";
        if (!safe.toLowerCase(Locale.ROOT).endsWith(".jpg") && !safe.toLowerCase(Locale.ROOT).endsWith(".jpeg")) safe += ".jpg";
        return safe;
    }

    private void saveImage(String base64, String name, String mimeType) {
        try {
            if (base64 == null || base64.length() > 4_500_000) throw new IllegalArgumentException("The bill image is too large to save.");
            String type = "image/png".equals(mimeType) ? "image/png" : "image/jpeg";
            byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
            boolean validPng = bytes.length >= 8 && (bytes[0] & 0xff) == 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4e && bytes[3] == 0x47;
            boolean validJpeg = bytes.length >= 4 && (bytes[0] & 0xff) == 0xff && (bytes[1] & 0xff) == 0xd8;
            if (bytes.length > 3_000_000 || ("image/png".equals(type) ? !validPng : !validJpeg)) {
                throw new IllegalArgumentException("The bill image could not be read.");
            }
            String safeName = name == null ? "Sales-Bill.png" : name.replaceAll("[^a-zA-Z0-9._ -]", "_").trim();
            if (safeName.isEmpty()) safeName = "Sales-Bill.png";
            String extension = "image/png".equals(type) ? ".png" : ".jpg";
            if (!safeName.toLowerCase(Locale.ROOT).endsWith(extension)) safeName += extension;
            saveToDownloads(bytes, safeName, type);
        } catch (Exception error) {
            Toast.makeText(this, error.getMessage() == null ? "Could not save bill picture." : error.getMessage(), Toast.LENGTH_LONG).show();
        }
    }

    private void shareImage(String base64, String name, String text) {
        try {
            if (base64 == null || base64.length() > 4_500_000) throw new IllegalArgumentException("The bill image is too large to share.");
            byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
            if (bytes.length < 4 || bytes.length > 3_000_000 || (bytes[0] & 0xff) != 0xff || (bytes[1] & 0xff) != 0xd8) {
                throw new IllegalArgumentException("The bill JPG could not be read.");
            }
            File dir = new File(getCacheDir(), "shared-docs");
            if (!dir.exists() && !dir.mkdirs()) throw new java.io.IOException("Could not prepare bill image sharing.");
            File file = new File(dir, java.util.UUID.randomUUID().toString() + "-" + safeSharedImageName(name));
            try (FileOutputStream output = new FileOutputStream(file)) { output.write(bytes); }
            Uri uri = FileProvider.getUriForFile(this, getPackageName() + ".fileprovider", file);
            Intent intent = new Intent(Intent.ACTION_SEND);
            intent.setType("image/jpeg");
            intent.putExtra(Intent.EXTRA_STREAM, uri);
            // Share the JPG stream alone so receiving apps cannot select a text-only payload.
            intent.setClipData(ClipData.newUri(getContentResolver(), "Sales Bill JPG", uri));
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivity(Intent.createChooser(intent, "Share Sales Bill JPG"));
        } catch (Exception error) {
            Toast.makeText(this, error.getMessage() == null ? "Could not share Sales Bill JPG." : error.getMessage(), Toast.LENGTH_LONG).show();
        }
    }

    private void openPdf(String base64, String name) {
        try {
            byte[] bytes = decodePdf(base64);
            File dir = new File(getCacheDir(), "invoice-preview");
            if (!dir.exists() && !dir.mkdirs()) throw new java.io.IOException("Could not prepare invoice preview.");
            File file = new File(dir, safePdfName(name));
            try (FileOutputStream output = new FileOutputStream(file)) { output.write(bytes); }
            Uri uri = FileProvider.getUriForFile(this, getPackageName() + ".fileprovider", file);
            Intent intent = new Intent(Intent.ACTION_VIEW);
            intent.setDataAndType(uri, "application/pdf");
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivity(intent);
        } catch (Exception error) {
            Toast.makeText(this, "Could not open the invoice PDF. Try Share PDF or Save as PDF.", Toast.LENGTH_LONG).show();
        }
    }

    private void printPdf(String base64, String name) {
        try {
            byte[] bytes = decodePdf(base64);
            PrintManager printManager = (PrintManager) getSystemService(PRINT_SERVICE);
            if (printManager == null) throw new java.io.IOException("Printing is not available on this device.");
            String jobName = safePdfName(name).replaceFirst("(?i)\\.pdf$", "");
            printManager.print(jobName, new PrintDocumentAdapter() {
                @Override
                public void onLayout(PrintAttributes oldAttributes, PrintAttributes newAttributes,
                                     CancellationSignal cancellationSignal, LayoutResultCallback callback, Bundle extras) {
                    if (cancellationSignal.isCanceled()) { callback.onLayoutCancelled(); return; }
                    PrintDocumentInfo info = new PrintDocumentInfo.Builder(safePdfName(name))
                            .setContentType(PrintDocumentInfo.CONTENT_TYPE_DOCUMENT)
                            .setPageCount(PrintDocumentInfo.PAGE_COUNT_UNKNOWN).build();
                    callback.onLayoutFinished(info, !newAttributes.equals(oldAttributes));
                }

                @Override
                public void onWrite(PageRange[] pages, ParcelFileDescriptor destination,
                                    CancellationSignal cancellationSignal, WriteResultCallback callback) {
                    try (OutputStream output = new FileOutputStream(destination.getFileDescriptor())) {
                        if (cancellationSignal.isCanceled()) { callback.onWriteCancelled(); return; }
                        output.write(bytes);
                    } catch (Exception error) {
                        callback.onWriteFailed(error.getMessage());
                        return;
                    }
                    try { destination.close(); } catch (Exception ignored) { }
                    callback.onWriteFinished(new PageRange[]{PageRange.ALL_PAGES});
                }
            }, new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build());
        } catch (Exception error) {
            Toast.makeText(this, error.getMessage() == null ? "Could not start printing." : error.getMessage(), Toast.LENGTH_LONG).show();
        }
    }

    private byte[] decodeExcel(String base64) {
        if (base64 == null || base64.length() > 12_000_000) throw new IllegalArgumentException("Excel report is too large to handle.");
        byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
        if (bytes.length < 4 || bytes[0] != 'P' || bytes[1] != 'K')
            throw new IllegalArgumentException("The Excel report could not be read.");
        return bytes;
    }

    private String safeExcelName(String name) {
        String safe = name == null ? "GST-Report.xlsx" : name.replaceAll("[^a-zA-Z0-9._ -]", "_").trim();
        if (safe.isEmpty()) safe = "GST-Report.xlsx";
        if (!safe.toLowerCase(Locale.ROOT).endsWith(".xlsx")) safe += ".xlsx";
        return safe;
    }

    private void saveExcel(String base64, String name) {
        try {
            saveToDownloads(decodeExcel(base64), safeExcelName(name), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        } catch (Exception error) {
            Toast.makeText(this, error.getMessage() == null ? "Could not save GST Excel report." : error.getMessage(), Toast.LENGTH_LONG).show();
        }
    }

    private void shareExcel(String base64, String name) {
        try {
            byte[] bytes = decodeExcel(base64);
            String safeName = safeExcelName(name);
            File dir = new File(getCacheDir(), "shared-docs");
            if (!dir.exists() && !dir.mkdirs()) throw new java.io.IOException("Could not prepare Excel sharing.");
            File file = new File(dir, safeName);
            try (FileOutputStream output = new FileOutputStream(file)) { output.write(bytes); }
            Uri uri = FileProvider.getUriForFile(this, getPackageName() + ".fileprovider", file);
            Intent intent = new Intent(Intent.ACTION_SEND);
            intent.setType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
            intent.putExtra(Intent.EXTRA_STREAM, uri);
            intent.putExtra(Intent.EXTRA_SUBJECT, safeName);
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivity(Intent.createChooser(intent, "Share GST Excel report"));
        } catch (Exception error) {
            Toast.makeText(this, error.getMessage() == null ? "Could not share GST Excel report." : error.getMessage(), Toast.LENGTH_LONG).show();
        }
    }

    private String safeVCardName(String name) {
        String safe = name == null ? "Business-Card.vcf" : name.replaceAll("[^a-zA-Z0-9._ -]", "_").trim();
        if (safe.isEmpty()) safe = "Business-Card.vcf";
        if (!safe.toLowerCase(Locale.ROOT).endsWith(".vcf")) safe += ".vcf";
        return safe;
    }

    private void shareVCard(String base64, String name) {
        try {
            if (base64 == null || base64.length() > 120_000) throw new IllegalArgumentException("Business card is too large.");
            byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
            if (bytes.length == 0 || bytes.length > 90_000) throw new IllegalArgumentException("Business card could not be read.");
            File dir = new File(getCacheDir(), "shared-docs");
            if (!dir.exists() && !dir.mkdirs()) throw new java.io.IOException("Could not prepare business card sharing.");
            File file = new File(dir, safeVCardName(name));
            try (FileOutputStream output = new FileOutputStream(file)) { output.write(bytes); }
            Uri uri = FileProvider.getUriForFile(this, getPackageName() + ".fileprovider", file);
            Intent intent = new Intent(Intent.ACTION_SEND);
            intent.setType("text/vcard");
            intent.putExtra(Intent.EXTRA_STREAM, uri);
            intent.putExtra(Intent.EXTRA_SUBJECT, "Business card");
            intent.setClipData(ClipData.newUri(getContentResolver(), "Business card", uri));
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivity(Intent.createChooser(intent, "Share business card"));
        } catch (Exception error) {
            Toast.makeText(this, error.getMessage() == null ? "Could not share business card." : error.getMessage(), Toast.LENGTH_LONG).show();
        }
    }

    private void finishSignInFailure(String message) {
        idToken = loadAuthToken();
        ArrayList<PendingServerCall> failed = new ArrayList<>();
        synchronized (authLock) {
            signInInProgress = false;
            interactiveSignInRequested = false;
            silentSessionRefreshInProgress = false;
            while (!callsWaitingForSignIn.isEmpty()) failed.add(callsWaitingForSignIn.removeFirst());
            while(!firestoreWaitingForSignIn.isEmpty())notifyFirestoreFailure(firestoreWaitingForSignIn.removeFirst().callbackId,failure(message));
        }
        JSONObject response = failure(message);
        for (PendingServerCall call : failed) deliver(call.callbackId, response);
        notifyAccountAuthState(response);
    }

    private void postAppsScript(String callbackId, String method, String argsJson, String token) {
        postAppsScript(callbackId, method, argsJson, token, 0);
    }

    private void postAppsScript(String callbackId, String method, String argsJson, String token, int authAttempt) {
        final int requestGeneration = accountGeneration;
        networkExecutor.execute(() -> {
            JSONObject result;
            boolean retryAccountCheck = false;
            boolean accountCheck = "getAccountInfo".equals(method);
            HttpURLConnection connection = null;
            try {
                int connectTimeout = accountCheck ? 12000 : 20000;
                int readTimeout = accountCheck ? 20000 : 45000;
                JSONArray args = new JSONArray(argsJson == null ? "[]" : argsJson);
                JSONObject payload = new JSONObject();
                payload.put("idToken", token);
                payload.put("workspaceVersion", 1);
                payload.put("dataBackend", "firestore");
                payload.put("method", method);
                payload.put("args", args);

                connection = (HttpURLConnection) new URL(BuildConfig.API_URL).openConnection();
                connection.setRequestMethod("POST");
                connection.setConnectTimeout(connectTimeout);
                connection.setReadTimeout(readTimeout);
                // Apps Script ContentService returns its body through a 302 to
                // script.googleusercontent.com. HttpURLConnection otherwise
                // repeats the POST at that URL, which returns a Drive HTML 404.
                connection.setInstanceFollowRedirects(false);
                connection.setDoOutput(true);
                connection.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                connection.setRequestProperty("Accept", "application/json");
                byte[] body = payload.toString().getBytes(StandardCharsets.UTF_8);
                try (OutputStream stream = connection.getOutputStream()) { stream.write(body); }

                int status = connection.getResponseCode();
                int redirectCount = 0;
                String requestMethod = "POST";
                while (status == HttpURLConnection.HTTP_MOVED_PERM
                        || status == HttpURLConnection.HTTP_MOVED_TEMP
                        || status == HttpURLConnection.HTTP_SEE_OTHER
                        || status == 307 || status == 308) {
                    if (++redirectCount > 5) {
                        throw new java.io.IOException("Account service redirected too many times.");
                    }
                    String location = connection.getHeaderField("Location");
                    URL previousUrl = connection.getURL();
                    connection.disconnect();
                    if (location == null || location.trim().isEmpty()) {
                        throw new java.io.IOException("Account service returned an empty redirect.");
                    }
                    URL redirectUrl = new URL(previousUrl, location);
                    requestMethod = AppsScriptRedirectPolicy.requestMethod(redirectUrl, status, requestMethod);
                    connection = (HttpURLConnection) redirectUrl.openConnection();
                    connection.setRequestMethod(requestMethod);
                    connection.setConnectTimeout(connectTimeout);
                    connection.setReadTimeout(readTimeout);
                    connection.setInstanceFollowRedirects(false);
                    connection.setRequestProperty("Accept", "application/json");
                    if ("POST".equals(requestMethod)) {
                        connection.setDoOutput(true);
                        connection.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                        try (OutputStream stream = connection.getOutputStream()) { stream.write(body); }
                    }
                    status = connection.getResponseCode();
                }
                InputStream input = status >= 200 && status < 300 ? connection.getInputStream() : connection.getErrorStream();
                String responseText = readAll(input);
                connection.disconnect();
                connection = null;
                if (status < 200 || status >= 300) {
                    throw new java.io.IOException("Account service request failed (HTTP " + status + ").");
                }
                if (!responseText.trim().startsWith("{")) {
                    throw new java.io.IOException("Account service returned a webpage instead of JSON. Check the API deployment.");
                }
                if (requestGeneration != accountGeneration) return;
                JSONObject envelope = new JSONObject(responseText);
                if (!envelope.optBoolean("ok", false)) {
                    String error = envelope.optString("error", "The request failed.");
                    String normalizedError = error.toLowerCase(Locale.ROOT);
                    if (normalizedError.contains("sign-in expired")) {
                        idToken = null;
                        clearAuthToken();
                        boolean queuedForRefresh = false;
                        boolean startRefresh = false;
                        if (!AUTH_CHECK_CALLBACK.equals(callbackId) && hasSignedInBefore()) {
                            synchronized (authLock) {
                                if (signInInProgress) {
                                    callsWaitingForSignIn.addLast(new PendingServerCall(callbackId, method, argsJson));
                                    queuedForRefresh = true;
                                } else {
                                    signInInProgress = true;
                                    interactiveSignInRequested = false;
                                    silentSessionRefreshInProgress = true;
                                    callsWaitingForSignIn.addLast(new PendingServerCall(callbackId, method, argsJson));
                                    queuedForRefresh = true;
                                    startRefresh = true;
                                }
                            }
                        }
                        if (startRefresh) runOnUiThread(MainActivity.this::refreshSavedGoogleSession);
                        if (queuedForRefresh) return;
                        synchronized (authLock) { interactiveSignInRequested = false; }
                        result = failure("Your Google session expired. Tap Sign in with Google to reconnect.");
                        deliver(callbackId, result);
                        return;
                    }
                    boolean temporaryAuthFailure = normalizedError.contains("could not be verified")
                            || normalizedError.contains("temporarily unavailable")
                            || normalizedError.contains("service unavailable");
                    retryAccountCheck = accountCheck && authAttempt < 2 && temporaryAuthFailure;
                    if (accountCheck && !temporaryAuthFailure) {
                        // Expired, disallowed, or otherwise rejected credentials must
                        // not be retried forever from encrypted local storage.
                        idToken = null;
                        clearAuthToken();
                    }
                    result = failure(error);
                } else {
                    result = new JSONObject().put("ok", true).put("result", envelope.opt("result"));
                    if ("getAccountInfo".equals(method)) {
                        idToken = token;
                        saveAuthToken(token, true);
                    }
                }
            } catch (Exception error) {
                if (connection != null) connection.disconnect();
                String message = error.getMessage() == null ? "Could not connect to the account service." : error.getMessage();
                boolean dnsFailure = message.toLowerCase(Locale.ROOT).contains("unable to resolve host")
                        || message.toLowerCase(Locale.ROOT).contains("unknownhostexception");
                if (dnsFailure) {
                    message = accountCheck
                            ? "Google could not be reached to verify sign-in. Check Wi-Fi/mobile data or Private DNS, then tap Try again. Your account has not been signed out."
                            : "Google could not be reached to sync. Check Wi-Fi/mobile data or Private DNS, then retry.";
                }
                result = failure(message);
                // Retrying read-only snapshots cannot create duplicate transactions.
                boolean ledgerRead = "getLedgerSnapshot".equals(method)
                        || "getLedgerOverview".equals(method) || "getLedger".equals(method) || "listLedgerCustomers".equals(method);
                retryAccountCheck = (accountCheck || (ledgerRead && dnsFailure)) && authAttempt < 2;
            }
            if (requestGeneration != accountGeneration) return;
            if (retryAccountCheck) {
                try { Thread.sleep(500L << authAttempt); }
                catch (InterruptedException interrupted) { Thread.currentThread().interrupt(); }
                postAppsScript(callbackId, method, argsJson, token, authAttempt + 1);
                return;
            }
            deliver(callbackId, result);
        });
    }

    private JSONObject failure(String message) {
        try { return new JSONObject().put("ok", false).put("error", message); }
        catch (JSONException ignored) { return new JSONObject(); }
    }

    private SharedPreferences authPreferences() {
        return getSharedPreferences(AUTH_PREFS, MODE_PRIVATE);
    }

    private SecretKey getOrCreateAuthKey() throws Exception {
        KeyStore keyStore = KeyStore.getInstance("AndroidKeyStore");
        keyStore.load(null);
        java.security.Key existing = keyStore.getKey(AUTH_KEY_ALIAS, null);
        if (existing instanceof SecretKey) return (SecretKey) existing;
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(AUTH_KEY_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setRandomizedEncryptionRequired(true)
                .build());
        return generator.generateKey();
    }

    private long tokenExpiryMillis(String token) {
        try {
            String[] parts = token.split("\\.");
            if (parts.length != 3) return 0;
            byte[] payload = Base64.decode(parts[1], Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING);
            long expirySeconds = new JSONObject(new String(payload, StandardCharsets.UTF_8)).optLong("exp", 0);
            return expirySeconds * 1000L;
        } catch (Exception ignored) { return 0; }
    }

    private void saveAuthToken(String token, boolean verified) {
        try {
            long expiresAt = tokenExpiryMillis(token);
            if (expiresAt <= System.currentTimeMillis() + 60_000L) { clearAuthToken(); return; }
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, getOrCreateAuthKey());
            byte[] encrypted = cipher.doFinal(token.getBytes(StandardCharsets.UTF_8));
            byte[] packed = new byte[cipher.getIV().length + encrypted.length];
            System.arraycopy(cipher.getIV(), 0, packed, 0, cipher.getIV().length);
            System.arraycopy(encrypted, 0, packed, cipher.getIV().length, encrypted.length);
            SharedPreferences.Editor editor = authPreferences().edit()
                    .putString("token", Base64.encodeToString(packed, Base64.NO_WRAP))
                    .putLong("expiresAt", expiresAt);
            if (verified) editor.putBoolean("hasSignedIn", true);
            editor.apply();
        } catch (Exception ignored) { clearAuthToken(); }
    }

    @Nullable
    private String loadAuthToken() {
        try {
            SharedPreferences prefs = authPreferences();
            long expiresAt = prefs.getLong("expiresAt", 0);
            if (expiresAt <= System.currentTimeMillis() + 60_000L) { clearAuthToken(); return null; }
            byte[] packed = Base64.decode(prefs.getString("token", ""), Base64.NO_WRAP);
            if (packed.length <= 12) { clearAuthToken(); return null; }
            byte[] iv = new byte[12], encrypted = new byte[packed.length - 12];
            System.arraycopy(packed, 0, iv, 0, iv.length);
            System.arraycopy(packed, iv.length, encrypted, 0, encrypted.length);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, getOrCreateAuthKey(), new GCMParameterSpec(128, iv));
            String token = new String(cipher.doFinal(encrypted), StandardCharsets.UTF_8);
            if (tokenExpiryMillis(token) <= System.currentTimeMillis() + 60_000L) { clearAuthToken(); return null; }
            return token;
        } catch (Exception ignored) { clearAuthToken(); return null; }
    }

    private void clearAuthToken() {
        authPreferences().edit().remove("token").remove("expiresAt").apply();
    }

    private boolean hasSignedInBefore() {
        return authPreferences().getBoolean("hasSignedIn", false);
    }

    private void deliver(String callbackId, JSONObject response) {
        if (AUTH_CHECK_CALLBACK.equals(callbackId)) {
            completeSignIn(response);
            return;
        }
        if (callbackId == null || webView == null) return;
        runOnUiThread(() -> {
            if (webView == null) return;
            String script = "window.__mobileBridgeResult && window.__mobileBridgeResult("
                    + JSONObject.quote(callbackId) + "," + response.toString() + ");";
            webView.evaluateJavascript(script, null);
        });
    }

    private void completeSignIn(JSONObject response) {
        ArrayList<PendingServerCall> ready = new ArrayList<>();
        ArrayList<PendingServerCall> firestoreReady = new ArrayList<>();
        synchronized (authLock) {
            signInInProgress = false;
            interactiveSignInRequested = false;
            silentSessionRefreshInProgress = false;
            while (!callsWaitingForSignIn.isEmpty()) ready.add(callsWaitingForSignIn.removeFirst());
            while (!firestoreWaitingForSignIn.isEmpty()) firestoreReady.add(firestoreWaitingForSignIn.removeFirst());
        }
        if (response.optBoolean("ok", false)) authPreferences().edit().putBoolean("hasSignedIn", true).apply();
        if (!response.optBoolean("ok", false)) {
            if (idToken == null) idToken = loadAuthToken();
            for (PendingServerCall call : ready) deliver(call.callbackId, response);
            for(PendingServerCall call:firestoreReady)notifyFirestoreFailure(call.callbackId,response);
            notifyAccountAuthState(response);
            return;
        }
        JSONObject account = response.optJSONObject("result");
        String accountUid=account==null?"":account.optString("uid","");
        com.google.firebase.auth.FirebaseUser signedUser=firebaseAuth.getCurrentUser();
        if(signedUser==null||accountUid.isEmpty()||!accountUid.equals(signedUser.getUid())) {
            idToken=null;clearAuthToken();verifiedFirestoreUid="";
            authPreferences().edit().putString("storageAccountKey","guest").remove("verifiedFirestoreUid").remove("hasSignedIn").apply();
            JSONObject identityError=failure("Sign-in identity changed. Reconnect Google to verify your account.");
            for(PendingServerCall call:firestoreReady)notifyFirestoreFailure(call.callbackId,identityError);
            for(PendingServerCall call:ready)deliver(call.callbackId,identityError);
            try{identityError.put("signedOut",true);}catch(JSONException ignored){}notifyAccountAuthState(identityError);return;
        }
        verifiedFirestoreUid=accountUid;
        authPreferences().edit().putString("verifiedFirestoreUid",accountUid).apply();
        String newKey = account == null ? "" : account.optString("accountKey", "");
        String oldKey = authPreferences().getString("storageAccountKey", "guest");
        boolean changedAccount = !newKey.isEmpty() && !newKey.equals(oldKey);
        if (!newKey.isEmpty()) authPreferences().edit().putString("storageAccountKey", newKey).apply();
        if (changedAccount) accountGeneration++;
        networkExecutor.execute(()->{try{new FirebaseRecordStore(firebaseAuth).execute("profile","{}");}catch(Exception ignored){}});
        notifyAccountAuthState(response);
        // Reload with the verified account's cache. Never replay an old account's queued writes.
        if (changedAccount) return;
        for(PendingServerCall call:firestoreReady)new MobileBridge().invokeFirestoreCall(call.callbackId,call.method,call.argsJson);
        String token = idToken;
        for (PendingServerCall call : ready) {
            if ("getAccountInfo".equals(call.method)) deliver(call.callbackId, response);
            else postAppsScript(call.callbackId, call.method, call.argsJson, token);
        }
    }

    private void stopFirestoreListeners(){for(com.google.firebase.firestore.ListenerRegistration listener:firestoreListeners)listener.remove();firestoreListeners.clear();firestoreWatchUid="";}
    private void watchFirestoreTables(String uid){
        if(uid.equals(firestoreWatchUid))return;stopFirestoreListeners();firestoreWatchUid=uid;final int generation=accountGeneration;
        for(String table:new String[]{"InvoiceData","Customers","Ledger","Ledger_Parties","Bills","Settings"}){
            final long[] previous={-1};
            firestoreListeners.add(com.google.firebase.firestore.FirebaseFirestore.getInstance().collection("users").document(uid).collection("tables").document(table).addSnapshotListener((snapshot,error)->{
                if(error!=null||snapshot==null||!snapshot.exists()||generation!=accountGeneration)return;
                Long value=snapshot.getLong("revision");if(value==null)return;long old=previous[0];previous[0]=value;
                if(old<0||old==value||snapshot.getMetadata().hasPendingWrites())return;
                schedulePhoneSync(uid,false);
            }));
        }
    }
    private void notifyFirestoreFailure(String callbackId,JSONObject response) {
        runOnUiThread(()->{if(webView!=null)webView.evaluateJavascript("window.__firestoreResult && window.__firestoreResult("+JSONObject.quote(callbackId)+","+response.toString()+");",null);});
    }

    private void notifyAccountAuthState(JSONObject response) {
        if (webView == null) return;
        String script = "window.__mobileAuthState && window.__mobileAuthState(" + response.toString() + ");";
        runOnUiThread(() -> {
            if (webView != null) webView.evaluateJavascript(script, null);
        });
    }

    private String readAll(@Nullable InputStream input) throws Exception {
        if (input == null) return "{}";
        StringBuilder text = new StringBuilder();
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(input, StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) text.append(line);
        }
        return text.toString();
    }

    private void openExternal(Uri uri) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (Exception noHandler) {
            Toast.makeText(this, "No app is available to open this link.", Toast.LENGTH_SHORT).show();
        }
    }

    private void enqueueDownload(String url, String disposition, String mimeType) {
        try {
            Uri uri = Uri.parse(url);
            DownloadManager.Request request = new DownloadManager.Request(uri)
                    .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                    .setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName(disposition, uri))
                    .setMimeType(mimeType);
            DownloadManager manager = (DownloadManager) getSystemService(DOWNLOAD_SERVICE);
            if (manager != null) {
                manager.enqueue(request);
                Toast.makeText(this, "Download started. Check Downloads.", Toast.LENGTH_SHORT).show();
            }
        } catch (Exception error) {
            Toast.makeText(this, "Could not start download.", Toast.LENGTH_SHORT).show();
        }
    }

    private String fileName(String disposition, Uri uri) {
        if (disposition != null) {
            int at = disposition.toLowerCase(Locale.ROOT).indexOf("filename=");
            if (at >= 0) {
                String name = disposition.substring(at + 9).replace("\"", "").trim();
                int semicolon = name.indexOf(';');
                if (semicolon >= 0) name = name.substring(0, semicolon).trim();
                if (!name.isEmpty()) return name.replaceAll("[^a-zA-Z0-9._-]", "_");
            }
        }
        String path = uri.getLastPathSegment();
        return path == null || path.isEmpty() ? "invoice-download" : path.replaceAll("[^a-zA-Z0-9._-]", "_");
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if(requestCode==PHONE_BACKUP_SAVE_REQUEST){
            final byte[] bytes=pendingPhoneBackupBytes;final String uid=pendingPhoneBackupUid;final int generation=pendingPhoneBackupGeneration;pendingPhoneBackupBytes=null;pendingPhoneBackupUid=null;
            if(generation!=accountGeneration||firebaseAuth.getCurrentUser()==null||!firebaseAuth.getCurrentUser().getUid().equals(uid))return;
            if(resultCode!=RESULT_OK||data==null||data.getData()==null||bytes==null){try{phoneBackupResult(new JSONObject().put("cancelled",true),generation);}catch(Exception ignored){}return;}
            final Uri destination=data.getData();networkExecutor.execute(()->{try{if(generation!=accountGeneration)return;try(OutputStream output=getContentResolver().openOutputStream(destination)){if(output==null)throw new java.io.IOException("Could not open the selected location.");output.write(bytes);}
                try{getContentResolver().takePersistableUriPermission(destination,Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_WRITE_URI_PERMISSION);}catch(Exception unavailable){/* Verification still runs now; future access may require choosing the file again. */}
                JSONObject checked;try(java.io.InputStream saved=getContentResolver().openInputStream(destination)){checked=BackupHealth.read(uid,saved);}
                if(!new JSONObject(new String(bytes,StandardCharsets.UTF_8)).getString("checksum").equals(checked.getString("checksum")))throw new java.io.IOException("Saved backup differs from the selected snapshot.");
                BackupHealth.verified(getApplicationContext(),uid,checked,destination.toString());phoneBackupResult(new JSONObject().put("saved",true).put("verified",true),generation);}catch(Exception error){try{phoneBackupResult(new JSONObject().put("error","Backup could not be saved and verified. Choose a local folder and retry."),generation);}catch(Exception ignored){}}});return;
        }
        if(requestCode==AppLockController.CREDENTIAL_REQUEST){if(appLock!=null)appLock.credentialResult(resultCode==RESULT_OK);return;}
        if (requestCode == CONTACT_PICK_REQUEST) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                try {
                    JSONObject contact = readPickedContact(data.getData());
                    if (webView != null) {
                        String script = "window.onMobileContactSelected&&window.onMobileContactSelected(JSON.parse(" + JSONObject.quote(contact.toString()) + "));";
                        webView.evaluateJavascript(script, null);
                    }
                } catch (Exception error) {
                    deliverPickedContactFailure("Could not read that contact. Please choose another contact.");
                }
            }
            return;
        }
        if (requestCode == PDF_SAVE_REQUEST) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null && pendingPdfBytes != null) {
                try (OutputStream output = getContentResolver().openOutputStream(data.getData())) {
                    if (output == null) throw new java.io.IOException("Could not open the selected location.");
                    output.write(pendingPdfBytes);
                    Toast.makeText(this, "Invoice PDF saved.", Toast.LENGTH_SHORT).show();
                } catch (Exception error) {
                    Toast.makeText(this, "Could not save invoice PDF.", Toast.LENGTH_LONG).show();
                }
            }
            pendingPdfBytes = null;
        }
        if (requestCode == EXCEL_SAVE_REQUEST) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null && pendingExcelBytes != null) {
                try (OutputStream output = getContentResolver().openOutputStream(data.getData())) {
                    if (output == null) throw new java.io.IOException("Could not open the selected location.");
                    output.write(pendingExcelBytes);
                    Toast.makeText(this, "GST Excel report saved.", Toast.LENGTH_SHORT).show();
                } catch (Exception error) {
                    Toast.makeText(this, "Could not save GST Excel report.", Toast.LENGTH_LONG).show();
                }
            }
            pendingExcelBytes = null;
            pendingExcelName = null;
        }
        if (requestCode == FILE_CHOOSER_REQUEST && fileChooserCallback != null) {
            Uri[] results = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
            if ((results == null || results.length == 0) && resultCode == RESULT_OK && data != null) {
                Uri single = data.getData();
                if (single != null) {
                    results = new Uri[]{ single };
                } else if (data.getClipData() != null && data.getClipData().getItemCount() > 0) {
                    Uri clipUri = data.getClipData().getItemAt(0).getUri();
                    if (clipUri != null) results = new Uri[]{ clipUri };
                }
            }
            if ((results == null || results.length == 0) && resultCode == RESULT_OK && pendingCameraUri != null) {
                try (android.content.res.AssetFileDescriptor afd = getContentResolver().openAssetFileDescriptor(pendingCameraUri, "r")) {
                    if (afd != null && afd.getLength() != 0) results = new Uri[]{ pendingCameraUri };
                } catch (Exception ignored) {}
            }
            pendingCameraUri = null;
            fileChooserCallback.onReceiveValue(results);
            fileChooserCallback = null;
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == CONTACT_PERMISSION_REQUEST) {
            if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
                openContactPicker();
            } else {
                deliverPickedContactFailure("Contacts access was not allowed. You can enable it in Android app settings and try again.");
            }
            return;
        }
        if (requestCode == STORAGE_PERMISSION_REQUEST && grantResults.length > 0
                && grantResults[0] == PackageManager.PERMISSION_GRANTED && pendingDownloadUrl != null) {
            enqueueDownload(pendingDownloadUrl, pendingDownloadName, pendingDownloadMime);
        } else if (requestCode == STORAGE_PERMISSION_REQUEST) {
            Toast.makeText(this, "Storage permission is needed to save downloads.", Toast.LENGTH_SHORT).show();
        } else if (requestCode == LOCAL_SAVE_PERMISSION_REQUEST) {
            if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED && pendingLocalSaveBytes != null) {
                try { writeLegacyDownload(pendingLocalSaveBytes, pendingLocalSaveName); }
                catch (Exception error) { Toast.makeText(this, "Could not save file to Downloads.", Toast.LENGTH_LONG).show(); }
            } else {
                Toast.makeText(this, "Storage permission is needed to save files to Downloads.", Toast.LENGTH_SHORT).show();
            }
            pendingLocalSaveBytes = null;
            pendingLocalSaveName = null;
        }
        pendingDownloadUrl = null;
        pendingDownloadName = null;
        pendingDownloadMime = null;
    }

    @Override
    public void onBackPressed() {
        if(appLock!=null&&appLock.locked()){moveTaskToBack(true);return;}
        if (webView == null) { super.onBackPressed(); return; }
        webView.evaluateJavascript("window.mobileInvoiceBack ? window.mobileInvoiceBack() : false;", value -> {
            if ("true".equals(value)) return;
            if (webView != null && webView.canGoBack()) webView.goBack();
            else finish();
        });
    }

    @Override
    protected void onDestroy() {
        appReady=false;
        if(syncNetworkCallback!=null){try{android.net.ConnectivityManager connectivity=(android.net.ConnectivityManager)getSystemService(CONNECTIVITY_SERVICE);if(connectivity!=null)connectivity.unregisterNetworkCallback(syncNetworkCallback);}catch(Exception ignored){}syncNetworkCallback=null;}
        if(localSyncListener!=null)LocalRecordStore.removeListener(localSyncListener);
        if(appLock!=null)appLock.destroy();
        if (networkExecutor != null) networkExecutor.shutdownNow();
        if (webView != null) {
            webView.removeJavascriptInterface("AndroidBridge");
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }
}
