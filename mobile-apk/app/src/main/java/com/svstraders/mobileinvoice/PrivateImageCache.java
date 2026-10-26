package com.svstraders.mobileinvoice;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;

/** Private, disposable account-isolated image copies. Never a source of business records. */
final class PrivateImageCache {
    static final long DEFAULT_LIMIT = 100L * 1024 * 1024;
    static final long DEFAULT_TTL = 30L * 24 * 60 * 60 * 1000;
    static final int MAX_IMAGE_BYTES = 8 * 1024 * 1024;
    private static final Object LOCK = new Object();
    private final File root;
    private final long limit, ttl;
    static final class Entry {
        final String mime; final byte[] bytes;
        Entry(String mime, byte[] bytes) { this.mime=mime; this.bytes=bytes; }
    }
    PrivateImageCache(File root) { this(root,DEFAULT_LIMIT,DEFAULT_TTL); }
    PrivateImageCache(File root,long limit,long ttl) { this.root=root; this.limit=limit; this.ttl=ttl; }
    private static String hash(String input) throws Exception {
        byte[] digest=MessageDigest.getInstance("SHA-256").digest(input.getBytes(StandardCharsets.UTF_8));
        StringBuilder text=new StringBuilder();for(byte value:digest)text.append(String.format(Locale.ROOT,"%02x",value&255));return text.toString();
    }
    private File account(String uid) throws Exception { if(uid==null||uid.isEmpty())throw new IllegalArgumentException("Account required");return new File(root,hash(uid)); }
    private File file(String uid,String key) throws Exception { if(key==null||key.isEmpty()||key.length()>2048)throw new IllegalArgumentException("Invalid image key");return new File(account(uid),hash(key)+".img"); }
    Entry get(String uid,String key) throws Exception {
        synchronized(LOCK) {
            File file=file(uid,key);if(!file.isFile())return null;
            if(System.currentTimeMillis()-file.lastModified()>ttl||file.length()>MAX_IMAGE_BYTES+100){file.delete();return null;}
            try(DataInputStream in=new DataInputStream(new BufferedInputStream(new FileInputStream(file)))) {
                if(in.readInt()!=0x4c4c4931)throw new IOException("Invalid image cache");
                String mime=in.readUTF();long storedAt=in.readLong();byte[] checksum=new byte[32];in.readFully(checksum);int length=in.readInt();
                if(System.currentTimeMillis()-storedAt>ttl||length<1||length>MAX_IMAGE_BYTES)throw new IOException("Expired image cache");
                byte[] data=new byte[length];in.readFully(data);if(in.read()!=-1||!MessageDigest.isEqual(checksum,MessageDigest.getInstance("SHA-256").digest(data))||!valid(mime,data))throw new IOException("Invalid image bytes");
                file.setLastModified(System.currentTimeMillis());return new Entry(mime,data);
            } catch(IOException error) { file.delete();return null; }
        }
    }
    boolean put(String uid,String key,String mime,byte[] data) throws Exception {
        if(data==null||data.length<1||data.length>MAX_IMAGE_BYTES||!valid(mime,data))return false;
        synchronized(LOCK) {
            File file=file(uid,key),dir=file.getParentFile();if(!dir.isDirectory()&&!dir.mkdirs())return false;
            File temp=File.createTempFile("image-",".tmp",dir);
            try {
                try(FileOutputStream stream=new FileOutputStream(temp);DataOutputStream out=new DataOutputStream(new BufferedOutputStream(stream))) { out.writeInt(0x4c4c4931);out.writeUTF(mime);out.writeLong(System.currentTimeMillis());out.write(MessageDigest.getInstance("SHA-256").digest(data));out.writeInt(data.length);out.write(data);out.flush();stream.getFD().sync(); }
                // The cache is disposable. Failure to replace never changes the original Drive image.
                if(file.exists()&&!file.delete())return false;
                if(!temp.renameTo(file))return false;
                trim();return file.isFile();
            } finally { if(temp.exists())temp.delete(); }
        }
    }
    void clear(String uid) throws Exception { synchronized(LOCK){File dir=account(uid);File[] files=dir.listFiles();if(files!=null)for(File file:files)if(file.isFile())file.delete();dir.delete();} }
    private void trim() {
        File[] dirs=root.listFiles();if(dirs==null)return;List<File> images=new ArrayList<>();long total=0,now=System.currentTimeMillis();
        for(File dir:dirs){File[] files=dir.listFiles();if(files==null)continue;for(File file:files){if(!file.isFile())continue;if(now-file.lastModified()>ttl||file.getName().endsWith(".tmp")){file.delete();continue;}if(file.getName().endsWith(".img")){images.add(file);total+=file.length();}}}
        images.sort(Comparator.comparingLong(File::lastModified));for(File file:images){if(total<=limit)break;long size=file.length();if(file.delete())total-=size;}
    }
    private static boolean valid(String mime,byte[] d) {
        return "image/jpeg".equals(mime)&&d.length>=3&&(d[0]&255)==255&&(d[1]&255)==216&&(d[2]&255)==255
            ||"image/png".equals(mime)&&d.length>=8&&d[0]==(byte)137&&d[1]==80&&d[2]==78&&d[3]==71&&d[4]==13&&d[5]==10&&d[6]==26&&d[7]==10
            ||"image/webp".equals(mime)&&d.length>=12&&d[0]==82&&d[1]==73&&d[2]==70&&d[3]==70&&d[8]==87&&d[9]==69&&d[10]==66&&d[11]==80;
    }
}
