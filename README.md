# Permesso!

## ▶ [Gioca subito: marvinbonazzo.github.io/permesso-gioco](https://marvinbonazzo.github.io/permesso-gioco/)

Si apre dal browser, su PC e telefono, senza installare niente.

Un fiorentino, seicento metri di turisti e un panino al lampredotto che si fredda. A ogni urto si perde un vestito: al sesto, *t'hanno visto i' pipino*.

Gioco 3D da browser, per PC e telefono, in due luoghi di Firenze: via dei Servi con la Cupola in fondo e il Lungarno davanti agli Uffizi, guardato in tutti e due i versi.

## Giocare

Dal [link](https://marvinbonazzo.github.io/permesso-gioco/), oppure senza internet con doppio clic su `GIOCA.bat`: apre il gioco sul PC e mostra un codice QR per il telefono sulla stessa rete Wi-Fi.

| Azione | PC | Telefono |
|---|---|---|
| Di lato | A/D, frecce, mouse | trascina il dito |
| Scatto | W, freccia su | dito verso l'alto |
| Freno | S, freccia giù | dito verso il basso |
| Di fianco | Spazio | tocco rapido |

## Sviluppo

```bash
npm ci
npm run dev      # prova
npm run build    # sito statico in dist/
npm test         # logica e giocatori finti
npm run e2e      # partite vere su Chromium e WebKit (prima: npx playwright install chromium webkit)
```

Le texture e i modelli in `public/citta` nascono dagli script in `blender/`. Il codice QR funziona solo con `GIOCA.bat`.

## Pubblicare

Ogni `git push` sul ramo `main` rifà i test, ricostruisce il gioco e aggiorna il sito da solo, con `.github/workflows/pubblica.yml`.

Fonti e licenze sono in [CREDITS.md](CREDITS.md).
