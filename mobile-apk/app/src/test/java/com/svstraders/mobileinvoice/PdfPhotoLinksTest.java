package com.svstraders.mobileinvoice;
import org.junit.Test;
import static org.junit.Assert.*;
import static org.mockito.Mockito.*;
import org.mockito.MockedStatic;
import android.util.Log;
import java.io.ByteArrayOutputStream;
import java.util.List;
import com.tom_roush.pdfbox.pdmodel.*;
import com.tom_roush.pdfbox.pdmodel.interactive.annotation.PDAnnotationLink;
import com.tom_roush.pdfbox.pdmodel.interactive.action.PDActionURI;
public class PdfPhotoLinksTest {
 @Test public void realPdfContainsClickableLinkOnMatchingRow()throws Exception{
  try(MockedStatic<Log> logs=mockStatic(Log.class)){
   ByteArrayOutputStream output=new ByteArrayOutputStream();try(PDDocument pdf=new PDDocument()){pdf.addPage(new PDPage());pdf.addPage(new PDPage());pdf.save(output);}
   String url="https://drive.google.com/file/d/SYNTHETIC_COPY/view?resourcekey=key";
   byte[] linked=PdfPhotoLinks.add(output.toByteArray(),List.of(new PdfPhotoLinks.Link(1,109,500,100,13,url)));
   try(PDDocument pdf=PDDocument.load(linked)){assertEquals(2,pdf.getNumberOfPages());assertEquals(0,pdf.getPage(0).getAnnotations().size());assertEquals(1,pdf.getPage(1).getAnnotations().size());PDAnnotationLink link=(PDAnnotationLink)pdf.getPage(1).getAnnotations().get(0);assertEquals("https://lh3.googleusercontent.com/d/SYNTHETIC_COPY=s0?resourcekey=key",((PDActionURI)link.getAction()).getURI());assertEquals(500,link.getRectangle().getLowerLeftY(),0);}
  }
 }
 @Test public void directImageTargetBypassesDriveViewerAndKeepsResourceKey()throws Exception{
  assertEquals("https://lh3.googleusercontent.com/d/SYNTHETIC=s0",PdfPhotoLinks.browserPhotoUri("https://drive.google.com/file/d/SYNTHETIC/view?usp=drivesdk"));
  assertEquals("https://lh3.googleusercontent.com/d/SYNTHETIC=s0?resourcekey=0-KEY",PdfPhotoLinks.browserPhotoUri("https://drive.google.com/file/d/SYNTHETIC/view?usp=sharing&resourcekey=0-KEY"));
  try{PdfPhotoLinks.browserPhotoUri("https://evil.invalid/file/d/SECRET/view");fail("Untrusted host accepted");}catch(IllegalArgumentException expected){}
 }
 @Test public void blocksUnsupportedPhotoTargets(){
  for(String value:List.of("javascript:alert(1)","http://drive.google.com/file/d/a/view","https://drive.google.com.evil.invalid/file/d/a/view","https://evil@drive.google.com/file/d/a/view","https://drive.google.com/file/d/a/view/evil","file:///secret"))assertFalse(value,PdfPhotoLinks.allowed(value));
  assertTrue(PdfPhotoLinks.allowed("https://drive.google.com/file/d/SYNTHETIC/view"));
 }
}
