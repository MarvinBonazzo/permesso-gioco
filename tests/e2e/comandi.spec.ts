import { apri, expect, test } from './base';

const x = (page: any): Promise<number> => page.evaluate(() => window.permesso.sim.x as number);
const passo = (page: any): Promise<{ v: number; x: number }> => page.evaluate(() => ({ v: window.permesso.sim.v, x: window.permesso.sim.x }));
/** aspetta che nel gioco passino tanti secondi: su un computer sotto sforzo l'orologio di casa va più svelto della partita */
const gioca = async (page: any, secondi: number): Promise<void> => {
  const t = await page.evaluate(() => window.permesso.sim.t as number);
  await page.waitForFunction((fino: number) => window.permesso.sim.t >= fino, t + secondi, { timeout: 20_000 });
};
/** pista libera: niente turisti, così si provano solo i comandi */
const libera = (page: any): Promise<void> => page.evaluate(() => {
  const g = window.permesso, passo = g.sim.step.bind(g.sim);
  g.sim.step = (i: any) => { g.sim.course.waves.length = 0; g.sim.tourists.length = 0; passo(i); };
});

test('tastiera e mouse', async ({ page, isMobile, hasTouch }) => {
  test.skip(isMobile || !!hasTouch, 'solo PC');
  await apri(page);
  await page.getByRole('button', { name: 'Gioca', exact: true }).click();
  await libera(page);
  await page.waitForTimeout(500);
  const a = await x(page);
  await page.keyboard.down('d');
  await gioca(page, 0.3);
  await page.keyboard.up('d');
  const b = await x(page);
  expect(b).toBeGreaterThan(a + 0.5);
  await page.keyboard.down('ArrowLeft');
  await gioca(page, 0.45);
  await page.keyboard.up('ArrowLeft');
  expect(await x(page)).toBeLessThan(b - 0.8);

  // clic, Spazio, W e S non fanno niente: né scatti, né freno, né mosse per farsi più stretti
  await page.waitForTimeout(250);
  const prima = await passo(page);
  await page.mouse.click(640, 500);
  for (const k of ['Space', 'w', 'ArrowUp', 's', 'ArrowDown']) await page.keyboard.press(k);
  await page.waitForTimeout(200);
  const dopo = await passo(page);
  // il passo cresce piano da solo lungo il livello: uno scatto si vedrebbe
  expect(Math.abs(dopo.v - prima.v)).toBeLessThan(0.15);
  expect(dopo.x).toBeCloseTo(prima.x, 2);

  await page.mouse.move(640, 500);
  await page.mouse.down();
  const m = await x(page);
  await page.mouse.move(760, 500, { steps: 6 });
  await gioca(page, 0.35);
  const n = await x(page);
  await page.mouse.up();
  expect(n).toBeGreaterThan(m + 0.4);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.permesso.state === 'paused', null, { timeout: 500 });
});

test('un dito solo', async ({ page, hasTouch, browserName }) => {
  test.skip(!hasTouch, 'solo telefono');
  await apri(page);
  await page.getByRole('button', { name: 'Gioca', exact: true }).tap();
  await libera(page);
  await page.waitForTimeout(500);

  // tocchi veri attraverso il motore dove si può (Chromium), altrimenti eventi del puntatore
  const cdp = browserName === 'chromium' ? await page.context().newCDPSession(page) : null;
  const dito = async (tipo: 'giu' | 'muovi' | 'su', px: number, py: number): Promise<void> => {
    if (cdp) {
      await cdp.send('Input.dispatchTouchEvent', { type: tipo === 'giu' ? 'touchStart' : tipo === 'muovi' ? 'touchMove' : 'touchEnd', touchPoints: tipo === 'su' ? [] : [{ x: px, y: py }] });
    } else {
      await page.evaluate(([t, X, Y]) => {
        const e = new PointerEvent(t === 'giu' ? 'pointerdown' : t === 'muovi' ? 'pointermove' : 'pointerup', { pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true, clientX: X as number, clientY: Y as number });
        document.getElementById('gioco')!.dispatchEvent(e);
      }, [tipo, px, py] as const);
    }
  };
  const a = await x(page);
  await dito('giu', 180, 700);
  for (let i = 1; i <= 8; i++) { await dito('muovi', 180 + i * 10, 700); await page.waitForTimeout(16); }
  await gioca(page, 0.26);
  const b = await x(page);
  expect(b, 'il personaggio segue il dito').toBeGreaterThan(a + 0.4);
  for (let i = 1; i <= 8; i++) { await dito('muovi', 260 - i * 16, 700); await page.waitForTimeout(16); }
  await gioca(page, 0.3);
  expect(await x(page)).toBeLessThan(b - 0.5);
  await dito('su', 132, 700);

  const striscio = async (verso: number): Promise<void> => {
    await dito('giu', 200, 600);
    for (let i = 1; i <= 6; i++) { await dito('muovi', 200, 600 + verso * i * 22); await page.waitForTimeout(12); }
    await dito('su', 200, 600 + verso * 132);
  };
  // un tocco o una strisciata in su o in giù non fanno niente
  await page.waitForTimeout(450);
  const prima = await passo(page);
  await page.touchscreen.tap(200, 640);
  await striscio(-1);
  await striscio(1);
  await page.waitForTimeout(150);
  const dopo = await passo(page);
  // il passo cresce piano da solo lungo il livello: uno scatto si vedrebbe
  expect(Math.abs(dopo.v - prima.v)).toBeLessThan(0.15);
  expect(dopo.x).toBeCloseTo(prima.x, 2);

  // niente scorrimento, zoom o selezione
  const fermo = await page.evaluate(() => ({ y: scrollY, alta: document.documentElement.scrollHeight <= innerHeight + 1, tocco: getComputedStyle(document.getElementById('gioco')!).touchAction, zoom: visualViewport?.scale ?? 1 }));
  expect(fermo).toEqual({ y: 0, alta: true, tocco: 'none', zoom: 1 });
});
