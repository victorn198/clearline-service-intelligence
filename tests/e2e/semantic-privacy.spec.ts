import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'

test('authored lab works locally and never exports or sends visitor input', async ({page,context,baseURL})=>{
  const canary='RIVER-CANARY private visitor exercise'
  const origin=new URL(baseURL!).origin, remote:string[]=[], traffic:string[]=[]
  await context.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url())
    traffic.push(req.url()+' '+(req.postData()??''))
    if (['http:','https:'].includes(url.protocol)&&url.origin!==origin) {
      remote.push(url.origin);return route.abort('blockedbyclient')
    }
    return route.continue()
  })
  await page.goto('/?view=semantic&lang=en')
  await expect(page.getByText('12 fictional English examples')).toBeVisible()
  await expect(page.getByRole('button',{name:'JSON · 12'})).toBeEnabled()
  expect(traffic.some(t=>t.includes('semantic-examples.json'))).toBe(true)
  expect(traffic.some(t=>t.includes('narrative-lab.json'))).toBe(false)
  expect(remote).toEqual([])
  const sandbox=page.getByRole('region',{name:'Visitor text sandbox'})
  await sandbox.getByRole('textbox').fill(canary)
  await expect(sandbox.getByText('Visitor keyword baseline',{exact:false})).toBeVisible()
  expect(remote).toEqual([])
  const downloading=page.waitForEvent('download')
  await page.getByRole('button',{name:'JSON · 12'}).click()
  const file=await (await downloading).path()
  const exported=JSON.parse(await readFile(file!,'utf8'))
  expect(exported.dataset.kind).toBe('synthetic')
  expect(exported.rows).toHaveLength(12)
  expect(JSON.stringify(exported)).not.toContain(canary)
  expect(exported.rows.every((r:{example_id:string})=>/^synthetic-\d+$/.test(r.example_id))).toBe(true)
  await sandbox.getByRole('button',{name:'Analyse pasted text locally'}).click()
  await expect(page.getByRole('alert').filter({hasText:'Model failed to load or run'})).toBeVisible({timeout:60000})
  expect(remote.length).toBeGreaterThan(0)
  expect(traffic.every(t=>!t.includes(canary) && !t.includes('RIVER-CANARY'))).toBe(true)
  expect(await page.evaluate(()=>JSON.stringify(sessionStorage)+JSON.stringify(localStorage))).not.toContain(canary)
  await page.reload()
  await expect(page.getByRole('region',{name:'Visitor text sandbox'}).getByRole('textbox')).toHaveValue('')
})

// Optional offline model proof. Source weights are not committed or required by regular CI.
test('pinned model actually infers in browser WASM using cached official assets',async({page,context,baseURL})=>{
  const modelDir=process.env.CLEARLINE_TEST_MODEL_DIR
  test.skip(!modelDir,'Set CLEARLINE_TEST_MODEL_DIR to the local pinned revision after running evaluate:semantic')
  test.setTimeout(150000)
  const origin=new URL(baseURL!).origin, files=new Set(['config.json','tokenizer.json','tokenizer_config.json','onnx/model_quantized.onnx']), used=new Set<string>()
  const prefix='/Xenova/all-MiniLM-L6-v2/resolve/751bff37182d3f1213fa05d7196b954e230abad9/'
  await context.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url())
    if(url.origin===origin || ['blob:','data:'].includes(url.protocol))return route.continue()
    const file=url.pathname.startsWith(prefix)?url.pathname.slice(prefix.length):''
    if(url.hostname==='huggingface.co' && req.method()==='GET' && files.has(file)){
      used.add(file)
      return route.fulfill({path:modelDir+'/'+file,contentType:file.endsWith('.json')?'application/json':'application/octet-stream',headers:{'access-control-allow-origin':'*'}})
    }
    return route.abort('blockedbyclient')
  })
  await page.goto('/?view=semantic&lang=en')
  await page.getByRole('button',{name:'Analyse with model'}).click()
  await expect(page.getByText('Analysis complete.',{exact:true})).toBeVisible({timeout:120000})
  const downloading=page.waitForEvent('download')
  await page.getByRole('button',{name:'JSON · 12'}).click()
  const file=await (await downloading).path(), exported=JSON.parse(await readFile(file!,'utf8'))
  expect(used).toEqual(files)
  expect(exported.rows).toHaveLength(12)
  expect(exported.rows.every((r:{model_status:string;cosine_similarity:number})=>r.model_status==='computed'&&Number.isFinite(r.cosine_similarity))).toBe(true)
})
