import { defineConfig } from '@playwright/test';

const gpu = {
  channel: 'chromium',
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'],
};
const PORTA = 4173;
/** SITO=https://.../permesso-gioco/ prova il gioco pubblicato invece di quello in `dist`. */
const SITO = process.env.SITO;

/** Il gioco vero, pubblicato in `dist`, giocato su quattro finestre: due motori, PC e telefono. */
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 90_000,
  fullyParallel: true,
  workers: 4,
  reporter: [['list']],
  // le prove leggono i testi italiani; l'inglese ha le sue in `lingua.spec.ts`
  use: { baseURL: SITO ?? `http://127.0.0.1:${PORTA}/`, locale: 'it-IT' },
  webServer: SITO ? undefined : { command: `node scripts/serve.mjs --porta ${PORTA} --zitto`, url: `http://127.0.0.1:${PORTA}/`, reuseExistingServer: true },
  projects: [
    { name: 'chromium-pc', use: { browserName: 'chromium', launchOptions: gpu, viewport: { width: 1280, height: 720 } } },
    { name: 'chromium-telefono', use: { browserName: 'chromium', launchOptions: gpu, viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
    { name: 'webkit-pc', use: { browserName: 'webkit', viewport: { width: 1280, height: 720 } } },
    { name: 'webkit-telefono', use: { browserName: 'webkit', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true } },
  ],
});
