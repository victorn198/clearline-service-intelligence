import {test,expect} from '@playwright/test'

test('history runs offline from one local index; 103 response groups have verified release bytes',async({page,context,baseURL})=>{
  const origin=new URL(baseURL!).origin,other:string[]=[],seen:string[]=[]
  await context.route('**/*',r=>{
    const url=new URL(r.request().url())
    if(['http:','https:'].includes(url.protocol)){
      if(url.origin!==origin){other.push(url.origin);return r.abort()}
      seen.push(url.pathname)
    }
    return r.continue()
  })
  await page.goto('/')
  await expect(page.locator('.decision-strip')).toContainText('148 responses')
  await page.locator('.period-options').getByRole('button',{name:'History'}).click()
  await expect(page.locator('.decision-strip')).toContainText('320 responses')
  await page.getByRole('button',{name:'Data Trust'}).click()
  await page.getByRole('button',{name:'Verify mart file'}).click()
  await expect(page.getByRole('button',{name:/103 rows in the mart; file matches/})).toBeVisible()
  expect(other).toEqual([])
  expect(seen.filter(path=>path.endsWith('/complaints-browser.bin'))).toHaveLength(1)
  expect(seen.some(path=>path.includes('narrative-lab')||path.includes('semantic-examples'))).toBe(false)
  const archive=await page.request.get('/data/narrative-lab.json')
  expect(archive.headers()['content-type']??'').not.toContain('application/json')
})

test('a stale browser index cannot produce plausible metrics; retry uses the verified release',async({page,context})=>{
  const pattern='**/data/operational-index.json'
  await context.route(pattern,async route=>{
    const response=await route.fetch(),index=await response.json()
    index.sha256='0'.repeat(64)
    await route.fulfill({json:index})
  })
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText('could not be recalculated')
  await expect(page.locator('.metric-card')).toHaveCount(0)
  await context.unroute(pattern)
  await page.getByRole('button',{name:'Try again'}).click()
  await expect(page.locator('.decision-strip')).toContainText('148 responses')
})
