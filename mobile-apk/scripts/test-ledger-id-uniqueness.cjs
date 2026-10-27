const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const RealDate=Date,instant=RealDate.parse('2026-10-27T05:30:00Z');
class FixedDate extends RealDate{constructor(...args){super(...(args.length?args:[instant]));}static now(){return instant;}}
const math=Object.create(Math);math.random=()=>.25;let sequence=0;
const c={structuredClone,console,Date:FixedDate,Math:math,crypto:{randomUUID:()=>`00000000-0000-4000-8000-${String(++sequence).padStart(12,'0')}`}};
vm.createContext(c);vm.runInContext(fs.readFileSync('mobile-apk/app/src/main/assets/firestore-engine.js','utf8'),c);
const fixture=JSON.parse(fs.readFileSync('mobile-apk/scripts/fixtures/records.json','utf8'));
const state=Object.fromEntries(Object.entries(fixture).map(([name,rows])=>[name,name==='Settings'?[]:[rows[0]]]));
function run(method,...args){const result=c.LedgerFirestoreEngine.run(method,args,state);for(const change of result.changes)state[change.table]=structuredClone(change.rows);return result.result;}
run('saveLedgerCustomer',{name:'Unique synthetic',partyType:'Customer'});
const ids=[];for(let i=0;i<64;i++)ids.push(run('saveLedgerEntry',{customer:'Unique synthetic',kind:'gave',amount:1,date:'2026-10-27',reference:'Stress '+i}).entryId);
assert.equal(new Set(ids).size,64,'Same clock and legacy random suffix cannot collapse separate entries');assert.ok(ids.every(id=>id.startsWith('LED-')),'Existing Ledger ID prefix is retained');
const original=state.Ledger.slice(1).map(r=>({id:r[0],amount:r[4]}));
run('updateLedgerEntry',{entryId:ids[31],customer:'Unique synthetic',kind:'gave',amount:9,date:'2026-10-27'});
assert.equal(state.Ledger.find(r=>r[0]===ids[31])[4],9);assert.equal(state.Ledger.filter((r,i)=>i&&r[4]===9).length,1);
run('deleteLedgerEntry',ids[31]);assert.equal(state.Ledger.length,64);assert.equal(state.Ledger.filter(r=>r[0]===ids[31]).length,0);
assert.deepEqual(state.Ledger.slice(1).map(r=>({id:r[0],amount:r[4]})),original.filter(r=>r.id!==ids[31]));
assert.equal(run('getLedger',{customer:'Unique synthetic'}).summary.closingBalance,63);
console.log('PASS 64 entries with frozen clock/random keep distinct IDs; editing/deleting one preserves every other row and balance');
