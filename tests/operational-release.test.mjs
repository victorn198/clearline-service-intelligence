import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { runMartQuery } from '../src/martQuery.ts'

// Acceptance examples for the reviewed Jan 1–7, 2025 CFPB release (not a
// validator for arbitrary user CSVs). Expected counts are from independent
// aggregation of the complaint Parquet, not a golden copy of browser output.
// tools/build_operational_index.py --check separately verifies every row.
test('six operational pages agree with the reviewed Parquet release',async t=>{
  const db = new DatabaseSync(':memory:')
  t.after(()=>db.close())
  db.deserialize(gunzipSync(readFileSync(new URL('../public/data/complaints-browser.bin',import.meta.url))))
  db.exec('PRAGMA temp_store=MEMORY; PRAGMA query_only=ON')
  const con={query:async sql=>{const rows=db.prepare(sql).all();return {get:i=>rows[i],toArray:()=>rows}}}
  const pages=['service','issues','response','narratives','context','trust']
  // Per-page leading group counts use product, issue, outcome, published
  // narrative topic, state, and product respectively. They test breakdown
  // semantics independently of the headline cards.
  const scopes=[
    {period:'all',country:'',n:74076,issues:80,narr:20330,mon:541,late:320,states:57,
     pairs:1563,large:103,covered:69351,hhi:695.8290897169543,days:[5453,12964,14121,7528,5757,13460,14793],
     leaders:[64786,36624,38886,7509,10866,64786]},
    {period:'3',country:'CA',n:3079,issues:55,narr:908,mon:39,late:9,states:1,
     pairs:234,large:3,covered:2560,hhi:10000,days:[465,1279,1335],
     leaders:[2679,1551,1637,349,3079,2679]},
  ]
  for (const s of scopes){
    const results=await Promise.all(pages.map(page=>runMartQuery(con,{channel:'',device:'',country:s.country,period:s.period},page)))
    const [service,issues,response,narratives,context,trust]=results
    for (const [i,r] of results.entries()){
      assert.equal(r.current.complaints??r.current.rows,s.n,pages[i])
      assert.equal(r.breakdown[0].value,s.leaders[i],pages[i])
      assert.equal(r.context.comparisonAvailable,s.period!=='all')
      assert.ok(r.detail.length>0&&r.detail.length<=25,pages[i])
      if(s.period==='all') assert.deepEqual(r.previous,{})
    }
    if(s.period==='3'){
      assert.equal(service.context.currentStart,'2025-01-05'); assert.equal(service.context.currentEnd,'2025-01-07')
      assert.equal(response.previous.complaints,3132); assert.equal(response.previous.untimely,12)
      assert.ok(Math.abs(response.previous.relief-34/3132)<1e-12)
      assert.equal(narratives.previous.narrative_count,885)
    }
    assert.deepEqual(service.trend.map(x=>x.value),s.days)
    assert.equal(issues.current.issues,s.issues)
    assert.equal(response.current.timely_known,s.n); assert.equal(response.current.untimely,s.late)
    assert.ok(Math.abs(response.current.relief-s.mon/s.n)<1e-12)
    assert.equal(narratives.current.narrative_count,s.narr)
    assert.equal(narratives.trend.reduce((n,r)=>n+r.value,0),s.narr)
    assert.equal(context.current.states,s.states)
    assert.ok(Math.abs(context.current.group_hhi-s.hhi)<1e-8)
    assert.deepEqual([context.current.company_product_pairs,context.current.sample_pairs_25,context.current.sample_rows_25],[s.pairs,s.large,s.covered])
    assert.deepEqual(trust.detail.map(r=>r.status),['Passed','Passed','Passed','Passed'])
  }
})
