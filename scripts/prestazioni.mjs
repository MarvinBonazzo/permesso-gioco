/**
 * Tempo di calcolo per fotogramma, col processore rallentato per somigliare a un telefono.
 *   node scripts/prestazioni.mjs [rallentamento=4] [tel|pc] [metri,metri,...] [duomo|signoria|ponte|inferno]
 */
import { chromium } from '@playwright/test';
import { serve } from './statico.mjs';
const [rate = '4', vista = 'tel', dove = '20,150,300,350,470,560', percorso = 'duomo'] = process.argv.slice(2);
const { server, port } = await serve('dist', 0, '127.0.0.1');
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
const ctx = await browser.newContext(vista === 'tel' ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : { viewport: { width: 1920, height: 1080 } });
const page = await ctx.newPage();
await page.goto(`http://127.0.0.1:${port}/?mute=1&q=alta&percorso=${percorso}`);
await page.waitForFunction(() => window.permesso?.state === 'title' && window.permesso.city.ready({ duomo: 'lungarno', signoria: 'uffizi', ponte: 'ponte', inferno: 'inferno' }[window.permesso.percorso]), null, { timeout: 40000 });
const cdp = await ctx.newCDPSession(page);
for (const s of dove.split(',').map(Number)) {
  await page.evaluate((s) => {
    const g = window.permesso;
    g.renderer.setAnimationLoop(null);
    g.home(); g.start(undefined, 77);
    g.bot = g.makeBot('perfetto', g.course, 77);
    let n = 0;
    while (g.sim.s < s && n++ < 60000) g.tick(1 / 60, false);
  }, s);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: +rate });
  const r = await page.evaluate(async () => {
    const g = window.permesso, a = [];
    let inizio = 0;
    for (let i = 0; i < 100; i++) {
      await new Promise((ok) => requestAnimationFrame(ok));
      if (i === 20) inizio = performance.now();
      const t = performance.now();
      g.tick(1 / 60, true);
      if (i >= 20) a.push(performance.now() - t);
    }
    const giro = (performance.now() - inizio) / 80;
    a.sort((x, y) => x - y);
    const i = g.renderer.info.render;
    return { medio: a.reduce((p, c) => p + c, 0) / a.length, p95: a[Math.floor(a.length * 0.95)], giro, calls: i.calls, tris: i.triangles, mem: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : 0, tex: g.renderer.info.memory.textures };
  });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  console.log(`${String(s).padStart(4)} m  JS ${r.medio.toFixed(1)} ms (95%: ${r.p95.toFixed(1)})  giro ${r.giro.toFixed(1)} ms  ${r.calls} chiamate  ${(r.tris / 1000).toFixed(0)}k triangoli  memoria JS ${r.mem} MB`);
}
await browser.close();
server.close();
