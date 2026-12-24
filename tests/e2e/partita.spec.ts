import { apri, expect, giaArrivato, test } from './base';

for (const { nome, livelli } of [{ nome: 'Duomo e Lungarno', livelli: [1, 2, 3, 4, 5, 6] }, { nome: 'Uffizi e Signoria', livelli: [7, 8, 9] }, { nome: 'Ponte Vecchio', livelli: [10, 11, 12] }]) test(`${nome}: dal titolo alla vittoria, poi rigioca`, async ({ page }, info) => {
  const seme = 1000 + info.project.name.length * 37;
  await giaArrivato(page); // gli altri percorsi si vedono solo dopo aver finito il primo
  await apri(page);
  await page.getByRole('button', { name: nome }).click();
  await expect(page.getByRole('button', { name: nome })).toHaveAttribute('aria-pressed', 'true');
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
  expect(r.livelli).toEqual(livelli);
  await expect(page.getByText('Elegante come un Medici')).toBeVisible({ timeout: 8000 });
  await expect(page.getByText('100%')).toBeVisible();
  // finito un percorso si può passare subito al prossimo; l'ultimo invece si rigioca
  const dopo = livelli[livelli.length - 1] + 1, avanti = page.getByRole('button', { name: 'Avanti' });
  if (dopo <= 12) {
    await avanti.click();
    await page.waitForFunction((n) => window.permesso.state === 'run' && window.permesso.sim.level.id === n, dopo, { timeout: 15_000 });
  } else {
    await expect(avanti).toBeHidden();
    await page.getByRole('button', { name: 'Rigioca' }).click();
    await page.waitForFunction(() => window.permesso.state === 'run', null, { timeout: 1000 });
  }
});
