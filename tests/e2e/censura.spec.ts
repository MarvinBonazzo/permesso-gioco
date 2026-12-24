import { mkdirSync, writeFileSync } from 'node:fs';
import { apri, expect, test } from './base';

/**
 * La censura deve coprire il bacino in ogni fotogramma e da ogni angolo.
 * Prova di geometria: ogni vertice del corpo legato al bacino (più l'attaccatura delle gambe) sta dentro il rettangolo del mosaico.
 * Prova sui pixel: dentro il rettangolo ci sono solo i colori del mosaico. In più, un foglio di provini da guardare.
 */
const POSTI = { duomo: [60, 200, 350, 480, 570], signoria: [60, 300, 420, 470], ponte: [60, 215, 320, 470], inferno: [60, 300, 460, 570] };
const MONDO = { duomo: 'lungarno', signoria: 'uffizi', ponte: 'ponte', inferno: 'inferno' };

for (const percorso of ['duomo', 'signoria', 'ponte', 'inferno'] as const) test(`il mosaico copre sempre: ${percorso}`, async ({ page }, info) => {
  await apri(page, `q=media&percorso=${percorso}`);
  await page.waitForFunction((w) => window.permesso.city.ready(w), MONDO[percorso], { timeout: 40_000 });
  const esito = await page.evaluate(async ({ posti, lungo }) => {
    const g = window.permesso, view = g.view;
    g.renderer.setAnimationLoop(null);
    document.getElementById('ui')!.style.display = 'none';
    const geo = view.heroBody.group.children.find((c: any) => c.renderOrder === 5).geometry;
    const pos = geo.getAttribute('position'), si = geo.getAttribute('skinIndex');
    // vertici del bacino e dell'inguine: dal cavallo a poco sopra le anche
    const punti: number[] = [];
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i), x = pos.getX(i);
      if (y > 0.5 && y < 0.7 && Math.abs(x) < 0.17) punti.push(i);
    }
    const gl = g.renderer.getContext();
    const fuori: string[] = [], macchie: string[] = [];
    let fotogrammi = 0, angoli = 0, pixel = 0, margine = 1;
    const V = g.v.constructor, W = innerWidth, H = innerHeight;
    const colori: number[][] = view.censor.colori;

    const controlla = (cam: any, chi: string): { x0: number; x1: number; y0: number; y1: number } => {
      cam.updateMatrixWorld(true);
      const u = view.censor.mat.uniforms, p = u.pop.value;
      const c = u.center.value.clone().applyMatrix4(cam.matrixWorldInverse);
      const A = new V(c.x - u.size.value.x * p, c.y - u.size.value.y * p, c.z).applyMatrix4(cam.projectionMatrix);
      const B = new V(c.x + u.size.value.x * p, c.y + u.size.value.y * p, c.z).applyMatrix4(cam.projectionMatrix);
      if (!view.censor.mesh.visible) fuori.push(`${chi}: mosaico spento`);
      const d = view.store.data, o = view.store.rowOffset(0), q = new V();
      for (const i of punti) {
        const b = o + si.getX(i) * 12, x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        q.set(d[b] * x + d[b + 1] * y + d[b + 2] * z + d[b + 3], d[b + 4] * x + d[b + 5] * y + d[b + 6] * z + d[b + 7], d[b + 8] * x + d[b + 9] * y + d[b + 10] * z + d[b + 11]).project(cam);
        const m = Math.min(q.x - A.x, B.x - q.x, q.y - A.y, B.y - q.y);
        margine = Math.min(margine, m);
        if (m < 0) { fuori.push(`${chi}: vertice ${i} fuori di ${(-m).toFixed(3)}`); break; }
      }
      return { x0: A.x, x1: B.x, y0: A.y, y1: B.y };
    };
    const leggi = (r: { x0: number; x1: number; y0: number; y1: number }, chi: string): void => {
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, buf = new Uint8Array(4);
      for (let i = 1; i < 12; i++) for (let j = 1; j < 10; j++) {
        const nx = r.x0 + ((r.x1 - r.x0) * i) / 12, ny = r.y0 + ((r.y1 - r.y0) * j) / 10;
        if (Math.abs(nx) > 0.99 || Math.abs(ny) > 0.99) continue;
        gl.readPixels(Math.floor((nx * 0.5 + 0.5) * w), Math.floor((ny * 0.5 + 0.5) * h), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, buf);
        pixel++;
        const ok = colori.some((c) => { const k = [buf[0] / 255 / c[0], buf[1] / 255 / c[1], buf[2] / 255 / c[2]]; const m = (k[0] + k[1] + k[2]) / 3; return m > 0.9 && m < 1.09 && k.every((v) => Math.abs(v - m) < 0.03); });
        if (!ok) macchie.push(`${chi}: ${buf[0]},${buf[1]},${buf[2]}`);
      }
    };

    const foglio = document.createElement('canvas');
    const cw = 300, ch = Math.round((cw * H) / W), col = Math.max(4, Math.round(1500 / cw));
    const provini: HTMLCanvasElement[] = [];
    const scatta = (): void => {
      const k = document.createElement('canvas');
      k.width = cw; k.height = ch;
      k.getContext('2d')!.drawImage(g.canvas, 0, 0, cw, ch);
      provini.push(k);
    };

    for (const dove of posti) {
      g.libera = null;
      g.home(); g.start(undefined, 40 + dove);
      g.bot = g.makeBot('perfetto', g.course, 40 + dove);
      let n = 0;
      while (g.sim.s < dove && n++ < 60000) g.tick(1 / 60, false);
      // vicino all'arrivo non c'è posto per sei urti: ci si arriva già in mutande
      if (dove > lungo - 100) { g.sim.worn = 1; view.reset(1); }
      g.bot = { think: (sim: any) => { let x = null, d = 1e9; for (const t of sim.tourists) { const q = t.s - sim.s; if (q > 0 && q < d) { d = q; x = t.x; } } return { target: x, dir: 0 }; } };
      while (g.state === 'run' && n++ < 90000) g.tick(1 / 60, false);
      if (g.state !== 'lost') { fuori.push(`${dove} m: non ha perso`); continue; }
      // dal primo istante a sette secondi, ogni fotogramma
      for (let i = 0; i < 420; i++) {
        const disegna = i < 6 || i % 14 === 0;
        g.tick(1 / 60, disegna);
        fotogrammi++;
        const r = controlla(g.cam.cam, `${dove} m, ${(i / 60).toFixed(2)} s`);
        if (disegna) { leggi(r, `${dove} m, ${(i / 60).toFixed(2)} s`); if (i === 2 || i === 28 || i === 42 || i === 56 || i === 98) scatta(); }
      }
      // poi un giro completo attorno, da terra e dall'alto
      const e = view.hero;
      for (let k = 0; k < 36; k++) {
        const a = (k / 12) * Math.PI * 2, su = [0.35, 1.5, 3.4][Math.floor(k / 12)], R = [2.2, 1.7, 1.3][Math.floor(k / 12)];
        g.libera = { x: e.x + Math.sin(a) * R, y: su, z: e.z + Math.cos(a) * R, a: e.x, b: 0.7, c: e.z, f: 55 };
        g.tick(1 / 60, true);
        angoli++;
        const r = controlla(g.cam.cam, `${dove} m, giro ${k}`);
        leggi(r, `${dove} m, giro ${k}`);
        if (k % 4 === 1) scatta();
      }
      await new Promise((ok) => setTimeout(ok));
    }
    foglio.width = cw * col;
    foglio.height = ch * Math.ceil(provini.length / col);
    const c2 = foglio.getContext('2d')!;
    provini.forEach((k, i) => c2.drawImage(k, (i % col) * cw, Math.floor(i / col) * ch));
    return { punti: punti.length, fotogrammi, angoli, pixel, margine, fuori: fuori.slice(0, 5), macchie: macchie.slice(0, 5), nFuori: fuori.length, nMacchie: macchie.length, foglio: foglio.toDataURL('image/jpeg', 0.85) };
  }, { posti: POSTI[percorso], lungo: percorso === 'duomo' || percorso === 'inferno' ? 600 : 500 });
  mkdirSync('shots', { recursive: true });
  writeFileSync(`shots/censura-${percorso}-${info.project.name}.jpg`, Buffer.from(esito.foglio.split(',')[1], 'base64'));
  console.log(info.project.name, JSON.stringify({ ...esito, foglio: undefined }));
  expect(esito.punti).toBeGreaterThan(80);
  expect(esito.fuori).toEqual([]);
  expect(esito.nMacchie).toBe(0);
});
