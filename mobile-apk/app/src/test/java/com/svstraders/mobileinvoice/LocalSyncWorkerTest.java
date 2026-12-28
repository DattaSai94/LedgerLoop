package com.svstraders.mobileinvoice;
import org.junit.*;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;
import org.mockito.*;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import androidx.work.*;
import com.google.firebase.auth.*;
import org.json.*;
import java.util.concurrent.atomic.*;
@RunWith(RobolectricTestRunner.class) @Config(sdk=28,manifest=Config.NONE)
public class LocalSyncWorkerTest {
 private JSONObject cloud;private final AtomicInteger writes=new AtomicInteger();private boolean offline,loseAck;private Runnable duringRead;
 @Before public void setup()throws Exception{RuntimeEnvironment.getApplication().deleteDatabase("ledgerloop-records.db");cloud=new JSONObject();for(String table:LocalRecordJournal.TABLES)cloud.put(table,new JSONArray().put(new JSONArray().put("ID").put("Date").put("Customer")));writes.set(0);}
 private JSONObject snapshot()throws Exception{JSONArray tables=new JSONArray();for(String table:LocalRecordJournal.TABLES)tables.put(new JSONObject().put("table",table).put("revision",2+writes.get()).put("rows",new JSONArray(cloud.getJSONArray(table).toString())));return new JSONObject().put("tables",tables);}
 private void savePhone()throws Exception{try(LocalRecordStore phone=new LocalRecordStore(RuntimeEnvironment.getApplication())){phone.initialize("account_A",snapshot());JSONArray before=new JSONArray(cloud.getJSONArray("Ledger").toString()),after=new JSONArray(before.toString());after.put(new JSONArray().put("PHONE_A").put("2026-10-30").put("Synthetic").put("").put(25).put(0));phone.commit("account_A",new JSONObject().put("activity",new JSONObject().put("action","saveLedgerEntry")).put("changes",new JSONArray().put(new JSONObject().put("table","Ledger").put("revision",2).put("beforeRows",before).put("rows",after))));}}
 private LocalSyncWorker worker(){WorkerParameters parameters=mock(WorkerParameters.class);when(parameters.getInputData()).thenReturn(new Data.Builder().putString("uid","account_A").build());return new LocalSyncWorker(RuntimeEnvironment.getApplication(),parameters);}
 private MockedConstruction<FirebaseRecordStore> remote(){return mockConstruction(FirebaseRecordStore.class,(store,context)->when(store.execute(anyString(),anyString())).thenAnswer(call->{if(offline)throw new java.io.IOException("Synthetic offline");JSONObject request=new JSONObject((String)call.getArgument(1));assertEquals("account_A",request.getString("expectedUid"));if("read".equals(call.getArgument(0))){if(duringRead!=null){Runnable run=duringRead;duringRead=null;run.run();}return snapshot();}JSONArray changes=request.getJSONArray("changes"),revisions=new JSONArray();writes.incrementAndGet();for(int i=0;i<changes.length();i++){JSONObject change=changes.getJSONObject(i);cloud.put(change.getString("table"),new JSONArray(change.getJSONArray("rows").toString()));revisions.put(new JSONObject().put("table",change.getString("table")).put("revision",2+writes.get()));}if(loseAck){loseAck=false;throw new java.io.IOException("Synthetic lost acknowledgement");}return new JSONObject().put("revisions",revisions);}));}
 @Test public void offlineRestartThenBackgroundRetryPreservesPhoneAndIndependentCloudRows()throws Exception{
  savePhone();FirebaseAuth auth=mock(FirebaseAuth.class);FirebaseUser user=mock(FirebaseUser.class);when(user.getUid()).thenReturn("account_A");when(user.isEmailVerified()).thenReturn(true);when(auth.getCurrentUser()).thenReturn(user);
  try(MockedStatic<FirebaseAuth> singleton=mockStatic(FirebaseAuth.class);MockedConstruction<FirebaseRecordStore> remote=remote()){singleton.when(FirebaseAuth::getInstance).thenReturn(auth);offline=true;assertTrue(worker().doWork() instanceof ListenableWorker.Result.Retry);
   try(LocalRecordStore phone=new LocalRecordStore(RuntimeEnvironment.getApplication())){assertEquals(1,phone.status("account_A").getInt("pendingCount"));}
   cloud.getJSONArray("Ledger").put(new JSONArray().put("OTHER_DEVICE").put("2026-10-30").put("Synthetic").put("").put(5).put(0));offline=false;assertTrue(worker().doWork() instanceof ListenableWorker.Result.Success);
   try(LocalRecordStore phone=new LocalRecordStore(RuntimeEnvironment.getApplication())){assertEquals(0,phone.status("account_A").getInt("pendingCount"));String rows=phone.journal("account_A").getJSONObject("local").getJSONArray("Ledger").toString();assertTrue(rows.contains("PHONE_A"));assertTrue(rows.contains("OTHER_DEVICE"));}assertEquals(1,writes.get());
  }
 }
 @Test public void lostCloudAcknowledgementIsRetriedWithoutDuplicatingFinancialWrite()throws Exception{
  savePhone();FirebaseAuth auth=mock(FirebaseAuth.class);FirebaseUser user=mock(FirebaseUser.class);when(user.getUid()).thenReturn("account_A");when(user.isEmailVerified()).thenReturn(true);when(auth.getCurrentUser()).thenReturn(user);
  try(MockedStatic<FirebaseAuth> singleton=mockStatic(FirebaseAuth.class);MockedConstruction<FirebaseRecordStore> remote=remote()){singleton.when(FirebaseAuth::getInstance).thenReturn(auth);loseAck=true;assertTrue(worker().doWork() instanceof ListenableWorker.Result.Retry);assertEquals(1,writes.get());assertTrue(worker().doWork() instanceof ListenableWorker.Result.Success);assertEquals(1,writes.get());assertEquals(2,cloud.getJSONArray("Ledger").length());}
 }
 @Test public void anotherSignedInAccountCannotSyncThePreviousAccountsPendingRows()throws Exception{
  savePhone();FirebaseAuth auth=mock(FirebaseAuth.class);FirebaseUser user=mock(FirebaseUser.class);when(user.getUid()).thenReturn("account_B");when(user.isEmailVerified()).thenReturn(true);when(auth.getCurrentUser()).thenReturn(user);
  try(MockedStatic<FirebaseAuth> singleton=mockStatic(FirebaseAuth.class);MockedConstruction<FirebaseRecordStore> remote=remote()){singleton.when(FirebaseAuth::getInstance).thenReturn(auth);assertTrue(worker().doWork() instanceof ListenableWorker.Result.Success);assertEquals(0,writes.get());try(LocalRecordStore phone=new LocalRecordStore(RuntimeEnvironment.getApplication())){assertEquals(1,phone.status("account_A").getInt("pendingCount"));assertNull(phone.journal("account_B"));}}
 }

 @Test public void conflictingCloudRecordStopsWithoutOverwritingEitherVersion()throws Exception{
  savePhone();cloud.getJSONArray("Ledger").put(new JSONArray().put("PHONE_A").put("2026-10-30").put("Synthetic").put("").put(99).put(0));
  FirebaseAuth auth=mock(FirebaseAuth.class);FirebaseUser user=mock(FirebaseUser.class);when(user.getUid()).thenReturn("account_A");when(user.isEmailVerified()).thenReturn(true);when(auth.getCurrentUser()).thenReturn(user);
  try(MockedStatic<FirebaseAuth> singleton=mockStatic(FirebaseAuth.class);MockedConstruction<FirebaseRecordStore> remote=remote()){
   singleton.when(FirebaseAuth::getInstance).thenReturn(auth);assertTrue(worker().doWork() instanceof ListenableWorker.Result.Failure);assertEquals(0,writes.get());
   assertEquals(99,cloud.getJSONArray("Ledger").getJSONArray(1).getInt(4));
   try(LocalRecordStore phone=new LocalRecordStore(RuntimeEnvironment.getApplication())){assertEquals(1,phone.status("account_A").getInt("pendingCount"));assertTrue(phone.status("account_A").getString("error").contains("review"));assertEquals(25,phone.journal("account_A").getJSONObject("local").getJSONArray("Ledger").getJSONArray(1).getInt(4));}
  }
 }
 @Test public void photoSyncCommitsRecordsWithoutCreatingPublicCopies()throws Exception{
  savePhone();String original="https://drive.google.com/file/d/SYNTHETIC_PHOTO/view";
  try(LocalRecordStore phone=new LocalRecordStore(RuntimeEnvironment.getApplication())){
   String id=phone.stagePicture("account_A",new JSONObject().put("pictureData","data:image/jpeg;base64,AQ=="));JSONArray before=phone.journal("account_A").getJSONObject("local").getJSONArray("Ledger"),after=new JSONArray(before.toString());after.getJSONArray(1).put(9,id);
   phone.commit("account_A",new JSONObject().put("changes",new JSONArray().put(new JSONObject().put("table","Ledger").put("revision",3).put("beforeRows",before).put("rows",after))));
  }
  FirebaseAuth auth=mock(FirebaseAuth.class);FirebaseUser user=mock(FirebaseUser.class);when(user.getUid()).thenReturn("account_A");when(user.isEmailVerified()).thenReturn(true);when(auth.getCurrentUser()).thenReturn(user);
  try(MockedStatic<FirebaseAuth> singleton=mockStatic(FirebaseAuth.class);MockedConstruction<FirebaseRecordStore> remote=remote();MockedStatic<BackgroundAppsScript> media=mockStatic(BackgroundAppsScript.class)){
   singleton.when(FirebaseAuth::getInstance).thenReturn(auth);media.when(()->BackgroundAppsScript.call(eq(auth),eq("account_A"),eq("storeFirestorePicture"),any(JSONArray.class))).thenReturn(new JSONObject().put("value",original));
   assertTrue(worker().doWork() instanceof ListenableWorker.Result.Success);assertEquals(original,cloud.getJSONArray("Ledger").getJSONArray(1).getString(9));
   media.verify(()->BackgroundAppsScript.call(eq(auth),eq("account_A"),eq("storeFirestorePicture"),any(JSONArray.class)),times(1));media.verifyNoMoreInteractions();
   try(LocalRecordStore phone=new LocalRecordStore(RuntimeEnvironment.getApplication())){assertEquals(0,phone.status("account_A").getInt("pendingCount"));assertNotNull(phone.picture("account_A",original));}
  }
 }

 @Test public void photoReferencesAreReadFromValuesAndEmbeddedJsonRegardlessOfSlashEscaping()throws Exception{
  String id="local-photo://00000000-0000-0000-0000-000000000001";
  JSONObject nested=new JSONObject().put("primary",id).put("extra",new JSONArray().put(id).toString());
  assertEquals(java.util.Set.of(id),LocalSyncWorker.localPhotoReferences(new JSONObject(nested.toString())));
  assertEquals(java.util.Set.of(id),LocalSyncWorker.localPhotoReferences(id.replace("/","\\/")));
 }
 @Test public void oldAllocationAndRepeatedInvoicesDoNotBlockNewOfflineInvoiceSync()throws Exception{
  LegacyWorkspaceCompatibilityTest.allocationHeader(cloud,"Allocated Bill ID");cloud.getJSONArray("Ledger").put(LegacyWorkspaceCompatibilityTest.entry("IMPORTED",0,20,"MISSING-LEGACY-BILL"));cloud.getJSONArray("InvoiceData").put(LegacyWorkspaceCompatibilityTest.invoice("73","Legacy first")).put(LegacyWorkspaceCompatibilityTest.invoice("73","Legacy second"));
  try(LocalRecordStore phone=new LocalRecordStore(RuntimeEnvironment.getApplication())){
   phone.initialize("account_A",snapshot());phone.error("account_A","Payment allocation changed. Review before syncing.");phone.acceptCloud("account_A",snapshot(),null);assertEquals("",phone.status("account_A").getString("error"));
   JSONObject read=phone.read("account_A",new JSONObject().put("tables",new JSONArray().put("InvoiceData")));JSONArray rows=read.getJSONArray("tables").getJSONObject(0).getJSONArray("rows"),next=new JSONArray(rows.toString()).put(LegacyWorkspaceCompatibilityTest.invoice("NEW-1","New offline invoice"));
   phone.commit("account_A",new JSONObject().put("changes",new JSONArray().put(new JSONObject().put("table","InvoiceData").put("revision",read.getJSONArray("tables").getJSONObject(0).getLong("revision")).put("beforeRows",rows).put("rows",next))));
  }
  FirebaseAuth auth=mock(FirebaseAuth.class);FirebaseUser user=mock(FirebaseUser.class);when(user.getUid()).thenReturn("account_A");when(user.isEmailVerified()).thenReturn(true);when(auth.getCurrentUser()).thenReturn(user);
  try(MockedStatic<FirebaseAuth> singleton=mockStatic(FirebaseAuth.class);MockedConstruction<FirebaseRecordStore> remote=remote()){
   singleton.when(FirebaseAuth::getInstance).thenReturn(auth);assertTrue(worker().doWork() instanceof ListenableWorker.Result.Success);
   try(LocalRecordStore phone=new LocalRecordStore(RuntimeEnvironment.getApplication())){assertEquals(0,phone.status("account_A").getInt("pendingCount"));assertEquals("",phone.status("account_A").getString("error"));assertEquals(4,phone.journal("account_A").getJSONObject("local").getJSONArray("InvoiceData").length());}
  }
  assertEquals(4,cloud.getJSONArray("InvoiceData").length());assertEquals(1,writes.get());
 }

 @Test public void refreshWithoutPendingWritesClearsOldLegacyValidationError()throws Exception{
  LegacyWorkspaceCompatibilityTest.allocationHeader(cloud,"Allocated Bill ID");cloud.getJSONArray("Ledger").put(LegacyWorkspaceCompatibilityTest.entry("OLD",0,20,"MISSING"));
  try(LocalRecordStore phone=new LocalRecordStore(RuntimeEnvironment.getApplication())){phone.initialize("account_A",snapshot());phone.error("account_A","Payment allocation changed. Review before syncing.");}
  FirebaseAuth auth=mock(FirebaseAuth.class);FirebaseUser user=mock(FirebaseUser.class);when(user.getUid()).thenReturn("account_A");when(user.isEmailVerified()).thenReturn(true);when(auth.getCurrentUser()).thenReturn(user);
  try(MockedStatic<FirebaseAuth> singleton=mockStatic(FirebaseAuth.class);MockedConstruction<FirebaseRecordStore> remote=remote()){
   singleton.when(FirebaseAuth::getInstance).thenReturn(auth);assertTrue(worker().doWork() instanceof ListenableWorker.Result.Success);
   try(LocalRecordStore phone=new LocalRecordStore(RuntimeEnvironment.getApplication())){assertEquals("",phone.status("account_A").getString("error"));assertEquals(0,phone.status("account_A").getInt("pendingCount"));assertEquals(2,phone.journal("account_A").getJSONObject("local").getJSONArray("Ledger").length());}
  }assertEquals(0,writes.get());
 }

 private FirebaseAuth signedInAuth(){FirebaseAuth auth=mock(FirebaseAuth.class);FirebaseUser user=mock(FirebaseUser.class);when(user.getUid()).thenReturn("account_A");when(user.isEmailVerified()).thenReturn(true);when(auth.getCurrentUser()).thenReturn(user);return auth;}
 @Test public void openAppSyncCompletesWithoutInvokingWorkManagersScheduler()throws Exception{
  savePhone();FirebaseAuth auth=signedInAuth();try(MockedStatic<FirebaseAuth> singleton=mockStatic(FirebaseAuth.class);MockedConstruction<FirebaseRecordStore> remote=remote();MockedStatic<WorkManager> jobs=mockStatic(WorkManager.class)){
   singleton.when(FirebaseAuth::getInstance).thenReturn(auth);assertTrue(LocalSyncWorker.synchronize(RuntimeEnvironment.getApplication(),"account_A",true,()->false) instanceof ListenableWorker.Result.Success);jobs.verifyNoInteractions();
   try(LocalRecordStore phone=new LocalRecordStore(RuntimeEnvironment.getApplication())){assertEquals(0,phone.status("account_A").getInt("pendingCount"));assertTrue(phone.status("account_A").getLong("lastSync")>0);assertTrue(phone.status("account_A").getLong("lastAttemptAt")>0);assertFalse(phone.status("account_A").getBoolean("syncRunning"));}assertEquals(1,writes.get());
  }
 }
 @Test public void foregroundLostAcknowledgementIsRecoveredByDurableWorkerWithoutDoubleWrite()throws Exception{
  savePhone();FirebaseAuth auth=signedInAuth();try(MockedStatic<FirebaseAuth> singleton=mockStatic(FirebaseAuth.class);MockedConstruction<FirebaseRecordStore> remote=remote()){
   singleton.when(FirebaseAuth::getInstance).thenReturn(auth);loseAck=true;assertTrue(LocalSyncWorker.synchronize(RuntimeEnvironment.getApplication(),"account_A",true,()->false) instanceof ListenableWorker.Result.Retry);assertFalse(LocalSyncWorker.isRunning("account_A"));
   try(LocalRecordStore phone=new LocalRecordStore(RuntimeEnvironment.getApplication())){assertEquals(1,phone.status("account_A").getInt("pendingCount"));assertEquals(0,phone.status("account_A").getLong("lastSync"));assertTrue(phone.status("account_A").getString("error").contains("lost acknowledgement"));}
   assertTrue(worker().doWork() instanceof ListenableWorker.Result.Success);assertEquals(1,writes.get());
  }
 }
 @Test public void simultaneousForegroundAndBackgroundAttemptsCannotSendTheSameOperation()throws Exception{
  savePhone();FirebaseAuth auth=signedInAuth();AtomicReference<ListenableWorker.Result> concurrent=new AtomicReference<>();AtomicReference<Throwable> failure=new AtomicReference<>();
  duringRead=()->{Thread other=new Thread(()->{try{concurrent.set(LocalSyncWorker.synchronize(RuntimeEnvironment.getApplication(),"account_A",true,()->false));}catch(Throwable error){failure.set(error);}});other.start();try{other.join(2000);}catch(InterruptedException e){throw new IllegalStateException(e);}assertFalse(other.isAlive());};
  try(MockedStatic<FirebaseAuth> singleton=mockStatic(FirebaseAuth.class);MockedConstruction<FirebaseRecordStore> remote=remote()){
   singleton.when(FirebaseAuth::getInstance).thenReturn(auth);assertTrue(LocalSyncWorker.synchronize(RuntimeEnvironment.getApplication(),"account_A",true,()->false) instanceof ListenableWorker.Result.Success);assertNull(failure.get());assertTrue(concurrent.get() instanceof ListenableWorker.Result.Retry);assertEquals(1,writes.get());assertFalse(LocalSyncWorker.isRunning("account_A"));
  }
 }

 @Test public void temporarilyUnavailableAuthRetriesWithoutDiscardingThePhoneQueue()throws Exception{
  savePhone();FirebaseAuth auth=mock(FirebaseAuth.class);try(MockedStatic<FirebaseAuth> singleton=mockStatic(FirebaseAuth.class)){
   singleton.when(FirebaseAuth::getInstance).thenReturn(auth);assertTrue(worker().doWork() instanceof ListenableWorker.Result.Retry);try(LocalRecordStore phone=new LocalRecordStore(RuntimeEnvironment.getApplication())){assertEquals(1,phone.status("account_A").getInt("pendingCount"));assertEquals(0,phone.status("account_A").getLong("lastSync"));}
  }
 }

 @Test public void incrementalReadPreservesUnchangedCloudTablesAndClearsStaleError()throws Exception{
  try(LocalRecordStore phone=new LocalRecordStore(RuntimeEnvironment.getApplication())){phone.initialize("account_A",snapshot());phone.error("account_A","Saved on phone · background sync will retry. Timeout");}
  FirebaseAuth auth=signedInAuth();
  try(MockedStatic<FirebaseAuth> singleton=mockStatic(FirebaseAuth.class);MockedConstruction<FirebaseRecordStore> remote=mockConstruction(FirebaseRecordStore.class,(store,context)->when(store.execute(anyString(),anyString())).thenAnswer(call->{
   JSONObject req=new JSONObject((String)call.getArgument(1));assertTrue(req.has("knownRevisions"));JSONArray tables=new JSONArray();for(String table:LocalRecordJournal.TABLES)tables.put(new JSONObject().put("table",table).put("revision",2).put("unchanged",true));return new JSONObject().put("tables",tables);
  }))){
   singleton.when(FirebaseAuth::getInstance).thenReturn(auth);
   assertTrue(LocalSyncWorker.synchronize(RuntimeEnvironment.getApplication(),"account_A",false,()->false) instanceof ListenableWorker.Result.Success);
   try(LocalRecordStore phone=new LocalRecordStore(RuntimeEnvironment.getApplication())){assertEquals("",phone.status("account_A").getString("error"));assertEquals(1,phone.journal("account_A").getJSONObject("local").getJSONArray("Ledger").length());}
  }
 }

 @Test public void transientNetworkErrorsClearWhenQueueEmptyAndSurfaceOnlyWhenActionNeeded()throws Exception{
  assertEquals("",LocalSyncWorker.formatBackgroundError(false,new java.io.IOException("Unable to resolve host")));
  assertEquals("Saved on phone · background sync will retry. Timeout",LocalSyncWorker.formatBackgroundError(true,new java.io.IOException("Timeout")));
  assertEquals("Sync needs review: Review payment before syncing",LocalSyncWorker.formatBackgroundError(true,new IllegalStateException("Review payment before syncing")));
  assertEquals("Sync needs review: Review record",LocalSyncWorker.formatBackgroundError(false,new IllegalStateException("Review record")));
  assertEquals("PERMISSION_DENIED: Missing permissions",LocalSyncWorker.formatBackgroundError(false,new IllegalStateException("PERMISSION_DENIED: Missing permissions")));
 }
 @Test public void revisionRaceIsRecognisedThroughWrappedErrorsOnly()throws Exception{
  assertTrue(LocalSyncWorker.isRevisionRace(new java.util.concurrent.ExecutionException(new IllegalStateException("Records changed on another device. Refresh before retrying."))));
  assertFalse(LocalSyncWorker.isRevisionRace(new IllegalStateException("Sync needs review: Ledger record A changed on another device.")));
  assertFalse(LocalSyncWorker.isRevisionRace(new java.io.IOException("Timeout")));
 }
}
