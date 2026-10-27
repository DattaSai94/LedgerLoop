package com.svstraders.mobileinvoice;
import com.google.android.gms.tasks.*;
import com.google.firebase.auth.*;
import com.google.firebase.firestore.*;
import org.json.*;
import org.junit.Test;
import org.mockito.MockedStatic;
import java.util.*;
import java.util.concurrent.TimeUnit;
import static org.junit.Assert.*;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;
/** Runs production save logic with synthetic snapshots and mocked network calls. */
public class FirebaseRecordStoreTest {
 @SuppressWarnings("unchecked") static <T> Task<T> done(T value){Task<T> t=mock(Task.class);when(t.getResult()).thenReturn(value);return t;}
 static JSONArray rows(int count)throws Exception{JSONArray r=new JSONArray();for(int i=0;i<count;i++)r.put(new JSONArray().put("ROW-"+i).put("2026-10-27").put("Synthetic").put("Entry").put(1));return r;}
 static class Fixture implements AutoCloseable {
  FirebaseAuth auth=mock(FirebaseAuth.class);FirebaseUser user=mock(FirebaseUser.class);FirebaseFirestore db=mock(FirebaseFirestore.class,RETURNS_DEEP_STUBS);Transaction tx=mock(Transaction.class);
  DocumentReference root=db.collection("users").document("synthetic-uid").collection("tables").document("Ledger");DocumentSnapshot parent=mock(DocumentSnapshot.class);QuerySnapshot chunks=mock(QuerySnapshot.class);MockedStatic<Tasks> tasks=mockStatic(Tasks.class);
  ArrayList<String> reads=new ArrayList<>(),deletes=new ArrayList<>();Map<String,Map<String,Object>> writes=new HashMap<>();
  Fixture(JSONArray old)throws Exception{
   when(auth.getCurrentUser()).thenReturn(user);when(user.getUid()).thenReturn("synthetic-uid");when(user.isEmailVerified()).thenReturn(true);when(user.getEmail()).thenReturn("synthetic@example.invalid");when(root.getPath()).thenReturn("users/synthetic-uid/tables/Ledger");when(parent.exists()).thenReturn(true);when(parent.getLong("revision")).thenReturn(7L);when(parent.contains("chunkCount")).thenReturn(true);
   List<DocumentSnapshot> docs=new ArrayList<>();for(int start=0;start<old.length();start+=20){JSONArray part=new JSONArray();for(int j=start;j<Math.min(start+20,old.length());j++)part.put(old.get(j));DocumentSnapshot doc=mock(DocumentSnapshot.class);when(doc.getId()).thenReturn("c"+(start/20));when(doc.getString("rowsJson")).thenReturn(part.toString());docs.add(doc);}when(parent.getLong("chunkCount")).thenReturn((long)docs.size());when(chunks.getDocuments()).thenReturn(docs);
   Task<QuerySnapshot> loaded=done(chunks);when(root.collection("chunks").limit(400).get(Source.SERVER)).thenReturn(loaded);
   when(root.collection("chunks").document(anyString())).thenAnswer(inv->{String path=root.getPath()+"/chunks/"+inv.getArgument(0);DocumentReference ref=mock(DocumentReference.class);when(ref.getPath()).thenReturn(path);return ref;});
   DocumentReference event=mock(DocumentReference.class);when(event.getPath()).thenReturn("users/synthetic-uid/activity/event");when(db.collection("users").document("synthetic-uid").collection("activity").document()).thenReturn(event);
   when(tx.get(any(DocumentReference.class))).thenAnswer(inv->{DocumentReference ref=inv.getArgument(0);reads.add(ref.getPath());if(!root.getPath().equals(ref.getPath()))throw new AssertionError("Serial fragment read: "+ref.getPath());return parent;});
   doAnswer(inv->{DocumentReference ref=inv.getArgument(0);writes.put(ref.getPath(),new HashMap<>((Map<String,Object>)inv.getArgument(1)));return tx;}).when(tx).set(any(DocumentReference.class),anyMap());doAnswer(inv->{deletes.add(((DocumentReference)inv.getArgument(0)).getPath());return tx;}).when(tx).delete(any(DocumentReference.class));
   tasks.when(()->Tasks.await(any(Task.class),anyLong(),any(TimeUnit.class))).thenAnswer(inv->((Task<?>)inv.getArgument(0)).getResult());tasks.when(()->Tasks.whenAllSuccess(anyCollection())).thenAnswer(inv->{List<Object> values=new ArrayList<>();for(Task<?> task:(Collection<Task<?>>)inv.getArgument(0))values.add(task.getResult());return done(values);});
   when(db.runTransaction(any(Transaction.Function.class))).thenAnswer(inv->{Object result=((Transaction.Function<?>)inv.getArgument(0)).apply(tx);return done(result);});
  }
  JSONObject commit(JSONArray next)throws Exception{return new FirebaseRecordStore(auth,db).execute("commit",new JSONObject().put("changes",new JSONArray().put(new JSONObject().put("table","Ledger").put("rows",next).put("revision",7))).toString());}
  public void close(){tasks.close();}
 }
 @Test public void largeLedgerUsesOneQueryAndOneTransactionRead()throws Exception{
  JSONArray old=rows(620),next=new JSONArray(old.toString());next.getJSONArray(619).put(4,2);
  try(Fixture f=new Fixture(old)){assertEquals(8,f.commit(next).getJSONArray("revisions").getJSONObject(0).getLong("revision"));assertEquals(1,f.reads.size());assertEquals(3,f.writes.size());assertTrue(f.writes.containsKey(f.root.getPath()+"/chunks/c30"));assertEquals(31,f.writes.get(f.root.getPath()).get("chunkCount"));verify(f.root.collection("chunks").limit(400),times(1)).get(Source.SERVER);}
 }
 @Test public void concurrentChangeRejectsAllWrites()throws Exception{
  try(Fixture f=new Fixture(rows(40))){when(f.parent.getLong("revision")).thenReturn(8L);try{f.commit(rows(41));fail("Expected revision conflict");}catch(IllegalStateException e){assertTrue(e.getMessage().contains("another device"));}assertTrue(f.writes.isEmpty());assertTrue(f.deletes.isEmpty());}
 }
 @Test public void shrinkAndGrowthPreserveUnchangedFragments()throws Exception{
  try(Fixture f=new Fixture(rows(60))){f.commit(rows(21));assertEquals(1,f.deletes.size());assertTrue(f.deletes.contains(f.root.getPath()+"/chunks/c2"));}
  try(Fixture f=new Fixture(rows(20))){f.commit(rows(21));assertEquals(3,f.writes.size());assertTrue(f.writes.containsKey(f.root.getPath()+"/chunks/c1"));assertFalse(f.writes.containsKey(f.root.getPath()+"/chunks/c0"));}
 }
 @Test public void failedPrefetchCannotStartAWrite()throws Exception{
  try(Fixture f=new Fixture(rows(40))){when(f.root.collection("chunks").limit(400).get(Source.SERVER)).thenThrow(new IllegalStateException("Synthetic network failure"));try{f.commit(rows(41));fail("Expected failed read");}catch(IllegalStateException e){assertTrue(e.getMessage().contains("network"));}assertTrue(f.writes.isEmpty());verify(f.db,never()).runTransaction(any(Transaction.Function.class));}
 }
 @Test public void accountSwitchAfterPrefetchCannotCommit()throws Exception{
  try(Fixture f=new Fixture(rows(20))){when(f.user.getUid()).thenReturn("synthetic-uid","other-uid");try{f.commit(rows(21));fail("Expected account switch rejection");}catch(IllegalStateException e){assertTrue(e.getMessage().contains("account changed"));}assertTrue(f.writes.isEmpty());}
 }
 @Test public void legacyInlineTableCreatesEveryRequiredFragment()throws Exception{
  try(Fixture f=new Fixture(rows(0))){when(f.parent.contains("chunkCount")).thenReturn(false);f.commit(rows(21));assertEquals(4,f.writes.size());assertTrue(f.writes.containsKey(f.root.getPath()+"/chunks/c0"));assertTrue(f.writes.containsKey(f.root.getPath()+"/chunks/c1"));assertEquals("synthetic-uid",f.writes.get(f.root.getPath()+"/chunks/c0").get("ownerUid"));}
 }

 static void prepareRead(Fixture f,List<String> order)throws Exception{
  DocumentReference profile=f.db.collection("users").document("synthetic-uid");DocumentSnapshot person=mock(DocumentSnapshot.class);when(person.exists()).thenReturn(true);when(person.getBoolean("enabled")).thenReturn(true);Task<DocumentSnapshot> personTask=done(person);when(profile.get(Source.DEFAULT)).thenReturn(personTask);
  SnapshotMetadata metadata=mock(SnapshotMetadata.class);when(f.parent.getMetadata()).thenReturn(metadata);when(f.chunks.getMetadata()).thenReturn(metadata);
  Task<DocumentSnapshot> rootTask=done(f.parent);Task<QuerySnapshot> chunkTask=done(f.chunks);
  when(f.root.get(Source.SERVER)).thenAnswer(inv->{order.add("root Ledger");return rootTask;});when(f.root.collection("chunks").limit(400).get(Source.SERVER)).thenAnswer(inv->{order.add("chunks Ledger");return chunkTask;});
  DocumentReference bills=f.db.collection("users").document("synthetic-uid").collection("tables").document("Bills");
  when(bills.get(Source.SERVER)).thenAnswer(inv->{order.add("root Bills");return rootTask;});when(bills.collection("chunks").limit(400).get(Source.SERVER)).thenAnswer(inv->{order.add("chunks Bills");return chunkTask;});
 }
 static JSONObject read(Fixture f,JSONObject known)throws Exception{return new FirebaseRecordStore(f.auth,f.db).execute("read",new JSONObject().put("tables",new JSONArray().put("Ledger").put("Bills")).put("server",true).put("knownRevisions",known).toString());}
 @Test public void changedTableReadsStartTogetherAndVerifyBothRoots()throws Exception{
  try(Fixture f=new Fixture(rows(41))){List<String> order=new ArrayList<>();prepareRead(f,order);JSONObject result=read(f,new JSONObject());assertEquals(Arrays.asList("root Ledger","root Bills","chunks Ledger","chunks Bills","root Ledger","root Bills"),order);assertEquals(41,result.getJSONArray("tables").getJSONObject(0).getJSONArray("rows").length());assertEquals(41,result.getJSONArray("tables").getJSONObject(1).getJSONArray("rows").length());assertTrue(f.writes.isEmpty());assertFalse(result.getBoolean("fromCache"));}
 }
 @Test public void unchangedRootsSkipAllFragmentAndVerificationReads()throws Exception{
  try(Fixture f=new Fixture(rows(41))){List<String> order=new ArrayList<>();prepareRead(f,order);JSONObject result=read(f,new JSONObject().put("Ledger",7).put("Bills",7));assertEquals(Arrays.asList("root Ledger","root Bills"),order);assertTrue(result.getJSONArray("tables").getJSONObject(0).getBoolean("unchanged"));assertTrue(result.getJSONArray("tables").getJSONObject(1).getBoolean("unchanged"));}
 }
 @Test public void changedRootOrMissingFragmentRejectsWholeRead()throws Exception{
  try(Fixture f=new Fixture(rows(41))){prepareRead(f,new ArrayList<>());DocumentSnapshot changed=mock(DocumentSnapshot.class);when(changed.exists()).thenReturn(true);when(changed.getLong("revision")).thenReturn(8L);SnapshotMetadata meta=mock(SnapshotMetadata.class);when(changed.getMetadata()).thenReturn(meta);Task<DocumentSnapshot> originalTask=done(f.parent),changedTask=done(changed);when(f.root.get(Source.SERVER)).thenReturn(originalTask,changedTask);try{read(f,new JSONObject());fail("Expected changed-root failure");}catch(IllegalStateException e){assertTrue(e.getMessage().contains("changed while loading"));}assertTrue(f.writes.isEmpty());}
  try(Fixture f=new Fixture(rows(41))){prepareRead(f,new ArrayList<>());when(f.chunks.getDocuments()).thenReturn(Collections.emptyList());try{read(f,new JSONObject());fail("Expected missing fragment");}catch(IllegalStateException e){assertTrue(e.getMessage().contains("fragment is missing"));}assertTrue(f.writes.isEmpty());}
 }
 @Test public void accountChangeAndBlockedProfileStillRejectReads()throws Exception{
  try(Fixture f=new Fixture(rows(21))){prepareRead(f,new ArrayList<>());when(f.auth.getCurrentUser()).thenReturn(f.user,null);try{read(f,new JSONObject());fail("Expected account rejection");}catch(IllegalStateException e){assertTrue(e.getMessage().contains("account changed"));}}
  try(Fixture f=new Fixture(rows(21))){prepareRead(f,new ArrayList<>());DocumentSnapshot person=mock(DocumentSnapshot.class);when(person.exists()).thenReturn(true);when(person.getBoolean("enabled")).thenReturn(false);Task<DocumentSnapshot> personTask=done(person);when(f.db.collection("users").document("synthetic-uid").get(Source.DEFAULT)).thenReturn(personTask);try{read(f,new JSONObject());fail("Expected blocked profile");}catch(IllegalStateException e){assertTrue(e.getMessage().contains("blocked"));}}
 }

 @Test public void mixedChangedAndUnchangedTablesOnlyFetchChangedFragments()throws Exception{
  try(Fixture f=new Fixture(rows(21))){List<String> order=new ArrayList<>();prepareRead(f,order);JSONObject result=read(f,new JSONObject().put("Bills",7));assertEquals(Arrays.asList("root Ledger","root Bills","chunks Ledger","root Ledger"),order);assertEquals(21,result.getJSONArray("tables").getJSONObject(0).getJSONArray("rows").length());assertTrue(result.getJSONArray("tables").getJSONObject(1).getBoolean("unchanged"));}
 }
 @Test public void networkFailureAndInvalidFragmentCountRejectWithoutWrites()throws Exception{
  try(Fixture f=new Fixture(rows(21))){prepareRead(f,new ArrayList<>());when(f.root.collection("chunks").limit(400).get(Source.SERVER)).thenThrow(new IllegalStateException("Synthetic network failure"));try{read(f,new JSONObject());fail("Expected failed download");}catch(IllegalStateException e){assertTrue(e.getMessage().contains("network"));}assertTrue(f.writes.isEmpty());}
  try(Fixture f=new Fixture(rows(21))){prepareRead(f,new ArrayList<>());when(f.parent.getLong("chunkCount")).thenReturn(401L);try{read(f,new JSONObject());fail("Expected bounded fragments");}catch(IllegalStateException e){assertTrue(e.getMessage().contains("fragment count"));}assertTrue(f.writes.isEmpty());}
 }
 @Test public void cachedVerificationIsReportedAsCachedData()throws Exception{
  try(Fixture f=new Fixture(rows(21))){prepareRead(f,new ArrayList<>());SnapshotMetadata meta=mock(SnapshotMetadata.class);when(meta.isFromCache()).thenReturn(true);when(f.chunks.getMetadata()).thenReturn(meta);assertTrue(read(f,new JSONObject()).getBoolean("fromCache"));}
 }

}
