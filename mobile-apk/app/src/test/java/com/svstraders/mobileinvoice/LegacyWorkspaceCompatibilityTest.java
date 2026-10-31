package com.svstraders.mobileinvoice;
import org.json.*;
import org.junit.Test;
import static org.junit.Assert.*;

/** Imported records must remain intact without disabling checks on new financial changes. */
public class LegacyWorkspaceCompatibilityTest {
 static JSONArray invoice(String number,String name)throws Exception{JSONArray r=new JSONArray();for(int i=0;i<25;i++)r.put("");return r.put(0,number).put(1,"2026-10-31").put(2,name).put(12,100).put(16,"Tax Invoice");}
 static JSONArray entry(String id,double gave,double got,String allocation)throws Exception{JSONArray r=new JSONArray();for(int i=0;i<12;i++)r.put("");return r.put(0,id).put(1,"2026-10-31").put(2," Synthetic ").put(4,gave).put(5,got).put(11,allocation);}
 static JSONObject workspace()throws Exception{JSONObject w=new JSONObject();for(String table:LocalRecordJournal.TABLES)w.put(table,new JSONArray().put(new JSONArray().put("ID").put("Date").put("Customer")));return w;}
 static void allocationHeader(JSONObject w,String label)throws Exception{JSONArray h=w.getJSONArray("Ledger").getJSONArray(0);while(h.length()<12)h.put("");h.put(11,label);}
 @Test public void repeatedHistoricalInvoiceNumbersArePreservedInOrderAndRetryIsIdempotent()throws Exception{
  JSONArray before=new JSONArray().put(new JSONArray().put("Invoice No")).put(invoice("73","First")).put(invoice("74","Other")).put(invoice("73","Second"));
  JSONArray after=new JSONArray(before.toString()).put(invoice("75","New"));JSONObject patch=LocalRecordJournal.patch("InvoiceData",before,after);
  JSONArray merged=LocalRecordJournal.apply(before,patch);assertEquals(after.toString(),merged.toString());assertEquals(merged.toString(),LocalRecordJournal.apply(merged,patch).toString());assertEquals(4,before.length());
 }
 @Test public void editingOneHistoricalRowRetainsTheOthersAndBlocksConcurrentSameInvoiceEdit()throws Exception{
  JSONArray before=new JSONArray().put(new JSONArray().put("Invoice No")).put(invoice("73","First")).put(invoice("73","Second")),after=new JSONArray(before.toString());after.getJSONArray(1).put(12,200);
  JSONObject patch=LocalRecordJournal.patch("InvoiceData",before,after);assertEquals(after.toString(),LocalRecordJournal.apply(before,patch).toString());
  JSONArray concurrent=new JSONArray(before.toString());concurrent.getJSONArray(2).put(12,300);String saved=concurrent.toString();try{LocalRecordJournal.apply(concurrent,patch);fail("Concurrent financial edit overwritten");}catch(IllegalStateException expected){assertEquals(saved,concurrent.toString());}
 }
 @Test public void olderQueuedInvoicePatchStillAppliesAfterUpgrade()throws Exception{
  JSONArray old=invoice("73","Old"),updated=invoice("73","Updated");JSONObject patch=new JSONObject().put("table","InvoiceData").put("beforeHeader",new JSONArray().put("Invoice No")).put("afterHeader",new JSONArray().put("Invoice No")).put("edits",new JSONArray().put(new JSONObject().put("key",LocalRecordJournal.key("InvoiceData",old)).put("before",old).put("after",updated)));
  JSONArray applied=LocalRecordJournal.apply(new JSONArray().put(new JSONArray().put("Invoice No")).put(old),patch);assertEquals("Updated",applied.getJSONArray(1).getString(2));assertEquals(applied.toString(),LocalRecordJournal.apply(applied,patch).toString());
 }
 @Test public void aNewDuplicateInvoiceIsStillRejected()throws Exception{
  JSONArray before=new JSONArray().put(new JSONArray().put("Invoice No")).put(invoice("73","Existing"));try{LocalRecordJournal.patch("InvoiceData",before,new JSONArray(before.toString()).put(invoice("73","Accidental duplicate")));fail("New duplicate allowed");}catch(IllegalStateException expected){assertEquals(2,before.length());}
 }
 @Test public void legacyColumnTwelveIsNotMistakenForPaymentAllocation()throws Exception{
  JSONObject w=workspace();allocationHeader(w,"Imported note");w.getJSONArray("Ledger").put(entry("LEGACY",0,20,"legacy-metadata"));LocalRecordJournal.validate(w);
 }
 @Test public void existingOrphanDoesNotBlockUnrelatedSaveButNewOrChangedAllocationDoes()throws Exception{
  JSONObject before=workspace();allocationHeader(before,"Allocated Bill ID");before.getJSONArray("Ledger").put(entry("OLD",0,20,"MISSING-BILL"));
  JSONObject after=LocalRecordJournal.copy(before);after.getJSONArray("InvoiceData").put(invoice("NEW","New invoice"));LocalRecordJournal.validateTransition(before,after);
  after.getJSONArray("Ledger").getJSONArray(1).put(5,30);try{LocalRecordJournal.validateTransition(before,after);fail("Changed unresolved allocation allowed");}catch(IllegalStateException expected){assertTrue(expected.getMessage().contains("allocation"));}
  after=LocalRecordJournal.copy(before);after.getJSONArray("Ledger").put(entry("NEW-BAD",0,5,"ANOTHER-MISSING"));try{LocalRecordJournal.validateTransition(before,after);fail("New orphan allowed");}catch(IllegalStateException expected){assertTrue(expected.getMessage().contains("allocation"));}
 }
 @Test public void trimmedCustomerNamesMatchAndOverpaymentIsStillRejected()throws Exception{
  JSONObject before=workspace();allocationHeader(before,"Allocated Bill ID");JSONArray bill=new JSONArray();for(int i=0;i<14;i++)bill.put("");bill.put(0,"BILL-A").put(1,"1").put(3,"synthetic").put(4,100).put(10,90).put(13,"DEBIT");before.getJSONArray("Bills").put(bill);before.getJSONArray("Ledger").put(entry("DEBIT",90,0,"")).put(entry("PAY-1",0,40,"BILL-A"));LocalRecordJournal.validate(before);
  JSONObject after=LocalRecordJournal.copy(before);after.getJSONArray("Ledger").put(entry("PAY-2",0,60,"BILL-A"));try{LocalRecordJournal.validateTransition(before,after);fail("Overpayment allowed");}catch(IllegalStateException expected){assertTrue(expected.getMessage().contains("exceed"));}
 }
 @Test public void phoneBackupRetainsLegacyInvoiceRowsAndUnresolvedLinks()throws Exception{
  JSONObject w=workspace();allocationHeader(w,"Allocated Bill ID");w.getJSONArray("Ledger").put(entry("OLD",0,20,"MISSING-BILL"));w.getJSONArray("InvoiceData").put(invoice("73","First")).put(invoice("73","Second"));String saved=w.toString();
  JSONObject backup=PhoneBackup.create("synthetic_backup",w,new JSONArray());assertEquals(saved,PhoneBackup.validate("synthetic_backup",backup).getJSONObject("tables").toString());
 }
 @Test public void existingRepeatedBillNumbersDoNotPermitAnotherDuplicate()throws Exception{
  JSONObject before=workspace();for(String id:new String[]{"BILL-A","BILL-B"}){JSONArray bill=new JSONArray();for(int i=0;i<14;i++)bill.put("");bill.put(0,id).put(1,"1").put(3,"Synthetic").put(4,50).put(10,50);before.getJSONArray("Bills").put(bill);}
  JSONObject after=LocalRecordJournal.copy(before);after.getJSONArray("InvoiceData").put(invoice("NEW","Safe"));LocalRecordJournal.validateTransition(before,after);
  JSONArray added=new JSONArray(before.getJSONArray("Bills").getJSONArray(1).toString()).put(0,"BILL-C");after.getJSONArray("Bills").put(added);try{LocalRecordJournal.validateTransition(before,after);fail("New duplicate bill allowed");}catch(IllegalStateException expected){assertTrue(expected.getMessage().contains("same bill number"));}
 }

 @Test public void reviewedBackupRestoreCanRetainRepeatedHistoricalInvoices()throws Exception{
  JSONObject w=workspace();JSONArray tables=new JSONArray();for(String table:LocalRecordJournal.TABLES)tables.put(new JSONObject().put("table",table).put("rows",w.getJSONArray(table)).put("revision",1));
  JSONObject journal=LocalRecordJournal.initial(new JSONObject().put("tables",tables));JSONArray before=w.getJSONArray("InvoiceData"),after=new JSONArray(before.toString()).put(invoice("73","Historical first")).put(invoice("73","Historical second"));
  JSONObject request=new JSONObject().put("activity",new JSONObject().put("action","restorePhoneBackup")).put("changes",new JSONArray().put(new JSONObject().put("table","InvoiceData").put("revision",1).put("beforeRows",before).put("rows",after)));
  JSONObject saved=LocalRecordJournal.enqueue(journal,request);assertEquals(3,saved.getJSONObject("local").getJSONArray("InvoiceData").length());assertEquals(1,saved.getJSONArray("pending").length());
  request.getJSONObject("activity").put("action","createInvoice");try{LocalRecordJournal.enqueue(journal,request);fail("Ordinary creation bypassed duplicate protection");}catch(IllegalStateException expected){assertTrue(expected.getMessage().contains("already exists"));}
 }

}
