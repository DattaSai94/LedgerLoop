package com.svstraders.mobileinvoice;

import android.content.*;
import android.net.Uri;
import org.json.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;

/** Verification metadata only. A successful sync is never reported as a backup. */
final class BackupHealth {
    private static JSONArray photoReferences(JSONObject tables)throws Exception{JSONArray refs=new JSONArray();for(String table:new String[]{"Ledger","Customers","Ledger Parties"}){JSONArray rows=tables.getJSONArray(table);int col=table.equals("Customers")?6:9;for(int i=1;i<rows.length();i++){refs.put(rows.getJSONArray(i).optString(col));if(table.equals("Ledger"))refs.put(rows.getJSONArray(i).optString(10));}}return refs;}
    static JSONObject read(String uid,InputStream input)throws Exception{
        if(input==null)throw new IOException("Backup cannot be opened. Choose the file again.");
        ByteArrayOutputStream bytes=new ByteArrayOutputStream();byte[] block=new byte[32768];int n;
        while((n=input.read(block))!=-1){if(bytes.size()+n>PhoneBackup.MAX_BYTES)throw new IOException("Backup exceeds the48MB limit.");bytes.write(block,0,n);}
        return PhoneBackup.validate(uid,new JSONObject(bytes.toString(StandardCharsets.UTF_8.name())));
    }
    static void verified(Context context,String uid,JSONObject backup,String uri)throws Exception{
        JSONObject checked=PhoneBackup.validate(uid,backup),tables=checked.getJSONObject("tables");int count=0;
        for(String table:LocalRecordJournal.TABLES)if(!"Settings".equals(table))count+=Math.max(0,tables.getJSONArray(table).length()-1);
        Set<String> remote=new HashSet<>(),saved=new HashSet<>();java.util.regex.Matcher matcher=java.util.regex.Pattern.compile("https://drive\\.google\\.com/file/d/[A-Za-z0-9_-]+").matcher(photoReferences(tables).toString().replace("\\/","/"));while(matcher.find())remote.add(matcher.group());
        JSONArray pictures=checked.getJSONArray("pictures");for(int i=0;i<pictures.length();i++){JSONObject p=pictures.getJSONObject(i);for(String value:new String[]{p.optString("id"),p.optString("url")}){java.util.regex.Matcher m=java.util.regex.Pattern.compile("https://drive\\.google\\.com/file/d/[A-Za-z0-9_-]+").matcher(value);if(m.find())saved.add(m.group());}}
        remote.removeAll(saved);
        JSONObject state=new JSONObject().put("verifiedAt",System.currentTimeMillis()).put("createdAt",checked.getLong("createdAt")).put("records",count).put("photos",pictures.length()).put("remoteLinksWithoutSavedCopy",remote.size()).put("tablesDigest",PhoneBackup.digest(tables)).put("uri",uri==null?"":uri).put("error","");
        context.getSharedPreferences("ledgerloop_backup_health",Context.MODE_PRIVATE).edit().putString(uid,state.toString()).apply();
    }
    static JSONObject health(Context context,String uid,JSONObject journal)throws Exception{
        String stored=context.getSharedPreferences("ledgerloop_backup_health",Context.MODE_PRIVATE).getString(uid,"{}");JSONObject state=new JSONObject(stored);
        if(state.optLong("verifiedAt")>0&&journal!=null)state.put("changedSinceBackup",!state.optString("tablesDigest").equals(PhoneBackup.digest(journal.getJSONObject("local"))));
        state.put("canRecheck",!state.optString("uri").isEmpty());state.remove("uri");state.remove("tablesDigest");return state;
    }
    static void recheck(Context context,String uid)throws Exception{
        JSONObject state=new JSONObject(context.getSharedPreferences("ledgerloop_backup_health",Context.MODE_PRIVATE).getString(uid,"{}"));String uri=state.optString("uri");
        if(uri.isEmpty())throw new IllegalStateException("Choose a phone backup file to check.");
        try(InputStream input=context.getContentResolver().openInputStream(Uri.parse(uri))){JSONObject backup=read(uid,input);verified(context,uid,backup,uri);}
        catch(Exception error){state.put("error","Saved file could not be verified. Choose it again or create a fresh phone backup.");context.getSharedPreferences("ledgerloop_backup_health",Context.MODE_PRIVATE).edit().putString(uid,state.toString()).apply();throw error;}
    }
}
