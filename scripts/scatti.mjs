/**
 * Cerca tutto quello che nello sfondo cambia di colpo mentre si corre: pezzi che si accendono, schegge, particolari che entrano
 * a una certa distanza. Si va avanti a passi di due centimetri: chi si muove davvero si sposta di un punto al massimo, quindi
 * ogni macchia che nel fotogramma prima non c'era neanche lì accanto è un salto.
 *   node scripts/scatti.mjs <dist> <percorso> <tel|telo|pc> <da-a> [passo in m] [cartella dove salvare quelli oltre SOGLIA punti]
 */
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { serve } from './statico.mjs';

const [dist = 'dist', percorso = 'duomo', vista = 'tel', tratto = '4-60', passo = '0.02', cartella = ''] = process.argv.slice(2);
const SOGLIA = +(process.env.SOGLIA ?? 20);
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
const r = await page.evaluate(([da, a, passo, foto, SOGLIA]) => {
  const g = window.permesso, ren = g.renderer, gl = ren.getContext(), vi = g.view;
  ren.setAnimationLoop(null);
  g.tick(0);
  g.start(undefined, 5);
  document.getElementById('ui').style.display = 'none';
  const W = g.canvas.width, H = g.canvas.height;
  const vuoto = () => { g.sim.tourists.length = 0; };
  while (g.sim.s < da) { vuoto(); g.tick(1 / 30, false); }
  const nascosti = vi.scene.children.filter((o) => o !== g.city.group && o.visible);
  const disegna = (v) => {
    g.city.update(1e-6, 1, g.sim.s, g.cam.cam);
    for (const o of nascosti) o.visible = false;
    ren.render(vi.scene, g.cam.cam);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, v);
  };
  const salti = [], t0 = performance.now(), D = W * 4;
  const tela = document.createElement('canvas'), c = tela.getContext('2d');
  tela.width = W * 2 + 6; tela.height = H;
  // quadretti di 8 punti: un punto isolato è un dettaglio più sottile di un pixel che va e viene
  const Q = 8, col = Math.ceil(W / Q), rig = Math.ceil(H / Q), N = 6;
  const giro = Array.from({ length: N }, () => ({ px: new Uint8Array(W * H * 4), nuovi: new Uint8Array(col * rig), s: 0 }));
  const conta = (A, B, nuovi) => {
    nuovi.fill(0);
    for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
      const i = y * D + x * 4, r = B[i], v = B[i + 1], b = B[i + 2];
      if (Math.abs(A[i] - r) + Math.abs(A[i + 1] - v) + Math.abs(A[i + 2] - b) < 66) continue;
      // era lì accanto, nel fotogramma prima? allora si è solo mosso
      let mosso = false;
      for (let e = -2; e <= 2 && !mosso; e++) for (let k = -2; k <= 2; k++) {
        const j = i + e * D + k * 4;
        if (Math.abs(A[j] - r) + Math.abs(A[j + 1] - v) + Math.abs(A[j + 2] - b) < 48) { mosso = true; break; }
      }
      if (!mosso) nuovi[((y / Q) | 0) * col + ((x / Q) | 0)]++;
    }
  };
  // quanto era mosso lì attorno due passi prima e due dopo: chi si muove continua a muoversi, un salto capita una volta
  const attorno = (v, k) => {
    const x = k % col, y = (k / col) | 0;
    let m = 0;
    for (let e = Math.max(0, y - 1); e <= Math.min(rig - 1, y + 1); e++) for (let f = Math.max(0, x - 1); f <= Math.min(col - 1, x + 1); f++) m = Math.max(m, v[e * col + f]);
    return m;
  };
  let n = 0;
  while (g.sim.s < a && g.state === 'run' && performance.now() - t0 < 50000) {
    vuoto();
    g.tick(passo / Math.max(1, g.sim.v), false);
    const ora = giro[n % N];
    disegna(ora.px);
    ora.s = g.sim.s;
    if (n) conta(giro[(n - 1) % N].px, ora.px, ora.nuovi);
    n++;
    if (n < 6) continue;
    const t = n - 3, qui = giro[t % N], prima = giro[(t - 2) % N], dopo = giro[(t + 2) % N];
    let q = 0, x0 = W, x1 = 0, y0 = H, y1 = 0;
    for (let k = 0; k < qui.nuovi.length; k++) {
      if (qui.nuovi[k] < 14 || qui.nuovi[k] < 4 + 2.2 * Math.max(attorno(prima.nuovi, k), attorno(dopo.nuovi, k))) continue;
      q += qui.nuovi[k];
      const x = (k % col) * Q, Y = H - 1 - ((k / col) | 0) * Q;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x + Q); y0 = Math.min(y0, Y - Q); y1 = Math.max(y1, Y);
    }
    if (!q) continue;
    const s = { s: qui.s, q, x0, x1, y0, y1 };
    salti.push(s);
    if (foto && salti.filter((p) => p.foto).length < 8 && q > SOGLIA) {
      const im = new ImageData(new Uint8ClampedArray(W * H * 4), W, H);
      for (const [k, v] of [[0, giro[(t - 1) % N].px], [W + 6, qui.px]]) {
        for (let y = 0; y < H; y++) im.data.set(v.subarray((H - 1 - y) * D, (H - y) * D), y * D);
        for (let p = 3; p < im.data.length; p += 4) im.data[p] = 255;
        c.putImageData(im, k, 0);
        c.strokeStyle = '#f0f';
        c.strokeRect(k + x0 - 4, y0 - 4, x1 - x0 + 8, y1 - y0 + 8);
      }
      s.foto = tela.toDataURL('image/png');
    }
  }
  return { n, finoA: g.sim.s, W, H, salti };
}, [da, a, +passo, !!cartella, SOGLIA]);
const tot = r.salti.length;
console.log(`${percorso} ${vista} ${da}-${r.finoA.toFixed(0)} m: ${r.n} passi, ${tot} salti${tot ? `, il più grande di ${Math.max(...r.salti.map((v) => v.q))} punti` : ''}`);
for (const v of [...r.salti].sort((p, q) => q.q - p.q).slice(0, 10)) console.log(`  ${v.s.toFixed(2).padStart(7)} m  ${String(v.q).padStart(6)} punti  x ${v.x0}-${v.x1}  y ${v.y0}-${v.y1}`);
if (cartella) {
  mkdirSync(cartella, { recursive: true });
  r.salti.filter((v) => v.foto).forEach((v) => writeFileSync(`${cartella}/${percorso}-${vista}-${v.s.toFixed(2)}.png`, Buffer.from(v.foto.split(',')[1], 'base64')));
}
await browser.close();
server.close();
