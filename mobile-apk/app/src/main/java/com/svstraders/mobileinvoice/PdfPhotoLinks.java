package com.svstraders.mobileinvoice;

import com.tom_roush.pdfbox.pdmodel.PDDocument;
import com.tom_roush.pdfbox.pdmodel.common.PDRectangle;
import com.tom_roush.pdfbox.pdmodel.interactive.annotation.PDAnnotationLink;
import com.tom_roush.pdfbox.pdmodel.interactive.annotation.PDBorderStyleDictionary;
import com.tom_roush.pdfbox.pdmodel.interactive.action.PDActionURI;
import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.net.URLDecoder;
import java.net.URLEncoder;
import java.util.List;

/** Adds ordinary PDF URI annotations; never changes the source photo's sharing permissions. */
final class PdfPhotoLinks {
    static final class Link {
        final int page; final float x,y,width,height; final String uri;
        Link(int page,float x,float y,float width,float height,String uri){this.page=page;this.x=x;this.y=y;this.width=width;this.height=height;this.uri=uri;}
    }
    static boolean allowed(String value){
        try { URI uri=new URI(value);return "https".equals(uri.getScheme())&&"drive.google.com".equals(uri.getHost())&&uri.getUserInfo()==null&&uri.getPort()==-1&&uri.getPath().matches("/file/d/[A-Za-z0-9_-]+(?:/view)?/?"); }
        catch(Exception invalid){return false;}
    }
    static String browserPhotoUri(String value) throws java.io.UnsupportedEncodingException{
        if(!allowed(value))throw new IllegalArgumentException("Invalid original photo link.");
        URI source=URI.create(value);String id=source.getPath().split("/")[3];
        String target="https://lh3.googleusercontent.com/d/"+id+"=s0";
        String query=source.getRawQuery();if(query!=null){for(String field:query.split("&")){
            String[] pair=field.split("=",2);if(pair.length==2&&"resourcekey".equals(URLDecoder.decode(pair[0],"UTF-8"))){
                target+="?resourcekey="+URLEncoder.encode(URLDecoder.decode(pair[1],"UTF-8"),"UTF-8");break;
            }
        }}
        return target;
    }
    static byte[] add(byte[] bytes,List<Link> links)throws Exception{
        if(links.isEmpty())return bytes;
        try(PDDocument document=PDDocument.load(bytes)){
            for(Link link:links){
                if(!allowed(link.uri))throw new IllegalArgumentException("Invalid original photo link.");
                if(link.page<0||link.page>=document.getNumberOfPages())throw new IllegalArgumentException("Invalid photo page.");
                PDAnnotationLink annotation=new PDAnnotationLink();
                annotation.setRectangle(new PDRectangle(link.x,link.y,link.width,link.height));
                PDBorderStyleDictionary border=new PDBorderStyleDictionary();border.setWidth(0);annotation.setBorderStyle(border);
                PDActionURI action=new PDActionURI();action.setURI(browserPhotoUri(link.uri));annotation.setAction(action);annotation.setContents("View original bill photo");
                document.getPage(link.page).getAnnotations().add(annotation);
            }
            ByteArrayOutputStream output=new ByteArrayOutputStream();document.save(output);return output.toByteArray();
        }
    }
}
