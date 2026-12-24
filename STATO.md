# Stato dei lavori

**Leggere questo per primo se la sessione riparte.** Le scelte fatte sono in `DECISIONI.md`.

## Fase attuale
Il gioco è online: https://marvinbonazzo.github.io/permesso-gioco/ . Ogni `git push` su `main` lo prova, lo ricostruisce e lo aggiorna.
Lavoro in corso, un pezzo alla volta, pubblicando ogni pezzo finito:

1. [x] Gioco alleggerito per il telefono, protagonista nuovo (Gosto: uomo qualunque, giubbotto rosso e sciarpa viola), calciante dietro ai varchi, più difficile.
2. [x] Nuove mosse dei turisti: finta, zig-zag, foto all'indietro, catena, giravolta, trappola (online).
3. [ ] Percorso nuovo: piazzale degli Uffizi e piazza della Signoria.
4. [ ] Percorso nuovo: sopra Ponte Vecchio fino in Oltrarno.
5. [ ] Livelli sempre più difficili, ma sempre con un passaggio.
6. [ ] Personaggi nuovi e leggeri (bozza non compilabile in `.cache/aspetti-bozza.ts`).
7. [ ] Classifica pubblica col nome legato al telefono.

## Percorso 2 (Uffizi e Signoria): progetto
- Si corre verso nord: piazzale degli Uffizi con la torre di Palazzo Vecchio in asse, poi piega leggera a sinistra e piazza della Signoria. Arrivo in fondo alla piazza: la scena della vittoria guarda indietro verso Palazzo Vecchio e Loggia dei Lanzi.
- Ora: pomeriggio (sole alle spalle a sinistra, elevazione circa 50 gradi): ala destra, torre e palazzo in sole, ala sinistra in ombra. Ponte Vecchio (percorso 3) sara' al tramonto.
- Piante vere in `.cache/osm/{signoria,ponte}.json` (disegno con `.cache/osm/pianta.py`). Asse del piazzale a 18,9 gradi da nord; facciate a circa 13 m l'una dall'altra; lo spigolo di Palazzo Vecchio sporge fino all'asse.
- Foto: `.cache/foto/Façana_de_les_porxades_dels_Uffizi_de_Florència.jpg` (campata intera, quasi frontale), `Uffizi_13398546573.jpg` (pilastri con le statue), `2016_Piazzale_degli_Uffizi.jpg` (inquadratura di riferimento). Liste in `.cache/commons`, fogli con `.cache/fogli.py`.

- Altre foto gia' scaricate: `Palazzo_Vecchio_panorama_verticale.jpg` (prospetto con la torre, la migliore), `Palacio_Viejo_..._DD_97.jpg`, `Firenze_Palazzo_Vecchio_Esterno_Lato_Ovest_7.jpg`, `Firenze_loggia_dei_lanzi_2020_03.jpg` (prospetto senza folla). Lato sud del palazzo: riusare le colonne di finestre di sinistra della facciata.
- Misure vere: palazzo largo 45 m, merli a 43 m, torre 94 m; loggia larga circa 38 m, alta 21 m; campata degli Uffizi circa 11 m, gronda a circa 20 m.

## Finito
- Sei livelli in due luoghi: via dei Servi (1-3) e Lungarno davanti agli Uffizi, verso est (4-5) e verso Ponte Vecchio (6).
- Sconfitta con censura, vittoria al banchino, allenamento, pausa, crediti, immagine da condividere, audio sintetizzato.
- `GIOCA.bat` con codice QR, pubblicazione automatica in `.github/workflows/pubblica.yml`.

## Non verificato
- Prestazioni e audio su un telefono vero (Pixel 9a, iPhone 12 Pro).
- Audio su WebKit: il controllo `scripts/orecchio.mjs webkit` si ferma perché in quel browser di prova il gioco non ottiene un contesto audio. In Chromium è misurato e a posto.
- Codice QR letto da un telefono.

## Si può ancora migliorare
- Alcune facciate viste da vicinissimo sono un po' morbide: c'è ancora margine di peso (circa 15 MB su 35).

## Come si riprende
```bash
export PATH="$PWD/tools/node/node-v26.15.1-win-x64:$PATH" PLAYWRIGHT_BROWSERS_PATH="$PWD/tools/pw-browsers"
npx vitest run                 # logica e giocatori finti
npx vite build && npx playwright test
SITO=https://marvinbonazzo.github.io/permesso-gioco/ npx playwright test partita sconfitta   # le stesse prove sul sito pubblico
node scripts/foto.mjs shots/prova titolo,s60,s350,s520,perso3@350,vinto3 pc,tel
python scripts/crediti.py      # riscrive CREDITS.md dalle fonti
node scripts/sfilata.mjs <scaletta.mjs> shots/prova   # personaggi in passerella, da guardare
npx rolldown scripts/triangoli.ts --file .cache/triangoli.mjs --platform node --format esm && node .cache/triangoli.mjs
```
