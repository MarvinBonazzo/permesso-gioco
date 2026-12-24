# Stato dei lavori

**Leggere questo per primo se la sessione riparte.** Le scelte fatte sono in `DECISIONI.md`.

## Fase attuale
Il gioco è online: https://marvinbonazzo.github.io/permesso-gioco/ . Ogni `git push` su `main` lo prova, lo ricostruisce e lo aggiorna.
Tutto quello che è stato chiesto finora è fatto e pubblicato:

1. [x] Gioco alleggerito per il telefono, protagonista nuovo (Gosto: uomo qualunque, giubbotto rosso e sciarpa viola), calciante dietro ai varchi, più difficile.
2. [x] Nuove mosse dei turisti: finta, zig-zag, foto all'indietro, catena, giravolta, trappola.
3. [x] Percorso nuovo: piazzale degli Uffizi e piazza della Signoria (livelli 7-9).
4. [x] Classifica pubblica col nome legato al telefono (`src/classifica/`).
5. [x] Quindici personaggi nuovi (`src/render/aspetti.ts`), con foto di gruppo in `docs/personaggi.jpg`.
6. [x] Percorso nuovo: sopra Ponte Vecchio al tramonto fino in Oltrarno (livelli 10-12), con due mosse nuove: vetrine e statua che salta.

## Come si aggiunge un percorso
Luogo: `blender/<luogo>.py` (modello e cottura) -> `blender/<luogo>_esporta.py` -> `node scripts/impacchetta.mjs <luogo>` -> `public/citta/<luogo>/`.
Gioco: `PERCORSI` in `src/game/levels.ts`, strada in `src/render/path.ts`, scena in `src/render/city<Luogo>.ts` e `city.ts`, comparse, transenne, arrivo, testi, musica.
Difficoltà: `.cache/t3.ts` e `.cache/mosse3.ts` (giocatori finti per percorso). Prove: gli elenchi in `tests/` e `scripts/foto.mjs`.

## Finito
- Percorso 1: via dei Servi (livelli 1-3) e Lungarno davanti agli Uffizi, verso est (4-5) e verso Ponte Vecchio (6).
- Percorso 2: piazzale degli Uffizi (7-8) e piazza della Signoria (9).
- Percorso 3: Ponte Vecchio al tramonto (10-11) e Oltrarno (12). Scena: `blender/ponte.py` (`bozza a…k` per guardare, `prova` veloce, `cuoci` definitiva, circa 4 minuti) -> `blender/ponte_esporta.py` -> `impacchetta.mjs ponte`; atlanti in `blender/foto/{botteghe,muri,riva2,cielo_sera}.py`.
- Classifica: provata nel browser con un archivio finto e una volta con quelli veri (nome finto, scadenza un giorno).
- Sconfitta con censura, vittoria al banchino, allenamento, pausa, crediti, immagine da condividere, audio sintetizzato.
- `GIOCA.bat` con codice QR, pubblicazione automatica in `.github/workflows/pubblica.yml`.

## Non verificato
- Prestazioni e audio su un telefono vero (Pixel 9a, iPhone 12 Pro).
- Audio su WebKit: il controllo `scripts/orecchio.mjs webkit` si ferma perché in quel browser di prova il gioco non ottiene un contesto audio. In Chromium è misurato e a posto.
- Codice QR letto da un telefono.

## Si può ancora migliorare
- Alcune facciate viste da vicinissimo sono un po' morbide: c'è ancora margine di peso (circa 23 MB su 35).

## Come si riprende
```bash
export PATH="$PWD/tools/node/node-v26.15.1-win-x64:$PATH" PLAYWRIGHT_BROWSERS_PATH="$PWD/tools/pw-browsers"
npx vitest run                 # logica e giocatori finti
npx vite build && npx playwright test
SITO=https://marvinbonazzo.github.io/permesso-gioco/ npx playwright test partita sconfitta   # le stesse prove sul sito pubblico
node scripts/foto.mjs shots/prova titolo,s60,s350,s520,perso3@350,vinto3 pc,tel
python scripts/crediti.py      # riscrive CREDITS.md dalle fonti
node scripts/buchi.mjs         # percorre le strade col cielo fucsia e dice dove manca un pezzo di città
node scripts/sfilata.mjs <scaletta.mjs> shots/prova   # personaggi in passerella, da guardare
npx rolldown scripts/triangoli.ts --file .cache/triangoli.mjs --platform node --format esm && node .cache/triangoli.mjs
```
