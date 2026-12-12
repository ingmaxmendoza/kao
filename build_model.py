"""Bake the parts of Kao that show from outside into one compact file for the simulator page.

    python build_model.py      -> kao-model.json (rerun after the Fusion export changes cad/blender/)

Reads cad/blender/parts.json and its STLs (model mm: x right, y depth with the face at small y, z up) and writes
three.js coordinates (X = x, Y = z, Z = -y), merged by rig group and colour, with normals smoothed except at edges
sharper than 30 degrees, positions as int16 in 0.01 mm, normals as int8, base64 so the file is plain text.
"""
import base64, json
from pathlib import Path

import numpy as np
import trimesh

HERE = Path(__file__).resolve().parent
SRC = HERE.parent / 'cad' / 'blender'
OUT = HERE / 'kao-model.json'
HIDDEN_SHELLS = {'Tilt pivot sleeve'}                       # printed, but inside the head
EXTRA = {'Screen panel 3.5in', 'TTP223 touch pad', 'Knob', 'Encoder shaft', 'Barrel jack thread', 'Barrel jack nut',
         'USB-C', 'Pan bearing'}                             # non-printed bodies you can see from outside
ACCENT = {'Ear R', 'Ear L', 'Yoke', 'Turntable'}             # take the accent tone in two-tone colorways (render.py)
CREASE = np.radians(30)
Q = 100                                                      # int16 units per mm


def to_three(v):
    return np.column_stack([v[:, 0], v[:, 2], -v[:, 1]])


def b64(a):
    return base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()


def main():
    info = json.loads((SRC / 'parts.json').read_text(encoding='utf-8'))
    groups = {}
    for p in info['parts']:
        shell = p['shell'] is not None and p['comp'] not in HIDDEN_SHELLS
        if not (shell or p['body'] in EXTRA or p['comp'] in EXTRA):
            continue
        key = (p['rig'], p['shell'], p['comp'] in ACCENT, None if shell else tuple(p['rgb']))
        m = trimesh.load(SRC / p['file'], force='mesh')
        m.vertices = to_three(np.asarray(m.vertices))       # a rotation (det +1), so the winding stays right
        groups.setdefault(key, []).append((p['comp'], trimesh.graph.smooth_shade(m, angle=CREASE)))

    out = []
    for (rig, role, accent, rgb), parts in sorted(groups.items(), key=lambda kv: str(kv[0])):
        m = trimesh.util.concatenate([q for _, q in parts])
        v = np.round(np.asarray(m.vertices) * Q)
        assert np.abs(v).max() < 32767, ('int16 overflow', rig)
        n = np.clip(np.round(np.asarray(m.vertex_normals) * 127), -127, 127)
        idx = np.asarray(m.faces).ravel()
        it = np.uint16 if len(v) < 65536 else np.uint32
        out.append(dict(rig=rig, role=role, accent=accent, rgb=list(rgb) if rgb else None,
                        names=sorted({c for c, _ in parts}), count=len(idx), index32=it is np.uint32,
                        pos=b64(v.astype(np.int16)), nor=b64(n.astype(np.int8)), idx=b64(idx.astype(it))))

    s = info['screen']
    model = dict(
        unit=1 / Q,
        pivots=dict(pan=[0, 0, -info['pan_axis'][1]], tilt=[0, info['tilt_axis'][0], -info['tilt_axis'][1]],
                    ear_r=[info['ear_pivot'][0], info['ear_pivot'][1], -49], ear_l=[-info['ear_pivot'][0], info['ear_pivot'][1], -49]),
        screen=dict(x=0, y=s['u'], z=-s['v'] + 0.05, w=73.4, h=49.0),     # the 73.4 x 49 mm active area, centred in the window
        ear_max=info['ear_max'], colors=info['colors'], colorways=info['colorways'], groups=out)
    model['colors'].update(cream=[218, 200, 160], cream2=[196, 178, 138], cream3=[164, 144, 106])   # as in render.py
    model['colorways'].update({'cream-black': ['cream', 'cream', 'black']})
    OUT.write_text(json.dumps(model, separators=(',', ':')), encoding='utf-8')

    # checks: every rig group present, size of the whole, file size
    rigs = {g['rig'] for g in out}
    assert rigs == {'base', 'pan', 'head', 'ear_r', 'ear_l'}, rigs
    allv = np.vstack([np.frombuffer(base64.b64decode(g['pos']), np.int16).reshape(-1, 3) for g in out]) / Q
    size = allv.max(0) - allv.min(0)
    assert abs(size[0] - 180) < 1 and abs(size[1] - 266) < 1.5 and abs(size[2] - 166) < 20, size   # depth: back knob may differ
    kb = OUT.stat().st_size / 1024
    assert kb < 1536, kb
    tris = sum(g['count'] for g in out) // 3
    print(f'{len(out)} groups, {tris} triangles, size {size.round(1).tolist()} mm, {kb:.0f} KB -> {OUT.name}')
    for g in out:
        print(f"  {g['rig']:6} role={g['role']} accent={g['accent']!s:5} rgb={g['rgb']} {g['count'] // 3:6} tris  {', '.join(g['names'])}")


if __name__ == '__main__':
    main()
