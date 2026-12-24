/**
 * La camera deve scorrere senza scatti: percorre un percorso a passi di 4 cm, con il protagonista che va da un bordo all'altro,
 * e segnala dove posizione, mira o apertura cambiano molto più che nei passi accanto.
 *   node scripts/camera.mjs <dist> <percorso>
 */
import { chromium } from '@playwright/test';
import { serve } from './statico.mjs';

const [dist = 'dist', percorso = 'duomo'] = process.argv.slice(2);
const V = { tel: { viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true }, telo: { viewport: { width: 915, height: 412 }, hasTouch: true, isMobile: true }, pc: { viewport: { width: 1280, height: 720 } } };
const { server, port } = await serve(dist, 0, '127.0.0.1');
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
const luogo = { duomo: 'lungarno', signoria: 'uffizi', ponte: 'ponte', inferno: 'inferno' }[percorso];
await Promise.all(Object.entries(V).map(async ([vista, v]) => {
  const p = await (await browser.newContext(v)).newPage();
  await p.goto(`http://127.0.0.1:${port}/?mute=1&q=bassa&tutto&percorso=${percorso}`);
  await p.waitForFunction((l) => window.permesso?.state === 'title' && window.permesso.city.ready(l), luogo, { timeout: 60000 });
  const r = await p.evaluate((fine) => {
    const g = window.permesso, out = [], q = [];
    g.renderer.setAnimationLoop(null); g.tick(0); g.start(undefined, 5);
    while (g.state === 'run' && g.sim.s < fine) {
      g.sim.tourists.length = 0;
      g.sim.x = Math.sin(g.sim.s * 0.35) * 1.6;
      const s0 = g.sim.s;
      g.tick(0.04 / Math.max(1, g.sim.v), false);
      const c = g.cam.cam, f = c.getWorldDirection(c.position.clone());
      q.push({ s: g.sim.s, ds: g.sim.s - s0, p: c.position.toArray(), f: f.toArray(), a: c.fov });
    }
    const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const m = q.map((v, i) => (i ? [d(v.p, q[i - 1].p), d(v.f, q[i - 1].f), Math.abs(v.a - q[i - 1].a)] : [0, 0, 0]));
    for (let i = 8; i < m.length - 8; i++) {
      const vicini = (k) => Math.max(...[-8, -6, -4, -3, 3, 4, 6, 8].map((e) => m[i + e][k]));
      const [dp, df, da] = m[i];
      if (dp > 0.06 + 2.5 * vicini(0) || df > 0.004 + 2.5 * vicini(1) || da > 0.15 + 2.5 * vicini(2)) out.push(`${q[i].s.toFixed(2)} m: posizione ${dp.toFixed(3)}, mira ${df.toFixed(4)}, apertura ${da.toFixed(2)}`);
    }
    return { n: q.length, fino: q.at(-1)?.s, out };
  }, { duomo: 592, signoria: 492, ponte: 492, inferno: 592 }[percorso]);
  console.log(`${percorso} ${vista}: ${r.n} passi fino a ${r.fino?.toFixed(0)} m, ${r.out.length} scatti${r.out.length ? '\n  ' + r.out.slice(0, 12).join('\n  ') : ''}`);
}));
await browser.close();
server.close();
