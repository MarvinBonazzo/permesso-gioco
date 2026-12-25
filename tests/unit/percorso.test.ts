import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DIFESA, generateCourse, liberoDietro, nominalTimeAt, passaggio, strettoie, touristBoxes, touristS, touristX, ownTau, usaPercorso, type Box } from '../../src/game/course';
import { LEVELS, LANE_HALF, COURSE_LEN, PERCORSI, PLAYER, PORTA, STRETTOIA, livello } from '../../src/game/levels';
import { Sim, emptyInput } from '../../src/game/sim';

describe.each(PERCORSI.map((p) => [p.id, p] as const))('percorso %s', (id, def) => {
  beforeAll(() => usaPercorso(id));
  afterAll(() => usaPercorso('duomo'));

  it('lo stesso seme dà la stessa partita', () => {
    const a = generateCourse(42);
    const b = generateCourse(42);
    expect(a.waves.length).toBe(b.waves.length);
    expect(JSON.stringify(a.waves)).toBe(JSON.stringify(b.waves));
    expect(JSON.stringify(generateCourse(43).waves)).not.toBe(JSON.stringify(a.waves));
  });

  it('i livelli coprono la strada senza buchi e rispettano varchi minimi', () => {
    expect(LEVELS).toBe(def.livelli);
    expect(LEVELS[0].from).toBe(0);
    expect(LEVELS[LEVELS.length - 1].to).toBe(COURSE_LEN);
    expect(COURSE_LEN).toBe(def.lungo);
    for (let i = 1; i < LEVELS.length; i++) expect(LEVELS[i].from).toBe(LEVELS[i - 1].to);
    for (const l of LEVELS) expect(l.minGap).toBe(l.id <= 3 ? 1.0 : 0.8);
  });

  it('i turisti stanno in strada e i livelli hanno tutti almeno un’ondata', () => {
    for (let seed = 1; seed < 20; seed++) {
      const c = generateCourse(seed);
      const per = new Map<number, number>();
      for (const w of c.waves) {
        per.set(w.level, (per.get(w.level) ?? 0) + 1);
        for (const t of w.tourists) {
          expect(Math.abs(t.x)).toBeLessThanOrEqual(LANE_HALF);
        }
      }
      for (const l of LEVELS) expect(per.get(l.id) ?? 0).toBeGreaterThan(5);
      expect(c.laundry.map((l) => l.level)).toEqual(LEVELS.filter((l) => l.laundry).map((l) => l.id));
    }
  });

  it('nessuna fila è mai una parete: da vicino si vede sempre un passaggio più largo del protagonista', () => {
    let file = 0;
    for (let seed = 1; seed <= 60; seed++) {
      for (const w of generateCourse(seed * 7919 + 31).waves) {
        for (const t of w.tourists) {
          for (let tau = PORTA.da; tau > -0.05; tau -= 0.03) {
            file++;
            // un filo di tolleranza: il generatore controlla ogni 0,05 s, qui si guarda anche in mezzo
            if (passaggio(w.tourists, t.sc, tau) < PORTA.min - 0.06) throw new Error(`seme ${seed}, livello ${w.level}, ${w.pattern}: fila chiusa ${tau.toFixed(1)} s prima`);
          }
        }
      }
    }
    expect(file).toBeGreaterThan(10000);
    expect(PORTA.min).toBeGreaterThan(PLAYER.halfFront * 2 + 0.15);
  }, 90_000);

  it('dietro a un varco unico non c’è nessuno nascosto: chi tira dritto ha la strada libera', () => {
    let varchi = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const { waves } = generateCourse(seed * 104729 + 7);
      waves.forEach((w, i) => {
        for (const v of strettoie(w)) {
          varchi++;
          const libero = liberoDietro(v, waves.slice(Math.max(0, i - 2), i + 4));
          if (libero < (LEVELS.find((l) => l.id === w.level)?.dietro ?? STRETTOIA.dietro) - 0.03) throw new Error(`seme ${seed}, livello ${w.level}, ${w.pattern} a ${w.sc.toFixed(0)} m: qualcuno ${libero.toFixed(2)} s dietro al varco`);
        }
      });
    }
    expect(varchi).toBeGreaterThan(300);
  }, 90_000);

  it('dove la strada torna indietro non aspetta nessuno: spunterebbe da dietro la svolta mezzo secondo prima', () => {
    const chiusi = LEVELS.filter((l) => l.chiuso);
    expect(chiusi.length).toBe(id === 'duomo' ? 1 : 0);
    for (const l of chiusi) for (let seed = 1; seed < 70; seed++) {
      for (const w of generateCourse(seed).waves) for (const t of w.tourists) expect(t.sc > l.chiuso! && t.sc < l.to + 17, `seme ${seed}: ${t.sc.toFixed(1)} m`).toBe(false);
    }
  }, 90_000);

  it('i calcianti stanno sempre dietro a un varco e lasciano da che parte girare', () => {
    let quanti = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const { waves } = generateCourse(seed * 7907 + 3);
      for (const w of waves) for (const d of w.tourists) {
        expect(!!d.difensore || !!d.chiude).toBe(d.kind === 'calciante');
        if (!d.difensore) continue;
        quanti++;
        expect(w.level).toBeGreaterThanOrEqual(4);
        expect(d.moves.length).toBe(0);
        // dietro a un varco, né troppo addosso né tanto lontano da non c'entrare più
        const dopo = Math.min(...strettoie(w).map((v) => nominalTimeAt(d.sc) - v.t).filter((k) => k > DIFESA[0] - 0.06));
        expect(dopo).toBeGreaterThan(DIFESA[0] - 0.06);
        expect(dopo).toBeLessThan(DIFESA[1] + 0.06);
        // da una parte almeno ci si passa larghi
        expect(Math.max(d.x - d.hw + LANE_HALF, LANE_HALF - d.x - d.hw)).toBeGreaterThan(1.2);
      }
    }
    // sul ponte non ce ne sono: lì chi sta fermo non s'è mai capito che intenzioni avesse
    if (id === 'ponte') expect(quanti).toBe(0); else expect(quanti).toBeGreaterThan(id === 'inferno' ? 40 : 120);
  }, 90_000);

  it('più si va avanti più gente c’è: correre forte non vuol dire strada vuota', () => {
    // persone ogni 10 metri, livello per livello
    const folla = LEVELS.map((l) => {
      let n = 0;
      for (let seed = 1; seed <= 20; seed++) for (const w of generateCourse(seed * 31 + 7).waves) if (w.level === l.id) n += w.tourists.length;
      return (n / 20 / (l.to - l.from)) * 10;
    });
    // il punto più affollato dei primi due percorsi sta sotto a 6
    if (id === 'duomo' || id === 'signoria') for (const f of folla) expect(f).toBeLessThan(6);
    else {
      expect(Math.min(...folla)).toBeGreaterThan(id === 'ponte' ? 5.6 : 6.1); // comunque più del primo percorso, che arriva a 5,5
      expect(Math.max(...folla)).toBeLessThan(id === 'ponte' ? 7.8 : 8.9); // piena, ma non un muro
      expect(folla[2]).toBeGreaterThan(folla[0]);
    }
  }, 90_000);

  it('dove si fa sul serio nessuno fa sorprese: ogni mossa si vede a terra in tempo', () => {
    for (let seme = 1; seme <= 12; seme++) for (const w of generateCourse(seme).waves) {
      const { avviso } = livello(w.level);
      if (avviso) for (const t of w.tourists) {
        const m = t.moves[t.moves.length - 1];
        if (m && !(t.vagone && t.vagone % 2)) expect(m.from + m.warn).toBeGreaterThanOrEqual(avviso - 1e-6);
        for (const o of [t.sweep, t.cane, t.bandiera, t.giro]) if (o) expect(o.from + o.warn).toBeGreaterThanOrEqual(avviso - 1e-6);
      }
    }
  });

  it('dove si fa sul serio si capisce dove vanno: nessuno sta fermo sul ponte, nessuno taglia più di una corsia', () => {
    if (id === 'duomo' || id === 'signoria') return;
    let lunghi = 0, mosse = 0;
    for (let seme = 1; seme <= 25; seme++) for (const w of generateCourse(seme).waves) {
      expect(livello(w.level).avviso).toBeGreaterThanOrEqual(0.75);
      if (id === 'ponte') expect(['fermo', 'vetrine', 'statua', 'indietro', 'piccioni', 'tombino', 'finta', 'zigzag', 'trappola']).not.toContain(w.pattern);
      for (const t of w.tourists) {
        if (id === 'ponte') { expect(t.w, `${w.pattern}: ${t.kind}`).toBeGreaterThan(0); expect(t.stop, w.pattern).toBeUndefined(); }
        for (const m of t.moves) { mosse++; if (Math.abs(m.x1 - m.x0) > 1.15) lunghi++; }
      }
    }
    expect(mosse).toBeGreaterThan(500);
    expect(lunghi / mosse).toBeLessThan(0.02);
  }, 90_000);

  it('chi fa calca sta in mezzo alla corsia e non cammina dentro a nessuno', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const { waves } = generateCourse(seed * 53);
      waves.forEach((w, i) => {
        for (const t of w.tourists) if (t.calca) for (const o of waves.slice(Math.max(0, i - 2), i + 1)) for (const q of o.tourists) {
          if (q === t || q.mimo) continue;
          for (let tau = 1; tau >= 0; tau -= 0.1) {
            const tq = ownTau(q, o, tau - (t.sc - w.sc) / w.v + nominalTimeAt(o.sc) - nominalTimeAt(w.sc));
            const ds = Math.abs(touristS(q, tq) - touristS(t, tau)), dx = Math.abs(touristX(q, tq) - touristX(t, tau));
            if (ds < 0.45 && dx < 0.45) throw new Error(`seme ${seed}, livello ${w.level}: due nello stesso posto a ${t.sc.toFixed(0)} m (${w.pattern})`);
          }
        }
      });
    }
  }, 90_000);

  it('sei urti e si perde', () => {
    const c = generateCourse(7);
    const sim = new Sim(c);
    let hits = 0, ripresi = 0;
    let guard = 0;
    while (sim.state === 'run' && guard++ < 60 * 240) {
      // si butta apposta addosso al turista più vicino
      let best: number | null = null;
      let bd = Infinity;
      for (const t of sim.tourists) {
        const d = t.s - sim.s;
        if (d > 0 && d < bd) { bd = d; best = t.x; }
      }
      sim.step({ ...emptyInput(), target: best });
      for (const e of sim.events) if (e.type === 'hit') hits++; else if (e.type === 'laundry' && e.garment) ripresi++;
      sim.events.length = 0;
    }
    expect(sim.state).toBe('lost');
    expect(hits - ripresi).toBe(6);
    expect(sim.worn).toBe(0);
  });

  it('le scatole d’urto hanno misure sensate', () => {
    const c = generateCourse(11);
    const boxes: Box[] = [];
    for (const w of c.waves) for (const t of w.tourists) {
      if (t.fuoco) continue; // le fiammate ci sono solo quando bruciano
      const n = touristBoxes(t, ownTau(t, w, 0.5), boxes);
      expect(n).toBeGreaterThan(0);
      for (let i = 0; i < n; i++) expect(boxes[i].hw).toBeLessThan(t.giro ? 0.7 : t.masso ? 0.5 : t.cosa ? 0.45 : t.bandiera ? 0.41 : 0.4);
    }
  });
});
