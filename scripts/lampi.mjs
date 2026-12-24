/**
 * Cerca i pezzi di città che compaiono o spariscono di colpo mentre si corre.
 * A ogni passo la camera resta ferma e va avanti solo la città: se tutto è fatto bene non cambia neanche un punto;
 * ogni macchia che cambia è un pezzo acceso o spento mentre era in vista.
 *   node scripts/lampi.mjs <dist> <percorso> <tel|telo|pc> <da-a> [cartella dove salvare i peggiori]
 */
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { serve } from './statico.mjs';

const [dist = 'dist', percorso = 'duomo', vista = 'tel', tratto = '4-120', cartella = ''] = process.argv.slice(2);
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
const esito = await page.evaluate(([da, a, foto]) => {
  const g = window.permesso, r = g.renderer, gl = r.getContext();
  r.setAnimationLoop(null);
  g.start(undefined, 5);
  document.getElementById('ui').style.display = 'none';
  g.tick(0); // la tela prende la sua misura al primo disegno
  const W = g.canvas.width, H = g.canvas.height, A = new Uint8Array(W * H * 4), B = new Uint8Array(W * H * 4);
  const vuoto = () => { g.sim.tourists.length = 0; };
  while (g.sim.s < da) { vuoto(); g.tick(1 / 30, false); }
  const disegna = (s, dove) => {
    g.city.update(0, g.time, s, g.cam.cam);
    r.render(g.view.scene, g.cam.cam);
    if (dove) gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, dove);
  };
  const lista = [], t0 = performance.now();
  let passi = 0;
  while (g.sim.s < a && g.state === 'run' && performance.now() - t0 < 90000) {
    vuoto();
    g.tick(1 / 60, false);
    const s0 = g.sim.s, v = g.sim.v ?? 5;
    vuoto();
    g.tick(1 / 60, false);
    vuoto();
    g.tick(1e-6); // camera e mondo a posto in questo punto
    const s1 = g.sim.s;
    disegna(s0 - 0.02, A);
    disegna(s1, B);
    passi++;
    let n = 0, x0 = W, x1 = 0, y0 = H, y1 = 0;
    for (let i = 0; i < A.length; i += 4) {
      if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) < 60) continue;
      n++;
      const p = i >> 2, x = p % W, y = H - 1 - ((p / W) | 0);
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    if (n > 12) {
      const c = { s: +s1.toFixed(2), n, x0, x1, y0, y1 };
      if (foto && n > 25) {
        const t = document.createElement('canvas'), k = t.getContext('2d');
        t.width = W * 2 + 6; t.height = H;
        [s0 - 0.02, s1].forEach((s, i) => { disegna(s); k.drawImage(g.canvas, i * (W + 6), 0); k.strokeStyle = '#f0f'; k.strokeRect(i * (W + 6) + x0 - 3, y0 - 3, x1 - x0 + 6, y1 - y0 + 6); });
        c.foto = t.toDataURL('image/jpeg', 0.9);
      }
      lista.push(c);
      if (lista.length > 60) { lista.sort((p, q) => q.n - p.n); lista.length = 40; }
    }
    void v;
  }
  return { passi, finoA: g.sim.s, W, H, lista: lista.sort((p, q) => q.n - p.n).slice(0, 12) };
}, [da, a, !!cartella]);
console.log(`${percorso} ${vista}: ${esito.passi} passi fino a ${esito.finoA.toFixed(0)} m (${esito.W}x${esito.H}); ${esito.lista.length ? 'salti:' : 'nessun salto'}`);
for (const v of esito.lista) console.log(`  ${String(v.s).padStart(7)} m  ${String(v.n).padStart(6)} punti  x ${v.x0}-${v.x1}  y ${v.y0}-${v.y1}`);
if (cartella) {
  mkdirSync(cartella, { recursive: true });
  esito.lista.filter((v) => v.foto).slice(0, 6).forEach((v) => writeFileSync(`${cartella}/${percorso}-${vista}-${v.s}.jpg`, Buffer.from(v.foto.split(',')[1], 'base64')));
}
await browser.close();
server.close();
