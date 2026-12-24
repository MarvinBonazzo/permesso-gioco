/**
 * Nessuno deve comparire o sparire di colpo in mezzo allo schermo: conta le persone accese o spente mentre erano in vista
 * e dice quanto erano alte, in punti dello schermo. Chi nasce piccolo e cresce sotto gli occhi vale per quant'è alto da grande.
 *   node scripts/comparsi.mjs <dist> <percorso> <tel|telo|pc> [da-a] [cura 0..5: a metà strada la qualità scende lì] [seme]
 */
import { chromium } from '@playwright/test';
import { serve } from './statico.mjs';

const [dist = 'dist', percorso = 'duomo', vista = 'tel', tratto = '0-600', cura = '', seme = '9'] = process.argv.slice(2);
const [da, a] = tratto.split('-').map(Number);
const V = {
  tel: { viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true },
  telo: { viewport: { width: 915, height: 412 }, hasTouch: true, isMobile: true },
  pc: { viewport: { width: 1280, height: 720 } },
};
const { server, port } = await serve(dist, 0, '127.0.0.1');
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await (await browser.newContext(V[vista])).newPage();
await page.goto(`http://127.0.0.1:${port}/?mute=1&q=alta&tutto&percorso=${percorso}`);
await page.waitForFunction(() => window.permesso?.state === 'title', null, { timeout: 60000 });
await page.waitForFunction((p) => ({ duomo: ['servi', 'lungarno'], signoria: ['uffizi'], ponte: ['ponte'], inferno: ['inferno'] })[p].every((w) => window.permesso.city.ready(w)), percorso, { timeout: 60000 });
const r = await page.evaluate(([da, a, cura, seme]) => {
  const g = window.permesso, vi = g.view, W = innerWidth, H = innerHeight;
  g.renderer.setAnimationLoop(null);
  g.tick(0);
  g.start(undefined, seme);
  const v = g.cam.cam.position.clone(), prima = new Map(), eventi = [];
  const D = vi.store.data;
  let fotogrammi = 0, massimo = 0;
  // altezza sullo schermo di chi sta nella riga `row`: dall'osso della testa ai piedi
  const vede = (row, size) => {
    const o = vi.store.rowOffset(row), T = 5; // un osso qualunque del busto: la traslazione sta nella quarta colonna
    let y0 = 1e9, y1 = -1e9, x = 0, n = 0, pie = 0;
    for (let b = 0; b < 8; b++) {
      const k = o + b * 12, px = D[k + 3], py = D[k + 7], pz = D[k + 11];
      if (!px && !pz) continue;
      v.set(px, py, pz).project(g.cam.cam);
      if (v.z > 1 || v.z < -1) return null;
      y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); x += v.x; n++;
      // quant'è alto da grande, anche se sta ancora crescendo
      if (n === 1) pie = ((v.set(px, 1.7 * size, pz).project(g.cam.cam).y - v.set(px, 0, pz).project(g.cam.cam).y) * H) / 2;
    }
    void T;
    if (!n) return null;
    x /= n;
    return Math.abs(x) > 1.02 || y0 > 1 || y1 < -1 ? null : { h: ((y1 - y0) * H) / 2, vera: pie, x: ((x + 1) * W) / 2, y: ((1 - y1) * H) / 2, size };
  };
  while (g.sim.s < a && g.state === 'run' && fotogrammi < 20000) {
    g.sim.protect = 9; // nessun urto: si passa in mezzo a tutti
    g.quality.magra = cura !== '' && g.sim.s > (da + a) / 2 ? +cura : 0;
    g.tick(1 / 60, false);
    g.cam.cam.updateMatrixWorld();
    fotogrammi++;
    const ora = new Map(), mondo = vi.litFor;
    for (const [id, q] of vi.actors) if (q.seen === vi.stamp) ora.set('t' + id, { v: vede(q.row, q.size), c: q.cresce, mondo, row: q.row });
    for (const [i, q] of vi.fermi) ora.set('c' + i, { v: vede(q.row, q.size), c: q.cresce, mondo, row: q.row });
    // all'arrivo si passa alla festa: chi c'era deve esserci ancora, in cerchio o fermo dov'era
    const festa = g.state === 'run' ? null : new Set([...vi.extras, ...vi.resto].map((e) => e.row));
    if (g.sim.s < Math.max(1, da)) { prima.clear(); for (const [k, q] of ora) prima.set(k, q); continue; } // alla partenza ci sono già tutti
    for (const [k, q] of ora) {
      if (!q.v) continue;
      massimo = Math.max(massimo, q.v.h);
      const p = prima.get(k);
      if (!p && q.c < 0.9) { if (q.v.vera > 22) eventi.push({ s: g.sim.s, k, che: 'nasce', h: q.v.vera, x: q.v.x, y: q.v.y, c: q.c }); }
      else if (!p && q.v.h > 3) eventi.push({ s: g.sim.s, k, che: 'compare', h: q.v.h, x: q.v.x, y: q.v.y, c: q.c });
    }
    for (const [k, p] of prima) if (!ora.has(k) && p.v && p.v.h > 3 && !festa?.has(p.row)) eventi.push({ s: g.sim.s, k, che: 'sparisce', h: p.v.h, x: p.v.x, y: p.v.y, c: p.c });
    prima.clear();
    for (const [k, q] of ora) prima.set(k, q);
  }
  return { fotogrammi, finoA: g.sim.s, eventi, massimo };
}, [da, a, cura, +seme]);
console.log(`${percorso} ${vista}: ${r.fotogrammi} fotogrammi fino a ${r.finoA.toFixed(0)} m, la persona più alta è di ${r.massimo.toFixed(0)} punti; ${r.eventi.length} di colpo`);
for (const e of r.eventi.sort((p, q) => q.h - p.h).slice(0, 14)) console.log(`  ${e.s.toFixed(1).padStart(6)} m  ${e.che.padEnd(9)} ${e.k.padEnd(6)} alto ${e.h.toFixed(1).padStart(5)}  in ${e.x.toFixed(0)},${e.y.toFixed(0)}  cresce ${e.c?.toFixed?.(2)}`);
await browser.close();
server.close();
