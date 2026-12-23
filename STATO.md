# Stato dei lavori

**Leggere questo per primo se la sessione riparte.** Il testo del progetto è in fondo alla conversazione; le modifiche ai luoghi sono in `DECISIONI.md`.

## Fase attuale
Fase 3: Firenze realistica (materiali, via dei Servi, poi Lungarno).

## Finito
- Fase 1: gioco completo a forme semplici (sei livelli, vestiti, sconfitta con censura, vittoria, allenamento, pausa).
- Fase 2: giocatori finti. Perfetto 200/200 senza urti; medio si ferma di solito ai livelli 3-4; bravo vince circa il 9%.

## Manca
- Città vera al posto delle scatole (`src/render/city.ts` usa ancora `greyworld.ts`).
- Audio (`src/audio/audio.ts` è muto), immagine da condividere (`src/ui/share.ts`), crediti, icona, `GIOCA.bat`, workflow di GitHub.
- Prove finali su Chromium e WebKit.

## Come si riprende
```bash
export PATH="$PWD/tools/node/node-v26.15.1-win-x64:$PATH" PLAYWRIGHT_BROWSERS_PATH="$PWD/tools/pw-browsers"
npx vitest run                 # logica e giocatori finti (10 s)
npx vite build && node scripts/foto.mjs shots/prova titolo,s14,s120,perso,vinto pc,tel
tools/blender/blender-5.3.1-windows-x64/blender.exe --background --python blender/<script>.py
```
