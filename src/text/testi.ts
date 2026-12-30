/**
 * Tutti i testi del gioco, in un file solo.
 * Parlata fiorentina, niente bestemmie, si ride di quello che la gente fa.
 * La versione inglese è in `inglese.ts`: se si cambia una frase qui, si cambia anche là.
 */
import type { ModoId } from '../game/levels';
import { EN } from './inglese';
import { LINGUA, migliaia } from './lingua';

const mille = (n: number): string => migliaia(n, 'it');

export const IT = {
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
  ricomincia: 'Ricomincia da capo',
  esci: 'Esci',
  muto: 'Audio',
  scena: 'Scena di gioco',
  metri: 'a i’ lampredotto',
  /** la scelta del percorso, sotto al titolo */
  percorsi: {
    duomo: { nome: 'Duomo e Lungarno', nota: 'Tosto' },
    signoria: { nome: 'Uffizi e Signoria', nota: 'Da pazzi' },
    ponte: { nome: 'Ponte Vecchio', nota: 'Senza pietà' },
    inferno: { nome: 'L’Inferno', nota: 'Quasi impossibile' },
    infinita: { nome: 'Corsa infinita', nota: 'Finché tu reggi' },
  } as Record<ModoId, { nome: string; nota: string }>,
  /** sul titolo, finché non si è finito il primo percorso */
  /** la prima volta che si arriva in fondo a un percorso */
  apertura: { titolo: 'Livelli sbloccati!', sotto: 'S’è aperto un percorso novo', continua: 'Continua', livelli: (da: number, a: number): string => `Livelli ${da}-${a}` },
  /** la prima volta che si batte Ponte Vecchio: prima, di questo percorso non si parla da nessuna parte */
  botola: { titolo: 'S’è aperta una botola!', sotto: 'Sotto Firenze c’è un percorso segreto', continua: 'Continua' },
  nuovo: 'Nuovo!',
  /** la corsa infinita: tutti i luoghi in fila, sempre più svelti, finché si resta vestiti */
  infinita: {
    metri: 'di corsa',
    anche: 'E la corsa infinita: tutta Firenze in fila, finché tu reggi!',
    attesa: 'Un attimo: si cambia strada…',
    giro: (n: number): string => `Giro ${n}: più forte!`,
    traguardo: (m: number): string => `${mille(m)} metri!`,
    fine: (metri: number, punti: number, record: boolean): string => `${mille(metri)} ${metri === 1 ? 'metro' : 'metri'} · ${mille(punti)} punti${record ? ' · Record!' : ''}`,
    record: (metri: number, punti: number): string => `Record: ${mille(metri)} metri, ${mille(punti)} punti`,
    condivisione: (metri: string, punti: string, posto: string): string => `Ho corso ${metri} metri in mezzo a’ turisti prima di restare ignudo. ${punti} punti${posto ? `, ${posto} in classifica` : ''}. Permesso!`,
  },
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
      prova: 'Codesta partita la un torna: in classifica un ci va.',
    },
    ordinale: (n: number): string => `${n}°`,
    posto: (n: number, tot: number): string => `${n}° su ${tot}`,
    arrivato: (v: number): string => (v === 1 ? 'arrivato in mutande' : `arrivato con ${v} vestiti`),
    metri: (m: number): string => (m === 1 ? '1 metro' : `${m} metri`),
    telefono: ' · da i’ telefono',
  },
  scegli: 'Percorso',
  prossimo: 'Avanti',
  condividi: 'Condividi',
  record: 'Record',
  recordVinto: (punti: number, vestiti: number): string => `Record: ${punti} punti, ${vestiti} vestiti su 6`,
  recordPerso: (metri: number, tot: number): string => `Record: ${metri} metri su ${tot}`,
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
    [
      'La sciarpa! Me l’ha fatta la mi’ nonna!', 'Oh nini, e m’arraffreddo!', 'Permesso, eh!',
      'Oh icché tu fai?!', 'Bada lì! La sciarpa!', 'Bada che la voglio indietro!',
      'E ora icché mi metto a i’ collo?', 'La pizzica, ma l’è mia!', 'Oh, un è mica un festone!',
      'Un inverno intero, ci mise, a farla!', 'Giù le mani da i’ viola!',
    ],
    [
      'La giacca! L’era nova!', 'Ridammi la giacca, grullo!', 'La giacca no, c’ho lo scontrino!',
      'C’eran le chiavi di casa!', 'E ora mi piglio un malanno!', 'I’ portafogli! …Ah no, un ce l’ho mai.',
      'La pagavo ancora a rate!', 'Codesta un ti sta nemmen bene!', 'C’era i’ resto de i’ caffè!',
      'Bella giacca, eh? L’era la mia!', 'Oh, che ventaccio!',
    ],
    [
      'E la camicia la torna indietro?', 'L’avevo stirata stamani!', 'Un guardate, c’ho du’ peli in croce!',
      'Oh, un siam mica a i’ mare!', 'Anche la camicia?! Ma icché vu ci fate?', 'L’ultimo bottone l’avevo attaccato io!',
      'Un son mica un attaccapanni!', 'Guardate che fisico… da divano!', 'Questa pancia l’è tutta ribollita!',
      'O un ti garbava la tua?', 'E ora chi mi fa entrare a i’ ristorante?',
    ],
    [
      'Le scarpe no! Le pietre scottano!', 'Ahi! Ahi! Ahi!', 'Chi mi pesta lo mangio!',
      'Scalzo come i’ Davide!', 'Bollono, ’ste pietre!', 'L’eran risolate di fresco!',
      'Ora sento ogni lastra di Firenze!', 'Porto i’ quarantatré, un ti stanno!', 'Ahia, i’ mignolo!',
      'E io che le avevo lucidate!', 'Un sasso! …Un altro sasso!',
    ],
    [
      'I pantaloni! Icché vu guardate?', 'Le mutande l’ha comprate la mi’ mamma!', 'Un ridete, son pulite!',
      'Fate conto d’essere a i’ mare!', 'Nonna, chiudi gli occhi!', 'O che corrente d’aria!',
      'Un so più ’ndò mettere le mani!', 'Se mi vede i’ mi’ capo…', 'E ora i’ resto ’ndò lo metto?',
      'Niente foto, eh! Niente foto!', 'Eran larghi, ma mica così tanto!',
    ],
  ],
  /** a chi l'ha urtato, secondo chi è: i tipi di turista e i personaggi speciali */
  colpa: {
    selfie: ['Con codesto bastone spazzaci casa!', 'Son venuto bene, almeno?', 'Bella foto: c’è i’ mi’ gomito!'],
    mappa: ['Tu la tieni a rovescio, nini!', 'Ti ci porto io, ma scansati!', 'Siamo qui: addosso a me!'],
    gelato: ['Ora so di pistacchio!', 'O mangialo da fermo, i’ gelato!', 'La cialda ne i’ colletto, no!'],
    trolley: ['Icché tu ci porti, i’ Campanile?', 'Le rote su’ mi’ piedi, no!', 'Codesta valigia ha più targa di me!'],
    cappellone: ['Codesto cappello fa provincia!', 'L’è un cappello o un ombrellone?', 'Sotto costì un ci vedi nulla!'],
    guida: ['Seguite l’ombrello, un seguite me!', 'E qui vedete un fiorentino spogliato!', 'La visita guidata addosso a me, no!'],
    fotografo: ['Inquadra, inquadra… e un mi vede!', 'Tu m’hai messo a foco, sì!', 'O fotografa i’ marciapiede!'],
    zaino: ['Codesto zaino va targato!', 'Con lo zaino tu fai la ruspa!', 'O che ci tieni, i’ frigo?'],
    telefono: ['Alza i’ capo, c’è i’ mondo fòri!', 'O a chi tu scrivi, a Dante?', 'Mandagli scritto: «ho preso uno»!'],
    calzini: ['Sandali e calzini: ci credo tu sbandi!', 'Co’ i sandali un si frena, eh?'],
    buste: ['Tu hai comprato mezza Firenze!', 'Le buste in mano, mica ni’ muso!', 'Facevan lo sconto anche su’ fiorentini?'],
    innamorata: ['L’amore l’è cieco, s’è visto!', 'Bellini! Ma più in là!', 'Tre son troppi, fatemi passare!'],
    innamorato: ['Guarda lei, sì, ma anche avanti!', 'Bellino, ma levati!', 'L’amore l’è cieco, s’è visto!'],
    bastoncini: ['Un siam mica sull’Appennino!', 'Codesti cosi infilzano!', 'La vetta l’è di là!'],
    calciante: ['Oh, un gioco mica a i’ calcio storico!', 'Fallo! Arbitro!', 'Placcato come un sacco di patate!', 'E te tu saresti un difensore?!'],
    sposa: ['Auguri! E ora lasciami passare!', 'I’ bouquet si tira, un si dà ni’ muso!'],
    sposo: ['Auguri, eh! Ma guarda avanti!', 'Tu scappi? O scappa da quell’altra parte!'],
    beatrice: ['Beatrice! Icché ti feci di male?', 'Tanto gentile, sì… a gomitate!'],
    dante: ['Dante, guarda ’ndò tu vai!', 'Maestro! E la diritta via?!', 'Questa un la scrivere, eh!'],
    virgilio: ['E te tu saresti la guida?!', 'Virgilio, tu m’hai perso te!'],
    laureato: ['Dottore, i’ codice della strada?!', 'Centodieci e lode in spinte!'],
    vigile: ['Vigile, m’arresti lui! …Ah, gl’è lei.', 'La multa a me? M’ha preso lei!'],
    cameriere: ['I’ conto no! Un ho mangiato nulla!', 'Un tavolo? No, un risarcimento!'],
    tamburino: ['Codesto tamburo rintrona!', 'Rullo di tamburi… e botta!'],
    bagnante: ['I’ mare gl’è a Viareggio!', 'O ’ndò tu vai co’ i’ boccaglio?'],
    corridore: ['Corri, corri… ma guarda!', 'I’ traguardo l’è di là, un son io!'],
    monopattino: ['Codesto coso ha i freni, sai?', 'I’ campanello! Sòna i’ campanello!'],
    nonna: ['Nonna! Anche lei?!', 'Signora, che gomiti!'],
    fisarmonica: ['Bella musica, ma sòna più in là!', 'M’hai strizzato come i’ mantice!'],
    statua: ['O un eri di marmo?!', 'Anche le statue, ora!', 'Ti moveresti solo pe’ me, eh?'],
    diavolo: ['Diavolo d’un diavolo!', 'Co’ i’ forcone no, eh!', 'In ferie anche te? E stacci!'],
    caronte: ['Caronte, codesto remo tienilo basso!', 'Un la pago mica, la corsa!'],
    fantasma: ['O un si passava attraverso?!', 'Bu a chi?!', 'Un lenzolo! M’ha preso un lenzolo!'],
    mimo: ['O mimo, un mi rifare i’ verso!', 'Lo specchio l’ho di già a casa!', 'Di’ almeno «scusi»! …Ah, già.', 'M’ha copiato fino a i’ vestito!', 'Zitto zitto, m’ha preso!', 'Dove vo io, va lui. E poi: pum!'],
    alfiere: ['Un drappo ni’ muso, grazie!', 'Sbandiera in piazza, un su di me!', 'La bandiera l’ha steso anche me!', 'Bella mossa! Ora rimettila giù!', 'E s’è portato via i’ vestito a sventolo!', 'Attento a i’ giglio, che punge!'],
    // e quello che persona un è
    trenino: ['Peppeppeppeppè… ahi!', 'Codesto treno un ferma mai?!', 'Passaggio a livello! Passaggio a livello!', 'Un l’ho mica fatto, i’ biglietto!', 'Capotreno, freni! Freni!', 'Capodanno gl’è di là, ragazzi!'],
    trecarte: ['Dove l’è? Qui l’è! Ahi!', 'M’han fatto i’ gioco delle tre carte!', 'I’ buco l’era costì, un attimo fa!', 'Bari! L’avete spostato!', 'O ’ndò l’è ito, i’ passaggio?!'],
    insegna: ['O ignavo, guarda ’ndò tu corri!', 'Codesta ’nsegna un sta mai ferma!', 'Un ragioniam di lor… ahi!', 'Guarda e passa? Passa te!', 'Senza infamia, senza lode e senza freni!'],
    piccioni: ['Piccioni! Pure voi!', 'O pennuti, i’ vestito l’è mio!', 'M’ha derubato un piccione!', 'Un ho mica briciole, io!', 'E ora ’ndò la portan, codesta roba?'],
    tombino: ['O te che tu ci fai, lì sotto?!', 'Lavori in corso… addosso a me!', 'Bussa, prima di uscire!', 'Un tombino co’ i’ casco!', 'Finiranno mai, codesti lavori?'],
    bassotto: ['A cuccia, salsicciotto!', 'M’ha azzannato i’ vestito!', 'Bellino lui! …Molla!', 'Tienlo corto, codesto guinzaglio!', 'O chi porta a spasso chi?'],
    botte: ['Bono, i’ Chianti… ma ni’ bicchiere!', 'M’ha investito i’ vino!', 'Fermate codesta botte!', 'E un l’ho nemmeno assaggiato!', 'Spillato come una damigiana!'],
    cerbero: ['Tre teste, e nessuna gentile!', 'Cerbero, molla! Tutt’e tre!', 'A cuccia, a cuccia e a cuccia!', 'Triplo morso, senza sconto!'],
    arca: ['Farinata, un tu bussi mai?!', 'O chi ti risveglia, a te?!', 'Torna giù, che piglia freddo!', 'Dalla cintola in su, e i’ mio ’ndò va?'],
    masso: ['Codesto sasso va rimesso a posto!', 'Schiacciato come una schiacciata!', 'Un sasso! E bello grosso!'],
  } as Record<string, readonly string[]>,
  /** l'ha preso una fiammata, o uno spuntone di ghiaccio */
  bruciato: [
    'Brucia! Brucia!', 'O che m’arrostite?!', 'Ora son cotto a i’ sangue!',
    'Fòco! Fòco! Permesso!', 'Un son mica una bistecca!', 'M’han fatto la ceretta gratis!',
    'Sento odor di rosticciana… son io!', 'Acqua! Vin santo! Qualcosa!', 'A i’ sangue, ho detto, mica carbonizzato!',
  ],
  gelato: [
    'Ahia! Diaccio marmato!', 'E mica gl’è gelato bono!', 'M’ha punto un ghiacciolo!',
    'Brrr! Ridammelo!', 'Un ghiacciolo ne i’ fianco, no!', 'Diaccio e appuntito: che accoglienza!',
    'Ho i’ naso a stalattite!',
  ],
  /** quando recupera un vestito dal filo dei panni */
  panni: [
    'Questa l’è mia! …Più o meno.', 'Sa di bucato!', 'Poi la riporto, eh!',
    'Signora, grazie!', 'La mi sta anche bene!', 'Un po’ strettina, ma l’è gratis!',
    'Stesa a i’ sole: che lusso!', 'Ecco chi me l’aveva presa!', 'Sa di sapone bono!',
    'Asciutta asciutta!',
  ],
  panniPieni: [
    'Son già vestito, grazie!', 'Un mi serve nulla!', 'Un ci sto più dentro!',
    'Pare ch’abbia svaligiato un armadio!', 'Questa la tengo pe’ Natale!', 'Di scorta: un si sa mai!',
  ],
  /** ogni tanto, correndo */
  corsa: [
    'Permesso!', 'Permesso, eh!', 'Fatemi passare!',
    'I’ lampredotto si fredda!', 'Scusi! Scusino!', 'Oh, ma gl’è una strada!',
    'Avanti, avanti!', 'Sempre a mezzo, vu siete!', 'Levatevi di ’ostì!',
    'Ovvia, su!', 'Un sono un monumento!', 'La foto dopo!',
    'La mappa l’è a rovescio!', 'Icché gli guardano?', 'Dianzi ’un c’era nessuno!',
    'Fate largo, su!', 'Gambe, aiutatemi!', 'Ho fame, levatevi!',
    'Lasciate ogni selfie, voi ch’entrate!', 'Per me si va a i’ lampredotto!', 'Son di Firenze, io: ci abito!',
    'Un ho mica tempo da perdere!', 'O gente, un c’è mica i saldi!', 'Largo a’ giovani! …Insomma.',
    'Ho i’ fiatone e son appena partito!', 'La dieta lunedì. Oggi lampredotto!', 'I’ panino un aspetta nessuno!',
    'Se fo tardi finisce la salsa verde!', 'Chi va piano… un mangia!', 'Bellini siete, ma da un’altra parte!',
    'O che è, i’ corteo storico?', 'Lo stomaco brontola più di me!', 'Un mi fermate, che poi mi raffreddo!',
    'O nini, la destra l’è codest’altra!', 'O ’ndò vu andate tutti di qua?!', 'Se mi fermo, mi mettano in vetrina!',
    'Con du’ gomiti in più ero arrivato!', 'Ganzo qui, eh? Ora però spostatevi!', 'E pensare che c’era i’ tramme!',
    'Chi mi ferma mi paga da bere!', 'Piglio la rincorsa, vu siete avvisati!', 'M’è venuta un’acquolina…',
    'Dai retta a me: levati!', 'O quanti vu siete?! Fate a turno!', 'Un spingo mica, scivolo!',
    'Anfano, ma un mollo!',
  ],
  /** correndo, secondo il posto */
  corsaLuogo: {
    servi: ['In via de’ Servi… servitemi i’ passo!', 'Tanta strada, e tutti qui!', 'Fece prima i’ Brunelleschi a far la Cupola!', 'Marciapiedi larghi come un grissino!', 'Qui ci passavo in bicicletta, una volta!', 'Oh, la strada l’è dritta: andate dritti!'],
    lungarno: ['Se mi spingono, finisco ne l’Arno!', 'Arno, un ridere anche te!', 'Aria di fiume, fame da lupo!', 'Attenti a i’ muretto, eh!', 'O si nòta o si corre: io corro!', 'Qui anche le papere tengan la destra!'],
    uffizi: ['Un son in coda, son in ritardo!', 'La coda l’è di là! Io tiro dritto!', 'Qui anche i’ piccione ha i’ biglietto!', 'La Venere almeno sta ne la conchiglia!', 'I’ biglietto? Solo pe’ i’ lampredotto!', 'Tutta ’sta gente, e una panchina!'],
    signoria: ['Nettuno, bagnali te!', 'I’ David l’è nudo, io un ci tengo!', 'Piazza grande, e tutti addosso a me!', 'Perseo, dammi una mano! La testa no!', 'Palazzo Vecchio, spintoni novi!', 'Oh Biancone, fammi strada!'],
    ponte: ['Oro, oro… io vo’ i’ pane!', 'Un ponte solo, e vu ci siete tutti!', 'Se i’ ponte regge voi, regge tutto!', 'Un anello? No, grazie: un panino!', 'Cellini, fatti in là anche te!', 'Di là d’Arno si mangia! Fate passare!'],
  } as Record<string, readonly string[]>,
  /** ormai ci siamo */
  corsaQuasi: [
    'Sento l’odorino!', 'Scalda i’ pane, che arrivo!', 'Un chiudere! Un chiudere!',
    'Salsa verde e piccante, tutt’e due!', 'Ci siam quasi, gambe!', 'Mettimene da parte uno!',
    'Ultimo sforzo e poi si mangia!', 'Bagnamelo bene, i’ pane!',
  ],
  /** a petto nudo */
  corsaSvestito: [
    'Fa freschino, eh?', 'Fate finta di nulla!', 'L’è la moda di quest’anno!',
    'I’ lampredotto un guarda mica i’ vestito!', 'Un ho caldo: m’hanno spogliato!', 'Con la pancia fòri si corre meglio!',
    'Se mi vede la mi’ mamma…', 'O chi l’ha visti, i mi’ panni?',
  ],
  /** con le sole mutande */
  corsaMutande: [
    'Un vi voltate! Nemmeno te!', 'Questo l’è l’ultimo pezzo, eh!', 'Giù le mani, queste le mi servono!',
    'Elastico, un mi tradire!', 'Son mutande da festa, che credete!', 'Piano, che qui si rischia grosso!',
    'Vergogna? I’ lampredotto vale di più!', 'Copro io, voi un guardate!',
  ],
  /** scansato un calciante */
  dribbling: ['Olé! Passato di tacco!', 'Da che parte son andato? Boh!', 'Te tu pari un cancello aperto!', 'In Santa Croce un ti pigliano!', 'Saluti a casa!', 'Troppo lento, nini!'],
  /** una bella serie di schivate */
  bravate: ['Un mi pigliate nemmen co’ i’ retino!', 'Anguilla! M’han sempre detto anguilla!', 'Icché son bravo, oh!', 'Fiorentino purosangue!', 'Liscio come l’olio novo!', 'M’ha fatto la riga ne’ capelli!'],
  /** tutti e tre i fiorini */
  ricco: ['E con questi… doppia salsa!', 'Ricco! Offro io! …No, scherzo.', 'Tre fiorini: son un Medici!', 'I’ panino me lo fo co’ i’ resto!'],
  /** laggiù, fra le fiamme */
  corsaInferno: [
    'Turisti anche all’Inferno!', 'Per me si va a i’ lampredotto!', 'Dante ci mise tre giorni, io ho fame!',
    'Virgilio, indò tu sei?', 'Permesso, anime!', 'Che caldo! E son con la sciarpa!',
    'La diritta via l’era smarrita, eh!', 'Un selfie con la lava? Oh grulli!', 'Vuolsi così: levatevi!',
    'Qui si cuoce anche la trippa!', 'Anche quaggiù la coda? O che peccato fu?', 'Caronte, i’ resto!',
    'Minosse, son solo di passaggio!', 'Cerbero, a cuccia! …Bravo, nini.', 'Qui l’unico fresco son io!',
    'Un girone pe’ chi si ferma a mezzo, ci vòle!', 'Peggio di via Calzaioli i’ sabato!', 'Scotta i’ pavimento: meglio correre!',
    'Se mi pigliano, mi mettano a i’ forno!', 'Dannati e pure lenti!',
  ],
  /** e sul ghiaccio */
  corsaGhiaccio: [
    'Oh, che freddo!', 'Attenti alle teste!', 'Si sdrucciola!',
    'Laggiù un mastica… oh, i’ mi’ panino!', 'E la sciarpa la mi serviva ora!', 'Scusino, un pesto nessuno!',
    'Diaccio marmato pe’ davvero!', 'Un mi sento più i piedi!', 'Chi ha lasciato aperto i’ frigo?',
    'Lucifero, copriti, ti vien la tosse!', 'Un pattinavo dalle medie!', 'Bubbolo, ma un mi fermo!',
  ],
  dietrofront: [
    'Gl’è di là! Oh che grullo!', 'No, no: di là! Di là!', 'Dietrofront! Un lo dite a nessuno!',
    'O ’ndò vo? Gl’è da quell’altra parte!',
  ],
  /** passa davanti al banchino correndo dalla parte sbagliata */
  odorino: [
    'Che odorino… mah, tiriam via!', 'Sento i’ lampredotto… ma un lo vedo!', 'Questo profumo… no, tiriam via!',
  ],
  /** i premi, oltre a sfiorare la gente */
  premi: {
    scarto: 'Dribbling!', mimo: 'Fregato i’ mimo!', bravo: 'Bravo!', infilata: 'Fra du’ fochi!', calciante: 'Dribblato!', fiorino: 'Fiorino!', tris: 'Tris di fiorini!',
    pieno: 'Guardaroba pieno!', pulito: 'Senza un graffio!', intatto: 'Un m’han toccato!', panni: 'Rivestito!',
  },
  /** le lodi per chi non si fa toccare, sempre più grosse: la fila di premi dopo l'ultima ripete questa */
  lodi: ['Bravo!', 'Bravissimo!', 'Fenomeno!', 'Icché tu sei!', 'Un marziano!', 'Leggenda!'],
  /** cambiare corsia proprio all'ultimo davanti a qualcuno */
  scarti: ['Dribbling!', 'Che riflessi!', 'Olé!', 'Che scarto!', 'Ciaone!', 'Svelto!', 'Un’anguilla!', 'Finta e via!'],
  /** la prima sfiorata di una serie */
  sfiorate: ['Per un pelo!', 'Sfiorato!', 'Per un pelo!', 'A un dito!', 'Che brivido!', 'Pelo e contropelo!'],
  sfioratissimo: 'A un millimetro!',
  pelo: 'Per un pelo!',
  peloSerie: ['Per un pelo!', 'Doppio pelo!', 'Che pelo!', 'Peloso!', 'Imprendibile!', 'Un gatto!'],

  /** in due pezzi: il secondo non va mai spezzato a capo */
  sconfitta: ['T’hanno visto', 'i’ pipino!'],
  sconfittaSotto: (m: number): string => `Mancavano ${m} metri a i’ lampredotto`,
  sconfittaBattute: [
    'E fa anche fresco…', 'Un lo dite alla mi’ mamma.', 'Ovvia, un’artra vorta!',
    'Meno male un c’è la mi’ socera.', 'E dianzi avevo pure la sciarpa…', 'L’è i’ freddo, eh!',
    'Domani son su tutti i telefoni.', 'E ora chi ci torna a casa?', 'Fate conto ch’i’ sia una statua!',
    'Anche i’ David cominciò così.', 'Un c’è nemmeno una foglia di fico?', 'Se chiudo gli occhi un mi vedano.',
    'Qualcuno ha un tovagliolo? Grande?', 'E i’ panino se l’è mangiato un altro.', 'Stasera a casa vo pe’ i tetti.',
    'Domani cambio città. E nome.', 'Anche i’ piccione s’è voltato.', 'Io volevo solo un panino…',
  ],

  sconfittaInferno: [
    'M’ha visto anche Lucifero.', 'Nudo all’Inferno: Dante un l’aveva mica scritto.', 'Almeno qui fa caldo.',
    'Di tutti i gironi, proprio quello de’ nudi.', 'Ovvia, un’artra vorta!', 'Virgilio, voltati da quell’altra parte!',
    'E un girone pe’ chi ruba i panni?', 'Caldo sopra e spifferi sotto.', 'Caronte, un ce l’hai un asciugamano?',
    'Nel mezzo del cammin… senza mutande.',
  ],
  /** al primo morso */
  vittoria: [
    'Bono! E l’è ancora caldo!', 'Dammene un artro!', 'Altro che Paradiso!',
    'Con la salsa verde! La vita l’è bella!', 'Oh mamma, che bontà!', 'N’è valsa la pena, tutta!',
    'Un altro, e bagnatelo bene!', 'Ora sì che si ragiona!', 'Chi ha fame? Io, ancora!',
  ],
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
  vittoriaInferno: [
    'Bono! Un sapore dell’altro mondo!', 'Cotto a puntino, quaggiù!', 'Lucifero, dammene un morso!',
    'Settecent’anni di cottura: perfetto!', 'Le stelle dopo: ora si mangia!', 'Un panino così vale tutti i gironi!',
  ],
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
  titoloFinale: (addosso: number, inferno: boolean): string => (inferno ? IT.titoliInferno : IT.titoli)[addosso] ?? '',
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
  /** la riga sotto alla foto da condividere */
  fotoVinta: (vestiti: number, sfiorati: number, punti: number): string => `${vestiti} vestiti su 6  •  ${sfiorati} per un pelo  •  ${mille(punti)} punti`,
  salvata: 'Foto salvata!',
  telefono: 'Aprilo sul telefono',
  contestoPerso: 'Un attimo, si riaccende…',
} as const;

/** la stessa forma, con parole qualunque */
type Forma<T> = T extends string ? string
  : T extends (...a: infer A) => string ? (...a: A) => string
    : { readonly [K in keyof T]: Forma<T[K]> };
export type Testi = Forma<typeof IT>;

/** i testi nella lingua di chi gioca */
export const TESTI: Testi = LINGUA === 'en' ? EN : IT;
