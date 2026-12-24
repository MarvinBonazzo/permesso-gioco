import { apri, expect, test, vaiASbattere } from './base';

test('sei urti, la scritta e Riprova entro un secondo', async ({ page }, info) => {
  await apri(page);
  await page.getByRole('button', { name: 'Gioca', exact: true }).click();
  await vaiASbattere(page);
  const vestiti = await page.evaluate(async () => {
    const g = window.permesso, visti: number[] = [];
    g.speed = 3;
    return await new Promise<number[]>((ok) => {
      const f = (): void => {
        if (visti[visti.length - 1] !== g.sim.worn) visti.push(g.sim.worn);
        if (g.state === 'lost') { g.speed = 1; (window as any).perso = performance.now(); ok(visti); } else requestAnimationFrame(f);
      };
      f();
    });
  });
  expect(vestiti).toEqual([6, 5, 4, 3, 2, 1, 0]);
  const dopo = await page.evaluate(async () => {
    const t0 = (window as any).perso as number;
    for (;;) {
      const b = [...document.querySelectorAll('button')].find((x) => x.textContent === 'Riprova' && x.offsetParent);
      if (b) {
        const r = b.getBoundingClientRect();
        if (document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === b) return performance.now() - t0;
      }
      await new Promise((ok) => requestAnimationFrame(ok));
      if (performance.now() - t0 > 5000) return 9999;
    }
  });
  console.log(info.project.name, `Riprova dopo ${Math.round(dopo)} ms`);
  expect(dopo).toBeLessThan(1000);
  await expect(page.getByRole('heading', { name: /hanno visto i’ pipino/i })).toBeVisible();
  await expect(page.getByText(/Mancavano \d+ metri a i’ lampredotto/)).toBeVisible();
  await page.getByRole('button', { name: 'Riprova' }).click();
  await page.waitForFunction(() => window.permesso.state === 'run' && window.permesso.sim.worn === 6 && window.permesso.sim.s < 12, null, { timeout: 500 });
});

test('chi riprova nel mezzo di un lampo non si porta dietro lo schermo chiaro', async ({ page }) => {
  await apri(page);
  await page.getByRole('button', { name: 'Gioca', exact: true }).click();
  await vaiASbattere(page);
  await page.waitForFunction(() => window.permesso.state === 'lost', null, { timeout: 60_000 });
  const r = await page.evaluate(() => {
    const g = window.permesso, velo = () => Number(document.querySelector<HTMLElement>('.lampo')!.style.opacity);
    for (let i = 0; i < 1500 && g.view.flash < 0.8; i++) g.tick(1 / 60, false);
    const lampo = velo();
    g.bot = null;
    [...document.querySelectorAll('button')].find((b) => b.offsetParent && b.textContent === 'Riprova')!.click();
    for (let i = 0; i < 30; i++) g.tick(1 / 60, false);
    return { lampo, dopo: velo(), stato: g.state };
  });
  expect(r.lampo).toBeGreaterThan(0.2);
  expect(r.stato).toBe('run');
  expect(r.dopo).toBe(0);
});
