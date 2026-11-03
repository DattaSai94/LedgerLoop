package com.svstraders.mobileinvoice;
import android.graphics.*;
import android.graphics.pdf.PdfDocument;
import java.io.File;
import java.nio.file.*;
import java.util.*;
import org.json.*;
import org.junit.Test;
import org.mockito.*;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;
import static org.junit.Assert.*;

/** Captures production drawing commands with the bundled font metrics for synthetic visual review. */
public class InvoiceLayoutPreviewTest {
 private void preview(boolean supply,boolean local)throws Exception{preview(supply,local,false);}
 private void preview(boolean supply,boolean local,boolean longItem)throws Exception{
  preview(supply,local,longItem,false);
 }
 private void preview(boolean supply,boolean local,boolean longItem,boolean largeAmount)throws Exception{
  JSONArray commands=new JSONArray();List<String> labels=new ArrayList<>();int[] pageIndex={0};float[] size={11},width={.67f};boolean[] strong={false};int[] color={android.graphics.Color.BLACK};
  Class<?> fontClass=Class.forName("java.awt.Font"),frcClass=Class.forName("java.awt.font.FontRenderContext");
  Object regular=fontClass.getMethod("createFont",int.class,File.class).invoke(null,0,new File("src/main/assets/fonts/Carlito-Regular.ttf")),bold=fontClass.getMethod("createFont",int.class,File.class).invoke(null,0,new File("src/main/assets/fonts/Carlito-Bold.ttf"));
  Object frc=frcClass.getConstructor(Class.forName("java.awt.geom.AffineTransform"),boolean.class,boolean.class).newInstance(null,true,true);
  java.util.function.ToDoubleFunction<String> measure=text->{try{Object font=fontClass.getMethod("deriveFont",float.class).invoke(strong[0]?bold:regular,size[0]);Object bounds=fontClass.getMethod("getStringBounds",String.class,frcClass).invoke(font,text,frc);return ((Number)bounds.getClass().getMethod("getWidth").invoke(bounds)).doubleValue();}catch(Exception error){throw new IllegalStateException(error);}};
  Typeface normalFace=mock(Typeface.class),boldFace=mock(Typeface.class);Canvas canvas=mock(Canvas.class);PdfDocument.Page page=mock(PdfDocument.Page.class);when(page.getCanvas()).thenReturn(canvas);
  doAnswer(c->{String text=c.getArgument(0);labels.add(text);commands.put(new JSONObject().put("kind","text").put("page",pageIndex[0]).put("text",text).put("x",(float)c.getArgument(1)).put("y",(float)c.getArgument(2)).put("size",size[0]).put("width",measure.applyAsDouble(text)).put("bold",strong[0]));return null;}).when(canvas).drawText(anyString(),anyFloat(),anyFloat(),any(Paint.class));
  doAnswer(c->{JSONArray a=new JSONArray();for(int i=0;i<4;i++)a.put((float)c.getArgument(i));commands.put(new JSONObject().put("kind","line").put("page",pageIndex[0]).put("points",a).put("width",width[0]));return null;}).when(canvas).drawLine(anyFloat(),anyFloat(),anyFloat(),anyFloat(),any(Paint.class));
  doAnswer(c->{JSONArray a=new JSONArray();for(int i=0;i<4;i++)a.put((float)c.getArgument(i));commands.put(new JSONObject().put("kind","rect").put("page",pageIndex[0]).put("points",a).put("color",color[0]));return null;}).when(canvas).drawRect(anyFloat(),anyFloat(),anyFloat(),anyFloat(),any(Paint.class));
  try(MockedStatic<Typeface> fonts=mockStatic(Typeface.class);MockedConstruction<Paint> paints=mockConstruction(Paint.class,(paint,c)->{
    doAnswer(call->{size[0]=call.getArgument(0);return null;}).when(paint).setTextSize(anyFloat());doAnswer(call->{strong[0]=call.getArgument(0)==boldFace;return null;}).when(paint).setTypeface(any());doAnswer(call->{color[0]=call.getArgument(0);return null;}).when(paint).setColor(anyInt());doAnswer(call->{width[0]=call.getArgument(0);return null;}).when(paint).setStrokeWidth(anyFloat());
    when(paint.measureText(anyString())).thenAnswer(call->(float)measure.applyAsDouble(call.getArgument(0)));
    when(paint.breakText(anyString(),eq(true),anyFloat(),isNull())).thenAnswer(call->{String text=call.getArgument(0);float max=call.getArgument(2);int n=0;while(n<text.length()&&measure.applyAsDouble(text.substring(0,n+1))<=max)n++;return n;});
   });MockedConstruction<PdfDocument.PageInfo.Builder> builders=mockConstruction(PdfDocument.PageInfo.Builder.class,(builder,c)->{assertEquals(612,c.arguments().get(0));assertEquals(792,c.arguments().get(1));when(builder.create()).thenReturn(mock(PdfDocument.PageInfo.class));});MockedConstruction<PdfDocument> documents=mockConstruction(PdfDocument.class,(doc,c)->when(doc.startPage(any())).thenAnswer(call->{pageIndex[0]++;return page;}))){
   fonts.when(()->Typeface.create("sans-serif",Typeface.NORMAL)).thenReturn(normalFace);fonts.when(()->Typeface.create("sans-serif",Typeface.BOLD)).thenReturn(boldFace);
   JSONObject invoice=new JSONObject().put("documentType",supply?"Bill of Supply":"Tax Invoice").put("invoiceNumber",supply?"BOS-0007":"2026-27/74").put("invoiceDate","2026-10-31").put("clientName","Sample Stationery").put("clientAddress1","24 Market Road").put("cellNo","9000000001").put("gstNumber",local?"37SAMPLE0000A1Z1":"33SAMPLE0000A1Z1").put("city","Sample City").put("state",local?"Andhra Pradesh":"Tamil Nadu").put("hsnSac","4823").put("quantity",2).put("rate",100).put("amount",200).put("tax18",supply?0:36).put("totalValue",supply?200:236).put("items",new JSONArray().put(new JSONObject().put("itemName","Writing boards").put("quantity",2).put("rate",100)));
   JSONObject settings=new JSONObject().put("businessName","SAMPLE STATIONERY TRADERS").put("businessAddress","12 Commerce Road\nSample Town - 500001").put("businessPhone","9000000000").put("businessGstin","37SAMPLE0000A1Z1").put("businessEmail","billing@example.com").put("businessState","STATE NAME : ANDHRA PRADESH , Code : 37").put("bankName","Example Bank").put("bankAccount","0000123456789").put("bankBranchIfsc","Sample Town & EXAM0000001");
   if(largeAmount){invoice.put("rate",1_000_000).put("amount",2_000_000).put("totalValue",2_000_000);invoice.getJSONArray("items").getJSONObject(0).put("rate",1_000_000);}
   if(longItem)invoice.getJSONArray("items").getJSONObject(0).put("itemName",String.join(" ",Collections.nCopies(40,"Long description content"))+" END_MARKER");
   PhoneInvoicePdf.render(new JSONObject().put("invoice",invoice).put("settings",settings).put("amountWords",supply?"Two Hundred Rupees Only":"Two Hundred and Thirty Six Rupees Only").put("taxWords","Thirty Six Rupees Only"),false);
   if(longItem){assertTrue(pageIndex[0]>1);assertTrue(labels.stream().anyMatch(t->t.contains("END_MARKER")));assertEquals(supply?2:1,Collections.frequency(labels,supply?"200.00":"236"));}else assertEquals(1,pageIndex[0]);assertTrue(labels.contains("Bank Account Details"));assertTrue(labels.contains("Sample Stationery"));assertFalse(labels.stream().anyMatch(t->t.contains("Karur")||t.contains("482013500000")));
  }
  if(supply){
   boolean fullHeaderRule=false;
   for(int i=0;i<commands.length();i++){JSONObject c=commands.getJSONObject(i);if(c.getString("kind").equals("line")){JSONArray xy=c.getJSONArray("points");if(Math.abs(xy.getDouble(1)-345.488)<.02&&Math.abs(xy.getDouble(3)-345.488)<.02&&xy.getDouble(0)<18&&xy.getDouble(2)>594)fullHeaderRule=true;}}assertTrue("Full-width line below Sl No header",fullHeaderRule);
   for(int i=0;i<commands.length();i++){JSONObject cmd=commands.getJSONObject(i);if(!cmd.getString("kind").equals("text")||cmd.getString("text").isEmpty())continue;
    assertTrue("Readable font: "+cmd,cmd.getDouble("size")>=10);assertTrue("Fits page: "+cmd,cmd.getDouble("y")<790&&cmd.getDouble("x")>=17&&cmd.getDouble("x")+cmd.getDouble("width")<=595);
    if(cmd.getString("text").equals("Nos"))assertTrue("Unit stays in per column",cmd.getDouble("x")>=420&&cmd.getDouble("x")+cmd.getDouble("width")<=454);
   }
   assertTrue("Uses full page",commands.toString().contains("Authorised Signatory"));
  }
  java.nio.file.Path output=Paths.get("../../tmp/invoice-layout");Files.createDirectories(output);Files.write(output.resolve(largeAmount?"supply-large.json":longItem?(supply?"supply-long.json":"tax-long.json"):supply?"supply.json":local?"tax-local.json":"tax.json"),commands.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8));
 }
 @Test public void longTaxDescriptionsContinueWithoutRepeatingTotals()throws Exception{preview(false,false,true);}
 @Test public void originalTaxGridWithIntegratedTax()throws Exception{preview(false,false);}
 @Test public void originalTaxGridWithSeparateCentralAndStateTax()throws Exception{preview(false,true);}
 @Test public void readableSupplyGridKeepsItsSeparateFormat()throws Exception{preview(true,false);}
 @Test public void longSupplyDescriptionsFitAcrossPagesWithoutRepeatingTotals()throws Exception{preview(true,false,true);}
 @Test public void largeSupplyAmountsFitTheWiderNumericColumns()throws Exception{preview(true,false,false,true);}
}
