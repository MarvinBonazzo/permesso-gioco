import { apri, expect, test } from './base';

test('dal titolo alla vittoria, poi rigioca', async ({ page }, info) => {
  const seme = 1000 + info.project.name.length * 37;
  await apri(page);
  await expect(page.getByRole('button', { name: 'Gioca', exact: true })).toBeVisible();
  // stesso percorso di chi gioca: si parte dal pulsante, poi guida il giocatore perfetto a tempo triplo
  await page.getByRole('button', { name: 'Gioca', exact: true }).click();
  await page.waitForFunction(() => window.permesso.state === 'run');
  await page.evaluate((seme) => {
    const g = window.permesso;
    g.start(undefined, seme);
    g.speed = 3;
    g.bot = g.makeBot('perfetto', g.course, seme);
    (window as any).livelli = new Set();
    (window as any).fotogrammi = 0;
    const f = (): void => {
      (window as any).fotogrammi++;
      if (g.state === 'run') { (window as any).livelli.add(g.sim.level.id); requestAnimationFrame(f); }
    };
    requestAnimationFrame(f);
  }, seme);
  await page.waitForFunction(() => ['won', 'lost'].includes(window.permesso.state), null, { timeout: 80_000, polling: 250 });
  const r = await page.evaluate(() => {
    const g = window.permesso;
    return { stato: g.state, urti: g.sim.hits, s: g.sim.s, t: g.sim.t, vestiti: g.sim.worn, livelli: [...(window as any).livelli], fotogrammi: (window as any).fotogrammi, qualita: g.quality.level };
  });
  console.log(info.project.name, JSON.stringify(r));
  expect(r.stato).toBe('won');
  expect(r.vestiti).toBe(6);
  expect(r.livelli.length).toBe(6);
  await expect(page.getByText('Elegante come un Medici')).toBeVisible({ timeout: 8000 });
  await expect(page.getByText('100%')).toBeVisible();
  await page.getByRole('button', { name: 'Rigioca' }).click();
  await page.waitForFunction(() => window.permesso.state === 'run', null, { timeout: 1000 });
});
