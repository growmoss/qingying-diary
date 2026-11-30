"""Reproduce brand foods from captured public evidence; never infer missing weights.
Run: python scripts/import-brand-foods.py
Network fetches are deliberately separate: these snapshots document 2026-11-30.
"""
from __future__ import annotations
import hashlib
import json
import math
import re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EVIDENCE = ROOT / 'data-sources' / 'brands'
ACCESS_DATE = '2026-11-30'
MCD_URL = 'https://www.mcdonalds.com.cn/nutrition_calculator'

def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()

def save_json(path: Path, value) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

def build_mcd():
    html_path = EVIDENCE / 'mcd-cn-calculator.html'
    html = html_path.read_text(encoding='utf-8')
    match = re.search(r'var raw_data = (.*);', html)
    assert match, 'Official embedded raw_data is missing'
    assert 'parseFloat(kj) / 4.184' in html, 'Official conversion changed'
    assert '营养成分数据以单份餐品计量' in html
    assert '2025年4月' in html
    raw = json.loads(match.group(1))
    save_json(EVIDENCE / 'mcd-cn-raw.json', raw)
    # Identical normal-menu portions also occur in Happy Meal or breakfast groups.
    # Retain the original normal-menu entry rather than inflating the catalogue.
    excluded_products = {
        '119': '与汉堡包 p42 同一食品同一份量',
        '153': '与薯条 p21 t422 迷你同一食品同一份量',
        '122': '与玉米杯 p24 t16 小杯同一食品同一份量',
        '155': '与苹果片 p136 同一食品同一份量',
        '125': '与纯牛奶 p61 同一食品同一份量',
        '129': '与红茶 p63 同一食品同一份量',
        '141': '与100%苹果汁 p111 同一食品同一份量',
        '250': '与优品豆浆 p62 同一食品同一规格',
        '335': '组合套餐，避免与单品重复记账；组件定义未单独核实',
        '338': '组合套餐，避免与单品重复记账；组件定义未单独核实',
    }
    foods, audit = [], []
    category_counts = Counter()
    for category in raw['category_list']:
        cat = category['ProductCategory']['title']
        for pid in category['Product']:
            product = raw['Product'][pid]
            for tid in product['ProductType']:
                spec = raw['ProductType'][tid]
                energy = spec['nutrition'][1]
                # An absent, blank, malformed, negative or non-finite energy is fatal.
                assert isinstance(energy, str) and re.fullmatch(r'\d+(?:\.\d+)?', energy), (pid, tid, energy)
                kj = float(energy)
                assert math.isfinite(kj) and kj >= 0
                kcal = round(kj / 4.184, 2)
                entry_id = f'mcd-cn-p{pid}-t{tid}'
                audit_row = {
                    'id': entry_id, 'productId': pid, 'productTypeId': tid,
                    'sourceName': product['title'], 'sourceCategory': cat,
                    'sourceServingLabel': spec['title'], 'rawEnergyKjPerServing': energy,
                    'formula': 'round(kJ / 4.184, 2)', 'kcalPerServing': kcal,
                    'included': pid not in excluded_products,
                    'excludedReason': excluded_products.get(pid),
                    'sourceWeightFieldNotUsed': spec['nutrition'][0],
                }
                audit.append(audit_row)
                if pid in excluded_products:
                    continue
                label = spec['title'].strip()
                if label == '默认':
                    label = '1份（官方默认规格）'
                elif label in ('小', '中', '大', '迷你'):
                    cup = cat in ('饮品', 'McCafé 饮品及其他') or '玉米杯' in product['title'] or '豆浆' in product['title']
                    label += '杯' if cup else '份'
                elif label == '一份':
                    label = '1份'
                unit = '杯' if '杯' in label else '个' if label == '1个' else '份'
                aliases = ['麦当劳', 'mcdonalds', "McDonald's", product['title'], cat]
                if cat == 'McCafé 饮品及其他':
                    aliases += ['麦咖啡', 'McCafe', '咖啡']
                if pid in ('26', '23', '101', '329', '121'):
                    aliases += ['炸鸡', '麦当劳炸鸡']
                if pid == '49':
                    aliases += ['巨无霸', 'Big Mac']
                if pid == '47':
                    aliases += ['麦辣鸡腿堡']
                if pid == '48':
                    aliases += ['板烧', '板烧鸡腿堡']
                aliases += ['麦当劳' + alias for alias in list(aliases) if alias not in ('麦当劳', 'mcdonalds', "McDonald's")]
                note = (f'中国大陆麦当劳官方每份数据；原始能量{energy} kJ，按kJ÷4.184换算为kcal，保留2位小数（官网界面取整数）。'
                        '营养数据更新至2025年4月，不保证现售配方。'
                        '网页未提供可核验的克重单位，故份重与每100克热量留空；不从未标注单位的内部字段推断重量。')
                desc = spec.get('nutrition_desc') or product.get('nutrition_desc')
                if desc:
                    note += f'官方该规格附注：每份{desc}。'
                foods.append({
                    'id': entry_id,
                    'name': f"麦当劳·{product['title']}（中国大陆，{label}）",
                    'category': '品牌餐饮', 'kcalPer100g': None, 'servingGrams': None,
                    'kcalPerServing': kcal, 'servingLabel': label, 'servingUnit': unit,
                    'brand': '麦当劳', 'region': '中国大陆',
                    'aliases': list(dict.fromkeys(aliases)),
                    'source': {'name': '麦当劳中国官网·营养计算器（2025年4月营养数据）',
                               'url': MCD_URL, 'accessedAt': ACCESS_DATE,
                               'publishedAt': '2025-04', 'kind': 'brand-official'},
                    'note': note,
                })
                category_counts[cat] += 1
    assert len(audit) == 137, 'Snapshot changed; inspect before importing'
    assert len(foods) >= 50
    return foods, audit, dict(category_counts)

def build_kfc_secondary():
    extract_path = EVIDENCE / 'kfc-tw-dailydietitian-extract.json'
    raw = json.loads(extract_path.read_text(encoding='utf-8'))
    tables = {t['sourceTableIndex']: t for t in raw['tables']}
    foods, audit = [], []
    for row in raw['rowsSelected']:
        table = tables[row['table']]
        col = row['column']
        assert table['weightRow'][0] == '重量 (g)' and table['energyRow'][0] == '熱量 (kcal)'
        grams = float(table['weightRow'][col])
        kcal = float(table['energyRow'][col])
        assert grams > 0 and math.isfinite(grams) and kcal >= 0 and math.isfinite(kcal)
        source_name = table['columns'][col].replace('\n', '')
        entry_id = 'kfc-tw-secondary-' + row['slug']
        note = ('仅适用于中国台湾肯德基；第三方营养网站参考，非肯德基官方已核验值。'
                '来源文章更新于2026-11-24，自称依据官方数据但未给出可复核官方原表，本次未核验现售配方；不得用于中国大陆同名产品。'
                f'原表该品项重量{grams:g}g、热量{kcal:g}kcal，按该规格记录。')
        has_weight = not row.get('weightNotImported')
        if has_weight:
            note += '每100克热量由该份热量÷该份克重×100计算，保留2位小数；非来源直接公布的每100克值。'
        else:
            note += row['weightNotImported'] + '；servingGrams/kcalPer100g留空，按来源整份记录。'
        if row['table'] == 10 or (row['table'] == 11 and col == 2):
            tags = ['炸鸡', '鸡腿', '肯德基炸鸡']
        elif '堡' in row['name']:
            tags = ['汉堡', '肯德基汉堡']
        elif '鸡块' in row['name']:
            tags = ['炸鸡', '鸡块', '肯德基鸡块']
        else:
            tags = []
        aliases = ['kfc', '肯德基', 'KFC台湾', row['name'], source_name,
                   '肯德基' + row['name'], 'KFC' + row['name']] + tags
        unit = '杯' if '杯' in row['label'] else '个' if row['label'].startswith('1个') else '份'
        foods.append({
            'id': entry_id, 'name': f"肯德基·{row['name']}（中国台湾，{row['label']}，第三方参考）",
            'category': '品牌餐饮', 'kcalPer100g': round(kcal / grams * 100, 2) if has_weight else None,
            'servingGrams': grams if has_weight else None, 'kcalPerServing': kcal,
            'servingLabel': row['label'], 'servingUnit': unit,
            'brand': '肯德基', 'region': '中国台湾', 'aliases': list(dict.fromkeys(aliases)),
            'source': {'name': '日日营养 DailyDietitian·肯德基热量图鉴（第三方，非官方复核）',
                       'url': raw['url'], 'accessedAt': ACCESS_DATE,
                       'publishedAt': raw['publishedAt'], 'kind': 'secondary'},
            'note': note,
        })
        audit.append({'id': entry_id, 'sourceTableIndex': row['table'], 'sourceColumnIndex': col,
                      'sourceName': source_name, 'sourceWeightG': table['weightRow'][col],
                      'sourceKcalPerServing': table['energyRow'][col],
                      'importedServingGrams': grams if has_weight else None,
                      'importedKcalPerServing': kcal,
                      'importedKcalPer100g': round(kcal / grams * 100, 2) if has_weight else None,
                      'weightCaveat': row.get('weightNotImported')})
    save_json(EVIDENCE / 'kfc-tw-energy-audit.json', audit)
    return foods

def main():
    foods, audit, category_counts = build_mcd()
    foods += build_kfc_secondary()
    required = {'id','name','category','kcalPer100g','servingGrams','kcalPerServing',
                'servingLabel','servingUnit','brand','region','aliases','source','note'}
    assert len({f['id'] for f in foods}) == len(foods)
    for f in foods:
        assert set(f) == required
        assert f['category'] == '品牌餐饮' and f['brand'] in f['name'] and f['region'] in f['name']
        assert f['source']['accessedAt'] == ACCESS_DATE
        assert f['kcalPer100g'] is not None or f['kcalPerServing'] is not None
        for k in ('kcalPer100g','servingGrams','kcalPerServing'):
            assert f[k] is None or isinstance(f[k], (int,float)) and math.isfinite(f[k]) and f[k] >= 0
        if f['servingGrams'] is None:
            assert f['kcalPer100g'] is None or f['kcalPerServing'] is None
    output = ROOT / 'src' / 'data' / 'brand-foods.json'
    save_json(output, foods)
    save_json(EVIDENCE / 'mcd-cn-energy-audit.json', audit)
    evidence_files = sorted(p for p in EVIDENCE.iterdir() if p.is_file() and p.name != 'manifest.json')
    manifest = {
        'accessedAt': ACCESS_DATE,
        'mainlandKfcOfficialSupported': False,
        'totalEntries': len(foods),
        'countsByBrandRegionSource': dict(Counter(f"{f['brand']} / {f['region']} / {f['source']['kind']}" for f in foods)),
        'mcdRawProducts': 93, 'mcdRawSpecifications': len(audit),
        'mcdImportedSpecifications': sum(a['included'] for a in audit),
        'mcdExcludedSpecifications': sum(not a['included'] for a in audit),
        'mcdCategoryCounts': category_counts,
        'mcdAllEnergyValuesPresentAndNumeric': True,
        'mcdExplicitZeroEnergySpecifications': [a['id'] for a in audit if a['rawEnergyKjPerServing'] == '0'],
        'mcdWeightDecision': 'nutrition[0] is NOT imported: no verified public grams unit mapping',
        'evidenceSha256': {str(p.relative_to(ROOT)).replace('\\','/'): sha256(p) for p in evidence_files},
        'outputSha256': sha256(output),
        'scriptSha256': sha256(Path(__file__)),
    }
    save_json(EVIDENCE / 'manifest.json', manifest)
    print(json.dumps({'entries': len(foods), 'mcdCategoryCounts': category_counts,
                      'auditRows': len(audit), 'outputSha256': manifest['outputSha256']}, ensure_ascii=True))

if __name__ == '__main__':
    main()
