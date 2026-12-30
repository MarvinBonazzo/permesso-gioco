/**
 * In che lingua si gioca: `?lang=it` o `?lang=en` nell'indirizzo, poi l'ultima scelta fatta (la stessa del portfolio, che sta sullo stesso sito),
 * poi la lingua del browser. Si decide una volta sola, all'avvio: per cambiarla la pagina si ricarica.
 */
export type Lingua = 'it' | 'en';
const CHIAVE = 'lang';

function scelta(): Lingua {
  if (typeof document === 'undefined') return 'it'; // le prove senza browser
  const buona = (l: string | null): l is Lingua => l === 'it' || l === 'en';
  const chiesta = new URLSearchParams(location.search).get(CHIAVE);
  if (buona(chiesta)) return chiesta;
  try {
    const salvata = localStorage.getItem(CHIAVE);
    if (buona(salvata)) return salvata;
  } catch {
    // memoria chiusa: si guarda il browser
  }
  return /^it\b/i.test(navigator.language) ? 'it' : 'en';
}
export const LINGUA: Lingua = scelta();
if (typeof document !== 'undefined') document.documentElement.lang = LINGUA;

/** Passa all'altra lingua e riparte. */
export function cambiaLingua(): void {
  try {
    localStorage.setItem(CHIAVE, LINGUA === 'it' ? 'en' : 'it');
  } catch {
    // memoria chiusa: ci pensa l'indirizzo qui sotto
  }
  const u = new URL(location.href);
  u.searchParams.set(CHIAVE, LINGUA === 'it' ? 'en' : 'it');
  location.replace(u);
}

/** 12.345 in italiano, 12,345 in inglese */
export const migliaia = (n: number, lingua: Lingua): string => String(n).replace(/\B(?=(\d{3})+$)/g, lingua === 'it' ? '.' : ',');
export const mille = (n: number): string => migliaia(n, LINGUA);
