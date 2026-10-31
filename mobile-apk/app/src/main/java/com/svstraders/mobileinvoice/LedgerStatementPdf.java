package com.svstraders.mobileinvoice;

import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.graphics.pdf.PdfDocument;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.util.Locale;
import java.util.ArrayList;
import java.util.List;

/** Fixed export typography: independent of app font, size and theme preferences. */
final class LedgerStatementPdf {
    private final PdfDocument document = new PdfDocument();
    private final Paint ink = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final JSONObject statement;
    private Canvas canvas;
    private PdfDocument.Page page;
    private int pageNumber;
    private float y;
    private final List<PdfPhotoLinks.Link> photoLinks = new ArrayList<>();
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
    private void newPage() {
        if(page!=null)document.finishPage(page);
        page=document.startPage(new PdfDocument.PageInfo.Builder(595,842,++pageNumber).create());canvas=page.getCanvas();
        String company=statement.optString("companyName", "").trim();
        if(company.isEmpty())company="Customer statement";
        ink.setTypeface(Typeface.create("sans-serif",Typeface.BOLD));
        float headingSize=15;
        ink.setTextSize(headingSize);
        while(headingSize>9 && ink.measureText(company)>523){headingSize-=.5f;ink.setTextSize(headingSize);}
        if(ink.measureText(company)>523){int end=ink.breakText(company,true,510,null);company=company.substring(0,end)+"…";}
        text(company,36,38,BLUE,headingSize,true,false);
        String customer=statement.optString("customer","Customer");ink.setTextSize(12);
        int count=ink.breakText(customer,true,523,null);
        text(customer.substring(0,count),36,60,BLUE,12,true,false);
        if(count<customer.length())text(customer.substring(count),36,76,BLUE,12,true,false);
        text("Period: "+displayPeriod(),36,94,Color.DKGRAY,10,false,false);
        text("Amounts in INR | Dr: customer owes you | Cr: you owe customer",36,111,Color.DKGRAY,8,false,false);
        ink.setColor(Color.rgb(235,241,248));canvas.drawRect(36,124,559,148,ink);
        text("Date",42,140,BLUE,10,true,false);text("Details",112,140,BLUE,10,true,false);text("You gave",325,140,RED,10,true,true);
        text("You got",430,140,GREEN,10,true,true);text("Balance",553,140,BLUE,10,true,true);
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
            JSONObject row=rows.getJSONObject(i);String reference=row.optString("reference","");
            JSONArray originals=row.optJSONArray("photoLinks");int photoCount=originals==null?0:originals.length();
            float height=photoCount>0?32+photoCount*13:30;ensure(height);
            ink.setColor(Color.rgb(253,245,247));canvas.drawRect(218,y-15,332,y+height-11,ink);
            ink.setColor(Color.rgb(241,249,245));canvas.drawRect(332,y-15,437,y+height-11,ink);
            text(date(row.optString("dateInput",row.optString("date",""))),42,y,Color.DKGRAY,9,false,false);
            double gave=row.optDouble("debit",0),got=row.optDouble("credit",0),bal=row.optDouble("balance",0);
            text(gave==0?"—":money(gave),325,y,RED,10,true,true);text(got==0?"—":money(got),430,y,GREEN,10,true,true);
            text(balance(bal),553,y,bal<0?GREEN:bal>0?RED:BLUE,10,false,true);
            if(!reference.isEmpty()){
                ink.setTextSize(8);String label=("Bill".equalsIgnoreCase(row.optString("paymentMode"))?"Bill No. ":"Ref. ")+reference;
                int count=ink.breakText(label,true,100,null);text(label.substring(0,count)+(count<label.length()?"…":""),112,y,Color.DKGRAY,8,false,false);
            }
            for(int photoIndex=0;photoIndex<photoCount;photoIndex++){
                String original=originals.optString(photoIndex,"");if(!PdfPhotoLinks.allowed(original))continue;
                float baseline=y+14+photoIndex*13;
                text("View photo"+(photoCount>1?" "+(photoIndex+1):""),112,baseline,BLUE,8,true,false);
                photoLinks.add(new PdfPhotoLinks.Link(pageNumber-1,109,842-baseline-3,100,13,original));
            }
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
        document.finishPage(page);page=null;ByteArrayOutputStream output=new ByteArrayOutputStream();document.writeTo(output);return PdfPhotoLinks.add(output.toByteArray(),photoLinks);
    }
}
