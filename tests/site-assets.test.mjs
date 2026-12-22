import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,mkdirSync,copyFileSync,writeFileSync,readFileSync,readdirSync,rmSync,existsSync,symlinkSync,unlinkSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {DATA_FILES,stageData} from '../scripts/site-assets.mjs'
const fixture = resolve(import.meta.dirname,'fixtures/semantic-synthetic.json')
function setup(t) {
  const root=mkdtempSync(join(tmpdir(),'clearline-publish-'));t.after(()=>rmSync(root,{recursive:true,force:true}))
  const src=join(root,'public/data'),out=join(root,'dist/data'),fixtures=join(root,'tests/fixtures')
  mkdirSync(src,{recursive:true});mkdirSync(fixtures,{recursive:true})
  const input=join(fixtures,'semantic-synthetic.json');copyFileSync(fixture,input)
  for(const name of DATA_FILES.filter(n=>n!=='semantic-examples.json')) writeFileSync(join(src,name), name.endsWith('.json')?'{"narrative_count":4}':'test bytes')
  writeFileSync(join(src,'narrative-lab.json'),'historical-fixture-not-for-publication')
  return {root,src,out,input}
}
test('stages exactly eight audited assets; samples are exclusively curated authored exercises',t=>{
 const {root,src,out}=setup(t)
 writeFileSync(join(src,'semantic-examples.json'),'unreviewed surrogate')
 stageData(root,out)
 assert.deepEqual(readdirSync(out).sort(),[...DATA_FILES].sort())
 const result=JSON.parse(readFileSync(join(out,'semantic-examples.json')))
 assert.equal(result.meta.kind,'synthetic')
 assert.deepEqual(result.rows.map(r=>r.narrative),JSON.parse(readFileSync(fixture)).cases.map(r=>r.narrative))
 for(const row of result.rows) assert.deepEqual(Object.keys(row).sort(),['id','narrative','product'])
 assert.equal(result.rows.length,12)
 assert.ok(!existsSync(join(out,'narrative-lab.json')))
})
test('refuses a changed fixture, even if plausible',t=>{
 const {root,out,input}=setup(t)
 writeFileSync(input,readFileSync(input,'utf8').replace('synthetic-12','synthetic-13'))
 assert.throws(()=>stageData(root,out), /fixture changed/);assert.equal(existsSync(out),false)
})
test('rejects nested text and complaint identifiers before writing',t=>{
 const {root,out,src}=setup(t)
 for(const forbidden of ['narrative_excerpt','consumer_complaint_narrative','complaintId','email']){
  writeFileSync(join(src,'dashboard.json'),JSON.stringify({pages:[{rows:[{[forbidden]:'PRIVATE-CANARY'}]}]}))
  assert.throws(()=>stageData(root,out),/private field/);assert.equal(existsSync(out),false)
 }
})
test('does not stage partial sets, linked files, archives or stale output',t=>{
 const {root,out,src}=setup(t),mart=join(src,'mart_complaints.parquet')
 unlinkSync(mart);assert.throws(()=>stageData(root,out));assert.equal(existsSync(out),false)
 symlinkSync(join(src,'narrative-lab.json'),mart);assert.throws(()=>stageData(root,out),/linked/);unlinkSync(mart);writeFileSync(mart,'fixture')
 mkdirSync(out,{recursive:true});writeFileSync(join(out,'historical.json'),'stale')
 assert.throws(()=>stageData(root,out),/Unexpected existing/);assert.deepEqual(readdirSync(out),['historical.json'])
 assert.throws(()=>stageData(root,src),/must not modify/)
})
