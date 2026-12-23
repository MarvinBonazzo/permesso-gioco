# Decisioni

Scelte fatte senza chiedere, con il motivo in una riga.

## Richieste arrivate a lavoro iniziato
- **Solo due luoghi**: via dei Servi con la Cupola in fondo (livelli 1-3) e il Lungarno davanti agli Uffizi, percorso in un verso e poi nell'altro (livelli 4-6). Lo ha chiesto l'utente; sostituisce la tabella dei sei luoghi. Le regole dei sei livelli restano quelle.
- **Personaggi buffi confermati, Firenze il più realistica possibile**: tempo e peso dei file vanno alla città.

## Gioco
- **Arrivo al banchino sulla terrazza degli Uffizi, con Ponte Vecchio davanti**: con due soli luoghi non si attraversa il ponte, ma lo si vede per tutto il livello finale.
- **Il dietrofront ("Gl'è di là, grullo!")**: serve a guardare il Lungarno da tutte e due le parti e fa ridere.
- **Un voltone buio fra i due luoghi**: nasconde il cambio di scena senza interrompere la corsa e dà il tempo di caricare il secondo posto.
- **La ricarica di "di fianco" parte quando finisce l'effetto**: 0,6 s attivo + 1,2 s di attesa si capisce meglio di due tempi sovrapposti.
- **Onestà garantita**: ogni ondata è verificata facendo passare un giocatore largo quanto il varco minimo (1,0 m, poi 0,7 m) a velocità comoda (2,4 m/s di lato, contro i 4,8 massimi). Se non passa, l'ondata si rifà.
- **Lunghezze dei livelli**: 80, 92, 106, 102, 80 e 140 m, regolate con i giocatori finti.

## Grafica
- **Cupola e Ponte Vecchio un po' più vicini del vero**: devono restare riconoscibili anche nello schermo stretto di un telefono in verticale.
- **Animazioni scritte a mano nel codice** invece della libreria Quaternius (facoltativa): con teste enormi e gambe corte quelle realistiche non stanno bene addosso.
- **Ombre dei personaggi proiettate a terra** (geometria schiacciata, una passata): nette come al sole vero e molto più leggere di una shadow map sul telefono.
- **Turisti disegnati con istanze**: una chiamata per tipo, ossa in una texture.

## Tecnica
- **Node, Blender, Python e browser di test dentro `tools/`**, fuori da git: niente permessi di amministratore.
- **Caratteri**: Bowlby One (ridotto e rinominato "Permesso Grido", come chiede la licenza OFL) e Barlow Condensed.
