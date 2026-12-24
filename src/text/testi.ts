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
  } as Record<PercorsoId, { nome: string; nota: string }>,
  /** sul titolo, finché non si è finito il primo percorso */
  chiusi: 'Arriva in fondo e s’apron altri due percorsi',
  /** la prima volta che si arriva */
  apertura: 'Si son aperti altri due percorsi!',
  classifica: {
    titolo: 'Classifica',
    invito: 'Mettiti in classifica',
    aspetta: 'Un attimo, si conta…',
    vuota: 'Un c’è ancora nessuno: tu saresti i’ primo!',
    zitta: 'La classifica ora un risponde. I punti restan qui: riprova fra poco.',
    prima: 'A fine partita tu scegli i’ soprannome e tu condividi i punti.',
    /** a ogni partita */
    nome: 'Stavolta icché tu ti chiami?',
    esempio: 'Soprannome',
    manda: 'Condividi',
    attimo: 'Un attimo…',
    /** questa si scrive in italiano piano: deve capirla chiunque */
    avviso: 'Lo vedono tutti e poi non si può togliere: meglio un soprannome, mai nome e cognome.',
    fatto: (nome: string, posto: string): string => `${nome}, tu sei ${posto}!`,
    /** con quel soprannome c'era già una partita migliore */
    meglio: (nome: string, punti: string, posto: string): string => `${nome} aveva già fatto ${punti} punti e restan quelli: ${posto}.`,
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
  foto: 'Foto',
  condividiFoto: 'Condividi la foto',
  record: 'Record',
  caricamento: 'Si scalda i’ brodo…',
  attesa: 'Un attimo: c’è coda a i’ sottopasso…',

  /** scritta grande all'inizio di ogni livello: titolo + cosa cambia */
  livelli: [
    { luogo: 'Via de’ Servi', titolo: 'Occhio a’ turisti!', cosa: 'I’ segno in terra dice dove vanno' },
    { luogo: 'Via de’ Servi', titolo: 'Si fermano di botto!', cosa: 'Guardan la Cupola. E i trolley…' },
    { luogo: 'Via de’ Servi', titolo: 'Bastoni e fidanzati!', cosa: 'Spazzano di lato, si lasciano, si ripigliano' },
    { luogo: 'Lungarno degli Uffizi', titolo: 'Comitive e calcianti!', cosa: 'I’ varco si move, e dietro c’è chi para' },
    { luogo: 'Lungarno degli Uffizi', titolo: 'Basta segni!', cosa: 'Guarda gli occhi, le spalle e i piedi' },
    { luogo: 'Verso Ponte Vecchio', titolo: 'Gl’è di là, grullo!', cosa: 'Tutto insieme: cerca la porta!' },
    { luogo: 'Piazzale degli Uffizi', titolo: 'Un son mica in coda!', cosa: 'Più svelto, e i segni un ci son sempre' },
    { luogo: 'Piazzale degli Uffizi', titolo: 'Occhio a’ furbi!', cosa: 'Niente segni: finte, trappole e chi torna indietro' },
    { luogo: 'Piazza della Signoria', titolo: 'Tutti a i’ David!', cosa: 'Ondate una dietro l’altra: cerca la porta!' },
    { luogo: 'Ponte Vecchio', titolo: 'Tutti alle vetrine!', cosa: 'Fanno un passo indietro senza guardare' },
    { luogo: 'Ponte Vecchio', titolo: 'Occhio alle statue!', cosa: 'Niente segni. E qualche statua la salta!' },
    { luogo: 'Di là d’Arno', titolo: 'O tu passi, o tu ti spogli!', cosa: 'L’ultimo pezzo, i’ più cattivo di tutti' },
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
  freno: ['Bono bono bono!', 'Fermo lì!', 'Piano!'],
  dietrofront: ['Gl’è di là! Oh che grullo!'],
  /** passa davanti al banchino correndo dalla parte sbagliata */
  odorino: ['Che odorino… mah, tiriam via!'],
  pelo: 'Per un pelo!',
  peloSerie: ['Per un pelo!', 'Doppio pelo!', 'Che pelo!', 'Peloso!', 'Imprendibile!', 'Un gatto!'],

  sconfitta: 'T’hanno visto i’ pipino!',
  sconfittaSotto: (m: number): string => `Mancavano ${m} metri a i’ lampredotto`,
  sconfittaBattute: ['E fa anche fresco…', 'Un lo dite alla mi’ mamma.', 'Ovvia, un’artra vorta!', 'Meno male un c’è la mi’ socera.', 'E dianzi avevo pure la sciarpa…', 'L’è i’ freddo, eh!', 'Domani son su tutti i telefoni.', 'E ora chi ci torna a casa?'],

  /** al primo morso */
  vittoria: ['Bono! E l’è ancora caldo!', 'Dammene un artro!', 'Altro che Paradiso!'],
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
