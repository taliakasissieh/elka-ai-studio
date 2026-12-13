"""DXF (R12, millimetres) floor plan from an ELKA design specification.

2020 Design can import .dwg/.dxf files and trace them (per 2020's own community moderators); it does not create cabinets
from them. Use the plan as a tracing underlay, then place ELKA catalogue items in 2020 Design.
Verify with ELKA's installed version: File > Import.
"""
import re

LAYERS = [('ELKA_WALLS', 7), ('ELKA_DOORS', 3), ('ELKA_WINDOWS', 5), ('ELKA_BASE', 30), ('ELKA_WALL_CAB', 1), ('ELKA_TALL', 6), ('ELKA_ISLAND', 2), ('ELKA_TEXT', 8)]
LEVEL = {'wall': 'ELKA_WALL_CAB', 'tall': 'ELKA_TALL', 'base': 'ELKA_BASE'}
CODES = {'base': 'B', 'drawer': 'D', 'sink': 'S', 'dw': 'DW', 'hob': 'H', 'corner': 'C', 'filler': 'F', 'tall': 'T', 'fridge': 'FR', 'oven': 'OV', 'wall': 'W', 'glass': 'WG', 'hood': 'HD', 'island': 'IS'}


def spec_to_dxf(spec):
    room = spec.get('room', {})
    L, W, T = float(room.get('lengthCm', 400)), float(room.get('widthCm', 500)), 12.0
    out = []

    def g(code, val):
        out.append(str(code)); out.append(str(val))

    def mm(v):
        return int(round(float(v) * 10))

    def Y(y):
        return mm(W - float(y))

    def line(lay, x1, y1, x2, y2):
        g(0, 'LINE'); g(8, lay); g(10, mm(x1)); g(20, Y(y1)); g(30, 0); g(11, mm(x2)); g(21, Y(y2)); g(31, 0)

    def rect(lay, x, y, w, h):
        line(lay, x, y, x + w, y); line(lay, x + w, y, x + w, y + h); line(lay, x + w, y + h, x, y + h); line(lay, x, y + h, x, y)

    def text(lay, x, y, h, s):
        g(0, 'TEXT'); g(8, lay); g(10, mm(x)); g(20, Y(y)); g(30, 0); g(40, mm(h)); g(1, re.sub(r'[^\x20-\x7e]', '', str(s)))

    g(0, 'SECTION'); g(2, 'HEADER'); g(9, '$ACADVER'); g(1, 'AC1009'); g(0, 'ENDSEC')
    g(0, 'SECTION'); g(2, 'TABLES'); g(0, 'TABLE'); g(2, 'LAYER'); g(70, len(LAYERS))
    for n, c in LAYERS:
        g(0, 'LAYER'); g(2, n); g(70, 0); g(62, c); g(6, 'CONTINUOUS')
    g(0, 'ENDTAB'); g(0, 'ENDSEC')
    g(0, 'SECTION'); g(2, 'ENTITIES')
    rect('ELKA_WALLS', 0, 0, L, W); rect('ELKA_WALLS', -T, -T, L + 2 * T, W + 2 * T)
    for kind, lay in (('doors', 'ELKA_DOORS'), ('windows', 'ELKA_WINDOWS')):
        for o in room.get(kind) or []:
            pos, w = float(o.get('pos', 0)), float(o.get('w', 90))
            r = {'N': (pos, -T, w, T), 'S': (pos, W, w, T), 'W': (-T, pos, T, w), 'E': (L, pos, T, w)}.get(o.get('wall'))
            if r:
                rect(lay, *r)
    for m in spec.get('cabinetSchedule') or []:
        w, d, rot = float(m['widthCm']), float(m['depthCm']), int(m.get('rotationDeg', 0))
        fw, fh = (w, d) if rot % 180 == 0 else (d, w)
        x, y = float(m['xCm']), float(m['yCm'])
        lay = 'ELKA_ISLAND' if m.get('type') == 'island' else LEVEL.get(m.get('level'), 'ELKA_BASE')
        rect(lay, x, y, fw, fh)
        if m.get('level') != 'wall':
            text('ELKA_TEXT', x + 2, y + fh / 2, 6, m.get('code') or (CODES.get(m.get('type'), '?') + str(int(w))))
    text('ELKA_TEXT', 0, W + T + 20, 10, 'ELKA AI %s - conceptual plan, units mm - verify on site' % (spec.get('project', {}).get('ref') or ''))
    g(0, 'ENDSEC'); g(0, 'EOF')
    return '\r\n'.join(out) + '\r\n'


def validate_dxf(text):
    """Minimal structural check used by tests: group-code/value pairs, sections closed, EOF present."""
    lines = text.replace('\r\n', '\n').rstrip('\n').split('\n')
    if len(lines) % 2:
        return False
    pairs = [(lines[i].strip(), lines[i + 1]) for i in range(0, len(lines), 2)]
    if pairs[-1] != ('0', 'EOF'):
        return False
    opened = sum(1 for p in pairs if p == ('0', 'SECTION'))
    closed = sum(1 for p in pairs if p == ('0', 'ENDSEC'))
    return opened == closed == 3 and all(c.lstrip('-').isdigit() for c, _ in pairs)
