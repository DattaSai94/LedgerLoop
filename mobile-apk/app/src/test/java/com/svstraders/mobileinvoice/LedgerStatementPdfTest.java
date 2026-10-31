package com.svstraders.mobileinvoice;
import android.graphics.*;
import android.graphics.pdf.PdfDocument;
import org.json.*;
import org.junit.Test;
import org.mockito.MockedConstruction;
import org.mockito.MockedStatic;
import java.util.*;
import static org.junit.Assert.*;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;
/** Production pagination and text selection on a synthetic drawing surface. */
public class LedgerStatementPdfTest {
 private void check(int count,double closing)throws Exception {check(count,closing,"Synthetic Trading Company");}
 private void check(int count,double closing,String company)throws Exception {
  List<String> drawn=new ArrayList<>();Canvas canvas=mock(Canvas.class);
  doAnswer(call->{drawn.add(call.getArgument(0));return null;}).when(canvas).drawText(anyString(),anyFloat(),anyFloat(),any(Paint.class));
  PdfDocument.Page page=mock(PdfDocument.Page.class);when(page.getCanvas()).thenReturn(canvas);
  try(MockedStatic<PdfPhotoLinks> links=mockStatic(PdfPhotoLinks.class);
   MockedStatic<Color> colors=mockStatic(Color.class);MockedStatic<Typeface> fonts=mockStatic(Typeface.class);
   MockedConstruction<Paint> paints=mockConstruction(Paint.class,(paint,context)->{
    when(paint.breakText(anyString(),eq(true),anyFloat(),isNull())).thenAnswer(call->Math.min(((String)call.getArgument(0)).length(),(int)((float)call.getArgument(2)/6)));
    when(paint.measureText(anyString())).thenAnswer(call->((String)call.getArgument(0)).length()*5f);
   });
   MockedConstruction<PdfDocument.PageInfo.Builder> builders=mockConstruction(PdfDocument.PageInfo.Builder.class,(builder,context)->when(builder.create()).thenReturn(mock(PdfDocument.PageInfo.class)));
   MockedConstruction<PdfDocument> documents=mockConstruction(PdfDocument.class,(doc,context)->when(doc.startPage(any())).thenReturn(page))) {
   JSONArray rows=new JSONArray();for(int i=0;i<count;i++)rows.put(new JSONObject().put("dateInput","2026-10-01").put("debit",50).put("credit",20).put("balance",100+i*30).put("reference","REF-"+i).put("description","PRIVATE-LONG-ITEM-DESCRIPTION"));
   links.when(()->PdfPhotoLinks.allowed(anyString())).thenCallRealMethod();
   links.when(()->PdfPhotoLinks.add(any(byte[].class),anyList())).thenAnswer(call->{List<PdfPhotoLinks.Link> all=call.getArgument(1);if(count>30){assertEquals(2,all.size());assertEquals(0,all.get(0).page);}return call.getArgument(0);});
   if(count>30)rows.getJSONObject(0).put("photoLinks",new JSONArray().put("https://drive.google.com/file/d/SYNTH_A/view").put("https://drive.google.com/file/d/SYNTH_B/view"));
   JSONObject request=new JSONObject().put("customer","Synthetic Customer").put("period","2026-10-01 to 2026-10-31").put("rows",rows).put("summary",new JSONObject().put("openingBalance",100).put("gave",count*50).put("got",count*20).put("closingBalance",closing));
   request.put("companyName",company);
   LedgerStatementPdf.render(request);
   assertTrue(drawn.contains(company.isEmpty()?"Customer statement":company));assertFalse(drawn.contains("LedgerLoop | Customer statement"));
   assertTrue(drawn.contains("Period: 01/10/2026 to 31/10/2026"));assertTrue(drawn.contains("Opening balance"));assertTrue(drawn.contains("Total you gave"));assertTrue(drawn.contains("Total you got"));assertFalse(drawn.stream().anyMatch(s->s.contains("PRIVATE-LONG")));
   for(int i=0;i<count;i++)assertEquals(1,Collections.frequency(drawn,"Ref. REF-"+i));
   if(count>30){assertTrue(Collections.frequency(drawn,"Date")>1);assertTrue(drawn.contains("View photo 1"));assertTrue(drawn.contains("View photo 2"));assertFalse(drawn.stream().anyMatch(value->value.contains("Bill photo 1 |")));}
   if(count==0)assertTrue(drawn.contains("No transactions in this period."));
   assertTrue(drawn.contains(closing>0?"Closing balance — You will get":closing<0?"Closing balance — You will give":"Closing balance — Settled"));
   if(closing==336287)assertTrue(drawn.contains("3,36,287.00 Dr"));
   verify(documents.constructed().get(0)).close();
  }
 }
 @Test public void multiPageStatementKeepsEveryReferenceAndRepeatsColumns()throws Exception{check(70,336287);}
 @Test public void emptyPeriodKeepsOpeningAndClosingSummary()throws Exception{check(0,-100);}
 @Test public void unnamedBusinessUsesNeutralHeading()throws Exception{check(0,0,"");}
 @Test public void settledStatementHasClearLabel()throws Exception{check(2,0);}
}
