/** Fotografa i personaggi in passerella: node scripts/sfilata.mjs <file con la scaletta .mjs> <cartella>. La scaletta esporta [{nome, figure, quadro}]. */
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createServer } from 'vite';
const [scaletta, out = 'shots/sfilata'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const { default: scene } = await import(pathToFileURL(resolve(scaletta)).href);
const vite = await createServer({ server: { port: 0, host: '127.0.0.1', watch: null }, optimizeDeps: { entries: ['scripts/sfilata.html'], include: ['three'] }, logLevel: 'error', cacheDir: '.cache/vite-sfilata' });
await vite.listen();
const url = `http://127.0.0.1:${vite.httpServer.address().port}/scripts/sfilata.html`;
const b = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await b.newPage();
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(`[${m.type()}]`, m.text().slice(0, 600)); });
page.on('pageerror', (e) => console.log('[pagina]', e.message));
await page.goto(url);
await page.waitForFunction(() => document.title === 'pronta', null, { timeout: 30000 });
for (const s of scene) {
  await page.setViewportSize({ width: s.quadro.w, height: s.quadro.h });
  await page.evaluate(({ figure, quadro }) => window.sfila(figure, quadro), s);
  await page.screenshot({ path: `${out}/${s.nome}.png` });
}
console.log(scene.map((s) => s.nome).join(' '));
await b.close();
await vite.close();
process.exit(0);
