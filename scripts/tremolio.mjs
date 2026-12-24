// Quanto trema il protagonista mentre lo si guida col dito: node scripts/tremolio.mjs <dist> [dist2 …]
// Un dito finto (trema di un pixel, e il telefono lo legge a scatti) lo tiene fermo, lo sposta piano e lo sposta svelto.
import { chromium } from '@playwright/test';
import { serve } from './statico.mjs';
for (const dist of process.argv.slice(2)) {
  const { server, port } = await serve(dist, 0, '127.0.0.1');
  const b = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
  const c = await b.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });
  const p = await c.newPage();
  await p.goto(`http://127.0.0.1:${port}/?mute`);
  await p.waitForFunction(() => window.permesso?.state === 'title', null, { timeout: 60000 });
  const r = await p.evaluate(() => {
    const g = window.permesso, out = {}, V = g.cam.cam.position.constructor, tela = document.getElementById('gioco');
    g.renderer.setAnimationLoop(null);
    let seme = 7;
    const caso = () => ((seme = (seme * 16807) % 2147483647) / 2147483647) * 2 - 1;
    const manda = (t, x) => tela.dispatchEvent(new PointerEvent(t, { pointerId: 5, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true, buttons: 1, clientX: x, clientY: 640 }));
    const px = (v) => { const q = v.clone().project(g.cam.cam); return (q.x * 0.5 + 0.5) * innerWidth; };
    const prove = { fermo: () => 0, piano: (t) => 26 * Math.sin(t * 1.6), svelto: (t) => 70 * Math.sin(t * 4.2) };
    for (const nome in prove) {
      g.start(undefined, 5);
      const passo = g.sim.step.bind(g.sim);
      g.sim.step = (i) => { g.sim.course.waves.length = 0; g.sim.tourists.length = 0; passo(i); };
      for (let i = 0; i < 70; i++) g.tick(1 / 60, false);
      manda('pointerdown', 200);
      const piedi = [], testa = [], ritardo = [];
      for (let i = 0; i < 420; i++) {
        const t = i / 60, volte = [1, 1, 2, 0, 1, 1, 1, 2, 0, 1][i % 10]; // il telefono ora ne legge due insieme, ora nessuna
        for (let k = 0; k < volte; k++) manda('pointermove', 200 + prove[nome](t) + Math.round(caso() * 1.4) * 0.75);
        g.tick(1 / 60 + (i % 7 === 3 ? 0.001 : i % 7 === 4 ? -0.001 : 0), false);
        g.cam.cam.updateMatrixWorld(); // come fa il disegno
        piedi.push(px(new V(g.view.hero.x, 0, g.view.hero.z)));
        testa.push(px(g.view.headTop));
      }
      manda('pointerup', 200);
      // quanto cambia di colpo, da un fotogramma al successivo, il movimento: zero = liscio come l'olio
      const scatti = (a) => { const d = []; for (let i = 60; i < a.length; i++) d.push(Math.abs(a[i] - 2 * a[i - 1] + a[i - 2])); d.sort((x, y) => x - y); return [d.reduce((s, v) => s + v, 0) / d.length, d[(d.length * 0.98) | 0]].map((v) => v.toFixed(2)); };
      out[nome] = `piedi ${scatti(piedi).join(' / ')} px   testa ${scatti(testa).join(' / ')} px`;
      void ritardo;
    }
    return out;
  });
  console.log(dist);
  for (const k in r) console.log(`  ${k.padEnd(7)} ${r[k]}`);
  await b.close();
  server.close();
}
