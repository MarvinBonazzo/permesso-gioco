import { describe, expect, it } from 'vitest';
import { generateCourse, usaPercorso } from '../../src/game/course';
import { ASPETTI, assegna, creaAspetto, DANNATI, DEL_MESTIERE, numero } from '../../src/render/aspetti';
import { BoneStore, PAL } from '../../src/render/charMaterial';
import { dressTourist } from '../../src/render/cast';

describe('personaggi speciali', () => {
  it.each(['duomo', 'signoria', 'ponte', 'inferno'] as const)('%s: dallo stesso seme sempre gli stessi, mai due uguali vicini', (p) => {
    usaPercorso(p);
    const visti = new Set<string>();
    for (let seme = 1; seme <= 45; seme++) {
      const corso = generateCourse(seme), chi = assegna(corso);
      expect([...assegna(corso)]).toEqual([...chi]);
      const tutti = corso.waves.flatMap((w) => w.tourists), dove = new Map<string, number>();
      let mosse = 0;
      for (const t of tutti) {
        const a = chi.get(t.id);
        if (!a) continue;
        visti.add(a);
        // il mimo e lo sbandieratore vengono con la loro mossa, e all'Inferno l'insegna la porta un ignavo
        if (t.mimo || t.bandiera) { expect(a).toBe(t.mimo ? 'mimo' : p === 'inferno' ? 'fantasma' : 'alfiere'); mosse++; dove.set(a, t.sc); continue; }
        expect(DEL_MESTIERE, 'senza la mossa non si vedono').not.toContain(a);
        // la statua che salta è una mossa, non una comparsata: può capitare più spesso
        if (t.statua) { expect(a).toBe('statua'); dove.set(a, t.sc); continue; }
        expect(t.sc - (dove.get(a) ?? -1e9), `${a} al metro ${t.sc.toFixed(0)}`).toBeGreaterThan(DANNATI.includes(a) ? 6.9 : 60);
        dove.set(a, t.sc);
        // chi ha una mossa sua deve tenere in mano quello che gli serve
        expect(t.giro || t.spalle || t.vetrina, a).toBeFalsy();
        if (a === 'nonna') expect(t.trolley).toBe(true);
        if (a === 'statua') expect(t.posa).toBe(true);
      }
      // un po' di pepe, non una parata
      expect((chi.size - mosse) / tutti.length).toBeGreaterThan(0.05);
      expect((chi.size - mosse) / tutti.length).toBeLessThan(p === 'inferno' ? 0.6 : 0.4);
    }
    usaPercorso('duomo');
    // la nonna arriva solo dove passano i trolley; sul ponte nessuno sta fermo, e nemmeno le statue
    if (p === 'ponte') expect(visti.has('statua')).toBe(false);
    if (p === 'inferno') expect(DANNATI.filter((a) => !visti.has(a)), 'laggiù ci sono tutti').toEqual([]);
    else expect(ASPETTI.filter((a) => !visti.has(a) && a !== 'nonna' && !(p === 'ponte' && a === 'statua') && !DANNATI.includes(a) && !(p !== 'ponte' && DEL_MESTIERE.includes(a)))).toEqual([]);
    // le mosse nuove cominciano da Ponte Vecchio
    if (p === 'duomo' || p === 'signoria') expect(DEL_MESTIERE.filter((a) => visti.has(a))).toEqual([]);
    // diavoli e anime restano laggiù: a Firenze non se ne parla
    if (p !== 'inferno') expect(DANNATI.filter((a) => visti.has(a))).toEqual([]);
  }, 90_000);

  it('ognuno ha un colore per ogni pezzo che ha addosso', () => {
    for (const a of ASPETTI) {
      const store = new BoneStore();
      dressTourist(store, 20, 'zaino', 5, a);
      const uv = creaAspetto(a, 1).getAttribute('uv'), usate = new Set<number>();
      for (let i = 0; i < uv.count; i++) usate.add(uv.getX(i));
      for (const s of usate) {
        const o = (20 * PAL + s) * 4;
        expect(store.pal[o] + store.pal[o + 1] + store.pal[o + 2], `${a}, casella ${s}`).toBeGreaterThan(0);
      }
      expect(store.pal[(20 * PAL + 21) * 4 + 3]).toBe(numero(a));
    }
  });
});
