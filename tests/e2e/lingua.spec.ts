import { apri, expect, test } from './base';

test.describe('chi non ha il browser in italiano', () => {
  test.use({ locale: 'en-US' });
  test('trova il gioco in inglese, e col bottone passa all’italiano per sempre', async ({ page }) => {
    await apri(page);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Credits' }).click();
    await expect(page.locator('.crediti')).toContainText('Photographs of Florence');
    await page.locator('.pannello.on').getByRole('button', { name: 'Back' }).click();
    await page.getByRole('button', { name: 'Italiano' }).click();
    await expect(page.getByRole('button', { name: 'Gioca', exact: true })).toBeVisible({ timeout: 40_000 });
    await expect(page.locator('html')).toHaveAttribute('lang', 'it');
    await apri(page); // senza niente nell'indirizzo si ricorda la scelta
    await expect(page.getByRole('button', { name: 'English' })).toBeVisible();
  });
});
test('l’indirizzo comanda sul resto', async ({ page }) => {
  await apri(page, 'lang=en');
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
  await expect(page.locator('.titolo h2')).toHaveText('Your lampredotto sandwich is getting cold.');
});
