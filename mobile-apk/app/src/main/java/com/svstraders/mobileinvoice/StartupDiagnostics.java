package com.svstraders.mobileinvoice;

import android.content.Context;
import java.io.*;
import java.nio.charset.StandardCharsets;

/** Private, bounded, opt-in-to-copy diagnostics; never uploads or clears records. */
final class StartupDiagnostics {
    private static boolean installed;
    private static File file(Context context){return new File(context.getFilesDir(),"ledgerloop-startup-error.txt");}
    static synchronized void install(Context context){
        if(installed)return;installed=true;
        Context app=context.getApplicationContext();if(app==null)app=context;
        final Context saved=app;
        final Thread.UncaughtExceptionHandler previous=Thread.getDefaultUncaughtExceptionHandler();
        Thread.setDefaultUncaughtExceptionHandler((thread,error)->{
            try{save(saved,error);}catch(Throwable ignored){/* Always retain Android's original fatal-error handling. */}
            if(previous!=null)previous.uncaughtException(thread,error);
            else android.os.Process.killProcess(android.os.Process.myPid());
        });
    }
    static void save(Context context,Throwable error)throws IOException{
        StringWriter trace=new StringWriter();error.printStackTrace(new PrintWriter(trace));
        byte[] bytes=("LedgerLoop build "+BuildConfig.VERSION_CODE+"\n"+trace).getBytes(StandardCharsets.UTF_8);
        try(FileOutputStream out=new FileOutputStream(file(context))){out.write(bytes,0,Math.min(bytes.length,32768));out.getFD().sync();}
    }
    static String read(Context context){
        File path=file(context);if(!path.isFile())return "";
        String details;
        try(FileInputStream input=new FileInputStream(path)){
            byte[] bytes=new byte[32768];int count=0,n;
            while(count<bytes.length&&(n=input.read(bytes,count,bytes.length-count))>0)count+=n;
            details=new String(bytes,0,count,StandardCharsets.UTF_8);
        }catch(IOException ignored){return "";}
        if(!details.startsWith("LedgerLoop build "+BuildConfig.VERSION_CODE+"\n")){
            // An update must retry corrected startup, rather than displaying
            // an older build's error forever. Retain its private trace.
            File archive=new File(context.getFilesDir(),"ledgerloop-startup-error.previous.txt");
            if(archive.exists())archive.delete();
            path.renameTo(archive);
            return "";
        }
        return details;
    }
    static void clear(Context context){file(context).delete();}
}
