# Stato dei lavori

**Leggere questo per primo se la sessione riparte.** Le scelte fatte sono in `DECISIONI.md`.

## Fase attuale
Gioco finito e pubblicato: https://marvinbonazzo.github.io/permesso-gioco/ . Ogni `git push` su `main` lo ricostruisce e lo aggiorna.

## Finito
- Sei livelli in due luoghi: via dei Servi (1-3) e Lungarno davanti agli Uffizi, verso est (4-5) e verso Ponte Vecchio (6).
- Sconfitta con censura, vittoria al banchino, allenamento, pausa, crediti, immagine da condividere, audio sintetizzato.
- `GIOCA.bat` con codice QR, pubblicazione automatica in `.github/workflows/pubblica.yml`.
- Ultimo giro di prove sulla versione finale: `vitest` 8 su 8; Playwright 26 passate e 6 saltate di proposito, su Chromium e WebKit, formato PC e telefono.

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
```
