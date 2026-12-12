"""Method 5 (always available): a structured instruction sheet a designer follows in 2020 Design."""
import html

TYPE_NAMES = {'base': 'Base cabinet', 'drawer': 'Drawer unit', 'sink': 'Sink base', 'dw': 'Dishwasher (integrated)', 'hob': 'Hob base', 'corner': 'Corner base',
              'filler': 'Filler', 'tall': 'Tall pantry', 'fridge': 'Fridge housing', 'oven': 'Oven tower', 'wall': 'Wall cabinet', 'glass': 'Glass wall cabinet',
              'hood': 'Extractor hood', 'island': 'Island'}
WALLS = {'N': 'top wall (A)', 'E': 'right wall (B)', 'S': 'bottom wall (C)', 'W': 'left wall (D)', 'I': 'free-standing'}


def spec_to_html(spec):
    e = lambda v: html.escape(str(v if v is not None else ''))
    room, p, fin = spec.get('room', {}), spec.get('project', {}), spec.get('finishes', {})
    rows = ''.join('<tr><td>%d</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td></tr>' % (
        m.get('n', i + 1), e(m.get('code')), e(TYPE_NAMES.get(m.get('type'), m.get('type'))), e(m.get('widthCm')), e(WALLS.get(m.get('wall'), m.get('wall'))),
        e(m.get('xCm')), e(m.get('yCm')), e(m.get('catalogue2020Ref') or '')) for i, m in enumerate(spec.get('cabinetSchedule') or []))
    ops = ''.join('<li>%s on %s, %s cm from the left corner, %s cm wide</li>' % (k[:-1].title(), e(WALLS.get(o.get('wall'))), e(o.get('pos')), e(o.get('w')))
                  for k in ('doors', 'windows') for o in (room.get(k) or []))
    steps = [
        'Create a new project in 2020 Design named %s. Never overwrite an existing customer project.' % e(p.get('ref')),
        'Draw the room: %s cm x %s cm, ceiling %s cm. Optionally import the ELKA DXF floor plan (File > Import) and trace it.' % (e(room.get('lengthCm')), e(room.get('widthCm')), e(room.get('ceilingCm'))),
        'Add doors and windows as listed below.',
        'Select the ELKA catalogue. Place cabinets from the schedule, starting from the corners. Positions are measured from the top-left corner of the plan.',
        'Apply finishes: fronts %s%s, countertop %s, handles %s.' % (e(fin.get('cabinet')), (' (' + e(fin.get('colour')) + ')') if fin.get('colour') else '', e(fin.get('countertop')), e(fin.get('handle'))),
        'Check clearances, appliance cut-outs, plumbing (%s) and electrical points on site before rendering.' % e(room.get('plumbingWall')),
        'Render, export the product and pricing report, and prepare the official quotation for approval.'
    ]
    return ('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>2020 Design instructions %s</title>'
            '<style>body{font:14px/1.5 system-ui,sans-serif;max-width:960px;margin:24px auto;padding:0 16px;color:#1f1c19}h1{font-weight:500}'
            'table{border-collapse:collapse;width:100%%}td,th{border-bottom:1px solid #ddd;padding:5px 6px;text-align:left}.note{background:#f4ede1;padding:8px 12px;border-left:4px solid #b08d5b}</style></head><body>'
            '<h1>2020 Design build instructions - %s</h1><p class="note">%s</p><h2>Steps</h2><ol>%s</ol><h2>Doors and windows</h2><ul>%s</ul>'
            '<h2>Cabinet schedule</h2><table><tr><th>#</th><th>Code</th><th>Item</th><th>Width cm</th><th>Wall</th><th>x cm</th><th>y cm</th><th>2020 ref</th></tr>%s</table></body></html>') % (
        e(p.get('ref')), e(p.get('ref')), e(spec.get('notice', '')), ''.join('<li>%s</li>' % s for s in steps), ops or '<li>None recorded</li>', rows)
