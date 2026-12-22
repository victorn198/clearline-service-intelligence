import { expect, test } from '@playwright/test'

// The previous public demo counted non-monetary relief too. Compare the card a
// visitor sees with the exact independent release counts, not another UI label.
test('published relief card uses monetary-only closures in default and historical scopes', async ({ page }) => {
  await page.goto('/?view=service&lang=en')
  const card = (name: string) => page.locator('article.metric-card')
    .filter({ has: page.getByText(name, { exact: true }) }).locator('strong')
  const cases = [
    { scope: '3 days', complaints: 34010, monetary: 233, late: 148 },
    { scope: 'History', complaints: 74076, monetary: 541, late: 320 },
  ]
  for (const c of cases) {
    if (c.scope === 'History') await page.getByRole('button', { name: 'History', exact: true }).click()
    await expect(card('Complaints received')).toHaveText(c.complaints.toLocaleString('en-US'))
    await expect(page.locator('.decision-strip')).toContainText(c.late + ' responses')
    const expected = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 1 }).format(c.monetary / c.complaints)
    await expect(card('Monetary relief share')).toHaveText(expected)
    console.log('ClearLine visible release card:', c.scope, await card('Complaints received').innerText(), await card('Monetary relief share').innerText())
  }
})

test('synthetic correction is applied to the chosen exercise, survives reload, then clears', async ({ page }) => {
  await page.goto('/?view=semantic&lang=en')
  const review = page.getByRole('region', { name: 'Synthetic example and human review' })
  await expect(review.getByRole('heading')).toContainText('synthetic-01')
  const choose = review.getByLabel('Human correction'), apply = review.getByRole('button', { name: 'Apply correction' })
  await choose.selectOption('identity')
  await expect(apply).toBeEnabled()
  await apply.click()
  await expect(review.getByRole('status')).toContainText('Human correction applied: Identity & fraud')
  await page.reload()
  await expect(review.getByRole('heading')).toContainText('synthetic-01')
  await expect(review.getByRole('status')).toContainText('Human correction applied: Identity & fraud')
  const undo = review.getByRole('button', { name: 'Undo correction' })
  await undo.click()
  await expect(undo).toBeDisabled()
  await expect(review.getByRole('status')).toHaveCount(0)
})
