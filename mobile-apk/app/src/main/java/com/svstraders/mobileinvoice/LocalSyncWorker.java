package com.svstraders.mobileinvoice;
import android.content.Context;
import androidx.annotation.NonNull;
import androidx.work.*;
import com.google.firebase.auth.*;
import org.json.*;
import java.util.*;
import java.util.concurrent.TimeUnit;

/** Network-constrained, durable background sync. It also runs after the app closes. */
public final class LocalSyncWorker extends Worker {
 public LocalSyncWorker(@NonNull Context context,@NonNull WorkerParameters parameters){super(context,parameters);}
 static Configuration configuration(){return new Configuration.Builder().setInitializationExceptionHandler(error->android.util.Log.e("LedgerLoopSync","Background sync initialization failed; phone records are retained.",error)).setSchedulingExceptionHandler(error->android.util.Log.e("LedgerLoopSync","Android could not schedule background sync; phone records are retained.",error)).build();}
 private static synchronized WorkManager manager(Context context){
  try{return WorkManager.getInstance(context);}catch(IllegalStateException notInitialized){
   WorkManager.initialize(context.getApplicationContext(),configuration());
   return WorkManager.getInstance(context);
  }
 }
 static void schedule(Context context,String uid,boolean appended){
  if(uid==null||uid.isEmpty())return;
  OneTimeWorkRequest request=new OneTimeWorkRequest.Builder(LocalSyncWorker.class).setInputData(new Data.Builder().putString("uid",uid).putBoolean("refresh",!appended).build()).setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()).setBackoffCriteria(BackoffPolicy.LINEAR,15,TimeUnit.SECONDS).build();
  manager(context).enqueueUniqueWork("ledgerloop-sync-"+uid,appended?ExistingWorkPolicy.APPEND_OR_REPLACE:ExistingWorkPolicy.KEEP,request);
 }
 static Set<String> localPhotoReferences(Object value)throws Exception{
  Set<String> references=new LinkedHashSet<>();collectLocalPhotos(value,references);return references;
 }
 private static void collectLocalPhotos(Object value,Set<String> references)throws Exception{
  if(value instanceof JSONObject){JSONObject object=(JSONObject)value;for(Iterator<String> keys=object.keys();keys.hasNext();)collectLocalPhotos(object.get(keys.next()),references);}
  else if(value instanceof JSONArray){JSONArray array=(JSONArray)value;for(int i=0;i<array.length();i++)collectLocalPhotos(array.get(i),references);}
  else if(value instanceof String){java.util.regex.Matcher matcher=java.util.regex.Pattern.compile("local-photo://[a-fA-F0-9-]{36}").matcher(((String)value).replace("\\/","/"));while(matcher.find())references.add(matcher.group());}
 }
 private static boolean same(FirebaseAuth auth,String uid){return auth.getCurrentUser()!=null&&auth.getCurrentUser().isEmailVerified()&&uid.equals(auth.getCurrentUser().getUid());}
 private static final java.util.concurrent.ConcurrentHashMap<String,java.util.concurrent.atomic.AtomicBoolean> RUNNING=new java.util.concurrent.ConcurrentHashMap<>();
 static boolean isRunning(String uid){java.util.concurrent.atomic.AtomicBoolean running=uid==null?null:RUNNING.get(uid);return running!=null&&running.get();}
 @NonNull @Override public Result doWork(){return synchronize(getApplicationContext(),getInputData().getString("uid"),getInputData().getBoolean("refresh",true),this::isStopped);}
 // The open app and durable background job share one account-scoped sync engine.
 // Never let both send the same pending financial operation concurrently.
 static Result synchronize(Context context,String uid,boolean refresh,java.util.function.BooleanSupplier stopped){
  if(uid==null||uid.isEmpty())return Result.success();
  java.util.concurrent.atomic.AtomicBoolean running=RUNNING.computeIfAbsent(uid,key->new java.util.concurrent.atomic.AtomicBoolean());
  if(!running.compareAndSet(false,true))return Result.retry();
  try{return synchronizeLocked(context,uid,refresh,stopped);}
  finally{running.set(false);try(LocalRecordStore phone=new LocalRecordStore(context)){phone.notifyChanged();}}
 }
 static Result synchronizeLedgerOnly(Context context,String uid,java.util.function.BooleanSupplier stopped){
  if(uid==null||uid.isEmpty())return Result.success();
  java.util.concurrent.atomic.AtomicBoolean running=RUNNING.computeIfAbsent(uid,key->new java.util.concurrent.atomic.AtomicBoolean());
  if(!running.compareAndSet(false,true))return Result.retry();
  try{return synchronizeLedgerOnlyLocked(context,uid,stopped);}
  finally{running.set(false);try(LocalRecordStore phone=new LocalRecordStore(context)){phone.notifyChanged();}}
 }
 private static Result synchronizeLedgerOnlyLocked(Context context,String uid,java.util.function.BooleanSupplier stopped){
  FirebaseAuth auth=FirebaseAuth.getInstance();if(auth.getCurrentUser()==null)return Result.retry();if(!same(auth,uid))return Result.success();
  try{return withRaceRetry(stopped,()->pushLedgerOnly(context,auth,uid,stopped));}
  catch(Exception error){recordBackgroundError(context,uid,hasPendingLedger(context,uid),error);return Result.retry();}
 }
 private static Result pushLedgerOnly(Context context,FirebaseAuth auth,String uid,java.util.function.BooleanSupplier stopped)throws Exception{
  try(LocalRecordStore phone=new LocalRecordStore(context)){
   if(phone.journal(uid)==null)return Result.success();FirebaseRecordStore remote=null;boolean pulledOnce=false;
   for(int count=0;count<100&&!stopped.getAsBoolean();count++){
    if(!same(auth,uid))return Result.success();JSONObject head=phone.nextLedgerHead(uid);
    if(head==null&&pulledOnce)return Result.success();
    if(remote==null){remote=new FirebaseRecordStore(auth);phone.attemptStarted(uid);phone.notifyChanged();}
    JSONObject allRevisions=phone.cloudRevisions(uid),knownRevisions=new JSONObject();
    for(String table:LocalRecordJournal.LEDGER_TABLES)if(allRevisions.has(table))knownRevisions.put(table,allRevisions.getLong(table));
    JSONObject readRequest=new JSONObject().put("tables",new JSONArray(LocalRecordJournal.LEDGER_TABLES)).put("server",true).put("expectedUid",uid);
    if(knownRevisions.length()>0)readRequest.put("knownRevisions",knownRevisions);
    JSONObject fresh=remote.execute("read",readRequest.toString());
    JSONObject cachedCloud=phone.cloudTables(uid);
    JSONArray freshTables=fresh.getJSONArray("tables");
    for(int i=0;i<freshTables.length();i++){JSONObject table=freshTables.getJSONObject(i);if(table.optBoolean("unchanged")&&!table.has("rows")){table.put("rows",LocalRecordJournal.rows(cachedCloud,table.getString("table")));table.remove("unchanged");}}
    pulledOnce=true;
    if(head==null){phone.acceptLedgerCloud(uid,fresh,null);phone.notifyChanged();return Result.success();}
    JSONObject cloud=LocalRecordJournal.copy(cachedCloud),revision=new JSONObject();
    for(int i=0;i<freshTables.length();i++){JSONObject table=freshTables.getJSONObject(i);String name=table.getString("table");cloud.put(name,table.getJSONArray("rows"));revision.put(name,table.getLong("revision"));}
    try{JSONObject checkMerged=LocalRecordJournal.applyAll(cloud,head.getJSONArray("patches"));LocalRecordJournal.validateTransition(cloud,checkMerged);}catch(Exception conflict){phone.error(uid,conflict.getMessage());phone.notifyChanged();return Result.failure();}
    Set<String> photos=localPhotoReferences(head);
    for(String id:photos){JSONObject photo=phone.picture(uid,id);if(photo==null)throw new IllegalStateException("A saved phone photo is missing. Records are kept for review.");String url=photo.optString("url");if(url.isEmpty())url=BackgroundAppsScript.call(auth,uid,"storeFirestorePicture",new JSONArray().put(photo.getJSONObject("form"))).getString("value");phone.uploaded(uid,id,url);}
    head=phone.pendingById(uid,head.getString("id"));
    if(head==null)continue;
    if(!same(auth,uid))return Result.success();
    JSONObject merged;try{merged=LocalRecordJournal.applyAll(cloud,head.getJSONArray("patches"));LocalRecordJournal.validateTransition(cloud,merged);}catch(Exception conflict){phone.error(uid,conflict.getMessage());phone.notifyChanged();return Result.failure();}
    if(!localPhotoReferences(merged).isEmpty())throw new IllegalStateException("A phone photo still needs upload. Saved records were kept.");
    JSONArray changes=new JSONArray();for(String table:LocalRecordJournal.LEDGER_TABLES)if(!LocalRecordJournal.canonical(cloud.opt(table)).equals(LocalRecordJournal.canonical(merged.opt(table))))changes.put(new JSONObject().put("table",table).put("revision",revision.getLong(table)).put("rows",merged.getJSONArray(table)));
    if(changes.length()>0){JSONObject saved=remote.execute("commit",new JSONObject().put("changes",changes).put("activity",head.getJSONObject("activity")).put("expectedUid",uid).toString());for(int i=0;i<saved.getJSONArray("revisions").length();i++){JSONObject changed=saved.getJSONArray("revisions").getJSONObject(i);revision.put(changed.getString("table"),changed.getLong("revision"));}}
    if(!same(auth,uid))return Result.success();
    JSONArray confirmed=new JSONArray();for(String table:LocalRecordJournal.LEDGER_TABLES)confirmed.put(new JSONObject().put("table",table).put("rows",merged.getJSONArray(table)).put("revision",revision.getLong(table)));
    phone.acceptLedgerCloud(uid,new JSONObject().put("tables",confirmed),head.getString("id"));phone.notifyChanged();
    if(phone.nextLedgerHead(uid)==null)return Result.success();
   }
   return phone.nextLedgerHead(uid)==null?Result.success():Result.retry();
  }
 }
 // Another device saved between this read and this commit. Nothing was written, so
 // re-reading and merging the row-level patches again is safe and avoids a visible error.
 static boolean isRevisionRace(Throwable error){
  for(Throwable cause=error;cause!=null;cause=cause.getCause()){String text=cause.getMessage();if(text!=null&&(text.contains("Records changed on another device. Refresh")||text.contains("Records changed while loading")))return true;if(cause.getCause()==cause)break;}
  return false;
 }
 private static Result withRaceRetry(java.util.function.BooleanSupplier stopped,java.util.concurrent.Callable<Result> attempt)throws Exception{
  for(int races=0;;races++)try{return attempt.call();}catch(Exception error){if(races>=3||stopped.getAsBoolean()||!isRevisionRace(error))throw error;Thread.sleep(250L*(races+1));}
 }
 static boolean requiresUserAttention(Throwable error){
  String raw=error==null||error.getMessage()==null?"":error.getMessage().trim();
  if(raw.isEmpty())return false;
  String lower=raw.toLowerCase(Locale.ROOT);
  return lower.contains("review")||lower.contains("permission_denied")||lower.contains("unauthenticated")||lower.contains("sign in")||lower.contains("verified account")||lower.contains("blocked")||lower.contains("outdated")||lower.contains("safe transfer limit")||lower.contains("saved phone photo is missing")||lower.contains("could not verify");
 }
 static String formatBackgroundError(boolean hasPending,Throwable error){
  String raw=error==null||error.getMessage()==null?"":error.getMessage().trim();
  if(requiresUserAttention(error))return raw.toLowerCase(Locale.ROOT).contains("review")&&!raw.toLowerCase(Locale.ROOT).startsWith("sync needs")?"Sync needs review: "+raw:raw;
  if(!hasPending)return "";
  return "Saved on phone · background sync will retry."+(raw.isEmpty()?"":" "+raw);
 }
 private static boolean hasPendingLedger(Context context,String uid){
  if(uid==null)return false;
  try(LocalRecordStore phone=new LocalRecordStore(context)){return phone.nextLedgerHead(uid)!=null;}catch(Exception ignored){return true;}
 }
 static void recordBackgroundError(Context context,String uid,boolean hasPending,Throwable error){
  if(uid==null)return;
  try(LocalRecordStore phone=new LocalRecordStore(context)){
   phone.error(uid,formatBackgroundError(hasPending,error));
   phone.notifyChanged();
  }catch(Exception ignored){}
 }
 private static Result synchronizeLocked(Context context,String uid,boolean refresh,java.util.function.BooleanSupplier stopped){
  FirebaseAuth auth=FirebaseAuth.getInstance();if(auth.getCurrentUser()==null)return Result.retry();if(!same(auth,uid))return Result.success();
  try{return withRaceRetry(stopped,()->pushAll(context,auth,uid,refresh,stopped));}
  catch(Exception error){
   boolean hasPending=false;
   try(LocalRecordStore phone=new LocalRecordStore(context)){hasPending=uid!=null&&phone.head(uid)!=null;}catch(Exception ignored){}
   recordBackgroundError(context,uid,hasPending,error);
   return Result.retry();
  }
 }
 private static Result pushAll(Context context,FirebaseAuth auth,String uid,boolean refreshRequested,java.util.function.BooleanSupplier stopped)throws Exception{
  boolean refresh=refreshRequested;
  try(LocalRecordStore phone=new LocalRecordStore(context)){
   if(phone.journal(uid)==null)return Result.success();FirebaseRecordStore remote=null;
   for(int count=0;count<100&&!stopped.getAsBoolean();count++){
    if(!same(auth,uid))return Result.success();JSONObject head=phone.head(uid);
    if(head==null&&!refresh&&!phone.status(uid).optString("error").isEmpty())refresh=true;
    if(head==null&&(count>0||!refresh))return Result.success();
    if(remote==null){remote=new FirebaseRecordStore(auth);phone.attemptStarted(uid);phone.notifyChanged();}
    JSONObject knownRevisions=phone.cloudRevisions(uid);
    JSONObject readRequest=new JSONObject().put("tables",new JSONArray(LocalRecordJournal.TABLES)).put("server",true).put("expectedUid",uid);
    if(knownRevisions.length()>0)readRequest.put("knownRevisions",knownRevisions);
    JSONObject fresh=remote.execute("read",readRequest.toString());
    JSONObject cachedCloud=phone.cloudTables(uid);
    JSONArray freshTables=fresh.getJSONArray("tables");
    for(int i=0;i<freshTables.length();i++){JSONObject table=freshTables.getJSONObject(i);if(table.optBoolean("unchanged")&&!table.has("rows")){table.put("rows",LocalRecordJournal.rows(cachedCloud,table.getString("table")));table.remove("unchanged");}}
    if(head!=null){
     // Upload only media referenced by this operation; the saved financial row is already on phone.
     Set<String> photos=localPhotoReferences(head);
     for(String id:photos){JSONObject photo=phone.picture(uid,id);if(photo==null)throw new IllegalStateException("A saved phone photo is missing. Records are kept for review.");String url=photo.optString("url");if(url.isEmpty())url=BackgroundAppsScript.call(auth,uid,"storeFirestorePicture",new JSONArray().put(photo.getJSONObject("form"))).getString("value");phone.uploaded(uid,id,url);

     }
     head=phone.head(uid);
    }

    if(!same(auth,uid))return Result.success();
    if(head==null){phone.acceptCloud(uid,fresh,null);phone.notifyChanged();if(phone.head(uid)==null)return Result.success();continue;}
    JSONObject cloud=new JSONObject(),revision=new JSONObject();for(int i=0;i<fresh.getJSONArray("tables").length();i++){JSONObject table=fresh.getJSONArray("tables").getJSONObject(i);cloud.put(table.getString("table"),table.getJSONArray("rows"));revision.put(table.getString("table"),table.getLong("revision"));}
    JSONObject merged;try{merged=LocalRecordJournal.applyAll(cloud,head.getJSONArray("patches"));LocalRecordJournal.validateTransition(cloud,merged);}catch(Exception conflict){phone.error(uid,conflict.getMessage());phone.notifyChanged();return Result.failure();}
    if(!localPhotoReferences(merged).isEmpty())throw new IllegalStateException("A phone photo still needs upload. Saved records were kept.");
    JSONArray changes=new JSONArray();for(String table:LocalRecordJournal.TABLES)if(!LocalRecordJournal.canonical(cloud.opt(table)).equals(LocalRecordJournal.canonical(merged.opt(table))))changes.put(new JSONObject().put("table",table).put("revision",revision.getLong(table)).put("rows",merged.getJSONArray(table)));
    if(changes.length()>0){JSONObject saved=remote.execute("commit",new JSONObject().put("changes",changes).put("activity",head.getJSONObject("activity")).put("expectedUid",uid).toString());for(int i=0;i<saved.getJSONArray("revisions").length();i++){JSONObject changed=saved.getJSONArray("revisions").getJSONObject(i);revision.put(changed.getString("table"),changed.getLong("revision"));}}
    if(!same(auth,uid))return Result.success();JSONArray confirmed=new JSONArray();for(String table:LocalRecordJournal.TABLES)confirmed.put(new JSONObject().put("table",table).put("rows",merged.getJSONArray(table)).put("revision",revision.getLong(table)));
    phone.acceptCloud(uid,new JSONObject().put("tables",confirmed),head.getString("id"));phone.notifyChanged();
   }
   return phone.head(uid)==null?Result.success():Result.retry();
  }
 }
}
