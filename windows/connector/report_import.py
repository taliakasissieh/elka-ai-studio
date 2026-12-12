"""Import a product/pricing report exported from 2020 Design as CSV (method 2).

2020 Design can export CSV reports; their exact columns depend on the version and report template, so the column
names are NOT assumed. Export one real report, then write a mapping file, e.g. report-mapping.json:

  {"code": "Item Code", "description": "Description", "quantity": "Qty", "price": "Price", "delimiter": ","}

Lines are matched to the ELKA catalogue by its "ref2020" field (set in Staff > Catalogue).
"""
import csv, io, json


def load_mapping(path):
    with open(path, encoding='utf-8') as f:
        m = json.load(f)
    for k in ('code', 'quantity'):
        if not m.get(k):
            raise ValueError('mapping needs "%s"' % k)
    return m


def parse_report(text, mapping):
    rd = csv.DictReader(io.StringIO(text.lstrip('﻿')), delimiter=mapping.get('delimiter', ','))
    missing = [mapping[k] for k in ('code', 'quantity') if mapping[k] not in (rd.fieldnames or [])]
    if missing:
        raise ValueError('columns not found in report: ' + ', '.join(missing) + '. Found: ' + ', '.join(rd.fieldnames or []))
    out = []
    for row in rd:
        code = (row.get(mapping['code']) or '').strip()
        if not code:
            continue
        def num(v):
            try:
                return float(str(v).replace(',', '').strip() or 0)
            except ValueError:
                return 0.0
        out.append({'code': code, 'description': (row.get(mapping.get('description', '')) or '').strip(), 'quantity': num(row.get(mapping['quantity'])),
                    'reportPrice': num(row.get(mapping['price'])) if mapping.get('price') else None})
    return out


def match_catalogue(lines, products):
    by_ref = {str(p.get('ref2020')).strip(): p for p in products if p.get('ref2020')}
    matched, unmatched = [], []
    for ln in lines:
        p = by_ref.get(ln['code'])
        if p:
            matched.append(dict(ln, elkaId=p['id'], elkaName=(p.get('name') or {}).get('en', p['id']), elkaPrice=p.get('price'), amount=round((p.get('price') or 0) * ln['quantity'], 2)))
        else:
            unmatched.append(ln)
    return {'matched': matched, 'unmatched': unmatched, 'total': round(sum(m['amount'] for m in matched), 2)}


def read_app_integration_xml(data, max_items=5000):
    """Read an XML file made by 2020 Design's Application Integration add-on (an export-only add-on, bought separately).

    Its exact schema is not published here and has NOT been tested with a real V13 file, so nothing is assumed:
    every <Item> element is returned with the text of all its child elements, and staff map the fields they need
    (for example a code, a description, a quantity and a price) after looking at one real export.
    The parser refuses DTDs and entities, so a file cannot pull in other files.
    """
    import xml.etree.ElementTree as ET
    text = data.decode('utf-8-sig', 'replace') if isinstance(data, bytes) else str(data)
    if '<!DOCTYPE' in text or '<!ENTITY' in text:
        raise ValueError('XML with DOCTYPE or ENTITY declarations is refused')
    root = ET.fromstring(text)
    items, fields = [], set()
    for el in root.iter():
        if el.tag.split('}')[-1] != 'Item':
            continue
        row = {}
        for ch in el:
            tag = ch.tag.split('}')[-1]
            if len(ch) == 0 and (ch.text or '').strip():
                row[tag] = ch.text.strip()
        for k, v in el.attrib.items():
            row['@' + k] = v
        fields.update(row)
        items.append(row)
        if len(items) >= max_items:
            break
    return {'root': root.tag.split('}')[-1], 'items': items, 'fields': sorted(fields), 'note': 'Generic reading; map fields after checking a real V13 export.'}
