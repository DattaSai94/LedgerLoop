package com.svstraders.mobileinvoice;
import org.junit.Test;
import static org.junit.Assert.*;
import org.json.*;
public class LocalRecordJournalTest {
 private JSONArray ledger(String... ids)throws Exception{JSONArray rows=new JSONArray().put(new JSONArray().put("ID").put("Date").put("Customer"));for(String id:ids)rows.put(new JSONArray().put(id).put("2026-10-30").put("Synthetic").put("").put(10).put(0));return rows;}
 @Test public void mergesIndependentPhoneAndCloudEntriesWithoutLoss()throws Exception{JSONObject patch=LocalRecordJournal.patch("Ledger",ledger("A"),ledger("A","PHONE"));JSONArray merged=LocalRecordJournal.apply(ledger("A","OTHER_DEVICE"),patch);assertEquals(4,merged.length());assertTrue(merged.toString().contains("PHONE"));assertTrue(merged.toString().contains("OTHER_DEVICE"));}
 @Test public void lostAcknowledgementDoesNotDuplicateMoney()throws Exception{JSONObject patch=LocalRecordJournal.patch("Ledger",ledger("A"),ledger("A","PHONE"));JSONArray applied=LocalRecordJournal.apply(ledger("A"),patch);assertEquals(applied.toString(),LocalRecordJournal.apply(applied,patch).toString());}
 @Test public void conflictingEditKeepsCloudVersionAndOriginalPatch()throws Exception{JSONArray base=ledger("A"),phone=ledger("A"),cloud=ledger("A");phone.getJSONArray(1).put(4,20);cloud.getJSONArray(1).put(4,30);JSONObject patch=LocalRecordJournal.patch("Ledger",base,phone);String before=cloud.toString();try{LocalRecordJournal.apply(cloud,patch);fail("Conflict was overwritten");}catch(IllegalStateException expected){assertTrue(expected.getMessage().contains("review"));}assertEquals(before,cloud.toString());assertEquals(20,patch.getJSONArray("edits").getJSONObject(0).getJSONArray("after").getInt(4));}
 @Test public void firstLocalEntryRetainsHeaderFromEmptyCloudTable()throws Exception{JSONArray phone=ledger("PHONE");JSONObject patch=LocalRecordJournal.patch("Ledger",ledger(),phone);JSONArray merged=LocalRecordJournal.apply(new JSONArray(),patch);assertEquals(2,merged.length());assertEquals("ID",merged.getJSONArray(0).getString(0));assertEquals("PHONE",merged.getJSONArray(1).getString(0));}
 @Test public void separateInvoiceTypesAndNumericCellFormatsKeepIdentity()throws Exception{assertEquals(LocalRecordJournal.canonical(new JSONArray("[1,2.0]")),LocalRecordJournal.canonical(new JSONArray("[1.0,2]")));JSONArray first=new JSONArray().put(73);while(first.length()<17)first.put("");first.put(16,"Tax Invoice");JSONArray second=new JSONArray(first.toString());second.put(16,"Bill of Supply");assertNotEquals(LocalRecordJournal.key("InvoiceData",first),LocalRecordJournal.key("InvoiceData",second));}
 @Test public void deletionRetryIsIdempotentAndForeignEditBlocksDelete()throws Exception{JSONObject deletion=LocalRecordJournal.patch("Ledger",ledger("A"),ledger());assertEquals(1,LocalRecordJournal.apply(ledger(),deletion).length());JSONArray changed=ledger("A");changed.getJSONArray(1).put(4,99);try{LocalRecordJournal.apply(changed,deletion);fail("Changed row deleted");}catch(IllegalStateException expected){assertEquals(2,changed.length());}}
 @Test public void duplicateLegacyIdentitiesAreNeverSilentlyCollapsed()throws Exception{try{LocalRecordJournal.index("Ledger",ledger("A","A"));fail("Duplicate collapsed");}catch(IllegalStateException expected){assertTrue(expected.getMessage().contains("Duplicate"));}}
 @Test public void relocatedBillAllocationColumnIsValidatedByJournal()throws Exception{
  JSONArray beforeLedger=new JSONArray().put(new JSONArray().put("Entry ID").put("Date").put("Customer").put("Description").put("Debit").put("Credit").put("Invoice No.").put("Created At").put("Reference").put("Picture URL").put("").put("Legacy Col").put("Allocated Bill ID"))
   .put(new JSONArray().put("BILL-80").put("2026-11-21").put("Sri Abhirami Paper Stores").put("Bill 80").put(12598).put(0).put("80").put("").put("Bill").put("").put("").put("Keep"));
  JSONArray afterLedger=new JSONArray(beforeLedger.toString())
   .put(new JSONArray().put("PAY-80").put("2026-11-21").put("Sri Abhirami Paper Stores").put("You got").put(0).put(12598).put("80").put("").put("Bank transfer").put("").put("").put("").put("BILL-80"));
  JSONArray bills=new JSONArray().put(new JSONArray().put("Bill ID").put("Bill No.").put("Date").put("Name").put("Amount")).put(new JSONArray().put("BILL-80").put("80").put("2026-11-21").put("Sri Abhirami Paper Stores").put(12598));
  JSONObject before=new JSONObject().put("Ledger",beforeLedger).put("Bills",bills);
  JSONObject after=new JSONObject().put("Ledger",afterLedger).put("Bills",bills);
  LocalRecordJournal.validateTransition(before,after);
  afterLedger.getJSONArray(2).put(5,12600);
  try{LocalRecordJournal.validateTransition(before,after);fail("Overpayment was not rejected");}catch(IllegalStateException expected){assertTrue(expected.getMessage().contains("exceed"));}
 }
 @Test public void mergeLedgerOnlyPreservesPendingNonLedgerOpsAndSyncsLedger()throws Exception{
  JSONArray partiesHeader=new JSONArray().put(new JSONArray().put("Name"));
  JSONArray billsHeader=new JSONArray().put(new JSONArray().put("Bill ID").put("Bill No.").put("Date").put("Name").put("Amount"));
  JSONArray emptyHeader=new JSONArray().put(new JSONArray().put("ID"));
  JSONObject initRead=new JSONObject().put("tables",new JSONArray()
   .put(new JSONObject().put("table","InvoiceData").put("revision",1).put("rows",emptyHeader))
   .put(new JSONObject().put("table","Customers").put("revision",1).put("rows",emptyHeader))
   .put(new JSONObject().put("table","Ledger").put("revision",1).put("rows",ledger("L-1")))
   .put(new JSONObject().put("table","Ledger Parties").put("revision",1).put("rows",partiesHeader))
   .put(new JSONObject().put("table","Bills").put("revision",1).put("rows",billsHeader))
   .put(new JSONObject().put("table","Settings").put("revision",1).put("rows",new JSONArray())));
  JSONObject j=LocalRecordJournal.initial(initRead);
  JSONArray nextBills=new JSONArray(billsHeader.toString()).put(new JSONArray().put("BILL-1").put("1").put("2026-12-05").put("Customer A").put(500));
  j=LocalRecordJournal.enqueue(j,new JSONObject().put("operationId","op-bill").put("activity",new JSONObject().put("action","saveBill")).put("changes",new JSONArray().put(new JSONObject().put("table","Bills").put("revision",1).put("rows",nextBills))));
  JSONArray nextLedger=new JSONArray(ledger("L-1","L-LOCAL").toString());
  j=LocalRecordJournal.enqueue(j,new JSONObject().put("operationId","op-ledger").put("activity",new JSONObject().put("action","saveLedgerEntry")).put("changes",new JSONArray().put(new JSONObject().put("table","Ledger").put("revision",1).put("rows",nextLedger))));
  assertFalse(LocalRecordJournal.isLedgerOnlyOp(j.getJSONArray("pending").getJSONObject(0)));
  assertTrue(LocalRecordJournal.isLedgerOnlyOp(j.getJSONArray("pending").getJSONObject(1)));
  JSONObject freshLedger=new JSONObject().put("tables",new JSONArray()
   .put(new JSONObject().put("table","Ledger").put("revision",2).put("rows",ledger("L-1","L-REMOTE","L-LOCAL")))
   .put(new JSONObject().put("table","Ledger Parties").put("revision",1).put("rows",partiesHeader)));
  JSONObject merged=LocalRecordJournal.mergeLedgerOnly(j,freshLedger,"op-ledger");
  assertEquals(1,merged.getJSONArray("pending").length());
  assertEquals("op-bill",merged.getJSONArray("pending").getJSONObject(0).getString("id"));
  assertEquals(2,merged.getJSONObject("local").getJSONArray("Bills").length());
  assertTrue(merged.getJSONObject("local").getJSONArray("Ledger").toString().contains("L-REMOTE"));
  assertTrue(merged.getJSONObject("local").getJSONArray("Ledger").toString().contains("L-LOCAL"));
  assertEquals(1,merged.getJSONObject("cloudRevisions").getLong("Bills"));
  assertEquals(2,merged.getJSONObject("cloudRevisions").getLong("Ledger"));
 }
 @Test public void mergeLedgerCustomersPatchesKeepOtherDeviceEntriesAndValidateLinks()throws Exception{
  JSONArray partiesHeader=new JSONArray().put(new JSONArray().put("Party Name").put("Mobile"));
  JSONArray partiesBefore=new JSONArray(partiesHeader.toString())
   .put(new JSONArray().put("Dup Party").put("9111111111"))
   .put(new JSONArray().put("Keep Party").put("9222222222"));
  JSONArray billsHeader=new JSONArray().put(new JSONArray().put("Bill ID").put("Bill No.").put("Date").put("Name").put("Amount"));
  JSONArray ledgerHeader=new JSONArray().put(new JSONArray().put("Entry ID").put("Date").put("Customer").put("Description").put("Debit").put("Credit").put("Invoice No.").put("Created At").put("Reference").put("Picture URL").put("Pictures").put("Allocated Bill ID"));
  JSONArray ledgerBefore=new JSONArray(ledgerHeader.toString())
   .put(new JSONArray().put("BILL-L1").put("2026-12-01").put("Dup Party").put("Bill 1").put(500).put(0).put("1").put("").put("Bill").put("").put("").put(""))
   .put(new JSONArray().put("PAY-L1").put("2026-12-02").put("Dup Party").put("You got").put(0).put(200).put("1").put("").put("UPI").put("").put("").put("BILL-L1"))
   .put(new JSONArray().put("L-KEEP").put("2026-12-02").put("Keep Party").put("Existing").put(100).put(0).put("").put("").put("Cash").put("").put("").put(""));
  JSONArray billsBefore=new JSONArray(billsHeader.toString()).put(new JSONArray().put("BILL-L1").put("1").put("2026-12-01").put("Dup Party").put(500));
  JSONArray partiesAfter=new JSONArray(partiesHeader.toString()).put(new JSONArray().put("Keep Party").put("9222222222"));
  JSONArray ledgerAfter=new JSONArray(ledgerBefore.toString());
  ledgerAfter.getJSONArray(1).put(2,"Keep Party");
  ledgerAfter.getJSONArray(2).put(2,"Keep Party");
  JSONArray billsAfter=new JSONArray(billsHeader.toString()).put(new JSONArray().put("BILL-L1").put("1").put("2026-12-01").put("Keep Party").put(500));
  JSONObject cloudPartiesPatch=LocalRecordJournal.patch("Ledger Parties",partiesBefore,partiesAfter);
  JSONObject cloudLedgerPatch=LocalRecordJournal.patch("Ledger",ledgerBefore,ledgerAfter);
  JSONObject cloudBillsPatch=LocalRecordJournal.patch("Bills",billsBefore,billsAfter);
  // Concurrent entry on another device under Keep Party must survive merge cleanly.
  JSONArray otherDeviceLedger=new JSONArray(ledgerBefore.toString()).put(new JSONArray().put("L-OTHER").put("2026-12-03").put("Keep Party").put("Other phone").put(300).put(0).put("").put("").put("Cash").put("").put("").put(""));
  JSONArray mergedParties=LocalRecordJournal.apply(partiesBefore,cloudPartiesPatch);
  JSONArray mergedLedger=LocalRecordJournal.apply(otherDeviceLedger,cloudLedgerPatch);
  JSONArray mergedBills=LocalRecordJournal.apply(billsBefore,cloudBillsPatch);
  assertEquals(2,mergedParties.length());
  assertEquals(5,mergedLedger.length());
  assertTrue(mergedLedger.toString().contains("L-OTHER"));
  JSONObject after=new JSONObject().put("Ledger",mergedLedger).put("Bills",mergedBills);
  JSONObject before=new JSONObject().put("Ledger",otherDeviceLedger).put("Bills",billsBefore);
  LocalRecordJournal.validateTransition(before,after);
 }
 @Test public void multiBillFifoJsonAllocationIsValidatedByJournal()throws Exception{
  JSONArray ledgerBefore=new JSONArray().put(new JSONArray().put("Entry ID").put("Date").put("Customer").put("Description").put("Debit").put("Credit").put("Invoice No.").put("Created At").put("Reference").put("Picture URL").put("").put("Allocated Bill ID"))
   .put(new JSONArray().put("BILL-1").put("2026-11-01").put("FIFO Cust").put("Bill 1").put(1904).put(0).put("1").put("").put("Bill").put("").put("").put(""))
   .put(new JSONArray().put("BILL-2").put("2026-11-05").put("FIFO Cust").put("Bill 2").put(3246).put(0).put("2").put("").put("Bill").put("").put("").put(""));
  JSONArray bills=new JSONArray().put(new JSONArray().put("Bill ID").put("Bill No.").put("Date").put("Name").put("Amount"))
   .put(new JSONArray().put("BILL-1").put("1").put("2026-11-01").put("FIFO Cust").put(1904))
   .put(new JSONArray().put("BILL-2").put("2").put("2026-11-05").put("FIFO Cust").put(3246));
  String allocJson=new JSONArray().put(new JSONObject().put("billId","BILL-1").put("amount",1904)).put(new JSONObject().put("billId","BILL-2").put("amount",3096)).toString();
  JSONArray ledgerAfter=new JSONArray(ledgerBefore.toString()).put(new JSONArray().put("PAY-FIFO").put("2026-11-15").put("FIFO Cust").put("You got").put(0).put(5000).put("1, 2").put("").put("Cash").put("").put("").put(allocJson));
  LocalRecordJournal.validateTransition(new JSONObject().put("Ledger",ledgerBefore).put("Bills",bills),new JSONObject().put("Ledger",ledgerAfter).put("Bills",bills));
 }
 @Test public void recycledInvoiceAllowsReuseWhileActiveDuplicateIsBlocked()throws Exception{
  JSONArray header=new JSONArray().put("InvoiceNumber").put("Date").put("Client");
  while(header.length()<21)header.put("");
  header.put(16,"Document Type");header.put(19,"Recycle Bin");header.put(20,"Deleted At");
  JSONArray recycled=new JSONArray();for(int i=0;i<21;i++)recycled.put("");
  recycled.put(0,"BOS-0014");recycled.put(1,"2026-12-15");recycled.put(2,"Customer");recycled.put(16,"Bill of Supply");recycled.put(19,true);recycled.put(20,"2026-12-17");
  JSONArray active=new JSONArray(recycled.toString());active.put(19,false);active.put(20,"");
  JSONArray before=new JSONArray().put(header).put(recycled);
  JSONArray reused=new JSONArray().put(header).put(recycled).put(active);
  LocalRecordJournal.patch("InvoiceData",before,reused);
  JSONArray dupActive=new JSONArray().put(header).put(active).put(new JSONArray(active.toString()));
  try{LocalRecordJournal.patch("InvoiceData",new JSONArray().put(header).put(active),dupActive);fail("Duplicate active invoice allowed");}catch(IllegalStateException expected){assertTrue(expected.getMessage().contains("already exists"));}
 }
 private JSONObject op(String id,Object... patches)throws Exception{JSONArray list=new JSONArray();for(Object patch:patches)list.put(patch);return new JSONObject().put("id",id).put("patches",list);}
 private JSONArray bills(String... ids)throws Exception{JSONArray rows=new JSONArray().put(new JSONArray().put("Bill ID"));for(String id:ids)rows.put(new JSONArray().put(id));return rows;}
 @Test public void ledgerOnlySyncWaitsForEarlierChangesItDependsOn()throws Exception{
  JSONObject linkedBill=op("bill",LocalRecordJournal.patch("Bills",bills(),bills("BILL-1")),LocalRecordJournal.patch("Ledger",ledger(),ledger("BILL-1")));
  JSONObject billOnly=op("standalone",LocalRecordJournal.patch("Bills",bills(),bills("BILL-9")));
  JSONArray edited=ledger("BILL-1");edited.getJSONArray(1).put(3,"note");JSONObject sameEntry=op("same",LocalRecordJournal.patch("Ledger",ledger("BILL-1"),edited));
  JSONArray paid=ledger("PAY");paid.getJSONArray(1).put("BILL-1");JSONObject payment=op("payment",LocalRecordJournal.patch("Ledger",ledger(),paid));
  JSONObject independent=op("free",LocalRecordJournal.patch("Ledger",ledger(),ledger("OTHER")));
  assertNull(LocalRecordJournal.nextLedgerOnlyOp(new JSONArray().put(linkedBill).put(sameEntry).put(payment)));
  assertEquals("free",LocalRecordJournal.nextLedgerOnlyOp(new JSONArray().put(linkedBill).put(sameEntry).put(payment).put(independent)).getString("id"));
  assertEquals("free",LocalRecordJournal.nextLedgerOnlyOp(new JSONArray().put(billOnly).put(independent)).getString("id"));
 }
}
