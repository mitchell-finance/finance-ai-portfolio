import { expect, test, type Page } from '@playwright/test';

async function checkSavedTask(page: Page) {
  const rows = page.getByRole('table', { name: 'Saved follow-up tasks' }).getByRole('row');
  await expect(rows).toHaveCount(2); // Header and one saved task.
  const cells = rows.nth(1).getByRole('cell');
  await expect(cells.nth(0)).toHaveText('L12');
  await expect(cells.nth(1), 'saved task owner for L12').toHaveText('Alex Morgan');
  await expect(cells.nth(2)).toHaveText('Review contact history');
  await expect(cells.nth(3)).toHaveText('Open');
}

test('sales approval saves one task for the duty owner', async ({ page }) => {
  await page.goto('/#L12');
  await expect(page.getByRole('heading', { name: 'L12 · Follow-up overdue' })).toBeVisible();
  await expect(page.getByText(/Check the owner's contact history for L12/)).toBeVisible();
  await expect(page.getByText('09:12 · automated email · Marketing')).toBeVisible();
  await expect(page.getByText('No follow-up tasks.')).toBeVisible();
  expect((await (await page.request.get('/desk')).json()).tasks).toEqual([]);

  await page.getByRole('button', { name: 'Approve handoff' }).click();
  await expect(page.getByRole('status')).toHaveText('Handoff approved.');
  await checkSavedTask(page);
});

test('refresh, reopening and repeated approval preserve the single task', async ({ page, context }) => {
  await page.goto('/#L12');
  await page.getByRole('button', { name: 'Approve handoff' }).click();
  await checkSavedTask(page);
  await page.reload();
  await checkSavedTask(page);
  await page.close();

  const reopened = await context.newPage();
  await reopened.goto('/#L12');
  await checkSavedTask(reopened);
  await reopened.getByRole('button', { name: 'Approve handoff' }).click();
  await expect(reopened.getByRole('status')).toHaveText('Handoff approved.');
  await reopened.reload();
  await checkSavedTask(reopened);
});

test('repeat qualification cannot enter the queue, even on a direct approval request', async ({ page }) => {
  await page.goto('/#L09');
  await expect(page.getByRole('heading', { name: 'L09 · Duplicate qualification' })).toBeVisible();
  await expect(page.getByText(/P01 \/ A01/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Approve handoff' })).toHaveCount(0);
  const rejected = await page.request.post('/approve/L09');
  expect(rejected.status()).toBe(409);
  expect(await rejected.json()).toEqual({ reason: 'Duplicate qualification' });
  expect((await (await page.request.get('/desk')).json()).tasks).toEqual([]);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'L09 · Duplicate qualification' })).toBeVisible();
  await expect(page.getByText('No follow-up tasks.')).toBeVisible();
});

test('two approvals sent together save one follow-up task', async ({ page }) => {
  await page.goto('/#L12');
  await expect(page.getByRole('heading', { name: 'L12 · Follow-up overdue' })).toBeVisible();
  const approvals = await Promise.all([
    page.request.post('/approve/L12'),
    page.request.post('/approve/L12'),
  ]);
  for (const approval of approvals) {
    expect(approval.status()).toBe(200);
    expect(await approval.json()).toEqual({ message: 'Handoff approved.' });
  }
  await page.reload();
  await checkSavedTask(page);
});
