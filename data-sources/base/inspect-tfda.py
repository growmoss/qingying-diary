"""Inspect the unmodified official JSON archive; temporary evidence summary."""
import zipfile, json, pathlib, re, collections
p = pathlib.Path(__file__).parent
z = zipfile.ZipFile(p / 'tfda-food-nutrients-2026-11-30.json.zip')
rows = json.loads(z.read(z.namelist()[0]).decode('utf-8-sig'))
out = {'members': z.namelist(), 'length': len(rows), 'firstRows': rows[:8]}
(p / 'tfda-inspection.json').write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding='utf-8')
h = (p / 'tfda-dataset-8543.html').read_text(encoding='utf-8')
links = re.findall(r'https?[^\s\"<>]+', h)
(p / 'tfda-metadata-links.txt').write_text('\n'.join(dict.fromkeys(links)), encoding='utf-8')
from lxml import html
root = html.fromstring(h)
for item in root.xpath('//script|//style|//svg'):
    item.drop_tree()
(p / 'tfda-dataset-8543-text.txt').write_text(root.text_content(), encoding='utf-8')
license_path = p / 'tfda-open-data-license.html'
if license_path.exists():
    license_root = html.fromstring(license_path.read_text(encoding='utf-8'))
    for item in license_root.xpath('//script|//style|//svg'):
        item.drop_tree()
    (p / 'tfda-open-data-license-text.txt').write_text(license_root.text_content(), encoding='utf-8')
energies = [dict(row, sourceRow=i + 1) for i, row in enumerate(rows) if row['分析項'] == '熱量']
(p / 'tfda-energy-rows.json').write_text(json.dumps(energies, ensure_ascii=False, indent=2), encoding='utf-8')
summary = {
    'totalRows': len(rows),
    'energyRows': len(energies),
    'categories': dict(collections.Counter(r['食品分類'] for r in energies)),
    'energyUnits': dict(collections.Counter(r['含量單位'] for r in energies)),
    'energyMinMax': [min(float(r['每100克含量']) for r in energies if r['每100克含量']), max(float(r['每100克含量']) for r in energies if r['每100克含量'])],
    'duplicateFoodIds': [k for k, v in collections.Counter(r['整合編號'] for r in energies).items() if v > 1],
}
(p / 'tfda-summary.json').write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding='utf-8')
print('rows', len(rows), 'members', z.namelist())
print('keys', list(rows[0]))
for key in rows[0]:
    if any(s in key for s in ('項目', '單位', '分類')):
        print(key, collections.Counter(r.get(key) for r in rows).most_common(45))
