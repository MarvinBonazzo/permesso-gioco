/**
 * Tutti i testi del gioco, in un file solo.
 * Parlata fiorentina, niente bestemmie, si ride di quello che la gente fa.
 */
export const TESTI = {
  titolo: 'Permesso!',
  sottotitolo: 'Il lampredotto si sta freddando.',
  gioca: 'Gioca',
  allenamento: 'Allenamento',
  crediti: 'Crediti',
  indietro: 'Indietro',
  riprova: 'Riprova',
  rigioca: 'Rigioca',
  condividi: 'Condividi',
  pausa: 'Pausa',
  riprendi: 'Riprendi',
  esci: 'Esci',
  muto: 'Audio',
  metri: 'a i’ lampredotto',
  record: 'Record',
  caricamento: 'Si scalda i’ brodo…',
  attesa: 'Un attimo: c’è coda a i’ sottopasso…',

  /** scritta grande all'inizio di ogni livello: titolo + cosa cambia */
  livelli: [
    { luogo: 'Via de’ Servi', titolo: 'Occhio a’ turisti!', cosa: 'I’ segno in terra dice dove vanno' },
    { luogo: 'Via de’ Servi', titolo: 'Si fermano di botto!', cosa: 'Guardan la Cupola. E i trolley…' },
    { luogo: 'Via de’ Servi', titolo: 'Bastoni e fidanzati!', cosa: 'Spazzano di lato, si lasciano, si ripigliano' },
    { luogo: 'Lungarno degli Uffizi', titolo: 'Le comitive!', cosa: 'I’ varco si move: seguilo' },
    { luogo: 'Lungarno degli Uffizi', titolo: 'Basta segni!', cosa: 'Guarda gli occhi, le spalle e i piedi' },
    { luogo: 'Verso Ponte Vecchio', titolo: 'Gl’è di là, grullo!', cosa: 'Tutto insieme. Mettiti di fianco!' },
  ],

  /** battute del protagonista quando lo urtano, per numero di vestiti persi (1..5) */
  urti: [
    ['La mi’ sciarpa viola!', 'Oh icché tu fai?!', 'Permesso, eh!', 'Ridammela, l’ha fatta la zia!', 'Bada lì! La sciarpa!'],
    ['La giacca bona no!', 'Oh nini, quella l’è di marca!', 'Ma dove tu guardi?', 'E ora mi piglio un malanno!', 'Bona la giacca…'],
    ['E la camicia la torna indietro?', 'Un guardate, son pelo tutto!', 'Mamma mia che figura!', 'L’è pelo, un l’è un tappeto!', 'Oh, giù le mani dalla pancia!'],
    ['Le scarpe no! Le pietre scottano!', 'Ahi! Ahi! Ahi!', 'Chi mi pesta lo mangio!', 'Scalzo come i’ Davide!', 'Bollono, ’ste pietre!'],
    ['I pantaloni! Icché vu guardate?', 'Le mutande l’ha comprate la mi’ mamma!', 'Un ridete, son pulite!', 'Fate conto d’essere a i’ mare!', 'Nonna, chiudi gli occhi!'],
  ],
  /** quando recupera un vestito dal filo dei panni */
  panni: ['Questa l’è mia! …Più o meno.', 'Sa di bucato!', 'Poi la riporto, eh!', 'Signora, grazie!', 'La mi sta anche bene!'],
  panniPieni: ['Son già vestito, grazie!', 'Un mi serve nulla!'],
  /** ogni tanto, correndo */
  corsa: [
    'Permesso!', 'Permesso, eh!', 'Fatemi passare!', 'I’ lampredotto si fredda!', 'Scusi! Scusino!',
    'Oh, ma gl’è una strada!', 'Avanti, avanti!', 'Sempre a mezzo, vu siete!', 'Levatevi di ’ostì!', 'Ovvia, su!',
    'Un sono un monumento!', 'La foto dopo!', 'La mappa l’è a rovescio!', 'Icché gli guardano?', 'Dianzi ’un c’era nessuno!',
  ],
  freno: ['Bono bono bono!', 'Fermo lì!', 'Piano!'],
  scatto: ['Via via via!', 'Ora o mai più!', 'O la va o la spacca!'],
  dietrofront: ['Gl’è di là! Che grullo!'],
  /** passa davanti al banchino correndo dalla parte sbagliata */
  odorino: ['Che odorino… mah, tiriam via!'],
  pelo: 'Per un pelo!',
  peloSerie: ['Per un pelo!', 'Doppio pelo!', 'Che pelo!', 'Peloso!', 'Imprendibile!', 'Un gatto!'],

  sconfitta: 'T’hanno visto i’ pipino!',
  sconfittaSotto: (m: number): string => `Mancavano ${m} metri a i’ lampredotto`,
  sconfittaBattute: ['E fa anche fresco…', 'Ovvia, un’artra vorta!', 'L’è i’ freddo, eh!', 'Domani son su tutti i telefoni.', 'Un raccontatelo alla mi’ mamma.'],

  vittoria: 'Bono!',
  vittoriaSotto: 'I’ lampredotto l’è ancora caldo',
  /** titolo finale secondo i vestiti rimasti: indice = vestiti addosso, 1..6 */
  titoli: [
    '',
    'In mutande ma con dignità',
    'Scalzo, petto nudo e contento',
    'Petto al vento, pancia piena',
    'In maniche di camicia',
    'Quasi un signore',
    'Elegante come un Medici',
  ],
  vestitiRimasti: 'Vestiti addosso',
  schivate: 'Per un pelo',
  serie: 'Serie migliore',
  punti: 'Punti',
  tempo: 'Tempo',

  allenamentoTitolo: 'Allenamento',
  allenamentoNota: 'Riprova i pezzi dove sei già arrivato. Un conta pe’ i’ record.',
  allenamentoFatto: 'Pezzo passato!',
  chiuso: 'Ci devi prima arrivare',

  comandiPc: ['A / D o mouse: di lato', 'W: scatto', 'S: freno', 'Spazio: di fianco'],
  comandiTel: ['Trascina: di lato', 'Dito in su: scatto', 'Dito in giù: freno', 'Tocco: di fianco'],

  condivisione: (vinto: boolean, metri: number, titolo: string): string =>
    vinto ? `Son arrivato a i’ lampredotto! ${titolo}.` : `M’hanno spogliato a ${metri} metri da i’ lampredotto. Permesso!`,
  salvata: 'Foto salvata!',
  telefono: 'Aprilo sul telefono',
  contestoPerso: 'Un attimo, si riaccende…',
} as const;
