package com.svstraders.mobileinvoice;

import android.graphics.Canvas;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.RectF;
import android.util.Base64;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.graphics.pdf.PdfDocument;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.util.Locale;

/** Fixed export typography: independent of app font, size and theme preferences. */
final class LedgerStatementPdf {
    private final PdfDocument document = new PdfDocument();
    private final Paint ink = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final JSONObject statement;
    private Canvas canvas;
    private PdfDocument.Page page;
    private int pageNumber;
    private float y;
    private static final int BLUE=Color.rgb(23,57,87), RED=Color.rgb(176,38,62), GREEN=Color.rgb(0,116,83);

    private LedgerStatementPdf(JSONObject statement) { this.statement=statement; }
    static byte[] render(JSONObject statement) throws Exception {
        LedgerStatementPdf writer=new LedgerStatementPdf(statement);
        try { return writer.write(); } finally {
            if(writer.page!=null){writer.document.finishPage(writer.page);writer.page=null;}
            writer.document.close();
        }
    }
    private void text(String value,float x,float baseline,int color,float size,boolean bold,boolean right) {
        ink.setColor(color);ink.setTextSize(size);ink.setTypeface(Typeface.create("sans-serif",bold?Typeface.BOLD:Typeface.NORMAL));
        canvas.drawText(value,right?x-ink.measureText(value):x,baseline,ink);
    }
    private void rule(float at) { ink.setColor(Color.rgb(222,229,237));ink.setStrokeWidth(.6f);canvas.drawLine(36,at,559,at,ink); }
    private String money(double amount) {
        String[] parts=String.format(Locale.US,"%.2f",Math.abs(amount)).split("\\.");
        String digits=parts[0];if(digits.length()>3){String tail=digits.substring(digits.length()-3),head=digits.substring(0,digits.length()-3);head=head.replaceAll("(\\d)(?=(\\d{2})+$)","$1,");digits=head+","+tail;}
        return digits+"."+parts[1];
    }
    private String balance(double amount) { return money(amount)+(amount>0?" Dr":amount<0?" Cr":""); }
    private String date(String raw) {
        if(raw.matches("\\d{4}-\\d{2}-\\d{2}"))return raw.substring(8)+"/"+raw.substring(5,7)+"/"+raw.substring(0,4);
        return raw;
    }
    private String displayPeriod() {
        return statement.optString("period","All dates").replaceAll("(\\d{4})-(\\d{2})-(\\d{2})","$3/$2/$1");
    }
    private void newPage() { newPage(true); }
    private void newPage(boolean table) {
        if(page!=null)document.finishPage(page);
        page=document.startPage(new PdfDocument.PageInfo.Builder(595,842,++pageNumber).create());canvas=page.getCanvas();
        text("LedgerLoop | Customer statement",36,38,BLUE,15,true,false);
        String customer=statement.optString("customer","Customer");ink.setTextSize(12);
        int count=ink.breakText(customer,true,523,null);
        text(customer.substring(0,count),36,60,BLUE,12,true,false);
        if(count<customer.length())text(customer.substring(count),36,76,BLUE,12,true,false);
        text("Period: "+displayPeriod(),36,94,Color.DKGRAY,10,false,false);
        text("Amounts in INR | Dr: customer owes you | Cr: you owe customer",36,111,Color.DKGRAY,8,false,false);
        if(table){
        ink.setColor(Color.rgb(235,241,248));canvas.drawRect(36,124,559,148,ink);
        text("Date",42,140,BLUE,10,true,false);text("You gave",265,140,RED,10,true,true);
        text("You got",387,140,GREEN,10,true,true);text("Balance",553,140,BLUE,10,true,true);
        }
        text("LedgerLoop | "+displayPeriod(),36,817,Color.DKGRAY,8,false,false);
        text("Page "+pageNumber,559,817,Color.DKGRAY,8,false,true);y=170;
    }
    private void ensure(float height) { if(y+height>785)newPage(); }
    private byte[] write() throws Exception {
        JSONObject summary=statement.getJSONObject("summary");JSONArray rows=statement.getJSONArray("rows");
        newPage();
        text("Opening balance",42,y,BLUE,10,true,false);text(balance(summary.optDouble("openingBalance",0)),553,y,BLUE,10,true,true);y+=17;rule(y);y+=19;
        if(rows.length()==0){text("No transactions in this period.",42,y,Color.DKGRAY,10,false,false);y+=26;}
        for(int i=0;i<rows.length();i++) {
            JSONObject row=rows.getJSONObject(i);String reference=row.optString("reference","");float height=reference.isEmpty()?30:43;JSONArray attachments=row.optJSONArray("photos");ensure(height+(attachments!=null&&attachments.length()>0?14:0));
            text(date(row.optString("dateInput",row.optString("date",""))),42,y,Color.DKGRAY,10,false,false);
            double gave=row.optDouble("debit",0),got=row.optDouble("credit",0),bal=row.optDouble("balance",0);
            text(gave==0?"—":money(gave),265,y,RED,10,true,true);text(got==0?"—":money(got),387,y,GREEN,10,true,true);
            text(balance(bal),553,y,bal<0?GREEN:bal>0?RED:BLUE,10,false,true);
            if(!reference.isEmpty()) {
                ink.setTextSize(8);String label=("Bill".equalsIgnoreCase(row.optString("paymentMode"))?"Invoice / Bill No.: ":"Invoice / Ref.: ")+reference;int count=ink.breakText(label,true,510,null);
                text(label.substring(0,count)+(count<label.length()?"…":""),42,y+14,Color.DKGRAY,8,false,false);
            }
            JSONArray photos=row.optJSONArray("photos");if(photos!=null&&photos.length()>0){text("Bill photos: "+photos.length()+" (attached after totals)",42,y+(reference.isEmpty()?14:27),Color.DKGRAY,8,false,false);height+=14;}
            y+=height;rule(y-11);
        }
        ensure(135);y+=7;
        text("Total you gave",42,y,RED,11,true,false);text(money(summary.optDouble("gave",0)),553,y,RED,11,true,true);y+=22;
        text("Total you got",42,y,GREEN,11,true,false);text(money(summary.optDouble("got",0)),553,y,GREEN,11,true,true);y+=28;
        double closing=summary.optDouble("closingBalance",0);
        ink.setColor(Color.rgb(235,241,248));canvas.drawRect(36,y-15,559,y+22,ink);
        text(closing>0?"Closing balance — You will get":closing<0?"Closing balance — You will give":"Closing balance — Settled",42,y+8,BLUE,11,true,false);
        text(balance(closing),553,y+8,closing<0?GREEN:closing>0?RED:BLUE,12,true,true);y+=46;
        text(rows.length()+" transactions | Opening + You gave − You got = Closing balance",42,y,Color.DKGRAY,8,false,false);
        for(int index=0;index<rows.length();index++){
            JSONObject row=rows.getJSONObject(index);JSONArray photos=row.optJSONArray("photos");if(photos==null)continue;
            for(int photoIndex=0;photoIndex<photos.length();photoIndex++){
                String data=photos.getString(photoIndex);if(!data.startsWith("data:image/jpeg;base64,"))throw new IllegalArgumentException("Unsupported statement picture.");
                byte[] bytes=Base64.decode(data.substring(data.indexOf(',')+1),Base64.DEFAULT);
                Bitmap bitmap=BitmapFactory.decodeByteArray(bytes,0,bytes.length);if(bitmap==null)throw new IllegalArgumentException("Could not read bill photo.");
                try{
                    newPage(false);text("Bill photo "+(photoIndex+1)+" | Transaction "+(index+1),36,139,BLUE,11,true,false);
                    String caption=date(row.optString("dateInput",row.optString("date","")))+" | Invoice / Ref.: "+row.optString("reference","—");
                    ink.setTextSize(9);int count=ink.breakText(caption,true,523,null);text(caption.substring(0,count),36,157,Color.DKGRAY,9,false,false);
                    float scale=Math.min(523f/bitmap.getWidth(),610f/bitmap.getHeight());float width=bitmap.getWidth()*scale,height=bitmap.getHeight()*scale;
                    canvas.drawBitmap(bitmap,null,new RectF(36+(523-width)/2,174,36+(523+width)/2,174+height),null);
                }finally{bitmap.recycle();}
            }
        }
        document.finishPage(page);page=null;ByteArrayOutputStream output=new ByteArrayOutputStream();document.writeTo(output);return output.toByteArray();
    }
}
