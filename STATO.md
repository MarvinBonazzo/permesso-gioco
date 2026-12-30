# Stato dei lavori

**Leggere questo per primo se la sessione riparte.** Le scelte fatte sono in `DECISIONI.md`.

## Fase attuale
Il gioco è online: https://marvinbonazzo.github.io/permesso-gioco/ . Ogni `git push` su `main` lo prova, lo ricostruisce e lo aggiorna.
Tutto quello che è stato chiesto finora è fatto e pubblicato:

1. [x] Gioco alleggerito per il telefono, protagonista nuovo (Gosto: uomo qualunque, giubbotto rosso e sciarpa viola), calciante dietro ai varchi, più difficile.
2. [x] Nuove mosse dei turisti: finta, zig-zag, foto all'indietro, catena, giravolta, trappola.
3. [x] Percorso nuovo: piazzale degli Uffizi e piazza della Signoria (livelli 7-9).
4. [x] Classifica pubblica (`src/classifica/`): una riga per ogni partita mandata, anche a parità di nome.
5. [x] Quindici personaggi nuovi (`src/render/aspetti.ts`), con foto di gruppo in `docs/personaggi.jpg`.
6. [x] Percorso nuovo: sopra Ponte Vecchio al tramonto fino in Oltrarno (livelli 10-12), con due mosse nuove: vetrine e statua che salta.
7. [x] Alta definizione sul telefono senza rallentare: `src/render/quality.ts` misura il telefono mentre carica. Con `?fps` nell'indirizzo si legge quanto va veloce.
8. [x] Sfondo fermo: via muri doppi, pezzi accesi e spenti in vista, scatto della camera uscendo sul Lungarno, righe nere alle giunture.
9. [x] Percorsi che si aprono uno alla volta (`aperto` in `src/save.ts`); `?tutto` nell'indirizzo li apre per provare.
10. [x] Nome scelto a ogni partita e punti mandati solo se si vuole (`src/ui/soprannome.ts`).
11. [x] Camminata sempre uguale, tranne in mutande.
12. [x] Dito tenuto giù senza tremolii, freno tolto.
13. [x] Musica italiana che accelera (`src/audio/musica.ts`, melodie in notazione ABC) e Santa Lucia sul menu.
14. [x] Nuovi modi di fare punti: `PUNTI` in `src/game/levels.ts`, fiorini in `course.ts`, premi in `sim.ts`.
15. [x] Festa secondo i vestiti rimasti (`FESTA` in `src/app.ts`), schermata dei livelli sbloccati, nome con "Invio", classifica coi bottoni sotto, immagine da condividere senza sito.
16. [x] Cinque corsie a terra con la scia che dice dove passare: logica in `src/game/corsie.ts`, disegno in `src/render/corsie.ts`. Le righe restano per tutta la corsa, le istruzioni solo nei primi metri: `GUIDA` in `src/game/levels.ts`.
17. [x] Via il pavimento doppio all'inizio del percorso degli Uffizi, con una prova automatica che cerca le superfici doppie.
18. [x] Percorso segreto, l'Inferno (livelli 13-15): si apre dalla botola solo dopo aver battuto Ponte Vecchio. Prima il gioco non ne parla mai (lo controlla `tests/e2e/percorsi.spec.ts`).
19. [x] Corsie sottili per tutta la corsa, istruzioni nei primi 60 metri, musica nuova per l'Inferno, transenne degli Uffizi e lampo che restava acceso corretti.
20. [x] Corsia più larga, urti che corrispondono a quello che si vede, difficoltà di tutti i livelli alzata di poco.
21. [x] Turisti sempre in mezzo alla loro corsia (`buildWave` in `src/game/course.ts` lavora per corsie, non per metri), circa 400 battute (`src/text/testi.ts`), quattro ostacoli nuovi (`src/render/ostacoli.ts`: piccioni, tombino, bassotto, botte), difficoltà di ogni livello alzata di poco.
22. [x] Da Ponte Vecchio in poi molto più difficile, con quattro mosse nuove (`mimo`, `bandiera`, `trenino`, `trecarte` in `buildWave`; prove in `tests/unit/mosse.test.ts`), istruzioni solo nel primo livello (`siSpiega`), lodi e dribbling (`LODI`, `SCARTO`, `PUNTI` in `src/game/levels.ts`). I livelli 1-9 sono rimasti identici.
23. [x] Molta più gente nei livelli 10-15 (`calca` in `src/game/levels.ts`) e, all'Inferno, solo lava accanto alla strada (`blender/inferno.py`). Pubblicato il 24 dicembre 2026.
24. [x] "Ricomincia da capo" nella pausa, e livelli 10-15 leggibili: ogni mossa si annuncia a terra in tempo (`avviso`).
25. [x] Corsa infinita: i quattro luoghi in fila, sempre più difficile, con la sua classifica. Regole in fondo a `src/game/levels.ts` (`passo`, `durezza`, `livelliInfiniti`), tappe preparate in `src/game/tappe.ts`, passaggio da un luogo all'altro in `cambioTappa` (`src/app.ts`), prove in `tests/unit/infinita.test.ts` e `tests/e2e/infinita.spec.ts`.
26. [x] Livelli 10-15 più chiari: nessuno fermo sul ponte, meno gente, mosse annunciate prima, chi taglia cambia una corsia sola (`corti`, `respiro` in `src/game/levels.ts`). Ponte Vecchio si apre dopo gli Uffizi.
27. [x] Classifica solo per chi gioca davvero: ogni punteggio porta con sé la partita, e chi guarda la fa rigiocare dall'arbitro (`src/arbitro`, `src/classifica/giudice.ts`). Motore chiuso fuori dalle prove (`src/prove.ts`). **Se si cambia la strada, la difficoltà o i punti: `npm run arbitro`** (lo ricorda `tests/unit/arbitro.test.ts`; `--rifai` solo se l'ultimo arbitro non è mai uscito). `public/albo.json`: le partite di prima delle prove e quelle già controllate, aggiornato a ogni pubblicazione. Per togliere qualcuno: `npm run albo -- --cerca Nome`, poi la chiave in `ESCLUSI`.
28. [x] Gioco anche in inglese (`src/text/lingua.ts` decide la lingua, `src/text/inglese.ts` ha i testi, prove in `tests/unit/testi.test.ts` e `tests/e2e/lingua.spec.ts`). Chi aggiunge una frase in `testi.ts` la aggiunge anche lì.

## Come si aggiunge un percorso
Luogo: `blender/<luogo>.py` (modello e cottura) -> `blender/<luogo>_esporta.py` -> `node scripts/impacchetta.mjs <luogo>` -> `public/citta/<luogo>/`.
Gioco: `PERCORSI` in `src/game/levels.ts`, strada in `src/render/path.ts`, scena in `src/render/city<Luogo>.ts` e `city.ts`, comparse, transenne, arrivo, testi, musica.
Difficoltà: `tests/unit/giocatori.test.ts` stampa quante volte vincono i giocatori finti, percorso per percorso. Prove: gli elenchi in `tests/` e `scripts/foto.mjs`.

## Finito
- Percorso 1: via dei Servi (livelli 1-3) e Lungarno davanti agli Uffizi, verso est (4-5) e verso Ponte Vecchio (6).
- Percorso 2: piazzale degli Uffizi (7-8) e piazza della Signoria (9).
- Percorso 3: Ponte Vecchio al tramonto (10-11) e Oltrarno (12). Scena: `blender/ponte.py` (`bozza a…k` per guardare, `prova` veloce, `cuoci` definitiva, circa 4 minuti) -> `blender/ponte_esporta.py` -> `impacchetta.mjs ponte`; atlanti in `blender/foto/{botteghe,muri,riva2,cielo_sera}.py`.
- Percorso segreto: Porta e gola di lava (13), Città di Dite, cioè via dei Servi che brucia (14), ghiaccio di Cocito con Lucifero (15); l'unico terreno è la strada, il resto è lava. Scena: `blender/inferno.py` -> `blender/inferno_esporta.py` -> `impacchetta.mjs inferno` (`inferno modelli` rifà solo i modelli, in un secondo); atlanti in `blender/foto/{inferno_tex,cielo_inferno}.py`; fuochi e fiammate in `src/render/fuoco.ts`; diavoli, fantasmi e Caronte sono i `DANNATI` di `src/render/aspetti.ts`.
- Arbitro: oltre 1.500 partite di giocatori finti che si muovono come una mano o una tastiera, tutte accettate; mai provato su una partita di una persona vera.
- Classifica: provata nel browser con un archivio finto e una volta con quelli veri (nome finto, scadenza un giorno).
- Sconfitta con censura, vittoria al banchino, allenamento, pausa, crediti, immagine da condividere, audio sintetizzato.
- `GIOCA.bat` con codice QR, pubblicazione automatica in `.github/workflows/pubblica.yml`.

## Non verificato
- Prestazioni e audio su un telefono vero (Pixel 9a, iPhone 12 Pro).
- Audio su WebKit: il controllo `scripts/orecchio.mjs webkit` si ferma perché in quel browser di prova il gioco non ottiene un contesto audio. In Chromium è misurato e a posto.
- Codice QR letto da un telefono.
- La tastiera vera del telefono sopra al campo del nome: provata solo restringendo la finestra.

## Si può ancora migliorare
- Alcune facciate viste da vicinissimo sono un po' morbide: c'è ancora margine di peso (circa 32 MB su 35 con tutti i luoghi: per un altro percorso bisogna prima alleggerire qualcosa).

## Come si riprende
```bash
export PATH="$PWD/tools/node/node-v26.15.1-win-x64:$PATH" PLAYWRIGHT_BROWSERS_PATH="$PWD/tools/pw-browsers"
npx vitest run                 # logica e giocatori finti
npx vite build && npx playwright test
SITO=https://marvinbonazzo.github.io/permesso-gioco/ npx playwright test partita sconfitta   # le stesse prove sul sito pubblico
node scripts/foto.mjs shots/prova titolo,s60,s350,s520,perso3@350,vinto3 pc,tel
python scripts/crediti.py      # riscrive CREDITS.md dalle fonti
node scripts/buchi.mjs         # percorre le strade col cielo fucsia e dice dove manca un pezzo di città (FONDALI=1: anche dove si vede il fondo fra due rocce)
node scripts/sfarfalla.mjs dist duomo tel 4-590/2 0.4 -   # muri che si contendono lo stesso punto
node scripts/puntini.mjs duomo tel 6                      # pixel di cielo fra un pezzo e l'altro, che luccicano
node scripts/lampi.mjs dist duomo tel 4-590               # pezzi di città accesi o spenti in vista
node scripts/scatti.mjs dist duomo tel 4-60               # cambi improvvisi, a passi di 2 cm (50 m per volta)
node scripts/comparsi.mjs dist duomo tel                  # persone che spuntano dal nulla
node scripts/camera.mjs dist duomo                        # inquadratura senza scatti
python scripts/doppioni.py                                # facce sovrapposte nei modelli
node scripts/orecchio.mjs chromium menu,inizio,fine,vittoria dist   # registra la musica e ne misura il volume
node scripts/sfilata.mjs <scaletta.mjs> shots/prova   # personaggi in passerella, da guardare
npx rolldown scripts/triangoli.ts --file .cache/triangoli.mjs --platform node --format esm && node .cache/triangoli.mjs
```
