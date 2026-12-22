// Build boundary: public/ contains an archival file; copying the directory would republish it.
import { createHash } from 'node:crypto'
import { lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync, realpathSync, existsSync } from 'node:fs'
import { join, resolve, sep } from 'node:path'

export const DATA_FILES = Object.freeze(['dashboard.json','mart_complaints.parquet','mart_response_performance.parquet','topic_audit.json','semantic-examples.json','complaints-browser.bin','snapshot_provenance.json','operational-index.json'])
const FIXTURE_DIGEST = '7964e579e0e2261eba7514d868003bd3a63ac2ab8d615ea10c2c490c20bb18eb'
const MAX_BYTES = 25 * 1024 * 1024
const topics = ['identity','reporting','payments','collection','access','other']
const sensitive = new Set(['narrative','narrativeexcerpt','consumercomplaintnarrative','complaintid','sourceurlrecord','consumername','zipcode','consumerzip','email','consumeremail','phone','address','excerpt','narrativetext'])
function checkedFile(path) {
  const stat = lstatSync(path)
  if (!stat.isFile() || !stat.size || stat.size > MAX_BYTES) throw new Error('Missing, linked, empty or oversized publication input')
  return readFileSync(path)
}
function inspectFields(value) {
  if (!value || typeof value !== 'object') return
  for (const [key, child] of Object.entries(value)) {
    if (sensitive.has(key.toLowerCase().replace(/[^a-z0-9]/g,''))) throw new Error('Record-level/private field in public operational JSON')
    inspectFields(child)
  }
}
export function makeExamples(raw) {
  const digest = createHash('sha256').update(raw).digest('hex')
  if (digest !== FIXTURE_DIGEST) throw new Error('Synthetic fixture changed; review authored cases before updating the pin')
  const fixture = JSON.parse(raw)
  if (!fixture.kind.startsWith('SYNTHETIC') || fixture.cases.length !== 12 || !fixture.cases.every((r,i) =>
    r.id === 'synthetic-' + String(i+1).padStart(2,'0') && topics.includes(r.expected) && typeof r.narrative === 'string'
    && Object.keys(r).sort().join() === 'expected,id,narrative')) throw new Error('Invalid authored cases')
  return { meta: {kind:'synthetic',version:'clearline-examples-v1-'+digest.slice(0,16),sampleSize:fixture.cases.length,source:'ClearLine authored synthetic exercises',sourceSha256:digest,selection:'Two authored examples per topic; model inputs do not contain expected labels.'},
    rows: fixture.cases.map(({id,narrative},i) => ({id,narrative,product:i%2===0?'A':'B'})) }
}
export function stageData(root, outputDir) {
  const input = resolve(root,'public/data'), out = resolve(outputDir)
  if (out === input || out.startsWith(input + sep) || (existsSync(out) && (lstatSync(out).isSymbolicLink() || realpathSync(out) === realpathSync(input)))) throw new Error('Staging must not modify source data')
  // Fail before writing anything if any artifact is incomplete or violates the policy.
  const staged = DATA_FILES.map(name => {
    if (name === 'semantic-examples.json') {
      return [name, JSON.stringify(makeExamples(checkedFile(join(root,'tests/fixtures/semantic-synthetic.json'))))+'\n']
    }
    const bytes = checkedFile(join(input,name))
    if (name.endsWith('.json')) inspectFields(JSON.parse(bytes))
    return [name,bytes]
  })
  mkdirSync(out,{recursive:true})
  if (readdirSync(out,{withFileTypes:true}).some(f=>!DATA_FILES.includes(f.name)||!f.isFile())) throw new Error('Unexpected existing files in data staging; use a clean output directory')
  for (const [name,bytes] of staged) writeFileSync(join(out,name),bytes)
  return [...DATA_FILES]
}
