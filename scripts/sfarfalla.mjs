// cerca le superfici che litigano per la profondita': stessa inquadratura, piano vicino diverso -> cambiano solo i pixel in conflitto
//   node scripts/sfarfalla.mjs <dist> <percorso> <pc|tel> <metri,…|a-b/passo> <vicino: 0.4> [cartella foto | -] [1|2 = camera della sconfitta, girata indietro]
// Una quarantina di pixel sparsi sono il rumore dei bordi; qualche centinaio in un punto solo sono due muri sullo stesso piano (vedi doppioni.py).
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { serve } from './statico.mjs';
const [dist, percorso, v, dove, vicino, foto0, giro = '0'] = process.argv.slice(2), foto = foto0 === '-' ? '' : foto0;
if (foto) mkdirSync(foto, { recursive: true });
const metri = dove.includes('/') ? (() => { const [ab, p] = dove.split('/'), [a, b] = ab.split('-').map(Number), o = []; for (let s = a; s <= b; s += +p) o.push(s); return o; })() : dove.split(',').map(Number);
const { server, port } = await serve(dist, 0, '127.0.0.1');
const b = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await b.newPage(v === 'tel' ? { viewport: { width: 412, height: 915 } } : { viewport: { width: 1280, height: 720 } });
await page.goto(`http://127.0.0.1:${port}/?mute=1&q=alta&percorso=${percorso}`);
const MONDI = { duomo: ['servi', 'lungarno'], signoria: ['uffizi'], ponte: ['ponte'], inferno: ['inferno'] };
await page.waitForFunction((w) => window.permesso?.state === 'title' && w.every((x) => window.permesso.city.ready(x)), MONDI[percorso], { timeout: 60000 });
const r = await page.evaluate(({ metri, vicino, conFoto, giro }) => {
  const g = window.permesso, gl = g.renderer.getContext(), out = [];
  g.renderer.setAnimationLoop(null);
  g.home(); g.start(undefined, 77); g.bot = g.makeBot('perfetto', g.course, 77);
  const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
  const leggi = () => { const b = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
  const c = g.cam.cam, giu = (n) => { c.near = n; c.updateProjectionMatrix(); g.renderer.render(g.view.scene, c); return leggi(); };
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const cx = cv.getContext('2d');
  for (const s of metri) {
    let n = 0; while (g.sim.s < s && g.state === 'run' && n++ < 60000) g.tick(1 / 60, false);
    g.tick(0.0001, true);
    if (giro) { const h = g.view.hero, cm = g.cam; cm.front = 1; cm.frontSpin = giro === 2 ? -0.2 : 0.2; cm.pull = 0.55; cm.update(0, h.x, h.z, g.view.cameraYaw(g.sim.s), g.sim.x); g.city.update(0, 50, g.sim.s, c); g.renderer.render(g.view.scene, c); cm.front = 0; cm.pull = 0; }
    const A = giu(vicino), B = giu(vicino * 1.13), D = giu(vicino * 1.29); c.near = 0.4; c.updateProjectionMatrix();
    let k = 0, sx = 0, dx = 0; const im = conFoto ? cx.createImageData(W, H) : null, q = [1e9, -1, 1e9, -1];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4, e = Math.max(Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]), Math.abs(A[i] - D[i]) + Math.abs(A[i + 1] - D[i + 1]) + Math.abs(A[i + 2] - D[i + 2]));
      const male = e > 24;
      if (male) { k++; if (x < W / 2) sx++; else dx++; q[0] = Math.min(q[0], x); q[1] = Math.max(q[1], x); q[2] = Math.min(q[2], H - y); q[3] = Math.max(q[3], H - y); }
      if (im) { const j = ((H - 1 - y) * W + x) * 4; im.data[j] = male ? 255 : A[i] * 0.45; im.data[j + 1] = male ? 0 : A[i + 1] * 0.45; im.data[j + 2] = male ? 255 : A[i + 2] * 0.45; im.data[j + 3] = 255; }
    }
    let f = null; if (im && k > 20) { cx.putImageData(im, 0, 0); f = cv.toDataURL('image/jpeg', 0.9); }
    out.push({ s: Math.round(g.sim.s), k, sx, dx, q, f });
  }
  return { out, W, H, bit: gl.getParameter(gl.DEPTH_BITS) };
}, { metri, vicino: +vicino, conFoto: !!foto, giro: +giro });
console.log(`${percorso} ${v} ${r.W}x${r.H} profondità ${r.bit} bit, vicino ${vicino}`);
for (const o of r.out) { if (o.k > 5) console.log(`  ${String(o.s).padStart(4)} m  ${String(o.k).padStart(6)} px  sx ${o.sx} dx ${o.dx}  riquadro x ${o.q[0]}-${o.q[1]} y ${o.q[2]}-${o.q[3]}`); if (o.f) writeFileSync(`${foto}/${percorso}-${v}-${String(o.s).padStart(3, '0')}.jpg`, Buffer.from(o.f.split(',')[1], 'base64')); }
await b.close(); server.close();
