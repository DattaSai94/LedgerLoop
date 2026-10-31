package com.svstraders.mobileinvoice;
import android.graphics.*;
import android.graphics.pdf.PdfDocument;
import org.json.*;
import java.io.ByteArrayOutputStream;
import java.util.*;
/** Native, fixed-format invoice generation from saved phone records. */
final class PhoneInvoicePdf {
 private final PdfDocument pdf=new PdfDocument();private final Paint ink=new Paint(Paint.ANTI_ALIAS_FLAG);private PdfDocument.Page page;private Canvas canvas;private float y;private int number;
 private final JSONObject invoice,settings;private final boolean primary,supply;private final String business;
 private PhoneInvoicePdf(JSONObject request,boolean primary)throws Exception{invoice=request.getJSONObject("invoice");settings=request.optJSONObject("settings")==null?new JSONObject():request.getJSONObject("settings");this.primary=primary;supply="Bill of Supply".equals(invoice.optString("documentType"));business=settings.optString("businessName",primary?"SVS SLATES & ENAMEL TRADERS":"Your business");}
 static byte[] render(JSONObject request,boolean primary)throws Exception{PhoneInvoicePdf writer=new PhoneInvoicePdf(request,primary);try{return writer.write(request.optString("amountWords",""),request.optString("taxWords",""));}finally{if(writer.page!=null)writer.pdf.finishPage(writer.page);writer.pdf.close();}}
 private void text(String value,float x,float at,float size,boolean bold,boolean right){ink.setColor(Color.rgb(25,35,45));ink.setTextSize(size);ink.setTypeface(Typeface.create("sans-serif",bold?Typeface.BOLD:Typeface.NORMAL));canvas.drawText(value,right?x-ink.measureText(value):x,at,ink);}
 private void line(float x1,float y1,float x2,float y2){ink.setColor(Color.GRAY);ink.setStrokeWidth(.6f);canvas.drawLine(x1,y1,x2,y2,ink);}
 private String money(double value){return String.format(Locale.US,"%.2f",value);}
 private String date(){String value=invoice.optString("invoiceDate","");return value.matches("\\d{4}-\\d{2}-\\d{2}")?value.substring(8)+"/"+value.substring(5,7)+"/"+value.substring(0,4):value;}
 private float wrap(String value,float x,float at,float width,float size,boolean bold){ink.setTextSize(size);ink.setTypeface(Typeface.create("sans-serif",bold?Typeface.BOLD:Typeface.NORMAL));for(String paragraph:value.split("\\n",-1)){String rest=paragraph;do{int count=rest.isEmpty()?0:Math.max(1,ink.breakText(rest,true,width,null));if(count<rest.length()){int space=rest.lastIndexOf(' ',count);if(space>0)count=space;}text(rest.substring(0,count),x,at,size,bold,false);at+=size+3;rest=rest.substring(count).trim();}while(!rest.isEmpty());}return at;}
 private void newPage(boolean first){if(page!=null)pdf.finishPage(page);page=pdf.startPage(new PdfDocument.PageInfo.Builder(595,842,++number).create());canvas=page.getCanvas();text(supply?"Bill of Supply":"Tax Invoice",297,29,16,true,true);text("Page "+number,565,820,8,false,true);
  if(first){line(30,44,565,44);line(30,44,30,248);line(565,44,565,248);line(327,44,327,248);line(30,168,327,168);line(30,248,565,248);
   float at=wrap(business,38,60,280,12,true);at=wrap(settings.optString("businessAddress",primary?"D.No.7/27A, Vijayatalkies road\nMARKAPUR -523316 (Prakasam Dt)":""),38,at+2,280,9,false);
   for(String field:new String[]{"Phone: "+settings.optString("businessPhone",primary?"9493418301,9951092438":""),"GSTIN: "+settings.optString("businessGstin",primary?"37HQAPS7800F1Z0":""),settings.optString("businessEmail",primary?"Dattusamudrala@gmail.com":"")}){if(at<162){text(field,38,at,9,false,false);at+=12;}}
   text("Billed to",38,183,8,false,false);at=wrap(invoice.optString("clientName","Customer"),38,198,280,11,true);at=wrap(invoice.optString("clientAddress1",""),38,at,280,9,false);
   if(at<238)text("Phone: "+invoice.optString("cellNo","")+" | GSTIN: "+invoice.optString("gstNumber",""),38,at,8,false,false);
   text("Invoice No.",337,62,9,false,false);text(invoice.optString("invoiceNumber","").replaceFirst("^\\d{4}-\\d{2}/",""),555,62,11,true,true);text("Dated: "+date(),337,84,9,false,false);
   text("Place / destination",337,112,8,false,false);wrap(invoice.optString("city","")+" "+invoice.optString("state",""),337,128,216,9,false);text("Mode / terms of payment",337,168,8,false,false);text("Supplier / buyer reference",337,206,8,false,false);y=271;
  }else{text(business,30,51,11,true,false);text(invoice.optString("clientName",""),30,68,10,false,false);text("Invoice "+invoice.optString("invoiceNumber","")+" | "+date(),565,68,9,false,true);y=95;}
  float[] edges={30,57,263,317,369,434,476,565};String[] labels={"Sl","Description of goods","HSN/SAC","Qty","Rate","Unit","Amount"};for(int i=0;i<labels.length;i++)text(labels[i],edges[i]+4,y,8,true,false);line(30,y-14,565,y-14);line(30,y+7,565,y+7);y+=25;
 }
 private void ensure(float height){if(y+height>790)newPage(false);}
 private byte[] write(String amountWords,String taxWords)throws Exception{
  newPage(true);JSONArray items=invoice.optJSONArray("items");if(items==null||items.length()==0)items=new JSONArray().put(new JSONObject().put("itemName",invoice.optString("itemName","Goods")).put("quantity",invoice.optDouble("quantity",0)).put("rate",invoice.optDouble("rate",0)));
  for(int i=0;i<items.length();i++){JSONObject item=items.getJSONObject(i);ensure(48);float top=y;String description=item.optString("itemName",item.optString("description",""));float end=wrap(description,61,y,198,9,false);text(String.valueOf(i+1),34,top,9,false,false);text(supply?"":invoice.optString("hsnSac",""),267,top,8,false,false);text(money(item.optDouble("quantity",0)),365,top,9,false,true);text(money(item.optDouble("rate",0)),430,top,9,false,true);text("Nos",438,top,8,false,false);text(money(Math.round(item.optDouble("quantity",0)*item.optDouble("rate",0)*100)/100d),560,top,9,false,true);y=Math.max(top+28,end+8);line(30,y-10,565,y-10);}
  ensure(235);double amount=invoice.optDouble("amount",0),tax=supply?0:invoice.optDouble("tax18",0),other=supply?0:invoice.optDouble("nonTaxableAmount",0),total=invoice.optDouble("totalValue",amount+tax+other);
  text("Taxable / goods value",320,y,9,false,false);text(money(amount),560,y,9,false,true);y+=18;
  if(other>0){text("Non-taxable amount",320,y,9,false,false);text(money(other),560,y,9,false,true);y+=18;}
  if(!supply){if(invoice.optString("gstNumber","").startsWith("37")){double cgst=Math.round(tax*50)/100d;for(String label:new String[]{"CGST9%","SGST9%"}){text(label,320,y,9,false,false);text(money(label.startsWith("CGST")?cgst:tax-cgst),560,y,9,false,true);y+=18;}}else{text("IGST18%",320,y,9,false,false);text(money(tax),560,y,9,false,true);y+=18;}}
  line(30,y-11,565,y-11);text("Total",320,y+4,12,true,false);text("INR "+money(total),560,y+4,12,true,true);y+=28;
  y=wrap("Amount chargeable: "+amountWords,30,y,535,9,true);if(!supply)y=wrap("Tax amount: "+taxWords,30,y+3,535,8,false);y+=8;line(30,y-4,565,y-4);
  y=wrap("We declare that this document shows the actual price of the goods described and that all particulars are true and correct.",30,y+12,535,8,false);
  if(primary){y=wrap("Bank: Karur Vysya Bank | A/c:4820135000002946\nBranch: Markapur | IFSC: KVBL0004820",30,y+8,300,8,false);}
  y+=20;text("Customer's seal and signature",30,y,9,false,false);text("for "+business,565,y,9,true,true);text("Authorised Signatory",565,y+26,9,false,true);text("This is a computer generated document",297,802,8,false,true);
  pdf.finishPage(page);page=null;ByteArrayOutputStream bytes=new ByteArrayOutputStream();pdf.writeTo(bytes);return bytes.toByteArray();
 }
}
