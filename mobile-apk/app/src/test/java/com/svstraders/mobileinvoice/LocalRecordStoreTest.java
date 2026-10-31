package com.svstraders.mobileinvoice;
import org.junit.*;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import org.json.*;
@RunWith(RobolectricTestRunner.class) @Config(sdk=28,manifest=Config.NONE)
public class LocalRecordStoreTest {
 @Before public void clean(){RuntimeEnvironment.getApplication().deleteDatabase("ledgerloop-records.db");}
 private JSONObject snapshot()throws Exception{JSONArray tables=new JSONArray();for(String table:LocalRecordJournal.TABLES)tables.put(new JSONObject().put("table",table).put("revision",2).put("rows",new JSONArray().put(new JSONArray().put("ID").put("Date").put("Customer"))));return new JSONObject().put("tables",tables);}
 private JSONObject save(LocalRecordStore store,String uid,String id)throws Exception{JSONObject read=store.read(uid,new JSONObject().put("tables",new JSONArray().put("Ledger")));JSONArray old=read.getJSONArray("tables").getJSONObject(0).getJSONArray("rows"),next=new JSONArray(old.toString());next.put(new JSONArray().put(id).put("2026-10-30").put("Synthetic").put("").put(10).put(0));return store.commit(uid,new JSONObject().put("activity",new JSONObject().put("action","saveLedgerEntry")).put("changes",new JSONArray().put(new JSONObject().put("table","Ledger").put("revision",read.getJSONArray("tables").getJSONObject(0).getLong("revision")).put("beforeRows",old).put("rows",next))));}
 @Test public void financialRecordAndPendingOutboxSurviveClosingAndReopeningApp()throws Exception{
  try(LocalRecordStore store=new LocalRecordStore(RuntimeEnvironment.getApplication())){store.initialize("account_A",snapshot());JSONObject response=save(store,"account_A","PHONE_A");assertTrue(response.getBoolean("savedOnPhone"));assertEquals(1,response.getInt("pendingCount"));}
  try(LocalRecordStore reopened=new LocalRecordStore(RuntimeEnvironment.getApplication())){assertEquals(1,reopened.status("account_A").getInt("pendingCount"));assertTrue(reopened.journal("account_A").getJSONObject("local").getJSONArray("Ledger").toString().contains("PHONE_A"));assertNull(reopened.journal("account_B"));}
 }
 @Test public void malformedWriteCannotLoseAlreadySavedPhoneData()throws Exception{
  try(LocalRecordStore store=new LocalRecordStore(RuntimeEnvironment.getApplication())){store.initialize("account_A",snapshot());save(store,"account_A","PHONE_A");String before=store.journal("account_A").toString();try{save(store,"account_A","PHONE_A");fail("Duplicate accepted");}catch(IllegalStateException expected){}assertEquals(before,store.journal("account_A").toString());}
 }
 @Test public void accountPhotosAndSharedLinksStayPrivateAcrossLogins()throws Exception{
  String image="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aQ2kAAAAASUVORK5CYII=";String id;
  try(LocalRecordStore store=new LocalRecordStore(RuntimeEnvironment.getApplication())){id=store.stagePicture("account_A",new JSONObject().put("pictureData",image));store.rememberLinks("account_A",new JSONArray().put("https://drive.google.com/file/d/ORIGINAL/view"),new JSONArray().put("https://drive.google.com/file/d/SHARED/view"));}
  try(LocalRecordStore reopened=new LocalRecordStore(RuntimeEnvironment.getApplication())){assertEquals(image,reopened.picture("account_A",id).getJSONObject("form").getString("pictureData"));assertNull(reopened.picture("account_B",id));assertEquals(0,reopened.sharedLinks("account_B",new JSONArray().put("https://drive.google.com/file/d/ORIGINAL/view")).length());}
 }
 @Test public void confirmedSyncKeepsIndependentRemoteRowsAndClearsOnlyAcknowledgedOperation()throws Exception{
  try(LocalRecordStore store=new LocalRecordStore(RuntimeEnvironment.getApplication())){
   store.initialize("account_A",snapshot());save(store,"account_A","PHONE_A");JSONObject head=store.head("account_A"),fresh=snapshot();
   JSONArray remote=fresh.getJSONArray("tables").getJSONObject(2).getJSONArray("rows");remote.put(new JSONArray().put("REMOTE_B").put("2026-10-30").put("Synthetic").put("").put(5).put(0));
   JSONObject cloud=new JSONObject();for(int t=0;t<fresh.getJSONArray("tables").length();t++){JSONObject table=fresh.getJSONArray("tables").getJSONObject(t);cloud.put(table.getString("table"),table.getJSONArray("rows"));}
   JSONObject merged=LocalRecordJournal.applyAll(cloud,head.getJSONArray("patches"));for(int t=0;t<fresh.getJSONArray("tables").length();t++){JSONObject table=fresh.getJSONArray("tables").getJSONObject(t);table.put("rows",merged.getJSONArray(table.getString("table"))).put("revision",3);}
   store.acceptCloud("account_A",fresh,head.getString("id"));assertEquals(0,store.status("account_A").getInt("pendingCount"));String rows=store.journal("account_A").getJSONObject("local").getJSONArray("Ledger").toString();assertTrue(rows.contains("PHONE_A"));assertTrue(rows.contains("REMOTE_B"));
  }
 }

 @Test public void incompleteCloudSnapshotCannotRemovePhoneRecordsOrPendingOperation()throws Exception{
  try(LocalRecordStore store=new LocalRecordStore(RuntimeEnvironment.getApplication())){
   store.initialize("account_A",snapshot());save(store,"account_A","PHONE_A");String before=store.journal("account_A").toString();
   JSONObject incomplete=snapshot();incomplete.getJSONArray("tables").remove(0);
   try{store.acceptCloud("account_A",incomplete,store.head("account_A").getString("id"));fail("Incomplete snapshot accepted");}catch(IllegalStateException expected){}
   assertEquals(before,store.journal("account_A").toString());
   JSONObject duplicate=snapshot();duplicate.getJSONArray("tables").put(duplicate.getJSONArray("tables").getJSONObject(0));
   try{store.acceptCloud("account_A",duplicate,null);fail("Duplicate snapshot accepted");}catch(IllegalStateException expected){}
   assertEquals(before,store.journal("account_A").toString());
  }
 }

 @Test public void notificationsAreInProcessAndListenerFailureCannotLoseAnUpdate()throws Exception{
  java.util.concurrent.atomic.AtomicInteger calls=new java.util.concurrent.atomic.AtomicInteger();Runnable broken=()->{throw new IllegalStateException("Synthetic closed screen");},listener=calls::incrementAndGet;
  try(LocalRecordStore store=new LocalRecordStore(RuntimeEnvironment.getApplication())){LocalRecordStore.addListener(broken);LocalRecordStore.addListener(listener);try{store.notifyChanged();assertEquals(1,calls.get());}finally{LocalRecordStore.removeListener(broken);LocalRecordStore.removeListener(listener);}store.notifyChanged();assertEquals(1,calls.get());}
 }
 @Test public void lastSuccessfulSyncDoesNotAdvanceUntilAllPendingWritesAreAcknowledged()throws Exception{
  try(LocalRecordStore store=new LocalRecordStore(RuntimeEnvironment.getApplication())){
   store.initialize("account_A",snapshot());JSONObject j=store.journal("account_A");j.put("lastSync",12345).put("lastSuccessfulSync",12345);android.content.ContentValues values=new android.content.ContentValues();values.put("body",j.toString());store.getWritableDatabase().update("accounts",values,"uid=?",new String[]{"account_A"});
   save(store,"account_A","PENDING");store.acceptCloud("account_A",snapshot(),null);assertEquals(12345,store.status("account_A").getLong("lastSync"));assertEquals(1,store.status("account_A").getInt("pendingCount"));
   JSONObject confirmed=snapshot();for(int n=0;n<confirmed.getJSONArray("tables").length();n++){JSONObject table=confirmed.getJSONArray("tables").getJSONObject(n);if(table.getString("table").equals("Ledger"))table.put("rows",store.journal("account_A").getJSONObject("local").getJSONArray("Ledger"));}
   store.acceptCloud("account_A",confirmed,store.head("account_A").getString("id"));assertTrue(store.status("account_A").getLong("lastSync")>12345);assertEquals(0,store.status("account_A").getInt("pendingCount"));
  }
 }
 @Test public void oldPendingErrorTimestampIsNotPresentedAsSuccessfulSync()throws Exception{
  try(LocalRecordStore store=new LocalRecordStore(RuntimeEnvironment.getApplication())){
   store.initialize("account_A",snapshot());save(store,"account_A","PENDING");JSONObject j=store.journal("account_A");j.put("lastSync",12345).put("error","Synthetic conflict");android.content.ContentValues values=new android.content.ContentValues();values.put("body",j.toString());store.getWritableDatabase().update("accounts",values,"uid=?",new String[]{"account_A"});assertEquals(0,store.status("account_A").getLong("lastSync"));
  }
 }

}
