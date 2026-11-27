package com.svstraders.mobileinvoice;
import android.content.Context;
import android.graphics.*;
import android.graphics.pdf.PdfDocument;
import org.json.*;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.util.*;

/** Offline rendering of the original invoice workbook grids, independent of app appearance. */
final class PhoneInvoicePdf {
 private final PdfDocument pdf=new PdfDocument();
 private final Paint ink=new Paint(Paint.ANTI_ALIAS_FLAG);
 private final JSONObject invoice,settings;
 private final boolean primary,supply;
 private final Typeface regular,bold;
 private Canvas canvas;private PdfDocument.Page page;
 private PhoneInvoicePdf(JSONObject request,boolean primary,Context context)throws Exception{
  invoice=request.getJSONObject("invoice");settings=request.optJSONObject("settings")==null?new JSONObject():request.getJSONObject("settings");this.primary=primary;supply="Bill of Supply".equals(invoice.optString("documentType"));
  regular=context==null?Typeface.create("sans-serif",Typeface.NORMAL):Typeface.createFromAsset(context.getAssets(),"fonts/Carlito-Regular.ttf");
  bold=context==null?Typeface.create("sans-serif",Typeface.BOLD):Typeface.createFromAsset(context.getAssets(),"fonts/Carlito-Bold.ttf");
 }
 static byte[] render(JSONObject request,boolean primary)throws Exception{return render(request,primary,null);}
 static byte[] render(JSONObject request,boolean primary,Context context)throws Exception{
  PhoneInvoicePdf writer=new PhoneInvoicePdf(request,primary,context);try{return writer.write(request.optString("amountWords",""),request.optString("taxWords",""));}finally{if(writer.page!=null)writer.pdf.finishPage(writer.page);writer.pdf.close();}
 }
 private String setting(String key,String fallback){String value=settings.optString(key,"").trim();return value.isEmpty()?(primary?fallback:""):value;}
 private String business(){String value=setting("businessName","SVS SLATES & ENAMEL TRADERS");return value.isEmpty()?"Your business":value;}
 private static final float SUPPLY_SCALE=1.36f;
 private float pageY(float y){return supply?18+(y-18)*SUPPLY_SCALE:y;}
 private void pen(float size,boolean strong){ink.setColor(Color.BLACK);ink.setTextSize(supply?size*SUPPLY_SCALE:size);ink.setTypeface(strong?bold:regular);}
 private void text(String value,float x,float y,float size,boolean strong,boolean right){pen(size,strong);canvas.drawText(value,right?x-ink.measureText(value):x,pageY(y),ink);}
 private void fit(String value,float x,float y,float width,float size,boolean strong){pen(size,strong);float measured=ink.measureText(value);text(value,x,y,measured>width?size*width/measured:size,strong,false);}
 private void center(String value,float left,float right,float y,float size,boolean strong){pen(size,strong);text(value,(left+right-ink.measureText(value))/2,y,size,strong,false);}
 private void line(float x1,float y1,float x2,float y2){ink.setColor(Color.BLACK);ink.setStrokeWidth(.67f);canvas.drawLine(x1,pageY(y1),x2,pageY(y2),ink);}
 private List<String> lines(String value,float width,float size,boolean strong){
  pen(size,strong);List<String> result=new ArrayList<>();for(String paragraph:value.split("\\n",-1)){String rest=paragraph;do{int count=rest.isEmpty()?0:Math.max(1,ink.breakText(rest,true,width,null));if(count<rest.length()){int space=rest.lastIndexOf(' ',count);if(space>0)count=space;}result.add(rest.substring(0,count));rest=rest.substring(count).trim();}while(!rest.isEmpty());}return result;
 }
 private void wrap(String value,float x,float y,float width,float size,boolean strong){for(String row:lines(value,width,size,strong)){text(row,x,y,size,strong,false);y+=size+2;}}
 private String number(double value){return BigDecimal.valueOf(value).stripTrailingZeros().toPlainString();}
 private String money(double value){return new DecimalFormat("#,##0.00",DecimalFormatSymbols.getInstance(Locale.US)).format(value);}
 private String date(){String raw=invoice.optString("invoiceDate","");return raw.matches("\\d{4}-\\d{2}-\\d{2}")?raw.substring(8)+"/"+raw.substring(5,7)+"/"+raw.substring(0,4):raw;}
 private String invoiceNumber(){return invoice.optString("invoiceNumber","").replaceFirst("^\\d{4}-\\d{2}/","");}
 private float supplyColumnX(float x){float[] before={40.24f,213.18f,292.24f,385.41f,440.47f,499.06f,540.71f},after={44,240,288,348,420,454,504};for(int i=0;i<before.length;i++)if(Math.abs(x-before[i])<.1f)return after[i];return x;}
 private void header(){
  for(float[] row:supply?InvoiceTemplateGrid.SUPPLY:InvoiceTemplateGrid.TAX){
   // The restored supply grid was compressed to 567pt of a 792pt page.
   // Expand vertically and give description/rate/amount columns readable widths.
   if(supply&&row[0]==row[2]&&Math.abs(row[0]-292.24f)<.1f&&row[1]<235&&row[3]>235){line(row[0],row[1],row[2],235.41f);line(288,235.41f,288,row[3]);}
   else if(supply&&row[0]==row[2]&&row[1]>=235&&row[3]<=412){float x=supplyColumnX(row[0]);line(x,row[1],x,row[3]);}
   else line(row[0],row[1],row[2],row[3]);
  }
  if(supply)line(17.65f,258.8f,594.35f,258.8f);
  float size=supply?8.3f:11.3f,split=supply?294.7f:258.8f,right=supply?442.9f:394f;
  center(supply?"BILL OF SUPPLY":"Tax Invoice",18,594,supply?29.4f:35.9f,11.3f,true);
  fit(business(),20,supply?53.4f:67.8f,split-24,supply?11f:12.2f,true);
  List<String> address=lines(setting("businessAddress","D. No 7/27A, Vijayatalkies road\nMARKAPUR - 523316. (Prakasam Dt)"),split-24,size,false);
  fit(address.get(0),20,supply?67.7f:85.4f,split-24,size,false);
  fit(String.join(" ",address.subList(1,address.size())),20,supply?81.1f:102.8f,split-24,size,false);
  fit("CELL NO : "+setting("businessPhone","9493418301 , 9951092438"),20,supply?94.5f:120.2f,split-24,size,false);
  fit("GSTIN/UIN : "+setting("businessGstin","37HQAPS7800F1Z0"),20,supply?107.9f:137.6f,split-24,size,false);
  fit(setting("businessState", "STATE NAME : ANDHRA PRADESH , Code : 37"),20,supply?121.3f:155f,split-24,size,false);
  fit("E-Mail : "+setting("businessEmail","Dattusamudrala@gmail.com"),20,supply?147.4f:172.4f,split-24,size,false);
  text("Invoice No.",split,supply?52.8f:68f,size,false,false);text(invoiceNumber(),split,supply?67.7f:85.4f,size,true,false);
  text("Dated",right,supply?52.8f:68f,size,false,false);text(date(),592,supply?67.7f:85.4f,size,true,true);
  if(supply)text("Delivery Note",split,81.1f,size,false,false);
  text("Mode/Terms of Payment",right,supply?81.1f:102.8f,size,false,false);
  String[] labels={"Supplier's Ref.","Other Reference(s)","Buyer's Order No.","Dated","Dispatch Document No.","Delivery Note Date","Dispatch through","Destination","Terms of Delivery"};
  float[] ys=supply?new float[]{121.3f,121.3f,147.4f,147.4f,175.7f,175.7f,202.5f,202.5f,230}:new float[]{154.8f,154.8f,190.5f,190.5f,223.9f,223.9f,258.7f,258.7f,293.2f};
  for(int i=0;i<labels.length;i++)fit(labels[i],i%2==0?split:right,ys[i],i%2==0?right-split-4:592-right,size,false);
  String transport=invoice.optString("transport","").trim();
  if(supply){
   String bosTransport=!transport.isEmpty()?transport:(primary?"ARC":"");
   if(!bosTransport.isEmpty())fit(bosTransport,split,215.9f,right-split-4,size,false);
   fit(invoice.optString("city",""),right,215.9f,592-right,size,false);
  }else if(!transport.isEmpty()){
   fit(transport,split,272.5f,right-split-4,size,true);
  }
  float buyer=supply?162.4f:190.3f,step=supply?13.4f:17.4f;
  fit(invoice.optString("clientName","Customer"),20,buyer,split-24,supply?9.2f:12.2f,true);
  fit(invoice.optString("clientAddress1","").replace('\n',' '),20,buyer+step,split-24,size,false);
  fit("Cell No:"+invoice.optString("cellNo",""),20,buyer+step*2,split-24,size,false);
  fit("GSTIN/UIN:"+invoice.optString("gstNumber",""),20,buyer+step*3,split-24,size,false);
  fit((supply?"City: ":"")+invoice.optString("city",""),20,buyer+step*4,split-24,size,false);
  fit((supply?"State Name:":"")+invoice.optString("state",""),20,buyer+step*5,split-24,size,false);
  float[] edges=supply?new float[]{18,44,240,288,348,420,454,504,594.35f}:new float[]{18,66.5f,184.24f,256.49f,324.06f,391.63f,459.2f,526.77f,594.33f};
  String[] columns={"Sl No.","Description of Goods","HSN/SAC","Quantity","Rate","per","Disc %","Amount"};
  for(int i=0;i<columns.length;i++){if(supply&&i==0){center("Sl",edges[i]+1,edges[i+1]-1,245.5f,size,true);center("No.",edges[i]+1,edges[i+1]-1,255.6f,size,true);}else center(columns[i],edges[i]+1,edges[i+1]-1,supply?250.5f:310.6f,size,true);}
 }
 private byte[] write(String amountWords,String taxWords)throws Exception{
  JSONArray source=invoice.optJSONArray("items");if(source==null||source.length()==0)source=new JSONArray().put(new JSONObject().put("itemName",invoice.optString("itemName","Goods / services")).put("quantity",invoice.optDouble("quantity",0)).put("rate",invoice.optDouble("rate",0)));
  int at=0,pageNo=0,descriptionOffset=0;do{
   page=pdf.startPage(new PdfDocument.PageInfo.Builder(595,842,++pageNo).create());canvas=page.getCanvas();
   float a4Scale=595f/612f;canvas.save();canvas.translate(0f,(842f-792f*a4Scale)/2f);canvas.scale(a4Scale,a4Scale);header();
   float y=supply?269.5f:328.3f,limit=supply?382f:404f,fs=supply?8.3f:11.3f,descX=supply?47:69,descWidth=supply?190:112;
   do{JSONObject item=source.getJSONObject(at);List<String> description=lines(item.optString("itemName",item.optString("description","Goods")),descWidth,fs,false);int available=Math.max(0,(int)((limit-y)/(fs+2))+1),take=Math.min(description.size()-descriptionOffset,available);
    if(take==0)break;
    List<String> part=description.subList(descriptionOffset,descriptionOffset+take);
    wrap(String.join("\n",part),descX,y,descWidth,fs,false);
    if(descriptionOffset==0){
    text(String.valueOf(at+1),supply?41:63,y,fs,false,true);
    text(supply?"":invoice.optString("hsnSac",""),supply?285:253,y,fs,false,true);
    text(number(item.optDouble("quantity",0)),supply?345:321,y,fs,false,true);
    text(supply?money(item.optDouble("rate",0)):number(item.optDouble("rate",0)),supply?417:389,y,fs,false,true);
    if(supply){text("Nos",424,y,fs,false,false);text("0",501,y,fs,false,true);}
    double value=Math.round(item.optDouble("quantity",0)*item.optDouble("rate",0)*100)/100d;
    text(supply?money(value):number(value),592,y,fs,false,true);
    }
    y+=Math.max(supply?14:17.4f,take*(fs+2)+3);descriptionOffset+=take;
    if(descriptionOffset<description.size())break;
    descriptionOffset=0;at++;
   }while(at<source.length());
   if(at==source.length())totals(amountWords,taxWords,source);else text("Continued on next page",20,supply?407.2f:495.9f,fs,true,false);
   if(pageNo>1||at<source.length())text("Page "+pageNo,592,supply?580:782,8,false,true);
   canvas.restore();
   pdf.finishPage(page);page=null;
  }while(at<source.length());
  ByteArrayOutputStream bytes=new ByteArrayOutputStream();pdf.writeTo(bytes);return bytes.toByteArray();
 }
 private void totals(String amountWords,String taxWords,JSONArray items)throws Exception{
  double amount=invoice.optDouble("amount",0),tax=supply?0:invoice.optDouble("tax18",0),other=supply?0:invoice.optDouble("nonTaxableAmount",0),total=invoice.optDouble("totalValue",amount+tax+other);
  float fs=supply?8.3f:11.3f;
  if(!supply){boolean local=invoice.optString("gstNumber","").startsWith("37");
   if(local){text("CGST9%",180,412.6f,fs,true,true);text(number(Math.round(tax*50)/100d),592,412.6f,fs,false,true);text("SGST9%",180,430,fs,true,true);text(number(tax-Math.round(tax*50)/100d),592,430,fs,false,true);}
   else{text("IGST",180,430,fs,true,true);text(number(tax),592,430,fs,false,true);}
   text(other>0?"Non-taxable amount":"Rounded off",180,447.4f,fs,true,true);text(number(other),592,447.4f,fs,false,true);
   taxSummary(amount,tax,local);
   wrap("Tax Amount (in words) :- Rs:"+taxWords,20,600.6f,570,10.5f,false);
  }
  text("Total",supply?236:182,supply?393.8f:478.8f,fs,true,true);text(number(invoice.optDouble("quantity",0)),supply?345:321,supply?393.8f:478.8f,fs,false,true);
  if(!supply&&items.length()==1)text(number(invoice.optDouble("rate",0)),389,478.8f,fs,false,true);
  text("0",supply?501:456,supply?393.8f:478.8f,fs,false,true);text(supply?money(total):number(total),592,supply?393.8f:478.8f,fs,true,true);
  text("Amount Chargeable (in words)",20,supply?407.2f:495.9f,fs,false,false);text("E.& O.E.",592,supply?407.2f:495.9f,fs,false,true);
  fit((supply?"Rs:":"")+amountWords,20,supply?421.3f:513.6f,570,fs,true);
  if(supply&&primary)fit("WRITING SLATES ARE EXEMPTED UNDER GST HSN Code 9610, 9609",20,436.8f,570,fs,true);
  float split=supply?294.7f:258.8f,decl=supply?462.9f:632f;
  text("Declaration",20,decl,fs,false,false);text("Bank Account Details",split,decl,fs,false,false);
  wrap("We declare that this "+(supply?"bill of supply":"invoice")+" shows the actual price of the goods described and that all particulars are true and correct.",20,supply?477.1f:649.4f,split-28,supply?8.3f:10,false);
  String bank=setting("bankName","Karur Vysya Bank"),account=setting("bankAccount",supply?"4820135000002940":"4820135000002946"),branch=setting("bankBranchIfsc","Markapur & KVBL0004820");
  String upiId=setting("businessUpiId","");
  Bitmap qrBmp=decodeQrBitmap(settings.optString("businessUpiQrData","").trim());
  boolean hasUpi=qrBmp!=null||!upiId.isEmpty();
  float cardLeft=supply?472f:452f,val=supply?386f:324f,bankMaxRight=hasUpi?(cardLeft-6f):592f;
  String[] labels={"Bank Name :","A/c No:","Branch & IFSC:"},values={bank,account,branch};float[] ys=supply?new float[]{476.4f,490.5f,505.3f}:new float[]{649.4f,666.8f,684.2f};
  for(int i=0;i<3;i++){fit(labels[i],split,ys[i],val-split-3,fs,false);fit(values[i],val,ys[i],Math.max(40f,bankMaxRight-val),fs,true);}
  if(hasUpi)drawUpiQr(qrBmp,upiId,total,supply,cardLeft);
  text("Customers's Seal and Signature",20,supply?524.4f:715.4f,fs,false,false);text("for "+business(),592,supply?524.4f:715.4f,fs,true,true);
  text("Authorised Signatory",592,supply?553.8f:747.1f,fs,false,true);center("This is a Computer Generated Invoice",18,594,supply?566.7f:764.5f,fs,false);
 }
 private void drawUpiQr(Bitmap qrBmp,String upiId,double totalAmt,boolean isSupply,float cardLeft){
  if(qrBmp==null&&upiId.isEmpty())return;
  float cardRight=590f,cardTop=isSupply?456.5f:618f,cardBot=isSupply?508f:699f;
  Paint bg=new Paint(Paint.ANTI_ALIAS_FLAG);
  bg.setColor(Color.rgb(245,250,248));
  RectF cardRect=new RectF(cardLeft,pageY(cardTop),cardRight,pageY(cardBot));
  canvas.drawRoundRect(cardRect,4f,4f,bg);
  Paint border=new Paint(Paint.ANTI_ALIAS_FLAG);
  border.setStyle(Paint.Style.STROKE);border.setColor(Color.rgb(190,212,202));border.setStrokeWidth(.6f);
  canvas.drawRoundRect(cardRect,4f,4f,border);
  float pad=4f,textX=cardLeft+pad;
  if(qrBmp!=null){
   float qrSide=Math.min(isSupply?40f:54f,(cardBot-cardTop)-pad*2f);
   float qrTopY=cardTop+((cardBot-cardTop)-qrSide)/2f;
   float top=pageY(qrTopY),bottom=pageY(qrTopY+qrSide);
   RectF dst=new RectF(cardLeft+pad,top,cardLeft+pad+(bottom-top),bottom);
   Paint frame=new Paint(Paint.ANTI_ALIAS_FLAG);
   frame.setColor(Color.WHITE);canvas.drawRect(dst,frame);
   canvas.drawBitmap(qrBmp,null,dst,ink);
   frame.setStyle(Paint.Style.STROKE);frame.setColor(Color.rgb(203,213,225));frame.setStrokeWidth(.5f);
   canvas.drawRect(dst,frame);
   qrBmp.recycle();
   textX=dst.right+5f;
  }
  float maxW=cardRight-textX-4f;
  if(maxW>18f){
   float headFs=isSupply?6.6f:8.8f,lblFs=isSupply?5.6f:7.2f,idFs=isSupply?6.4f:8.4f,amtFs=isSupply?6.5f:8.6f;
   float curY=cardTop+(isSupply?11f:16f);
   fit("Scan & Pay via UPI",textX,curY,maxW,headFs,true);
   curY+=isSupply?9.5f:13f;
   if(!upiId.isEmpty()){
    fit("UPI ID:",textX,curY,maxW,lblFs,false);
    curY+=isSupply?8.5f:11f;
    pen(idFs,true);
    int atIdx=upiId.indexOf('@');
    if(ink.measureText(upiId)>maxW&&atIdx>2){
     fit(upiId.substring(0,atIdx),textX,curY,maxW,idFs,true);
     curY+=isSupply?8f:11f;
     fit(upiId.substring(atIdx),textX,curY,maxW,idFs,true);
    }else{
     fit(upiId,textX,curY,maxW,idFs,true);
    }
    curY+=isSupply?9.5f:13.5f;
   }
   if(totalAmt>0)fit("Amt: ₹"+money(totalAmt),textX,Math.min(cardBot-(isSupply?5f:8f),curY),maxW,amtFs,true);
  }
  ink.setColor(Color.BLACK);
 }
 private Bitmap decodeQrBitmap(String dataUrl){
  if(dataUrl==null||dataUrl.isEmpty()||!dataUrl.startsWith("data:image/"))return null;
  int comma=dataUrl.indexOf(',');
  String b64=comma>=0?dataUrl.substring(comma+1):dataUrl;
  try{
   byte[] raw=android.util.Base64.decode(b64,android.util.Base64.DEFAULT);
   return BitmapFactory.decodeByteArray(raw,0,raw.length);
  }catch(Exception ignored){return null;}
 }
 private void taxSummary(double amount,double tax,boolean local){
  text("HSN /SAC",78.9f,530.7f,11.3f,false,false);center("Taxable Value",184.24f,256.49f,530.7f,10,false);center("Total",526.77f,594.33f,531,11.3f,false);center("Tax",526.77f,594.33f,548.4f,11.3f,false);
  if(local){ink.setColor(Color.WHITE);canvas.drawRect(256.9f,518.5f,526.4f,587.2f,ink);
   for(float y:new float[]{518.09f,535.48f,552.88f,570.27f,587.67f})line(256.49f,y,526.77f,y);line(391.63f,518.09f,391.63f,587.67f);line(324.06f,535.48f,324.06f,587.67f);line(459.2f,535.48f,459.2f,587.67f);
   center("Central Tax",256.49f,391.63f,531,10,false);center("State Tax",391.63f,526.77f,531,10,false);
   for(float x:new float[]{256.49f,391.63f}){center("Rate",x,x+67.57f,548.4f,10,false);center("Amount",x+67.57f,x+135.14f,548.4f,10,false);center("9.00%",x,x+67.57f,565.8f,10,false);}
   double cgst=Math.round(tax*50)/100d;for(float y:new float[]{565.8f,583.2f}){text(number(cgst),388,y,10,false,true);text(number(tax-cgst),523,y,10,false,true);}
  }else{center("Integrated Tax",256.49f,526.77f,531,11.3f,false);center("Rate",256.49f,391.63f,548.4f,11.3f,false);center("Amount",391.63f,526.77f,548.4f,11.3f,false);center("18.00%",256.49f,391.63f,565.8f,11.3f,false);for(float y:new float[]{565.8f,583.2f})text(number(tax),523,y,11.3f,false,true);}
  text(invoice.optString("hsnSac",""),181,565.8f,11.3f,false,true);text("Total",181,583.2f,11.3f,true,true);
  for(float y:new float[]{565.8f,583.2f}){text(number(amount),253,y,11.3f,false,true);text(number(tax),592,y,11.3f,false,true);}
 }
}
