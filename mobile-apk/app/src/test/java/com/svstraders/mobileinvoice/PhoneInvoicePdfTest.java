package com.svstraders.mobileinvoice;
import android.graphics.*;
import android.graphics.pdf.PdfDocument;
import org.junit.Test;
import org.mockito.*;
import org.json.*;
import java.util.*;
import static org.junit.Assert.*;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;
public class PhoneInvoicePdfTest {
 private List<String> render(boolean supply,boolean primary)throws Exception{
  List<String> lines=new ArrayList<>();Map<String,float[]> drawn=new LinkedHashMap<>();Canvas canvas=mock(Canvas.class);doAnswer(call->{String t=call.getArgument(0);float x=call.getArgument(1),y=call.getArgument(2);lines.add(t);drawn.put(t,new float[]{x,y,t.length()*5f});return null;}).when(canvas).drawText(anyString(),anyFloat(),anyFloat(),any(Paint.class));PdfDocument.Page page=mock(PdfDocument.Page.class);when(page.getCanvas()).thenReturn(canvas);
  try(MockedStatic<Color> colors=mockStatic(Color.class);MockedStatic<Typeface> fonts=mockStatic(Typeface.class);MockedConstruction<Paint> paints=mockConstruction(Paint.class,(paint,context)->{when(paint.breakText(anyString(),eq(true),anyFloat(),isNull())).thenAnswer(call->Math.min(((String)call.getArgument(0)).length(),Math.max(1,(int)((float)call.getArgument(2)/5))));when(paint.measureText(anyString())).thenAnswer(call->((String)call.getArgument(0)).length()*5f);});MockedConstruction<PdfDocument.PageInfo.Builder> builders=mockConstruction(PdfDocument.PageInfo.Builder.class,(builder,context)->when(builder.create()).thenReturn(mock(PdfDocument.PageInfo.class)));MockedConstruction<PdfDocument> docs=mockConstruction(PdfDocument.class,(doc,context)->when(doc.startPage(any())).thenReturn(page))){
   JSONObject invoice=new JSONObject().put("documentType",supply?"Bill of Supply":"Tax Invoice").put("invoiceNumber","2026-27/74").put("invoiceDate","2026-10-30").put("clientName","Synthetic customer").put("gstNumber","37SYNTHETICGSTIN").put("transport","ARC Parcel").put("hsnSac","4823").put("quantity",3).put("rate",100).put("amount",300).put("tax18",supply?0:54).put("nonTaxableAmount",supply?0:10).put("totalValue",supply?300:364).put("items",new JSONArray().put(new JSONObject().put("itemName","Synthetic A").put("quantity",1).put("rate",100)).put(new JSONObject().put("itemName","Synthetic B").put("quantity",2).put("rate",100)));
   PhoneInvoicePdf.render(new JSONObject().put("invoice",invoice).put("settings",new JSONObject().put("businessName","Synthetic business").put("businessPhone","").put("businessAddress","").put("businessGstin","").put("businessUpiId","synthetic@okaxis").put("bankBranchIfsc","Markapur & KVBL0004820")).put("amountWords","Synthetic total in words").put("taxWords","Synthetic tax words"),primary);
   verify(docs.constructed().get(0)).close();
  }
  assertTrue("Branch text present",drawn.containsKey("Markapur & KVBL0004820"));
  assertTrue("UPI card present",drawn.containsKey("Scan & Pay via UPI"));
  assertTrue("UPI label starts strictly right of Branch column",drawn.get("Scan & Pay via UPI")[0]>=452f);
  return lines;
 }
 @Test public void taxInvoiceContainsBothItemsExactTaxAndTotals()throws Exception{List<String> lines=render(false,true);for(String expected:new String[]{"Tax Invoice","74","ARC Parcel","Synthetic A","Synthetic B","CGST9%","SGST9%","27","364","Scan & Pay via UPI","synthetic@okaxis"})assertTrue(expected,lines.contains(expected));assertTrue(lines.stream().anyMatch(line->line.contains("Non-taxable")));assertTrue(lines.contains("CELL NO : 9493418301 , 9951092438"));assertTrue(lines.contains("GSTIN/UIN : 37HQAPS7800F1Z0"));}
 @Test public void supplyHasNoTaxOrForeignBusinessBankDetails()throws Exception{List<String> lines=render(true,false);assertTrue(lines.toString(),lines.contains("BILL OF SUPPLY"));assertTrue(lines.toString(),lines.contains("ARC Parcel"));assertTrue(lines.toString(),lines.contains("300.00"));assertTrue(lines.toString(),lines.contains("synthetic@okaxis"));assertFalse(lines.toString(),lines.stream().anyMatch(line->line.startsWith("CGST9%")||line.startsWith("SGST9%")||line.contains("Karur")||line.contains("4820135000002946")));}
}
