/**
 * Disegna l'icona del gioco (la faccia del protagonista) e le sue copie PNG per la schermata Home dei telefoni.
 *   node scripts/icone.mjs
 */
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { RITRATTO } from '../src/ui/icons.ts';

const stile = `<style>
g,path,ellipse,circle{stroke:#1c100b;stroke-width:1.7;stroke-linejoin:round}
.pelle{fill:#f3c09c}.azzurro{fill:#8fc1f0}.rosso{fill:#d3121b}.capelli{fill:#5b3519}.sciarpa{fill:#9b2bff}.naso{fill:#ef9f80}.bocca{display:none}.occhi circle{fill:#fff;stroke:#b87a58;stroke-width:1}.occhi .pupilla{fill:#1c100b;stroke:none;r:2.2px}.ciglia,.sorriso{fill:none;stroke-width:2;stroke-linecap:round}
</style>`;
const corpo = RITRATTO.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
/** raggi dietro alla testa, come sui cartelloni delle sagre */
const raggi = Array.from({ length: 12 }, (_, i) => {
  const a = (i * Math.PI) / 6, b = a + Math.PI / 12, r = 62;
  return `M32 36L${(32 + Math.cos(a) * r).toFixed(1)} ${(36 + Math.sin(a) * r).toFixed(1)} ${(32 + Math.cos(b) * r).toFixed(1)} ${(36 + Math.sin(b) * r).toFixed(1)}z`;
}).join('');
/** `tondo` = angoli smussati; `k` = grandezza della faccia (più piccola dove il telefono ritaglia l'icona) */
const icona = (tondo, k) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><clipPath id="q"><rect width="64" height="64" rx="${tondo ? 14 : 0}"/></clipPath></defs>${stile}<g clip-path="url(#q)" style="stroke:none"><rect width="64" height="64" style="fill:#ffb71b;stroke:none"/><path d="${raggi}" style="fill:#ffd24a;stroke:none"/><g transform="translate(32 ${k > 0.95 ? 66 : 64}) scale(${k}) translate(-32 -${k > 0.95 ? 64 : 62})">${corpo}</g></g></svg>`;

writeFileSync('public/icona.svg', icona(true, 1.2));
const b = await chromium.launch();
for (const [nome, lato, svg] of [
  ['icona-180.png', 180, icona(false, 1.12)],
  ['icona-192.png', 192, icona(true, 1.2)],
  ['icona-512.png', 512, icona(true, 1.2)],
  ['icona-ritaglio-512.png', 512, icona(false, 0.97)],
]) {
  const page = await b.newPage({ viewport: { width: lato, height: lato } });
  await page.setContent(`<style>*{margin:0}svg{display:block;width:${lato}px;height:${lato}px}</style>${svg}`);
  await page.screenshot({ path: `public/${nome}`, omitBackground: true });
  await page.close();
}
await b.close();

writeFileSync('public/manifest.webmanifest', JSON.stringify({
  name: 'Permesso!',
  short_name: 'Permesso!',
  description: 'Attraversa Firenze a piedi prima che si freddi il lampredotto.',
  lang: 'it',
  id: './',
  start_url: './',
  scope: './',
  display: 'fullscreen',
  display_override: ['fullscreen', 'standalone'],
  orientation: 'any',
  background_color: '#3b1a63',
  theme_color: '#3b1a63',
  categories: ['games'],
  icons: [
    { src: './icona.svg', sizes: 'any', type: 'image/svg+xml' },
    { src: './icona-192.png', sizes: '192x192', type: 'image/png' },
    { src: './icona-512.png', sizes: '512x512', type: 'image/png' },
    { src: './icona-ritaglio-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
}, null, 2) + '\n');
