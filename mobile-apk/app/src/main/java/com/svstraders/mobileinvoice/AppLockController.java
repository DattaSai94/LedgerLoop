package com.svstraders.mobileinvoice;

import android.app.Activity;
import android.app.KeyguardManager;
import android.content.Intent;
import android.hardware.biometrics.BiometricPrompt;
import android.os.Build;
import android.os.CancellationSignal;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Local screen-access lock; never stores biometric data or replaces account authentication. */
final class AppLockController {
    static final int CREDENTIAL_REQUEST=4190;
    interface Listener { void changed(boolean enabled,String error); void unlocked(); }
    private final Activity activity;
    private final View content;
    private final FrameLayout cover;
    private final Listener listener;
    private final android.content.SharedPreferences preferences;
    private volatile boolean enabled,locked;
    private boolean prompting,autoPrompt=true;
    private Boolean requested;
    private CancellationSignal cancellation;
    AppLockController(Activity activity,FrameLayout root,View content,Listener listener) {
        this.activity=activity;this.content=content;this.listener=listener;
        preferences=activity.getSharedPreferences("ledgerloop_device_lock",Activity.MODE_PRIVATE);
        enabled=preferences.getBoolean("enabled",false);
        cover=new FrameLayout(activity);cover.setBackgroundColor(0xff10253d);cover.setClickable(true);cover.setFocusable(true);
        LinearLayout panel=new LinearLayout(activity);panel.setOrientation(LinearLayout.VERTICAL);panel.setGravity(Gravity.CENTER);panel.setPadding(32,32,32,32);
        TextView title=new TextView(activity);title.setText("LedgerLoop is locked");title.setTextColor(0xffffffff);title.setTextSize(22);panel.addView(title);
        TextView help=new TextView(activity);help.setText("Unlock with your fingerprint or phone screen lock");help.setTextColor(0xffcedef1);help.setGravity(Gravity.CENTER);panel.addView(help);
        Button unlock=new Button(activity);unlock.setText("Unlock");unlock.setOnClickListener(v->authenticate(null));panel.addView(unlock);
        cover.addView(panel,new FrameLayout.LayoutParams(-1,-1));root.addView(cover,new FrameLayout.LayoutParams(-1,-1));cover.setVisibility(View.GONE);
        if(enabled){secure(true);lock();}
    }
    boolean enabled(){return enabled;}
    boolean locked(){return locked;}
    private void secure(boolean value){if(value)activity.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);else activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);}
    private void lock(){autoPrompt=true;locked=true;content.setVisibility(View.INVISIBLE);cover.setVisibility(View.VISIBLE);}
    void resume(){if(enabled&&locked&&!prompting&&autoPrompt)authenticate(null);}
    void pause(){if(enabled)lock();}
    void setEnabled(boolean value){if(value==enabled){listener.changed(enabled,"");return;}authenticate(value);}
    private void authenticate(Boolean change) {
        if(prompting)return;
        KeyguardManager keyguard=(KeyguardManager)activity.getSystemService(Activity.KEYGUARD_SERVICE);
        if(keyguard==null||!keyguard.isDeviceSecure()){android.widget.Toast.makeText(activity,"Set a phone PIN, password or pattern in Android settings first.",android.widget.Toast.LENGTH_LONG).show();listener.changed(enabled,"Set a phone PIN, password or pattern first.");return;}
        requested=change;prompting=true;
        if(Build.VERSION.SDK_INT>=30){
            cancellation=new CancellationSignal();
            try {
                new BiometricPrompt.Builder(activity).setTitle("Unlock LedgerLoop")
                    .setSubtitle("Use fingerprint or your phone screen lock")
                    .setAllowedAuthenticators(android.hardware.biometrics.BiometricManager.Authenticators.BIOMETRIC_STRONG|android.hardware.biometrics.BiometricManager.Authenticators.DEVICE_CREDENTIAL)
                    .build().authenticate(cancellation,activity.getMainExecutor(),new BiometricPrompt.AuthenticationCallback(){
                        @Override public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result){finish(true,"");}
                        @Override public void onAuthenticationError(int code,CharSequence message){finish(false,String.valueOf(message));}
                    });
            }catch(Exception error){finish(false,"Could not open phone authentication. Try again.");}
        }else{
            Intent intent=keyguard.createConfirmDeviceCredentialIntent("Unlock LedgerLoop","Confirm your phone screen lock");
            if(intent==null){finish(false,"Phone authentication is unavailable.");return;}
            try{activity.startActivityForResult(intent,CREDENTIAL_REQUEST);}catch(Exception error){finish(false,"Could not open phone screen lock.");}
        }
    }
    void credentialResult(boolean success){if(prompting)finish(success,success?"":"Unlock cancelled.");}
    private void finish(boolean success,String error){
        prompting=false;cancellation=null;if(!success){autoPrompt=false;if(!error.isEmpty())android.widget.Toast.makeText(activity,error,android.widget.Toast.LENGTH_SHORT).show();}
        if(success){if(requested!=null){enabled=requested;preferences.edit().putBoolean("enabled",enabled).apply();secure(enabled);}locked=false;cover.setVisibility(View.GONE);content.setVisibility(View.VISIBLE);listener.unlocked();}
        requested=null;listener.changed(enabled,error);
    }
    void destroy(){if(cancellation!=null)cancellation.cancel();}
}
