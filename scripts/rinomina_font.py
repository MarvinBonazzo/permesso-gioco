"""Bowlby One ha il nome riservato (OFL): la versione ridotta deve chiamarsi in un altro modo."""
import sys
from fontTools.ttLib import TTFont
f = TTFont(sys.argv[1])
for r in f['name'].names:
    if r.nameID in (1, 3, 4, 6, 16):
        r.string = 'PermessoGrido' if r.nameID == 6 else 'Permesso Grido'
f.save(sys.argv[1])
print(sorted({str(r) for r in f['name'].names if r.nameID in (1, 4, 6)}))
