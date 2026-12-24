/**
 * Fotografa il gioco in punti precisi, senza aspettare il tempo reale.
 *   node scripts/foto.mjs <cartella> <scena,scena,...> [pc,tel,telo] [query]
 * Scene: c<x>_<y>_<z>_<mira x>_<y>_<z>_<campo> (camera libera sul Lungarno, `v` al posto di `c` per via dei Servi) | titolo | s<metri>[v<vestiti>][p = parla] | perso | vinto | vestiti<n> (corsa con n vestiti) | livello<n>
 */
import { chromium, webkit } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { serve } from './statico.mjs';

const [out = 'shots', scenes = 'titolo,s20', views = 'pc,tel', query = ''] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const VIEW = {
  pc: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 },
  hd: { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 },
  tel: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
  telo: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
};
const engine = process.env.MOTORE === 'webkit' ? webkit : chromium;
const { server, port } = await serve(process.env.DIST ?? 'dist', 0, '127.0.0.1');
const url = `http://127.0.0.1:${port}/`;
const browser = await engine.launch(engine === chromium ? { channel: 'chromium', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] } : {});
const jobs = views.split(',').map(async (vn) => {
  const o = { ...VIEW[vn] };
  if (engine === webkit) delete o.isMobile;
  const ctx = await browser.newContext(o);
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(`[${m.type()}] ${m.text().slice(0, 400)}`); });
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(`${url}?mute=1&q=alta&${query}`, { timeout: 20000 });
  await page.waitForFunction(() => window.permesso?.state === 'title' || window.permesso?.state === 'run', null, { timeout: 40000 });
  await page.waitForFunction(() => ({ duomo: ['servi', 'lungarno'], signoria: ['uffizi'], ponte: ['ponte'], inferno: ['inferno'] })[window.permesso.percorso].every((w) => window.permesso.city.ready(w)), null, { timeout: 40000 }).catch(() => logs.push('città non pronta'));
  const conti = [];
  for (const sc of scenes.split(',')) {
    await page.evaluate(async (sc) => {
      const g = window.permesso;
      g.renderer.setAnimationLoop(null);
      const { makeBot } = g;
      const seed = 77;
      const run = (until, dt = 1 / 60) => { let n = 0; while (!until() && n++ < 60 * 400) g.tick(dt, false); };
      const worn = /v(\d)p?$/.exec(sc)?.[1];
      if (sc === 'titolo') { g.home(); for (let i = 0; i < 150; i++) g.tick(1 / 60, false); }
      else if (/^[cv]-?\d/.test(sc)) {
        const [x, y, z, a, b, c, f] = sc.slice(1).split('_').map(Number);
        const s0 = g.percorso === 'ponte' || g.percorso === 'inferno' ? Math.max(5, Math.min(g.percorso === 'ponte' ? 495 : 595, 100 - z)) : g.percorso !== 'duomo' ? (z > -290 ? 200 : 440) : sc[0] === 'c' ? 400 : 60;
        g.home(); g.start(undefined, seed); g.sim.tourists.length = 0; g.sim.s = s0; g.tick(1 / 60, false);
        g.libera = { x, y, z, a, b, c, f };
        document.getElementById('ui').style.display = 'none';
      } else {
        g.libera = null;
        document.getElementById('ui').style.display = '';
        g.home();
        g.start(undefined, seed);
        g.bot = makeBot('perfetto', g.course, seed);
        if (worn) { g.sim.worn = +worn; g.view.reset(+worn, g.course); g.ui.setWorn(+worn, false); }
        const m = /^s([\d.]+)/.exec(sc);
        if (m) run(() => g.sim.s >= +m[1]);
        if (sc.startsWith('perso')) {
          const at = /^perso([\d.]+)?/.exec(sc)[1], dove = +(/@(\d+)/.exec(sc)?.[1] ?? 130);
          run(() => g.sim.s >= dove);
          if (/@/.test(sc)) g.sim.worn = 1; // si perde al primo urto, cioè lì e non sei urti più avanti
          g.bot = { think: (sim) => { let b = null, d = 1e9; for (const t of sim.tourists) { const q = t.s - sim.s; if (q > 0 && q < d) { d = q; b = t.x; } } return { target: b, dir: 0 }; } };
          run(() => g.state === 'lost');
          const T = at ? +at : 2.6;
          for (let t = 0; t < T; t += 1 / 60) g.tick(1 / 60, false);
        }
        if (sc.startsWith('vinto')) { const T = +(/^vinto([\d.]+)?/.exec(sc)[1] ?? 3.4); run(() => g.state === 'won'); for (let t = 0; t < T; t += 1 / 60) g.tick(1 / 60, false); }
      }
      if (sc === 'allenamento') { g.save.reached = 4; g.ui.on.training(); }
      if (sc === 'crediti') g.ui.on.credits();
      if (sc.includes('foto')) { const m = await g.condividi(); const i = new Image(); i.src = m.toDataURL('image/jpeg', 0.9); await i.decode(); i.id = 'provafoto'; i.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;object-fit:contain;background:#000;z-index:99'; document.body.append(i); }
      else document.querySelectorAll('#provafoto').forEach((e) => e.remove());
      if (sc.startsWith('pausa')) { run(() => g.sim.s >= 20); g.pause(); }
      if (sc.startsWith('carta')) run(() => g.sim.s >= +sc.slice(5));
      if (!/^(perso|vinto|titolo|carta)/.test(sc)) g.ui.hideCards();
      // una `p` in fondo: fa parlare il protagonista
      if (/^s.*p$/.test(sc)) { g.ui.say(worn === '6' || !worn ? 'Lasciate ogni selfie, voi ch’entrate!' : ['', 'I pantaloni! Icché vu guardate?', 'Le scarpe no! Le pietre scottano!', 'L’è pelo, un l’è un tappeto!', 'La veste! Settecent’anni che la porto!', 'Oh, son poeta, no insalata!'][+worn], 3); g.tick(0.02, false); }
      g.tick(1 / 60, true);
    }, sc);
    await page.waitForTimeout(sc.startsWith('perso') || sc.startsWith('vinto') ? 700 : 260);
    await page.evaluate(() => window.permesso.tick(0.0001, true));
    conti.push(sc + ' ' + (await page.evaluate(() => { const i = window.permesso.renderer.info.render; return `${i.calls}/${Math.round(i.triangles / 1000)}k`; })));
    await page.screenshot({ path: `${out}/${sc.replace(/[.@]/g, '_')}-${vn}.png` });
  }
  const info = await page.evaluate(() => ({ gpu: (() => { const gl = window.permesso.renderer.getContext(); const e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?'; })() }));
  console.log(vn, conti.join(', '), '|', info.gpu.replace(/^ANGLE \(|\)$/g, '').slice(0, 44), logs.length ? '\n' + [...new Set(logs)].join('\n') : 'nessun errore');
  await ctx.close();
});
await Promise.all(jobs);
await browser.close();
server.close();
process.exit(0);
