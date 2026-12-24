import { apri, expect, giaArrivato, test } from './base';

/**
 * Due superfici sullo stesso piano si contendono gli stessi punti e lo sfondo sfarfalla. Si vede così: stessa inquadratura,
 * cambiando appena la precisione della profondità. Se tutto è a posto non cambia quasi niente (un po' di rumore sui bordi).
 */
for (const [percorso, luoghi, metri] of [
  ['duomo', ['servi', 'lungarno'], [3, 40, 86, 150, 230, 300, 380, 470, 560]],
  ['signoria', ['uffizi'], [1, 5, 9, 16, 24, 60, 180, 320, 420, 480]],
  ['ponte', ['ponte'], [2, 9, 60, 160, 260, 360, 470]],
  ['inferno', ['inferno'], [2, 12, 60, 130, 192, 204, 280, 388, 404, 480, 570]],
] as const) {
  test(`niente superfici doppie nello sfondo: ${percorso}`, async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'la città è la stessa in tutti i browser');
    await giaArrivato(page);
    await apri(page, `tutto&percorso=${percorso}`);
    await page.waitForFunction((l) => l.every((w) => window.permesso.city.ready(w)), luoghi, { timeout: 60_000 });
    const esito = await page.evaluate((metri) => {
      const g = window.permesso, gl = g.renderer.getContext() as WebGL2RenderingContext, c = g.cam.cam, out: [number, number][] = [];
      g.renderer.setAnimationLoop(null);
      g.home();
      g.start(undefined, 77);
      g.bot = g.makeBot('perfetto', g.course, 77);
      const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, vicino = c.near;
      const scatta = (n: number): Uint8Array => {
        c.near = n;
        c.updateProjectionMatrix();
        g.renderer.render(g.view.scene, c);
        const b = new Uint8Array(W * H * 4);
        gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b);
        return b;
      };
      for (const s of metri) {
        for (let n = 0; g.sim.s < s && g.state === 'run' && n < 20000; n++) g.tick(1 / 60, false);
        g.tick(0.0001, true);
        const a = scatta(vicino), b = scatta(vicino * 1.13), d = scatta(vicino * 1.29);
        let k = 0;
        for (let i = 0; i < a.length; i += 4) {
          const e = (q: Uint8Array): number => Math.abs(a[i] - q[i]) + Math.abs(a[i + 1] - q[i + 1]) + Math.abs(a[i + 2] - q[i + 2]);
          if (Math.max(e(b), e(d)) > 24) k++;
        }
        out.push([s, (k / (W * H)) * 1000]);
      }
      c.near = vicino;
      c.updateProjectionMatrix();
      return out;
    }, [...metri]);
    for (const [s, permille] of esito) expect(permille, `a ${s} m`).toBeLessThan(1.5);
  });
}

test('le corsie restano per tutta la corsa, le istruzioni solo nei primi 60 metri del primo livello', async ({ page }) => {
  await apri(page);
  const vede = (): Promise<boolean> => page.evaluate(() => window.permesso.view.corsie.mesh.visible);
  expect(await vede()).toBe(false);
  const visto = await page.evaluate(() => {
    const g = window.permesso;
    g.start(undefined, 5);
    g.bot = g.makeBot('perfetto', g.course, 5);
    let verdi = 0, rosse = 0;
    let accese = true;
    while (g.sim.s < 40) {
      g.tick(1 / 60, false);
      accese &&= g.view.corsie.mesh.visible;
      const c = g.view.corsie.mesh.material.uniforms.uCorsia.value;
      if (c.some((q: { x: number }) => q.x > 0.7)) verdi++;
      if (c.some((q: { y: number }) => q.y > 0.7)) rosse++;
    }
    const aiuto = () => document.querySelector('.aiuto')!.classList.contains('on'), presto = aiuto();
    while (g.sim.s < 62) g.tick(1 / 60, false);
    const dopo = aiuto(), fine = g.view.corsie.mesh.material.uniforms.uFine.value - g.sim.startS;
    while (g.sim.s < 200) { g.tick(1 / 60, false); accese &&= g.view.corsie.mesh.visible; }
    return { verdi, rosse, accese, presto, dopo, fine };
  });
  expect(visto.accese).toBe(true);
  expect(visto.verdi).toBeGreaterThan(60);
  expect(visto.rosse).toBeGreaterThan(60);
  expect(visto.presto).toBe(true);
  expect(visto.dopo).toBe(false);
  expect(visto.fine).toBe(60);
  // chi parte da un altro livello, o da un altro percorso, vede le righe e basta
  for (const [dove, livello] of [['', 3], ['tutto&percorso=ponte', 0]] as const) {
    await apri(page, dove);
    await page.evaluate((l) => window.permesso.start(l || undefined, 5), livello);
    await page.waitForFunction(() => window.permesso.state === 'run', null, { timeout: 40_000 });
    const altrove = await page.evaluate(() => {
      const g = window.permesso;
      g.bot = g.makeBot('perfetto', g.course, 5);
      const da = g.sim.s;
      let aiuto = false, righe = true;
      while (g.sim.s < da + 45) { g.tick(1 / 60, false); aiuto ||= document.querySelector('.aiuto')!.classList.contains('on'); righe &&= g.view.corsie.mesh.visible; }
      return { aiuto, righe, scia: g.view.corsie.mesh.material.uniforms.uFine.value > da };
    });
    expect(altrove, dove || `livello ${livello}`).toEqual({ aiuto: false, righe: true, scia: false });
  }
  await page.evaluate(() => window.permesso.home());
  await page.waitForTimeout(200);
  expect(await vede()).toBe(false);
});
