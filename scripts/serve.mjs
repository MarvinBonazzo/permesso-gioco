/**
 * Avvia il gioco sul PC e mostra il QR per aprirlo dal telefono sulla stessa rete Wi-Fi.
 *   node scripts/serve.mjs [--porta 5173] [--apri] [--zitto]
 */
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { networkInterfaces } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import qrcode from 'qrcode-generator';
import { serve } from './statico.mjs';

const args = process.argv.slice(2);
const val = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const zitto = args.includes('--zitto');
const dist = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
if (!existsSync(join(dist, 'index.html'))) {
  console.error('Manca la cartella dist: esegui prima "npm run build".');
  process.exit(1);
}

/** L'indirizzo del PC sulla rete di casa: prima Wi-Fi ed Ethernet veri, mai le schede virtuali. */
function indirizzo() {
  const voto = (nome, ip) => {
    if (/virtual|vethernet|vmware|vbox|wsl|hyper-v|docker|tailscale|zerotier|vpn|loopback|bluetooth/i.test(nome)) return -1;
    let v = 0;
    if (/wi-?fi|wlan|wireless/i.test(nome)) v += 3;
    if (/ethernet|^en|^eth/i.test(nome)) v += 2;
    if (ip.startsWith('192.168.')) v += 3;
    else if (ip.startsWith('10.') || /^172\.(1[6-9]|2\d|3[01])\./.test(ip)) v += 2;
    if (ip.startsWith('169.254.')) v = -1;
    return v;
  };
  return Object.entries(networkInterfaces())
    .flatMap(([nome, a]) => (a ?? []).filter((x) => x.family === 'IPv4' && !x.internal).map((x) => ({ ip: x.address, v: voto(nome, x.address) })))
    .filter((x) => x.v >= 0)
    .sort((a, b) => b.v - a.v)[0]?.ip ?? null;
}

let porta = Number(val('--porta', 5173)), avviato;
for (let i = 0; ; i++) {
  try {
    avviato = await serve(dist, porta);
    break;
  } catch (e) {
    if (e.code !== 'EADDRINUSE' || i > 20 || args.includes('--porta')) throw e;
    porta++;
  }
}

const ip = indirizzo();
const rete = ip ? `http://${ip}:${avviato.port}/` : null;
const qui = `http://localhost:${avviato.port}/${rete ? `?telefono=${encodeURIComponent(rete)}` : ''}`;
if (!zitto) {
  console.log('\n  PERMESSO!\n');
  console.log(`  Sul PC:        http://localhost:${avviato.port}/`);
  if (rete) {
    console.log(`  Dal telefono:  ${rete}   (stessa rete Wi-Fi: inquadra il codice)\n`);
    const q = qrcode(0, 'M');
    q.addData(rete);
    q.make();
    console.log(q.createASCII(1, 2).split('\n').map((r) => '  ' + r).join('\n'));
    console.log('\n  Se Windows chiede il permesso per la rete, premi "Consenti": serve solo al telefono.');
  } else console.log('  Nessuna rete trovata: dal telefono non si apre, sul PC sì.');
  console.log('  Per chiudere il gioco chiudi questa finestra.\n');
}
if (args.includes('--apri') && !process.env.PERMESSO_NON_APRIRE) {
  const [cmd, a] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', qui.replace(/&/g, '^&')]] : process.platform === 'darwin' ? ['open', [qui]] : ['xdg-open', [qui]];
  spawn(cmd, a, { stdio: 'ignore', detached: true }).on('error', () => console.log(`  Apri a mano: ${qui}`)).unref();
}
