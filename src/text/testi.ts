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
    { luogo: 'Verso Ponte Vecchio', titolo: 'Gl’è di là, grullo!', cosa: 'Tutto insieme: cerca la porta!' },
  ],

  /** il nome accanto alle battute */
  nome: 'Dante',
  /** battute del protagonista quando lo urtano, per numero di vestiti persi (1..5) */
  urti: [
    ['L’alloro! Icché tu fai, l’arrosto?!', 'Oh, son poeta, no insalata!', 'Permesso, eh!', 'Oh icché tu fai?!', 'Bada lì! La mi’ corona!'],
    ['La veste! Settecent’anni che la porto!', 'Oh nini, ridammi i’ rosso!', 'E ora con che ci vo all’Inferno?', 'La veste bona no!', 'E ora mi piglio un malanno!'],
    ['E la camicia la torna indietro?', 'Un guardate, son pelo tutto!', 'L’è pelo, un l’è un tappeto!', 'Beatrice, chiudi gli occhi!', 'Oh, giù le mani dalla pancia!'],
    ['Le scarpe no! Le pietre scottano!', 'Ahi! Ahi! Ahi!', 'Chi mi pesta lo mangio!', 'Scalzo come i’ Davide!', 'Bollono, ’ste pietre!'],
    ['La calzamaglia! Icché vu guardate?', 'Le mutande l’ha comprate la mi’ mamma!', 'Un ridete, son pulite!', 'Fate conto d’essere a i’ mare!', 'Nonna, chiudi gli occhi!'],
  ],
  /** quando recupera un vestito dal filo dei panni */
  panni: ['Questa l’è mia! …Più o meno.', 'Sa di bucato!', 'Poi la riporto, eh!', 'Signora, grazie!', 'La mi sta anche bene!'],
  panniPieni: ['Son già vestito, grazie!', 'Un mi serve nulla!'],
  /** ogni tanto, correndo */
  corsa: [
    'Permesso!', 'Permesso, eh!', 'Fatemi passare!', 'I’ lampredotto si fredda!', 'Scusi! Scusino!',
    'Oh, ma gl’è una strada!', 'Avanti, avanti!', 'Sempre a mezzo, vu siete!', 'Levatevi di ’ostì!', 'Ovvia, su!',
    'Un sono un monumento!', 'La foto dopo!', 'La mappa l’è a rovescio!', 'Icché gli guardano?', 'Dianzi ’un c’era nessuno!',
    'Nel mezzo del cammin… permesso!', 'Lasciate ogni selfie, voi ch’entrate!', 'Guarda e passa!', 'Fatti non foste a far le foto!', 'Per me si va a i’ lampredotto!',
  ],
  freno: ['Bono bono bono!', 'Fermo lì!', 'Piano!'],
  dietrofront: ['Gl’è di là! La diritta via era smarrita!'],
  /** passa davanti al banchino correndo dalla parte sbagliata */
  odorino: ['Che odorino… mah, tiriam via!'],
  pelo: 'Per un pelo!',
  peloSerie: ['Per un pelo!', 'Doppio pelo!', 'Che pelo!', 'Peloso!', 'Imprendibile!', 'Un gatto!'],

  sconfitta: 'T’hanno visto i’ pipino!',
  sconfittaSotto: (m: number): string => `Mancavano ${m} metri a i’ lampredotto`,
  sconfittaBattute: ['E fa anche fresco…', 'Questa nell’Inferno un ce l’ho messa.', 'Ovvia, un’artra vorta!', 'E caddi come corpo morto… ’gnudo.', 'L’è i’ freddo, eh!', 'Domani son su tutti i telefoni.', 'Un raccontatelo a Beatrice.'],

  /** al primo morso */
  vittoria: ['E quindi uscimmo a riveder… i’ lampredotto!', 'Bono! E l’è ancora caldo!', 'Altro che Paradiso!'],
  /** titolo finale secondo i vestiti rimasti: indice = vestiti addosso, 1..6 */
  titoli: [
    '',
    'In mutande ma con dignità',
    'In calzamaglia e contento',
    'Petto al vento, pancia piena',
    'In maniche di camicia',
    'Quasi un poeta',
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

  comandiPc: ['Trascina col mouse, frecce o A / D: di lato', 'S: freno'],
  comandiTel: ['Trascina il dito: di lato', 'Dito in giù: freno'],

  schermoIntero: 'Schermo intero: Condividi, poi “Aggiungi alla schermata Home”',

  condivisione: (vinto: boolean, metri: number, titolo: string): string =>
    vinto ? `Son arrivato a i’ lampredotto! ${titolo}.` : `M’hanno spogliato a ${metri} metri da i’ lampredotto. Permesso!`,
  salvata: 'Foto salvata!',
  telefono: 'Aprilo sul telefono',
  contestoPerso: 'Un attimo, si riaccende…',
} as const;
