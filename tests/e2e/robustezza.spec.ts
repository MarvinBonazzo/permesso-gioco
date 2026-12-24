import { apri, expect, stato, test, vinci } from './base';

/** media e varietà dei colori sullo schermo: se il disegno si rompe, diventa tutto uguale */
const immagine = (page: any): Promise<{ media: number; varieta: number }> => page.evaluate(() => {
  const g = window.permesso, gl = g.renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, n = 24;
  g.tick(0.0001, true);
  const p = new Uint8Array(4), v: number[] = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    gl.readPixels(((i + 0.5) * W) / n, ((j + 0.5) * H) / n, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p);
    v.push((p[0] + p[1] + p[2]) / 3);
  }
  const media = v.reduce((a, b) => a + b, 0) / v.length;
  return { media, varieta: Math.sqrt(v.reduce((a, b) => a + (b - media) ** 2, 0) / v.length) };
});

test('contesto WebGL perso e ritrovato', async ({ page, errori }) => {
  await apri(page, 'seed=5');
  await page.getByRole('button', { name: 'Gioca', exact: true }).click();
  await page.waitForTimeout(1500);
  const prima = await immagine(page);
  await page.evaluate(() => {
    const ext = window.permesso.renderer.getContext().getExtension('WEBGL_lose_context');
    (window as any).ext = ext;
    ext.loseContext();
  });
  await page.waitForFunction(() => window.permesso.state === 'paused', null, { timeout: 2000 });
  await page.waitForTimeout(400);
  await page.evaluate(() => (window as any).ext.restoreContext());
  await page.waitForTimeout(1200);
  await page.getByRole('button', { name: /Riprendi|Continua/ }).click();
  await page.waitForFunction(() => window.permesso.state === 'run', null, { timeout: 4500 });
  await page.waitForTimeout(400);
  const dopo = await immagine(page);
  expect(prima.varieta).toBeGreaterThan(15);
  expect(dopo.varieta).toBeGreaterThan(prima.varieta * 0.6);
  expect(Math.abs(dopo.media - prima.media)).toBeLessThan(45);
  // l'avviso del motore sulla perdita del contesto è atteso
  for (let i = errori.length - 1; i >= 0; i--) if (/context/i.test(errori[i])) errori.splice(i, 1);
});

test('pausa da sola quando cambi app, rotazione, memoria negata', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new Error('negato'); } });
  });
  await apri(page);
  await page.getByRole('button', { name: 'Gioca', exact: true }).click();
  await page.waitForFunction(() => window.permesso.state === 'run');
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect(await stato(page)).toBe('paused');
  const s = await page.evaluate(() => window.permesso.sim.s);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.permesso.sim.s)).toBe(s);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.getByRole('button', { name: /Riprendi|Continua/ }).click();
  await page.waitForFunction(() => window.permesso.state === 'run', null, { timeout: 4500 });

  const v = page.viewportSize()!;
  await page.setViewportSize({ width: v.height, height: v.width });
  await page.waitForTimeout(400);
  const m = await page.evaluate(() => {
    const c = document.getElementById('gioco') as HTMLCanvasElement, cam = window.permesso.cam.cam;
    return { w: c.clientWidth, h: c.clientHeight, aspetto: cam.aspect, buffer: c.width / c.height };
  });
  expect(m.w).toBe(v.height);
  expect(m.h).toBe(v.width);
  expect(m.aspetto).toBeCloseTo(v.height / v.width, 1);
  expect(m.buffer).toBeCloseTo(v.height / v.width, 1);
});

for (const percorso of ['duomo', 'signoria', 'ponte', 'inferno'] as const) test(`pesi: poco per cominciare, poco in tutto: ${percorso}`, async ({ page }, info) => {
  test.skip(!info.project.name.startsWith('chromium'), 'basta un motore');
  const peso = new Map<string, number>(), prima = new Set<string>();
  let titolo = false;
  page.on('request', (r) => { if (!titolo) prima.add(r.url()); });
  page.on('response', async (r) => { peso.set(r.url(), (await r.body().catch(() => Buffer.alloc(0))).length); });
  await apri(page, `percorso=${percorso}`);
  titolo = true;
  await page.waitForFunction((w) => window.permesso.city.ready(w), ({ duomo: 'lungarno', signoria: 'uffizi', ponte: 'ponte', inferno: 'inferno' } as const)[percorso], { timeout: 40_000 });
  await page.waitForTimeout(300);
  const mb = (f: (u: string) => boolean): number => [...peso].filter(([u]) => f(u)).reduce((a, [, n]) => a + n, 0) / 1e6;
  const inizio = mb((u) => prima.has(u) && (percorso !== 'duomo' || !u.includes('/lungarno/'))), tutto = mb(() => true);
  console.log(info.project.name, percorso, `per cominciare ${inizio.toFixed(1)} MB, in tutto ${tutto.toFixed(1)} MB`);
  expect(inizio).toBeLessThan(12);
  expect(tutto).toBeLessThan(35);
});

test('la scheda finale arriva puntuale anche se il telefono fa cinque fotogrammi al secondo', async ({ page }) => {
  await apri(page);
  await vinci(page, 23, { secondi: 0, continua: false });
  const attese = await page.evaluate(() => {
    const g = window.permesso;
    g.renderer.setAnimationLoop(null);
    return [60, 5].map((fps) => {
      g.endT = 0;
      g.contato = g.festeggiato = g.brindato = false;
      let t = 0;
      for (g.last = 0; !g.contato && t < 30_000; ) g.frame((t += 1000 / fps));
      return t / 1000;
    });
  });
  expect(attese[0]).toBeLessThan(7);
  expect(Math.abs(attese[1] - attese[0]), `${attese}`).toBeLessThan(0.4);
});
