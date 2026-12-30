/** `CREDITS.md` è scritto in italiano (lo tiene aggiornato `scripts/crediti.py`): qui le stesse righe in inglese. Le foto restano come sono, col titolo e l'autore di Wikimedia. */
export const RIGHE: readonly (readonly [it: string, en: string])[] = [
  ['Fonti e licenze di tutto quello che c\'è nel gioco. Gioco, personaggi, animazioni, arrangiamenti, suoni e testi sono originali; insegne e nomi delle botteghe sono inventati.', 'Sources and licenses for everything in the game. The game, characters, animations, arrangements, sounds and texts are original; shop signs and shop names are made up.'],
  ['## Mappe', '## Maps'],
  ['- Piante e larghezze delle strade: © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, licenza ODbL.', '- Street plans and widths: © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, ODbL license.'],
  ['## Fotografie di Firenze', '## Photographs of Florence'],
  ['Da Wikimedia Commons, usate per le texture della città o come riferimento. Sono state raddrizzate, ritoccate (tolte auto, passanti e insegne vere), corrette nel colore e ricomposte. **Le texture ricavate da queste foto sono distribuite con licenza [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).**', 'From Wikimedia Commons, used for the city textures or as a reference. They were straightened, retouched (cars, passers-by and real shop signs removed), color-corrected and recomposed. **The textures made from these photos are released under the [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) license.**'],
  ['## Materiali e cielo', '## Materials and sky'],
  ['- Altre pietre da [Poly Haven](https://polyhaven.com/license), CC0: rocce scansionate mountainside, namaqualand_cliff_01, namaqualand_cliff_02, rock_07, rock_face_01 e la statua gothic_statue; materiali dark_rock, medieval_wall_02, rock_wall_10, volcanic_rock_tiles.', '- More stone from [Poly Haven](https://polyhaven.com/license), CC0: scanned rocks mountainside, namaqualand_cliff_01, namaqualand_cliff_02, rock_07, rock_face_01 and the statue gothic_statue; materials dark_rock, medieval_wall_02, rock_wall_10, volcanic_rock_tiles.'],
  ['## Caratteri', '## Fonts'],
  ['- Bowlby One, ridotto e rinominato "Permesso Grido", e Barlow Condensed: [SIL Open Font License 1.1](https://openfontlicense.org), testo completo nella cartella `licenze`.', '- Bowlby One, subset and renamed "Permesso Grido", and Barlow Condensed: [SIL Open Font License 1.1](https://openfontlicense.org), full text in the `licenze` folder.'],
  ['- Insegne dipinte con Lobster, Limelight, Old Standard TT, Great Vibes, Playfair Display SC e Federo, iscrizioni su pietra con Cinzel, da Google Fonts: SIL Open Font License 1.1.', '- Shop signs painted with Lobster, Limelight, Old Standard TT, Great Vibes, Playfair Display SC and Federo, stone inscriptions with Cinzel, from Google Fonts: SIL Open Font License 1.1.'],
  ['## Musica e suoni', '## Music and sounds'],
  ['- Tutto sintetizzato dal codice del gioco: nessuna registrazione, nessun campione. Gli arrangiamenti sono originali.', '- Everything is synthesized by the game’s own code: no recordings, no samples. The arrangements are original.'],
  ['- Melodie, tutte di pubblico dominio: *Tarantella napoletana* e *Quadriglia napoletana* (tradizionali), *Funiculì funiculà* (Luigi Denza, 1880), *Santa Lucia* (aria napoletana pubblicata da Teodoro Cottrau, 1849), *Nell\'antro del re della montagna* (Edvard Grieg, 1875), *Dies irae* (sequenza gregoriana del Duecento).', '- Melodies, all in the public domain: *Tarantella napoletana* and *Quadriglia napoletana* (traditional), *Funiculì funiculà* (Luigi Denza, 1880), *Santa Lucia* (Neapolitan song published by Teodoro Cottrau, 1849), *In the Hall of the Mountain King* (Edvard Grieg, 1875), *Dies irae* (13th-century Gregorian chant).'],
  ['- I versi antichi che capita di leggere in giro sono di Dante Alighieri, pubblico dominio.', '- The old verses you may come across are by Dante Alighieri, public domain.'],
  ['- Note controllate sulle trascrizioni raccolte da [abcnotation.com](https://abcnotation.com) e [The Session](https://thesession.org).', '- Notes checked against the transcriptions collected by [abcnotation.com](https://abcnotation.com) and [The Session](https://thesession.org).'],
  ['## Programmi', '## Software'],
  ['- La classifica usa archivi pubblici della rete aperta [Nostr](https://github.com/nostr-protocol/nips).', '- The leaderboard uses public relays of the open [Nostr](https://github.com/nostr-protocol/nips) network.'],
  ['- Modelli e luci fatti con [Blender](https://www.blender.org) (Cycles).', '- Models and lighting made with [Blender](https://www.blender.org) (Cycles).'],
];
export function creditiInglesi(md: string): string {
  const m = new Map(RIGHE);
  return md.split(/\r?\n/).map((r) => m.get(r) ?? r).join('\n');
}
