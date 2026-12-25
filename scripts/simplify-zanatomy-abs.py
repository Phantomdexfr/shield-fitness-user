"""Phase 179, step 2 of 3: welds and simplifies the raw Z-Anatomy triangles into docs/handoff/zanatomy_abs.{json,bin}.
Same layout as zanatomy_meshes.*: int16 positions (metres, y lowered by 1.07, divided by 60000) and uint16 indices.
Needs numpy and fast-simplification.  Usage: python3 scripts/simplify-zanatomy-abs.py <raw.json>"""
import json
import pathlib
import sys

import fast_simplification
import numpy as np

out_dir = pathlib.Path(__file__).resolve().parent.parent / 'docs' / 'handoff'
table, blob = [], bytearray()
for e in sorted(json.load(open(sys.argv[1])), key=lambda e: e['n']):
    corners = np.array(e['p']).reshape(-1, 3) / 100.0
    points, inverse = np.unique(corners.round(5), axis=0, return_inverse=True)
    faces = inverse.reshape(-1, 3)
    faces = faces[(faces[:, 0] != faces[:, 1]) & (faces[:, 1] != faces[:, 2]) & (faces[:, 0] != faces[:, 2])]
    target = 2400 if e['n'].startswith(('Internal', 'Rectus')) else 900  # vertices, about half as many as triangles
    reduce = max(0.0, 1.0 - (target * 2) / len(faces))
    p, f = fast_simplification.simplify(points.astype(np.float32), faces.astype(np.int32), reduce)
    q = np.round((p - [0.0, 1.07, 0.0]) * 60000)
    assert np.abs(q).max() <= 32767 and len(p) <= 65535
    entry = {'n': e['n'], 'v': len(blob), 'nv': len(p)}
    blob += q.astype('<i2').tobytes()
    entry.update(i=len(blob), ni=f.size)
    blob += f.astype('<u2').tobytes()
    table.append(entry)
    print(e['n'], len(points), '->', len(p), 'vertices')
(out_dir / 'zanatomy_abs.json').write_text(json.dumps(table))
(out_dir / 'zanatomy_abs.bin').write_bytes(bytes(blob))
print('bytes', len(blob))
