package com.svstraders.mobileinvoice;

import org.json.*;
import java.math.BigDecimal;
import java.util.*;

/** Row-level outbox. A cloud conflict never overwrites either version. */
final class LocalRecordJournal {
    static final List<String> TABLES=List.of("InvoiceData","Customers","Ledger","Ledger Parties","Bills","Settings");
    static JSONObject copy(JSONObject value)throws Exception{return new JSONObject(value.toString());}
    static JSONArray rows(JSONObject tables,String table)throws Exception{return new JSONArray(tables.optJSONArray(table)==null?"[]":tables.getJSONArray(table).toString());}
    static String canonical(Object value)throws Exception{
        if(value==null||value==JSONObject.NULL)return "null";
        if(value instanceof Number)return new BigDecimal(value.toString()).stripTrailingZeros().toPlainString();
        if(value instanceof JSONArray){StringBuilder out=new StringBuilder("[");JSONArray a=(JSONArray)value;for(int i=0;i<a.length();i++)out.append(canonical(a.get(i))).append(',');return out.append(']').toString();}
        if(value instanceof JSONObject){JSONObject o=(JSONObject)value;List<String> keys=new ArrayList<>();for(Iterator<String> iterator=o.keys();iterator.hasNext();)keys.add(iterator.next());Collections.sort(keys);StringBuilder out=new StringBuilder("{");for(String key:keys)out.append(JSONObject.quote(key)).append(':').append(canonical(o.get(key))).append(',');return out.append('}').toString();}
        return JSONObject.quote(String.valueOf(value));
    }
    static String key(String table,JSONArray row){
        String id=String.valueOf(row.opt(0)).trim();
        if("InvoiceData".equals(table)){String type=row.optString(16,"Tax Invoice").trim();return (type.isEmpty()?"Tax Invoice":type).toLowerCase(Locale.ROOT)+"|"+id.toLowerCase(Locale.ROOT);}
        return List.of("Customers","Ledger Parties").contains(table)?id.toLowerCase(Locale.ROOT):id;
    }
    static Map<String,JSONArray> index(String table,JSONArray data)throws Exception{
        Map<String,JSONArray> result=new LinkedHashMap<>();for(int i="Settings".equals(table)?0:1;i<data.length();i++){
            JSONArray row=data.getJSONArray(i);String key=key(table,row);if(key.isEmpty()||"null".equals(key))continue;
            if(result.put(key,row)!=null)throw new IllegalStateException("Duplicate record identity in "+table+". Review before syncing.");
        }return result;
    }
    static JSONObject patch(String table,JSONArray before,JSONArray after)throws Exception{
        Map<String,JSONArray> a=index(table,before),b=index(table,after);Set<String> keys=new LinkedHashSet<>(a.keySet());keys.addAll(b.keySet());JSONArray edits=new JSONArray();
        for(String key:keys)if(!canonical(a.get(key)).equals(canonical(b.get(key))))edits.put(new JSONObject().put("key",key).put("before",a.containsKey(key)?a.get(key):JSONObject.NULL).put("after",b.containsKey(key)?b.get(key):JSONObject.NULL));
        return new JSONObject().put("table",table).put("beforeHeader",before.length()>0&&!"Settings".equals(table)?before.get(0):JSONObject.NULL).put("afterHeader",after.length()>0&&!"Settings".equals(table)?after.get(0):JSONObject.NULL).put("edits",edits);
    }
    static JSONArray apply(JSONArray current,JSONObject patch)throws Exception{
        String table=patch.getString("table");Map<String,JSONArray> values=index(table,current);JSONArray edits=patch.getJSONArray("edits");
        for(int i=0;i<edits.length();i++){
            JSONObject edit=edits.getJSONObject(i);String key=edit.getString("key");Object now=values.get(key),before=edit.opt("before"),after=edit.opt("after");
            if(canonical(now).equals(canonical(after)))continue; // acknowledgement was lost; already applied
            if(!canonical(now).equals(canonical(before)))throw new IllegalStateException("Sync needs review: "+table+" record "+key+" changed on another device. Your saved phone version is kept.");
            if(after==null||after==JSONObject.NULL)values.remove(key);else values.put(key,new JSONArray(after.toString()));
        }
        JSONArray result=new JSONArray();if(!"Settings".equals(table)){
            Object currentHeader=current.opt(0),oldHeader=patch.opt("beforeHeader"),newHeader=patch.opt("afterHeader");
            if(currentHeader==null||currentHeader==JSONObject.NULL||canonical(currentHeader).equals(canonical(oldHeader)))currentHeader=newHeader;
            else if(!canonical(oldHeader).equals(canonical(newHeader))&&!canonical(currentHeader).equals(canonical(newHeader)))throw new IllegalStateException("Sync needs review: "+table+" columns changed. No records were overwritten.");
            if(currentHeader!=null&&currentHeader!=JSONObject.NULL)result.put(currentHeader);
        }
        for(JSONArray row:values.values())result.put(row);return result;
    }
    static JSONObject applyAll(JSONObject tables,JSONArray patches)throws Exception{
        JSONObject next=copy(tables);for(int i=0;i<patches.length();i++){JSONObject p=patches.getJSONObject(i);next.put(p.getString("table"),apply(rows(next,p.getString("table")),p));}return next;
    }
    static JSONObject initial(JSONObject read)throws Exception{
        JSONObject tables=new JSONObject(),cloud=new JSONObject(),local=new JSONObject();for(int i=0;i<read.getJSONArray("tables").length();i++){JSONObject t=read.getJSONArray("tables").getJSONObject(i);String name=t.getString("table");if(!TABLES.contains(name)||tables.has(name)||t.getLong("revision")<0)throw new IllegalStateException("Invalid account snapshot. Existing phone records were kept.");tables.put(name,t.getJSONArray("rows"));cloud.put(name,t.getLong("revision"));local.put(name,t.getLong("revision"));}
        for(String table:TABLES)if(!tables.has(table))throw new IllegalStateException("Initial account download is incomplete.");
        return new JSONObject().put("cloud",tables).put("local",copy(tables)).put("cloudRevisions",cloud).put("localRevisions",local).put("pending",new JSONArray()).put("lastSync",0).put("error","");
    }
    static JSONObject enqueue(JSONObject journal,JSONObject request)throws Exception{
        JSONObject next=copy(journal);JSONArray patches=new JSONArray(),changes=request.getJSONArray("changes");Set<String> seen=new HashSet<>();if(changes.length()<1||changes.length()>6)throw new IllegalArgumentException("Invalid local table changes.");int bytes=0;
        for(int i=0;i<changes.length();i++){JSONObject change=changes.getJSONObject(i);String table=change.getString("table");if(!TABLES.contains(table)||!seen.add(table))throw new IllegalArgumentException("Invalid local table change.");
            JSONArray changedRows=change.getJSONArray("rows");bytes+=changedRows.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8).length;if(bytes>8_000_000)throw new IllegalStateException("This update exceeds the safe sync limit. Existing phone records are kept.");for(int r=0;r<changedRows.length();r++)if(changedRows.get(r).toString().getBytes(java.nio.charset.StandardCharsets.UTF_8).length>80000)throw new IllegalStateException("A record is too large to sync. Existing phone records are kept.");
            JSONArray before=change.optJSONArray("beforeRows");if(before==null){if(change.getLong("revision")!=next.getJSONObject("localRevisions").optLong(table))throw new IllegalStateException("Phone records changed. Refresh and retry; your form is kept.");before=rows(next.getJSONObject("local"),table);}
            JSONObject patch=patch(table,before,change.getJSONArray("rows"));patches.put(patch);
        }
        JSONObject local=applyAll(next.getJSONObject("local"),patches);validate(local);
        for(int i=0;i<changes.length();i++){String table=changes.getJSONObject(i).getString("table");next.getJSONObject("localRevisions").put(table,next.getJSONObject("localRevisions").optLong(table)+1);}
        String operationId=request.optString("operationId",UUID.randomUUID().toString());JSONObject activity=request.optJSONObject("activity")==null?new JSONObject():request.getJSONObject("activity");
        JSONArray history=next.optJSONArray("history");if(history==null)history=new JSONArray();history.put(new JSONObject().put("id",operationId).put("action",activity.optString("action","saveRecords")).put("reference",activity.optString("reference","")).put("actorEmail",request.optString("actorEmail","")).put("createdAt",System.currentTimeMillis()).put("pending",true).put("tables",new JSONArray(seen)));while(history.length()>100)history.remove(0);next.put("history",history);
        next.put("local",local);next.getJSONArray("pending").put(new JSONObject().put("id",operationId).put("patches",patches).put("activity",activity));
        return next;
    }
    private static BigDecimal money(double value){return BigDecimal.valueOf(value).setScale(2,java.math.RoundingMode.HALF_UP);}
    static void validate(JSONObject tables)throws Exception{
        Map<String,JSONArray> bills=index("Bills",rows(tables,"Bills")),entries=index("Ledger",rows(tables,"Ledger"));Set<String> numbers=new HashSet<>();Map<String,BigDecimal> paid=new HashMap<>();
        for(JSONArray entry:entries.values()){
            for(int column:new int[]{4,5}){double value=entry.optDouble(column,0);if(!Double.isFinite(value)||value<0)throw new IllegalStateException("Invalid ledger amount; pending records were kept.");}
            String bill=entry.optString(11,"");if(!bill.isEmpty()){
                JSONArray target=bills.get(bill);if(target==null||!entry.optString(2).equalsIgnoreCase(target.optString(3)))throw new IllegalStateException("Payment allocation changed. Review before syncing.");
                paid.put(bill,paid.getOrDefault(bill,BigDecimal.ZERO).add(money(entry.optDouble(5,0))));
            }
        }
        for(Map.Entry<String,JSONArray> value:bills.entrySet()){
            JSONArray bill=value.getValue();String number=bill.optString(1).trim();if(!number.isEmpty()&&!numbers.add(number))throw new IllegalStateException("Two devices used the same bill number. Both versions were kept for review.");
            if(paid.getOrDefault(value.getKey(),BigDecimal.ZERO).compareTo(money(bill.optDouble(10,bill.optDouble(4,0))))>0)throw new IllegalStateException("Allocated payments exceed the bill amount. Review before syncing.");
            String linked=bill.optString(13,"");if(!linked.isEmpty()){JSONArray entry=entries.get(linked);if(entry==null||!entry.optString(2).equalsIgnoreCase(bill.optString(3))||money(entry.optDouble(4)).compareTo(money(bill.optDouble(10,bill.optDouble(4))))!=0)throw new IllegalStateException("Linked bill/ledger entry changed. Review before syncing.");}
        }
    }
}
