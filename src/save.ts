/** Record e preferenze. Se il browser blocca localStorage si gioca lo stesso. */
import { MODI, PERCORSI, type ModoId, type PercorsoId } from './game/levels';

/** quello che si ricorda di un percorso */
export interface Primato {
  bestPoints: number;
  bestWorn: number;
  bestMeters: number;
  wins: number;
  games: number;
  /** ultimo livello raggiunto: apre l'allenamento */
  reached: number;
}
/** I primati del primo percorso stanno direttamente qui, come nella prima versione del gioco; gli altri in `altri`. */
export interface Save extends Primato {
  muted: boolean;
  percorso: ModoId;
  altri: Partial<Record<ModoId, Primato>>;
  /** la botola del percorso segreto si è già fatta vedere */
  botola?: boolean;
  /** con quali regole sono contati i punti */
  regole: number;
}
const KEY = 'permesso.v1';
const REGOLE = 2;
const vuoto = (reached: number): Primato => ({ bestPoints: 0, bestWorn: 0, bestMeters: 0, wins: 0, games: 0, reached });
const nuovo = (): Save => ({ ...vuoto(1), muted: false, percorso: 'duomo', altri: {}, regole: REGOLE });

export function load(): Save {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s: Save = { ...nuovo(), regole: 1, ...(JSON.parse(raw) as Partial<Save>) };
      if (!MODI.includes(s.percorso)) s.percorso = 'duomo';
      if (typeof s.altri !== 'object' || !s.altri) s.altri = {};
      if (s.regole !== REGOLE) {
        // i punti si contano in un altro modo: quelli vecchi non sarebbero più confrontabili. Metri, vittorie e livelli restano
        for (const p of [s, ...Object.values(s.altri)]) p.bestPoints = 0;
        s.regole = REGOLE;
      }
      return s;
    }
  } catch {
    /* memoria non disponibile */
  }
  return nuovo();
}
export function store(s: Save): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* memoria non disponibile */
  }
}
/** I percorsi si aprono uno alla volta, arrivando in fondo a quello prima (o a uno più avanti, per chi li aveva già tutti). */
export function aperto(s: Save, id: PercorsoId): boolean {
  const i = PERCORSI.findIndex((p) => p.id === id);
  return i === 0 || PERCORSI.some((p, j) => j >= i - 1 && (j === 0 ? s.wins : s.altri[p.id]?.wins ?? 0) > 0);
}
/** Arrivati in fondo una volta c'è da scegliere: si apre anche la corsa infinita. */
export const sbloccati = (s: Save): boolean => aperto(s, PERCORSI[1].id);
export function primato(s: Save, id: ModoId): Primato {
  if (id === 'duomo') return s;
  return (s.altri[id] ??= vuoto(PERCORSI.find((p) => p.id === id)?.livelli[0].id ?? 1));
}
