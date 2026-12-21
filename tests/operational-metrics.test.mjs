import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { DatabaseSync } from 'node:sqlite'
import { runMartQuery } from '../src/martQuery.ts'

const filters = {channel:'', device:'', country:'', period:'all'}
function fixture(t, rows) {
  const db = new DatabaseSync(':memory:')
  t.after(()=>db.close())
  db.exec('CREATE TABLE complaints (received_date TEXT,product TEXT,company TEXT,state TEXT,issue TEXT,topic TEXT,company_response TEXT,timely INTEGER,has_narrative INTEGER,monetary_relief INTEGER,key_complete INTEGER,source_id_unique INTEGER)')
  const add=db.prepare('INSERT INTO complaints VALUES (?,?,?,?,?,?,?,?,?,?,?,?)')
  for(const row of rows) add.run(...Object.values({date:'2025-01-07',product:'Product',company:'Company',state:'A',issue:'Issue',topic:'Topic',response:'Closed with explanation',timely:1,narr:0,relief:0,complete:1,unique:1,...row}))
  return {query: async sql=>{const items=db.prepare(sql).all();return {get:i=>items[i],toArray:()=>items}}}
}

test('separate exact late count, known-flag rate and all-complaint monetary outcome denominator',async t=>{
  const con=fixture(t,[{timely:1,relief:1,response:'Closed with monetary relief'},{timely:0,response:'Closed with non-monetary relief'},{timely:null,response:null}])
  for (const page of ['response','service']) {
    const {current,previous,context}=await runMartQuery(con,filters,page)
    assert.deepEqual([current.untimely,current.timely_known,current.timely_unknown],[1,2,1])
    assert.equal(current.timely,.5);assert.equal(current.relief,1/3);assert.deepEqual(previous,{})
    assert.equal(context.comparisonAvailable,false)
    const empty=await runMartQuery(con,{...filters,channel:'No matching product'},page)
    assert.equal(empty.current.complaints,0);assert.equal(empty.current.relief,undefined);assert.equal(empty.current.timely,undefined)
    const unknown=await runMartQuery(fixture(t,[{timely:null},{timely:9,relief:null}]),filters,page)
    assert.equal(unknown.current.timely,undefined);assert.equal(unknown.current.timely_unknown,2)
    assert.equal(unknown.current.untimely,0);assert.equal(unknown.current.relief,0)
  }
})

test('whole-population HHI precedes limit; true company-product coverage checks exact threshold',async t=>{
  // 26 equal-sized state groups: HHI = 10,000/26; a 12-bar fragment cannot certify it.
  const rows=Array.from({length:78},(_,i)=>({state:'S'+i%26,product:i<24?'A':i<49?'B':'C'}))
  const {current,breakdown}=await runMartQuery(fixture(t,rows),filters,'context')
  assert.equal(breakdown.length,12);assert.ok(Math.abs(current.group_hhi-10000/26)<1e-9)
  assert.equal(current.company_product_pairs,3);assert.equal(current.sample_pairs_25,2)
  assert.equal(current.sample_rows_25,54);assert.equal(current.sample_pairs_50,0)
})

test('topic bars are based only on available narratives, with an explicit empty denominator',async t=>{
  const con=fixture(t,[{topic:'A',narr:0},{topic:'A',narr:0},{topic:'B',narr:1},{topic:'C',narr:1}])
  const res=await runMartQuery(con,filters,'narratives')
  assert.equal(res.current.narrative_count,2);assert.equal(res.current.topics,2)
  assert.deepEqual(res.breakdown.map(x=>x.name),['B','C']);assert.equal(res.context.topShare,.5);assert.equal(res.current.group_hhi,5000)
  const no=await runMartQuery(fixture(t,[{narr:0}]),filters,'narratives')
  assert.equal(no.current.narrative_count,0);assert.equal(no.current.group_hhi,undefined);assert.deepEqual(no.breakdown,[])
})

test('previous is a distinct equally long period; flags with unknown status require review',async t=>{
  const con=fixture(t,[{date:'2025-01-01'}, {date:'2025-01-02',timely:0},
      {date:'2025-01-05',timely:null}, {date:'2025-01-06'}, {date:'2025-01-07',relief:1}])
  const r=await runMartQuery(con,{...filters,period:'3'},'service')
  assert.equal(r.current.complaints,3); assert.equal(r.current.untimely,0);assert.equal(r.previous.complaints,1);assert.equal(r.previous.untimely,1)
  const tr=await runMartQuery(con,filters,'trust')
  assert.equal(tr.detail.find(a=>a.check_name==='Timeliness availability').status,'Review')
})

test('an immutable connection scans its date bounds once; a new snapshot gets its own range',async t=>{
 const measured=rows=>{
   const raw=fixture(t,rows);let scans=0
   return {con:{query:async sql=>{if(sql.includes('min(received_date)'))scans++;return raw.query(sql)}},count:()=>scans}
 }
 const a=measured([{date:'2025-01-01'}]),b=measured([{date:'2025-03-31'}])
 const [first,same,other]=await Promise.all([runMartQuery(a.con,filters,'service'),runMartQuery(a.con,filters,'context'),runMartQuery(b.con,filters,'trust')])
 assert.equal(a.count(),1);assert.equal(b.count(),1)
 assert.equal(first.context.currentStart,'2025-01-01');assert.equal(same.context.currentEnd,'2025-01-01')
 assert.equal(other.context.currentEnd,'2025-03-31')
})

test('a failed bounds read does not poison a subsequent request',async t=>{
 const raw=fixture(t,[{date:'2025-01-02'}]);let fail=true
 const con={query:async sql=>{if(fail){fail=false;throw new Error('read failed')}return raw.query(sql)}}
 await assert.rejects(()=>runMartQuery(con,filters,'service'),/read failed/)
 const r=await runMartQuery(con,filters,'service')
 assert.equal(r.current.complaints,1); assert.equal(r.context.currentStart,'2025-01-02')
})
