package com.svstraders.mobileinvoice;
import com.google.firebase.auth.*;
import com.google.android.gms.tasks.Tasks;
import org.json.*;
import java.net.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.TimeUnit;
/** Authenticated media work. Never stores tokens in the outbox. */
final class BackgroundAppsScript {
 static JSONObject call(FirebaseAuth auth,String uid,String method,JSONArray args)throws Exception{
  FirebaseUser user=auth.getCurrentUser();if(user==null||!uid.equals(user.getUid())||!user.isEmailVerified())throw new IllegalStateException("Sign in to finish syncing this account.");
  String token=Tasks.await(user.getIdToken(false),25,TimeUnit.SECONDS).getToken();
  byte[] body=new JSONObject().put("method",method).put("args",args).put("idToken",token).toString().getBytes(StandardCharsets.UTF_8);URL url=new URL(BuildConfig.API_URL);String verb="POST";
  for(int redirects=0;redirects<6;redirects++){
   String host=url.getHost();if(!"https".equals(url.getProtocol())||!(host.equals("script.google.com")||host.equals("script.googleusercontent.com")))throw new IOException("Unexpected photo-service redirect.");
   HttpURLConnection connection=(HttpURLConnection)url.openConnection();try{
    connection.setInstanceFollowRedirects(false);connection.setConnectTimeout(15000);connection.setReadTimeout(45000);connection.setRequestMethod(verb);
    if("POST".equals(verb)){connection.setDoOutput(true);connection.setRequestProperty("Content-Type","application/json");try(OutputStream output=connection.getOutputStream()){output.write(body);}}
    int status=connection.getResponseCode();if(status==301||status==302||status==303||status==307||status==308){String location=connection.getHeaderField("Location");if(location==null)throw new IOException("Empty photo-service redirect.");url=new URL(url,location);if(status!=307&&status!=308)verb="GET";continue;}
    if(status!=200)throw new IOException("Photo service unavailable ("+status+"). Your phone records are kept.");
    ByteArrayOutputStream output=new ByteArrayOutputStream();try(InputStream input=connection.getInputStream()){byte[] buffer=new byte[8192];int count;while((count=input.read(buffer))!=-1){if(output.size()+count>4_000_000)throw new IOException("Photo-service response is too large.");output.write(buffer,0,count);}}
    JSONObject response=new JSONObject(output.toString("UTF-8"));if(!response.optBoolean("ok"))throw new IOException(response.optString("error","Photo sync failed."));
    if(auth.getCurrentUser()==null||!uid.equals(auth.getCurrentUser().getUid()))throw new IllegalStateException("Account changed. Saved phone data is kept.");
    Object result=response.opt("result");return result instanceof JSONObject?(JSONObject)result:new JSONObject().put("value",result);
   }finally{connection.disconnect();}
  }throw new IOException("Photo service redirected too many times.");
 }
}
