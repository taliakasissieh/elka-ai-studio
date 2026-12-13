"""Permanent feature-preservation check (V12 policy): every action handler, route and API recorded in
docs/feature-inventory.json must still exist. A missing one is a regression unless the owner approved its removal
(then remove it from the inventory in the same commit and say so in the commit message).
Run from the repository root:  python3 tests/v12/feature_inventory_check.py"""
import re, glob, json, sys
inv = json.load(open('docs/feature-inventory.json', encoding='utf8'))
src = '\n'.join(open(f, encoding='utf8').read() for f in glob.glob('js/*.js'))
acts = set(m.group(1) or m.group(2) for m in re.finditer(r"ACT\.([A-Za-z0-9_]+)\s*=[^=]|ACT\[['\"]([A-Za-z0-9_]+)['\"]\]\s*=", src))
routes = set(re.findall(r"E\.views\.([a-zA-Z0-9]+)\s*=", src))
missing = [('action', a) for a in inv['actions'] if a not in acts] + [('route', r) for r in inv['routes'] if r not in routes]
for api in inv['apis']:
    parts = api.split('.'); name = parts[-1]
    if not re.search(r"\b" + re.escape(name) + r"\b\s*[:=(,]|\b" + re.escape(name) + r"\s*\(", src): missing.append(('api', api))
new = sorted(acts - set(inv['actions']))
print(f"inventory: {len(inv['actions'])} actions, {len(inv['routes'])} routes, {len(inv['apis'])} APIs")
if new: print('new actions not yet in the inventory (add them):', ', '.join(new))
if missing: print('MISSING (regression):', missing); sys.exit(1)
print('PASS every recorded feature is still present')
