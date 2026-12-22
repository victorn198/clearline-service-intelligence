import {expect,test} from '@playwright/test'

for(const width of [390,1440]){
  test(`explore a complaint group without a pointer at ${width}px`,async({page})=>{
    test.setTimeout(120_000)
    await page.setViewportSize({width,height:900});await page.goto('/')
    const panel=page.locator('.breakdown-panel'),path=panel.locator('.drillbar > span'),table=panel.locator('details')
    await expect(path).toHaveText('Path: Product',{timeout:90_000})
    for(const depth of ['Issue','Company']){
      const control=table.locator('summary')
      await control.focus();await page.keyboard.press('Enter')
      const button=table.getByRole('button').first(),name=await button.innerText()
      await page.keyboard.press('Tab');await expect(button).toBeFocused();await page.keyboard.press('Enter')
      await expect(path).toContainText(name);await expect(path).toContainText(depth)
      await expect(path).toBeFocused()
    }
    await expect(panel).toContainText('Deepest level')
    await table.locator('summary').focus();await page.keyboard.press('Enter')
    await expect(table.locator('tbody tr').first()).toBeVisible()
    await expect(table.getByRole('button')).toHaveCount(0)
    await panel.getByRole('button',{name:'Drill up'}).focus();await page.keyboard.press('Enter')
    await expect(path).toContainText('Issue')
    await panel.getByRole('button',{name:'Reset',exact:true}).focus();await page.keyboard.press('Enter')
    await expect(path).toHaveText('Path: Product')
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy()
  })
}

test('dashboard section search filters destinations, clears misses, and opens the only result by keyboard',async({page})=>{
  await page.setViewportSize({width:1440,height:900});await page.goto('/')
  const search=page.getByRole('searchbox'),nav=page.getByRole('navigation',{name:'Dashboard sections'})
  await expect(nav.getByRole('button')).toHaveCount(7)
  await search.fill('unfindablesection');await expect(nav.getByRole('status')).toContainText('No matching section')
  await search.press('Escape');await expect(nav.getByRole('button')).toHaveCount(7)
  await search.fill('confianca');await expect(nav.getByRole('button')).toHaveCount(1)
  await search.press('Enter');await expect(page).toHaveURL(/view=trust/)
  // Accent-insensitive matching should work across both UI languages.
  await expect(nav.getByRole('button',{name:'Data Trust'})).toHaveAttribute('aria-current','page')
  await expect(search).toHaveValue('')
})

test('a failed manifest can be retried without stale KPIs',async({page})=>{
  test.setTimeout(120_000)
  await page.route('**/data/dashboard.json',r=>r.fulfill({status:503,body:'unavailable'}))
  await page.goto('/');await expect(page.getByRole('alert')).toContainText('could not be loaded')
  await expect(page.locator('.metric-card')).toHaveCount(0)
  await page.unroute('**/data/dashboard.json');await page.getByRole('button',{name:'Try again'}).click()
  await expect(page.locator('.decision-strip')).toBeVisible({timeout:90_000})
})

test('a failed scoped query can recover without publishing old evidence',async({page})=>{
  test.setTimeout(140_000)
  // Direct to a non-default operational view: always requires an actual query.
  await page.route('**/data/complaints-browser.bin',r=>r.abort())
  await page.goto('/?view=response&lang=pt')
  await expect(page.getByRole('alert')).toContainText('Não foi possível recalcular',{timeout:90_000})
  await expect(page.locator('.metric-card')).toHaveCount(0)
  await expect(page.getByRole('button',{name:'Exportar evidências'})).toBeDisabled()
  await page.unroute('**/data/complaints-browser.bin')
  await page.getByRole('button',{name:'Tentar novamente'}).click()
  await expect(page.locator('.decision-strip')).toBeVisible({timeout:90_000})
})
