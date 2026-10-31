package com.svstraders.mobileinvoice;

import org.json.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;

/** Portable business records and saved photos; never exports auth or device keys. */
final class PhoneBackup {
 static final int MAX_BYTES=48_000_000;
 static String digest(JSONObject data)throws Exception{
  byte[] hash=MessageDigest.getInstance("SHA-256").digest(LocalRecordJournal.canonical(data).getBytes(StandardCharsets.UTF_8));StringBuilder result=new StringBuilder();for(byte value:hash)result.append(String.format(Locale.ROOT,"%02x",value&255));return result.toString();
 }
 static JSONObject create(String uid,JSONObject tables,JSONArray pictures)throws Exception{
  JSONObject body=new JSONObject().put("format","LedgerLoop phone backup").put("version",1).put("uid",uid).put("createdAt",System.currentTimeMillis()).put("tables",tables).put("pictures",pictures);
  body.put("checksum",digest(body));validate(uid,body);return body;
 }
 static JSONObject validate(String uid,JSONObject source)throws Exception{
  if(source.toString().getBytes(StandardCharsets.UTF_8).length>MAX_BYTES)throw new IllegalArgumentException("Phone backup exceeds the48MB limit. Existing records are kept.");
  JSONObject body=LocalRecordJournal.copy(source);String checksum=body.optString("checksum");body.remove("checksum");
  if(!"LedgerLoop phone backup".equals(body.optString("format"))||body.optInt("version")!=1||!uid.equals(body.optString("uid")))throw new IllegalArgumentException("Choose a LedgerLoop phone backup for this signed-in account.");
  if(!digest(body).equals(checksum))throw new IllegalArgumentException("Backup integrity check failed. Existing records are kept.");
  JSONObject tables=body.getJSONObject("tables");if(tables.length()!=LocalRecordJournal.TABLES.size())throw new IllegalArgumentException("The backup is missing account tables.");
  for(String table:LocalRecordJournal.TABLES)LocalRecordJournal.index(table,tables.getJSONArray(table));LocalRecordJournal.validateBackup(tables);
  Set<String> supplied=new HashSet<>();JSONArray pictures=body.getJSONArray("pictures");
  for(int i=0;i<pictures.length();i++){
   JSONObject picture=pictures.getJSONObject(i);String id=picture.getString("id"),url=picture.optString("url"),data=picture.getString("data");
   if(!(id.matches("local-photo://[a-fA-F0-9-]{36}")||PdfPhotoLinks.allowed(id))||!url.isEmpty()&&!PdfPhotoLinks.allowed(url)||data.length()>2_900_000||!data.matches("(?i)data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+")||!supplied.add(id))throw new IllegalArgumentException("Invalid saved photo in phone backup.");
  }
  Set<String> required=LocalSyncWorker.localPhotoReferences(tables);if(!supplied.containsAll(required))throw new IllegalArgumentException("A pending photo is missing from this backup. Existing records are kept.");
  body.put("checksum",checksum);return body;
 }
}
