# Decisioni

Scelte fatte senza chiedere, con il motivo in una riga.

## Richieste arrivate a lavoro iniziato
- **Solo due luoghi**: via dei Servi con la Cupola in fondo (livelli 1-3) e il Lungarno davanti agli Uffizi, percorso in un verso e poi nell'altro (livelli 4-6). Lo ha chiesto l'utente; sostituisce la tabella dei sei luoghi. Le regole dei sei livelli restano quelle.
- **Personaggi buffi confermati, Firenze il più realistica possibile**: tempo e peso dei file vanno alla città.

- **Via lo scatto e la mossa "di fianco"**: chiesto dall'utente dopo averci giocato. Restano lo spostamento laterale e il freno.
- **Nessuna fila è mai una parete**: da 1,3 s prima dell'incontro ogni fila mostra un passaggio di almeno 0,8 m; il "muro" ha una porta di 0,9-1 m. L'utente aveva trovato 5 persone in riga impossibili da superare.
- **Il protagonista è Gosto, un uomo qualunque**: pelle chiara, capelli castani corti, corporatura normale, come chiesto dall'utente. I vestiti li ho scelti io: sciarpa viola, giubbotto rosso, camicia azzurra, scarpe da ginnastica bianche, jeans, mutande coi cuori. Rosso e viola accesi insieme non li porta nessun turista: si ritrova con la coda dell'occhio.
- **Dietro a un varco unico può esserci solo un calciante** (calcio in costume, dal livello 4): l'utente lo voleva, ma visibile. Braccia al cielo sopra la folla, cerchio a terra da 7 s prima, e da un lato almeno si passa sempre larghi. Nessun altro può nascondersi lì dietro.
- **Difficoltà molto alta**: l'utente l'ha chiesta due volte. Il giocatore finto bravo vince circa 2 volte su 100 (non più 1 su 10), quello perfetto sempre e senza urti.
- **Aiuti solo sul telefono**: dito più sensibile, visuale più alta, tempo più lento del 12% e segni a terra un po' più lunghi; su PC nessun aiuto.

## Percorso nuovo: Uffizi e Signoria (24 dicembre 2026)
- **Un percorso a parte, da scegliere sul titolo**, e non altri 500 m in coda al primo: chi perde al livello 8 riparte dal 7, e chi è alle prime armi resta sul più facile. Record, allenamento e classifica sono separati.
- **Il piazzale è lungo il triplo del vero**: a 8-9 metri al secondo quello vero durerebbe un quarto di minuto. Si vede sempre Palazzo Vecchio in fondo, ingrandito da lontano come faceva la Cupola.
- **Prima in ombra, poi la piazza in pieno sole**: fa capire al volo che si è cambiato livello.
- **Livelli misurati con i giocatori finti**: quello perfetto arriva sempre senza urti, quello bravo circa una volta su cento.

## Percorso nuovo: sopra Ponte Vecchio (24 dicembre 2026)
- **Al tramonto**: gli altri due percorsi sono di mattina. Qui la strada sta in ombra e le vetrine degli orafi sono accese, così si riconosce al primo sguardo e la fatica cresce anche nell'umore.
- **Botteghe e case da fotografie vere**: quattordici botteghe diverse, il Corridoio, le case di Borgo San Jacopo e il Ponte Santa Trinita. I nomi veri sono coperti da tende e insegne inventate.
- **Il ponte è più lungo del vero** (circa 460 m invece di 95): alla velocità di questi livelli quello vero durerebbe dieci secondi.
- **A metà si apre sull'Arno**: arcate da una parte, terrazza col busto del Cellini dall'altra, e il sole basso che taglia la strada. Lì cambia il livello.
- **Alla fine del ponte una piazzetta chiusa da case vere**, che non fanno ombra alla strada: si vede solo quando la camera si volta, ma lì il sole basso deve arrivare.
- **I buchi li cerca un programma** (`scripts/buchi.mjs`): percorre le tre strade metro per metro col cielo dipinto di fucsia. Ne ha trovati anche nel primo percorso, dove a occhio non li avevo visti.
- **Arrivo in Oltrarno, in uno slargo con le lampadine**: la terrazza degli Uffizi era già l'arrivo del primo percorso.
- **Due mosse solo qui**: chi guarda una vetrina e fa un passo indietro in mezzo alla strada senza voltarsi, e la statua vivente che salta di lato col piedistallo. La statua ha sempre il segno a terra, anche nel livello senza segni, perché da lontano non si distingue da una vera.
- **Il più difficile dei tre**: si arriva a 11 m/s. Il giocatore finto perfetto lo finisce sempre senza urti, quello bravo circa una volta su cento.
- **L'elenco dei livelli scorre da solo**: con dodici livelli il tasto "Indietro" finiva fuori dallo schermo dei telefoni piccoli.

## Classifica
- **Rete Nostr invece di un server**: gli altri archivi gratuiti chiedono un account o una chiave segreta, che in un sito pubblico chiunque potrebbe leggere. Qui ogni punteggio è firmato dal telefono e copiato in cinque archivi diversi: se uno chiude, restano gli altri.
- **Il telefono si riconosce da una chiave tenuta in due memorie del browser**: un sito non può leggere il numero di serie o altri dati veri del telefono, ed è giusto così.
- **Il nome si sceglie una volta sola**, è unico, da 2 a 14 lettere, senza parolacce né numeri di telefono; prima di confermare c'è scritto che lo vedono tutti.
- **Ci si collega agli archivi solo se si apre la classifica o se si è iscritti**: chi non vuole partecipare non manda niente a nessuno.
- **Punti: 20 al metro, 100-500 a sfiorata, 10.000 per l'arrivo, 2.000 a vestito.** Prima una lunga serie di sfiorate valeva più di arrivare in fondo.
- **Contano solo le partite vere**: niente allenamenti, niente indirizzi truccati.

## Gioco
- **Arrivo al banchino sulla terrazza degli Uffizi, con Ponte Vecchio davanti**: con due soli luoghi non si attraversa il ponte, ma lo si vede per tutto il livello finale.
- **Il dietrofront ("Gl'è di là, grullo!")**: serve a guardare il Lungarno da tutte e due le parti e fa ridere.
- **Un voltone buio fra i due luoghi**: nasconde il cambio di scena senza interrompere la corsa e dà il tempo di caricare il secondo posto.
- **Onestà garantita**: ogni ondata è verificata facendo passare un giocatore largo quanto il varco minimo (1,0 m, poi 0,8 m) a velocità comoda (2,8 m/s di lato, contro i 4,8 massimi). Se non passa, l'ondata si rifà.
- **Lunghezze dei livelli**: 80, 92, 106, 102, 80 e 140 m, regolate con i giocatori finti.

## Grafica
- **Cupola e Ponte Vecchio un po' più vicini del vero**: devono restare riconoscibili anche nello schermo stretto di un telefono in verticale.
- **Animazioni scritte a mano nel codice** invece della libreria Quaternius (facoltativa): con teste enormi e gambe corte quelle realistiche non stanno bene addosso.
- **Ombre dei personaggi proiettate a terra** (geometria schiacciata, una passata): nette come al sole vero e molto più leggere di una shadow map sul telefono.
- **Turisti disegnati con istanze**: una chiamata per tipo, ossa in una texture. Quelli lontani e tutte le ombre stanno in una sagoma comune da 500 triangoli: una chiamata sola.
- **Tutto ciò che si vedrà in corsa si prepara durante il caricamento** (prova generale dietro alla schermata iniziale): gli scatti sul telefono nascevano da colori e immagini preparati mentre si correva.
- **Sul telefono al massimo 60 fotogrammi e qualità che scende da sola**, ricordata per la volta dopo: un'amica dell'utente giocava a scatti.

- **Facciate, Cupola e Ponte Vecchio ricavati da fotografie vere** (Wikimedia Commons, licenze libere), raddrizzate e stese su rilievi modellati: è la strada più corta verso una Firenze credibile. Le insegne vere sono sostituite da insegne inventate.
- **Blender calcola solo la luce**: colore della foto per luce precalcolata, così il telefono fa una sola moltiplicazione.
- **Comparse lungo i muri e turisti semplificati da lontano**: la città è viva e il conto dei triangoli resta basso. Se il telefono fatica spariscono le comparse, mai i turisti da schivare.
- **I panni stesi hanno pali e corda**: una camicia sospesa in aria sembrava un errore.
- **Nella sconfitta non si disegna chi sta fra la camera e il protagonista**: la scena deve leggersi subito.

## Audio
- **Tutto sintetizzato nel browser**, due tarantelle originali comprese: nessun file da scaricare e nessuna licenza da rispettare.

## Tecnica
- **Le texture ricavate dalle foto sono CC BY-SA 4.0**, come chiede una parte delle foto di partenza.
- **Pubblicazione in due fasi** (prima costruisce, poi pubblica): in una fase sola GitHub cercava il pacchetto prima che fosse visibile.
- **Node, Blender, Python e browser di test dentro `tools/`**, fuori da git: niente permessi di amministratore.
- **Caratteri**: Bowlby One (ridotto e rinominato "Permesso Grido", come chiede la licenza OFL) e Barlow Condensed.

## Mosse nuove dei turisti (24 dicembre 2026)
- **Finta**: fa per andare di là e torna indietro. Gli occhi mentono, il segno a terra dice la verità: è l'unica mossa che insegna a fidarsi del segno.
- **Zig-zag al telefono**: ondeggia con un ritmo regolare; il segno mostra dov'è quando lo incontri.
- **Foto all'indietro**: il fotografo cammina dando le spalle e chi si fa ritrarre sta in posa più in là: passare in mezzo alla foto si può.
- **Catena a braccetto**: tre o quattro amici che ondeggiano insieme come un cancello.
- **Giravolta**: chi ha lo zaino si gira e per un attimo occupa il doppio; il cerchio a terra è largo quanto lo zaino.
- **Trappola**: due porte e un calciante che all'ultimo corre a tapparne una, di solito la più comoda. Il suo cerchio si vede da lontano e il segno c'è anche nei livelli senza segni, perché sia sempre leggibile.
- Stessa regola di onestà di prima: il percorso senza urti esiste sempre (270 partite su 270) e una porta larga almeno 0,8 m si vede da 1,3 s prima.

## Personaggi nuovi (24 dicembre 2026)
- **Quindici, scelti fra chi a Firenze si incontra davvero**: sposi col bouquet, Dante e Beatrice in costume, Virgilio che fa la guida, laureato, vigile, cameriere con gli spritz, tamburino del corteo storico, bagnante fuori posto, corridore, monopattino, nonna col carrello, fisarmonicista, statua vivente. Fanno ridere per quello che fanno o portano, mai per la provenienza.
- **Sono solo un aspetto**: larghezza, velocità, mosse e difficoltà restano quelle del turista che c'è sotto. Così i giocatori finti valgono ancora e la stessa partita resta uguale per tutti.
- **Con parsimonia**: circa uno su sei, mai due uguali a meno di 60 m. Se fossero dappertutto non farebbero più ridere.
- **Leggeri**: da vicino hanno al massimo 3.000 triangoli e da lontano circa la metà, e i modelli che non sono in scena non vengono nemmeno scorsi. Col processore rallentato sei volte costano circa mezzo millisecondo a fotogramma.
