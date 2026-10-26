package com.svstraders.mobileinvoice;
import java.io.*;
import java.nio.file.*;
import java.util.*;
import java.util.concurrent.*;
public class PrivateImageCacheTest {
 static void check(boolean condition,String label){if(!condition)throw new AssertionError(label);}
 static byte[] jpeg(int size,int value){byte[] d=new byte[size];Arrays.fill(d,(byte)value);d[0]=(byte)255;d[1]=(byte)216;d[2]=(byte)255;return d;}
 public static void main(String[] args)throws Exception{
  File base=Files.createTempDirectory(Paths.get(args[0]),"private-image-cache-").toFile();PrivateImageCache cache=new PrivateImageCache(new File(base,"main"),10000,10000);byte[] image=jpeg(100,1);
  check(cache.get("alice","one")==null,"cold miss");check(cache.put("alice","one","image/jpeg",image),"write");check(Arrays.equals(cache.get("alice","one").bytes,image),"warm read");check(cache.get("bob","one")==null,"cross-account denial");check(cache.get("alice","one-new-version")==null,"changed key invalidates");
  PrivateImageCache restarted=new PrivateImageCache(new File(base,"main"),10000,10000);check(Arrays.equals(restarted.get("alice","one").bytes,image),"survives process restart");check(!cache.put("alice","bad","text/html",image),"reject unsupported mime");check(!cache.put("alice","bad","image/jpeg",new byte[10]),"reject invalid signature");check(!cache.put("alice","huge","image/jpeg",jpeg(PrivateImageCache.MAX_IMAGE_BYTES+1,1)),"reject oversized");
  check(cache.put("bob","one","image/jpeg",jpeg(100,2)),"second account");cache.clear("alice");check(cache.get("alice","one")==null,"clear account");check(cache.get("bob","one")!=null,"preserve other account cache");
  PrivateImageCache shortTtl=new PrivateImageCache(new File(base,"expiry"),10000,30);shortTtl.put("alice","old","image/jpeg",image);Thread.sleep(60);check(shortTtl.get("alice","old")==null,"TTL expiration");
  PrivateImageCache bounded=new PrivateImageCache(new File(base,"bounded"),380,10000);bounded.put("alice","a","image/jpeg",image);Thread.sleep(15);bounded.put("alice","b","image/jpeg",image);Thread.sleep(15);bounded.get("alice","a");Thread.sleep(15);bounded.put("bob","c","image/jpeg",image);check(bounded.get("alice","b")==null,"global LRU eviction");check(bounded.get("alice","a")!=null,"recent cache retained");check(bounded.get("bob","c")!=null,"new cache retained");
  File broken=new File(base,"broken");PrivateImageCache corrupt=new PrivateImageCache(broken);corrupt.put("alice","broken","image/jpeg",image);File stored=broken.listFiles()[0].listFiles()[0];Files.write(stored.toPath(),new byte[]{1,2,3});check(corrupt.get("alice","broken")==null,"corrupt file falls back");check(!stored.exists(),"corrupt cache removed");corrupt.put("alice","broken","image/jpeg",image);byte[] altered=Files.readAllBytes(stored.toPath());altered[altered.length-1]^=1;Files.write(stored.toPath(),altered);check(corrupt.get("alice","broken")==null,"checksum catches corrupted image payload");
  ExecutorService workers=Executors.newFixedThreadPool(4);List<Future<?>> futures=new ArrayList<>();for(int i=0;i<20;i++){final int n=i;futures.add(workers.submit(()->{try{cache.put("alice","parallel"+n,"image/jpeg",image);check(cache.get("alice","parallel"+n)!=null,"parallel read");}catch(Exception e){throw new RuntimeException(e);}}));}for(Future<?> f:futures)f.get();workers.shutdown();
  System.out.println("PASS: private disk image cache: account isolation, restart persistence, changed-key miss, bounds, TTL, LRU, corruption recovery, clearing and concurrency");
 }
}
