# Permesso!

## ▶ [Gioca subito: marvinbonazzo.github.io/permesso-gioco](https://marvinbonazzo.github.io/permesso-gioco/)

Si apre dal browser, su PC e telefono, senza installare niente.

Un fiorentino, centinaia di metri di turisti e un panino al lampredotto che si fredda. A ogni urto si perde un vestito: al sesto, *t'hanno visto i' pipino*.

## Percorsi

| Percorso | Livelli | Dove |
|---|---|---|
| Duomo e Lungarno | 1-6 | via dei Servi con la Cupola in fondo, poi il Lungarno davanti agli Uffizi, guardato in tutti e due i versi |
| Uffizi e Signoria | 7-9 | il piazzale degli Uffizi, Palazzo Vecchio, la Loggia dei Lanzi e piazza della Signoria |
| Ponte Vecchio | 10-12 | sopra il ponte al tramonto, fra le botteghe degli orafi e la terrazza sull'Arno, fino al banchino in Oltrarno |

All'inizio c'è solo il primo: chi arriva in fondo apre gli Uffizi, e chi finisce gli Uffizi apre Ponte Vecchio. Si va dal più facile al più cattivo, ma un passaggio senza urti c'è sempre. E chi batte anche Ponte Vecchio guardi bene dove mette i piedi…

Insieme agli Uffizi si apre la **corsa infinita**: tutti i luoghi in fila, uno dopo l'altro, coi vestiti e i punti che restano addosso. Si va sempre più svelti, la gente è sempre più fitta, e finito il giro si ricomincia più forte. Non c'è un arrivo: contano i metri fatti prima di restare ignudi, e c'è una classifica apposta.

![I tre percorsi](docs/percorsi.jpg)

## Chi s'incontra

I turisti di sempre (selfie, mappe al contrario, gelati, trolley, cappelli enormi) e quindici personaggi nuovi. Non cambiano la difficoltà: cambia solo chi ti viene addosso.

![I quindici personaggi nuovi](docs/personaggi.jpg)

## Giocare

Dal [link](https://marvinbonazzo.github.io/permesso-gioco/), oppure senza internet con doppio clic su `GIOCA.bat`: apre il gioco sul PC e mostra un codice QR per il telefono sulla stessa rete Wi-Fi.

| Azione | PC | Telefono |
|---|---|---|
| Di lato | trascina col mouse, frecce, A/D | trascina il dito |

Sul telefono basta tenere giù il dito e trascinarlo.

Ognuno sta sempre in mezzo alla sua corsia: se quella dove corri è libera, è libera davvero.

E non ci sono solo persone. Lo stormo di piccioni che si alza e va a posarsi nella corsia accanto, l'operaio che sbuca dal tombino, il bassotto che tira il guinzaglio di traverso, la botte di Chianti che rotola:

![Piccioni, tombino, bassotto e botte](docs/ostacoli.jpg)

Da Ponte Vecchio in poi si fa sul serio: la strada è molto più affollata che nel primo percorso, e arrivano altri quattro impicci:

- **il mimo** ti copia corsia per corsia, poi si pianta: va scartato all'ultimo;
- **lo sbandieratore** chiude una corsia con la bandiera, se la passa sopra la testa e chiude quella dall'altra parte;
- **il trenino** viene avanti dritto, mani sulle spalle, e poi taglia la strada come una biscia;
- **le tre carte**: una fila intera con un varco solo, che cambia posto due volte.

Per terra si vedono appena appena cinque corsie sottilissime. Nei primi 60 metri del primo livello ci sono anche le istruzioni: la scia verde dice dove passare, il rosso dove c'è qualcuno. Poi, e in tutti gli altri percorsi, bisogna arrangiarsi. Le corsie non obbligano a niente: ci si muove liberi, anche fra l'una e l'altra.

## Punti

| Come | Punti |
|---|---|
| Ogni metro | 20 |
| Per un pelo: sfiorare un turista senza toccarlo | 100, e in serie fino a 500 |
| Fra du' fochi: passare in mezzo a due persone vicine | 150 |
| Dribbling: cambiare corsia proprio all'ultimo davanti a qualcuno | 100 |
| Bravo, Bravissimo, Fenomeno…: tante file di seguito senza farsi toccare | 250, poi 500, fino a 1.500; un urto fa ripartire da capo |
| Fregato i' mimo: scartarlo quando si pianta | 300 |
| Dribblato: superare il calciante in maglia che ti sbarra la strada | 300 |
| Fiorino d'oro raccolto | 100, e altri 200 se si prendono tutti e tre |
| Panni stesi, se manca un vestito | 250 e il vestito torna addosso |
| Panni stesi, se si è già vestiti di tutto punto | 2.000 |
| Livello finito senza un graffio | 1.000 |
| Arrivo | 10.000, più 2.000 per ogni vestito rimasto |
| Arrivo senza farsi mai toccare | altri 5.000 |

## Classifica

Alla fine di ogni partita si può scrivere un nome e mettere i punti nella classifica che vedono tutti. Ogni partita mandata è una riga: se due persone usano lo stesso nome, restano due righe con lo stesso nome e i loro punti.

Non c'è un server: ogni telefono firma i suoi punti con una chiave nata lì dentro e li affida a cinque archivi pubblici della rete [Nostr](https://github.com/nostr-protocol/nips). Per questo:

- chi cancella i dati del browser, o ne usa un altro, risulta un giocatore nuovo;
- un nome pubblicato non si può cancellare con certezza: meglio un soprannome che nome e cognome. Per nasconderlo dalla classifica del gioco basta aggiungere la sua chiave (`npm run albo -- --cerca Nome`) a `ESCLUSI` in `src/classifica/archivio.ts`.

**La classifica è per chi gioca con le sue mani**: niente programmi che giocano da soli, niente punteggi inventati, neanche con l'aiuto di un assistente AI. Insieme ai punti viaggia la partita: da dove nasce la strada (dipende da chi gioca, quindi non si copia quella di un altro) e dove si è passati. Chi apre la classifica la fa rigiocare da un arbitro (`src/arbitro`, congelato in `public/arbitri`): se i punti non tornano, o se a muoversi era chiaramente un programma, quella riga non compare. Chi è bravo a programmare e ci si mette d'impegno può ancora farcela, perché il codice è pubblico e un server che sorvegli non c'è.

## Sviluppo

```bash
npm ci
npm run dev      # prova
npm run build    # sito statico in dist/
npm test         # logica e giocatori finti
npm run e2e      # partite vere su Chromium e WebKit (prima: npx playwright install chromium webkit)
```

Il gioco è in italiano e in inglese. La lingua la decide `src/text/lingua.ts`: prima il link (`?lang=it` o `?lang=en`), poi l'ultima scelta, poi il browser. L'italiano sta in `src/text/testi.ts`, l'inglese in `src/text/inglese.ts`: una prova controlla che non manchi niente. I cartelli e le insegne per strada restano in italiano, perché siamo a Firenze.

Le texture e i modelli in `public/citta` nascono dagli script in `blender/`. Il codice QR funziona solo con `GIOCA.bat`.

## Pubblicare

Ogni `git push` sul ramo `main` rifà i test, ricostruisce il gioco e aggiorna il sito da solo, con `.github/workflows/pubblica.yml`.

Fonti e licenze sono in [CREDITS.md](CREDITS.md).
