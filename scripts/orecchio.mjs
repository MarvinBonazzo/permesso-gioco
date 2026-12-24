/**
 * Registra quello che esce davvero dalle casse, in tempo reale, e lo misura.
 *   node scripts/orecchio.mjs [chromium|webkit] [scene] [cartella]   -> .cache/suoni/gioco_<scena>.wav
 */
import { chromium, webkit } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { serve } from './statico.mjs';
const nome = process.argv[2] ?? 'chromium', motore = nome === 'webkit' ? webkit : chromium;
mkdirSync('.cache/suoni', { recursive: true });
const quali = process.argv[3]?.split(','), dist = process.argv[4] ?? 'dist', coda = process.argv[4] ? '_prima' : '';
const { server, port } = await serve(dist, 0, '127.0.0.1');
const browser = await motore.launch(nome === 'chromium' ? { channel: 'chromium', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=user-gesture-required'] } : {});
const SCENE = { sconfitta: { level: 0, sec: 34, kamikaze: true }, vittoria: { level: 6, sec: 34 }, lungarno: { level: 4, sec: 18 }, menu: { menu: true, sec: 24 }, inizio: { level: 1, sec: 12 }, inferno1: { level: 13, sec: 14 }, inferno2: { level: 14, sec: 14 }, inferno3: { level: 15, sec: 14 }, inferno: { level: 13, sec: 34 }, fine: { level: 6, sec: 12 }, funiculi: { level: 8, sec: 12 }, quadriglia: { level: 11, sec: 12 } };
await Promise.all(Object.entries(SCENE).filter(([n]) => !quali || quali.includes(n)).map(async ([sc, o]) => {
  const ctx = await browser.newContext({ viewport: { width: 480, height: 270 } });
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => logs.push('pageerror ' + e.message));
  await page.goto(`http://127.0.0.1:${port}/?q=bassa&tutto`, { timeout: 20000 });
  await page.waitForFunction(() => window.permesso?.state === 'title' && window.permesso.city.ready('lungarno'), null, { timeout: 30000 });
  await page.mouse.click(400, 40);
  await page.waitForFunction(() => window.permesso.audio.c?.state === 'running' && window.permesso.audio.suoni.folla, null, { timeout: 8000 }).catch(() => logs.push('audio non partito'));
  const r = await page.evaluate(async ({ sc, o }) => {
    const g = window.permesso, a = g.audio, c = a.c;
    const pezzi = [], sp = c.createScriptProcessor(4096, 1, 1), muto = c.createGain();
    muto.gain.value = 0;
    // si ascolta dopo il compressore, come le casse
    const comp = a.uscita; const orecchio = c.createDynamicsCompressor();
    orecchio.threshold.value = -14; orecchio.ratio.value = 5; orecchio.attack.value = 0.004; orecchio.release.value = 0.18;
    comp.connect(orecchio).connect(sp); sp.connect(muto).connect(c.destination);
    sp.onaudioprocess = (e) => pezzi.push(new Float32Array(e.inputBuffer.getChannelData(0)));
    const t0 = c.currentTime, note = [];
    // solo la musica, senza passi né voci: così si misura quella
    if (o.level && o.sec < 15) for (const n of ['effetti', 'voci', 'fondo']) a[n].gain.value = 0;
    if (!o.menu) g.start(o.level || undefined, 77);
    if (!o.menu) g.bot = o.kamikaze ? { think: (sim) => { let b = null, d = 1e9; for (const t of sim.tourists) { const q = t.s - sim.s; if (q > 0 && q < d) { d = q; b = t.x; } } return { target: b, dir: 0 }; } } : g.makeBot('perfetto', g.course, 77);
    let prima = '';
    let somma = 0, quanti = 0;
    const vedi = setInterval(() => { const s = `${g.state} L${g.sim.level.id} v${g.sim.worn}`; if (s !== prima) { note.push([+(c.currentTime - t0).toFixed(2), s]); prima = s; } }, 30);
    await new Promise((ok) => setTimeout(ok, o.sec * 1000));
    clearInterval(vedi); sp.disconnect();
    const n = pezzi.reduce((k, p) => k + p.length, 0), i16 = new Int16Array(n); let k = 0, picco = 0;
    for (const p of pezzi) for (const v of p) { somma += v * v; quanti++; picco = Math.max(picco, Math.abs(v)); i16[k++] = Math.max(-1, Math.min(1, v)) * 32767; }
    let s = ''; const u = new Uint8Array(i16.buffer); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
    return { forza: 10 * Math.log10(somma / quanti), rate: c.sampleRate, n, picco, note, b64: btoa(s), fps: g.quality.fps };
  }, { sc, o });
  const pcm = Buffer.from(r.b64, 'base64'), h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(r.rate, 24); h.writeUInt32LE(r.rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  writeFileSync(`.cache/suoni/gioco_${sc}${coda}.wav`, Buffer.concat([h, pcm]));
  console.log(sc, `${(r.n / r.rate).toFixed(1)} s registrati, picco ${r.picco.toFixed(2)}, forza ${r.forza.toFixed(1)} dB, fps ${r.fps.toFixed(0)}`, JSON.stringify(r.note), logs.length ? logs.join(' | ') : 'nessun errore');
  await ctx.close();
}));
await browser.close(); server.close(); process.exit(0);
