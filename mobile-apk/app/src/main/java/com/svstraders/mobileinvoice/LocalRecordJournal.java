package com.svstraders.mobileinvoice;

import org.json.*;
import java.math.BigDecimal;
import java.util.*;

/** Row-level outbox. A cloud conflict never overwrites either version. */
final class LocalRecordJournal {
    static final List<String> TABLES=List.of("InvoiceData","Customers","Ledger","Ledger Parties","Bills","Settings");
    static final List<String> LEDGER_TABLES=List.of("Ledger","Ledger Parties");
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
            if("InvoiceData".equals(table)){
                JSONArray group=result.get(key);if(group==null){group=new JSONArray();result.put(key,group);}group.put(row);
            }else if(result.put(key,row)!=null)throw new IllegalStateException("Duplicate record identity in "+table+". Review before syncing.");
        }return result;
    }
    private static boolean isRecycledInvoiceRow(JSONArray row){
        return row!=null&&(row.optBoolean(19,false)||"true".equalsIgnoreCase(row.optString(19,"").trim()));
    }
    private static int activeInvoiceCount(JSONArray group){
        if(group==null)return 0;int count=0;
        for(int i=0;i<group.length();i++)if(!isRecycledInvoiceRow(group.optJSONArray(i)))count++;
        return count;
    }
    static JSONObject patch(String table,JSONArray before,JSONArray after)throws Exception{return patch(table,before,after,false);}
    private static JSONObject patch(String table,JSONArray before,JSONArray after,boolean restoring)throws Exception{
        Map<String,JSONArray> a=index(table,before),b=index(table,after);Set<String> keys=new LinkedHashSet<>(a.keySet());keys.addAll(b.keySet());JSONArray edits=new JSONArray();
        if("InvoiceData".equals(table)&&!restoring)for(String key:b.keySet())if(activeInvoiceCount(b.get(key))>1 && activeInvoiceCount(b.get(key))>(a.containsKey(key)?activeInvoiceCount(a.get(key)):0))throw new IllegalStateException("That invoice number already exists. Choose a new number; existing invoices were kept.");
        for(String key:keys)if(!canonical(a.get(key)).equals(canonical(b.get(key))))edits.put(new JSONObject().put("key",key).put("before",a.containsKey(key)?a.get(key):JSONObject.NULL).put("after",b.containsKey(key)?b.get(key):JSONObject.NULL));
        return new JSONObject().put("table",table).put("invoiceGroups","InvoiceData".equals(table)).put("beforeHeader",before.length()>0&&!"Settings".equals(table)?before.get(0):JSONObject.NULL).put("afterHeader",after.length()>0&&!"Settings".equals(table)?after.get(0):JSONObject.NULL).put("edits",edits);
    }
    static JSONArray apply(JSONArray current,JSONObject patch)throws Exception{
        String table=patch.getString("table");Map<String,JSONArray> values=index(table,current);JSONArray edits=patch.getJSONArray("edits");
        for(int i=0;i<edits.length();i++){
            JSONObject edit=edits.getJSONObject(i);String key=edit.getString("key");Object now=values.get(key),before=edit.opt("before"),after=edit.opt("after");
            if("InvoiceData".equals(table)&&!patch.optBoolean("invoiceGroups")){
                if(before instanceof JSONArray)before=new JSONArray().put(before);
                if(after instanceof JSONArray)after=new JSONArray().put(after);
            }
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
        if("InvoiceData".equals(table)){
            Map<String,Integer> used=new HashMap<>();
            // Preserve interleaved legacy rows in their existing order.
            for(int i=1;i<current.length();i++){String key=key(table,current.getJSONArray(i));JSONArray group=values.get(key);int n=used.getOrDefault(key,0);if(group!=null&&n<group.length()){result.put(group.getJSONArray(n));used.put(key,n+1);}}
            for(Map.Entry<String,JSONArray> group:values.entrySet())for(int i=used.getOrDefault(group.getKey(),0);i<group.getValue().length();i++)result.put(group.getValue().getJSONArray(i));
        }else for(JSONArray row:values.values())result.put(row);return result;
    }
    static JSONObject applyAll(JSONObject tables,JSONArray patches)throws Exception{
        JSONObject next=copy(tables);for(int i=0;i<patches.length();i++){JSONObject p=patches.getJSONObject(i);next.put(p.getString("table"),apply(rows(next,p.getString("table")),p));}return next;
    }
    static boolean isLedgerOnlyOp(JSONObject op)throws Exception{
        if(op==null)return false;JSONArray patches=op.optJSONArray("patches");if(patches==null||patches.length()==0)return false;
        for(int i=0;i<patches.length();i++)if(!LEDGER_TABLES.contains(patches.getJSONObject(i).optString("table")))return false;
        return true;
    }
    /** A ledger save may overtake unrelated pending work, but never an earlier change to the same record or a bill it pays. */
    static JSONObject nextLedgerOnlyOp(JSONArray pending)throws Exception{
        Set<String> waiting=new HashSet<>(),waitingBills=new HashSet<>();
        for(int i=0;i<pending.length();i++){
            JSONObject op=pending.getJSONObject(i);JSONArray patches=op.optJSONArray("patches");if(patches==null)continue;
            boolean ready=isLedgerOnlyOp(op);
            for(int n=0;ready&&n<patches.length();n++){
                String table=patches.getJSONObject(n).optString("table");JSONArray edits=patches.getJSONObject(n).getJSONArray("edits");
                for(int e=0;ready&&e<edits.length();e++){
                    JSONObject edit=edits.getJSONObject(e);if(waiting.contains(table+"|"+edit.getString("key")))ready=false;
                    String after=String.valueOf(edit.opt("after"));for(String bill:waitingBills)if(after.contains(bill)){ready=false;break;}
                }
            }
            if(ready)return op;
            for(int n=0;n<patches.length();n++){
                String table=patches.getJSONObject(n).optString("table");JSONArray edits=patches.getJSONObject(n).getJSONArray("edits");
                for(int e=0;e<edits.length();e++){String key=edits.getJSONObject(e).getString("key");waiting.add(table+"|"+key);if("Bills".equals(table)&&!key.isEmpty())waitingBills.add(key);}
            }
        }return null;
    }
    static JSONObject mergeLedgerOnly(JSONObject journal,JSONObject freshLedgerRead,String acknowledged)throws Exception{
        JSONObject next=copy(journal),cloud=next.getJSONObject("cloud"),cloudRevisions=next.getJSONObject("cloudRevisions");
        JSONArray incoming=freshLedgerRead.getJSONArray("tables");Set<String> seen=new HashSet<>();
        for(int i=0;i<incoming.length();i++){
            JSONObject t=incoming.getJSONObject(i);String name=t.getString("table");
            if(!LEDGER_TABLES.contains(name)||!seen.add(name)||t.getLong("revision")<0)throw new IllegalStateException("Invalid Ledger snapshot. Existing phone records were kept.");
            cloud.put(name,t.getJSONArray("rows"));cloudRevisions.put(name,t.getLong("revision"));
        }
        for(String table:LEDGER_TABLES)if(!seen.contains(table))throw new IllegalStateException("Ledger download is incomplete. Existing phone records were kept.");
        JSONArray pending=next.getJSONArray("pending");
        if(acknowledged!=null){
            int match=-1;for(int i=0;i<pending.length();i++)if(acknowledged.equals(pending.getJSONObject(i).getString("id"))){match=i;break;}
            if(match<0)throw new IllegalStateException("Local sync queue changed; phone data was kept.");
            JSONArray history=next.optJSONArray("history");
            if(history!=null)for(int i=0;i<history.length();i++)if(acknowledged.equals(history.getJSONObject(i).optString("id")))history.getJSONObject(i).put("pending",false);
            pending.remove(match);
        }
        JSONObject local=copy(cloud);
        try{
            for(int i=0;i<pending.length();i++)local=applyAll(local,pending.getJSONObject(i).getJSONArray("patches"));
            validateTransition(cloud,local);next.put("error","");next.put("lastLedgerSync",System.currentTimeMillis());
        }catch(Exception conflict){next.put("error",conflict.getMessage());local=next.getJSONObject("local");}
        for(String table:TABLES)if(!canonical(next.getJSONObject("local").opt(table)).equals(canonical(local.opt(table))))next.getJSONObject("localRevisions").put(table,next.getJSONObject("localRevisions").optLong(table)+1);
        next.put("cloud",cloud).put("cloudRevisions",cloudRevisions).put("local",local).put("pending",pending);
        if(pending.length()==0&&next.optString("error").isEmpty()){long now=System.currentTimeMillis();next.put("lastSync",now).put("lastSuccessfulSync",now);}
        return next;
    }
    static JSONObject initial(JSONObject read)throws Exception{
        JSONObject tables=new JSONObject(),cloud=new JSONObject(),local=new JSONObject();for(int i=0;i<read.getJSONArray("tables").length();i++){JSONObject t=read.getJSONArray("tables").getJSONObject(i);String name=t.getString("table");if(!TABLES.contains(name)||tables.has(name)||t.getLong("revision")<0)throw new IllegalStateException("Invalid account snapshot. Existing phone records were kept.");tables.put(name,t.getJSONArray("rows"));cloud.put(name,t.getLong("revision"));local.put(name,t.getLong("revision"));}
        for(String table:TABLES)if(!tables.has(table))throw new IllegalStateException("Initial account download is incomplete.");
        return new JSONObject().put("cloud",tables).put("local",copy(tables)).put("cloudRevisions",cloud).put("localRevisions",local).put("pending",new JSONArray()).put("lastSync",0).put("error","");
    }
    static JSONObject enqueue(JSONObject journal,JSONObject request)throws Exception{
        JSONObject activity=request.optJSONObject("activity")==null?new JSONObject():request.getJSONObject("activity");
        boolean restoring=List.of("restorePhoneBackup","restoreSpreadsheetBackup","restoreFirebaseBackup","undoChange").contains(activity.optString("action"));
        JSONObject next=copy(journal);JSONArray patches=new JSONArray(),changes=request.getJSONArray("changes");Set<String> seen=new HashSet<>();if(changes.length()<1||changes.length()>6)throw new IllegalArgumentException("Invalid local table changes.");int bytes=0;
        for(int i=0;i<changes.length();i++){JSONObject change=changes.getJSONObject(i);String table=change.getString("table");if(!TABLES.contains(table)||!seen.add(table))throw new IllegalArgumentException("Invalid local table change.");
            JSONArray changedRows=change.getJSONArray("rows");bytes+=changedRows.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8).length;if(bytes>8_000_000)throw new IllegalStateException("This update exceeds the safe sync limit. Existing phone records are kept.");for(int r=0;r<changedRows.length();r++)if(changedRows.get(r).toString().getBytes(java.nio.charset.StandardCharsets.UTF_8).length>80000)throw new IllegalStateException("A record is too large to sync. Existing phone records are kept.");
            JSONArray before=change.optJSONArray("beforeRows");if(before==null){if(change.getLong("revision")!=next.getJSONObject("localRevisions").optLong(table))throw new IllegalStateException("Phone records changed. Refresh and retry; your form is kept.");before=rows(next.getJSONObject("local"),table);}
            JSONObject patch=patch(table,before,change.getJSONArray("rows"),restoring);patches.put(patch);
        }
        JSONObject local=applyAll(next.getJSONObject("local"),patches);validateTransition(next.getJSONObject("local"),local);
        for(int i=0;i<changes.length();i++){String table=changes.getJSONObject(i).getString("table");next.getJSONObject("localRevisions").put(table,next.getJSONObject("localRevisions").optLong(table)+1);}
        String operationId=request.optString("operationId",UUID.randomUUID().toString());
        JSONArray history=next.optJSONArray("history");if(history==null)history=new JSONArray();JSONObject event=new JSONObject().put("id",operationId).put("action",activity.optString("action","saveRecords")).put("reference",activity.optString("reference","")).put("actorEmail",request.optString("actorEmail","")).put("createdAt",System.currentTimeMillis()).put("pending",true).put("tables",new JSONArray(seen));
        if(undoEligible(activity.optString("action"),patches))event.put("inverse",inverse(patches));history.put(event);
        int undoCount=0,undoBytes=0;for(int i=history.length()-1;i>=0;i--){JSONObject h=history.getJSONObject(i);if(h.has("inverse")){undoCount++;undoBytes+=h.getJSONArray("inverse").toString().length();if(undoCount>20||undoBytes>1_000_000)h.remove("inverse");}}
        while(history.length()>100)history.remove(0);next.put("history",history);
        next.put("local",local);next.getJSONArray("pending").put(new JSONObject().put("id",operationId).put("patches",patches).put("activity",activity));
        return next;
    }
    private static boolean undoEligible(String action,JSONArray patches)throws Exception{
        if(!List.of("updateLedgerEntry","deleteLedgerEntry","updateBill","deleteBill","updateInvoice","deleteInvoice","saveCustomer","deleteCustomer","saveLedgerCustomer","deleteLedgerCustomer","setLedgerCustomerHidden","setBillPaymentAllocation").contains(action))return false;
        boolean previous=false;for(int i=0;i<patches.length();i++){JSONObject p=patches.getJSONObject(i);if("Settings".equals(p.getString("table")))return false;JSONArray edits=p.getJSONArray("edits");for(int n=0;n<edits.length();n++)if(!edits.getJSONObject(n).isNull("before"))previous=true;}return previous&&patches.toString().length()<=250_000;
    }
    static JSONArray inverse(JSONArray patches)throws Exception{
        JSONArray result=new JSONArray();for(int i=0;i<patches.length();i++){JSONObject p=new JSONObject(patches.getJSONObject(i).toString());Object h=p.get("beforeHeader");p.put("beforeHeader",p.get("afterHeader")).put("afterHeader",h);JSONArray edits=p.getJSONArray("edits");for(int j=0;j<edits.length();j++){JSONObject e=edits.getJSONObject(j);Object before=e.get("before");e.put("before",e.get("after")).put("after",before);}result.put(p);}return result;
    }
    static JSONObject undo(JSONObject journal,String operationId,String actor)throws Exception{
        JSONArray history=journal.optJSONArray("history");JSONObject event=null;if(history!=null)for(int i=0;i<history.length();i++)if(operationId.equals(history.getJSONObject(i).optString("id")))event=history.getJSONObject(i);
        if(event==null||!event.has("inverse")||event.optLong("undoneAt")>0)throw new IllegalStateException("Undo is unavailable for this change. Existing records are kept.");
        JSONArray inverse=event.getJSONArray("inverse");JSONObject current=journal.getJSONObject("local");
        // Unlike lost-ack sync, undo requires the exact version produced by the original operation.
        for(int i=0;i<inverse.length();i++){JSONObject p=inverse.getJSONObject(i);String table=p.getString("table");Map<String,JSONArray> indexed=index(table,rows(current,table));JSONArray edits=p.getJSONArray("edits");for(int n=0;n<edits.length();n++){JSONObject e=edits.getJSONObject(n);if(!canonical(indexed.get(e.getString("key"))).equals(canonical(e.opt("before"))))throw new IllegalStateException("Cannot undo: this record changed again. Newer data is kept.");}}
        JSONObject restored=applyAll(current,inverse);validateTransition(current,restored);JSONArray changes=new JSONArray();for(int i=0;i<inverse.length();i++){String table=inverse.getJSONObject(i).getString("table");changes.put(new JSONObject().put("table",table).put("revision",journal.getJSONObject("localRevisions").getLong(table)).put("rows",restored.getJSONArray(table)));}
        JSONObject result=enqueue(journal,new JSONObject().put("changes",changes).put("actorEmail",actor).put("activity",new JSONObject().put("action","undoChange").put("reference",operationId)));
        JSONArray nextHistory=result.getJSONArray("history");for(int i=0;i<nextHistory.length();i++){JSONObject e=nextHistory.getJSONObject(i);if(operationId.equals(e.optString("id")))e.put("undoneAt",System.currentTimeMillis());}return result;
    }
    private static BigDecimal money(double value){return BigDecimal.valueOf(value).setScale(2,java.math.RoundingMode.HALF_UP);}
    private static String norm(String value){return value.trim().toLowerCase(Locale.ROOT);}
    private static Map<String,String> issues(JSONObject tables)throws Exception{
        Map<String,String> problems=new LinkedHashMap<>();
        Map<String,JSONArray> bills=index("Bills",rows(tables,"Bills")),entries=index("Ledger",rows(tables,"Ledger"));
        Map<String,BigDecimal> paid=new HashMap<>();Map<String,List<String>> numbers=new HashMap<>();
        JSONArray ledger=rows(tables,"Ledger");
        int allocCol=-1;
        if(ledger.length()>0){
            JSONArray header=ledger.getJSONArray(0);
            for(int c=11;c<header.length();c++){
                String label=header.isNull(c)?"":header.optString(c,"").trim();
                if("Allocated Bill ID".equals(label)){allocCol=c;break;}
            }
        }
        for(Map.Entry<String,JSONArray> value:entries.entrySet()){
            JSONArray entry=value.getValue();String id=value.getKey();
            for(int column:new int[]{4,5}){double amount=entry.optDouble(column,0);if(!Double.isFinite(amount)||amount<0)problems.put("amount|"+id+"|"+column+"|"+amount,"Invalid ledger amount; pending records were kept.");}
            String bill=allocCol>=0&&!entry.isNull(allocCol)?entry.optString(allocCol,"").trim():"";
            if(!bill.isEmpty()){
                String customer=norm(entry.optString(2));
                if(bill.startsWith("[")){
                    try{
                        JSONArray allocs=new JSONArray(bill);
                        BigDecimal sum=BigDecimal.ZERO,creditVal=money(entry.optDouble(5,0));
                        for(int k=0;k<allocs.length();k++){
                            JSONObject item=allocs.getJSONObject(k);String bid=item.optString("billId","").trim();double allocAmt=item.optDouble("amount",0);
                            JSONArray target=bills.get(bid);String targetCustomer=target==null?"":norm(target.optString(3));
                            if(bid.isEmpty()||target==null||!customer.equals(targetCustomer)||!Double.isFinite(allocAmt)||allocAmt<=0||entry.optDouble(4,0)!=0||entry.optDouble(5,0)<=0)
                                problems.put("allocation|"+id+"|"+bid,"Payment allocation changed. Review before syncing.");
                            else{BigDecimal part=money(allocAmt);sum=sum.add(part);paid.put(bid,paid.getOrDefault(bid,BigDecimal.ZERO).add(part));}
                        }
                        if(sum.compareTo(creditVal)>0)problems.put("allocation|"+id+"|sum","Payment allocation exceeds received amount. Review before syncing.");
                    }catch(Exception parseErr){problems.put("allocation|"+id+"|invalid","Payment allocation changed. Review before syncing.");}
                }else{
                    JSONArray target=bills.get(bill);String targetCustomer=target==null?"":norm(target.optString(3));
                    if(target==null||!customer.equals(targetCustomer)||entry.optDouble(4,0)!=0||entry.optDouble(5,0)<=0)
                        problems.put("allocation|"+id+"|"+bill+"|"+customer+"|"+targetCustomer+"|"+entry.opt(4)+"|"+entry.opt(5),"Payment allocation changed. Review before syncing.");
                    double amount=entry.optDouble(5,0);if(Double.isFinite(amount))paid.put(bill,paid.getOrDefault(bill,BigDecimal.ZERO).add(money(amount)));
                }
            }
        }
        for(Map.Entry<String,JSONArray> value:bills.entrySet()){
            String id=value.getKey();JSONArray bill=value.getValue();String number=bill.optString(1).trim();
            if(!number.isEmpty())numbers.computeIfAbsent(number,k->new ArrayList<>()).add(id);
            double total=bill.optDouble(10,bill.optDouble(4,0));
            if(!Double.isFinite(total)||total<0){problems.put("billAmount|"+id+"|"+total,"Invalid bill amount; pending records were kept.");continue;}
            BigDecimal balance=money(total),payments=paid.getOrDefault(id,BigDecimal.ZERO);
            if(payments.compareTo(balance)>0)problems.put("overpaid|"+id+"|"+payments+"|"+balance,"Allocated payments exceed the bill amount. Review before syncing.");
            String linked=bill.optString(13,"");if(!linked.isEmpty()){
                JSONArray entry=entries.get(linked);String detail=entry==null?"missing":norm(entry.optString(2))+"|"+entry.opt(4)+"|"+entry.opt(5);
                if(entry==null||!norm(entry.optString(2)).equals(norm(bill.optString(3)))||!Double.isFinite(entry.optDouble(4,0))||money(entry.optDouble(4,0)).compareTo(balance)!=0||entry.optDouble(5,0)!=0)
                    problems.put("linked|"+id+"|"+linked+"|"+norm(bill.optString(3))+"|"+balance+"|"+detail,"Linked bill/ledger entry changed. Review before syncing.");
            }
        }
        for(Map.Entry<String,List<String>> value:numbers.entrySet())if(value.getValue().size()>1){Collections.sort(value.getValue());problems.put("billNumber|"+value.getKey()+"|"+value.getValue(),"Two devices used the same bill number. Both versions were kept for review.");}
        return problems;
    }
    static void validate(JSONObject tables)throws Exception{Map<String,String> problems=issues(tables);if(!problems.isEmpty())throw new IllegalStateException(problems.values().iterator().next());}
    static void validateTransition(JSONObject before,JSONObject after)throws Exception{
        Map<String,String> existing=issues(before);for(Map.Entry<String,String> issue:issues(after).entrySet())if(!existing.containsKey(issue.getKey()))throw new IllegalStateException(issue.getValue());
    }
    // A backup must be able to retain legacy relationships for later review.
    // Restored writes still pass transition checks; no allocations are repaired automatically.
    static void validateBackup(JSONObject tables)throws Exception{
        for(Map.Entry<String,String> issue:issues(tables).entrySet())if(issue.getKey().startsWith("amount|")||issue.getKey().startsWith("billAmount|"))throw new IllegalStateException(issue.getValue());
    }
}
