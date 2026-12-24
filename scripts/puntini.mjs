/**
 * Cerca i puntini: pixel isolati dove fra due pezzi della città passa il cielo. In movimento luccicano.
 *   [FOTO=cartella] node scripts/puntini.mjs [percorso] [pc|tel|telo] [passo in metri]
 * Due fotogrammi uguali, uno col cielo nero e uno bianco: dove cambiano si vede il cielo. Conta i pixel così
 * circondati da altro e lontani dal cielo vero (tetti, rami e lampioni contro il cielo non contano).
 */
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { serve } from './statico.mjs';
const FOTO = process.env.FOTO;
if (FOTO) mkdirSync(FOTO, { recursive: true });
const [percorso = 'duomo', v = 'tel', passo = '6'] = process.argv.slice(2);
const VISTE = { pc: [1280, 720, 1], tel: [412, 915, 2.625], telo: [844, 390, 3] }[v];
const { server, port } = await serve(process.env.DIST ?? 'dist', 0, '127.0.0.1');
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await (await browser.newContext({ viewport: { width: VISTE[0], height: VISTE[1] }, deviceScaleFactor: VISTE[2] })).newPage();
await page.goto(`http://127.0.0.1:${port}/?mute=1&q=alta&tutto&percorso=${percorso}`);
await page.waitForFunction((w) => window.permesso?.state === 'title' && w.every((x) => window.permesso.city.ready(x)), { duomo: ['servi', 'lungarno'], signoria: ['uffizi'], ponte: ['ponte'], inferno: ['inferno'] }[percorso], { timeout: 60000 });
const r = await page.evaluate(([passo, foto]) => {
  const g = window.permesso, gl = g.renderer.getContext(), out = [], somma = new Map();
  g.renderer.setAnimationLoop(null); g.home(); g.start(undefined, 77);
  const dipinti = new Set(), tinta = { value: 0 };
  const dipingi = () => g.view.scene.traverse((o) => {
    const m = o.material;
    if (!(m?.uniforms?.uForza?.value === 1 || m?.uniforms?.uStelle) || dipinti.has(m)) return;
    dipinti.add(m); m.uniforms.uTinta = tinta; m.fragmentShader = 'uniform float uTinta; void main(){ gl_FragColor = vec4(vec3(uTinta), 1.0); }'; m.needsUpdate = true;
  });
  const bot = g.makeBot('perfetto', g.course, 77); g.controls.poll = () => bot.think(g.sim);
  const V = g.cam.cam.position.constructor, o = new V(), d = new V();
  let tot = 0, viste = 0;
  for (let m = 2; g.state === 'run'; m += passo) {
    while (g.sim.s < m && g.state === 'run') g.tick(1 / 60, false);
    if (g.state !== 'run') break;
    dipingi(); tinta.value = 0; g.tick(1e-6, true);
    const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, a0 = new Uint8Array(W * H * 4), b = new Uint8Array(W * H * 4), c = g.cam.cam;
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, a0);
    tinta.value = 1; g.renderer.render(g.view.scene, c);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b);
    const f = (i) => b[i + 1] - a0[i + 1];
    const qui = [], I = new Uint32Array((W + 1) * (H + 1));
    for (let y = 0; y < H; y++) for (let x = 0, r = 0; x < W; x++) { r += f((y * W + x) * 4) > 150 ? 1 : 0; I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1] + r; }
    const cielo = (x, y, k) => { const x0 = Math.max(0, x - k), x1 = Math.min(W, x + k + 1), y0 = Math.max(0, y - k), y1 = Math.min(H, y + k + 1), w = W + 1; return I[y1 * w + x1] - I[y0 * w + x1] - I[y1 * w + x0] + I[y0 * w + x0]; };
    for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
      const i = (y * W + x) * 4, q = f(i);
      if (q < 40) continue;
      let vicini = 0;
      for (const [a, e] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-2, -2], [2, 2], [-2, 2], [2, -2]]) if (f(((y + e) * W + x + a) * 4) > 16) vicini++;
      if (vicini > 1 || cielo(x, y, 24) > 60) continue;
      d.set((2 * (x + 0.5)) / W - 1, (2 * (y + 0.5)) / H - 1, 0.5).unproject(c).sub(o.setFromMatrixPosition(c.matrixWorld)).normalize();
      qui.push([x, H - 1 - y, q, +d.y.toFixed(2)]);
    }
    viste++; tot += qui.length;
    if (qui.length) out.push({ m: Math.round(g.sim.s), n: qui.length, qui: qui.slice(0, 400), foto: foto && qui.length >= (+(new URLSearchParams(location.search).get("soglia") ?? 3)) ? g.canvas.toDataURL('image/jpeg', 0.9) : null });
  }
  return { out, tot, viste };
}, [+passo, !!FOTO]);
console.log(`${percorso} ${v}: ${r.tot} puntini in ${r.viste} viste`);
for (const x of r.out.sort((a, b) => b.n - a.n).slice(0, +(process.env.QUANTI ?? 8))) {
  console.log(`  ${String(x.m).padStart(4)} m  ${String(x.n).padStart(4)}   ${x.qui.slice(0, 7).map((q) => `${q[0]},${q[1]}`).join('  ')}`);
  if (x.foto) writeFileSync(`${FOTO}/${percorso}-${v}-${x.m}.jpg`, Buffer.from(x.foto.split(',')[1], 'base64'));
}
await browser.close(); server.close();
