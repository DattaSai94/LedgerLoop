package com.svstraders.mobileinvoice;
import android.database.Cursor;
import android.database.CursorWindow;
import android.database.sqlite.SQLiteCursor;
import org.json.*;
import org.junit.*;
import org.junit.runner.RunWith;
import org.robolectric.*;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.SQLiteMode;
import static org.junit.Assert.*;
/** Real SQLite/CursorWindow limits, rather than a mocked successful large read. */
@RunWith(RobolectricTestRunner.class) @Config(sdk=28,manifest=Config.NONE) @SQLiteMode(SQLiteMode.Mode.NATIVE)
public class OfflineLargeRecordTest {
 @Test public void largeAccountMustRemainReadableAfterInitialDownload()throws Exception{
  RuntimeEnvironment.getApplication().deleteDatabase("ledgerloop-records.db");JSONArray tables=new JSONArray();
  for(String name:LocalRecordJournal.TABLES){JSONArray rows=new JSONArray().put(new JSONArray().put("ID").put("Date").put("Customer").put("Details"));
   if(name.equals("Ledger"))for(int i=0;i<2400;i++)rows.put(new JSONArray().put("ENTRY_"+i).put("2026-10-31").put("Synthetic").put(("x".repeat(590)+" తెలుగు 😀")).put(1).put(0));
   tables.put(new JSONObject().put("table",name).put("revision",2).put("rows",rows));}
  try(LocalRecordStore store=new LocalRecordStore(RuntimeEnvironment.getApplication())){
   store.initialize("synthetic_large",new JSONObject().put("tables",tables));
   try(Cursor c=store.getReadableDatabase().rawQuery("SELECT body FROM accounts WHERE uid=?",new String[]{"synthetic_large"})){
    ((SQLiteCursor)c).setWindow(new CursorWindow("phone-sized",2*1024*1024));
    try{c.moveToFirst();fail("Old whole-journal row must exceed 2MiB");}catch(android.database.sqlite.SQLiteBlobTooBigException expected){}
   }
   assertEquals(2401,store.journal("synthetic_large").getJSONObject("local").getJSONArray("Ledger").length());
   JSONObject read=store.read("synthetic_large",new JSONObject().put("tables",new JSONArray().put("Ledger")));
   JSONArray before=read.getJSONArray("tables").getJSONObject(0).getJSONArray("rows"),after=new JSONArray(before.toString());after.put(new JSONArray().put("PENDING_LARGE").put("2026-10-31").put("Synthetic").put("restart test").put(1).put(0));
   store.commit("synthetic_large",new JSONObject().put("changes",new JSONArray().put(new JSONObject().put("table","Ledger").put("revision",read.getJSONArray("tables").getJSONObject(0).getLong("revision")).put("beforeRows",before).put("rows",after))));
  }
  try(LocalRecordStore reopened=new LocalRecordStore(RuntimeEnvironment.getApplication())){
   assertEquals(1,reopened.status("synthetic_large").getInt("pendingCount"));assertEquals(2402,reopened.journal("synthetic_large").getJSONObject("local").getJSONArray("Ledger").length());assertNull(reopened.journal("another_account"));
  }
 }
 @Test public void supportedLargePhotoCanBeReadAndBackedUp()throws Exception{
  RuntimeEnvironment.getApplication().deleteDatabase("ledgerloop-records.db");
  String data="data:image/jpeg;base64,"+"A".repeat(2600000);
  try(LocalRecordStore store=new LocalRecordStore(RuntimeEnvironment.getApplication())){
   JSONArray tables=new JSONArray();for(String name:LocalRecordJournal.TABLES)tables.put(new JSONObject().put("table",name).put("revision",2).put("rows",new JSONArray()));store.initialize("synthetic_photo",new JSONObject().put("tables",tables));
   String id=store.stagePicture("synthetic_photo",new JSONObject().put("pictureData",data));assertEquals(data,store.picture("synthetic_photo",id).getJSONObject("form").getString("pictureData"));
   assertEquals(data,store.backup("synthetic_photo").getJSONArray("pictures").getJSONObject(0).getString("data"));assertNull(store.picture("other_account",id));
  }
 }

}
