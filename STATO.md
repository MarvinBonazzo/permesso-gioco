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

## Percorso 2 (Uffizi e Signoria): progetto e misure
Fatto: `blender/foto/uffizi_orto.py` (campata degli Uffizi), `uff_orto.py` (piani raddrizzati: pv, pv85, gen, nord, case), `rilievi_uff.py`, `componi_uff.py` -> `.cache/tex/f_{uffizi,pv,gen,case,nord}.png`; `statue.py` + `pezzi_uff.py` -> `.cache/tex/pezzi.png/json` (statue ritagliate, torre, colonna, bugna, intonaco, cornice, fascia).
Fatto anche: `blender/uffizi.py` (bozza --viste abcdefghi | prova | cuoci: la cottura scrive `.cache/cotto/uffizi*`, registro `.cache/cuoci-uffizi.log`), `blender/uffizi_esporta.py` (scritto, da lanciare dopo la cottura con $PY).
Misure cambiate: 40 campate da z=143 a z=-297, si parte da z=108 (s=0), percorso di 500 m (408 dritti, curva 29,9, poi 62). La torre e' una maglia a parte (`torre`): da lontano si ingrandisce attorno alla base (5,18, 41,9, -327,5) fino a 1,55 volte. Campate: 12 vicine complete (`f_uffizi`, `logd/logs`), le altre semplici (`f_uffizi_s`, `lond/lons`), a istanze.
Nel codice ci sono gia' (commit locali, NON pubblicati, provati solo con vitest 12/12): percorsi in `levels.ts` (`PERCORSI`, `scegliPercorso`, livelli 7-9 provvisori e non ancora misurati), `usaPercorso` in `course.ts`, `frameSignoria` in `path.ts`, `cityUffizi.ts`, `city.load('uffizi')`, voce `uffizi` in `impacchetta.mjs`.
Riprendere da qui: 1) la cottura e' finita? (`.cache/cotto/uffizi_luce.npz` deve esistere, senno' rilanciare `blender/uffizi.py -- cuoci`); 2) `$PY blender/uffizi_esporta.py`; 3) `node scripts/impacchetta.mjs uffizi`; 4) in `app.ts`: scelta del percorso (`usaPercorso`, `percorsoDi(level)`), caricamento del luogo, schermata del titolo con le schede dei percorsi; 5) `view.ts`, `camera.ts`, `comparse.ts`, `transenne.ts`, `ui.ts`, `share.ts`, `audio.ts`, `save.ts` (record per percorso) per il luogo nuovo; 6) guardare le foto, misurare i livelli 7-9 con i giocatori finti; 7) prove e2e, poi push. In breve anche: percorsi nel gioco (levels/course/path/sim/bots/app/ui/save), livelli 7-9, prove, pubblicazione. Poi percorso 3 (Ponte Vecchio).

Coordinate di gioco (x a destra, corsa verso -z, metri):
- Piazzale da z=+33 a z=-297: ali con il muro a x=-7 e x=+7, 30 campate da 11 m per parte. Terreno 0; gradini fino a x=+-5,8 (tre alzate, in cima .45); colonne sotto il muro; loggia fonda 5,5 m; la facciata `uffizi` parte da y=6,4 (la sua quota 0 e' sotto la trabeazione); gronda a y=22,7. Corsia +-2,5 al centro.
- Palazzo Vecchio: spigolo di sud-ovest in (5, -310); la facciata sulla piazza va da li' a (-0,7, -355), cioe' e' girata di 7,3 gradi a sinistra; u della texture cresce da nord a sud (u=44,9 allo spigolo sud). Il fianco sud va da (5,-310) verso +x. Torre: asse a 17,2 m dallo spigolo sud, fronte a filo del ballatoio (d=1,75), larga 8,3 m il fusto e 11 m il coronamento, cima dei merli a 88 m, si parte da 42 m.
- Loggia dei Lanzi: fianco sul prolungamento dell'ala sinistra (x=-7, z da -297 a -310), fronte sulla piazza a z=-310 da x=-7 a x=-44, tre archi, alta 24 m.
- Strada: dritta fino a z=-300, curva a sinistra con raggio 35 per 49 gradi (centro in (-35,-300)), poi dritta per 60-65 m da (-12,-326,4) nella direzione (-.755,-.656). Transenne ai lati nella piazza.
- Ercole in (1,7, -314,8), David in (.1,-325), Nettuno verso (-5,-362), Cosimo a cavallo piu' a nord.
- Palazzo di fronte (`gen`, 38 m) da (-61,9,-332,8) a (-74,2,-368,7), guarda verso est. Lato nord: linea da (-69,6,-383) nella direzione (.946,-.324): prima `nord` (42 m), poi `case`. `case` anche a ovest della loggia, da (-47,-312) verso (-80,-335).
- Dietro la partenza (z=+35) la Serliana verso l'Arno: si riusa `lungarno/f_uff`.
- Sole: S = (-.478, .788, .387), pomeriggio, alle spalle a sinistra: ala sinistra e corsia in ombra, ala destra, torre e piazza al sole.
- La signora/il signore in bianco fermo davanti al pilastro (foto 107) e' una statua vivente: buona idea per un personaggio.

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
