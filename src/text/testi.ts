/**
 * Tutti i testi del gioco, in un file solo.
 * Parlata fiorentina, niente bestemmie, si ride di quello che la gente fa.
 */
import type { PercorsoId } from '../game/levels';

export const TESTI = {
  titolo: 'Permesso!',
  sottotitolo: 'Il lampredotto si sta freddando.',
  gioca: 'Gioca',
  allenamento: 'Allenamento',
  crediti: 'Crediti',
  indietro: 'Indietro',
  riprova: 'Riprova',
  rigioca: 'Rigioca',
  pausa: 'Pausa',
  riprendi: 'Riprendi',
  esci: 'Esci',
  muto: 'Audio',
  metri: 'a i’ lampredotto',
  /** la scelta del percorso, sotto al titolo */
  percorsi: {
    duomo: { nome: 'Duomo e Lungarno', nota: 'Tosto' },
    signoria: { nome: 'Uffizi e Signoria', nota: 'Da pazzi' },
    ponte: { nome: 'Ponte Vecchio', nota: 'Senza pietà' },
    inferno: { nome: 'L’Inferno', nota: 'Quasi impossibile' },
  } as Record<PercorsoId, { nome: string; nota: string }>,
  /** sul titolo, finché non si è finito il primo percorso */
  /** la prima volta che si arriva in fondo al primo percorso */
  apertura: { titolo: 'Livelli sbloccati!', sotto: 'Si son aperti altri due percorsi', continua: 'Continua', livelli: (da: number, a: number): string => `Livelli ${da}-${a}` },
  /** la prima volta che si batte Ponte Vecchio: prima, di questo percorso non si parla da nessuna parte */
  botola: { titolo: 'S’è aperta una botola!', sotto: 'Sotto Firenze c’è un percorso segreto', continua: 'Continua' },
  nuovo: 'Nuovo!',
  classifica: {
    titolo: 'Classifica',
    invito: 'Mettiti in classifica',
    aspetta: 'Un attimo, si conta…',
    vuota: 'Un c’è ancora nessuno: tu saresti i’ primo!',
    zitta: 'La classifica ora un risponde. I punti restan qui: riprova fra poco.',
    prima: 'A fine partita tu scrivi i’ nome e tu ci metti i tu’ punti.',
    /** a ogni partita */
    nome: 'Com’ell’è il tuo nome?',
    esempio: 'Nome',
    manda: 'Invio',
    salta: 'Salta',
    attimo: 'Un attimo…',
    fatto: (nome: string, posto: string): string => `${nome}, tu sei ${posto}!`,
    questi: (punti: string): string => `Tu hai fatto ${punti} punti.`,
    errori: {
      corto: 'Troppo corto: almeno due lettere.',
      lungo: 'Troppo lungo: 14 lettere al massimo.',
      segni: 'Solo lettere, spazi, punti e qualche numero.',
      vietato: 'Codesto nome un si può: pensane un altro.',
      rete: 'Ora un risponde nessuno: riprova fra poco.',
    },
    posto: (n: number, tot: number): string => `${n}° su ${tot}`,
    arrivato: (v: number): string => (v === 1 ? 'arrivato in mutande' : `arrivato con ${v} vestiti`),
    metri: (m: number): string => (m === 1 ? '1 metro' : `${m} metri`),
    telefono: ' · da i’ telefono',
  },
  scegli: 'Percorso',
  prossimo: 'Avanti',
  condividi: 'Condividi',
  record: 'Record',
  caricamento: 'Si scalda i’ brodo…',
  attesa: 'Un attimo: c’è coda a i’ sottopasso…',

  /** la scritta grande compare quando si arriva in un posto nuovo; gli altri titoli servono all'allenamento */
  livelli: [
    { luogo: 'Via de’ Servi', titolo: 'Occhio a’ turisti!' },
    { luogo: 'Via de’ Servi', titolo: 'Si fermano di botto!' },
    { luogo: 'Via de’ Servi', titolo: 'Bastoni e fidanzati!' },
    { luogo: 'Lungarno degli Uffizi', titolo: 'Eccoci sull’Arno!' },
    { luogo: 'Lungarno degli Uffizi', titolo: 'Basta segni!' },
    { luogo: 'Verso Ponte Vecchio', titolo: 'Gl’è di là, grullo!' },
    { luogo: 'Piazzale degli Uffizi', titolo: 'Un son mica in coda!' },
    { luogo: 'Piazzale degli Uffizi', titolo: 'Occhio a’ furbi!' },
    { luogo: 'Piazza della Signoria', titolo: 'Tutti a i’ David!' },
    { luogo: 'Ponte Vecchio', titolo: 'Si passa i’ ponte!' },
    { luogo: 'Ponte Vecchio', titolo: 'Occhio alle statue!' },
    { luogo: 'Di là d’Arno', titolo: 'O tu passi, o tu ti spogli!' },
    { luogo: 'Porta dell’Inferno', titolo: 'Lasciate ogne speranza!' },
    { luogo: 'Città di Dite', titolo: 'Qui si brucia!' },
    { luogo: 'Lago di Cocito', titolo: 'Che ghiaccio!' },
  ],

  /** il nome accanto alle battute */
  nome: 'Gosto',
  /** battute del protagonista quando lo urtano, per numero di vestiti persi (1..5) */
  urti: [
    ['La sciarpa! Me l’ha fatta la mi’ nonna!', 'Oh nini, e m’arraffreddo!', 'Permesso, eh!', 'Oh icché tu fai?!', 'Bada lì! La sciarpa!'],
    ['La giacca! L’era nova!', 'Ridammi la giacca, grullo!', 'La giacca no, c’ho lo scontrino!', 'C’eran le chiavi di casa!', 'E ora mi piglio un malanno!'],
    ['E la camicia la torna indietro?', 'L’avevo stirata stamani!', 'Un guardate, c’ho du’ peli in croce!', 'Oh, un siam mica a i’ mare!', 'Anche la camicia?! Ma icché vu ci fate?'],
    ['Le scarpe no! Le pietre scottano!', 'Ahi! Ahi! Ahi!', 'Chi mi pesta lo mangio!', 'Scalzo come i’ Davide!', 'Bollono, ’ste pietre!'],
    ['I pantaloni! Icché vu guardate?', 'Le mutande l’ha comprate la mi’ mamma!', 'Un ridete, son pulite!', 'Fate conto d’essere a i’ mare!', 'Nonna, chiudi gli occhi!'],
  ],
  /** l'ha preso una fiammata, o uno spuntone di ghiaccio */
  bruciato: ['Brucia! Brucia!', 'O che m’arrostite?!', 'Ora son cotto a i’ sangue!', 'Fòco! Fòco! Permesso!', 'Un son mica una bistecca!'],
  gelato: ['Ahia! Diaccio marmato!', 'E mica gl’è gelato bono!', 'M’ha punto un ghiacciolo!', 'Brrr! Ridammelo!'],
  /** quando recupera un vestito dal filo dei panni */
  panni: ['Questa l’è mia! …Più o meno.', 'Sa di bucato!', 'Poi la riporto, eh!', 'Signora, grazie!', 'La mi sta anche bene!'],
  panniPieni: ['Son già vestito, grazie!', 'Un mi serve nulla!'],
  /** ogni tanto, correndo */
  corsa: [
    'Permesso!', 'Permesso, eh!', 'Fatemi passare!', 'I’ lampredotto si fredda!', 'Scusi! Scusino!',
    'Oh, ma gl’è una strada!', 'Avanti, avanti!', 'Sempre a mezzo, vu siete!', 'Levatevi di ’ostì!', 'Ovvia, su!',
    'Un sono un monumento!', 'La foto dopo!', 'La mappa l’è a rovescio!', 'Icché gli guardano?', 'Dianzi ’un c’era nessuno!',
    'Fate largo, su!', 'Gambe, aiutatemi!', 'Ho fame, levatevi!', 'Lasciate ogni selfie, voi ch’entrate!', 'Per me si va a i’ lampredotto!', 'Son di Firenze, io: ci abito!', 'Un ho mica tempo da perdere!',
  ],
  /** laggiù, fra le fiamme */
  corsaInferno: [
    'Turisti anche all’Inferno!', 'Per me si va a i’ lampredotto!', 'Dante ci mise tre giorni, io ho fame!', 'Virgilio, indò tu sei?', 'Permesso, anime!',
    'Che caldo! E son con la sciarpa!', 'La diritta via l’era smarrita, eh!', 'Un selfie con la lava? Oh grulli!', 'Vuolsi così: levatevi!', 'Qui si cuoce anche la trippa!',
  ],
  /** e sul ghiaccio */
  corsaGhiaccio: ['Oh, che freddo!', 'Attenti alle teste!', 'Si sdrucciola!', 'Laggiù un mastica… oh, i’ mi’ panino!', 'E la sciarpa la mi serviva ora!', 'Scusino, un pesto nessuno!'],
  dietrofront: ['Gl’è di là! Oh che grullo!'],
  /** passa davanti al banchino correndo dalla parte sbagliata */
  odorino: ['Che odorino… mah, tiriam via!'],
  /** i premi, oltre a sfiorare la gente */
  premi: {
    infilata: 'Fra du’ fochi!', calciante: 'Dribblato!', fiorino: 'Fiorino!', tris: 'Tris di fiorini!',
    pieno: 'Guardaroba pieno!', pulito: 'Senza un graffio!', intatto: 'Un m’han toccato!', panni: 'Rivestito!',
  },
  pelo: 'Per un pelo!',
  peloSerie: ['Per un pelo!', 'Doppio pelo!', 'Che pelo!', 'Peloso!', 'Imprendibile!', 'Un gatto!'],

  sconfitta: 'T’hanno visto i’ pipino!',
  sconfittaSotto: (m: number): string => `Mancavano ${m} metri a i’ lampredotto`,
  sconfittaBattute: ['E fa anche fresco…', 'Un lo dite alla mi’ mamma.', 'Ovvia, un’artra vorta!', 'Meno male un c’è la mi’ socera.', 'E dianzi avevo pure la sciarpa…', 'L’è i’ freddo, eh!', 'Domani son su tutti i telefoni.', 'E ora chi ci torna a casa?'],

  sconfittaInferno: ['M’ha visto anche Lucifero.', 'Nudo all’Inferno: Dante un l’aveva mica scritto.', 'Almeno qui fa caldo.', 'Di tutti i gironi, proprio quello de’ nudi.', 'Ovvia, un’artra vorta!'],
  /** al primo morso */
  vittoria: ['Bono! E l’è ancora caldo!', 'Dammene un artro!', 'Altro che Paradiso!'],
  /** la festa appena arrivato, secondo i vestiti rimasti: indice = vestiti addosso, 1..6 */
  festa: [
    ['', ''],
    ['Per un soffio!', 'In mutande, ma arrivato'],
    ['Arrivato!', 'Scalzo e a petto nudo, ma arrivato'],
    ['Bravo!', 'A petto nudo, ma con le scarpe'],
    ['Bravo davvero!', 'In camicia: la giacca l’ha un turista'],
    ['Bravissimo!', 'Ti manca solo la sciarpa'],
    ['Perfetto!', 'Tutto addosso: un signore'],
  ],
  vittoriaInferno: ['Bono! Un sapore dell’altro mondo!', 'Cotto a puntino, quaggiù!', 'Lucifero, dammene un morso!'],
  /** uscito vivo dal percorso segreto: la riga sotto alla scritta della festa */
  festaInferno: 'E quindi uscimmo a riveder le stelle',
  festaIntatto: ['Imprendibile!', 'Un t’ha toccato nessuno!'],
  /** titolo finale secondo i vestiti rimasti: indice = vestiti addosso, 1..6 */
  titoli: [
    '',
    'In mutande ma con dignità',
    'Petto nudo ma contento',
    'Senza camicia, con decoro',
    'In camicia, da signore',
    'Quasi elegante',
    'Elegante come un Medici',
  ],
  /** e quelli di chi esce vivo dal percorso segreto */
  titoliInferno: [
    '',
    'Dannato, ma in mutande',
    'Cotto a puntino',
    'Appena abbrustolito',
    'Più furbo di i’ diavolo',
    'Quasi un beato',
    'Dante, scansati!',
  ],
  titoloFinale: (addosso: number, inferno: boolean): string => (inferno ? TESTI.titoliInferno : TESTI.titoli)[addosso] ?? '',
  vestitiRimasti: 'Vestiti addosso',
  schivate: 'Per un pelo',
  fiorini: 'Fiorini',
  dribblati: 'Dribblati',
  serie: 'Serie migliore',
  punti: 'Punti',
  tempo: 'Tempo',

  allenamentoTitolo: 'Allenamento',
  allenamentoNota: 'Riprova i pezzi dove sei già arrivato. Un conta pe’ i’ record.',
  allenamentoFatto: 'Pezzo passato!',
  chiuso: 'Ci devi prima arrivare',

  /** come si gioca: compaiono in corsa, uno alla volta, nei primi metri */
  comandiPc: ['Trascina col mouse, oppure frecce o A / D', 'Segui la scia verde, finché la c’è!'],
  comandiTel: ['Tieni giù il dito e trascinalo di lato', 'Segui la scia verde, finché la c’è!'],

  schermoIntero: 'Schermo intero: Condividi, poi “Aggiungi alla schermata Home”',

  condivisione: (vinto: boolean, metri: number, titolo: string, punti: string, posto: string): string =>
    `${vinto ? `Son arrivato a i’ lampredotto! ${titolo}.` : `M’hanno spogliato a ${metri} metri da i’ lampredotto.`} ${punti} punti${posto ? `, ${posto} in classifica` : ''}. Permesso!`,
  salvata: 'Foto salvata!',
  telefono: 'Aprilo sul telefono',
  contestoPerso: 'Un attimo, si riaccende…',
} as const;
