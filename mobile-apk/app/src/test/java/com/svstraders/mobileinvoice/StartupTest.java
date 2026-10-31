package com.svstraders.mobileinvoice;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import org.mockito.MockedStatic;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseUser;
import androidx.work.WorkManager;
import java.util.concurrent.ExecutorService;
import org.json.*;
import static org.junit.Assert.*;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;
@RunWith(RobolectricTestRunner.class) @Config(sdk={28,35})
public class StartupTest {
 private void assertReady(MainActivity activity)throws Exception{var field=MainActivity.class.getDeclaredField("appReady");field.setAccessible(true);assertTrue("The real app opened; startup fallback is not success",field.getBoolean(activity));}

 private void directExecutor(MainActivity activity)throws Exception{
  var field=MainActivity.class.getDeclaredField("networkExecutor");field.setAccessible(true);((ExecutorService)field.get(activity)).shutdownNow();ExecutorService direct=mock(ExecutorService.class);doAnswer(call->{((Runnable)call.getArgument(0)).run();return null;}).when(direct).execute(any(Runnable.class));field.set(activity,direct);
 }
 private FirebaseAuth signedIn(){FirebaseAuth auth=mock(FirebaseAuth.class);FirebaseUser user=mock(FirebaseUser.class);when(user.getUid()).thenReturn("synthetic_startup");when(user.isEmailVerified()).thenReturn(true);when(auth.getCurrentUser()).thenReturn(user);return auth;}
 @Test public void freshLaunchCreatesAndResumesActivity()throws Exception{
  FirebaseAuth auth=mock(FirebaseAuth.class);try(MockedStatic<FirebaseAuth> singleton=mockStatic(FirebaseAuth.class)){singleton.when(FirebaseAuth::getInstance).thenReturn(auth);try(var controller=Robolectric.buildActivity(MainActivity.class)){assertReady(controller.setup().get());}}
 }
 @Test public void signedInLaunchCreatesAndResumesActivity()throws Exception{
  FirebaseAuth auth=signedIn();try(MockedStatic<FirebaseAuth> singleton=mockStatic(FirebaseAuth.class);MockedStatic<LocalSyncWorker> sync=mockStatic(LocalSyncWorker.class)){
   singleton.when(FirebaseAuth::getInstance).thenReturn(auth);try(var controller=Robolectric.buildActivity(MainActivity.class)){MainActivity activity=controller.create().get();directExecutor(activity);controller.start().resume().visible();assertReady(activity);sync.verify(()->LocalSyncWorker.schedule(any(),eq("synthetic_startup"),eq(false)),times(1));}
  }
 }
 @Test public void schedulingFailureCannotCloseAppOrRemovePhoneRecords()throws Exception{
  FirebaseAuth auth=signedIn();try(MockedStatic<FirebaseAuth> singleton=mockStatic(FirebaseAuth.class);MockedStatic<LocalSyncWorker> sync=mockStatic(LocalSyncWorker.class)){
   singleton.when(FirebaseAuth::getInstance).thenReturn(auth);sync.when(()->LocalSyncWorker.schedule(any(),anyString(),anyBoolean())).thenThrow(new IllegalStateException("Synthetic scheduler unavailable"));
   try(var controller=Robolectric.buildActivity(MainActivity.class)){
    MainActivity activity=controller.create().get();directExecutor(activity);var field=MainActivity.class.getDeclaredField("phoneRecords");field.setAccessible(true);LocalRecordStore phone=(LocalRecordStore)field.get(activity);
    JSONArray tables=new JSONArray();for(String table:LocalRecordJournal.TABLES)tables.put(new JSONObject().put("table",table).put("revision",2).put("rows",table.equals("Settings")?new JSONArray():new JSONArray().put(new JSONArray().put("ID").put("Date").put("Customer"))));phone.initialize("synthetic_startup",new JSONObject().put("tables",tables));
    JSONArray old=phone.journal("synthetic_startup").getJSONObject("local").getJSONArray("Ledger"),rows=new JSONArray(old.toString());rows.put(new JSONArray().put("KEEP_PHONE_ENTRY").put("2026-10-31").put("Synthetic").put("").put(25).put(0));phone.commit("synthetic_startup",new JSONObject().put("changes",new JSONArray().put(new JSONObject().put("table","Ledger").put("revision",2).put("beforeRows",old).put("rows",rows))));
    controller.start().resume().visible();assertReady(activity);assertEquals(1,phone.status("synthetic_startup").getInt("pendingCount"));assertTrue(phone.status("synthetic_startup").getString("error").contains("Background sync could not start"));assertTrue(phone.journal("synthetic_startup").getJSONObject("local").getJSONArray("Ledger").toString().contains("KEEP_PHONE_ENTRY"));
   }
  }
 }
 @Test public void schedulerInitializesLazilyAndKeepsUniqueWorkPolicy()throws Exception{
  WorkManager manager=mock(WorkManager.class);try(MockedStatic<WorkManager> work=mockStatic(WorkManager.class)){
   work.when(()->WorkManager.getInstance(any())).thenThrow(new IllegalStateException("Not initialized")).thenReturn(manager);
   LocalSyncWorker.schedule(RuntimeEnvironment.getApplication(),"synthetic_startup",true);
   work.verify(()->WorkManager.initialize(any(),any(androidx.work.Configuration.class)),times(1));verify(manager).enqueueUniqueWork(eq("ledgerloop-sync-synthetic_startup"),eq(androidx.work.ExistingWorkPolicy.APPEND_OR_REPLACE),any(androidx.work.OneTimeWorkRequest.class));
  }
 }

 @Test public void unexpectedStartupErrorShowsDiagnosticsInsteadOfClosing()throws Exception{
  try(MockedStatic<FirebaseAuth> singleton=mockStatic(FirebaseAuth.class)){
   singleton.when(FirebaseAuth::getInstance).thenThrow(new IllegalStateException("Synthetic SDK startup error"));
   try(var controller=Robolectric.buildActivity(MainActivity.class)){
    MainActivity activity=controller.setup().get();var field=MainActivity.class.getDeclaredField("appReady");field.setAccessible(true);assertFalse(field.getBoolean(activity));android.view.ViewGroup root=activity.findViewById(android.R.id.content);android.view.ViewGroup layout=(android.view.ViewGroup)root.getChildAt(0);assertTrue(((android.widget.TextView)layout.getChildAt(0)).getText().toString().contains("saved records are kept"));((android.widget.Button)layout.getChildAt(1)).performClick();android.content.ClipboardManager clipboard=(android.content.ClipboardManager)activity.getSystemService(android.content.Context.CLIPBOARD_SERVICE);assertTrue(clipboard.getPrimaryClip().getItemAt(0).getText().toString().contains("Synthetic SDK startup error"));
   }
  }
 }

 @Test public void systemJobRestartsCanObtainConfigurationWithoutEagerInitialization()throws Exception{
  assertTrue(RuntimeEnvironment.getApplication() instanceof androidx.work.Configuration.Provider);
  try(MockedStatic<WorkManager> work=mockStatic(WorkManager.class)){
   androidx.work.Configuration config=((androidx.work.Configuration.Provider)RuntimeEnvironment.getApplication()).getWorkManagerConfiguration();assertNotNull(config);assertNotNull(config.getInitializationExceptionHandler());assertNotNull(config.getSchedulingExceptionHandler());config.getSchedulingExceptionHandler().accept(new IllegalStateException("Synthetic OS scheduler unavailable"));work.verifyNoInteractions();
  }
 }
}
