package com.svstraders.mobileinvoice;

import com.google.android.gms.tasks.Tasks;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseUser;
import com.google.firebase.firestore.DocumentReference;
import com.google.firebase.firestore.DocumentSnapshot;
import com.google.firebase.firestore.FirebaseFirestore;
import com.google.firebase.firestore.FieldValue;
import com.google.firebase.firestore.Source;
import com.google.firebase.firestore.QuerySnapshot;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.TimeUnit;

/** Account-scoped transactional storage. No tokens or admin credentials cross into page code. */
final class FirebaseRecordStore {
    private static final Set<String> TABLES = Set.of("InvoiceData", "Customers", "Ledger", "Ledger Parties", "Bills", "Settings");
    private final FirebaseAuth auth;
    private final FirebaseFirestore db;
    FirebaseRecordStore(FirebaseAuth auth) { this(auth,FirebaseFirestore.getInstance()); }
    FirebaseRecordStore(FirebaseAuth auth,FirebaseFirestore db) { this.auth=auth; this.db=db; }
    JSONObject execute(String operation, String input) throws Exception {
        FirebaseUser user=auth.getCurrentUser();
        if(user==null || !user.isEmailVerified())throw new IllegalStateException("Sign in with a verified account first.");
        final String uid=user.getUid();
        JSONObject request=new JSONObject(input==null?"{}":input);
        if(request.has("expectedUid")&&!uid.equals(request.getString("expectedUid")))throw new IllegalStateException("The signed-in account changed. Saved phone data was kept.");
        if("read".equals(operation)&&request.optBoolean("cacheOnly")){
            DocumentSnapshot profile=Tasks.await(db.collection("users").document(uid).get(Source.CACHE),3,TimeUnit.SECONDS);
            if(!profile.exists()||Boolean.FALSE.equals(profile.getBoolean("enabled")))throw new IllegalStateException("Connect once to verify this account.");
        }else if("read".equals(operation)||"profile".equals(operation))ensureProfile(user,"profile".equals(operation));
        if("profile".equals(operation))return new JSONObject().put("registered",true);
        if("activity".equals(operation)) {
            QuerySnapshot history=Tasks.await(db.collection("users").document(uid).collection("activity").orderBy("createdAt",com.google.firebase.firestore.Query.Direction.DESCENDING).limit(100).get(Source.SERVER),30,TimeUnit.SECONDS);
            JSONArray events=new JSONArray();
            for(DocumentSnapshot event:history.getDocuments()){com.google.firebase.Timestamp time=event.getTimestamp("createdAt");events.put(new JSONObject().put("id",event.getId()).put("action",event.getString("action")).put("reference",event.getString("reference")).put("actorEmail",event.getString("actorEmail")).put("createdAt",time==null?0:time.toDate().getTime()).put("tables",new JSONArray((java.util.List<?>)event.get("tables"))));}
            ensureSameAccount(uid);return new JSONObject().put("events",events);
        }
        if("users".equals(operation)) {
            if(!"dattusamudrala@gmail.com".equalsIgnoreCase(user.getEmail()))throw new IllegalStateException("Administrator access required.");
            QuerySnapshot users=Tasks.await(db.collection("users").limit(500).get(Source.SERVER),30,TimeUnit.SECONDS);JSONArray values=new JSONArray();
            for(DocumentSnapshot person:users.getDocuments()){if(!person.contains("email"))continue;com.google.firebase.Timestamp time=person.getTimestamp("lastSignInAt");java.text.SimpleDateFormat format=new java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'",java.util.Locale.US);format.setTimeZone(java.util.TimeZone.getTimeZone("UTC"));String email=person.getString("email");values.put(new JSONObject().put("uid",person.getId()).put("email",email).put("isAdmin","dattusamudrala@gmail.com".equalsIgnoreCase(email)).put("enabled",person.getBoolean("enabled")).put("lastSignInAt",time==null?"":format.format(time.toDate())));}
            ensureSameAccount(uid);return new JSONObject().put("users",values);
        }
        if("access".equals(operation)) {
            if(!"dattusamudrala@gmail.com".equalsIgnoreCase(user.getEmail()))throw new IllegalStateException("Administrator access required.");
            String target=request.getString("uid");if(!target.matches("[A-Za-z0-9_-]{1,128}")||target.equals(uid))throw new IllegalArgumentException("Invalid user access change.");
            Map<String,Object> access=new HashMap<>();access.put("enabled",request.getBoolean("enabled"));access.put("updatedAt",FieldValue.serverTimestamp());
            DocumentReference targetProfile=db.collection("users").document(target);
            Tasks.await(db.runTransaction(transaction->{DocumentSnapshot current=transaction.get(targetProfile);if(current.exists())transaction.update(targetProfile,access);else{if(request.optBoolean("enabled"))throw new IllegalStateException("The user must sign in before being allowed.");Map<String,Object> record=new HashMap<>();record.put("uid",target);record.put("email",request.optString("email",""));record.put("displayName","");record.put("enabled",false);record.put("createdAt",FieldValue.serverTimestamp());record.put("lastSignInAt",new com.google.firebase.Timestamp(new java.util.Date(0)));record.put("updatedAt",FieldValue.serverTimestamp());transaction.set(targetProfile,record);}return null;}),30,TimeUnit.SECONDS);ensureSameAccount(uid);return new JSONObject().put("saved",true);
        }
        if("read".equals(operation)) {
            JSONArray names=request.getJSONArray("tables"),result=new JSONArray();boolean cached=false;Source readSource=request.optBoolean("cacheOnly")?Source.CACHE:request.optBoolean("server",false)?Source.SERVER:Source.DEFAULT;
            if(names.length()>TABLES.size())throw new IllegalArgumentException("Too many tables requested.");
            ArrayList<com.google.android.gms.tasks.Task<DocumentSnapshot>> reads=new ArrayList<>();
            for(int i=0;i<names.length();i++){String name=names.getString(i);checkTable(name);reads.add(reference(uid,name).get(readSource));}
            java.util.List<DocumentSnapshot> documents=Tasks.await(Tasks.<DocumentSnapshot>whenAllSuccess(reads),30,TimeUnit.SECONDS);
            JSONObject known=request.optJSONObject("knownRevisions");
            // Start all changed-table fragment downloads before waiting for any one.
            // Roots are verified again only after every fragment download has finished.
            ArrayList<Integer> fragmented=new ArrayList<>();
            ArrayList<com.google.android.gms.tasks.Task<QuerySnapshot>> fragmentReads=new ArrayList<>();
            for(int i=0;i<names.length();i++) {
                DocumentSnapshot document=documents.get(i);
                cached=cached||document.getMetadata().isFromCache();
                if(!document.exists()&&document.getMetadata().isFromCache())throw new IllegalStateException("Connect once to verify your saved account records. No data was reset.");
                String name=names.getString(i);
                long revision=document.exists()&&document.getLong("revision")!=null?document.getLong("revision"):0;
                if(known!=null&&known.has(name)&&known.optLong(name,-1)==revision)continue;
                if(document.exists()&&document.contains("chunkCount")) {
                    long count=document.getLong("chunkCount");
                    if(count<0||count>400)throw new IllegalStateException("Invalid data fragment count. No data was reset.");
                    fragmented.add(i);fragmentReads.add(reference(uid,name).collection("chunks").limit(400).get(readSource));
                }
            }
            java.util.List<QuerySnapshot> fragments=fragmentReads.isEmpty()?java.util.Collections.emptyList():Tasks.await(Tasks.<QuerySnapshot>whenAllSuccess(fragmentReads),30,TimeUnit.SECONDS);
            ArrayList<com.google.android.gms.tasks.Task<DocumentSnapshot>> verificationReads=new ArrayList<>();
            for(int index:fragmented)verificationReads.add(reference(uid,names.getString(index)).get(readSource));
            java.util.List<DocumentSnapshot> verified=verificationReads.isEmpty()?java.util.Collections.emptyList():Tasks.await(Tasks.<DocumentSnapshot>whenAllSuccess(verificationReads),30,TimeUnit.SECONDS);
            for(int i=0;i<names.length();i++) {
                String name=names.getString(i);DocumentSnapshot document=documents.get(i);
                long revision=document.exists()&&document.getLong("revision")!=null?document.getLong("revision"):0;
                if(known!=null&&known.has(name)&&known.optLong(name,-1)==revision){result.put(new JSONObject().put("table",name).put("revision",revision).put("unchanged",true));continue;}
                JSONArray rows=new JSONArray();int partIndex=fragmented.indexOf(i);
                if(partIndex>=0) {
                    QuerySnapshot chunks=fragments.get(partIndex);DocumentSnapshot checked=verified.get(partIndex);
                    cached=cached||chunks.getMetadata().isFromCache()||checked.getMetadata().isFromCache();
                    if(!checked.exists()||checked.getLong("revision")==null||checked.getLong("revision")!=revision)throw new IllegalStateException("Records changed while loading. Refresh before retrying. No data was reset.");
                    Map<String,DocumentSnapshot> byId=new HashMap<>();for(DocumentSnapshot chunk:chunks.getDocuments())byId.put(chunk.getId(),chunk);
                    int count=document.getLong("chunkCount").intValue();
                    for(int part=0;part<count;part++){DocumentSnapshot chunk=byId.get("c"+part);if(chunk==null)throw new IllegalStateException("A data fragment is missing. No data was reset.");JSONArray values=new JSONArray(chunk.getString("rowsJson"));for(int index=0;index<values.length();index++)rows.put(values.get(index));}
                }else if(document.exists())rows=new JSONArray(document.getString("rowsJson"));
                result.put(new JSONObject().put("table",name).put("revision",revision).put("rows",rows));
            }
            ensureSameAccount(uid);return new JSONObject().put("tables",result).put("fromCache",cached);
        }
        if(!"commit".equals(operation))throw new IllegalArgumentException("Unsupported Firebase data operation.");
        JSONArray changes=request.getJSONArray("changes");
        if(changes.length()<1 || changes.length()>TABLES.size())throw new IllegalArgumentException("Invalid table changes.");
        Set<String> seen=new HashSet<>();ArrayList<String> names=new ArrayList<>(),payloads=new ArrayList<>();ArrayList<Long> expected=new ArrayList<>();int transferBytes=0;
        for(int i=0;i<changes.length();i++) {
            JSONObject change=changes.getJSONObject(i);String name=change.getString("table");checkTable(name);
            if(!seen.add(name))throw new IllegalArgumentException("Duplicate table change.");
            String rows=change.getJSONArray("rows").toString();transferBytes+=rows.getBytes(java.nio.charset.StandardCharsets.UTF_8).length;if(transferBytes>8000000)throw new IllegalArgumentException("This update exceeds the safe transfer limit. No changes were saved.");
            if(rows.getBytes(java.nio.charset.StandardCharsets.UTF_8).length>8000000)throw new IllegalArgumentException("This update exceeds the safe transfer limit. No changes were saved.");
            names.add(name);payloads.add(rows);expected.add(change.getLong("revision"));
        }
        ArrayList<ArrayList<String>> parts=new ArrayList<>();for(String payload:payloads)parts.add(splitRows(new JSONArray(payload)));
        JSONObject activity=request.optJSONObject("activity");
        String action=activity==null?"updateRecords":activity.optString("action","updateRecords"),reference=activity==null?"":activity.optString("reference","");
        if(!action.matches("[A-Za-z]{1,64}")||reference.length()>120)throw new IllegalArgumentException("Invalid activity details.");
        DocumentReference eventRef=db.collection("users").document(uid).collection("activity").document();
        Map<String,Object> eventData=new HashMap<>();eventData.put("actorUid",uid);eventData.put("actorEmail",user.getEmail());eventData.put("action",action);eventData.put("reference",reference);eventData.put("tables",names);eventData.put("createdAt",FieldValue.serverTimestamp());
        // Fetch fragments in one server query per table, in parallel. The transaction
        // still checks each root revision before using this comparison snapshot.
        // Any intervening normal writer increments that root and rejects this save.
        ArrayList<com.google.android.gms.tasks.Task<QuerySnapshot>> chunkReads=new ArrayList<>();
        for(String name:names)chunkReads.add(reference(uid,name).collection("chunks").limit(400).get(Source.SERVER));
        java.util.List<QuerySnapshot> snapshots=Tasks.await(Tasks.<QuerySnapshot>whenAllSuccess(chunkReads),30,TimeUnit.SECONDS);
        ArrayList<Map<String,String>> previous=new ArrayList<>();
        for(QuerySnapshot snapshot:snapshots){Map<String,String> chunks=new HashMap<>();for(DocumentSnapshot chunk:snapshot.getDocuments())chunks.put(chunk.getId(),chunk.getString("rowsJson"));previous.add(chunks);}
        ensureSameAccount(uid);
        JSONObject result=Tasks.await(db.runTransaction(transaction->{
            ensureSameAccount(uid);ArrayList<Long> oldCounts=new ArrayList<>();
            for(int i=0;i<names.size();i++) {
                DocumentSnapshot current=transaction.get(reference(uid,names.get(i)));
                long revision=current.exists()?current.getLong("revision"):0;
                if(revision!=expected.get(i))throw new IllegalStateException("Records changed on another device. Refresh before retrying.");
                long oldCount=current.exists()&&current.contains("chunkCount")?current.getLong("chunkCount"):0;
                oldCounts.add(oldCount);
            }
            JSONArray revisions=new JSONArray();int writes=0;
            for(int i=0;i<names.size();i++) {
                Map<String,Object> data=new HashMap<>();data.put("ownerUid",uid);data.put("table",names.get(i));data.put("rowsJson","[]");data.put("chunkCount",parts.get(i).size());data.put("revision",expected.get(i)+1);data.put("updatedAt",FieldValue.serverTimestamp());
                transaction.set(reference(uid,names.get(i)),data);writes++;
                for(int part=0;part<parts.get(i).size();part++){
                    String payload=parts.get(i).get(part);
                    if(payload.equals(previous.get(i).get("c"+part)))continue;
                    Map<String,Object> chunk=new HashMap<>(data);chunk.remove("chunkCount");chunk.put("rowsJson",payload);
                    transaction.set(reference(uid,names.get(i)).collection("chunks").document("c"+part),chunk);writes++;
                }
                for(int part=parts.get(i).size();part<oldCounts.get(i);part++){transaction.delete(reference(uid,names.get(i)).collection("chunks").document("c"+part));writes++;}
                if(writes>450)throw new IllegalStateException("Too many fragments changed. No changes were saved.");
                try {revisions.put(new JSONObject().put("table",names.get(i)).put("revision",expected.get(i)+1));}catch(Exception error){throw new IllegalStateException(error);}
            }
            transaction.set(eventRef,eventData);
            try{return new JSONObject().put("revisions",revisions);}catch(Exception error){throw new IllegalStateException(error);}
        }),40,TimeUnit.SECONDS);
        ensureSameAccount(uid);return result;
    }
    private void ensureProfile(FirebaseUser user,boolean touch) throws Exception {
        DocumentReference profile=db.collection("users").document(user.getUid());DocumentSnapshot existing=Tasks.await(profile.get(Source.DEFAULT),30,TimeUnit.SECONDS);
        if(existing.exists()&&Boolean.FALSE.equals(existing.getBoolean("enabled")))throw new IllegalStateException("This account has been blocked by the administrator.");
        if(!existing.exists()&&existing.getMetadata().isFromCache())throw new IllegalStateException("Connect once to register your account securely.");
        if(!existing.exists()||touch){Tasks.await(db.runTransaction(transaction->{DocumentSnapshot current=transaction.get(profile);if(current.exists()&&Boolean.FALSE.equals(current.getBoolean("enabled")))throw new IllegalStateException("This account is blocked.");Map<String,Object> data=new HashMap<>();data.put("uid",user.getUid());data.put("email",user.getEmail());String display=user.getDisplayName()==null?"":user.getDisplayName();data.put("displayName",display.substring(0,Math.min(display.length(),120)));data.put("enabled",true);data.put("createdAt",current.exists()?current.get("createdAt"):FieldValue.serverTimestamp());data.put("lastSignInAt",FieldValue.serverTimestamp());data.put("updatedAt",FieldValue.serverTimestamp());transaction.set(profile,data);return null;}),30,TimeUnit.SECONDS);}
    }
    private ArrayList<String> splitRows(JSONArray rows) throws Exception {
        ArrayList<String> parts=new ArrayList<>();JSONArray chunk=new JSONArray();int bytes=2;
        for(int i=0;i<rows.length();i++){Object row=rows.get(i);int length=row.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8).length+1;if(length>80000)throw new IllegalArgumentException("A single record is too large.");if(chunk.length()>0&&(chunk.length()>=20||bytes+length>80000)){parts.add(chunk.toString());chunk=new JSONArray();bytes=2;}chunk.put(row);bytes+=length;}
        if(chunk.length()>0)parts.add(chunk.toString());if(parts.size()>400)throw new IllegalArgumentException("This table has too many fragments for one update.");return parts;
    }
    private DocumentReference reference(String uid,String name){return db.collection("users").document(uid).collection("tables").document(name.replace(' ','_'));}
    private void checkTable(String name){if(!TABLES.contains(name))throw new IllegalArgumentException("Unknown data table.");}
    private void ensureSameAccount(String uid){FirebaseUser user=auth.getCurrentUser();if(user==null || !uid.equals(user.getUid()))throw new IllegalStateException("The signed-in account changed. Reload the app.");}
}
