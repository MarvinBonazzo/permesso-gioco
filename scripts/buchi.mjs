/**
 * Cerca i buchi nella città: posti sotto l'orizzonte dove si vede il cielo invece di un muro o del lastricato.
 *   [FOTO=cartella] [QUANTI=14] [FONDALI=1: conta anche i fondali fra una roccia e l'altra] node scripts/buchi.mjs [percorso,percorso] [pc,tel,telo,tavola] [passo in metri]
 * Percorre la strada con le inquadrature vere della corsa e della sconfitta, col cielo dipinto di fucsia.
 */
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { serve } from './statico.mjs';
const QUANTI = +(process.env.QUANTI ?? 14), FOTO = process.env.FOTO;
if (FOTO) mkdirSync(FOTO, { recursive: true });
const [quali = 'duomo,signoria,ponte,inferno', viste = 'pc,tel', passo = '2'] = process.argv.slice(2);
const { server, port } = await serve(process.env.DIST ?? 'dist', 0, '127.0.0.1');
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
const VISTE = { pc: [800, 450], tel: [270, 600], telo: [800, 369], tavola: [450, 600] };
const MONDI = { duomo: ['servi', 'lungarno'], signoria: ['uffizi'], ponte: ['ponte'], inferno: ['inferno'] };
let male = 0;
await Promise.all(quali.split(',').flatMap((p) => viste.split(',').map(async (v) => {
  const page = await browser.newPage({ viewport: { width: VISTE[v][0], height: VISTE[v][1] } });
  await page.goto(`http://127.0.0.1:${port}/?mute=1&q=alta&percorso=${p}`);
  await page.waitForFunction((w) => window.permesso?.state === 'title' && w.every((x) => window.permesso.city.ready(x)), MONDI[p], { timeout: 60000 });
  const r = await page.evaluate(([passo, fondali]) => {
    const g = window.permesso, gl = g.renderer.getContext(), out = [];
    g.renderer.setAnimationLoop(null);
    const dipinti = new Set();
    const dipingi = () => g.view.scene.traverse((o) => {
      const m = o.material;
      if (o.userData.fondale && fondali && !dipinti.has(o)) { dipinti.add(o); o.material = m.clone(); o.material.fragmentShader = 'void main(){ gl_FragColor = vec4(1.0, 0.0, 1.0, 1.0); }'; return; } // anche dove si vede solo il fondale dietro alle rocce
      if (!(m?.uniforms?.uForza?.value === 1 || m?.uniforms?.uStelle) || dipinti.has(m)) return;      // quello riflesso nell'acqua resta com'è
      dipinti.add(m); m.fragmentShader = 'void main(){ gl_FragColor = vec4(1.0, 0.0, 1.0, 1.0); }'; m.needsUpdate = true;
    });
    const guarda = (nome, ferma) => {
      dipingi();
      if (ferma) { g.city.update(0, g.time, g.sim.s, g.cam.cam); g.renderer.render(g.view.scene, g.cam.cam); }
      else g.tick(0.0001, true);
      const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, b = new Uint8Array(W * H * 4), c = g.cam.cam;
      gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b);
      c.updateMatrixWorld();
      const V = c.position.constructor, o = new V(), d = new V();
      let n = 0; const q = [1e9, -1e9, 1e9, -1e9], schermo = [1e9, -1e9, 1e9, -1e9];
      for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
        const i = (y * W + x) * 4;
        if (b[i] < 245 || b[i + 1] > 12 || b[i + 2] < 245) continue;
        d.set((2 * (x + 0.5)) / W - 1, (2 * (y + 0.5)) / H - 1, 0.5).unproject(c).sub(o.setFromMatrixPosition(c.matrixWorld)).normalize();
        if (d.y > (fondali ? 0.35 : -0.03)) continue;
        n++;
        const t = -o.y / d.y, X = o.x + d.x * t, Z = o.z + d.z * t;
        q[0] = Math.min(q[0], X); q[1] = Math.max(q[1], X); q[2] = Math.min(q[2], Z); q[3] = Math.max(q[3], Z);
        schermo[0] = Math.min(schermo[0], x / W); schermo[1] = Math.max(schermo[1], x / W); schermo[2] = Math.min(schermo[2], 1 - y / H); schermo[3] = Math.max(schermo[3], 1 - y / H);
      }
      if (n > 2) out.push({ nome, n, terra: q.map((k) => +k.toFixed(1)), schermo: schermo.map((k) => +k.toFixed(2)), foto: g.renderer.domElement.toDataURL('image/jpeg', 0.85) });
    };
    g.home(); g.start(undefined, 77);
    g.bot = g.makeBot('perfetto', g.course, 77);
    let prossimo = 1, giri = 0, k = 0;
    while (g.state === 'run' && giri++ < 60000) {
      g.tick(1 / 60, false);
      if (g.sim.s < prossimo) continue;
      prossimo += passo;
      const s = Math.round(g.sim.s);
      guarda(`${s} m`);
      if (k++ % 3) continue;
      // il giro della camera nella sconfitta, contro il muro a sinistra, in mezzo e a destra
      const c = g.cam, h = g.view.hero, vero = g.sim.x, folla = g.sim.tourists.splice(0), yaw = c.cam.rotation.y, rx = Math.cos(yaw), rz = -Math.sin(yaw);
      for (const x of [-1.9, 0, 1.9]) for (const f of [0.01, 0.2, 0.4, 0.6, 0.8, 1]) {
        c.front = f;
        c.update(0, h.x + rx * (x - vero), h.z + rz * (x - vero), yaw, x);
        if (f > 0.1) guarda(`${s} m, sconfitta ${f} da ${x}`, true);
      }
      c.front = 0;
      g.sim.tourists.push(...folla);
    }
    for (let i = 0; i < 6; i++) { for (let j = 0; j < 40; j++) g.tick(1 / 60, false); guarda(`arrivo +${((i + 1) * 0.67).toFixed(1)} s (${g.state})`); }
    return { out, stato: g.state, viste: dipinti.size };
  }, [+passo, !!process.env.FONDALI]);
  male += r.out.length;
  console.log(`${p} ${v}: ${r.out.length ? r.out.length + ' viste con buchi' : 'nessun buco'} (${r.stato}, cieli ${r.viste})`);
  for (const [i, x] of r.out.sort((a, b) => b.n - a.n).slice(0, QUANTI).entries()) {
    if (FOTO) writeFileSync(`${FOTO}/${p}-${v}-${String(i + 1).padStart(2, '0')}.jpg`, Buffer.from(x.foto.split(',')[1], 'base64'));
    console.log(`   ${x.nome.padEnd(30)} ${String(x.n).padStart(5)} px  terra x ${x.terra[0]}..${x.terra[1]} z ${x.terra[2]}..${x.terra[3]}  schermo ${x.schermo.join(' ')}`);
  }
  await page.close();
})));
await browser.close();
server.close();
process.exit(male ? 1 : 0);
