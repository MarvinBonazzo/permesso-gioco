# Stato dei lavori

**Leggere questo per primo se la sessione riparte.** Le scelte fatte sono in `DECISIONI.md`.

## Fase attuale
Il gioco è online: https://marvinbonazzo.github.io/permesso-gioco/ . Ogni `git push` su `main` lo prova, lo ricostruisce e lo aggiorna.
Lavoro in corso, un pezzo alla volta, pubblicando ogni pezzo finito:

1. [x] Gioco alleggerito per il telefono, protagonista nuovo (Gosto: uomo qualunque, giubbotto rosso e sciarpa viola), calciante dietro ai varchi, più difficile.
2. [ ] Nuove mosse dei turisti (finta, retromarcia per la foto, zig-zag, giravolta con lo zaino...).
3. [ ] Percorso nuovo: piazzale degli Uffizi e piazza della Signoria.
4. [ ] Percorso nuovo: sopra Ponte Vecchio fino in Oltrarno.
5. [ ] Livelli sempre più difficili, ma sempre con un passaggio.
6. [ ] Personaggi nuovi e leggeri (bozza non compilabile in `.cache/aspetti-bozza.ts`).
7. [ ] Classifica pubblica col nome legato al telefono.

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
