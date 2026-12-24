"""Scrive CREDITS.md dall'elenco delle foto scaricate (.cache/foto/fonti.json) e dei materiali Poly Haven (.cache/ph)."""
import json, os, re
F = json.load(open('.cache/foto/fonti.json', encoding='utf8')); PH = sorted({re.sub(r'_[dnhr]\.jpg$', '', f) for f in os.listdir('.cache/ph')})
def pulito(t): return re.sub(r'[\[\]\*_]', ' ', re.sub(r'<[^>]+>', '', t)).strip()
o = ['# Crediti', '', "Fonti e licenze di tutto quello che c'è nel gioco. Gioco, personaggi, animazioni, arrangiamenti, suoni e testi sono originali; insegne e nomi delle botteghe sono inventati.", '',
 '## Mappe', '', '- Piante e larghezze delle strade: © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, licenza ODbL.', '',
 '## Fotografie di Firenze', '', "Da Wikimedia Commons, usate per le texture della città o come riferimento. Sono state raddrizzate, ritoccate (tolte auto, passanti e insegne vere), corrette nel colore e ricomposte. **Le texture ricavate da queste foto sono distribuite con licenza [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).**", '']
for v in sorted(F.values(), key=lambda v: (pulito(v['by']).lower(), v['title'])):
    t = pulito(re.sub(r'^File:|\.(jpe?g|png|tiff?)$', '', v['title'], flags=re.I)); u = v['page'].replace('(', '%28').replace(')', '%29'); l = v.get('licurl') or ''
    o.append(f"- [{t}]({u}), {pulito(v['by'])}, " + (f"[{v['lic']}]({l})" if l else v['lic']))
o += ['', '## Materiali e cielo', '', '- [Poly Haven](https://polyhaven.com/license), CC0. Cieli: kloofendal_48d_partly_cloudy_puresky (mattina) e kloppenheim_06_puresky (tramonto). Materiali scaricati per le superfici: ' + ', '.join(PH) + '.',
 '- Altre pietre da [Poly Haven](https://polyhaven.com/license), CC0: rocce scansionate mountainside, namaqualand_cliff_01, namaqualand_cliff_02, rock_07, rock_face_01 e la statua gothic_statue; materiali dark_rock, medieval_wall_02, rock_wall_10, volcanic_rock_tiles.',
 '- [ambientCG](https://ambientcg.com), CC0: Rock035, Lava001, Ice003, Ice004.', '',
 '## Caratteri', '', '- Bowlby One, ridotto e rinominato "Permesso Grido", e Barlow Condensed: [SIL Open Font License 1.1](https://openfontlicense.org), testo completo nella cartella `licenze`.',
 '- Insegne dipinte con Lobster, Limelight, Old Standard TT, Great Vibes, Playfair Display SC e Federo, iscrizioni su pietra con Cinzel, da Google Fonts: SIL Open Font License 1.1.', '',
 '## Musica e suoni', '', '- Tutto sintetizzato dal codice del gioco: nessuna registrazione, nessun campione. Gli arrangiamenti sono originali.',
 '- Melodie, tutte di pubblico dominio: *Tarantella napoletana* e *Quadriglia napoletana* (tradizionali), *Funiculì funiculà* (Luigi Denza, 1880), *Santa Lucia* (aria napoletana pubblicata da Teodoro Cottrau, 1849), *Nell\'antro del re della montagna* (Edvard Grieg, 1875), *Dies irae* (sequenza gregoriana del Duecento).',
 '- I versi antichi che capita di leggere in giro sono di Dante Alighieri, pubblico dominio.',
 '- Note controllate sulle trascrizioni raccolte da [abcnotation.com](https://abcnotation.com) e [The Session](https://thesession.org).', '',
 '## Programmi', '', '- [three.js](https://threejs.org), MIT.', '- [noble-secp256k1](https://github.com/paulmillr/noble-secp256k1) e [noble-hashes](https://github.com/paulmillr/noble-hashes) di Paul Miller, MIT: firmano i punteggi della classifica.', '- La classifica usa archivi pubblici della rete aperta [Nostr](https://github.com/nostr-protocol/nips).', '- [meshoptimizer](https://github.com/zeux/meshoptimizer), MIT.', '- [Basis Universal](https://github.com/BinomialLLC/basis_universal), Apache 2.0.', '- [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator), MIT.',
 '- Modelli e luci fatti con [Blender](https://www.blender.org) (Cycles).', '']
open('CREDITS.md', 'w', encoding='utf8', newline='\n').write('\n'.join(o)); print(len(F), 'foto,', len(PH), 'materiali;', sum(not v['by'] for v in F.values()), 'senza autore'); assert all(any(k.startswith(n) for k in F) for n in ('Firenze_Cattedrale', 'Dome_of_Santa_Maria', 'Cúpula_Duomo_02', 'Cúpula_Duomo_03', 'Firenze_1001_47'))
