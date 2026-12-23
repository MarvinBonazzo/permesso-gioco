/** Record e preferenze. Se il browser blocca localStorage si gioca lo stesso. */
export interface Save {
  bestPoints: number;
  bestWorn: number;
  bestMeters: number;
  wins: number;
  games: number;
  reached: number;
  muted: boolean;
}
const KEY = 'permesso.v1';
const EMPTY: Save = { bestPoints: 0, bestWorn: 0, bestMeters: 0, wins: 0, games: 0, reached: 1, muted: false };

export function load(): Save {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...EMPTY, ...(JSON.parse(raw) as Partial<Save>) };
  } catch {
    /* memoria non disponibile */
  }
  return { ...EMPTY };
}
export function store(s: Save): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* memoria non disponibile */
  }
}
