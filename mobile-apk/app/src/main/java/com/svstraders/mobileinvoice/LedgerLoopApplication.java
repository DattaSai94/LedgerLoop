package com.svstraders.mobileinvoice;

import android.app.Application;
import androidx.annotation.NonNull;
import androidx.work.Configuration;

/** Supplies sync configuration on demand, including system-job process restarts. */
public final class LedgerLoopApplication extends Application implements Configuration.Provider {
    @Override protected void attachBaseContext(android.content.Context base){
        super.attachBaseContext(base);StartupDiagnostics.install(this);
    }
    @NonNull @Override public Configuration getWorkManagerConfiguration(){
        return LocalSyncWorker.configuration();
    }
}
