/**
 * Dai file grezzi di Blender (.cache/uscita/<luogo>) a quelli del gioco (public/citta/<luogo>):
 * texture KTX2 (ETC1S o UASTC secondo il tipo) e modelli quantizzati e compressi con meshopt.
 *   node scripts/impacchetta.mjs <luogo> [nomi...]
 */
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import { existsSync, statSync } from 'node:fs';
import { fork } from 'node:child_process';
import path from 'node:path';
import sharp from 'sharp';

const T = '.cache/tex/';
const fac = ['14', '16', '18', '22', '26', '27', '28', '32', '33', '34', '36', '37', '42', '45', '47', 'volta'];
/** nome in uscita -> [sorgente, modo, qualità, scala?] ; modo: e = ETC1S, u = UASTC */
export const LISTE = {
  servi: Object.fromEntries([
    ...fac.map((k) => [`f_${k}`, [`${T}f_${k}.png`, 'e', 190]]),
    ['strada', [`${T}strada_servi.png`, 'e', 220]],
    ['kit', [`${T}kit.png`, 'e', 220]],
    ['duomo', [`${T}duomo.png`, 'e', 240]],
    ['luce_f', ['.cache/uscita/servi/luce_f.png', 'e', 200]],
    ['luce_s', ['.cache/uscita/servi/luce_s.png', 'e', 230]],
  ]),
  lungarno: Object.fromEntries([
    ...['uff', 'uffe', 'cas_s', 'cas_e', 's35a', 's25a', 'cor', 'nob', 'corr'].map((k) => [`f_${k}`, [`${T}f_${k}.png`, 'e', 200]]),
    ['strada', [`${T}strada_lung.png`, 'e', 220]],
    ['pietre', [`${T}pietre.png`, 'e', 230]],
    ['banco', [`${T}banco.png`, 'e', 235]],
    ['riva', [`${T}riva.png`, 'e', 235]],
    ['pv', [`${T}pv.png`, 'e', 245]],
    ['luce_f', ['.cache/uscita/lungarno/luce_f.png', 'e', 200]],
    ['luce_s', ['.cache/uscita/lungarno/luce_s.png', 'e', 230]],
  ]),
  uffizi: Object.fromEntries([
    ...['uffizi', 'pv', 'gen', 'case', 'nord', 'lan'].map((k) => [`f_${k}`, [`${T}f_${k}.png`, 'e', 205]]),
    ['strada', [`${T}strada_uff.png`, 'e', 220]],
    ['pezzi', [`${T}pezzi.png`, 'e', 235]],
    ['banchino', [`${T}banchino.png`, 'e', 215]],
    ['luce_f', ['.cache/uscita/uffizi/luce_f.png', 'e', 200]],
    ['luce_s', ['.cache/uscita/uffizi/luce_s.png', 'e', 230]],
  ]),
  ponte: Object.fromEntries([
    ['botteghe', [`${T}botteghe.png`, 'e', 235]],
    ['muri', [`${T}muri.png`, 'e', 225]],
    ['rive', [`${T}riva2.png`, 'e', 215]],
    ['luce_f', ['.cache/uscita/ponte/luce_f.png', 'e', 215]],
    ['luce_s', ['.cache/uscita/ponte/luce_s.png', 'e', 230]],
  ]),
  inferno: Object.fromEntries([
    ['rocce', [`${T}inf_rocce.png`, 'e', 195]],
    ['mura', [`${T}inf_mura.png`, 'e', 220]],
    ['lastre', [`${T}inf_lastre.png`, 'e', 200, 0.5]],
    ['ghiaccio', [`${T}inf_ghiaccio.png`, 'e', 200, 0.5]],
    ['lava', [`${T}inf_lava.png`, 'e', 200, 0.5]],
    ['luce_f', ['.cache/uscita/inferno/luce_f.png', 'e', 220]],
    ['luce_s', ['.cache/uscita/inferno/luce_s.png', 'e', 235]],
  ]),
};

async function texture(src, dst, modo, q, scala) {
  const { encodeToKTX2 } = await import('ktx2-encoder');
  let img = sharp(src).removeAlpha();
  if (scala) { const m = await sharp(src).metadata(); img = img.resize(Math.round((m.width * scala) / 4) * 4, Math.round((m.height * scala) / 4) * 4, { kernel: 'lanczos3' }); }
  const png = await img.png({ compressionLevel: 1 }).toBuffer();
  const out = await encodeToKTX2(new Uint8Array(png), {
    isUASTC: modo === 'u', qualityLevel: q, compressionLevel: 2, generateMipmap: true, isPerceptual: true, isSetKTX2SRGBTransferFunc: true, isKTX2File: true,
    needSupercompression: true, uastcLDRQualityLevel: 2, enableRDO: modo === 'u', rdoQualityLevel: 1.2,
    imageDecoder: async (b) => { const { data, info } = await sharp(b).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { data: new Uint8Array(data), width: info.width, height: info.height }; },
  });
  await writeFile(dst, out);
  return out.byteLength;
}

/** Le rocce scansionate hanno molti più triangoli di quanti se ne vedano dalla strada: via quelli che spostano la forma di meno di dodici centimetri.
 * I punti in comune fra due fette restano dove sono, sennò si aprirebbero fessure. */
async function sfoltisci(d) {
  const { MeshoptSimplifier: S } = await import('meshoptimizer');
  await S.ready;
  const fette = d.getRoot().listMeshes().filter((q) => q.getName().startsWith('r_gola')), di = new Map(), chiave = (e) => e.slice(0, 3).map((x) => Math.round(x * 500)).join();
  for (const m of fette) for (const p of m.listPrimitives()) { const pos = p.getAttribute('POSITION'), e = []; for (let j = 0; j < pos.getCount(); j++) { const k = chiave(pos.getElement(j, e)), c = di.get(k); di.set(k, c === undefined || c === m ? m : null); } }
  for (const m of fette) for (const p of m.listPrimitives()) {
    const i = p.getIndices(), pos = p.getAttribute('POSITION'), col = p.getAttribute('COLOR_0'), n = pos.getCount(), k = col.getElementSize();
    const v = new Float32Array(n * 3), a = new Float32Array(n * 3), fermi = new Uint8Array(n), e = [];
    for (let j = 0; j < n; j++) { v.set(pos.getElement(j, e).slice(0, 3), j * 3); fermi[j] = di.get(chiave(e)) === null ? 1 : 0; a.set(col.getElement(j, e).slice(0, Math.min(3, k)), j * 3); }
    const [t, err] = S.simplifyWithAttributes(new Uint32Array(i.getArray()), v, 3, a, 3, [0.1, 0.1, 0.1], fermi, Math.floor(i.getCount() * 0.5 / 3) * 3, 0.12, ['ErrorAbsolute']);
    console.error(m.getName(), i.getCount() / 3, '->', t.length / 3, 'errore', err.toFixed(3));
    i.setArray(new Uint32Array(t));
  }
}

async function modelli(src, dst) {
  const { NodeIO } = await import('@gltf-transform/core');
  const { ALL_EXTENSIONS } = await import('@gltf-transform/extensions');
  const { reorder, quantize, weld, meshopt, prune } = await import('@gltf-transform/functions');
  const { MeshoptEncoder } = await import('meshoptimizer');
  const { Logger } = await import('@gltf-transform/core');
  await MeshoptEncoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
  const d = await io.read(src);
  d.setLogger(new Logger(Logger.Verbosity.ERROR));
  await d.transform(weld());
  await sfoltisci(d);
  await d.transform(reorder({ encoder: MeshoptEncoder, target: 'size' }), quantize({ quantizePosition: 16, quantizeTexcoord: 14, quantizeNormal: 8, quantizeColor: 8, quantizationVolume: 'mesh' }), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 16, quantizeTexcoord: 14, quantizeNormal: 8, quantizeColor: 8 }));
  const b = await io.writeBinary(d);
  await writeFile(dst, b);
  return b.byteLength;
}

if (process.send) {
  process.on('message', async (m) => {
    try { process.send({ n: m.n, kb: Math.round((m.t === 'glb' ? await modelli(m.src, m.dst) : await texture(m.src, m.dst, m.modo, m.q, m.scala)) / 1024) }); } catch (e) { process.send({ n: m.n, err: String(e?.stack ?? e) }); }
  });
} else {
  const [luogo, ...solo] = process.argv.slice(2);
  const out = `public/citta/${luogo}`;
  await mkdir(out, { recursive: true });
  const lavori = [];
  for (const [n, [src, modo, q, scala]] of Object.entries(LISTE[luogo])) {
    const dst = `${out}/${n}.ktx2`;
    if (solo.length ? !solo.includes(n) : existsSync(dst) && statSync(dst).mtimeMs > statSync(src).mtimeMs) continue;
    lavori.push({ n, src, dst, modo, q, scala, peso: (await stat(src)).size });
  }
  const glb = `.cache/uscita/${luogo}/modelli.glb`;
  if (existsSync(glb) && (!solo.length || solo.includes('modelli'))) lavori.push({ n: 'modelli', t: 'glb', src: glb, dst: `${out}/modelli.glb`, peso: 0 });
  lavori.sort((a, b) => b.peso - a.peso);
  const t0 = Date.now();
  await Promise.all(Array.from({ length: Math.min(7, lavori.length) }, () => new Promise((fine) => {
    const p = fork(path.resolve('scripts/impacchetta.mjs'), [], { stdio: ['ignore', 'ignore', 'inherit', 'ipc'] });
    const avanti = () => { const l = lavori.shift(); if (l) p.send(l); else { p.kill(); fine(); } };
    p.on('message', (m) => { console.log(m.n, m.err ?? `${m.kb} KB`); avanti(); });
    avanti();
  })));
  const dati = `.cache/uscita/${luogo}/dati.json`;
  if (existsSync(dati)) await writeFile(`${out}/dati.json`, await readFile(dati));
  console.log('fatto in', ((Date.now() - t0) / 1000).toFixed(1), 's');
}
